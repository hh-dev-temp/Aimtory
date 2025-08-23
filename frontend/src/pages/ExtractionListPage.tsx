import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { DocumentListView } from '@/components/DocumentListView'
import { uploadDocument } from '@/services/api'
import type { DocumentInfo } from '@/services/api'

export function ExtractionListPage() {
  const navigate = useNavigate()

  const handleUpload = async (file: File) => {
    try {
      console.log('Uploading file:', file.name)
      const response = await uploadDocument(file)
      console.log('Upload successful:', response)
      
      // Navigate to detail view to process the uploaded document
      navigate(`/extract/detail/${response.document_id}`)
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
      onBulkUpload={handleBulkUpload}
      onDocumentSelect={handleDocumentSelect}
      onSingleOperation={handleSingleOperation}
      onBatchOperation={handleBatchOperation}
    />
  )
}