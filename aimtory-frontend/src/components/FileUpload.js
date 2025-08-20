import React, { useState, useRef } from 'react';
import {
  Dialog, DialogTitle, DialogContent, DialogActions,
  Button, Box, Typography, LinearProgress, Alert,
  List, ListItem, ListItemText, ListItemIcon
} from '@mui/material';
import { CloudUpload, Description, Close } from '@mui/icons-material';
import { documentApi } from '../services/api';

function FileUpload({ open, onClose, onSuccess }) {
  const [files, setFiles] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState({});
  const [error, setError] = useState(null);
  const fileInputRef = useRef();

  // Handle file selection
  const handleFileSelect = (selectedFiles) => {
    const fileList = Array.from(selectedFiles);
    
    // Validate file types
    const allowedTypes = ['application/pdf', 'image/jpeg', 'image/png', 'text/plain'];
    const validFiles = fileList.filter(file => {
      if (!allowedTypes.includes(file.type)) {
        setError(`지원하지 않는 파일 형식입니다: ${file.name}`);
        return false;
      }
      if (file.size > 20 * 1024 * 1024) { // 20MB limit
        setError(`파일이 너무 큽니다 (최대 20MB): ${file.name}`);
        return false;
      }
      return true;
    });

    setFiles(prev => [...prev, ...validFiles]);
    setError(null);
  };

  // Handle drag and drop
  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    
    const droppedFiles = e.dataTransfer.files;
    handleFileSelect(droppedFiles);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
  };

  // Remove file from list
  const removeFile = (index) => {
    setFiles(prev => prev.filter((_, i) => i !== index));
  };

  // Upload files
  const handleUpload = async () => {
    if (files.length === 0) return;

    setUploading(true);
    setError(null);

    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        setUploadProgress(prev => ({ ...prev, [i]: 0 }));

        try {
          const result = await documentApi.upload(file);
          setUploadProgress(prev => ({ ...prev, [i]: 100 }));
          
          // Notify parent component
          if (onSuccess) {
            onSuccess(result);
          }
        } catch (err) {
          setError(`업로드 실패: ${file.name} - ${err.message}`);
          setUploadProgress(prev => ({ ...prev, [i]: -1 })); // Mark as failed
        }
      }

      // If all successful, close dialog
      if (!error) {
        setTimeout(() => {
          onClose();
          setFiles([]);
          setUploadProgress({});
        }, 1000);
      }
    } finally {
      setUploading(false);
    }
  };

  // Get file icon
  const getFileIcon = (file) => {
    if (file.type === 'application/pdf') return '📄';
    if (file.type.startsWith('image/')) return '🖼️';
    return '📄';
  };

  // Get progress color
  const getProgressColor = (progress) => {
    if (progress === -1) return 'error';
    if (progress === 100) return 'success';
    return 'primary';
  };

  return (
    <Dialog 
      open={open} 
      onClose={onClose} 
      maxWidth="md" 
      fullWidth
      PaperProps={{
        sx: { minHeight: '400px' }
      }}
    >
      <DialogTitle>
        <Box display="flex" alignItems="center" gap={1}>
          <CloudUpload color="primary" />
          파일 업로드
        </Box>
      </DialogTitle>

      <DialogContent>
        {error && (
          <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
            {error}
          </Alert>
        )}

        {/* Drop Zone */}
        <Box
          sx={{
            border: '2px dashed #ccc',
            borderRadius: 2,
            p: 3,
            textAlign: 'center',
            mb: 2,
            minHeight: '150px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            cursor: 'pointer',
            '&:hover': {
              borderColor: 'primary.main',
              bgcolor: 'action.hover'
            }
          }}
          onClick={() => fileInputRef.current?.click()}
          onDrop={handleDrop}
          onDragOver={handleDragOver}
        >
          <CloudUpload sx={{ fontSize: 48, color: 'text.secondary', mb: 1 }} />
          <Typography variant="h6" color="textSecondary" gutterBottom>
            파일을 드래그하거나 클릭하여 업로드
          </Typography>
          <Typography variant="body2" color="textSecondary">
            지원 형식: PDF, JPEG, PNG, TXT (최대 20MB)
          </Typography>

          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".pdf,.jpg,.jpeg,.png,.txt"
            style={{ display: 'none' }}
            onChange={(e) => handleFileSelect(e.target.files)}
          />
        </Box>

        {/* Selected Files List */}
        {files.length > 0 && (
          <Box>
            <Typography variant="subtitle1" gutterBottom>
              선택된 파일 ({files.length})
            </Typography>
            <List>
              {files.map((file, index) => (
                <ListItem key={index} divider>
                  <ListItemIcon>
                    <Typography sx={{ fontSize: 24 }}>
                      {getFileIcon(file)}
                    </Typography>
                  </ListItemIcon>
                  <ListItemText
                    primary={file.name}
                    secondary={`${Math.round(file.size / 1024)} KB`}
                  />
                  
                  {/* Upload Progress */}
                  {uploading && uploadProgress[index] !== undefined && (
                    <Box sx={{ width: 100, mr: 2 }}>
                      <LinearProgress
                        variant="determinate"
                        value={uploadProgress[index] === -1 ? 0 : uploadProgress[index]}
                        color={getProgressColor(uploadProgress[index])}
                      />
                      <Typography variant="caption" color="textSecondary">
                        {uploadProgress[index] === -1 ? 'Failed' : 
                         uploadProgress[index] === 100 ? 'Complete' : 
                         `${uploadProgress[index]}%`}
                      </Typography>
                    </Box>
                  )}

                  {!uploading && (
                    <Button
                      size="small"
                      color="error"
                      onClick={() => removeFile(index)}
                      startIcon={<Close />}
                    >
                      제거
                    </Button>
                  )}
                </ListItem>
              ))}
            </List>
          </Box>
        )}
      </DialogContent>

      <DialogActions>
        <Button onClick={onClose} disabled={uploading}>
          취소
        </Button>
        <Button
          variant="contained"
          onClick={handleUpload}
          disabled={files.length === 0 || uploading}
          startIcon={<CloudUpload />}
        >
          {uploading ? '업로드 중...' : `업로드 (${files.length})`}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export default FileUpload;