import { useState, useEffect, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { MultiFileUpload } from './MultiFileUpload'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from '@/components/ui/table'
import { 
  Upload, 
  Search, 
  Filter,
  ChevronUp,
  ChevronDown,
  Play,
  Zap,
  Tags,
  Download,
  Eye,
  EyeOff,
  Trash2,
  RefreshCw
} from 'lucide-react'
import { getDocuments } from '@/services/api'
import type { DocumentInfo } from '@/services/api'

interface DocumentListViewProps {
  operation: 'extract' | 'summarize' | 'tag'
  title: string
  description: string
  onDocumentSelect?: (document: DocumentInfo) => void
  onUpload?: (file: File) => void
  onBulkUpload?: (documentIds: string[]) => void
  onSingleOperation?: (document: DocumentInfo) => void
  onBatchOperation?: (documents: DocumentInfo[]) => void
}

type SortField = 'filename' | 'status' | 'confidence' | 'uploadDate'
type SortDirection = 'asc' | 'desc'

export function DocumentListView({
  operation,
  title,
  description,
  onDocumentSelect,
  onUpload,
  onBulkUpload,
  onSingleOperation,
  onBatchOperation
}: DocumentListViewProps) {
  // Initialize with cached documents if available
  const [documents, setDocuments] = useState<DocumentInfo[]>(() => {
    try {
      const cached = localStorage.getItem('documentListCache')
      return cached ? JSON.parse(cached) : []
    } catch {
      return []
    }
  })
  const [selectedDocuments, setSelectedDocuments] = useState<string[]>([])
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [sortField, setSortField] = useState<SortField>('uploadDate')
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc')
  const [showFilters, setShowFilters] = useState(false)
  const [loading, setLoading] = useState(false) // Start false so list loads immediately
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [pageSize] = useState(20)

  // Fetch documents from API with retry logic
  const fetchDocuments = async (retryCount = 0) => {
    console.log(`[DEBUG] fetchDocuments called (retry ${retryCount})`);
    try {
      if (retryCount === 0) {
        setLoading(true)
        console.log(`[DEBUG] Setting loading to true`);
      }
      
      console.log(`[DEBUG] Calling getDocuments API...`);
      const response = await getDocuments({
        filename: searchTerm || undefined,
        status: statusFilter !== 'all' ? statusFilter : undefined,
        page,
        page_size: pageSize
      })
      
      console.log(`[DEBUG] Got ${response.documents?.length || 0} documents from API`);
      console.log(`[DEBUG] Documents array:`, response.documents);
      const docs = response.documents || []
      setDocuments(docs)
      setTotal(response.total || 0)
      setLoading(false)
      // Cache documents for next navigation
      localStorage.setItem('documentListCache', JSON.stringify(docs))
      console.log(`[DEBUG] Updated state, loading set to false`);
      console.log(`[DEBUG] Current documents state:`, docs);
      
    } catch (error: any) {
      console.error(`[DEBUG] Failed to fetch documents (attempt ${retryCount + 1}):`, error)
      console.error(`[DEBUG] Error code:`, error.code);
      console.error(`[DEBUG] Error message:`, error.message);
      
      // If timeout or network error and we haven't retried too much, retry
      if (retryCount < 3 && (error.code === 'ECONNABORTED' || error.code === 'ERR_NETWORK')) {
        console.log(`[DEBUG] Will retry in 2 seconds...`)
        setTimeout(() => {
          fetchDocuments(retryCount + 1)
        }, 2000)
      } else {
        // After all retries failed, stop loading
        console.log(`[DEBUG] All retries failed, stopping loading`);
        setLoading(false)
      }
    }
  }

  // Load documents on component mount and when filters change
  useEffect(() => {
    console.log(`[DEBUG] useEffect triggered - searchTerm: ${searchTerm}, statusFilter: ${statusFilter}, page: ${page}`);
    fetchDocuments()
  }, [searchTerm, statusFilter, page])

  // Get operation-specific status
  const getOperationStatus = (doc: DocumentInfo) => {
    let status: string
    switch (operation) {
      case 'extract': status = doc.extraction_status || 'NOT_STARTED'; break
      case 'summarize': status = doc.summary_status || 'NOT_STARTED'; break
      case 'tag': status = doc.tagging_status || 'NOT_STARTED'; break
      default: status = doc.status || 'NOT_STARTED'
    }
    
    // Normalize status values to match our UI expectations
    switch (status) {
      case 'COMPLETED':
      case 'completed':
      case 'success':
        return 'completed'
      case 'IN_PROGRESS':
      case 'in_progress':
      case 'PROCESSING':
      case 'processing':  
      case 'EXTRACTING':
      case 'SUMMARIZING': 
      case 'TAGGING':
      case 'running':
        return 'processing'
      case 'PENDING':
      case 'pending':
      case 'queued':
      case 'waiting':
      case 'UPLOADED':
        return 'pending'
      case 'FAILED':
      case 'failed':
      case 'ERROR':
      case 'error':
        return 'failed'
      case 'NOT_STARTED':
      case 'not_started':
      case 'not started':
      default:
        return 'pending'
    }
  }

  // Client-side filtering and sorting (API already handles server-side filtering)
  const filteredDocuments = documents
    .sort((a, b) => {
      // DEBUG: Log filtering
      if (documents.length > 0) {
        console.log(`[DEBUG] Filtering ${documents.length} documents`);
      }
      let aVal, bVal
      
      switch (sortField) {
        case 'filename':
          aVal = a.filename.toLowerCase()
          bVal = b.filename.toLowerCase()
          break
        case 'status':
          aVal = getOperationStatus(a)
          bVal = getOperationStatus(b)
          break
        case 'confidence':
          aVal = a.confidence_avg || 0
          bVal = b.confidence_avg || 0
          break
        case 'uploadDate':
          aVal = new Date(a.upload_date).getTime()
          bVal = new Date(b.upload_date).getTime()
          break
        default:
          return 0
      }
      
      if (aVal < bVal) return sortDirection === 'asc' ? -1 : 1
      if (aVal > bVal) return sortDirection === 'asc' ? 1 : -1
      return 0
    })
  
  // DEBUG: Log final filtered documents
  if (documents.length > 0) {
    console.log(`[DEBUG] Final filteredDocuments length:`, filteredDocuments.length);
  }

  // Handle sorting
  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc')
    } else {
      setSortField(field)
      setSortDirection('asc')
    }
  }

  // Handle selection
  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedDocuments(filteredDocuments.map(doc => doc.document_id))
    } else {
      setSelectedDocuments([])
    }
  }

  const handleSelectDocument = (docId: string, checked: boolean) => {
    if (checked) {
      setSelectedDocuments([...selectedDocuments, docId])
    } else {
      setSelectedDocuments(selectedDocuments.filter(id => id !== docId))
    }
  }

  // Get operation button text and icon
  const getOperationButton = () => {
    switch (operation) {
      case 'extract':
        return { text: '정보추출', icon: Zap, batchText: '일괄 정보추출' }
      case 'summarize':
        return { text: '정보요약', icon: Play, batchText: '일괄 정보요약' }
      case 'tag':
        return { text: '태그생성', icon: Tags, batchText: '일괄 태그생성' }
    }
  }

  const { text: operationText, icon: OperationIcon, batchText } = getOperationButton()

  // Status badge styling with animations
  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'completed':
        return (
          <Badge variant="default" className="bg-green-100 text-green-800 border-green-200">
            <span className="flex items-center gap-1">
              <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
              </svg>
              완료
            </span>
          </Badge>
        )
      case 'processing':
        return (
          <Badge variant="default" className="bg-blue-100 text-blue-800 border-blue-200">
            <span className="flex items-center gap-1">
              <svg className="animate-spin h-3 w-3" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              진행중
            </span>
          </Badge>
        )
      case 'pending':
        return (
          <Badge variant="secondary" className="bg-gray-100 text-gray-700 border-gray-300">
            <span className="flex items-center gap-1">
              <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd" />
              </svg>
              대기
            </span>
          </Badge>
        )
      case 'failed':
        return (
          <Badge variant="destructive" className="bg-red-100 text-red-800 border-red-200">
            <span className="flex items-center gap-1">
              <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
              </svg>
              실패
            </span>
          </Badge>
        )
      default:
        return (
          <Badge variant="outline" className="bg-gray-50 text-gray-500">
            <span className="flex items-center gap-1">
              <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
              </svg>
              미처리
            </span>
          </Badge>
        )
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-3xl font-bold text-gray-900">{title}</h1>
          <p className="text-gray-600 mt-2">{description}</p>
        </div>

        {/* Upload Section */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Upload className="h-5 w-5" />
              파일 업로드
            </CardTitle>
            <CardDescription>
              PDF, 이미지, 텍스트 파일을 업로드하여 문서를 관리하세요
            </CardDescription>
          </CardHeader>
          <CardContent>
            <MultiFileUpload 
              onUploadComplete={onBulkUpload || (() => {})}
              maxFiles={20}
            />
          </CardContent>
        </Card>

        {/* Controls Section */}
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-4">
                <div className="relative">
                  <Search className="h-4 w-4 absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
                  <Input
                    placeholder="파일명 검색..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10 w-64"
                  />
                </div>
                <Button
                  variant="outline"
                  onClick={() => setShowFilters(!showFilters)}
                  className="flex items-center gap-2"
                >
                  <Filter className="h-4 w-4" />
                  필터
                </Button>
                <Button
                  variant="outline"
                  onClick={fetchDocuments}
                  className="flex items-center gap-2"
                >
                  <RefreshCw className="h-4 w-4" />
                  새로고침
                </Button>
              </div>

              {selectedDocuments.length > 0 && (
                <div className="flex items-center gap-2">
                  <span className="text-sm text-gray-600">
                    {selectedDocuments.length}개 선택됨
                  </span>
                  <Button
                    onClick={() => {
                      const selected = documents.filter(doc => 
                        selectedDocuments.includes(doc.document_id)
                      )
                      onBatchOperation?.(selected)
                    }}
                    className="flex items-center gap-2"
                  >
                    <OperationIcon className="h-4 w-4" />
                    {batchText}
                  </Button>
                </div>
              )}
            </div>

            {/* Filters */}
            {showFilters && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 bg-gray-50 rounded-lg">
                <div>
                  <Label>상태 필터</Label>
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="w-full mt-1 p-2 border rounded-md"
                  >
                    <option value="all">전체</option>
                    <option value="completed">완료</option>
                    <option value="processing">진행중</option>
                    <option value="pending">대기</option>
                    <option value="failed">실패</option>
                  </select>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Document Table */}
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12">
                    <Checkbox
                      checked={
                        filteredDocuments.length > 0 && 
                        selectedDocuments.length === filteredDocuments.length
                      }
                      onCheckedChange={handleSelectAll}
                    />
                  </TableHead>
                  <TableHead 
                    className="cursor-pointer hover:bg-gray-50"
                    onClick={() => handleSort('filename')}
                  >
                    <div className="flex items-center gap-1">
                      파일명
                      {sortField === 'filename' && (
                        sortDirection === 'asc' ? 
                        <ChevronUp className="h-4 w-4" /> : 
                        <ChevronDown className="h-4 w-4" />
                      )}
                    </div>
                  </TableHead>
                  <TableHead 
                    className="cursor-pointer hover:bg-gray-50"
                    onClick={() => handleSort('status')}
                  >
                    <div className="flex items-center gap-1">
                      상태
                      {sortField === 'status' && (
                        sortDirection === 'asc' ? 
                        <ChevronUp className="h-4 w-4" /> : 
                        <ChevronDown className="h-4 w-4" />
                      )}
                    </div>
                  </TableHead>
                  <TableHead 
                    className="cursor-pointer hover:bg-gray-50"
                    onClick={() => handleSort('confidence')}
                  >
                    <div className="flex items-center gap-1">
                      신뢰도
                      {sortField === 'confidence' && (
                        sortDirection === 'asc' ? 
                        <ChevronUp className="h-4 w-4" /> : 
                        <ChevronDown className="h-4 w-4" />
                      )}
                    </div>
                  </TableHead>
                  <TableHead 
                    className="cursor-pointer hover:bg-gray-50"
                    onClick={() => handleSort('uploadDate')}
                  >
                    <div className="flex items-center gap-1">
                      업로드 날짜
                      {sortField === 'uploadDate' && (
                        sortDirection === 'asc' ? 
                        <ChevronUp className="h-4 w-4" /> : 
                        <ChevronDown className="h-4 w-4" />
                      )}
                    </div>
                  </TableHead>
                  {operation === 'tag' && (
                    <TableHead>태그</TableHead>
                  )}
                  <TableHead className="text-right">작업</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {console.log(`[RENDER DEBUG] Rendering ${filteredDocuments.length} documents in table`)}
                {filteredDocuments.map((document) => (
                  <TableRow
                    key={document.document_id}
                    className="cursor-pointer hover:bg-gray-50"
                    onClick={(e) => {
                      if (e.target instanceof HTMLInputElement) return
                      onDocumentSelect?.(document)
                    }}
                  >
                    <TableCell>
                      <Checkbox
                        checked={selectedDocuments.includes(document.document_id)}
                        onCheckedChange={(checked) => 
                          handleSelectDocument(document.document_id, checked as boolean)
                        }
                        onClick={(e) => e.stopPropagation()}
                      />
                    </TableCell>
                    <TableCell className="font-medium">
                      {document.filename}
                      <div className="text-sm text-gray-500">
                        {(document.file_size / (1024 * 1024)).toFixed(1)} MB
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="space-y-1">
                        {getStatusBadge(getOperationStatus(document))}
                        {/* Show operation-specific confidence if available */}
                        {operation === 'extract' && document.extraction_confidence && (
                          <div className="text-xs text-gray-500">
                            추출 신뢰도: {(document.extraction_confidence * 100).toFixed(0)}%
                          </div>
                        )}
                        {operation === 'summarize' && document.summary_confidence && (
                          <div className="text-xs text-gray-500">
                            요약 신뢰도: {(document.summary_confidence * 100).toFixed(0)}%
                          </div>
                        )}
                        {operation === 'tag' && document.tagging_confidence && (
                          <div className="text-xs text-gray-500">
                            태그 신뢰도: {(document.tagging_confidence * 100).toFixed(0)}%
                          </div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="space-y-1">
                        {(() => {
                          // Get operation-specific confidence
                          let operationConfidence: number | undefined;
                          switch (operation) {
                            case 'extract':
                              operationConfidence = document.extraction_confidence;
                              break;
                            case 'summarize':
                              operationConfidence = document.summary_confidence;
                              break;
                            case 'tag':
                              operationConfidence = document.tagging_confidence;
                              break;
                            default:
                              operationConfidence = document.confidence_avg;
                          }

                          return operationConfidence && operationConfidence > 0 ? (
                            <>
                              <div className="font-medium">
                                {(operationConfidence * 100).toFixed(0)}%
                              </div>
                              {/* Visual confidence indicator */}
                              <div className="w-full bg-gray-200 rounded-full h-1.5">
                                <div 
                                  className={`h-1.5 rounded-full ${
                                    operationConfidence >= 0.8 ? 'bg-green-500' :
                                    operationConfidence >= 0.6 ? 'bg-yellow-500' : 'bg-red-500'
                                  }`}
                                  style={{ width: `${operationConfidence * 100}%` }}
                                />
                              </div>
                            </>
                          ) : (
                            <span className="text-gray-400">-</span>
                          );
                        })()}
                      </div>
                    </TableCell>
                    <TableCell>
                      {new Date(document.upload_date).toLocaleDateString('ko-KR')}
                    </TableCell>
                    {operation === 'tag' && (
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {document.tags_preview?.slice(0, 2).map((tag, index) => (
                            <Badge key={index} variant="outline" className="text-xs">
                              {tag}
                            </Badge>
                          ))}
                          {document.tags_preview && document.tags_preview.length > 2 && (
                            <Badge variant="outline" className="text-xs">
                              +{document.tags_preview.length - 2}
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                    )}
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation()
                            onSingleOperation?.(document)
                          }}
                          className="flex items-center gap-1"
                        >
                          <OperationIcon className="h-3 w-3" />
                          {operationText}
                        </Button>
                        <Button size="sm" variant="outline">
                          <Download className="h-3 w-3" />
                        </Button>
                        <Button size="sm" variant="outline">
                          <Eye className="h-3 w-3" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            {!loading && filteredDocuments.length === 0 && (
              <div className="text-center py-12">
                <div className="text-gray-500">
                  <div className="text-4xl mb-4">📄</div>
                  <p className="text-lg">문서가 없습니다</p>
                  <p className="text-sm">파일을 업로드하여 시작하세요</p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Summary Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="pt-6">
              <div className="text-2xl font-bold">{documents.length}</div>
              <p className="text-sm text-gray-600">총 문서</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="text-2xl font-bold text-green-600">
                {documents.filter(d => getOperationStatus(d) === 'completed').length}
              </div>
              <p className="text-sm text-gray-600">완료</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="text-2xl font-bold text-blue-600">
                {documents.filter(d => getOperationStatus(d) === 'processing').length}
              </div>
              <p className="text-sm text-gray-600">진행중</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="text-2xl font-bold text-gray-600">
                {documents.filter(d => getOperationStatus(d) === 'pending').length}
              </div>
              <p className="text-sm text-gray-600">대기</p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}