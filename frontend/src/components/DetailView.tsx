import { ReactNode } from 'react'
import { Card } from '@/components/ui/card'
import { DocumentViewer } from './DocumentViewer'
import { cn } from '@/lib/utils'

interface DetailViewProps {
  leftPanel: ReactNode
  rightPanel: ReactNode
  className?: string
}

export function DetailView({ leftPanel, rightPanel, className }: DetailViewProps) {
  return (
    <div className={cn("min-h-screen bg-gray-50", className)}>
      <div className="h-screen flex">
        {/* Left Panel - Results/Processing */}
        <div className="flex-1 min-w-0 flex flex-col">
          <div className="flex-1 overflow-auto p-6">
            {leftPanel}
          </div>
        </div>

        {/* Resizable Divider */}
        <div className="w-1 bg-gray-200 hover:bg-gray-300 cursor-col-resize transition-colors" />

        {/* Right Panel - Document Preview */}
        <div className="flex-1 min-w-0 flex flex-col">
          <div className="flex-1 overflow-auto p-6">
            {rightPanel}
          </div>
        </div>
      </div>
    </div>
  )
}

interface DetailViewPanelProps {
  children: ReactNode
  title?: string
  description?: string
  className?: string
}

export function DetailViewPanel({ children, title, description, className }: DetailViewPanelProps) {
  return (
    <div className={cn("h-full flex flex-col", className)}>
      {(title || description) && (
        <div className="mb-6">
          {title && <h1 className="text-3xl font-bold text-gray-900">{title}</h1>}
          {description && <p className="text-gray-600 mt-2">{description}</p>}
        </div>
      )}
      <div className="flex-1 min-h-0">
        {children}
      </div>
    </div>
  )
}

interface DocumentPreviewPanelProps {
  file?: File | null
  fileName?: string
  filePath?: string
  fileSize?: number
  uploadPath?: string
}

export function DocumentPreviewPanel({ file, fileName, filePath, fileSize, uploadPath }: DocumentPreviewPanelProps) {
  return (
    <DetailViewPanel
      title="문서 미리보기"
      description={fileName ? `${fileName} ${fileSize ? `(${(fileSize / (1024 * 1024)).toFixed(2)} MB)` : ''}` : '업로드된 문서를 여기서 미리 볼 수 있습니다'}
    >
      <DocumentViewer 
        file={file || null}
        uploadPath={uploadPath}
        className="h-full"
      />
    </DetailViewPanel>
  )
}