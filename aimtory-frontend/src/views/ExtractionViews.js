import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import DocumentList from '../components/DocumentList';
import ExtractionDetail from '../components/ExtractionDetail';

function ExtractionViews() {
  return (
    <Routes>
      <Route 
        path="/" 
        element={<DocumentList type="extraction" title="정보 추출" />} 
      />
      <Route 
        path="/detail/:documentId" 
        element={<ExtractionDetail />} 
      />
    </Routes>
  );
}

export default ExtractionViews;