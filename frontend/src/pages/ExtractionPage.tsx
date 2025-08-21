import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { FileUpload } from '@/components/ui/file-upload'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
// import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ExtractionResultsTable } from '@/components/ExtractionResultsTable'
// import { TestCard } from '@/components/TestCard'
import { uploadDocument, extractDocument, checkHealth } from '@/services/api'
import { Loader2, Upload, FileText, Zap } from 'lucide-react'

export function ExtractionPage() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [provider, setProvider] = useState('gemini')
  const [isProcessing, setIsProcessing] = useState(false)
  const [result, setResult] = useState<any>(null)
  const [backendStatus, setBackendStatus] = useState<'checking' | 'connected' | 'error'>('checking')

  // Check backend status on load
  useEffect(() => {
    checkHealth()
      .then(() => setBackendStatus('connected'))
      .catch(() => setBackendStatus('error'))
  }, [])

  const handleFileSelect = (file: File) => {
    setSelectedFile(file)
    setResult(null) // Clear previous results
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

      // 3. Process with extraction
      const baseRequest = {
        file_id: fileId,
        storage,
        provider,
        metadata: {
          original_filename: selectedFile.name,
          file_size: selectedFile.size
        }
      }

      console.log('Processing with extraction...')
      const apiResponse = await extractDocument(baseRequest)
      setResult(apiResponse)
      console.log('Processing complete:', apiResponse)

    } catch (error) {
      console.error('Processing failed:', error)
      alert(`Processing failed: ${error}`)
    } finally {
      setIsProcessing(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">정보 추출</h1>
          <p className="text-gray-600 mt-2">
            문서에서 구조화된 정보를 추출하고 편집하세요
          </p>
        </div>


        <div className="grid gap-8 lg:grid-cols-2">
          {/* Upload Section */}
          <div className="space-y-6">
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
                
                {selectedFile && (
                  <Card className="mt-4">
                    <CardContent className="pt-6">
                      <div className="flex items-center gap-3">
                        <FileText className="h-8 w-8 text-blue-500" />
                        <div>
                          <p className="font-medium">{selectedFile.name}</p>
                          <p className="text-sm text-gray-500">
                            {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Processing Options */}
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Zap className="h-5 w-5" />
                  처리 옵션
                </CardTitle>
                <CardDescription>
                  AI 모델과 처리 설정을 선택하세요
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
                  disabled={!selectedFile || isProcessing || backendStatus !== 'connected'}
                  onClick={processDocument}
                >
                  {isProcessing ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      처리 중...
                    </>
                  ) : (
                    '정보 추출 시작'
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
          </div>
        </div>

        {/* Results Section */}
        {result && (
          <Card className="mt-8">
            <CardHeader>
              <CardTitle>추출 결과</CardTitle>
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
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}