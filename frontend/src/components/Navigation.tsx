import { Link, useLocation } from 'react-router-dom'
import { useState, useEffect } from 'react'
import { checkHealth } from '@/services/api'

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

  return (
    <nav className="border-b bg-background">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16">
          <div className="flex">
            {/* Logo */}
            <div className="flex-shrink-0 flex items-center">
              <Link to="/extract" className="text-xl font-bold text-foreground">
                Aimtory Document AI
              </Link>
            </div>
            
            {/* Navigation tabs */}
            <div className="hidden sm:ml-6 sm:flex sm:space-x-8">
              {navItems.map((item) => (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`inline-flex items-center px-1 pt-1 border-b-2 text-sm font-medium transition-colors ${
                    isActive(item.path)
                      ? 'border-primary text-primary'
                      : 'border-transparent text-muted-foreground hover:border-gray-300 hover:text-foreground'
                  }`}
                >
                  <div className="text-center">
                    <div className="font-medium">{item.label}</div>
                    <div className="text-xs opacity-70">{item.description}</div>
                  </div>
                </Link>
              ))}
            </div>
          </div>

          {/* Backend status indicator */}
          <div className="flex items-center">
            <div className="flex items-center space-x-2">
              <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                backendStatus === 'connected' 
                  ? 'bg-green-100 text-green-800' 
                  : backendStatus === 'error'
                  ? 'bg-red-100 text-red-800'
                  : 'bg-yellow-100 text-yellow-800'
              }`}>
                {backendStatus === 'connected' 
                  ? '🟢 Backend Connected' 
                  : backendStatus === 'error'
                  ? '🔴 Backend Disconnected'
                  : '🟡 Checking Backend...'}
              </span>
            </div>
          </div>
        </div>
      </div>
      
      {/* Mobile navigation */}
      <div className="sm:hidden">
        <div className="pt-2 pb-3 space-y-1">
          {navItems.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              className={`block pl-3 pr-4 py-2 border-l-4 text-sm font-medium transition-colors ${
                isActive(item.path)
                  ? 'border-primary text-primary bg-primary/10'
                  : 'border-transparent text-muted-foreground hover:border-gray-300 hover:text-foreground hover:bg-gray-50'
              }`}
            >
              <div>{item.label}</div>
              <div className="text-xs opacity-70">{item.description}</div>
            </Link>
          ))}
        </div>
      </div>
    </nav>
  )
}