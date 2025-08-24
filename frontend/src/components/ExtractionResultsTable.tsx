import React, { useState } from 'react'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Trash2, Plus, Save, RotateCcw, Download, FileJson } from 'lucide-react'
import { exportToCSV, exportToJSON, getExportFilename } from '@/utils/exportUtils'

interface ExtractionField {
  key: string
  value: string
  confidence?: number
  page?: number
  bbox?: [number, number, number, number]
}

interface ExtractionResult {
  document_id: string
  extracted_fields: ExtractionField[]
  job_id?: string  // Make optional to prevent crashes
  field_count: number
  average_confidence: number
}

interface ExtractionResultsTableProps {
  result: ExtractionResult
  onFieldsChange?: (fields: ExtractionField[]) => void
}

/**
 * Interactive table component for displaying and editing extracted document fields.
 * 
 * Features:
 * - Inline editing: Click any cell to edit key/value pairs
 * - Confidence indicators: Color-coded badges showing AI confidence levels
 * - Field management: Add new fields, delete existing ones
 * - Change tracking: Visual indicators for unsaved modifications
 * - Data export: Real-time updates via callback for parent components
 * 
 * The component maintains local state for editing and propagates changes
 * to parent components through the onFieldsChange callback.
 * 
 * @param result - Extraction result containing fields and metadata
 * @param onFieldsChange - Callback fired when fields are modified
 * @returns Interactive editable table with field management controls
 */
export function ExtractionResultsTable({ result, onFieldsChange }: ExtractionResultsTableProps) {
  const [editableFields, setEditableFields] = useState<ExtractionField[]>(result.extracted_fields || [])
  const [editingCell, setEditingCell] = useState<{ index: number; field: 'key' | 'value' } | null>(null)
  const [hasChanges, setHasChanges] = useState(false)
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

  const updateField = (index: number, field: 'key' | 'value', newValue: string) => {
    const updatedFields = [...editableFields]
    updatedFields[index] = { ...updatedFields[index], [field]: newValue }
    setEditableFields(updatedFields)
    setHasChanges(true)
    onFieldsChange?.(updatedFields)
  }

  const addNewField = () => {
    const newField: ExtractionField = {
      key: 'new_field',
      value: '',
      confidence: 0.5
    }
    const updatedFields = [...editableFields, newField]
    setEditableFields(updatedFields)
    setHasChanges(true)
    onFieldsChange?.(updatedFields)
  }

  const deleteField = (index: number) => {
    const updatedFields = editableFields.filter((_, i) => i !== index)
    setEditableFields(updatedFields)
    setHasChanges(true)
    onFieldsChange?.(updatedFields)
  }

  const resetFields = () => {
    setEditableFields(result.extracted_fields || [])
    setHasChanges(false)
    setEditingCell(null)
    onFieldsChange?.(result.extracted_fields || [])
  }

  const saveChanges = () => {
    setHasChanges(false)
    setEditingCell(null)
    // In a real app, this would save to backend
    console.log('Saved changes:', editableFields)
  }

  return (
    <div className="space-y-4">
      {/* Header Info with Actions */}
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold">Extraction Results</h3>
        <div className="flex items-center space-x-4">
          {/* Export Buttons */}
          <div className="flex items-center space-x-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => exportToCSV(editableFields, getExportFilename(result.document_id, 'extraction'))}
            >
              <Download className="h-4 w-4 mr-1" />
              CSV
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => exportToJSON(editableFields, getExportFilename(result.document_id, 'extraction'))}
            >
              <FileJson className="h-4 w-4 mr-1" />
              JSON
            </Button>
          </div>
          
          {/* Action Buttons */}
          <div className="flex items-center space-x-2">
            <Button
              variant="outline"
              size="sm"
              onClick={addNewField}
            >
              <Plus className="h-4 w-4 mr-1" />
              Add Field
            </Button>
            
            {hasChanges && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={resetFields}
                >
                  <RotateCcw className="h-4 w-4 mr-1" />
                  Reset
                </Button>
                <Button
                  size="sm"
                  onClick={saveChanges}
                >
                  <Save className="h-4 w-4 mr-1" />
                  Save Changes
                </Button>
              </>
            )}
          </div>
          
          {/* Extraction Info */}
          <div className="flex items-center space-x-2 text-sm text-muted-foreground">
            <span>Fields: {result.field_count}</span>
            <span>•</span>
            <span>Avg Confidence: {(result.average_confidence * 100).toFixed(1)}%</span>
            <span>•</span>
            <span>Document: {result.document_id}</span>
          </div>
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
              <TableHead className="w-[80px]">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {editableFields && editableFields.length > 0 ? (
              editableFields.map((field, index) => (
                <TableRow key={`${field.key}-${index}`}>
                  {/* Editable Field Name */}
                  <TableCell 
                    className="font-medium cursor-pointer hover:bg-muted/50"
                    onClick={() => setEditingCell({ index, field: 'key' })}
                  >
                    {editingCell?.index === index && editingCell?.field === 'key' ? (
                      <Input
                        value={field.key}
                        onChange={(e) => updateField(index, 'key', e.target.value)}
                        onBlur={() => setEditingCell(null)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') setEditingCell(null)
                          if (e.key === 'Escape') setEditingCell(null)
                        }}
                        autoFocus
                        className="h-8"
                      />
                    ) : (
                      field.key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())
                    )}
                  </TableCell>
                  
                  {/* Editable Value */}
                  <TableCell 
                    className="cursor-pointer hover:bg-muted/50"
                    onClick={() => setEditingCell({ index, field: 'value' })}
                  >
                    {editingCell?.index === index && editingCell?.field === 'value' ? (
                      <Input
                        value={field.value}
                        onChange={(e) => updateField(index, 'value', e.target.value)}
                        onBlur={() => setEditingCell(null)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') setEditingCell(null)
                          if (e.key === 'Escape') setEditingCell(null)
                        }}
                        autoFocus
                        className="h-8"
                      />
                    ) : (
                      <div className="max-w-md">
                        {field.value || 'No value extracted'}
                      </div>
                    )}
                  </TableCell>
                  
                  {/* Confidence (read-only) */}
                  <TableCell>
                    <Badge variant={getConfidenceColor(field.confidence)}>
                      {formatConfidence(field.confidence)}
                    </Badge>
                  </TableCell>
                  
                  {/* Page (read-only) */}
                  <TableCell>
                    {field.page ? `Page ${field.page}` : '-'}
                  </TableCell>
                  
                  {/* Delete Button */}
                  <TableCell>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => deleteField(index)}
                      className="h-8 w-8 p-0 text-destructive hover:text-destructive"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={5} className="text-center text-muted-foreground">
                  No fields extracted
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {/* Summary Stats */}
      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>{editableFields?.length || 0} fields {hasChanges ? '(modified)' : ''}</span>
        <span>
          Avg Confidence: {
            editableFields?.length > 0 
              ? `${Math.round((editableFields.reduce((sum, f) => sum + (f.confidence || 0), 0) / editableFields.length) * 100)}%`
              : 'N/A'
          }
        </span>
      </div>
    </div>
  )
}