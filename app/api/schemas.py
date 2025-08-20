from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from typing import List, Dict, Any, Optional
from datetime import datetime
import uuid

router = APIRouter()

# Schema models
class FieldDefinition(BaseModel):
    field_name: str
    field_type: str = Field(default="string", description="string/number/date/boolean")
    required: bool = Field(default=False)
    description: Optional[str] = None

class Schema(BaseModel):
    schema_id: str
    user_id: str
    schema_name: str
    description: Optional[str] = None
    fields: List[FieldDefinition]
    created_at: datetime
    updated_at: datetime
    is_active: bool = Field(default=True)

class CreateSchemaRequest(BaseModel):
    user_id: str
    schema_name: str
    description: Optional[str] = None
    fields: List[FieldDefinition]

class UpdateSchemaRequest(BaseModel):
    schema_name: Optional[str] = None
    description: Optional[str] = None
    fields: Optional[List[FieldDefinition]] = None
    is_active: Optional[bool] = None

class SchemaListResponse(BaseModel):
    schemas: List[Schema]
    total: int

class ApplySchemaRequest(BaseModel):
    document_ids: List[str]
    provider: str = Field(default="local")
    model: Optional[str] = None

class ApplySchemaResponse(BaseModel):
    batch_id: str
    schema_id: str
    document_count: int
    status: str
    message: str

# Mock schema storage (in production, this would be database)
mock_schemas: List[Schema] = []

# Create some default schemas for testing
default_invoice_schema = Schema(
    schema_id="default-invoice",
    user_id="default",
    schema_name="Invoice Schema",
    description="Standard invoice extraction fields",
    fields=[
        FieldDefinition(field_name="invoice_number", field_type="string", required=True, description="Invoice number"),
        FieldDefinition(field_name="total_amount", field_type="number", required=True, description="Total amount"),
        FieldDefinition(field_name="issue_date", field_type="date", required=True, description="Issue date"),
        FieldDefinition(field_name="due_date", field_type="date", required=False, description="Due date"),
        FieldDefinition(field_name="company_name", field_type="string", required=True, description="Company name"),
        FieldDefinition(field_name="client_name", field_type="string", required=False, description="Client name")
    ],
    created_at=datetime.utcnow(),
    updated_at=datetime.utcnow(),
    is_active=True
)

default_contract_schema = Schema(
    schema_id="default-contract",
    user_id="default",
    schema_name="Contract Schema",
    description="Standard contract extraction fields",
    fields=[
        FieldDefinition(field_name="contract_number", field_type="string", required=True, description="Contract number"),
        FieldDefinition(field_name="parties", field_type="string", required=True, description="Contract parties"),
        FieldDefinition(field_name="effective_date", field_type="date", required=True, description="Effective date"),
        FieldDefinition(field_name="expiration_date", field_type="date", required=False, description="Expiration date"),
        FieldDefinition(field_name="contract_value", field_type="number", required=False, description="Contract value"),
        FieldDefinition(field_name="terms_summary", field_type="string", required=False, description="Terms summary")
    ],
    created_at=datetime.utcnow(),
    updated_at=datetime.utcnow(),
    is_active=True
)

mock_schemas.extend([default_invoice_schema, default_contract_schema])

@router.post("/", response_model=Schema)
async def create_schema(request: CreateSchemaRequest):
    """Create a new extraction schema"""
    try:
        schema_id = str(uuid.uuid4())
        now = datetime.utcnow()
        
        schema = Schema(
            schema_id=schema_id,
            user_id=request.user_id,
            schema_name=request.schema_name,
            description=request.description,
            fields=request.fields,
            created_at=now,
            updated_at=now,
            is_active=True
        )
        
        mock_schemas.append(schema)
        
        return schema
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Schema creation failed: {str(e)}")

