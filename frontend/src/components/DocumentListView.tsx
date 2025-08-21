import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { FileUpload } from '@/components/ui/file-upload'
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
  Trash2
} from 'lucide-react'

// Types for document management
interface Document {
  id: string
  filename: string
  status: 'completed' | 'processing' | 'pending' | 'failed'
  confidence?: number
  uploadDate: string
  fileSize: number
  tags?: string[]
  extractStatus?: 'completed' | 'processing' | 'pending'
  summarizeStatus?: 'completed' | 'processing' | 'pending'
  tagStatus?: 'completed' | 'processing' | 'pending'
}

interface DocumentListViewProps {
  operation: 'extract' | 'summarize' | 'tag'
  title: string
  description: string
  onDocumentSelect?: (document: Document) => void
  onUpload?: (file: File) => void
  onSingleOperation?: (document: Document) => void
  onBatchOperation?: (documents: Document[]) => void
}

// Mock data for development - will be replaced with real API calls
const mockDocuments: Document[] = [
  {
    id: '1',
    filename: 'contract_2024.pdf',
    status: 'completed',
    confidence: 0.95,
    uploadDate: '2025-08-21',
    fileSize: 2048000,
    extractStatus: 'completed',
    summarizeStatus: 'pending',
    tagStatus: 'completed',
    tags: ['계약서', '법무']
  },
  {
    id: '2',
    filename: 'invoice_jan.pdf',
    status: 'processing',
    confidence: 0.87,
    uploadDate: '2025-08-20',
    fileSize: 1536000,
    extractStatus: 'processing',
    summarizeStatus: 'pending',
    tagStatus: 'pending',
  },
  {
    id: '3',
    filename: 'report_q4.pdf',
    status: 'pending',
    uploadDate: '2025-08-19',
    fileSize: 3072000,
    extractStatus: 'pending',
    summarizeStatus: 'pending',
    tagStatus: 'pending',
  },
  {
    id: '4',
    filename: 'presentation.pdf',
    status: 'completed',
    confidence: 0.92,
    uploadDate: '2025-08-18',
    fileSize: 5120000,
    extractStatus: 'completed',
    summarizeStatus: 'completed',
    tagStatus: 'completed',
    tags: ['프레젠테이션', '회의']
  },
]

type SortField = 'filename' | 'status' | 'confidence' | 'uploadDate'
type SortDirection = 'asc' | 'desc'

export function DocumentListView({
  operation,
  title,
  description,
  onDocumentSelect,
  onUpload,
  onSingleOperation,
  onBatchOperation
}: DocumentListViewProps) {
  const [documents, setDocuments] = useState<Document[]>(mockDocuments)
  const [selectedDocuments, setSelectedDocuments] = useState<string[]>([])
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [sortField, setSortField] = useState<SortField>('uploadDate')
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc')
  const [showFilters, setShowFilters] = useState(false)

  // Get operation-specific status
  const getOperationStatus = (doc: Document) => {
    switch (operation) {
      case 'extract': return doc.extractStatus || 'pending'
      case 'summarize': return doc.summarizeStatus || 'pending'  
      case 'tag': return doc.tagStatus || 'pending'
      default: return doc.status
    }
  }

  // Filter and sort documents
  const filteredDocuments = documents
    .filter(doc => {
      const matchesSearch = doc.filename.toLowerCase().includes(searchTerm.toLowerCase())
      const matchesStatus = statusFilter === 'all' || getOperationStatus(doc) === statusFilter
      return matchesSearch && matchesStatus
    })
    .sort((a, b) => {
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
          aVal = a.confidence || 0
          bVal = b.confidence || 0
          break
        case 'uploadDate':
          aVal = new Date(a.uploadDate).getTime()
          bVal = new Date(b.uploadDate).getTime()
          break
        default:
          return 0
      }
      
      if (aVal < bVal) return sortDirection === 'asc' ? -1 : 1
      if (aVal > bVal) return sortDirection === 'asc' ? 1 : -1
      return 0
    })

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
      setSelectedDocuments(filteredDocuments.map(doc => doc.id))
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

  // Status badge styling
  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'completed':
        return <Badge variant="default" className="bg-green-100 text-green-800">완료</Badge>
      case 'processing':
        return <Badge variant="default" className="bg-blue-100 text-blue-800">진행중</Badge>
      case 'pending':
        return <Badge variant="secondary">대기</Badge>
      case 'failed':
        return <Badge variant="destructive">실패</Badge>
      default:
        return <Badge variant="secondary">-</Badge>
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
            <FileUpload onFileSelect={onUpload} />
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
              </div>

              {selectedDocuments.length > 0 && (
                <div className="flex items-center gap-2">
                  <span className="text-sm text-gray-600">
                    {selectedDocuments.length}개 선택됨
                  </span>
                  <Button
                    onClick={() => {
                      const selected = documents.filter(doc => 
                        selectedDocuments.includes(doc.id)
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
                {filteredDocuments.map((document) => (
                  <TableRow
                    key={document.id}
                    className="cursor-pointer hover:bg-gray-50"
                    onClick={(e) => {
                      if (e.target instanceof HTMLInputElement) return
                      onDocumentSelect?.(document)
                    }}
                  >
                    <TableCell>
                      <Checkbox
                        checked={selectedDocuments.includes(document.id)}
                        onCheckedChange={(checked) => 
                          handleSelectDocument(document.id, checked as boolean)
                        }
                        onClick={(e) => e.stopPropagation()}
                      />
                    </TableCell>
                    <TableCell className="font-medium">
                      {document.filename}
                      <div className="text-sm text-gray-500">
                        {(document.fileSize / (1024 * 1024)).toFixed(1)} MB
                      </div>
                    </TableCell>
                    <TableCell>
                      {getStatusBadge(getOperationStatus(document))}
                    </TableCell>
                    <TableCell>
                      {document.confidence ? 
                        `${(document.confidence * 100).toFixed(0)}%` : 
                        '-'
                      }
                    </TableCell>
                    <TableCell>
                      {new Date(document.uploadDate).toLocaleDateString('ko-KR')}
                    </TableCell>
                    {operation === 'tag' && (
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {document.tags?.slice(0, 2).map((tag, index) => (
                            <Badge key={index} variant="outline" className="text-xs">
                              {tag}
                            </Badge>
                          ))}
                          {document.tags && document.tags.length > 2 && (
                            <Badge variant="outline" className="text-xs">
                              +{document.tags.length - 2}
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

            {filteredDocuments.length === 0 && (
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