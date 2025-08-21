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

export function TaggingListPage() {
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
    navigate(`/tag/detail/${document.id}`)
  }

  const handleSingleOperation = (document: Document) => {
    // Navigate to detail view and start tagging
    navigate(`/tag/detail/${document.id}?start=true`)
  }

  const handleBatchOperation = async (documents: Document[]) => {
    const confirmed = window.confirm(
      `선택된 ${documents.length}개 문서의 태그를 생성하시겠습니까?`
    )
    
    if (confirmed) {
      console.log('Starting batch tagging for:', documents)
      // TODO: Implement batch tagging API call  
      alert('일괄 태그생성이 시작되었습니다.')
    }
  }

  return (
    <DocumentListView
      operation="tag"
      title="문서 태깅"
      description="문서에 자동으로 태깅을 생성하고 관리하세요"
      onUpload={handleUpload}
      onDocumentSelect={handleDocumentSelect}
      onSingleOperation={handleSingleOperation}
      onBatchOperation={handleBatchOperation}
    />
  )
}