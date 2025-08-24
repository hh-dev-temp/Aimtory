import { useState, useEffect } from 'react'
import { useParams, useSearchParams, useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { FileUpload } from '@/components/ui/file-upload'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { LoadingSpinner } from '@/components/ui/loading-spinner'
import { ProgressBar } from '@/components/ui/progress-bar'
import { Toast, ToastContainer } from '@/components/ui/toast'
import { ErrorBoundary } from '@/components/ui/error-boundary'
import { StatusIndicator, ProcessingStatus } from '@/components/ui/status-indicator'
import { DetailView, DetailViewPanel, DocumentTabbedPanel } from '@/components/DetailView'
import { ExtractionResultsTable } from '@/components/ExtractionResultsTable'
import { SendToExternalDialog } from '@/components/SendToExternalDialog'
import { uploadDocument, extractDocument, checkHealth, getDocument, getExtractionResult } from '@/services/api'
import type { DocumentInfo } from '@/services/api'
import { Loader2, Upload, FileText, Zap, Play, ArrowLeft, ExternalLink } from 'lucide-react'

export function ExtractionPage() {
  const { id } = useParams()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [document, setDocument] = useState<DocumentInfo | null>(null)
  const [cachedFilename, setCachedFilename] = useState<string | null>(null)
  const [provider, setProvider] = useState('gemini')
  const [isProcessing, setIsProcessing] = useState(false)
  const [result, setResult] = useState<any>(null)
  const [backendStatus, setBackendStatus] = useState<'checking' | 'connected' | 'error'>('checking')
  const [error, setError] = useState<string | null>(null)
  const [retryCount, setRetryCount] = useState(0)
  const [toasts, setToasts] = useState<Array<{id: string, variant: any, title: string, description?: string}>>([])
  const [uploadProgress, setUploadProgress] = useState(0)
  const [processingStep, setProcessingStep] = useState<'idle' | 'uploading' | 'processing' | 'complete'>('idle')
  const [sharedProcessingStatus, setSharedProcessingStatus] = useState<{isProcessing: boolean, processingType?: string} | null>(null)
  const [isLoadingDocument, setIsLoadingDocument] = useState(false)
  const [isExternalDialogOpen, setIsExternalDialogOpen] = useState(false)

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

  // Monitor shared processing state for cross-tab processing status
  useEffect(() => {
    const setupSharedStateMonitoring = async () => {
      if (id) {
        const sharedState = await import('@/utils/sharedState')
        
        // Check current processing status
        const currentStatus = sharedState.sharedProcessingState.getProcessingStatus(id)
        setSharedProcessingStatus(currentStatus)
        console.log('Initial shared processing status for', id, ':', currentStatus)
        
        // Subscribe to changes
        const unsubscribe = sharedState.sharedProcessingState.subscribe(() => {
          const updatedStatus = sharedState.sharedProcessingState.getProcessingStatus(id)
          setSharedProcessingStatus(updatedStatus)
          console.log('Updated shared processing status for', id, ':', updatedStatus)
        })
        
        return unsubscribe
      }
    }
    
    let cleanup: (() => void) | undefined
    
    setupSharedStateMonitoring().then(unsubscribeFn => {
      cleanup = unsubscribeFn
    })
    
    return () => {
      if (cleanup) cleanup()
    }
  }, [id])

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
          
          // Try to load existing extraction results - THIS IS THE KEY FIX
          try {
            console.log('Attempting to load extraction results for document:', id)
            const extractionData = await getExtractionResult(id)
            if (extractionData && extractionData.result) {
              console.log('Found existing extraction results:', extractionData)
              setResult(extractionData)
              // Also update shared state for cross-tab consistency
              const sharedState = await import('@/utils/sharedState')
              sharedState.sharedProcessingState.setExtractionResult(id, extractionData)
            } else {
              console.log('No extraction results found in API, checking shared state...')
              // Fallback: Check shared state for results
              const sharedState = await import('@/utils/sharedState')
              const sharedResult = sharedState.sharedProcessingState.getExtractionResult(id)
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
              const sharedResult = sharedState.sharedProcessingState.getExtractionResult(id)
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
            console.log('Auto-starting extraction for document:', id)
            // Small delay to ensure component is ready
            setTimeout(() => processDocument(), 100)
          }
        } catch (error) {
          console.error('Failed to load document:', error)
          addToast('destructive', 'Failed to load document', 'Please try again or return to the list')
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
    setProcessingStep('uploading')
    setUploadProgress(0)

    // PROCESSING UI FIX: Update shared state to indicate processing
    // Use the ID from URL if available, otherwise use document ID or file name
    const documentId = id || document?.document_id || selectedFile?.name || 'unknown'
    const sharedState = await import('@/utils/sharedState')
    sharedState.sharedProcessingState.setProcessing(documentId, true, 'extract')
    console.log('Setting processing state for document:', documentId)

    try {
      let fileId: string
      let storage: any
      let originalFilename: string
      let fileSize: number

      if (selectedFile) {
        // 1. Upload new file
        console.log('Uploading file...')
        // Simulate upload progress
        setUploadProgress(30)
        const uploadResponse = await uploadDocument(selectedFile)
        setUploadProgress(100)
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
      setProcessingStep('processing')
      const baseRequest = {
        file_id: fileId,
        storage,
        provider,
        metadata: {
          original_filename: originalFilename,
          file_size: fileSize
        }
      }

      // Update cached document status to show "IN_PROGRESS"
      try {
        const cached = localStorage.getItem('documentListCache')
        if (cached) {
          const docs = JSON.parse(cached)
          const docIndex = docs.findIndex((d: any) => d.document_id === fileId)
          if (docIndex >= 0) {
            docs[docIndex].extraction_status = 'IN_PROGRESS'
            localStorage.setItem('documentListCache', JSON.stringify(docs))
            console.log('Updated cached document status to IN_PROGRESS')
          }
        }
      } catch (e) {
        console.error('Failed to update cache:', e)
      }
      
      const apiResponse = await extractDocument(baseRequest)
      setProcessingStep('complete')
      setResult(apiResponse)
      
      // PERSISTENCE FIX: Save results to shared state for cross-tab persistence
      const sharedState = await import('@/utils/sharedState')
      sharedState.sharedProcessingState.setExtractionResult(fileId, apiResponse)
      // PROCESSING UI FIX: Mark processing as complete
      sharedState.sharedProcessingState.setProcessing(fileId, false)
      console.log('Saved extraction results to shared state for document:', fileId)
      
      // Show success notification
      addToast('success', '추출 완료!', `${apiResponse.result?.field_count || 0}개의 필드를 성공적으로 추출했습니다.`)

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
        confidence_avg: apiResponse.result?.average_confidence,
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
      
      // Show error toast
      addToast('destructive', '처리 실패', errorMessage)
    } finally {
      setIsProcessing(false)
      setProcessingStep('idle')
      setUploadProgress(0)
      
      // PROCESSING UI FIX: Clear processing status in shared state
      try {
        const documentId = id || document?.document_id || selectedFile?.name || 'unknown'
        const sharedState = await import('@/utils/sharedState')
        sharedState.sharedProcessingState.setProcessing(documentId, false)
        console.log('Clearing processing state for document:', documentId)
      } catch (e) {
        console.error('Failed to clear shared processing state:', e)
      }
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

        {/* Conditional UI based on current state */}
        {result ? (
          /* Results Section - HIGHEST PRIORITY */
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
                  재추출
                </Button>
              </div>
              
              {/* Results Content */}
              <ExtractionResultsTable result={result.result} />
            </CardContent>
          </Card>
        ) : (document && !selectedFile) || (id && sharedProcessingStatus?.isProcessing && sharedProcessingStatus.processingType === 'extract') || (id && isLoadingDocument) ? (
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
                disabled={isProcessing || (sharedProcessingStatus?.isProcessing && sharedProcessingStatus.processingType === 'extract')}
                onClick={processDocument}
              >
                {(isProcessing || (sharedProcessingStatus?.isProcessing && sharedProcessingStatus.processingType === 'extract')) ? (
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

              {/* Only show server status when not processing */}
              {!isProcessing && !(sharedProcessingStatus?.isProcessing && sharedProcessingStatus.processingType === 'extract') && (
                <div className="flex justify-center">
                  <StatusIndicator
                    variant={backendStatus === 'connected' ? 'success' : backendStatus === 'error' ? 'error' : 'pending'}
                    label={backendStatus === 'connected' ? '서버 연결됨' : backendStatus === 'error' ? '서버 연결 실패' : '서버 확인 중...'}
                    description={backendStatus === 'connected' ? 'AI 처리가 가능합니다' : backendStatus === 'error' ? '서버 상태를 확인해주세요' : '백엔드 서버와 연결을 확인하고 있습니다'}
                  />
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
        ) : (
          /* Processing Options - when file selected but no results yet */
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
                  disabled={(!selectedFile && !document) || isProcessing}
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

              <div className="flex justify-center">
                <StatusIndicator
                  variant={backendStatus === 'connected' ? 'success' : backendStatus === 'error' ? 'error' : 'pending'}
                  label={backendStatus === 'connected' ? '서버 연결됨' : backendStatus === 'error' ? '서버 연결 실패' : '서버 확인 중...'}
                  description={backendStatus === 'connected' ? 'AI 처리가 가능합니다' : backendStatus === 'error' ? '서버 상태를 확인해주세요' : '백엔드 서버와 연결을 확인하고 있습니다'}
                />
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </DetailViewPanel>
  )

  // Right Panel - Document Preview & Chat
  // Always show PDF if we have an ID, even while loading/processing
  const rightPanel = (
    <DocumentTabbedPanel
      file={selectedFile}
      fileName={selectedFile?.name || document?.filename || (id ? 'Loading...' : undefined)}
      fileSize={selectedFile?.size || document?.file_size}
      uploadPath={id ? `/uploads/${id}.pdf` : (document ? `/uploads/${document.document_id}.pdf` : undefined)}
      document={document || (id ? {document_id: id, filename: 'Loading...', file_size: 0, upload_date: new Date().toISOString(), status: 'PROCESSING'} as any : undefined)}
    />
  )

  return (
    <ErrorBoundary fallbackMessage="추출 페이지에서 오류가 발생했습니다">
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

      {/* External API Dialog */}
      {result && (
        <SendToExternalDialog
          isOpen={isExternalDialogOpen}
          onClose={() => setIsExternalDialogOpen(false)}
          data={{
            document_id: id || document?.document_id || 'unknown',
            type: 'extraction',
            content: result.result.extracted_fields || [],
            metadata: {
              user_id: 'current_user', // TODO: Get from auth context
              username: 'current_username', // TODO: Get from auth context  
              filename: document?.filename || selectedFile?.name,
              processing_time: result.processing_time_ms
            }
          }}
          onSuccess={(result) => {
            addToast('success', '전송 완료', `${result.successful}/${result.total_endpoints} 엔드포인트로 성공적으로 전송되었습니다.`)
          }}
          onError={(error) => {
            addToast('destructive', '전송 실패', error)
          }}
        />
      )}
    </ErrorBoundary>
  )
}