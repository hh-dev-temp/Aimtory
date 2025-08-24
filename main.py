from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
import uvicorn
import os
from datetime import datetime
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

from app.api.ai import router as ai_router
from app.api.documents import router as documents_router
from app.api.schemas import router as schemas_router
from app.api.chat import router as chat_router
from app.api.api_keys import router as api_keys_router
from app.api.external import router as external_router
from app.database.connection import db_manager
from app.middleware.api_auth import OptionalAPIKeyMiddleware
from app.middleware.error_handler import setup_error_handlers

app = FastAPI(
    title="Aimtory Document AI API",
    description="Document extraction, summarization, and tagging service",
    version="1.0.0"
)

# Force static files mounting immediately
uploads_dir = "uploads"  # Use relative path
if os.path.exists(uploads_dir):
    app.mount("/uploads", StaticFiles(directory=uploads_dir), name="uploads")
    print(f"SUCCESS: MOUNTED static files: {uploads_dir} -> /uploads")
else:
    print(f"ERROR: uploads directory not found at {uploads_dir}")

# Initialize database connection on startup
@app.on_event("startup")
async def startup_event():
    """Initialize database connection and AI providers"""
    print("Starting Aimtory Document AI API...")
    
    # Try to connect to Supabase (will fall back to mock if not available)
    success = db_manager.connect()
    if success:
        print("CONNECTED to Supabase database")
    else:
        print("WARNING Using mock data storage (Supabase not configured)")
        print("   To connect to Supabase, set SUPABASE_URL and SUPABASE_ANON_KEY environment variables")
    
    # Pre-initialize AI providers to avoid blocking on first request
    from app.services.ai_provider import initialize_providers
    print("Initializing AI providers...")
    initialize_providers()
    print("AI providers ready")

@app.on_event("shutdown")
async def shutdown_event():
    """Cleanup on shutdown"""
    db_manager.disconnect()
    print("Aimtory Document AI API shutdown complete")

# Add API Key middleware (optional for now - for development)
app.add_middleware(OptionalAPIKeyMiddleware)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Configure properly for production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Static files already mounted above

# Include routers
app.include_router(api_keys_router, prefix="/api/api-keys", tags=["API Keys"])
app.include_router(ai_router, prefix="/api/ai", tags=["AI"])
app.include_router(documents_router, prefix="/api/documents", tags=["Documents"])
app.include_router(schemas_router, prefix="/api/schemas", tags=["Schemas"])
app.include_router(chat_router, prefix="/api/chat", tags=["Chat"])
app.include_router(external_router, prefix="/api/external", tags=["External Integration"])

@app.get("/healthz")
async def health_check():
    """Health check endpoint"""
    return {
        "status": "healthy",
        "timestamp": datetime.utcnow().isoformat(),
        "service": "aimtory-document-ai"
    }

# Setup centralized error handling
setup_error_handlers(app)

if __name__ == "__main__":
    port = int(os.getenv("PORT", 8000))
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=port,
        reload=True,
        log_level="info"
    )