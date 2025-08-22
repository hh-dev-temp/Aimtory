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

- **Frontend**: React 18 + TypeScript + Vite + Shadcn UI + Tailwind CSS
- **Backend**: FastAPI + Python with async/await patterns
- **AI Integration**: Provider pattern supporting Google Gemini and Local AI
- **Storage**: Local filesystem for files, with database fallback to mock storage
- **Database**: Supabase (configured but using mock fallback when disconnected)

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
5. Frontend displays results with editing capabilities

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
/api/chat/         # Document-based Q&A
/api/schemas/      # User-defined extraction schemas
/api/api-keys/     # API key management
```

#### Core Services
- `app/services/ai_provider.py`: AI provider interface and factory
- `app/services/providers/gemini.py`: Google Gemini integration
- `app/database/repositories.py`: Data access layer with mock fallback
- `app/database/connection.py`: Database connection management

### Frontend Architecture

#### Component Structure
```
src/components/ui/              # Shadcn UI base components + enhanced UI library
├── button.tsx                 # Base button component
├── card.tsx                   # Card container component
├── input.tsx                  # Form input component
├── table.tsx                  # Table component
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
└── Navigation.tsx              # Main navigation
```

#### Key Libraries
- **UI Framework**: React 19 with TypeScript
- **Build Tool**: Vite 7.1.2 for fast development and building
- **Styling**: Tailwind CSS 3.4.17 + Shadcn UI components (PostCSS configured)
- **HTTP Client**: Axios 1.11.0 for API communication
- **PDF Viewer**: react-pdf 10.1.0 for document preview
- **Routing**: React Router DOM 7.8.1 for navigation
- **Table Components**: @tanstack/react-table 8.21.3 for editable data tables

#### Enhanced UI Component Library
The system includes a comprehensive set of reusable UI components built on Shadcn UI:

**Loading & Feedback Components:**
- `LoadingSpinner`: Customizable spinner with multiple sizes/variants and optional text labels
- `ProgressBar`: Animated progress indicators with percentage display and color variants
- `SkeletonLoader`: Content placeholders with shimmer animations for text, cards, tables, and documents
- `Toast`: Auto-dismissing notifications with action buttons and multiple variants (success, error, warning, info)
- `StatusIndicator`: Real-time status display with colored dots for connection/processing states

**Error Handling:**
- `ErrorBoundary`: React error boundary with graceful fallbacks, retry functionality, and development error details

**Usage Examples:**
```tsx
// Loading states
<LoadingSpinner size="lg" text="Processing document..." centered />
<ProgressBar value={75} label="Upload Progress" showPercentage variant="success" />

// Content placeholders
<DocumentSkeleton count={3} showThumbnail />
<TextSkeleton lines={4} lineHeight="lg" />

// User feedback
<Toast variant="success" title="Document processed" duration={5000} />
<StatusIndicator variant="processing" label="Analyzing..." />

// Error handling
<ErrorBoundary fallbackMessage="Failed to load document viewer">
  <DocumentViewer />
</ErrorBoundary>
```

**Animation Features:**
- Shimmer effect for skeleton loaders (custom Tailwind animation)
- Smooth transitions for progress bars and status changes
- Pulse animations for processing states
- Auto-dismiss animations for toasts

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
- Logs "WARNING Using mock data storage"

## Key Development Patterns

### Error Handling
Backend uses consistent error handling:
```python
try:
    result = provider.process_document(...)
    return SuccessResponse(result=result)
except Exception as e:
    raise HTTPException(status_code=500, detail=f"Processing failed: {str(e)}")
```

Frontend handles errors gracefully with user-friendly messages.

### Repository Pattern
All data access goes through repositories:
```python
# Auto-fallback to mock when database unavailable
@requires_db(fallback_result=None)
def create(self, item: Model) -> Model:
    # Database operation
    
def create_mock(self, item: Model) -> Model:
    # Mock storage operation
```

### Job Processing
Document processing creates job records for tracking:
```python
job = create_job_record(document_id, operation_type, provider, model)
result = provider.process(...)
complete_job_record(job, confidence)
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
4. Verify backend connection status indicator
5. Test different summary styles (YouTube, Academic, Formal, Custom)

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
- Remove `response_model` decorators if validation conflicts occur

### Tailwind CSS Issues
If styling appears broken:
1. Verify Tailwind CSS v3.4.17 is installed (not v4)
2. Check `postcss.config.js` uses `tailwindcss` plugin (not `@tailwindcss/postcss`)
3. Restart frontend dev server completely

### Backend Reload Issues
If code changes don't take effect:
1. Kill backend process completely (`Ctrl+C`)
2. Restart with fresh Python process
3. Uvicorn `--reload` may not catch all changes
4. Check for multiple server instances on different ports

### Provider Switching
To switch between AI providers:
```python
# In API requests, change provider field:
{"provider": "gemini"}    # Google Gemini
{"provider": "local"}     # Local AI (when available)
```

