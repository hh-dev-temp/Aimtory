import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { DocumentListView } from '@/components/DocumentListView'
import { uploadDocument } from '@/services/api'
import type { DocumentInfo } from '@/services/api'

export function ExtractionListPage() {
  const navigate = useNavigate()

  const handleUpload = async (file: File) => {
    try {
      const response = await uploadDocument(file)
      
      // Navigate to detail view to process the uploaded document
      navigate(`/extract/detail/${response.document_id}`)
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
    navigate(`/extract/detail/${document.document_id}`)
  }

  const handleSingleOperation = (document: DocumentInfo) => {
    // Navigate to detail view and start extraction
    navigate(`/extract/detail/${document.document_id}?start=true`)
  }

  const handleBatchOperation = async (documents: DocumentInfo[]) => {
    const confirmed = window.confirm(
      `선택된 ${documents.length}개 문서의 정보를 추출하시겠습니까?`
    )
    
    if (confirmed) {
      // TODO: Implement batch extraction API call
      // Batch extraction started - should use toast notification in production
    }
  }

  return (
    <DocumentListView
      operation="extract"
      title="정보 추출"
      description="문서에서 구조화된 정보를 추출하고 관리하세요"
      onUpload={handleUpload}
      onBulkUpload={handleBulkUpload}
      onDocumentSelect={handleDocumentSelect}
      onSingleOperation={handleSingleOperation}
      onBatchOperation={handleBatchOperation}
    />
  )
}