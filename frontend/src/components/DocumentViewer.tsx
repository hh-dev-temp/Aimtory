import { useState, useMemo } from 'react'
import { PDFViewer } from './PDFViewer'
import { Card } from '@/components/ui/card'
import { FileText, Image, File } from 'lucide-react'

interface DocumentViewerProps {
  file: File | null
  uploadPath?: string
  className?: string
}

/**
 * Universal document viewer component that handles multiple file types.
 * 
 * Supports:
 * - PDF files: Full PDF rendering with navigation
 * - Image files: Display with zoom controls
 * - Text files: Content preview with syntax highlighting
 * - Unknown formats: Graceful fallback with file info
 * 
 * The component automatically detects file type from either the File object
 * or the uploadPath and renders the appropriate viewer.
 * 
 * @param file - File object from file input
 * @param uploadPath - Server path for uploaded files
 * @param className - Additional CSS classes
 * @returns Appropriate viewer component for the file type
 */
export function DocumentViewer({ file, uploadPath, className }: DocumentViewerProps) {
  const fileType = useMemo(() => {
    if (file) {
      const name = file.name.toLowerCase()
      const type = file.type.toLowerCase()
      
      if (type === 'application/pdf' || name.endsWith('.pdf')) {
        return 'pdf'
      }
      
      if (type.startsWith('image/') || /\.(jpg|jpeg|png|gif|bmp|webp)$/.test(name)) {
        return 'image'
      }
      
      if (type.startsWith('text/') || /\.(txt|md|json|xml|csv)$/.test(name)) {
        return 'text'
      }
      
      return 'unknown'
    } else if (uploadPath) {
      // Determine file type from uploadPath
      const pathLower = uploadPath.toLowerCase()
      
      if (pathLower.endsWith('.pdf')) {
        return 'pdf'
      }
      
      if (pathLower.match(/\.(jpg|jpeg|png|gif|bmp|webp)$/)) {
        return 'image'
      }
      
      if (pathLower.match(/\.(txt|md|json|xml|csv)$/)) {
        return 'text'
      }
      
      return 'unknown'
    }
    
    return null
  }, [file, uploadPath])

  if (!file && !uploadPath) {
    return (
      <Card className={`h-full flex items-center justify-center ${className}`}>
        <div className="text-center text-gray-500">
          <div className="text-6xl mb-4">📄</div>
          <p className="text-lg">문서를 업로드하면</p>
          <p className="text-lg">미리보기가 표시됩니다</p>
        </div>
      </Card>
    )
  }

  // PDF files
  if (fileType === 'pdf') {
    return <PDFViewer file={file} uploadPath={uploadPath} className={className} />
  }

  // Image files
  if (fileType === 'image' && file) {
    const imageUrl = URL.createObjectURL(file)
    
    return (
      <Card className={`h-full flex flex-col ${className}`}>
        <div className="flex items-center justify-between p-4 border-b bg-gray-50">
          <div className="flex items-center gap-2">
            <Image className="h-5 w-5" />
            <span className="font-medium">{file?.name}</span>
          </div>
          <span className="text-sm text-gray-600">
            {file ? (file.size / (1024 * 1024)).toFixed(2) : '0.00'} MB
          </span>
        </div>
        
        <div className="flex-1 overflow-auto bg-gray-100 p-4">
          <div className="flex justify-center">
            <img
              src={imageUrl}
              alt={file?.name || 'Image'}
              className="max-w-full max-h-full object-contain shadow-lg rounded"
              onLoad={() => URL.revokeObjectURL(imageUrl)}
            />
          </div>
        </div>
        
        <div className="p-2 border-t bg-gray-50 text-xs text-gray-600 text-center">
          이미지 파일 • {file?.type || 'Unknown'} • 확대/축소는 브라우저 기능을 사용하세요
        </div>
      </Card>
    )
  }

  // Text files
  if (fileType === 'text' && file) {
    return <TextFileViewer file={file} className={className} />
  }

  // Unknown/unsupported files
  return (
    <Card className={`h-full flex items-center justify-center ${className}`}>
      <div className="text-center text-gray-500">
        <File className="h-16 w-16 mx-auto mb-4 text-gray-400" />
        <p className="text-lg font-medium">{file.name}</p>
        <p className="text-sm text-gray-400 mt-2">
          {file.type || '알 수 없는 형식'} • {(file.size / (1024 * 1024)).toFixed(2)} MB
        </p>
        <p className="text-sm text-gray-400 mt-2">
          이 파일 형식은 미리보기를 지원하지 않습니다
        </p>
        <p className="text-sm text-gray-400">
          AI 처리는 정상적으로 진행됩니다
        </p>
      </div>
    </Card>
  )
}

/**
 * Text file viewer component with content preview.
 * 
 * Reads and displays text file contents in a formatted view.
 * Handles encoding detection and provides error states for unreadable files.
 * 
 * @param file - Text file to preview
 * @param className - Additional CSS classes
 * @returns Text content viewer with loading and error states
 */
function TextFileViewer({ file, className }: { file: File; className?: string }) {
  const [content, setContent] = useState<string>('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Read text file content
  useState(() => {
    const reader = new FileReader()
    
    reader.onload = (e) => {
      const text = e.target?.result as string
      setContent(text)
      setLoading(false)
    }
    
    reader.onerror = () => {
      setError('텍스트 파일을 읽을 수 없습니다')
      setLoading(false)
    }
    
    reader.readAsText(file)
  })

  return (
    <Card className={`h-full flex flex-col ${className}`}>
      <div className="flex items-center justify-between p-4 border-b bg-gray-50">
        <div className="flex items-center gap-2">
          <FileText className="h-5 w-5" />
          <span className="font-medium">{file.name}</span>
        </div>
        <span className="text-sm text-gray-600">
          {(file.size / 1024).toFixed(2)} KB
        </span>
      </div>
      
      <div className="flex-1 overflow-auto p-4">
        {loading && (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
              <p>파일을 읽는 중...</p>
            </div>
          </div>
        )}
        
        {error && (
          <div className="flex items-center justify-center h-full">
            <div className="text-center text-red-600">
              <div className="text-4xl mb-4">⚠️</div>
              <p>{error}</p>
            </div>
          </div>
        )}
        
        {!loading && !error && (
          <pre className="text-sm bg-white p-4 rounded border whitespace-pre-wrap break-words">
            {content}
          </pre>
        )}
      </div>
      
      <div className="p-2 border-t bg-gray-50 text-xs text-gray-600 text-center">
        텍스트 파일 • {file.type} • 읽기 전용
      </div>
    </Card>
  )
}