import { useState, useEffect } from 'react'
import { useParams, useSearchParams, useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { FileUpload } from '@/components/ui/file-upload'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { LoadingSpinner } from '@/components/ui/loading-spinner'
import { ProgressBar } from '@/components/ui/progress-bar'
import { Toast, ToastContainer } from '@/components/ui/toast'
import { ErrorBoundary } from '@/components/ui/error-boundary'
import { StatusIndicator } from '@/components/ui/status-indicator'
import { DetailView, DetailViewPanel, DocumentTabbedPanel } from '@/components/DetailView'
import { SummarizationResultsDisplay } from '@/components/SummarizationResultsDisplay'
import { uploadDocument, summarizeDocument, checkHealth, getDocument, getSummarizationResult } from '@/services/api'
import type { DocumentInfo } from '@/services/api'
import { Loader2, Upload, FileText, Zap, Play, ArrowLeft } from 'lucide-react'

export function SummarizationPage() {
  const { id } = useParams()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [document, setDocument] = useState<DocumentInfo | null>(null)
  const [provider, setProvider] = useState('gemini')
  const [isProcessing, setIsProcessing] = useState(false)
  const [result, setResult] = useState<any>(null)
  const [backendStatus, setBackendStatus] = useState<'checking' | 'connected' | 'error'>('checking')
  
  // Summarization options
  const [summaryLength, setSummaryLength] = useState('m')
  const [summaryStyle, setSummaryStyle] = useState('formal')
  const [customStyleText, setCustomStyleText] = useState('')
  
  // UI state
  const [toasts, setToasts] = useState<Array<{id: string, variant: any, title: string, description?: string}>>([])

  // Toast management functions
  const addToast = (variant: 'success' | 'destructive' | 'warning' | 'info', title: string, description?: string) => {
    const id = Date.now().toString()
    setToasts(prev => [...prev, { id, variant, title, description }])
  }

  const removeToast = (id: string) => {
    setToasts(prev => prev.filter(toast => toast.id !== id))
  }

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
          // Load document info first
          const documentData = await getDocument(id)
          setDocument(documentData)
          
          // Try to load existing summarization results - PERSISTENCE FIX
          try {
            console.log('Attempting to load summarization results for document:', id)
            const summaryData = await getSummarizationResult(id)
            if (summaryData && summaryData.result) {
              console.log('Found existing summarization results:', summaryData)
              setResult(summaryData)
              // Also update shared state for cross-tab consistency
              const sharedState = await import('@/utils/sharedState')
              sharedState.sharedProcessingState.setSummarizationResult(id, summaryData)
            } else {
              console.log('No summarization results found in API, checking shared state...')
              // Fallback: Check shared state for results
              const sharedState = await import('@/utils/sharedState')
              const sharedResult = sharedState.sharedProcessingState.getSummarizationResult(id)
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
              const sharedResult = sharedState.sharedProcessingState.getSummarizationResult(id)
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
            console.log('Auto-starting summarization for document:', id)
            // Small delay to ensure component is ready
            setTimeout(() => processDocument(), 100)
          }
        } catch (error) {
          console.error('Failed to load document:', error)
          addToast('destructive', 'Failed to load document', 'Please try again or return to the list')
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

      // 3. Process with summarization
      const baseRequest = {
        file_id: fileId,
        storage,
        provider,
        metadata: {
          original_filename: originalFilename,
          file_size: fileSize
        }
      }

      console.log('Processing with summarization...')
      
      // Update cached document status to show "IN_PROGRESS"
      try {
        const cached = localStorage.getItem('documentListCache')
        if (cached) {
          const docs = JSON.parse(cached)
          const docIndex = docs.findIndex((d: any) => d.document_id === fileId)
          if (docIndex >= 0) {
            docs[docIndex].summary_status = 'IN_PROGRESS'
            localStorage.setItem('documentListCache', JSON.stringify(docs))
            console.log('Updated cached document status to IN_PROGRESS')
          }
        }
      } catch (e) {
        console.error('Failed to update cache:', e)
      }
      
      const apiResponse = await summarizeDocument({
        ...baseRequest,
        length: summaryLength,
        style: summaryStyle,
        custom_style: summaryStyle === 'Custom' ? customStyleText : undefined
      })
      setResult(apiResponse)
      
      // PERSISTENCE FIX: Save results to shared state for cross-tab persistence
      const sharedState = await import('@/utils/sharedState')
      sharedState.sharedProcessingState.setSummarizationResult(fileId, apiResponse)
      console.log('Saved summarization results to shared state for document:', fileId)
      
      console.log('Processing complete:', apiResponse)

      // Set document object so chat tab becomes enabled
      const documentObj = {
        document_id: fileId,
        filename: originalFilename,
        file_size: fileSize,
        upload_date: document?.upload_date || new Date().toISOString(),
        status: 'SUMMARIZED',
        extraction_status: 'NOT_STARTED',
        summary_status: 'COMPLETED',
        tagging_status: 'NOT_STARTED',
        confidence_avg: apiResponse.result?.confidence,
        tags_preview: []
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
      title="정보 요약"
      description="문서의 핵심 내용을 다양한 스타일로 요약하세요"
    >
      <div className="space-y-6">
        {/* Back Button */}
        {id && (
          <Button
            variant="outline"
            onClick={() => navigate('/summarize')}
            className="flex items-center gap-2"
          >
            <ArrowLeft className="h-4 w-4" />
            목록으로 돌아가기
          </Button>
        )}

        {/* File Upload or Document Section */}
        {!selectedFile && !document ? (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Upload className="h-5 w-5" />
                문서 업로드
              </CardTitle>
              <CardDescription>
                PDF, 이미지, 텍스트 파일을 업로드하여 요약하세요
              </CardDescription>
            </CardHeader>
            <CardContent>
              <FileUpload onFileSelect={handleFileSelect} />
            </CardContent>
          </Card>
        ) : document && !selectedFile && !result ? (
          /* Existing Document Processing */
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

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="length">요약 길이</Label>
                  <select 
                    value={summaryLength}
                    onChange={(e) => setSummaryLength(e.target.value)}
                    className="flex h-10 w-full rounded-md border border-gray-200 bg-white px-3 py-2 text-sm ring-offset-white placeholder:text-gray-500 focus:border-gray-900 focus:outline-none focus:ring-2 focus:ring-gray-900 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <option value="s">Short (짧게)</option>
                    <option value="m">Medium (보통)</option>
                    <option value="l">Long (자세하게)</option>
                  </select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="style">요약 스타일</Label>
                  <select 
                    value={summaryStyle}
                    onChange={(e) => setSummaryStyle(e.target.value)}
                    className="flex h-10 w-full rounded-md border border-gray-200 bg-white px-3 py-2 text-sm ring-offset-white placeholder:text-gray-500 focus:border-gray-900 focus:outline-none focus:ring-2 focus:ring-gray-900 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <option value="formal">Formal (공식)</option>
                    <option value="Academic">Academic (학술)</option>
                    <option value="Youtube">YouTube (캐주얼)</option>
                    <option value="Custom">Custom (커스텀)</option>
                  </select>
                </div>
              </div>

              {/* Custom Style Input */}
              {summaryStyle === 'Custom' && (
                <div className="space-y-2">
                  <Label htmlFor="customStyle">커스텀 스타일 지시사항</Label>
                  <Input
                    id="customStyle"
                    value={customStyleText}
                    onChange={(e) => setCustomStyleText(e.target.value)}
                    placeholder="예: 친근한 선생님이 학생에게 설명하듯이..."
                    className="w-full"
                  />
                </div>
              )}

              <Button 
                className="w-full" 
                size="lg"
                disabled={isProcessing}
                onClick={processDocument}
              >
                {isProcessing ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    요약 중...
                  </>
                ) : (
                  <>
                    <Play className="mr-2 h-4 w-4" />
                    요약 시작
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
                {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB • 요약 옵션 설정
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

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="length">요약 길이</Label>
                  <select 
                    value={summaryLength}
                    onChange={(e) => setSummaryLength(e.target.value)}
                    className="flex h-10 w-full rounded-md border border-gray-200 bg-white px-3 py-2 text-sm ring-offset-white placeholder:text-gray-500 focus:border-gray-900 focus:outline-none focus:ring-2 focus:ring-gray-900 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <option value="s">Short (짧게)</option>
                    <option value="m">Medium (보통)</option>
                    <option value="l">Long (자세하게)</option>
                  </select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="style">요약 스타일</Label>
                  <select 
                    value={summaryStyle}
                    onChange={(e) => setSummaryStyle(e.target.value)}
                    className="flex h-10 w-full rounded-md border border-gray-200 bg-white px-3 py-2 text-sm ring-offset-white placeholder:text-gray-500 focus:border-gray-900 focus:outline-none focus:ring-2 focus:ring-gray-900 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <option value="formal">Formal (공식)</option>
                    <option value="Academic">Academic (학술)</option>
                    <option value="Youtube">YouTube (캐주얼)</option>
                    <option value="Custom">Custom (커스텀)</option>
                  </select>
                </div>
              </div>

              {/* Custom Style Input */}
              {summaryStyle === 'Custom' && (
                <div className="space-y-2">
                  <Label htmlFor="customStyle">커스텀 스타일 지시사항</Label>
                  <Input
                    id="customStyle"
                    value={customStyleText}
                    onChange={(e) => setCustomStyleText(e.target.value)}
                    placeholder="예: 친근한 선생님이 학생에게 설명하듯이..."
                    className="w-full"
                  />
                </div>
              )}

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
                      요약 중...
                    </>
                  ) : (
                    <>
                      <Play className="mr-2 h-4 w-4" />
                      요약 시작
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
                요약 결과
              </CardTitle>
              <CardDescription>
                생성된 요약을 편집하고 저장할 수 있습니다
              </CardDescription>
            </CardHeader>
            <CardContent>
              {result.result ? (
                <SummarizationResultsDisplay 
                  result={result.result} 
                  length={summaryLength}
                  style={summaryStyle}
                />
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
              <div className="flex gap-3 mt-6">
                <Button 
                  onClick={() => {
                    setResult(null)
                  }}
                  variant="outline"
                >
                  재요약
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

  // Right Panel - Document Preview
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
    <ErrorBoundary fallbackMessage="요약 페이지에서 오류가 발생했습니다">
      <DetailView leftPanel={leftPanel} rightPanel={rightPanel} />
      
      {/* Toast notifications */}
      <ToastContainer position="top-right">
        {toasts.map((toast) => (
          <Toast
            key={toast.id}
            variant={toast.variant}
            title={toast.title}
            description={toast.description}
            onDismiss={() => removeToast(toast.id)}
            duration={5000}
          />
        ))}
      </ToastContainer>
    </ErrorBoundary>
  )
}