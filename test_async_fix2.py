"""Test script to verify async fix - document list should work during processing"""
import asyncio
import time
import requests
import threading

API_BASE = "http://localhost:8000"

def start_processing():
    """Start a document processing task"""
    # We need a real document to process
    request_data = {
        "file_id": "test-doc-123",
        "storage": {
            "storage_type": "local",
            "path_or_key": "uploads/7086fd9d-98ac-49c0-9300-05b17fbbbfab.pdf"  # Use the first document
        },
        "provider": "gemini",
        "length": "m",
        "style": "formal"
    }
    
    print(f"[{time.time():.2f}] Starting summarization (this will take ~10 seconds)...")
    try:
        resp = requests.post(f"{API_BASE}/api/ai/summarize", json=request_data, timeout=30)
        print(f"[{time.time():.2f}] Summarization completed: status={resp.status_code}")
        return resp.status_code
    except Exception as e:
        print(f"[{time.time():.2f}] Summarization error: {e}")
        return None

def check_document_list(attempt_num):
    """Check if document list API is responsive"""
    start = time.time()
    print(f"[{start:.2f}] Attempt {attempt_num}: Fetching document list...")
    
    try:
        resp = requests.get(f"{API_BASE}/api/documents/", timeout=2)
        elapsed = time.time() - start
        data = resp.json()
        doc_count = len(data.get("documents", []))
        print(f"[{time.time():.2f}] Attempt {attempt_num}: Got {doc_count} documents in {elapsed:.2f}s [SUCCESS]")
        return True
    except requests.Timeout:
        elapsed = time.time() - start
        print(f"[{time.time():.2f}] Attempt {attempt_num}: TIMEOUT after {elapsed:.2f}s [FAILED]")
        return False
    except Exception as e:
        elapsed = time.time() - start
        print(f"[{time.time():.2f}] Attempt {attempt_num}: Error after {elapsed:.2f}s: {e} [FAILED]")
        return False

def main():
    print("=" * 60)
    print("Testing async fix: Document list should work during processing")
    print("=" * 60)
    
    # Start processing in background thread
    processing_thread = threading.Thread(target=start_processing)
    processing_thread.start()
    
    # Wait a bit for processing to start
    time.sleep(1)
    
    # Check document list multiple times during processing
    results = []
    for i in range(5):
        success = check_document_list(i + 1)
        results.append(success)
        time.sleep(2)  # Wait 2 seconds between attempts
    
    # Wait for processing to complete
    processing_thread.join()
    
    # Analyze results
    print("\n" + "=" * 60)
    successful_checks = sum(1 for r in results if r)
    
    if successful_checks == len(results):
        print("[SUCCESS] All document list calls responded quickly during processing!")
        print("The async fix is working correctly.")
    elif successful_checks > 0:
        print(f"[PARTIAL] {successful_checks}/{len(results)} document list calls succeeded.")
        print("The async fix is partially working.")
    else:
        print("[FAILED] Document list API is still blocked during processing.")
        print("The async fix needs more work.")

if __name__ == "__main__":
    main()