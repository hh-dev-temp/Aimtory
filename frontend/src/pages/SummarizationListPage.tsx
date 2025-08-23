import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { DocumentListView } from '@/components/DocumentListView'
import { uploadDocument } from '@/services/api'
import type { DocumentInfo } from '@/services/api'

export function SummarizationListPage() {
  const navigate = useNavigate()

  const handleUpload = async (file: File) => {
    try {
      console.log('Uploading file:', file.name)
      const response = await uploadDocument(file)
      console.log('Upload successful:', response)
      
      // Navigate to detail view to process the uploaded document
      navigate(`/summarize/detail/${response.document_id}`)
    } catch (error) {
      console.error('Upload failed:', error)
      alert(`업로드 실패: ${error}`)
    }
  }

  const handleBulkUpload = async (documentIds: string[]) => {
    console.log(`Successfully uploaded ${documentIds.length} documents:`, documentIds)
    // Refresh the document list to show the new documents
    window.location.reload()
  }

  const handleDocumentSelect = (document: DocumentInfo) => {
    // Navigate to detail view
    navigate(`/summarize/detail/${document.document_id}`)
  }

  const handleSingleOperation = (document: DocumentInfo) => {
    // Navigate to detail view and start summarization
    navigate(`/summarize/detail/${document.document_id}?start=true`)
  }

  const handleBatchOperation = async (documents: DocumentInfo[]) => {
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
      onBulkUpload={handleBulkUpload}
      onDocumentSelect={handleDocumentSelect}
      onSingleOperation={handleSingleOperation}
      onBatchOperation={handleBatchOperation}
    />
  )
}