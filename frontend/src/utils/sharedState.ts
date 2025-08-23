/**
 * Simple shared state for processing results and status
 * Persists data across tab navigation without complex state management
 */

interface ProcessingState {
  [documentId: string]: {
    isProcessing: boolean
    extractionResult?: any
    summarizationResult?: any
    taggingResult?: any
    processingType?: 'extract' | 'summarize' | 'tag'
  }
}

class SharedProcessingState {
  private state: ProcessingState = {}
  private listeners: Set<() => void> = new Set()

  // Get processing status for a document
  getProcessingStatus(documentId: string) {
    return this.state[documentId] || { isProcessing: false }
  }

  // Set processing status
  setProcessing(documentId: string, isProcessing: boolean, type?: 'extract' | 'summarize' | 'tag') {
    if (!this.state[documentId]) {
      this.state[documentId] = { isProcessing: false }
    }
    this.state[documentId].isProcessing = isProcessing
    if (type) {
      this.state[documentId].processingType = type
    }
    this.notifyListeners()
  }

  // Set extraction result
  setExtractionResult(documentId: string, result: any) {
    if (!this.state[documentId]) {
      this.state[documentId] = { isProcessing: false }
    }
    this.state[documentId].extractionResult = result
    this.state[documentId].isProcessing = false
    this.notifyListeners()
  }

  // Set summarization result  
  setSummarizationResult(documentId: string, result: any) {
    if (!this.state[documentId]) {
      this.state[documentId] = { isProcessing: false }
    }
    this.state[documentId].summarizationResult = result
    this.state[documentId].isProcessing = false
    this.notifyListeners()
  }

  // Set tagging result
  setTaggingResult(documentId: string, result: any) {
    if (!this.state[documentId]) {
      this.state[documentId] = { isProcessing: false }
    }
    this.state[documentId].taggingResult = result
    this.state[documentId].isProcessing = false
    this.notifyListeners()
  }

  // Get results
  getExtractionResult(documentId: string) {
    return this.state[documentId]?.extractionResult
  }

  getSummarizationResult(documentId: string) {
    return this.state[documentId]?.summarizationResult  
  }

  getTaggingResult(documentId: string) {
    return this.state[documentId]?.taggingResult
  }

  // Subscribe to changes
  subscribe(callback: () => void) {
    this.listeners.add(callback)
    return () => this.listeners.delete(callback)
  }

  private notifyListeners() {
    this.listeners.forEach(callback => callback())
  }

  // Clear specific document data
  clearDocument(documentId: string) {
    delete this.state[documentId]
    this.notifyListeners()
  }

  // Clear all data
  clearAll() {
    this.state = {}
    this.notifyListeners()
  }
}

// Export singleton instance
export const sharedProcessingState = new SharedProcessingState()