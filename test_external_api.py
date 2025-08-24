"""Test external API integration endpoints"""
import asyncio
import httpx
from datetime import datetime

# Test configuration
BASE_URL = "http://localhost:8000"
TEST_DOCUMENT_ID = "test-doc-123"

# Sample extraction data
sample_extraction = {
    "document_id": TEST_DOCUMENT_ID,
    "extracted_fields": [
        {"key": "invoice_number", "value": "INV-2025-001", "confidence": 0.95},
        {"key": "total_amount", "value": 125000, "confidence": 0.92},
        {"key": "company_name", "value": "ACME Corp", "confidence": 0.88}
    ],
    "endpoints": [
        {
            "url": "https://httpbin.org/post",  # Test endpoint that echoes back
            "headers": {"X-API-Key": "test-key"},
            "timeout": 10
        }
    ],
    "metadata": {
        "user_id": "user123",
        "username": "testuser",
        "user_role": "analyst",
        "folder_name": "invoices",
        "original_filename": "invoice_001.pdf",
        "num_pages": 3
    }
}

async def test_send_extraction():
    """Test sending extraction results to external API"""
    async with httpx.AsyncClient() as client:
        try:
            response = await client.post(
                f"{BASE_URL}/api/external/send/extraction",
                json=sample_extraction,
                timeout=30
            )
            
            if response.status_code == 200:
                result = response.json()
                print("[SUCCESS] Extraction sent successfully!")
                print(f"   Transmission ID: {result['transmission_id']}")
                print(f"   Successful: {result['successful']}/{result['total_endpoints']}")
                print(f"   Results: {result['results']}")
            else:
                print(f"[ERROR] Failed with status {response.status_code}: {response.text}")
                
        except Exception as e:
            print(f"[ERROR] Error: {str(e)}")

async def test_send_summary():
    """Test sending summary results to external API"""
    sample_summary = {
        "document_id": TEST_DOCUMENT_ID,
        "summary_text": "이 문서는 ACME사의 2025년 1월 송장으로, 총 금액 125,000원의 서비스 제공에 대한 내용입니다.",
        "endpoints": [
            {
                "url": "https://httpbin.org/post",
                "timeout": 10
            }
        ],
        "metadata": {
            "user_id": "user123",
            "username": "testuser",
            "style": "Formal",
            "length": "m"
        }
    }
    
    async with httpx.AsyncClient() as client:
        try:
            response = await client.post(
                f"{BASE_URL}/api/external/send/summary",
                json=sample_summary,
                timeout=30
            )
            
            if response.status_code == 200:
                result = response.json()
                print("[SUCCESS] Summary sent successfully!")
                print(f"   Transmission ID: {result['transmission_id']}")
            else:
                print(f"[ERROR] Failed with status {response.status_code}")
                
        except Exception as e:
            print(f"[ERROR] Error: {str(e)}")

async def test_send_tags():
    """Test sending tagging results to external API"""
    sample_tags = {
        "document_id": TEST_DOCUMENT_ID,
        "tags": [
            {"label": "invoice", "confidence": 0.95},
            {"label": "financial", "confidence": 0.88},
            {"label": "2025", "confidence": 0.92}
        ],
        "endpoints": [
            {
                "url": "https://httpbin.org/post",
                "timeout": 10
            }
        ],
        "metadata": {
            "user_id": "user123",
            "categories": ["document-type", "domain", "year"]
        }
    }
    
    async with httpx.AsyncClient() as client:
        try:
            response = await client.post(
                f"{BASE_URL}/api/external/send/tags",
                json=sample_tags,
                timeout=30
            )
            
            if response.status_code == 200:
                result = response.json()
                print("[SUCCESS] Tags sent successfully!")
                print(f"   Transmission ID: {result['transmission_id']}")
            else:
                print(f"[ERROR] Failed with status {response.status_code}")
                
        except Exception as e:
            print(f"[ERROR] Error: {str(e)}")

async def main():
    """Run all tests"""
    print("\n" + "="*50)
    print("Testing External API Integration")
    print("="*50 + "\n")
    
    print("1. Testing extraction data transmission...")
    await test_send_extraction()
    
    print("\n2. Testing summary data transmission...")
    await test_send_summary()
    
    print("\n3. Testing tags data transmission...")
    await test_send_tags()
    
    print("\n" + "="*50)
    print("Tests completed!")
    print("="*50)

if __name__ == "__main__":
    asyncio.run(main())