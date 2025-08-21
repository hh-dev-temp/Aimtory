import React from 'react'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

interface SummarizationResult {
  file_id: string
  summary: string
  confidence: number
  provider: string
  model: string
  elapsed_ms: number
}

interface SummarizationResultsDisplayProps {
  result: SummarizationResult
  length: string
  style: string
}

export function SummarizationResultsDisplay({ 
  result, 
  length, 
  style 
}: SummarizationResultsDisplayProps) {
  const getLengthLabel = (length: string) => {
    switch (length) {
      case 's': return 'Short'
      case 'm': return 'Medium'
      case 'l': return 'Long'
      default: return length
    }
  }

  const getStyleLabel = (style: string) => {
    switch (style) {
      case 'former': return 'Formal'
      case 'Academic': return 'Academic'
      case 'Youtube': return 'YouTube'
      case 'Custom': return 'Custom'
      default: return style
    }
  }

  const getConfidenceColor = (confidence: number) => {
    if (confidence >= 0.8) return 'default'
    if (confidence >= 0.6) return 'secondary'
    return 'destructive'
  }

  const formatConfidence = (confidence: number) => {
    return `${Math.round(confidence * 100)}%`
  }

  return (
    <div className="space-y-4">
      {/* Header Info */}
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold">Summary Results</h3>
        <div className="flex items-center space-x-4">
          {/* Summary Options */}
          <div className="flex items-center space-x-2">
            <Badge variant="outline">
              {getLengthLabel(length)} Summary
            </Badge>
            <Badge variant="outline">
              {getStyleLabel(style)} Style
            </Badge>
          </div>
          
          {/* Provider Info */}
          <div className="flex items-center space-x-2 text-sm text-muted-foreground">
            <span>Provider: {result.provider}</span>
            <span>•</span>
            <span>Model: {result.model}</span>
            <span>•</span>
            <span>Time: {result.elapsed_ms}ms</span>
          </div>
        </div>
      </div>

      {/* Summary Content */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base font-medium">Generated Summary</CardTitle>
            <Badge variant={getConfidenceColor(result.confidence)}>
              {formatConfidence(result.confidence)} confidence
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <div className="prose max-w-none">
            <p className="text-sm leading-relaxed whitespace-pre-wrap">
              {result.summary}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Summary Stats */}
      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>
          {result.summary.split(' ').length} words • {result.summary.split('\n').length} paragraphs
        </span>
        <span>
          Confidence: {formatConfidence(result.confidence)}
        </span>
      </div>
    </div>
  )
}