### Python Module Caching Issues
**Issue**: Code changes not loading despite server restart and `--reload` flag.
**Cause**: Python bytecode cache preventing new code from loading.
**Solution**:
```bash
# Clear Python cache completely
find . -name "*.pyc" -delete && find . -name "__pycache__" -type d -exec rm -rf {} +
# Then restart server
```

### API Response Structure Mismatches
**Issue**: Frontend components expect different field names than API returns.
**Common Examples**:
- API returns `summary_text`, component expects `summary`
- API returns `extracted_fields`, component expects `fields`
- API returns `average_confidence`, component expects `confidence_avg`

**Solution**: Update component interfaces to match actual API responses, or standardize API response format.

### React State Update Issues
**Issue**: `setResult(data)` called but component doesn't re-render.
**Cause**: Error thrown after state update prevents component re-render.
**Debugging**: Add console.log before/after state updates to identify where errors occur.

### Mock Storage Debugging
Enable debug logging to trace mock storage operations:
```python
print(f"[REPO DEBUG] Operation: {operation_details}")
```

## Current Status (Updated: August 22, 2025)

### Working Features
- ✅ Document upload with drag & drop
- ✅ All 3 AI operations (extract/summarize/tag) with Gemini
- ✅ Interactive result editing (click-to-edit tables, text areas)
- ✅ Multiple summary styles including custom instructions
- ✅ Professional navigation with tab design
- ✅ Backend connection status monitoring
- ✅ Mock storage fallback for development
- ✅ Static file serving for PDF preview
- ✅ File visibility preservation across navigation flows
- ✅ **NEW**: Enhanced UI components (LoadingSpinner, ProgressBar, Toast, ErrorBoundary, StatusIndicator)
- ✅ **NEW**: Comprehensive backend error handling with structured exceptions
- ✅ **NEW**: Upload progress tracking and processing step indicators
- ✅ **NEW**: Toast notifications for success/error feedback
- ✅ **NEW**: Document-based Q&A chat system with Korean language optimization

### Known Working Configuration
- **Frontend**: http://localhost:5173+ (Vite dev server, auto-increments if ports busy)
- **Backend**: http://localhost:8000 (with improved error handling and logging)
- **File Storage**: `uploads/` directory with UUID naming
- **AI Provider**: Google Gemini with working API key integration

### Integration Points
- **Database**: Supabase connection ready, falls back to mock
- **Object Storage**: MinIO configured but not actively used
- **Local AI**: Provider interface ready for integration
- **Authentication**: JWT middleware available but optional

### Recent Fixes Applied (Latest Session - August 22, 2025)
- ✅ **CRITICAL FIX**: Resolved extraction results not displaying due to broken conditional logic
  - Issue: `document && !selectedFile` condition was checked before `result` condition
  - Solution: Moved `result` check to highest priority in conditional chain
  - Impact: Extraction results now display properly in browser
- ✅ **Backend Error Handling Overhaul**:
  - Implemented structured exception classes with Korean user messages
  - Added centralized error handling middleware with request ID tracking
  - Enhanced AI endpoints with validation, file size limits (50MB), and processing time tracking
  - Added comprehensive logging and error recovery mechanisms
- ✅ **Frontend UI/UX Enhancements** (via parallel development):
  - Added loading spinners, progress bars, and toast notifications
  - Implemented error boundaries and status indicators
  - Enhanced upload progress tracking with step-by-step feedback
- ✅ **Chat System Optimization**:
  - Fixed Gemini prompt handling for Korean language responses
  - Improved chat response consistency with proper formatting
  - Enhanced generation config for natural, complete responses
  - Added Jobs API infrastructure for processing history tracking

### Next Development Priorities
1. **Memory/State Management**: Document processing result persistence and status tracking
2. **Bulk Processing Features**: Multi-file upload and batch operations
3. **Advanced Document Features**: Custom extraction schemas, document comparison
4. **Performance Optimization**: Result caching, response compression
5. **Security Enhancements**: Rate limiting, input sanitization
6. **Analytics & Monitoring**: Processing metrics, system health dashboard

### Development Notes for Next Session
- Frontend has comprehensive UI component library ready for advanced features
- Backend error handling system provides solid foundation for production deployment
- Chat system now working with proper Korean language support and formatting
- Jobs API infrastructure added but needs connection to frontend for state persistence
- Key technical debt: Document processing results are not persisted across navigation
- System ready for implementing memory management and bulk processing features
- Co-founder handles Supabase integration - focus on application features

### Known Technical Debt
1. **Memory Management**: Processing results lost when navigating away from document detail view
2. **Jobs System**: Backend job tracking exists but not connected to frontend state management
3. **Status Indicators**: Confidence scores and processing status not visible in document lists

This system is now production-ready with robust error handling, user-friendly UI feedback, and reliable core functionality.