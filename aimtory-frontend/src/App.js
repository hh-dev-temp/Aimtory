import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { AppBar, Toolbar, Typography, Container, Tabs, Tab, Box } from '@mui/material';
import { Link, useLocation } from 'react-router-dom';

// Import our main views (we'll create these)
import ExtractionViews from './views/ExtractionViews';
import SummarizationViews from './views/SummarizationViews';  
import TaggingViews from './views/TaggingViews';

function App() {
  const location = useLocation();
  
  // Determine current tab from URL
  const getCurrentTab = () => {
    if (location.pathname.startsWith('/extraction')) return 0;
    if (location.pathname.startsWith('/summarization')) return 1;
    if (location.pathname.startsWith('/tagging')) return 2;
    return 0;
  };

  return (
    <div className="App">
      {/* Header */}
      <AppBar position="static">
        <Toolbar>
          <Typography variant="h6" component="div" sx={{ flexGrow: 1 }}>
            Aimtory Document AI - 문서 해석 (IDU)
          </Typography>
        </Toolbar>
      </AppBar>

      {/* Navigation Tabs */}
      <Box sx={{ borderBottom: 1, borderColor: 'divider' }}>
        <Container maxWidth="xl">
          <Tabs value={getCurrentTab()} aria-label="document processing tabs">
            <Tab 
              label="정보 추출" 
              component={Link} 
              to="/extraction" 
            />
            <Tab 
              label="정보 요약" 
              component={Link} 
              to="/summarization" 
            />
            <Tab 
              label="문서 태깅" 
              component={Link} 
              to="/tagging" 
            />
          </Tabs>
        </Container>
      </Box>

      {/* Main Content */}
      <Container maxWidth="xl" sx={{ mt: 3 }}>
        <Routes>
          <Route path="/" element={<Navigate to="/extraction" replace />} />
          <Route path="/extraction/*" element={<ExtractionViews />} />
          <Route path="/summarization/*" element={<SummarizationViews />} />
          <Route path="/tagging/*" element={<TaggingViews />} />
        </Routes>
      </Container>
    </div>
  );
}

export default App;