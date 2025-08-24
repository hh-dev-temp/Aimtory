# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview
Aimtory is a document analysis system with AI-powered extraction, summarization, and tagging capabilities. The system features a React frontend and FastAPI backend with Google Gemini AI integration for document processing.

## Quick Start Commands

### Development Setup
```bash
# Start backend server (check available ports first)
cd "C:\KHJ\2025\Side\Aimtory"
python -m uvicorn main:app --reload --port 8000

# Start frontend dev server
cd "C:\KHJ\2025\Side\Aimtory\frontend"
npm run dev

# If port conflicts occur, use alternative ports:
python -m uvicorn main:app --reload --port 8001
# Remember to update frontend API_BASE_URL in src/services/api.ts
```

### Frontend Commands
```bash
# Frontend development (from frontend/ directory)
npm run dev          # Start dev server
npm run build        # Build for production  
npm run lint         # Run ESLint
npm run preview      # Preview production build
```

### Backend Commands
```bash
# Backend development (from root directory)
python -m uvicorn main:app --reload --port 8000  # Start with auto-reload
python -m uvicorn main:app --port 8000           # Production mode

# Testing (if available)
pytest                     # Run tests
python -m pytest -v       # Verbose test output
```

### Code Quality Tools
```bash
# Python formatting and linting (from root directory)
black .              # Format Python code
ruff check .         # Fast Python linter
ruff format .        # Format Python code with ruff
mypy .               # Type checking
```

## Architecture Overview

### High-Level Architecture
The system follows a clean separation between frontend and backend:

- **Frontend**: React 19 + TypeScript + Vite + Shadcn UI + Tailwind CSS
- **Backend**: FastAPI + Python with async/await patterns
- **AI Integration**: Provider pattern supporting Google Gemini and Local AI
- **Storage**: Local filesystem for files, with database fallback to mock storage
- **Database**: Supabase (configured but using mock fallback when disconnected)
- **External Integration**: Complete API system for sending processed data to external endpoints

### AI Provider Pattern
The core architectural pattern is the AI provider system located in `app/services/`:

```python
# ai_provider.py defines common interfaces:
class AIProvider(Protocol):
    def extract(...) -> ExtractionResult
    def summarize(...) -> SummarizationResult  
    def tag(...) -> TaggingResult

# Provider factory function:
def get_provider(provider_name: str) -> AIProvider
```

This enables switching between different AI services (Gemini, Local AI) without changing application logic.

### Request/Response Flow
1. Frontend uploads document via `/api/documents/upload`
2. Document stored in `uploads/` with UUID filename
3. AI processing via `/api/ai/{extract|summarize|tag}` endpoints
4. Provider processes document and returns structured results
5. Results are persisted to backend storage (database or mock)
6. Frontend displays results with editing capabilities
7. Users can send results to external APIs via `/api/external/send/{type}` endpoints

### Result Persistence Architecture
The system implements comprehensive result persistence:
- **Backend Storage**: All processing results saved to database/mock storage
- **API Endpoints**: GET `/api/ai/results/{type}/{document_id}` for result retrieval
- **Frontend Restoration**: Components automatically reload saved results on navigation
- **Cross-tab Consistency**: Shared state system for real-time updates across browser tabs

### Database Strategy
The system uses a **dual-mode approach**:
- **Connected Mode**: Uses Supabase for persistent storage
- **Fallback Mode**: Uses in-memory mock storage when database unavailable
- Repository pattern handles fallback automatically via `@requires_db` decorator

### Critical Backend Components

#### API Endpoints Structure
```
/api/documents/     # Document upload and management
/api/ai/           # Core AI processing (extract/summarize/tag)
/api/ai/results/   # Result retrieval endpoints
/api/external/     # External API integration endpoints
/api/chat/         # Document-based Q&A
/api/schemas/      # User-defined extraction schemas
/api/api-keys/     # API key management
```

#### Core Services
- `app/services/ai_provider.py`: AI provider interface and factory
- `app/services/providers/gemini.py`: Google Gemini integration
- `app/database/repositories.py`: Data access layer with mock fallback
- `app/database/connection.py`: Database connection management
- `app/api/external.py`: External API integration with concurrent transmission
- `app/utils/exceptions.py`: Structured exception handling with user-friendly messages

