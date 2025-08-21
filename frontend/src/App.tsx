import { useEffect, useState } from 'react'
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import { Navigation } from '@/components/Navigation'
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
            <Route path="/extract" element={<ExtractionPage />} />
            <Route path="/summarize" element={<SummarizationPage />} />
            <Route path="/tag" element={<TaggingPage />} />
          </Routes>
        </main>
      </div>
    </Router>
  )
}

export default App