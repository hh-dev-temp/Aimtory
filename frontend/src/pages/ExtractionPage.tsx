import { useState, useEffect } from 'react'
import { useParams, useSearchParams, useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { FileUpload } from '@/components/ui/file-upload'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { DetailView, DetailViewPanel, DocumentTabbedPanel } from '@/components/DetailView'
import { ExtractionResultsTable } from '@/components/ExtractionResultsTable'
import { uploadDocument, extractDocument, checkHealth, getDocument } from '@/services/api'
import type { DocumentInfo } from '@/services/api'
import { Loader2, Upload, FileText, Zap, Play, ArrowLeft } from 'lucide-react'

export function ExtractionPage() {
  const { id } = useParams()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [document, setDocument] = useState<DocumentInfo | null>(null)
  const [provider, setProvider] = useState('gemini')
  const [isProcessing, setIsProcessing] = useState(false)
  const [result, setResult] = useState<any>(null)
  const [backendStatus, setBackendStatus] = useState<'checking' | 'connected' | 'error'>('checking')
  const [error, setError] = useState<string | null>(null)
  const [retryCount, setRetryCount] = useState(0)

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
        try {
          const documentData = await getDocument(id)
          setDocument(documentData)
          
          // Auto-start processing if 'start=true' query parameter
          if (searchParams.get('start') === 'true') {
            // Auto-start extraction process
            console.log('Auto-starting extraction for document:', id)
            // TODO: Start extraction automatically
          }
        } catch (error) {
          console.error('Failed to load document:', error)
          // Handle error - maybe navigate back to list or show error message
        }
      }
      
      loadDocument()
    }
  }, [id, searchParams])

  const handleFileSelect = (file: File) => {
    setSelectedFile(file)
    setResult(null) // Clear previous results
    setDocument(null) // Clear old document so we use the new uploaded one
    setError(null) // Clear previous errors
    setRetryCount(0) // Reset retry count
    console.log('File selected:', file.name)
  }

  const retryProcessing = () => {
    setError(null)
    processDocument()
  }

  const processDocument = async () => {
    if (!selectedFile && !document) return

    setIsProcessing(true)
    setResult(null)
    setError(null)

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

      // 3. Process with extraction
      const baseRequest = {
        file_id: fileId,
        storage,
        provider,
        metadata: {
          original_filename: originalFilename,
          file_size: fileSize
        }
      }

      console.log('Processing with extraction...')
      const apiResponse = await extractDocument(baseRequest)
      setResult(apiResponse)
      console.log('Processing complete:', apiResponse)

      // Set document object so chat tab becomes enabled
      const documentObj = {
        document_id: fileId,
        filename: originalFilename,
        file_size: fileSize,
        upload_date: document?.upload_date || new Date().toISOString(),
        status: 'EXTRACTED',
        extraction_status: 'COMPLETED',
        summary_status: 'NOT_STARTED',
        tagging_status: 'NOT_STARTED',
        confidence_avg: apiResponse.result?.confidence_avg,
        tags_preview: []
      }
      setDocument(documentObj)

    } catch (error: any) {
      console.error('Processing failed:', error)
      
      // Determine error message based on error type
      let errorMessage = 'Processing failed: Unknown error'
      if (error?.response?.data?.detail) {
        errorMessage = `Processing failed: ${error.response.data.detail}`
      } else if (error?.message) {
        errorMessage = `Processing failed: ${error.message}`
      } else if (error?.code === 'ECONNREFUSED' || error?.code === 'ERR_NETWORK') {
        errorMessage = 'Cannot connect to server. Please check if the backend is running.'
      }
      
      setError(errorMessage)
      setRetryCount(prev => prev + 1)
    } finally {
      setIsProcessing(false)
    }
  }

  // Left Panel - Processing Interface
  const leftPanel = (
    <DetailViewPanel
      title="정보 추출"
      description="문서에서 구조화된 정보를 추출하고 편집하세요"
    >
      <div className="space-y-6">
        {/* Back Button */}
        {id && (
          <Button
            variant="outline"
            onClick={() => navigate('/extract')}
            className="flex items-center gap-2"
          >
            <ArrowLeft className="h-4 w-4" />
            목록으로 돌아가기
          </Button>
        )}

        {/* Document Context or File Upload */}
        {document && !selectedFile ? (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5 text-blue-500" />
                {document.filename}
              </CardTitle>
              <CardDescription>
                {document.file_size ? `${(document.file_size / (1024 * 1024)).toFixed(2)} MB` : ''} • 
                {new Date(document.upload_date).toLocaleDateString('ko-KR')} 업로드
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
                disabled={isProcessing || backendStatus !== 'connected'}
                onClick={processDocument}
              >
                {isProcessing ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    처리 중...
                  </>
                ) : (
                  <>
                    <Play className="mr-2 h-4 w-4" />
                    정보 추출 시작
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

              {error && (
                <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg">
                  <div className="flex items-start justify-between">
                    <div className="flex">
                      <div className="text-red-600 text-sm">
                        <strong>Error:</strong> {error}
                      </div>
                    </div>
                    <div className="flex gap-2">
                      {retryCount < 3 && (
                        <Button
                          onClick={retryProcessing}
                          variant="outline"
                          size="sm"
                          className="text-red-600 border-red-300 hover:bg-red-50"
                        >
                          Retry ({retryCount}/3)
                        </Button>
                      )}
                      <Button
                        onClick={() => setError(null)}
                        variant="ghost"
                        size="sm"
                        className="text-red-600 hover:bg-red-50"
                      >
                        ✕
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        ) : !selectedFile && !document ? (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Upload className="h-5 w-5" />
                문서 업로드
              </CardTitle>
              <CardDescription>
                PDF, 이미지, 텍스트 파일을 업로드하여 정보를 추출하세요
              </CardDescription>
            </CardHeader>
            <CardContent>
              <FileUpload onFileSelect={handleFileSelect} />
            </CardContent>
          </Card>
        ) : !result ? (
          /* Processing Options */
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5 text-blue-500" />
                {selectedFile?.name}
              </CardTitle>
              <CardDescription>
                {selectedFile ? `${(selectedFile.size / (1024 * 1024)).toFixed(2)} MB • 정보 추출 준비 완료` : ''}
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
                  disabled={(!selectedFile && !document) || isProcessing || backendStatus !== 'connected'}
                  onClick={processDocument}
                >
                  {isProcessing ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      처리 중...
                    </>
                  ) : (
                    <>
                      <Play className="mr-2 h-4 w-4" />
                      정보 추출 시작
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
        ) : (
          /* Results Section */
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Zap className="h-5 w-5 text-green-600" />
                추출 결과
              </CardTitle>
              <CardDescription>
                추출된 정보를 편집하고 저장할 수 있습니다
              </CardDescription>
            </CardHeader>
            <CardContent>
              {result.result ? (
                <ExtractionResultsTable result={result.result} />
              ) : (
                <pre className="text-sm bg-gray-100 p-4 rounded-lg overflow-auto max-h-96">
                  {JSON.stringify(result, null, 2)}
                </pre>
              )}
              <div className="flex gap-3 mt-6">
                <Button 
                  onClick={() => {
                    setResult(null)
                  }}
                  variant="outline"
                >
                  재추출
                </Button>
                <Button 
                  onClick={() => {
                    setSelectedFile(null)
                    setResult(null)
                  }}
                  variant="outline"
                >
                  새 문서
                </Button>
              </div>
            </CardContent>
          </Card>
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
      document={document || undefined}
    />
  )

  return (
    <DetailView leftPanel={leftPanel} rightPanel={rightPanel} />
  )
}