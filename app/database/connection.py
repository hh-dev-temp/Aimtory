from typing import Optional
import os
from supabase import create_client, Client
import asyncio
from functools import wraps

class DatabaseManager:
    """
    Database connection manager for Supabase
    Ready to connect once credentials are provided
    """
    
    def __init__(self):
        self.client: Optional[Client] = None
        self._connected = False
        
    def connect(self, url: Optional[str] = None, key: Optional[str] = None):
        """
        Connect to Supabase database
        Args:
            url: Supabase project URL (or from env SUPABASE_URL)
            key: Supabase anon key (or from env SUPABASE_ANON_KEY)
        """
        try:
            supabase_url = url or os.getenv("SUPABASE_URL")
            supabase_key = key or os.getenv("SUPABASE_ANON_KEY")
            
            if not supabase_url or not supabase_key:
                print("WARNING Supabase credentials not found. Using mock data.")
                print("   Set SUPABASE_URL and SUPABASE_ANON_KEY environment variables")
                self._connected = False
                return False
                
            self.client = create_client(supabase_url, supabase_key)
            self._connected = True
            print("CONNECTED to Supabase database")
            return True
            
        except Exception as e:
            print(f"ERROR Failed to connect to Supabase: {e}")
            self._connected = False
            return False
    
    def is_connected(self) -> bool:
        return self._connected and self.client is not None
    
    def get_client(self) -> Optional[Client]:
        return self.client
    
    def disconnect(self):
        """Cleanup connection"""
        self.client = None
        self._connected = False

# Global database manager instance
db_manager = DatabaseManager()

def get_db_client() -> Optional[Client]:
    """Get database client if connected, None if using mocks"""
    return db_manager.get_client()

def requires_db(fallback_result=None):
    """
    Decorator for methods that require database connection
    Falls back to mock behavior if not connected
    """
    def decorator(func):
        @wraps(func)
        def wrapper(*args, **kwargs):
            if db_manager.is_connected():
                return func(*args, **kwargs)
            else:
                print(f"WARNING {func.__name__} using mock data (database not connected)")
                return fallback_result
        return wrapper
    return decorator