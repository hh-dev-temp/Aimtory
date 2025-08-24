import { useState, useEffect } from 'react'
import { useParams, useSearchParams, useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { FileUpload } from '@/components/ui/file-upload'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { DetailView, DetailViewPanel, DocumentTabbedPanel } from '@/components/DetailView'
import { TaggingResultsDisplay } from '@/components/TaggingResultsDisplay'
import { SendToExternalDialog } from '@/components/SendToExternalDialog'
import { uploadDocument, tagDocument, checkHealth, getDocument, getTaggingResult } from '@/services/api'
import type { DocumentInfo } from '@/services/api'
import { Loader2, Upload, FileText, Zap, Play, Tags, ArrowLeft, ExternalLink } from 'lucide-react'

export function TaggingPage() {
  const { id } = useParams()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [document, setDocument] = useState<DocumentInfo | null>(null)
  const [cachedFilename, setCachedFilename] = useState<string | null>(null)
  const [isLoadingDocument, setIsLoadingDocument] = useState(false)
  const [provider, setProvider] = useState('gemini')
  const [isProcessing, setIsProcessing] = useState(false)
  const [result, setResult] = useState<any>(null)
  const [backendStatus, setBackendStatus] = useState<'checking' | 'connected' | 'error'>('checking')
  const [isExternalDialogOpen, setIsExternalDialogOpen] = useState(false)

  // Check backend status on load
  useEffect(() => {
    checkHealth()
      .then(() => setBackendStatus('connected'))
      .catch(() => setBackendStatus('error'))
  }, [])

  // Load document data when ID is provided
  useEffect(() => {
    if (id) {
      const loadDocument = async () => {
        setIsLoadingDocument(true)
        try {
          // Try to get filename from cache first for immediate display
          try {
            const cached = localStorage.getItem('documentListCache')
            if (cached) {
              const docs = JSON.parse(cached)
              const cachedDoc = docs.find((d: any) => d.document_id === id)
              if (cachedDoc?.filename) {
                setCachedFilename(cachedDoc.filename)
              }
            }
          } catch (e) {
            console.log('Could not get cached filename')
          }
          
          // Load document info first
          const documentData = await getDocument(id)
          setDocument(documentData)
          
          // Try to load existing tagging results - PERSISTENCE FIX
          try {
            console.log('Attempting to load tagging results for document:', id)
            const taggingData = await getTaggingResult(id)
            if (taggingData && taggingData.result) {
              console.log('Found existing tagging results:', taggingData)
              setResult(taggingData)
              // Also update shared state for cross-tab consistency
              const sharedState = await import('@/utils/sharedState')
              sharedState.sharedProcessingState.setTaggingResult(id, taggingData)
            } else {
              console.log('No tagging results found in API, checking shared state...')
              // Fallback: Check shared state for results
              const sharedState = await import('@/utils/sharedState')
              const sharedResult = sharedState.sharedProcessingState.getTaggingResult(id)
              if (sharedResult) {
                console.log('Found results in shared state:', sharedResult)
                setResult(sharedResult)
              } else {
                setResult(null)
              }
            }
          } catch (err) {
            console.log('API call failed, checking shared state as fallback:', err)
            // Fallback: Check shared state for results
            try {
              const sharedState = await import('@/utils/sharedState')
              const sharedResult = sharedState.sharedProcessingState.getTaggingResult(id)
              if (sharedResult) {
                console.log('Found results in shared state fallback:', sharedResult)
                setResult(sharedResult)
              } else {
                setResult(null)
              }
            } catch (sharedErr) {
              console.error('Failed to check shared state:', sharedErr)
              setResult(null)
            }
          }
          
          // Auto-start processing if 'start=true' query parameter and no existing results
          if (searchParams.get('start') === 'true' && !result) {
            console.log('Auto-starting tagging for document:', id)
            // Small delay to ensure component is ready
            setTimeout(() => processDocument(), 100)
          }
        } catch (error) {
          console.error('Failed to load document:', error)
        } finally {
          setIsLoadingDocument(false)
        }
      }
      
      loadDocument()
    }
  }, [id, searchParams]) // Remove result from deps to avoid infinite loops

  const handleFileSelect = (file: File) => {
    setSelectedFile(file)
    setResult(null) // Clear previous results
    setDocument(null) // Clear old document so we use the new uploaded one
    console.log('File selected:', file.name)
  }

  const processDocument = async () => {
    if (!selectedFile && !document) return

    setIsProcessing(true)
    setResult(null)

    try {
      let fileId: string
      let storage: any
      let originalFilename: string
      let fileSize: number

      if (selectedFile) {
        // 1. Upload new file
        console.log('Uploading file...')
        const uploadResponse = await uploadDocument(selectedFile)
        fileId = uploadResponse.document_id
        
        // 2. Create storage reference (use the actual upload path from response)
        storage = {
          storage_type: 'local',
          path_or_key: uploadResponse.upload_path
        }
        originalFilename = selectedFile.name
        fileSize = selectedFile.size
      } else if (document) {
        // Use existing document
        fileId = document.document_id
        storage = {
          storage_type: 'local',
          path_or_key: `uploads/${document.document_id}.pdf`
        }
        originalFilename = document.filename
        fileSize = document.file_size || 0
      } else {
        throw new Error('No file or document available')
      }

      // 3. Process with tagging
      const baseRequest = {
        file_id: fileId,
        storage,
        provider,
        metadata: {
          original_filename: originalFilename,
          file_size: fileSize
        }
      }

      console.log('Processing with tagging...')
      const apiResponse = await tagDocument(baseRequest)
      setResult(apiResponse)
      
      // PERSISTENCE FIX: Save results to shared state for cross-tab persistence
      const sharedState = await import('@/utils/sharedState')
      sharedState.sharedProcessingState.setTaggingResult(fileId, apiResponse)
      console.log('Saved tagging results to shared state for document:', fileId)
      
      console.log('Processing complete:', apiResponse)

      // Set document object so chat tab becomes enabled
      const documentObj = {
        document_id: fileId,
        filename: originalFilename,
        file_size: fileSize,
        upload_date: document?.upload_date || new Date().toISOString(),
        status: 'TAGGED',
        extraction_status: 'NOT_STARTED',
        summary_status: 'NOT_STARTED',
        tagging_status: 'COMPLETED',
        confidence_avg: undefined,
        tags_preview: apiResponse.result?.tags?.slice(0, 2).map(t => t.label) || []
      }
      setDocument(documentObj)

    } catch (error) {
      console.error('Processing failed:', error)
      alert(`Processing failed: ${error}`)
    } finally {
      setIsProcessing(false)
    }
  }

  // Left Panel - Processing Interface
  const leftPanel = (
    <DetailViewPanel
      title="문서 태깅"
      description="문서에 자동으로 태깅을 생성하고 관리하세요"
    >
      <div className="space-y-6">
        {/* Back Button */}
        {id && (
          <Button
            variant="outline"
            onClick={() => navigate('/tag')}
            className="flex items-center gap-2"
          >
            <ArrowLeft className="h-4 w-4" />
            목록으로 돌아가기
          </Button>
        )}

        {/* File Upload or Document Section */}
        {!selectedFile && !document && !id ? (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Upload className="h-5 w-5" />
                문서 업로드
              </CardTitle>
              <CardDescription>
                PDF, 이미지, 텍스트 파일에 자동 태깅을 생성하세요
              </CardDescription>
            </CardHeader>
            <CardContent>
              <FileUpload onFileSelect={handleFileSelect} />
            </CardContent>
          </Card>
        ) : (document || id) && !selectedFile && !result ? (
          /* Existing Document Processing */
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5 text-blue-500" />
                {document?.filename || cachedFilename || (isLoadingDocument ? '로딩 중...' : '문서')}
              </CardTitle>
              <CardDescription>
                {isLoadingDocument ? '문서 정보를 가져오는 중...' : (
                  <>
                    {document?.file_size ? `${(document.file_size / (1024 * 1024)).toFixed(2)} MB` : ''} • 
                    {document?.upload_date ? new Date(document.upload_date).toLocaleDateString('ko-KR') + ' 업로드' : ''}
                  </>
                )}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="provider">AI 제공업체</Label>
                <select 
                  value={provider}
                  onChange={(e) => setProvider(e.target.value)}
                  className="flex h-10 w-full rounded-md border border-gray-200 bg-white px-3 py-2 text-sm ring-offset-white placeholder:text-gray-500 focus:border-gray-900 focus:outline-none focus:ring-2 focus:ring-gray-900 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <option value="gemini">Gemini (데모)</option>
                  <option value="local" disabled>Local AI (곧 출시)</option>
                </select>
              </div>

              <Button 
                className="w-full" 
                size="lg"
                disabled={isProcessing}
                onClick={processDocument}
              >
                {isProcessing ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    태깅 생성 중...
                  </>
                ) : (
                  <>
                    <Tags className="mr-2 h-4 w-4" />
                    태깅 생성 시작
                  </>
                )}
              </Button>

              {backendStatus !== 'connected' && (
                <div className="flex justify-center">
                  <Badge variant="destructive">
                    백엔드 연결이 필요합니다
                  </Badge>
                </div>
              )}
            </CardContent>
          </Card>
        ) : !result ? (
          /* Processing Options */
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5 text-blue-500" />
                {selectedFile.name}
              </CardTitle>
              <CardDescription>
                {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB • 태깅 생성 준비 완료
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="provider">AI 제공업체</Label>
                <select 
                  value={provider}
                  onChange={(e) => setProvider(e.target.value)}
                  className="flex h-10 w-full rounded-md border border-gray-200 bg-white px-3 py-2 text-sm ring-offset-white placeholder:text-gray-500 focus:border-gray-900 focus:outline-none focus:ring-2 focus:ring-gray-900 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <option value="gemini">Gemini (데모)</option>
                  <option value="local" disabled>Local AI (곧 출시)</option>
                </select>
              </div>

              <div className="flex gap-3">
                <Button 
                  className="flex-1" 
                  size="lg"
                  disabled={(!selectedFile && !document) || isProcessing}
                  onClick={processDocument}
                >
                  {isProcessing ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      태깅 생성 중...
                    </>
                  ) : (
                    <>
                      <Tags className="mr-2 h-4 w-4" />
                      태깅 생성 시작
                    </>
                  )}
                </Button>
                <Button 
                  variant="outline"
                  onClick={() => {
                    setSelectedFile(null)
                    setResult(null)
                  }}
                >
                  다시 선택
                </Button>
              </div>

              {backendStatus !== 'connected' && (
                <div className="flex justify-center">
                  <Badge variant="destructive">
                    백엔드 연결이 필요합니다
                  </Badge>
                </div>
              )}
            </CardContent>
          </Card>
        ) : result ? (
          /* Results Section - Buttons Above Content */
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Tags className="h-5 w-5 text-green-600" />
                태깅 결과
              </CardTitle>
              <CardDescription>
                생성된 태깅을 편집하고 관리할 수 있습니다
              </CardDescription>
            </CardHeader>
            <CardContent>
              {/* Action Buttons - Above Content */}
              <div className="flex gap-3 mb-6">
                <Button 
                  onClick={() => setIsExternalDialogOpen(true)}
                  className="flex items-center gap-2"
                  variant="default"
                >
                  <ExternalLink className="h-4 w-4" />
                  외부 API로 전송
                </Button>
                <Button 
                  onClick={() => {
                    setResult(null)
                  }}
                  variant="outline"
                >
                  재생성
                </Button>
              </div>
              
              {/* Results Content */}
              {result.result ? (
                <TaggingResultsDisplay result={result.result} />
              ) : (
                <div className="space-y-4">
                  <div className="text-sm text-red-600 font-medium">
                    결과 표시 중 오류가 발생했습니다. 아래 원본 데이터를 확인하세요:
                  </div>
                  <pre className="text-sm bg-gray-100 p-4 rounded-lg overflow-auto max-h-96">
                    {JSON.stringify(result, null, 2)}
                  </pre>
                </div>
              )}
            </CardContent>
          </Card>
        ) : (
          /* No Results State */
          <div></div>
        )}
      </div>
    </DetailViewPanel>
  )

  // Right Panel - Document Preview & Chat
  const rightPanel = (
    <DocumentTabbedPanel
      file={selectedFile}
      fileName={selectedFile?.name || document?.filename}
      fileSize={selectedFile?.size || document?.file_size}
      uploadPath={document ? `/uploads/${document.document_id}.pdf` : undefined}
      document={document}
    />
  )

  return (
    <>
      <DetailView leftPanel={leftPanel} rightPanel={rightPanel} />
      
      {/* External API Dialog */}
      {result && (
        <SendToExternalDialog
          isOpen={isExternalDialogOpen}
          onClose={() => setIsExternalDialogOpen(false)}
          data={{
            document_id: id || document?.document_id || 'unknown',
            type: 'tags',
            content: result.result?.tags || [],
            metadata: {
              user_id: 'current_user',
              username: 'current_username',
              filename: document?.filename || selectedFile?.name,
              processing_time: result.processing_time_ms
            }
          }}
          onSuccess={(result) => {
            console.log('Tags sent successfully:', result)
          }}
          onError={(error) => {
            console.error('Failed to send tags:', error)
          }}
        />
      )}
    </>
  )
}