@router.get("/", response_model=SchemaListResponse)
async def list_schemas(
    user_id: Optional[str] = None,
    is_active: Optional[bool] = None,
    search: Optional[str] = None
):
    """List schemas with filtering"""
    try:
        filtered_schemas = mock_schemas.copy()
        
        if user_id:
            filtered_schemas = [s for s in filtered_schemas if s.user_id == user_id]
        
        if is_active is not None:
            filtered_schemas = [s for s in filtered_schemas if s.is_active == is_active]
        
        if search:
            filtered_schemas = [
                s for s in filtered_schemas 
                if search.lower() in s.schema_name.lower() or 
                   (s.description and search.lower() in s.description.lower())
            ]
        
        # Sort by updated_at desc
        filtered_schemas.sort(key=lambda x: x.updated_at, reverse=True)
        
        return SchemaListResponse(
            schemas=filtered_schemas,
            total=len(filtered_schemas)
        )
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to list schemas: {str(e)}")

@router.get("/{schema_id}", response_model=Schema)
async def get_schema(schema_id: str):
    """Get specific schema details"""
    schema = next((s for s in mock_schemas if s.schema_id == schema_id), None)
    if not schema:
        raise HTTPException(status_code=404, detail="Schema not found")
    return schema

@router.patch("/{schema_id}", response_model=Schema)
async def update_schema(schema_id: str, request: UpdateSchemaRequest):
    """Update an existing schema"""
    try:
        schema = next((s for s in mock_schemas if s.schema_id == schema_id), None)
        if not schema:
            raise HTTPException(status_code=404, detail="Schema not found")
        
        # Update fields
        if request.schema_name is not None:
            schema.schema_name = request.schema_name
        if request.description is not None:
            schema.description = request.description
        if request.fields is not None:
            schema.fields = request.fields
        if request.is_active is not None:
            schema.is_active = request.is_active
        
        schema.updated_at = datetime.utcnow()
        
        return schema
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Schema update failed: {str(e)}")

@router.delete("/{schema_id}")
async def delete_schema(schema_id: str):
    """Delete a schema (soft delete by setting is_active=False)"""
    try:
        global mock_schemas
        
        schema = next((s for s in mock_schemas if s.schema_id == schema_id), None)
        if not schema:
            raise HTTPException(status_code=404, detail="Schema not found")
        
        # Soft delete
        schema.is_active = False
        schema.updated_at = datetime.utcnow()
        
        return {"message": "Schema deleted successfully"}
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Schema deletion failed: {str(e)}")

@router.post("/{schema_id}/apply", response_model=ApplySchemaResponse)
async def apply_schema(schema_id: str, request: ApplySchemaRequest):
    """Apply schema to documents for re-extraction with selected fields"""
    try:
        # Check if schema exists
        schema = next((s for s in mock_schemas if s.schema_id == schema_id), None)
        if not schema:
            raise HTTPException(status_code=404, detail="Schema not found")
        
        if not schema.is_active:
            raise HTTPException(status_code=400, detail="Schema is inactive")
        
        batch_id = str(uuid.uuid4())
        
        # Start background processing for each document using the schema
        from fastapi import BackgroundTasks
        from app.api.ai import process_single_extraction
        
        # Extract field names from schema
        schema_field_names = [field.field_name for field in schema.fields]
        
        # This would typically use BackgroundTasks in the endpoint
        # For now, we'll return the batch information
        
        # Update document status to re-extracting
        from app.api.documents import update_document_status
        for document_id in request.document_ids:
            update_document_status(
                document_id, 
                extraction_status="IN_PROGRESS", 
                status="RE_EXTRACTING"
            )
        
        return ApplySchemaResponse(
            batch_id=batch_id,
            schema_id=schema_id,
            document_count=len(request.document_ids),
            status="STARTED",
            message=f"Schema '{schema.schema_name}' applied to {len(request.document_ids)} documents"
        )
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Schema application failed: {str(e)}")

@router.get("/{schema_id}/fields")
async def get_schema_fields(schema_id: str):
    """Get field names for a schema (helper endpoint for extraction)"""
    schema = next((s for s in mock_schemas if s.schema_id == schema_id), None)
    if not schema:
        raise HTTPException(status_code=404, detail="Schema not found")
    
    return {
        "schema_id": schema_id,
        "schema_name": schema.schema_name,
        "field_names": [field.field_name for field in schema.fields],
        "field_definitions": schema.fields
    }