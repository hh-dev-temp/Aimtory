import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box, Paper, Typography, Button, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, Checkbox, IconButton, Chip, TextField, FormControl,
  InputLabel, Select, MenuItem, CircularProgress, Alert, Grid
} from '@mui/material';
import {
  CloudUpload, PlayArrow, Visibility, Delete, FileDownload,
  FilterList, Refresh
} from '@mui/icons-material';
import { documentApi, aiApi } from '../services/api';
import FileUpload from './FileUpload';

function DocumentList({ type, title }) {
  const navigate = useNavigate();
  const [documents, setDocuments] = useState([]);
  const [selectedDocs, setSelectedDocs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filters, setFilters] = useState({
    status: '',
    filename: '',
    confidence_gte: '',
    date_from: ''
  });
  const [showUpload, setShowUpload] = useState(false);

  // Load documents
  const loadDocuments = async () => {
    try {
      setLoading(true);
      const response = await documentApi.list(filters);
      setDocuments(response.documents || []);
      setError(null);
    } catch (err) {
      setError('문서 목록을 불러오는데 실패했습니다.');
      console.error('Load documents error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDocuments();
  }, [filters]);

  // Handle document selection
  const handleSelectDoc = (docId) => {
    setSelectedDocs(prev => 
      prev.includes(docId) 
        ? prev.filter(id => id !== docId)
        : [...prev, docId]
    );
  };

  const handleSelectAll = () => {
    setSelectedDocs(
      selectedDocs.length === documents.length 
        ? [] 
        : documents.map(doc => doc.document_id)
    );
  };

  // Handle single document processing
  const handleProcessSingle = async (documentId) => {
    try {
      const doc = documents.find(d => d.document_id === documentId);
      if (!doc) return;

      const request = {
        file_id: documentId,
        storage: {
          storage_type: 'local',
          path_or_key: `uploads/${documentId}.pdf` // Mock path
        },
        provider: 'gemini',
        metadata: {
          user_id: 'test-user',
          original_filename: doc.filename
        }
      };

      let result;
      switch (type) {
        case 'extraction':
          request.schema_id = 'default-invoice';
          request.metadata.is_new_user = false;
          result = await aiApi.extract(request);
          break;
        case 'summarization':
          request.length = 'm';
          request.style = 'formal';
          result = await aiApi.summarize(request);
          break;
        case 'tagging':
          result = await aiApi.tag(request);
          break;
        default:
          return;
      }

      // Navigate to detail view
      navigate(`detail/${documentId}`);
      
    } catch (err) {
      setError(`처리 중 오류가 발생했습니다: ${err.message}`);
    }
  };

  // Handle batch processing
  const handleBatchProcess = async () => {
    if (selectedDocs.length === 0) {
      setError('처리할 문서를 선택해주세요.');
      return;
    }

    try {
      const batchRequest = {
        document_ids: selectedDocs,
        provider: 'gemini',
        metadata: {
          user_id: 'test-user'
        }
      };

      let result;
      switch (type) {
        case 'extraction':
          batchRequest.schema_id = 'default-invoice';
          result = await aiApi.batchExtract(batchRequest);
          break;
        case 'summarization':
          batchRequest.length = 'm';
          batchRequest.style = 'formal';
          result = await aiApi.batchSummarize(batchRequest);
          break;
        case 'tagging':
          result = await aiApi.batchTag(batchRequest);
          break;
        default:
          return;
      }

      alert(`${selectedDocs.length}개 문서 ${getActionName(type)} 작업이 시작되었습니다.`);
      setSelectedDocs([]);
      loadDocuments(); // Refresh list
      
    } catch (err) {
      setError(`일괄 처리 중 오류가 발생했습니다: ${err.message}`);
    }
  };

  // Helper function to get action name
  const getActionName = (type) => {
    switch (type) {
      case 'extraction': return '정보추출';
      case 'summarization': return '요약';
      case 'tagging': return '태깅';
      default: return '처리';
    }
  };

  // Get status color
  const getStatusColor = (status) => {
    switch (status) {
      case 'COMPLETED': return 'success';
      case 'IN_PROGRESS': return 'warning';
      case 'FAILED': return 'error';
      default: return 'default';
    }
  };

  // Handle file upload success
  const handleUploadSuccess = (uploadedFile) => {
    setShowUpload(false);
    loadDocuments(); // Refresh the list
  };

  if (loading && documents.length === 0) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box>
      {/* Header */}
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4" component="h1">
          {title}
        </Typography>
        <Button
          variant="contained"
          startIcon={<CloudUpload />}
          onClick={() => setShowUpload(true)}
        >
          파일 업로드
        </Button>
      </Box>

      {/* Error Alert */}
      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {/* Filters */}
      <Paper sx={{ p: 2, mb: 2 }}>
        <Grid container spacing={2} alignItems="center">
          <Grid item xs={12} md={2}>
            <FormControl fullWidth size="small">
              <InputLabel>상태</InputLabel>
              <Select
                value={filters.status}
                label="상태"
                onChange={(e) => setFilters({...filters, status: e.target.value})}
              >
                <MenuItem value="">전체</MenuItem>
                <MenuItem value="UPLOADED">업로드됨</MenuItem>
                <MenuItem value="EXTRACTING">추출중</MenuItem>
                <MenuItem value="EXTRACTED">추출완료</MenuItem>
                <MenuItem value="SUMMARIZING">요약중</MenuItem>
                <MenuItem value="SUMMARIZED">요약완료</MenuItem>
                <MenuItem value="TAGGING">태깅중</MenuItem>
                <MenuItem value="TAGGED">태깅완료</MenuItem>
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} md={3}>
            <TextField
              size="small"
              fullWidth
              label="파일명 검색"
              value={filters.filename}
              onChange={(e) => setFilters({...filters, filename: e.target.value})}
            />
          </Grid>
          <Grid item xs={12} md={2}>
            <TextField
              size="small"
              fullWidth
              label="최소 신뢰도"
              type="number"
              inputProps={{ min: 0, max: 1, step: 0.1 }}
              value={filters.confidence_gte}
              onChange={(e) => setFilters({...filters, confidence_gte: e.target.value})}
            />
          </Grid>
          <Grid item xs={12} md={2}>
            <TextField
              size="small"
              fullWidth
              label="시작 날짜"
              type="date"
              InputLabelProps={{ shrink: true }}
              value={filters.date_from}
              onChange={(e) => setFilters({...filters, date_from: e.target.value})}
            />
          </Grid>
          <Grid item xs={12} md={3}>
            <Button
              variant="outlined"
              startIcon={<Refresh />}
              onClick={loadDocuments}
              sx={{ mr: 1 }}
            >
              새로고침
            </Button>
            {selectedDocs.length > 0 && (
              <Button
                variant="contained"
                color="secondary"
                startIcon={<PlayArrow />}
                onClick={handleBatchProcess}
              >
                일괄 {getActionName(type)} ({selectedDocs.length})
              </Button>
            )}
          </Grid>
        </Grid>
      </Paper>

      {/* Document Table */}
      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell padding="checkbox">
                <Checkbox
                  indeterminate={selectedDocs.length > 0 && selectedDocs.length < documents.length}
                  checked={documents.length > 0 && selectedDocs.length === documents.length}
                  onChange={handleSelectAll}
                />
              </TableCell>
              <TableCell>파일명</TableCell>
              <TableCell>상태</TableCell>
              <TableCell>신뢰도</TableCell>
              <TableCell>날짜</TableCell>
              {type === 'tagging' && <TableCell>태그 미리보기</TableCell>}
              <TableCell>작업</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {documents.map((doc) => (
              <TableRow key={doc.document_id} hover>
                <TableCell padding="checkbox">
                  <Checkbox
                    checked={selectedDocs.includes(doc.document_id)}
                    onChange={() => handleSelectDoc(doc.document_id)}
                  />
                </TableCell>
                <TableCell>
                  <Typography variant="body2">
                    {doc.filename}
                  </Typography>
                  <Typography variant="caption" color="textSecondary">
                    {Math.round(doc.file_size / 1024)} KB
                  </Typography>
                </TableCell>
                <TableCell>
                  <Chip 
                    label={doc.status} 
                    color={getStatusColor(doc.status)}
                    size="small"
                  />
                </TableCell>
                <TableCell>
                  {doc.confidence_avg ? `${Math.round(doc.confidence_avg * 100)}%` : '-'}
                </TableCell>
                <TableCell>
                  {new Date(doc.upload_date).toLocaleDateString('ko-KR')}
                </TableCell>
                {type === 'tagging' && (
                  <TableCell>
                    {doc.tags_preview?.map((tag, index) => (
                      <Chip key={index} label={tag} size="small" sx={{ mr: 0.5 }} />
                    ))}
                  </TableCell>
                )}
                <TableCell>
                  <IconButton
                    size="small"
                    color="primary"
                    onClick={() => navigate(`detail/${doc.document_id}`)}
                    title="상세보기"
                  >
                    <Visibility />
                  </IconButton>
                  <IconButton
                    size="small"
                    color="secondary"
                    onClick={() => handleProcessSingle(doc.document_id)}
                    title={`${getActionName(type)} 시작`}
                  >
                    <PlayArrow />
                  </IconButton>
                  <IconButton
                    size="small"
                    title="다운로드"
                  >
                    <FileDownload />
                  </IconButton>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      {documents.length === 0 && !loading && (
        <Box textAlign="center" py={4}>
          <Typography variant="h6" color="textSecondary">
            업로드된 문서가 없습니다
          </Typography>
          <Button
            variant="outlined"
            startIcon={<CloudUpload />}
            onClick={() => setShowUpload(true)}
            sx={{ mt: 2 }}
          >
            첫 번째 파일 업로드하기
          </Button>
        </Box>
      )}

      {/* Upload Dialog */}
      {showUpload && (
        <FileUpload
          open={showUpload}
          onClose={() => setShowUpload(false)}
          onSuccess={handleUploadSuccess}
        />
      )}
    </Box>
  );
}

export default DocumentList;