### Frontend Architecture

#### Component Structure
```
src/components/ui/              # Shadcn UI base components + enhanced UI library
├── button.tsx                 # Base button component
├── card.tsx                   # Card container component
├── input.tsx                  # Form input component
├── table.tsx                  # Table component
├── dialog.tsx                 # Modal dialog component (Radix UI)
├── loading-spinner.tsx        # Customizable loading spinner with variants
├── progress-bar.tsx           # Progress indicator with animations
├── error-boundary.tsx         # React error boundary for graceful error handling
├── skeleton-loader.tsx        # Loading skeletons for various content types
├── toast.tsx                  # Toast notifications with auto-dismiss
└── status-indicator.tsx       # Status indicators for connection/processing states

src/components/                 # Application-specific components
├── ExtractionResultsTable.tsx # Editable extraction results
├── SummarizationResultsDisplay.tsx # Summary editing
├── TaggingResultsDisplay.tsx   # Tag management
├── SendToExternalDialog.tsx    # External API integration modal
├── DocumentChat.tsx           # Chat interface for document Q&A
├── DetailView.tsx             # Split-pane document detail layout
└── Navigation.tsx             # Main navigation
```

#### Key Libraries
- **UI Framework**: React 19 with TypeScript
- **Build Tool**: Vite 7.1.2 for fast development and building
- **Styling**: Tailwind CSS 3.4.17 + Shadcn UI components (PostCSS configured)
- **HTTP Client**: Axios 1.11.0 for API communication
- **PDF Viewer**: react-pdf 10.1.0 for document preview
- **Routing**: React Router DOM 7.8.1 for navigation
- **Table Components**: @tanstack/react-table 8.21.3 for editable data tables
- **UI Components**: @radix-ui/react-dialog for modals

### External API Integration
Complete system for sending processed data to external endpoints:
- **Multi-endpoint Support**: Send to multiple external URLs simultaneously
- **Concurrent Processing**: Uses asyncio.gather for parallel HTTP requests
- **Real-time Status**: Live transmission status and error reporting
- **Flexible Data**: Supports extraction fields, summaries, and tags
- **Error Handling**: Comprehensive error handling with user feedback

## Environment Setup

### Required Environment Variables
Copy from `.env` file - key variables:
```bash
GEMINI_API_KEY=<your-key>          # Google Gemini API access
SUPABASE_URL=<url>                 # Database connection (optional)
SUPABASE_ANON_KEY=<key>            # Database key (optional)
MONGO_URI=<uri>                    # Legacy MongoDB (unused)
MINIO_ENDPOINT=<endpoint>          # Object storage (configured but unused)
```

### Database Fallback Behavior
When `SUPABASE_URL` and `SUPABASE_ANON_KEY` are not set:
- System automatically falls back to mock storage
- All functionality works identically
- Data stored in memory (lost on restart)

## Key Development Patterns

### Error Handling
Backend uses structured exception classes with user-friendly Korean messages:
```python
class DocumentNotFoundError(BaseException):
    def __init__(self, file_id: str, details: dict = None):
        super().__init__(f"Document {file_id} not found")
        self.user_message = "요청한 문서를 찾을 수 없습니다."
```

Frontend uses toast notifications for user feedback instead of console logging.

### Repository Pattern
All data access goes through repositories with automatic fallback:
```python
@requires_db(fallback_result=None)
def create(self, item: Model) -> Model:
    # Database operation
    
def create_mock(self, item: Model) -> Model:
    # Mock storage operation
```

### Result Persistence Pattern
All processing results are automatically persisted and restored:
```python
# Backend: Save results after processing
saved_result = result_repo.create_extraction(extraction_result)

# Frontend: Restore results on navigation
const extractionData = await getExtractionResult(id)
if (extractionData && extractionData.result) {
    setResult(extractionData) // Results restored
}
```

### External API Integration Pattern
```python
# Backend: Concurrent transmission to multiple endpoints
async def send_to_external(endpoints: List[ExternalEndpoint], data: dict):
    tasks = [send_to_single_endpoint(ep, data) for ep in endpoints]
    results = await asyncio.gather(*tasks, return_exceptions=True)
```

