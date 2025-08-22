import { Link, useLocation } from 'react-router-dom'
import { useState, useEffect } from 'react'
import { checkHealth } from '@/services/api'
import { Badge } from '@/components/ui/badge'

/**
 * Main navigation component for the Aimtory application.
 * 
 * Features:
 * - Tab-based navigation between Extract, Summarize, and Tag pages
 * - Real-time backend connection status monitoring
 * - Active route highlighting
 * - Bilingual labels (Korean/English)
 * 
 * The component automatically checks backend health on mount and displays
 * connection status with colored indicators.
 * 
 * @returns Navigation bar with tabs and status indicator
 */
export function Navigation() {
  const [backendStatus, setBackendStatus] = useState<'checking' | 'connected' | 'error'>('checking')
  const location = useLocation()

  // Check backend status on mount
  useEffect(() => {
    checkHealth()
      .then(() => setBackendStatus('connected'))
      .catch(() => setBackendStatus('error'))
  }, [])

  const navItems = [
    { path: '/extract', label: '정보 추출', description: 'Information Extraction' },
    { path: '/summarize', label: '정보 요약', description: 'Information Summarization' },
    { path: '/tag', label: '문서 태깅', description: 'Document Tagging' }
  ]

  const isActive = (path: string) => {
    return location.pathname.startsWith(path)
  }

  const getStatusBadge = () => {
    const config = {
      connected: { className: 'bg-green-100 text-green-800 border-green-200', text: '🟢 Connected' },
      error: { className: 'bg-red-100 text-red-800 border-red-200', text: '🔴 Disconnected' },
      checking: { className: 'bg-yellow-100 text-yellow-800 border-yellow-200', text: '🟡 Checking...' }
    }
    const status = config[backendStatus]
    return (
      <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium border ${status.className}`}>
        {status.text}
      </span>
    )
  }

  return (
    <div className="bg-white shadow-sm border-b">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <div className="flex items-center">
            <Link to="/extract" className="text-2xl font-bold text-gray-900">
              Aimtory Document AI
            </Link>
          </div>

          {/* Navigation Tabs */}
          <div className="flex space-x-1 bg-gray-100 p-1 rounded-lg">
            {navItems.map((item) => (
              <Link
                key={item.path}
                to={item.path}
                className={`px-6 py-2 rounded-md text-sm font-medium transition-all duration-200 ${
                  isActive(item.path)
                    ? 'bg-white text-gray-900 shadow-sm'
                    : 'text-gray-600 hover:text-gray-900 hover:bg-white hover:shadow-sm'
                }`}
              >
                <div className="text-center">
                  <div className="font-medium">{item.label}</div>
                  <div className="text-xs opacity-70">{item.description}</div>
                </div>
              </Link>
            ))}
          </div>

          {/* Backend Status */}
          <div className="flex items-center">
            {getStatusBadge()}
          </div>
        </div>
      </div>
    </div>
  )
}