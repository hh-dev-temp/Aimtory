/**
 * Utility functions for exporting data in various formats
 */

export function exportToJSON(data: any, filename: string) {
  const jsonString = JSON.stringify(data, null, 2)
  const blob = new Blob([jsonString], { type: 'application/json' })
  downloadBlob(blob, `${filename}.json`)
}

export function exportToCSV(data: any[], filename: string) {
  if (!data || data.length === 0) {
    console.warn('No data to export')
    return
  }

  // For extraction results - convert fields to CSV
  if (data[0]?.key !== undefined) {
    const csvContent = [
      'Key,Value,Confidence,Page',
      ...data.map(field => 
        `"${field.key || ''}","${field.value || ''}","${field.confidence || ''}","${field.page || ''}"`
      )
    ].join('\n')
    
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    downloadBlob(blob, `${filename}.csv`)
    return
  }

  // For tag results
  if (data[0]?.label !== undefined) {
    const csvContent = [
      'Label,Category,Confidence',
      ...data.map(tag => 
        `"${tag.label || ''}","${tag.category || ''}","${tag.confidence || ''}"`
      )
    ].join('\n')
    
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    downloadBlob(blob, `${filename}.csv`)
    return
  }

  // Generic CSV export
  const headers = Object.keys(data[0])
  const csvContent = [
    headers.join(','),
    ...data.map(row => 
      headers.map(header => `"${row[header] || ''}"`).join(',')
    )
  ].join('\n')

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  downloadBlob(blob, `${filename}.csv`)
}

export function exportToText(text: string, filename: string) {
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8;' })
  downloadBlob(blob, `${filename}.txt`)
}

function downloadBlob(blob: Blob, filename: string) {
  const url = window.URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  window.URL.revokeObjectURL(url)
}

export function getExportFilename(documentName: string | undefined, type: string): string {
  const timestamp = new Date().toISOString().slice(0, 10)
  const baseName = documentName ? documentName.replace(/\.[^/.]+$/, '') : 'document'
  return `${baseName}_${type}_${timestamp}`
}