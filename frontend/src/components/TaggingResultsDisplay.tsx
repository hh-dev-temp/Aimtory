import React from 'react'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Tag, Download, FileJson } from 'lucide-react'
import { exportToCSV, exportToJSON, getExportFilename } from '@/utils/exportUtils'

interface TagItem {
  label: string
  confidence: number
  category?: string
}

interface TaggingResult {
  file_id: string
  tags: TagItem[]
  provider: string
  model: string
  elapsed_ms: number
}

interface TaggingResultsDisplayProps {
  result: TaggingResult
}

export function TaggingResultsDisplay({ result }: TaggingResultsDisplayProps) {
  const getConfidenceColor = (confidence: number) => {
    if (confidence >= 0.8) return 'default'
    if (confidence >= 0.6) return 'secondary'
    return 'destructive'
  }

  const formatConfidence = (confidence: number) => {
    return `${Math.round(confidence * 100)}%`
  }

  const groupTagsByCategory = (tags: TagItem[]) => {
    const grouped: Record<string, TagItem[]> = {}
    
    tags.forEach(tag => {
      const category = tag.category || 'General'
      if (!grouped[category]) {
        grouped[category] = []
      }
      grouped[category].push(tag)
    })
    
    return grouped
  }

  const groupedTags = groupTagsByCategory(result.tags || [])
  const avgConfidence = result.tags?.length > 0 
    ? result.tags.reduce((sum, tag) => sum + tag.confidence, 0) / result.tags.length 
    : 0

  return (
    <div className="space-y-4">
      {/* Header Info */}
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold">Tagging Results</h3>
        <div className="flex items-center space-x-4">
          {/* Export Buttons */}
          <div className="flex items-center space-x-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => exportToCSV(result.tags || [], getExportFilename(result.file_id, 'tags'))}
            >
              <Download className="h-4 w-4 mr-1" />
              CSV
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => exportToJSON(result.tags || [], getExportFilename(result.file_id, 'tags'))}
            >
              <FileJson className="h-4 w-4 mr-1" />
              JSON
            </Button>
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

      {/* Tags Display */}
      <div className="space-y-4">
        {Object.keys(groupedTags).length > 0 ? (
          Object.entries(groupedTags).map(([category, tags]) => (
            <Card key={category}>
              <CardHeader className="pb-3">
                <CardTitle className="text-base font-medium flex items-center">
                  <Tag className="h-4 w-4 mr-2" />
                  {category}
                  <Badge variant="outline" className="ml-2">
                    {tags.length} tag{tags.length !== 1 ? 's' : ''}
                  </Badge>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2">
                  {tags.map((tag, index) => (
                    <div key={`${tag.label}-${index}`} className="flex items-center space-x-1">
                      <Badge variant="outline" className="text-sm">
                        {tag.label}
                      </Badge>
                      <Badge 
                        variant={getConfidenceColor(tag.confidence)}
                        className="text-xs"
                      >
                        {formatConfidence(tag.confidence)}
                      </Badge>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          ))
        ) : (
          <Card>
            <CardContent className="flex items-center justify-center py-8">
              <div className="text-center text-muted-foreground">
                <Tag className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p>No tags generated</p>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Summary Stats */}
      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>
          {result.tags?.length || 0} total tags • {Object.keys(groupedTags).length} categories
        </span>
        <span>
          Avg Confidence: {formatConfidence(avgConfidence)}
        </span>
      </div>
    </div>
  )
}