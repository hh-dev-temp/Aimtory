import React, { useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Save, X, RotateCcw, Edit3, Download, FileText } from 'lucide-react'
import { exportToText, exportToJSON, getExportFilename } from '@/utils/exportUtils'

interface SummarizationResult {
  file_id: string
  summary_text: string
  confidence: number
  provider: string
  model: string
  elapsed_ms: number
}

interface SummarizationResultsDisplayProps {
  result: SummarizationResult
  length: string
  style: string
  onSummaryChange?: (newSummary: string) => void
}

export function SummarizationResultsDisplay({ 
  result, 
  length, 
  style,
  onSummaryChange
}: SummarizationResultsDisplayProps) {
  const [editableSummary, setEditableSummary] = useState(result.summary_text || '')
  const [isEditing, setIsEditing] = useState(false)
  const [hasChanges, setHasChanges] = useState(false)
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

  const handleSummaryChange = (newSummary: string) => {
    setEditableSummary(newSummary)
    setHasChanges(newSummary !== result.summary)
    onSummaryChange?.(newSummary)
  }

  const startEditing = () => {
    setIsEditing(true)
  }

  const saveChanges = () => {
    setIsEditing(false)
    setHasChanges(false)
    console.log('Saved summary:', editableSummary)
  }

  const cancelEditing = () => {
    setEditableSummary(result.summary)
    setIsEditing(false)
    setHasChanges(false)
    onSummaryChange?.(result.summary)
  }

  const resetToOriginal = () => {
    setEditableSummary(result.summary)
    setHasChanges(false)
    onSummaryChange?.(result.summary)
  }

  return (
    <div className="space-y-4">
      {/* Header Info with Edit Controls */}
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold">Summary Results</h3>
        <div className="flex items-center space-x-4">
          {/* Export Buttons */}
          <div className="flex items-center space-x-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => exportToText(editableSummary, getExportFilename(result.file_id, 'summary'))}
            >
              <FileText className="h-4 w-4 mr-1" />
              TXT
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => exportToJSON({ summary: editableSummary, metadata: { style, length, confidence: result.confidence } }, getExportFilename(result.file_id, 'summary'))}
            >
              <Download className="h-4 w-4 mr-1" />
              JSON
            </Button>
          </div>
          
          {/* Edit Controls */}
          <div className="flex items-center space-x-2">
            {!isEditing ? (
              <Button
                variant="outline"
                size="sm"
                onClick={startEditing}
              >
                <Edit3 className="h-4 w-4 mr-1" />
                Edit Summary
              </Button>
            ) : (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={cancelEditing}
                >
                  <X className="h-4 w-4 mr-1" />
                  Cancel
                </Button>
                <Button
                  size="sm"
                  onClick={saveChanges}
                >
                  <Save className="h-4 w-4 mr-1" />
                  Save
                </Button>
              </>
            )}
            
            {hasChanges && !isEditing && (
              <Button
                variant="outline"
                size="sm"
                onClick={resetToOriginal}
              >
                <RotateCcw className="h-4 w-4 mr-1" />
                Reset
              </Button>
            )}
          </div>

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
            <CardTitle className="text-base font-medium">
              Generated Summary {hasChanges && <span className="text-orange-500">(modified)</span>}
            </CardTitle>
            <Badge variant={getConfidenceColor(result.confidence)}>
              {formatConfidence(result.confidence)} confidence
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          {isEditing ? (
            <Textarea
              value={editableSummary}
              onChange={(e) => handleSummaryChange(e.target.value)}
              className="min-h-[120px] text-sm leading-relaxed"
              placeholder="Edit your summary here..."
            />
          ) : (
            <div 
              className="prose max-w-none cursor-pointer hover:bg-muted/30 p-2 rounded transition-colors"
              onClick={startEditing}
            >
              <p className="text-sm leading-relaxed whitespace-pre-wrap">
                {editableSummary}
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Summary Stats */}
      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>
          {editableSummary?.split(' ').length || 0} words • {editableSummary?.split('\n').length || 0} paragraphs
          {hasChanges && ' (edited)'}
        </span>
        <span>
          Confidence: {formatConfidence(result.confidence)}
        </span>
      </div>
    </div>
  )
}