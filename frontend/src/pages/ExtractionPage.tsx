import { useState } from 'react'

export function ExtractionPage() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-foreground">정보 추출</h1>
        <p className="text-muted-foreground mt-2">
          문서에서 구조화된 정보를 추출하고 편집하세요
        </p>
      </div>
      
      <div className="border rounded-lg p-8 text-center bg-card">
        <h2 className="text-xl font-semibold mb-4">정보 추출 리스트 뷰</h2>
        <p className="text-muted-foreground">
          곧 구현될 예정입니다 - 문서 업로드, 목록 조회, 필터링 기능
        </p>
      </div>
    </div>
  )
}