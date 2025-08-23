"""Test to identify where Gemini API blocks"""
import asyncio
import time
from concurrent.futures import ThreadPoolExecutor
import google.generativeai as genai
import os

# Configure Gemini
genai.configure(api_key=os.getenv("GEMINI_API_KEY"))

async def test_blocking():
    """Test what operations block"""
    executor = ThreadPoolExecutor(max_workers=4)
    loop = asyncio.get_event_loop()
    
    print(f"[{time.time():.2f}] Starting tests...")
    
    # Test 1: Model creation
    print(f"[{time.time():.2f}] Creating model...")
    start = time.time()
    model = genai.GenerativeModel('gemini-2.5-flash-lite')
    print(f"[{time.time():.2f}] Model created in {time.time()-start:.2f}s")
    
    # Test 2: First file upload
    print(f"[{time.time():.2f}] First upload (in executor)...")
    start = time.time()
    file1 = await loop.run_in_executor(
        executor,
        genai.upload_file,
        "uploads/7086fd9d-98ac-49c0-9300-05b17fbbbfab.pdf"
    )
    print(f"[{time.time():.2f}] First upload done in {time.time()-start:.2f}s")
    
    # Test 3: Second file upload (should be faster if connection is reused)
    print(f"[{time.time():.2f}] Second upload (in executor)...")
    start = time.time()
    file2 = await loop.run_in_executor(
        executor,
        genai.upload_file,
        "uploads/7086fd9d-98ac-49c0-9300-05b17fbbbfab.pdf"
    )
    print(f"[{time.time():.2f}] Second upload done in {time.time()-start:.2f}s")
    
    # Clean up
    await loop.run_in_executor(executor, genai.delete_file, file1.name)
    await loop.run_in_executor(executor, genai.delete_file, file2.name)
    
    print(f"[{time.time():.2f}] Tests complete")

if __name__ == "__main__":
    asyncio.run(test_blocking())