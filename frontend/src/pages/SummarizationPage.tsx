import { useState, useEffect } from 'react'
import { useParams, useSearchParams, useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { FileUpload } from '@/components/ui/file-upload'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { DetailView, DetailViewPanel, DocumentTabbedPanel } from '@/components/DetailView'
import { SummarizationResultsDisplay } from '@/components/SummarizationResultsDisplay'
import { uploadDocument, summarizeDocument, checkHealth, getDocument } from '@/services/api'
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
            // Auto-start summarization process
            console.log('Auto-starting summarization for document:', id)
            // TODO: Start summarization automatically
          }
        } catch (error) {
          console.error('Failed to load document:', error)
        }
      }
      
      loadDocument()
    }
  }, [id, searchParams])

  const handleFileSelect = (file: File) => {
    setSelectedFile(file)
    setResult(null) // Clear previous results
    setDocument(null) // Clear old document so we use the new uploaded one
    console.log('File selected:', file.name)
  }

  const processDocument = async () => {
    if (!selectedFile) return

    setIsProcessing(true)
    setResult(null)

    try {
      // 1. Upload file
      console.log('Uploading file...')
      const uploadResponse = await uploadDocument(selectedFile)
      const fileId = uploadResponse.document_id
      
      // 2. Create storage reference (use the actual upload path from response)
      const storage = {
        storage_type: 'local',
        path_or_key: uploadResponse.upload_path
      }

      // 3. Process with summarization
      const baseRequest = {
        file_id: fileId,
        storage,
        provider,
        metadata: {
          original_filename: selectedFile.name,
          file_size: selectedFile.size
        }
      }

      console.log('Processing with summarization...')
      const apiResponse = await summarizeDocument({
        ...baseRequest,
        length: summaryLength,
        style: summaryStyle,
        custom_style: summaryStyle === 'Custom' ? customStyleText : undefined
      })
      setResult(apiResponse)
      console.log('Processing complete:', apiResponse)

      // Set document object so chat tab becomes enabled
      const documentObj = {
        document_id: fileId,
        filename: selectedFile.name,
        file_size: selectedFile.size,
        upload_date: new Date().toISOString(),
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
        {/* File Upload Section */}
        {!selectedFile ? (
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
                  disabled={!selectedFile || isProcessing || backendStatus !== 'connected'}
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
    <DetailView leftPanel={leftPanel} rightPanel={rightPanel} />
  )
}