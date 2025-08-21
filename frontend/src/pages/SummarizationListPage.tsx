import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { DocumentListView } from '@/components/DocumentListView'
import { uploadDocument } from '@/services/api'

interface Document {
  id: string
  filename: string
  status: 'completed' | 'processing' | 'pending' | 'failed'
  confidence?: number
  uploadDate: string
  fileSize: number
  tags?: string[]
  extractStatus?: 'completed' | 'processing' | 'pending'
  summarizeStatus?: 'completed' | 'processing' | 'pending'
  tagStatus?: 'completed' | 'processing' | 'pending'
}

export function SummarizationListPage() {
  const navigate = useNavigate()

  const handleUpload = async (file: File) => {
    try {
      console.log('Uploading file:', file.name)
      const response = await uploadDocument(file)
      console.log('Upload successful:', response)
      // TODO: Refresh document list
    } catch (error) {
      console.error('Upload failed:', error)
      alert(`업로드 실패: ${error}`)
    }
  }

  const handleDocumentSelect = (document: Document) => {
    // Navigate to detail view
    navigate(`/summarize/detail/${document.id}`)
  }

  const handleSingleOperation = (document: Document) => {
    // Navigate to detail view and start summarization
    navigate(`/summarize/detail/${document.id}?start=true`)
  }

  const handleBatchOperation = async (documents: Document[]) => {
    const confirmed = window.confirm(
      `선택된 ${documents.length}개 문서를 요약하시겠습니까?`
    )
    
    if (confirmed) {
      console.log('Starting batch summarization for:', documents)
      // TODO: Implement batch summarization API call
      alert('일괄 정보요약이 시작되었습니다.')
    }
  }

  return (
    <DocumentListView
      operation="summarize"
      title="정보 요약"
      description="문서의 핵심 내용을 다양한 스타일로 요약하세요"
      onUpload={handleUpload}
      onDocumentSelect={handleDocumentSelect}
      onSingleOperation={handleSingleOperation}
      onBatchOperation={handleBatchOperation}
    />
  )
}