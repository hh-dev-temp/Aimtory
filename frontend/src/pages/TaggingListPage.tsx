import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { DocumentListView } from '@/components/DocumentListView'
import { uploadDocument } from '@/services/api'
import type { DocumentInfo } from '@/services/api'

export function TaggingListPage() {
  const navigate = useNavigate()

  const handleUpload = async (file: File) => {
    try {
      
      const response = await uploadDocument(file)
      
      
      // Navigate to detail view to process the uploaded document
      navigate(`/tag/detail/${response.document_id}`)
    } catch (error) {
      
      // Upload failed - should use toast notification in production
    }
  }

  const handleBulkUpload = async (documentIds: string[]) => {
    
    // Refresh the document list to show the new documents
    window.location.reload()
  }

  const handleDocumentSelect = (document: DocumentInfo) => {
    // Navigate to detail view
    navigate(`/tag/detail/${document.document_id}`)
  }

  const handleSingleOperation = (document: DocumentInfo) => {
    // Navigate to detail view and start tagging
    navigate(`/tag/detail/${document.document_id}?start=true`)
  }

  const handleBatchOperation = async (documents: DocumentInfo[]) => {
    const confirmed = window.confirm(
      `선택된 ${documents.length}개 문서의 태그를 생성하시겠습니까?`
    )
    
    if (confirmed) {
      
      // TODO: Implement batch tagging API call  
      // Batch tagging started - should use toast notification in production
    }
  }

  return (
    <DocumentListView
      operation="tag"
      title="문서 태깅"
      description="문서에 자동으로 태깅을 생성하고 관리하세요"
      onUpload={handleUpload}
      onBulkUpload={handleBulkUpload}
      onDocumentSelect={handleDocumentSelect}
      onSingleOperation={handleSingleOperation}
      onBatchOperation={handleBatchOperation}
    />
  )
}