### File Storage
Documents stored with UUID naming:
- Upload path: `uploads/{uuid}.{extension}`
- Storage reference: `StorageRef(storage_type="local", path_or_key=file_path)`

## Testing Strategy

### Manual Testing Workflow
1. Upload document through frontend
2. Process with all 3 AI operations (extract/summarize/tag)
3. Edit results using interactive interfaces
4. Test external API transmission with multiple endpoints
5. Navigate away and back to verify result persistence
6. Test different summary styles (YouTube, Academic, Formal, Custom)

### Backend Testing
Test endpoints directly:
```bash
# Test health check
curl http://localhost:8000/healthz

# Test document upload
curl -X POST http://localhost:8000/api/documents/upload \
  -F "file=@sample.pdf"

# Test AI processing
curl -X POST http://localhost:8000/api/ai/summarize \
  -H "Content-Type: application/json" \
  -d '{"file_id":"test","storage":{"storage_type":"local","path_or_key":"uploads/file.pdf"},"provider":"gemini"}'

# Test external API integration
curl -X POST http://localhost:8000/api/external/send/extraction \
  -H "Content-Type: application/json" \
  -d '{"document_id":"test","extracted_fields":[],"endpoints":[{"url":"https://httpbin.org/post"}]}'
```

## Common Issues and Solutions

### Port Conflicts and Multiple Server Instances
**Issue**: API requests return old responses or 500 errors despite code changes.
**Cause**: Multiple backend servers running on different ports.
**Solution**:
```bash
# Check which processes are using port 8000
netstat -ano | findstr :8000
# Kill old processes and restart single server
# Update frontend API_BASE_URL to match active server port
```

### Pydantic Model Conflicts
**Issue**: `1 validation error for ExtractionResult` with "Input should be a valid dictionary".
**Cause**: Multiple Pydantic models with same name but different structures.
**Solution**:
- Use import aliases: `from ai_provider import ExtractionResult as AIExtractionResult`
- Ensure response models match the data structure being returned

### Backend Reload Issues
If code changes don't take effect:
1. Kill backend process completely (`Ctrl+C`)
2. Restart with fresh Python process
3. Uvicorn `--reload` may not catch all changes
4. Check for multiple server instances on different ports

### External API Integration Issues
**Common Issues**:
- CORS errors when testing with local endpoints
- Timeout issues with slow external services
- SSL certificate verification failures

**Solutions**:
- Use httpbin.org for testing external integrations
- Configure appropriate timeout values (default 30s)
- Handle SSL verification appropriately for development vs production

## Current Status

### Production-Ready Features
- ✅ Document upload with drag & drop
- ✅ All 3 AI operations (extract/summarize/tag) with Gemini
- ✅ Interactive result editing (click-to-edit tables, text areas)
- ✅ Multiple summary styles including custom instructions
- ✅ Complete external API integration with multi-endpoint support
- ✅ Result persistence across navigation (automatic save/restore)
- ✅ Professional UI with toast notifications and error boundaries
- ✅ Backend connection status monitoring
- ✅ Mock storage fallback for development
- ✅ Document-based Q&A chat system with Korean language optimization
- ✅ Comprehensive error handling with structured exceptions
- ✅ Production-ready codebase (debug code removed)

### Known Working Configuration
- **Frontend**: http://localhost:5173+ (Vite dev server, auto-increments if ports busy)
- **Backend**: http://localhost:8000 (with comprehensive error handling and logging)
- **File Storage**: `uploads/` directory with UUID naming
- **AI Provider**: Google Gemini with working API key integration

### Architecture Strengths
1. **Persistence**: Results automatically saved and restored across navigation
2. **Error Handling**: Structured exceptions with user-friendly Korean messages
3. **External Integration**: Complete system for sending data to external APIs
4. **Fallback Systems**: Database fallback, shared state for cross-tab consistency
5. **User Experience**: Toast notifications, loading states, error boundaries
6. **Code Quality**: Debug code removed, consistent error handling patterns

### Integration Points
- **Database**: Supabase connection ready, falls back to mock seamlessly
- **Object Storage**: MinIO configured but not actively used
- **Local AI**: Provider interface ready for integration
- **Authentication**: JWT middleware available but optional

This system is production-ready with robust error handling, comprehensive external API integration, reliable result persistence, and professional user experience.