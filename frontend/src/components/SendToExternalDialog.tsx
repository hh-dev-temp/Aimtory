import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { LoadingSpinner } from '@/components/ui/loading-spinner'
import { Toast } from '@/components/ui/toast'
import { 
  Dialog, 
  DialogContent, 
  DialogDescription, 
  DialogFooter, 
  DialogHeader, 
  DialogTitle 
} from '@/components/ui/dialog'
import { Plus, Minus, Send, ExternalLink } from 'lucide-react'
import { sendExtractionToExternal, sendSummaryToExternal, sendTagsToExternal } from '@/services/api'

interface ExternalEndpoint {
  url: string
  headers?: { [key: string]: string }
  timeout?: number
}

interface SendToExternalDialogProps {
  isOpen: boolean
  onClose: () => void
  data: {
    document_id: string
    type: 'extraction' | 'summary' | 'tags'
    content: any  // extraction fields, summary text, or tags
    metadata?: { [key: string]: any }
  }
  onSuccess?: (result: any) => void
  onError?: (error: string) => void
}

export function SendToExternalDialog({ 
  isOpen, 
  onClose, 
  data, 
  onSuccess, 
  onError 
}: SendToExternalDialogProps) {
  const [endpoints, setEndpoints] = useState<ExternalEndpoint[]>([
    { url: '', timeout: 30 }
  ])
  const [isSending, setIsSending] = useState(false)
  const [lastResult, setLastResult] = useState<any>(null)

  const addEndpoint = () => {
    setEndpoints([...endpoints, { url: '', timeout: 30 }])
  }

  const removeEndpoint = (index: number) => {
    if (endpoints.length > 1) {
      setEndpoints(endpoints.filter((_, i) => i !== index))
    }
  }

  const updateEndpoint = (index: number, field: keyof ExternalEndpoint, value: string | number) => {
    const updated = [...endpoints]
    if (field === 'timeout') {
      updated[index] = { ...updated[index], [field]: Number(value) }
    } else {
      updated[index] = { ...updated[index], [field]: value }
    }
    setEndpoints(updated)
  }

  const handleSend = async () => {
    // Validate endpoints
    const validEndpoints = endpoints.filter(ep => ep.url.trim())
    if (validEndpoints.length === 0) {
      onError?.('최소 하나의 유효한 엔드포인트를 입력하세요.')
      return
    }

    // Check if URLs are valid
    for (const ep of validEndpoints) {
      try {
        new URL(ep.url)
      } catch {
        onError?.(`잘못된 URL 형식입니다: ${ep.url}`)
        return
      }
    }

    setIsSending(true)
    
    try {
      let result
      
      if (data.type === 'extraction') {
        result = await sendExtractionToExternal({
          document_id: data.document_id,
          extracted_fields: data.content,
          endpoints: validEndpoints,
          metadata: data.metadata || {}
        })
      } else if (data.type === 'summary') {
        result = await sendSummaryToExternal({
          document_id: data.document_id,
          summary_text: data.content,
          endpoints: validEndpoints,
          metadata: data.metadata || {}
        })
      } else if (data.type === 'tags') {
        result = await sendTagsToExternal({
          document_id: data.document_id,
          tags: data.content,
          endpoints: validEndpoints,
          metadata: data.metadata || {}
        })
      }

      setLastResult(result)
      onSuccess?.(result)
      
    } catch (error: any) {
      console.error('External send error:', error)
      onError?.(error?.message || '외부 API 전송 중 오류가 발생했습니다.')
    } finally {
      setIsSending(false)
    }
  }

  const getDataTypeTitle = () => {
    switch (data.type) {
      case 'extraction': return '추출 결과'
      case 'summary': return '요약 결과'
      case 'tags': return '태그 결과'
      default: return '처리 결과'
    }
  }

  const getDataPreview = () => {
    if (data.type === 'extraction') {
      return `${data.content?.length || 0}개의 추출된 필드`
    } else if (data.type === 'summary') {
      const wordCount = data.content?.split(' ').length || 0
      return `${wordCount}단어의 요약`
    } else if (data.type === 'tags') {
      return `${data.content?.length || 0}개의 태그`
    }
    return '처리된 데이터'
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ExternalLink className="h-5 w-5" />
            외부 API로 전송
          </DialogTitle>
          <DialogDescription>
            {getDataTypeTitle()}을 외부 시스템으로 전송합니다
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {/* Data Preview */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">전송할 데이터</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-600">문서: {data.document_id}</span>
                <Badge variant="secondary">{getDataPreview()}</Badge>
              </div>
            </CardContent>
          </Card>

          {/* Endpoints Configuration */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <Label className="text-sm font-medium">외부 엔드포인트</Label>
              <Button 
                variant="outline" 
                size="sm" 
                onClick={addEndpoint}
                className="flex items-center gap-1"
              >
                <Plus className="h-3 w-3" />
                엔드포인트 추가
              </Button>
            </div>

            {endpoints.map((endpoint, index) => (
              <Card key={index} className="p-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Label className="text-sm">엔드포인트 {index + 1}</Label>
                    {endpoints.length > 1 && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => removeEndpoint(index)}
                        className="h-6 w-6 p-0"
                      >
                        <Minus className="h-3 w-3" />
                      </Button>
                    )}
                  </div>

                  <div className="grid grid-cols-4 gap-3">
                    <div className="col-span-3">
                      <Input
                        placeholder="https://api.example.com/webhooks/documents"
                        value={endpoint.url}
                        onChange={(e) => updateEndpoint(index, 'url', e.target.value)}
                      />
                    </div>
                    <div>
                      <Input
                        type="number"
                        placeholder="30"
                        value={endpoint.timeout || 30}
                        onChange={(e) => updateEndpoint(index, 'timeout', e.target.value)}
                        min={5}
                        max={300}
                      />
                    </div>
                  </div>

                  <div className="text-xs text-gray-500">
                    타임아웃: {endpoint.timeout || 30}초
                  </div>
                </div>
              </Card>
            ))}
          </div>

          {/* Transmission Result */}
          {lastResult && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">전송 결과</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span>전송 ID:</span>
                    <code className="text-xs bg-gray-100 px-2 py-1 rounded">
                      {lastResult.transmission_id}
                    </code>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span>성공/전체:</span>
                    <Badge variant={lastResult.successful === lastResult.total_endpoints ? "default" : "destructive"}>
                      {lastResult.successful}/{lastResult.total_endpoints}
                    </Badge>
                  </div>
                  
                  {lastResult.results?.map((result: any, idx: number) => (
                    <div key={idx} className="p-2 bg-gray-50 rounded text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs">{result.endpoint}</span>
                        <Badge variant={result.status === 'success' ? "default" : "destructive"}>
                          {result.status}
                        </Badge>
                      </div>
                      {result.status_code && (
                        <div className="text-gray-600 mt-1">HTTP {result.status_code}</div>
                      )}
                      {result.error && (
                        <div className="text-red-600 mt-1">{result.error}</div>
                      )}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            닫기
          </Button>
          <Button 
            onClick={handleSend} 
            disabled={isSending || endpoints.every(ep => !ep.url.trim())}
            className="flex items-center gap-2"
          >
            {isSending ? (
              <>
                <LoadingSpinner size="sm" />
                전송 중...
              </>
            ) : (
              <>
                <Send className="h-4 w-4" />
                전송
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}