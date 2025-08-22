import { useState, useCallback } from 'react'
import { Document, Page, pdfjs } from 'react-pdf'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut, RotateCw } from 'lucide-react'

// Import API base URL for consistent server communication
const API_BASE_URL = 'http://localhost:8003'

// Set up PDF.js worker - using local file matching react-pdf version
pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs'

// Alternative: you can also use CDN with matching version
// pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`

interface PDFViewerProps {
  file?: File | null
  uploadPath?: string
  className?: string
}

export function PDFViewer({ file, uploadPath, className }: PDFViewerProps) {
  const [numPages, setNumPages] = useState<number>(0)
  const [pageNumber, setPageNumber] = useState(1)
  const [scale, setScale] = useState(1.0)
  const [rotation, setRotation] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const onDocumentLoadSuccess = useCallback(({ numPages }: { numPages: number }) => {
    setNumPages(numPages)
    setLoading(false)
    setError(null)
  }, [])

  const onDocumentLoadError = useCallback((error: Error) => {
    console.error('PDF load error:', error)
    console.error('Error details:', {
      name: error.name,
      message: error.message,
      stack: error.stack
    })
    setError(`PDF를 불러올 수 없습니다: ${error.message}`)
    setLoading(false)
  }, [])

  const goToPrevPage = () => {
    setPageNumber(page => Math.max(1, page - 1))
  }

  const goToNextPage = () => {
    setPageNumber(page => Math.min(numPages, page + 1))
  }

  const zoomIn = () => {
    setScale(scale => Math.min(3.0, scale + 0.2))
  }

  const zoomOut = () => {
    setScale(scale => Math.max(0.5, scale - 0.2))
  }

  const rotate = () => {
    setRotation(rotation => (rotation + 90) % 360)
  }

  // Determine the document source
  const documentSource = file || (uploadPath ? `${API_BASE_URL}${uploadPath}` : null)
  
  if (!documentSource) {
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

  return (
    <Card className={`h-full flex flex-col ${className}`}>
      {/* PDF Toolbar */}
      <div className="flex items-center justify-between p-4 border-b bg-gray-50">
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={goToPrevPage}
            disabled={pageNumber <= 1}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="text-sm font-medium">
            {numPages > 0 ? `${pageNumber} / ${numPages}` : '로딩중...'}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={goToNextPage}
            disabled={pageNumber >= numPages}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={zoomOut}>
            <ZoomOut className="h-4 w-4" />
          </Button>
          <span className="text-sm font-medium min-w-[60px] text-center">
            {Math.round(scale * 100)}%
          </span>
          <Button variant="outline" size="sm" onClick={zoomIn}>
            <ZoomIn className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="sm" onClick={rotate}>
            <RotateCw className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* PDF Content */}
      <div className="flex-1 overflow-auto bg-gray-100 p-4">
        <div className="flex justify-center">
          {loading && (
            <div className="flex items-center justify-center h-96">
              <div className="text-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
                <p>PDF를 불러오는 중...</p>
              </div>
            </div>
          )}

          {error && (
            <div className="flex items-center justify-center h-96">
              <div className="text-center text-red-600">
                <div className="text-4xl mb-4">⚠️</div>
                <p>{error}</p>
              </div>
            </div>
          )}

          {!error && (
            <Document
              file={documentSource}
              onLoadSuccess={onDocumentLoadSuccess}
              onLoadError={onDocumentLoadError}
              loading=""
              error=""
            >
              <Page
                pageNumber={pageNumber}
                scale={scale}
                rotate={rotation}
                renderTextLayer={false}
                renderAnnotationLayer={false}
                className="shadow-lg"
              />
            </Document>
          )}
        </div>
      </div>

      {/* PDF Info */}
      {numPages > 0 && (
        <div className="p-2 border-t bg-gray-50 text-xs text-gray-600 text-center">
          PDF 문서 • {numPages} 페이지 • 확대/축소 및 회전 가능
        </div>
      )}
    </Card>
  )
}