import React, { useState, useCallback, useRef } from 'react';
import { Button } from './ui/button';
import { Card } from './ui/card';
import { LoadingSpinner } from './ui/loading-spinner';
import { ProgressBar } from './ui/progress-bar';
import { StatusIndicator } from './ui/status-indicator';
import { Toast } from './ui/toast';
import { cn } from '@/lib/utils';
import { Upload, X, FileText } from 'lucide-react';
import { api } from '@/services/api';

interface FileUploadItem {
  id: string;
  file: File;
  status: 'pending' | 'uploading' | 'completed' | 'error';
  progress: number;
  documentId?: string;
  error?: string;
}

interface MultiFileUploadProps {
  onUploadComplete?: (documentIds: string[]) => void;
  className?: string;
  maxFiles?: number;
}

/**
 * Multi-file upload component with drag & drop support.
 * Supports uploading multiple files with progress tracking.
 */
export const MultiFileUpload: React.FC<MultiFileUploadProps> = ({
  onUploadComplete,
  className,
  maxFiles = 10
}) => {
  const [files, setFiles] = useState<FileUploadItem[]>([]);
  const [isDragOver, setIsDragOver] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [toasts, setToasts] = useState<Array<{ id: string; type: 'success' | 'error'; message: string }>>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const addToast = (type: 'success' | 'error', message: string) => {
    const id = Math.random().toString(36).substr(2, 9);
    setToasts(prev => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 5000);
  };

  const validateFile = (file: File): string | null => {
    const allowedTypes = ['application/pdf', 'image/jpeg', 'image/png', 'text/plain'];
    const maxSize = 50 * 1024 * 1024; // 50MB

    if (!allowedTypes.includes(file.type)) {
      return `File type ${file.type} not supported. Allowed: PDF, JPEG, PNG, TXT`;
    }

    if (file.size > maxSize) {
      return `File size ${(file.size / 1024 / 1024).toFixed(1)}MB exceeds 50MB limit`;
    }

    return null;
  };

  const addFiles = useCallback((newFiles: FileList | File[]) => {
    const fileArray = Array.from(newFiles);
    
    if (files.length + fileArray.length > maxFiles) {
      addToast('error', `Cannot upload more than ${maxFiles} files at once`);
      return;
    }

    const validFiles: FileUploadItem[] = [];
    
    fileArray.forEach(file => {
      const error = validateFile(file);
      if (error) {
        addToast('error', `${file.name}: ${error}`);
        return;
      }

      // Check for duplicates
      if (files.some(f => f.file.name === file.name && f.file.size === file.size)) {
        addToast('error', `File ${file.name} already added`);
        return;
      }

      validFiles.push({
        id: Math.random().toString(36).substr(2, 9),
        file,
        status: 'pending',
        progress: 0
      });
    });

    if (validFiles.length > 0) {
      setFiles(prev => [...prev, ...validFiles]);
      addToast('success', `Added ${validFiles.length} file(s) to upload queue`);
    }
  }, [files, maxFiles]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    
    const droppedFiles = e.dataTransfer.files;
    if (droppedFiles.length > 0) {
      addFiles(droppedFiles);
    }
  }, [addFiles]);

  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      addFiles(e.target.files);
      e.target.value = ''; // Reset input
    }
  }, [addFiles]);

  const removeFile = (id: string) => {
    setFiles(prev => prev.filter(f => f.id !== id));
  };

  const uploadSingleFile = async (fileItem: FileUploadItem): Promise<string | null> => {
    try {
      // Update status to uploading
      setFiles(prev => prev.map(f => 
        f.id === fileItem.id ? { ...f, status: 'uploading' as const, progress: 0 } : f
      ));

      const formData = new FormData();
      formData.append('file', fileItem.file);

      // Simulate progress updates (in production, use upload progress callback)
      const progressInterval = setInterval(() => {
        setFiles(prev => prev.map(f => {
          if (f.id === fileItem.id && f.progress < 90) {
            return { ...f, progress: f.progress + Math.random() * 30 };
          }
          return f;
        }));
      }, 200);

      const response = await api.post<{
        document_id: string;
        filename: string;
        message: string;
      }>('/api/documents/upload', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      clearInterval(progressInterval);

      // Mark as completed
      setFiles(prev => prev.map(f => 
        f.id === fileItem.id 
          ? { ...f, status: 'completed' as const, progress: 100, documentId: response.data.document_id }
          : f
      ));

      return response.data.document_id;

    } catch (error: any) {
      // Mark as error
      setFiles(prev => prev.map(f => 
        f.id === fileItem.id 
          ? { ...f, status: 'error' as const, error: error.response?.data?.detail || 'Upload failed' }
          : f
      ));
      
      return null;
    }
  };

  const uploadAllFiles = async () => {
    if (files.length === 0) return;
    
    setIsUploading(true);
    
    try {
      const pendingFiles = files.filter(f => f.status === 'pending');
      
      // Upload files concurrently but with limited concurrency
      const BATCH_SIZE = 3;
      const documentIds: string[] = [];
      
      for (let i = 0; i < pendingFiles.length; i += BATCH_SIZE) {
        const batch = pendingFiles.slice(i, i + BATCH_SIZE);
        const batchPromises = batch.map(file => uploadSingleFile(file));
        const results = await Promise.all(batchPromises);
        
        results.forEach(docId => {
          if (docId) documentIds.push(docId);
        });
      }

      const successCount = documentIds.length;
      const failCount = pendingFiles.length - successCount;

      if (successCount > 0) {
        addToast('success', `Successfully uploaded ${successCount} file(s)`);
        onUploadComplete?.(documentIds);
      }

      if (failCount > 0) {
        addToast('error', `Failed to upload ${failCount} file(s)`);
      }

    } catch (error) {
      addToast('error', 'Batch upload failed');
    } finally {
      setIsUploading(false);
    }
  };


  const clearAll = () => {
    setFiles([]);
  };

  const completedCount = files.filter(f => f.status === 'completed').length;
  const errorCount = files.filter(f => f.status === 'error').length;
  const overallProgress = files.length > 0 
    ? (files.reduce((sum, f) => sum + f.progress, 0) / files.length) 
    : 0;

  return (
    <div className={cn("space-y-6", className)}>
      {/* Toast notifications */}
      <div className="fixed top-4 right-4 z-50 space-y-2">
        {toasts.map(toast => (
          <Toast
            key={toast.id}
            variant={toast.type === 'error' ? 'destructive' : 'success'}
            title={toast.type === 'error' ? 'Error' : 'Success'}
            description={toast.message}
            duration={5000}
            onDismiss={() => setToasts(prev => prev.filter(t => t.id !== toast.id))}
          />
        ))}
      </div>

      {/* Upload Area */}
      <Card 
        className={cn(
          "border-2 border-dashed transition-all duration-200 p-8",
          isDragOver 
            ? "border-blue-400 bg-blue-50 shadow-lg transform scale-[1.02]" 
            : "border-gray-300 hover:border-gray-400"
        )}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <div className="text-center space-y-4">
          <div className="flex justify-center">
            <Upload className={cn(
              "h-12 w-12 transition-colors",
              isDragOver ? "text-blue-500" : "text-gray-400"
            )} />
          </div>
          
          <div>
            <h3 className="text-lg font-semibold text-gray-900">
              Drop files here or click to browse
            </h3>
            <p className="text-sm text-gray-500 mt-2">
              Supports PDF, JPEG, PNG, TXT files up to 50MB each (max {maxFiles} files)
            </p>
          </div>

          <Button 
            onClick={() => fileInputRef.current?.click()}
            className="bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700"
          >
            <Upload className="h-4 w-4 mr-2" />
            Browse Files
          </Button>

          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileSelect}
            multiple
            accept=".pdf,.jpg,.jpeg,.png,.txt"
            className="hidden"
          />
        </div>
      </Card>

      {/* Upload Queue */}
      {files.length > 0 && (
        <Card className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold">Upload Queue ({files.length})</h3>
            <div className="flex gap-2">
              <Button
                onClick={uploadAllFiles}
                disabled={isUploading || files.every(f => f.status !== 'pending')}
                className="bg-green-500 hover:bg-green-600"
              >
                {isUploading ? (
                  <LoadingSpinner size="sm" text="Uploading..." />
                ) : (
                  <>
                    <Upload className="h-4 w-4 mr-2" />
                    Upload All
                  </>
                )}
              </Button>
              <Button onClick={clearAll} variant="outline">
                Clear All
              </Button>
            </div>
          </div>

          {/* Overall Progress */}
          {isUploading && (
            <div className="mb-4">
              <ProgressBar
                value={overallProgress}
                variant="fancy"
                animated
                label="Overall Progress"
                showPercentage
                className="mb-2"
              />
              <div className="flex justify-between text-sm text-gray-600">
                <span>Completed: {completedCount}</span>
                <span>Errors: {errorCount}</span>
                <span>Total: {files.length}</span>
              </div>
            </div>
          )}

          {/* File List */}
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {files.map(fileItem => (
              <div
                key={fileItem.id}
                className="flex items-center justify-between p-3 border rounded-lg bg-gray-50 hover:bg-gray-100 transition-colors"
              >
                <div className="flex items-center space-x-3 flex-1">
                  <FileText className="h-5 w-5 text-gray-400" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">
                      {fileItem.file.name}
                    </p>
                    <p className="text-xs text-gray-500">
                      {(fileItem.file.size / 1024 / 1024).toFixed(1)} MB
                    </p>
                  </div>
                </div>

                <div className="flex items-center space-x-3">
                  {/* Status Indicator */}
                  <StatusIndicator
                    variant={
                      fileItem.status === 'completed' ? 'success' :
                      fileItem.status === 'error' ? 'error' :
                      fileItem.status === 'uploading' ? 'processing' : 'pending'
                    }
                    size="sm"
                  />

                  {/* Progress Bar for uploading files */}
                  {fileItem.status === 'uploading' && (
                    <div className="w-24">
                      <ProgressBar
                        value={fileItem.progress}
                        size="sm"
                        variant="default"
                        animated
                      />
                    </div>
                  )}

                  {/* Error message */}
                  {fileItem.status === 'error' && fileItem.error && (
                    <span className="text-xs text-red-600 max-w-32 truncate" title={fileItem.error}>
                      {fileItem.error}
                    </span>
                  )}

                  {/* Remove button */}
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => removeFile(fileItem.id)}
                    className="h-6 w-6 p-0"
                  >
                    <X className="h-3 w-3" />
                  </Button>
                </div>
              </div>
            ))}
          </div>

        </Card>
      )}
    </div>
  );
};

export default MultiFileUpload;