import axios from 'axios';

// API Configuration
const API_BASE_URL = 'http://localhost:8000';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 60000, // 60 seconds for AI processing
  headers: {
    'Content-Type': 'application/json',
  },
});

// Document Management
export const documentApi = {
  // Upload document
  upload: async (file) => {
    const formData = new FormData();
    formData.append('file', file);
    
    const response = await api.post('/api/documents/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },

  // List documents
  list: async (filters = {}) => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== null && value !== undefined && value !== '') {
        params.append(key, value);
      }
    });
    
    const response = await api.get(`/api/documents/?${params}`);
    return response.data;
  },

  // Get document details
  get: async (documentId) => {
    const response = await api.get(`/api/documents/${documentId}`);
    return response.data;
  },

  // Delete document
  delete: async (documentId) => {
    const response = await api.delete(`/api/documents/${documentId}`);
    return response.data;
  },
};

// AI Processing
export const aiApi = {
  // Extract information
  extract: async (extractRequest) => {
    const response = await api.post('/api/ai/extract', extractRequest);
    return response.data;
  },

  // Summarize document
  summarize: async (summarizeRequest) => {
    const response = await api.post('/api/ai/summarize', summarizeRequest);
    return response.data;
  },

  // Tag document
  tag: async (tagRequest) => {
    const response = await api.post('/api/ai/tag', tagRequest);
    return response.data;
  },

  // Batch operations
  batchExtract: async (batchRequest) => {
    const response = await api.post('/api/ai/batch/extract', batchRequest);
    return response.data;
  },

  batchSummarize: async (batchRequest) => {
    const response = await api.post('/api/ai/batch/summarize', batchRequest);
    return response.data;
  },

  batchTag: async (batchRequest) => {
    const response = await api.post('/api/ai/batch/tag', batchRequest);
    return response.data;
  },

  // Get jobs/processing history
  getJobs: async (filters = {}) => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== null && value !== undefined && value !== '') {
        params.append(key, value);
      }
    });
    
    const response = await api.get(`/api/ai/jobs?${params}`);
    return response.data;
  },

  // Get specific job
  getJob: async (jobId) => {
    const response = await api.get(`/api/ai/jobs/${jobId}`);
    return response.data;
  },
};

// Schema Management  
export const schemaApi = {
  // List schemas
  list: async (filters = {}) => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== null && value !== undefined && value !== '') {
        params.append(key, value);
      }
    });
    
    const response = await api.get(`/api/schemas/?${params}`);
    return response.data;
  },

  // Get schema details
  get: async (schemaId) => {
    const response = await api.get(`/api/schemas/${schemaId}`);
    return response.data;
  },

  // Create schema
  create: async (schemaData) => {
    const response = await api.post('/api/schemas/', schemaData);
    return response.data;
  },

  // Update schema
  update: async (schemaId, schemaData) => {
    const response = await api.patch(`/api/schemas/${schemaId}`, schemaData);
    return response.data;
  },

  // Delete schema
  delete: async (schemaId) => {
    const response = await api.delete(`/api/schemas/${schemaId}`);
    return response.data;
  },

  // Apply schema to documents
  apply: async (schemaId, documentIds, provider = 'gemini') => {
    const response = await api.post(`/api/schemas/${schemaId}/apply`, {
      document_ids: documentIds,
      provider,
    });
    return response.data;
  },
};

// Chat/Q&A
export const chatApi = {
  // Create chat session
  createSession: async (documentId, userId, sessionName) => {
    const response = await api.post('/api/chat/sessions', {
      document_id: documentId,
      user_id: userId,
      session_name: sessionName,
    });
    return response.data;
  },

  // List chat sessions
  listSessions: async (filters = {}) => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== null && value !== undefined && value !== '') {
        params.append(key, value);
      }
    });
    
    const response = await api.get(`/api/chat/sessions?${params}`);
    return response.data;
  },

  // Get chat session
  getSession: async (sessionId) => {
    const response = await api.get(`/api/chat/sessions/${sessionId}`);
    return response.data;
  },

  // Send message
  sendMessage: async (sessionId, message) => {
    const response = await api.post(`/api/chat/sessions/${sessionId}/messages`, {
      message,
    });
    return response.data;
  },

  // Delete session
  deleteSession: async (sessionId) => {
    const response = await api.delete(`/api/chat/sessions/${sessionId}`);
    return response.data;
  },

  // Export session
  exportSession: async (sessionId) => {
    const response = await api.get(`/api/chat/sessions/${sessionId}/export`);
    return response.data;
  },
};

// Health check
export const healthCheck = async () => {
  const response = await api.get('/healthz');
  return response.data;
};

export default api;