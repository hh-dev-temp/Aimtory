import React from 'react'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'

interface ExtractionField {
  key: string
  value: string
  confidence?: number
  page?: number
  bbox?: any
}

interface ExtractionResult {
  file_id: string
  fields: ExtractionField[]
  raw_json: Record<string, any>
  provider: string
  model: string
  elapsed_ms: number
}

interface ExtractionResultsTableProps {
  result: ExtractionResult
}

export function ExtractionResultsTable({ result }: ExtractionResultsTableProps) {
  const getConfidenceColor = (confidence?: number) => {
    if (!confidence) return 'secondary'
    if (confidence >= 0.8) return 'default' // green-ish
    if (confidence >= 0.6) return 'secondary' // yellow-ish  
    return 'destructive' // red-ish for low confidence
  }

  const formatConfidence = (confidence?: number) => {
    if (!confidence) return 'N/A'
    return `${Math.round(confidence * 100)}%`
  }

  return (
    <div className="space-y-4">
      {/* Header Info */}
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold">Extraction Results</h3>
        <div className="flex items-center space-x-2 text-sm text-muted-foreground">
          <span>Provider: {result.provider}</span>
          <span>•</span>
          <span>Model: {result.model}</span>
          <span>•</span>
          <span>Time: {result.elapsed_ms}ms</span>
        </div>
      </div>

      {/* Results Table */}
      <div className="border rounded-lg">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[200px]">Field Name</TableHead>
              <TableHead>Extracted Value</TableHead>
              <TableHead className="w-[120px]">Confidence</TableHead>
              <TableHead className="w-[100px]">Page</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {result.fields && result.fields.length > 0 ? (
              result.fields.map((field, index) => (
                <TableRow key={`${field.key}-${index}`}>
                  <TableCell className="font-medium">
                    {field.key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                  </TableCell>
                  <TableCell>
                    <div className="max-w-md">
                      {field.value || 'No value extracted'}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={getConfidenceColor(field.confidence)}>
                      {formatConfidence(field.confidence)}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {field.page ? `Page ${field.page}` : '-'}
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={4} className="text-center text-muted-foreground">
                  No fields extracted
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {/* Summary Stats */}
      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>{result.fields?.length || 0} fields extracted</span>
        <span>
          Avg Confidence: {
            result.fields?.length > 0 
              ? `${Math.round((result.fields.reduce((sum, f) => sum + (f.confidence || 0), 0) / result.fields.length) * 100)}%`
              : 'N/A'
          }
        </span>
      </div>
    </div>
  )
}