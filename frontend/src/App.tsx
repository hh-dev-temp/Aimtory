import { useEffect, useState } from 'react'
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import { Navigation } from '@/components/Navigation'
import { ExtractionListPage } from '@/pages/ExtractionListPage'
import { SummarizationListPage } from '@/pages/SummarizationListPage'
import { TaggingListPage } from '@/pages/TaggingListPage'
import { ExtractionPage } from '@/pages/ExtractionPage'
import { SummarizationPage } from '@/pages/SummarizationPage'
import { TaggingPage } from '@/pages/TaggingPage'
import { checkHealth } from '@/services/api'

function App() {
  const [backendStatus, setBackendStatus] = useState<'checking' | 'connected' | 'error'>('checking')

  // Check backend status on load
  useEffect(() => {
    checkHealth()
      .then(() => setBackendStatus('connected'))
      .catch(() => setBackendStatus('error'))
  }, [])

  return (
    <Router>
      <div className="min-h-screen bg-background">
        <Navigation />
        <main>
          <Routes>
            <Route path="/" element={<Navigate to="/extract" replace />} />
            
            {/* List Views - Main document management interfaces */}
            <Route path="/extract" element={<ExtractionListPage />} />
            <Route path="/summarize" element={<SummarizationListPage />} />
            <Route path="/tag" element={<TaggingListPage />} />
            
            {/* Detail Views - Document processing interfaces */}
            <Route path="/extract/detail/:id" element={<ExtractionPage />} />
            <Route path="/summarize/detail/:id" element={<SummarizationPage />} />
            <Route path="/tag/detail/:id" element={<TaggingPage />} />
          </Routes>
        </main>
      </div>
    </Router>
  )
}

export default App