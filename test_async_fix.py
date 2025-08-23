"""Test script to verify async fix - document list should work during processing"""
import asyncio
import aiohttp
import time
import json

API_BASE = "http://localhost:8000"

async def start_processing(session):
    """Start a document processing task"""
    # We need a real document to process
    # Using a test document ID and path
    request_data = {
        "file_id": "test-doc-123",
        "storage": {
            "storage_type": "local",
            "path_or_key": "uploads/0f7c922f-3fb5-4702-b5e1-20f592c37a16.pdf"  # Use an existing file
        },
        "provider": "gemini",
        "length": "m",
        "style": "formal"
    }
    
    print(f"[{time.time():.2f}] Starting summarization (this will take ~10 seconds)...")
    try:
        async with session.post(f"{API_BASE}/api/ai/summarize", json=request_data) as resp:
            result = await resp.text()
            print(f"[{time.time():.2f}] Summarization completed")
            return result
    except Exception as e:
        print(f"[{time.time():.2f}] Summarization error: {e}")
        return None

async def check_document_list(session, attempt_num):
    """Check if document list API is responsive"""
    start = time.time()
    print(f"[{start:.2f}] Attempt {attempt_num}: Fetching document list...")
    
    try:
        async with session.get(f"{API_BASE}/api/documents/", timeout=aiohttp.ClientTimeout(total=2)) as resp:
            elapsed = time.time() - start
            data = await resp.json()
            doc_count = len(data.get("documents", []))
            print(f"[{time.time():.2f}] Attempt {attempt_num}: Got {doc_count} documents in {elapsed:.2f}s ✅")
            return True
    except asyncio.TimeoutError:
        elapsed = time.time() - start
        print(f"[{time.time():.2f}] Attempt {attempt_num}: TIMEOUT after {elapsed:.2f}s ❌")
        return False
    except Exception as e:
        elapsed = time.time() - start
        print(f"[{time.time():.2f}] Attempt {attempt_num}: Error after {elapsed:.2f}s: {e} ❌")
        return False

async def main():
    print("=" * 60)
    print("Testing async fix: Document list should work during processing")
    print("=" * 60)
    
    async with aiohttp.ClientSession() as session:
        # Start processing and check list API concurrently
        tasks = []
        
        # Start the long-running processing task
        tasks.append(start_processing(session))
        
        # Check document list multiple times during processing
        await asyncio.sleep(0.5)  # Let processing start
        
        for i in range(5):
            tasks.append(check_document_list(session, i + 1))
            await asyncio.sleep(2)  # Wait 2 seconds between attempts
        
        # Wait for all tasks to complete
        results = await asyncio.gather(*tasks, return_exceptions=True)
        
        # Analyze results
        print("\n" + "=" * 60)
        list_checks = results[1:]  # Skip the processing result
        successful_checks = sum(1 for r in list_checks if r is True)
        
        if successful_checks == len(list_checks):
            print("✅ SUCCESS: All document list calls responded quickly during processing!")
            print("The async fix is working correctly.")
        elif successful_checks > 0:
            print(f"⚠️ PARTIAL: {successful_checks}/{len(list_checks)} document list calls succeeded.")
            print("The async fix is partially working.")
        else:
            print("❌ FAILED: Document list API is still blocked during processing.")
            print("The async fix needs more work.")

if __name__ == "__main__":
    asyncio.run(main())