import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { FileUpload } from '@/components/ui/file-upload'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ExtractionResultsTable } from '@/components/ExtractionResultsTable'
import { SummarizationResultsDisplay } from '@/components/SummarizationResultsDisplay'
import { TaggingResultsDisplay } from '@/components/TaggingResultsDisplay'
import { uploadDocument, extractDocument, summarizeDocument, tagDocument, checkHealth } from '@/services/api'

function App() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [action, setAction] = useState<'extract' | 'summarize' | 'tag'>('extract')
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

      // 3. Process based on action
      let apiResponse
      const baseRequest = {
        file_id: fileId,
        storage,
        provider,
        metadata: {
          original_filename: selectedFile.name,
          file_size: selectedFile.size
        }
      }

      console.log(`Processing with ${action}...`)
      
      switch (action) {
        case 'extract':
          apiResponse = await extractDocument(baseRequest)
          break
        case 'summarize':
          apiResponse = await summarizeDocument({
            ...baseRequest,
            length: summaryLength,
            style: summaryStyle,
            custom_style: summaryStyle === 'Custom' ? customStyleText : undefined
          })
          break
        case 'tag':
          apiResponse = await tagDocument(baseRequest)
          break
      }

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
    <div className="min-h-screen bg-background p-8">
      <div className="max-w-4xl mx-auto space-y-8">
        <div className="text-center">
          <h1 className="text-4xl font-bold text-foreground mb-2">
            Aimtory Document AI
          </h1>
          <p className="text-muted-foreground">
            Upload documents for AI-powered extraction, summarization, and tagging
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
              <Label htmlFor="action">Action</Label>
              <select 
                value={action}
                onChange={(e) => setAction(e.target.value as 'extract' | 'summarize' | 'tag')}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                <option value="extract">Extract Information</option>
                <option value="summarize">Summarize Document</option>
                <option value="tag">Tag Document</option>
              </select>
            </div>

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

            {/* Summarization Options */}
            {action === 'summarize' && (
              <>
                <div className="space-y-2">
                  <Label htmlFor="length">Summary Length</Label>
                  <select 
                    value={summaryLength}
                    onChange={(e) => setSummaryLength(e.target.value)}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  >
                    <option value="s">Short</option>
                    <option value="m">Medium</option>
                    <option value="l">Long</option>
                  </select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="style">Summary Style</Label>
                  <select 
                    value={summaryStyle}
                    onChange={(e) => setSummaryStyle(e.target.value)}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  >
                    <option value="formal">Formal</option>
                    <option value="Academic">Academic</option>
                    <option value="Youtube">YouTube</option>
                    <option value="Custom">Custom</option>
                  </select>
                </div>

                {/* Custom Style Input */}
                {summaryStyle === 'Custom' && (
                  <div className="space-y-2">
                    <Label htmlFor="customStyle">Custom Style Instructions</Label>
                    <Input
                      id="customStyle"
                      value={customStyleText}
                      onChange={(e) => setCustomStyleText(e.target.value)}
                      placeholder="e.g., Write like a friendly teacher explaining to a student..."
                      className="w-full"
                    />
                  </div>
                )}
              </>
            )}

            <Button 
              className="w-full" 
              disabled={!selectedFile || isProcessing || backendStatus !== 'connected'}
              onClick={processDocument}
            >
              {isProcessing ? 'Processing...' : 'Process Document'}
            </Button>
          </div>
        </div>

        {/* Results Section */}
        {result && (
          <div className="mt-8">
            <h2 className="text-2xl font-semibold mb-4">Results</h2>
            <div className="border rounded-lg p-4 bg-card">
              {action === 'extract' && result.result ? (
                <ExtractionResultsTable result={result.result} />
              ) : action === 'summarize' && result.result ? (
                <SummarizationResultsDisplay 
                  result={result.result} 
                  length={summaryLength}
                  style={summaryStyle}
                />
              ) : action === 'tag' && result.result ? (
                <TaggingResultsDisplay result={result.result} />
              ) : (
                <pre className="text-sm bg-muted p-4 rounded overflow-auto">
                  {JSON.stringify(result, null, 2)}
                </pre>
              )}
            </div>
          </div>
        )}

        <div className="mt-8">
          <h2 className="text-2xl font-semibold mb-4">Recent Jobs</h2>
          <div className="border rounded-lg p-4">
            <p className="text-muted-foreground text-center">
              No jobs yet. Upload a document to get started.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

export default App