import React from 'react';
import { Routes, Route } from 'react-router-dom';
import DocumentList from '../components/DocumentList';
import TaggingDetail from '../components/TaggingDetail';

function TaggingViews() {
  return (
    <Routes>
      <Route 
        path="/" 
        element={<DocumentList type="tagging" title="문서 태깅" />} 
      />
      <Route 
        path="/detail/:documentId" 
        element={<TaggingDetail />} 
      />
    </Routes>
  );
}

export default TaggingViews;