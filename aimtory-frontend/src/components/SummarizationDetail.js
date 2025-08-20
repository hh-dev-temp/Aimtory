import React from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Box, Typography, Button, Paper, IconButton } from '@mui/material';
import { ArrowBack } from '@mui/icons-material';

function SummarizationDetail() {
  const { documentId } = useParams();
  const navigate = useNavigate();

  return (
    <Box>
      <Box display="flex" alignItems="center" gap={2} mb={3}>
        <IconButton onClick={() => navigate('/summarization')}>
          <ArrowBack />
        </IconButton>
        <Typography variant="h4">
          정보 요약 상세 - {documentId}
        </Typography>
      </Box>

      <Paper sx={{ p: 3, textAlign: 'center' }}>
        <Typography variant="h6" gutterBottom>
          요약 기능 구현 예정
        </Typography>
        <Typography color="textSecondary">
          문서 요약 상세 화면이 여기에 표시됩니다.
        </Typography>
        <Button 
          variant="outlined" 
          sx={{ mt: 2 }}
          onClick={() => navigate('/summarization')}
        >
          목록으로 돌아가기
        </Button>
      </Paper>
    </Box>
  );
}

export default SummarizationDetail;