import React from 'react';
import { Routes, Route } from 'react-router-dom';
import DocumentList from '../components/DocumentList';
import SummarizationDetail from '../components/SummarizationDetail';

function SummarizationViews() {
  return (
    <Routes>
      <Route 
        path="/" 
        element={<DocumentList type="summarization" title="정보 요약" />} 
      />
      <Route 
        path="/detail/:documentId" 
        element={<SummarizationDetail />} 
      />
    </Routes>
  );
}

export default SummarizationViews;