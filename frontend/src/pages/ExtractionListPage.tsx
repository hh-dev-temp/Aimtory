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

export function ExtractionListPage() {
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
    navigate(`/extract/detail/${document.id}`)
  }

  const handleSingleOperation = (document: Document) => {
    // Navigate to detail view and start extraction
    navigate(`/extract/detail/${document.id}?start=true`)
  }

  const handleBatchOperation = async (documents: Document[]) => {
    const confirmed = window.confirm(
      `선택된 ${documents.length}개 문서의 정보를 추출하시겠습니까?`
    )
    
    if (confirmed) {
      console.log('Starting batch extraction for:', documents)
      // TODO: Implement batch extraction API call
      alert('일괄 정보추출이 시작되었습니다.')
    }
  }

  return (
    <DocumentListView
      operation="extract"
      title="정보 추출"
      description="문서에서 구조화된 정보를 추출하고 관리하세요"
      onUpload={handleUpload}
      onDocumentSelect={handleDocumentSelect}
      onSingleOperation={handleSingleOperation}
      onBatchOperation={handleBatchOperation}
    />
  )
}