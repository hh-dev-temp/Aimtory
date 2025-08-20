import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Box, Paper, Typography, Button, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, TextField, IconButton,
  Alert, CircularProgress, Grid, Divider
} from '@mui/material';
import { ArrowBack, Save, Refresh, Chat, Edit } from '@mui/icons-material';
import { documentApi, aiApi } from '../services/api';

function ExtractionDetail() {
  const { documentId } = useParams();
  const navigate = useNavigate();
  const [document, setDocument] = useState(null);
  const [extractionResult, setExtractionResult] = useState(null);
  const [editedFields, setEditedFields] = useState({});
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState(null);

  // Load document and extraction results
  useEffect(() => {
    loadDocumentData();
  }, [documentId]);

  const loadDocumentData = async () => {
    try {
      setLoading(true);
      
      // In a real app, you'd load the document and its extraction results
      // For now, we'll simulate this with a mock document and trigger extraction
      setDocument({
        document_id: documentId,
        filename: `document_${documentId}.pdf`,
        file_size: 1024000,
        upload_date: new Date().toISOString(),
        status: 'UPLOADED'
      });

      // Trigger extraction if not already done
      await performExtraction();
      
    } catch (err) {
      setError('문서 정보를 불러오는데 실패했습니다.');
      console.error('Load document error:', err);
    } finally {
      setLoading(false);
    }
  };

  const performExtraction = async () => {
    try {
      setProcessing(true);
      
      const extractRequest = {
        file_id: documentId,
        storage: {
          storage_type: 'local',
          path_or_key: 'Sample.pdf' // Use the sample PDF for testing
        },
        provider: 'gemini',
        schema_id: 'default-invoice',
        metadata: {
          user_id: 'test-user',
          is_new_user: false,
          original_filename: `document_${documentId}.pdf`
        }
      };

      const result = await aiApi.extract(extractRequest);
      setExtractionResult(result.result);
      
      // Initialize edited fields with current values
      const initialFields = {};
      result.result.fields.forEach(field => {
        initialFields[field.key] = field.value;
      });
      setEditedFields(initialFields);
      
    } catch (err) {
      setError(`정보 추출 중 오류가 발생했습니다: ${err.message}`);
    } finally {
      setProcessing(false);
    }
  };

  const handleFieldEdit = (fieldKey, newValue) => {
    setEditedFields(prev => ({
      ...prev,
      [fieldKey]: newValue
    }));
  };

  const handleSaveChanges = async () => {
    try {
      // In a real app, you'd save the edited fields to the backend
      alert('변경사항이 저장되었습니다.');
    } catch (err) {
      setError('저장 중 오류가 발생했습니다.');
    }
  };

  const getConfidenceColor = (confidence) => {
    if (confidence >= 0.8) return 'success.main';
    if (confidence >= 0.6) return 'warning.main';
    return 'error.main';
  };

  const getConfidenceLabel = (confidence) => {
    if (confidence >= 0.8) return '높음';
    if (confidence >= 0.6) return '보통';
    return '낮음';
  };

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box>
      {/* Header */}
      <Box display="flex" alignItems="center" justifyContent="space-between" mb={3}>
        <Box display="flex" alignItems="center" gap={2}>
          <IconButton onClick={() => navigate('/extraction')}>
            <ArrowBack />
          </IconButton>
          <Typography variant="h4">
            정보 추출 결과
          </Typography>
        </Box>
        <Box display="flex" gap={1}>
          <Button
            variant="outlined"
            startIcon={<Chat />}
            onClick={() => {/* Navigate to chat view */}}
          >
            질문하기
          </Button>
          <Button
            variant="outlined"
            startIcon={<Refresh />}
            onClick={performExtraction}
            disabled={processing}
          >
            재추출
          </Button>
          <Button
            variant="contained"
            startIcon={<Save />}
            onClick={handleSaveChanges}
          >
            저장
          </Button>
        </Box>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      <Grid container spacing={3}>
        {/* Document Info Panel */}
        <Grid item xs={12} md={4}>
          <Paper sx={{ p: 2 }}>
            <Typography variant="h6" gutterBottom>
              문서 정보
            </Typography>
            <Divider sx={{ mb: 2 }} />
            
            <Typography variant="body2" color="textSecondary" gutterBottom>
              파일명
            </Typography>
            <Typography variant="body1" gutterBottom>
              {document?.filename}
            </Typography>

            <Typography variant="body2" color="textSecondary" gutterBottom>
              파일 크기
            </Typography>
            <Typography variant="body1" gutterBottom>
              {document ? Math.round(document.file_size / 1024) : 0} KB
            </Typography>

            <Typography variant="body2" color="textSecondary" gutterBottom>
              업로드 날짜
            </Typography>
            <Typography variant="body1" gutterBottom>
              {document ? new Date(document.upload_date).toLocaleString('ko-KR') : ''}
            </Typography>

            {extractionResult && (
              <>
                <Typography variant="body2" color="textSecondary" gutterBottom>
                  처리 시간
                </Typography>
                <Typography variant="body1" gutterBottom>
                  {extractionResult.elapsed_ms}ms
                </Typography>

                <Typography variant="body2" color="textSecondary" gutterBottom>
                  AI 제공자
                </Typography>
                <Typography variant="body1">
                  {extractionResult.provider} ({extractionResult.model})
                </Typography>
              </>
            )}
          </Paper>

          {/* PDF Preview Placeholder */}
          <Paper sx={{ p: 2, mt: 2, textAlign: 'center', minHeight: '300px' }}>
            <Typography variant="h6" gutterBottom>
              문서 미리보기
            </Typography>
            <Box
              sx={{
                border: '1px solid #ccc',
                borderRadius: 1,
                p: 2,
                minHeight: '250px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                bgcolor: '#f5f5f5'
              }}
            >
              <Typography color="textSecondary">
                PDF 미리보기 (구현 예정)
              </Typography>
            </Box>
          </Paper>
        </Grid>

        {/* Extraction Results Panel */}
        <Grid item xs={12} md={8}>
          <Paper sx={{ p: 2 }}>
            <Box display="flex" alignItems="center" justifyContent="space-between" mb={2}>
              <Typography variant="h6">
                추출된 정보
              </Typography>
              {processing && <CircularProgress size={24} />}
            </Box>
            <Divider sx={{ mb: 2 }} />

            {extractionResult ? (
              <TableContainer>
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableCell>필드명</TableCell>
                      <TableCell>추출값</TableCell>
                      <TableCell>편집된 값</TableCell>
                      <TableCell>신뢰도</TableCell>
                      <TableCell>페이지</TableCell>
                      <TableCell>작업</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {extractionResult.fields.map((field, index) => (
                      <TableRow key={index}>
                        <TableCell>
                          <Typography variant="body2" fontWeight="bold">
                            {field.key}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <Typography 
                            variant="body2" 
                            color={field.value ? 'textPrimary' : 'textSecondary'}
                          >
                            {field.value || '값 없음'}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <TextField
                            size="small"
                            fullWidth
                            value={editedFields[field.key] || ''}
                            onChange={(e) => handleFieldEdit(field.key, e.target.value)}
                            placeholder="값 입력..."
                          />
                        </TableCell>
                        <TableCell>
                          <Box display="flex" alignItems="center" gap={1}>
                            <Box
                              sx={{
                                width: 8,
                                height: 8,
                                borderRadius: '50%',
                                bgcolor: getConfidenceColor(field.confidence || 0)
                              }}
                            />
                            <Typography variant="body2">
                              {Math.round((field.confidence || 0) * 100)}%
                            </Typography>
                            <Typography variant="caption" color="textSecondary">
                              ({getConfidenceLabel(field.confidence || 0)})
                            </Typography>
                          </Box>
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2">
                            {field.page || 1}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <IconButton size="small" title="편집">
                            <Edit />
                          </IconButton>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            ) : (
              <Box textAlign="center" py={4}>
                <Typography variant="body1" color="textSecondary">
                  {processing ? '정보를 추출하는 중입니다...' : '정보 추출을 시작하려면 "재추출" 버튼을 클릭하세요.'}
                </Typography>
              </Box>
            )}
          </Paper>
        </Grid>
      </Grid>
    </Box>
  );
}

export default ExtractionDetail;