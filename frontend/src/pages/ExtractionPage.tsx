import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { FileUpload } from '@/components/ui/file-upload'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ExtractionResultsTable } from '@/components/ExtractionResultsTable'
import { uploadDocument, extractDocument, checkHealth } from '@/services/api'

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
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-foreground">정보 추출</h1>
        <p className="text-muted-foreground mt-2">
          문서에서 구조화된 정보를 추출하고 편집하세요
        </p>
        
        {/* Backend Status */}
        <div className="mt-4">
          <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
            backendStatus === 'connected' 
              ? 'bg-green-100 text-green-800' 
              : backendStatus === 'error'
              ? 'bg-red-100 text-red-800'
              : 'bg-yellow-100 text-yellow-800'
          }`}>
            {backendStatus === 'connected' 
              ? '🟢 Backend Connected' 
              : backendStatus === 'error'
              ? '🔴 Backend Disconnected'
              : '🟡 Checking Backend...'}
          </span>
        </div>
      </div>

      <div className="grid gap-8 md:grid-cols-2">
        <div className="space-y-4">
          <h2 className="text-2xl font-semibold">Upload Document</h2>
          <FileUpload onFileSelect={handleFileSelect} />
          
          {selectedFile && (
            <div className="p-4 bg-card border rounded-lg">
              <h3 className="font-medium mb-2">File Selected</h3>
              <p className="text-sm text-muted-foreground">
                {selectedFile.name} ({(selectedFile.size / (1024 * 1024)).toFixed(2)} MB)
              </p>
            </div>
          )}
        </div>

        <div className="space-y-4">
          <h2 className="text-2xl font-semibold">Processing Options</h2>
          
          <div className="space-y-2">
            <Label htmlFor="provider">AI Provider</Label>
            <select 
              value={provider}
              onChange={(e) => setProvider(e.target.value)}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            >
              <option value="gemini">Gemini (Demo)</option>
              <option value="local" disabled>Local AI (Coming Soon)</option>
            </select>
          </div>

          <Button 
            className="w-full" 
            disabled={!selectedFile || isProcessing || backendStatus !== 'connected'}
            onClick={processDocument}
          >
            {isProcessing ? 'Processing...' : 'Extract Information'}
          </Button>
        </div>
      </div>

      {/* Results Section */}
      {result && (
        <div className="mt-8">
          <h2 className="text-2xl font-semibold mb-4">Extraction Results</h2>
          <div className="border rounded-lg p-4 bg-card">
            {result.result ? (
              <ExtractionResultsTable result={result.result} />
            ) : (
              <pre className="text-sm bg-muted p-4 rounded overflow-auto">
                {JSON.stringify(result, null, 2)}
              </pre>
            )}
          </div>
        </div>
      )}
    </div>
  )
}