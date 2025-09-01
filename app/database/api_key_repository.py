"""
API Key Repository - Handles CRUD operations for API keys and usage tracking
"""
import hashlib
import secrets
from typing import List, Optional, Dict, Any
from datetime import datetime, timedelta
import calendar

from ..models.api_keys import ApiKey, UsageRecord, UsageStats, KeyStatus, UsageType

class APIKeyRepository:
    """Repository for API key management with database and mock fallback"""
    
    def __init__(self):
        self.supabase = None  # Will be set if database is available
        self._mock_api_keys: List[ApiKey] = []
        self._mock_usage_records: List[UsageRecord] = []
        self._create_default_key()
    
    def _create_default_key(self):
        """Create a default API key for development"""
        default_key = ApiKey(
            api_key=self._generate_api_key(),
            key_name="Development Key",
            description="Default API key for development and testing",
            user_id="default_user",
            monthly_extract_limit=10000,
            monthly_summarize_limit=10000,
            monthly_tag_limit=10000,
            monthly_chat_limit=50000,
            monthly_upload_limit=5000
        )
        self._mock_api_keys.append(default_key)
        print(f"Created default API key: {default_key.api_key}")
    
    def _generate_api_key(self) -> str:
        """Generate a secure API key"""
        return f"aim_{secrets.token_urlsafe(32)}"
    
    def _hash_api_key(self, api_key: str) -> str:
        """Hash API key for secure storage"""
        return hashlib.sha256(api_key.encode()).hexdigest()
    
    # API Key CRUD Operations
    
    def create_api_key(self, key_data: Dict[str, Any]) -> ApiKey:
        """Create a new API key"""
        try:
            if self.supabase:
                # Database implementation would go here
                pass
            else:
                # Mock implementation
                return self._create_api_key_mock(key_data)
        except Exception:
            return self._create_api_key_mock(key_data)
    
    def _create_api_key_mock(self, key_data: Dict[str, Any]) -> ApiKey:
        """Create API key in mock storage"""
        api_key = ApiKey(
            api_key=self._generate_api_key(),
            **key_data
        )
        self._mock_api_keys.append(api_key)
        return api_key
    
    def get_api_key_by_key(self, api_key: str) -> Optional[ApiKey]:
        """Get API key by the actual key value"""
        try:
            if self.supabase:
                # Database implementation would go here
                pass
            else:
                return self._get_api_key_by_key_mock(api_key)
        except Exception:
            return self._get_api_key_by_key_mock(api_key)
    
    def _get_api_key_by_key_mock(self, api_key: str) -> Optional[ApiKey]:
        """Get API key from mock storage"""
        for key in self._mock_api_keys:
            if key.api_key == api_key:
                return key
        return None
    
    def get_api_key_by_id(self, key_id: str) -> Optional[ApiKey]:
        """Get API key by ID"""
        try:
            if self.supabase:
                # Database implementation would go here
                pass
            else:
                return self._get_api_key_by_id_mock(key_id)
        except Exception:
            return self._get_api_key_by_id_mock(key_id)
    
    def _get_api_key_by_id_mock(self, key_id: str) -> Optional[ApiKey]:
        """Get API key by ID from mock storage"""
        for key in self._mock_api_keys:
            if key.key_id == key_id:
                return key
        return None
    
    def list_api_keys_by_user(self, user_id: str) -> List[ApiKey]:
        """List all API keys for a user"""
        try:
            if self.supabase:
                # Database implementation would go here
                pass
            else:
                return self._list_api_keys_by_user_mock(user_id)
        except Exception:
            return self._list_api_keys_by_user_mock(user_id)
    
    def _list_api_keys_by_user_mock(self, user_id: str) -> List[ApiKey]:
        """List API keys from mock storage"""
        return [key for key in self._mock_api_keys if key.user_id == user_id]
    
    def update_api_key(self, key_id: str, updates: Dict[str, Any]) -> Optional[ApiKey]:
        """Update API key"""
        try:
            if self.supabase:
                # Database implementation would go here
                pass
            else:
                return self._update_api_key_mock(key_id, updates)
        except Exception:
            return self._update_api_key_mock(key_id, updates)
    
    def _update_api_key_mock(self, key_id: str, updates: Dict[str, Any]) -> Optional[ApiKey]:
        """Update API key in mock storage"""
        for i, key in enumerate(self._mock_api_keys):
            if key.key_id == key_id:
                # Create updated key
                key_dict = key.dict()
                key_dict.update(updates)
                updated_key = ApiKey(**key_dict)
                self._mock_api_keys[i] = updated_key
                return updated_key
        return None
    
    def delete_api_key(self, key_id: str) -> bool:
        """Delete (revoke) API key"""
        try:
            if self.supabase:
                # Database implementation would go here
                pass
            else:
                return self._delete_api_key_mock(key_id)
        except Exception:
            return self._delete_api_key_mock(key_id)
    
    def _delete_api_key_mock(self, key_id: str) -> bool:
        """Delete API key from mock storage"""
        for i, key in enumerate(self._mock_api_keys):
            if key.key_id == key_id:
                # Mark as revoked instead of actually deleting
                key.status = KeyStatus.REVOKED
                return True
        return False
    
    # Usage Tracking
    
    def record_usage(self, usage_record: UsageRecord) -> None:
        """Record API usage"""
        try:
            if self.supabase:
                # Database implementation would go here
                pass
            else:
                self._record_usage_mock(usage_record)
        except Exception:
            self._record_usage_mock(usage_record)
    
    def _record_usage_mock(self, usage_record: UsageRecord) -> None:
        """Record usage in mock storage"""
        self._mock_usage_records.append(usage_record)
        
        # Update API key usage counters
        api_key = self.get_api_key_by_id(usage_record.api_key_id)
        if api_key:
            api_key.increment_usage(usage_record.usage_type)
    
    def get_usage_stats(self, api_key_id: str, period_type: str = "monthly") -> UsageStats:
        """Get usage statistics for an API key"""
        try:
            if self.supabase:
                # Database implementation would go here
                pass
            else:
                return self._get_usage_stats_mock(api_key_id, period_type)
        except Exception:
            return self._get_usage_stats_mock(api_key_id, period_type)
    
    def _get_usage_stats_mock(self, api_key_id: str, period_type: str) -> UsageStats:
        """Get usage statistics from mock storage"""
        now = datetime.utcnow()
        
        # Calculate period boundaries
        if period_type == "daily":
            period_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
            period_end = period_start + timedelta(days=1)
        elif period_type == "weekly":
            days_since_monday = now.weekday()
            period_start = now.replace(hour=0, minute=0, second=0, microsecond=0) - timedelta(days=days_since_monday)
            period_end = period_start + timedelta(days=7)
        elif period_type == "monthly":
            period_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
            _, last_day = calendar.monthrange(now.year, now.month)
            period_end = period_start.replace(day=last_day, hour=23, minute=59, second=59)
        else:  # total
            period_start = datetime.min
            period_end = now
        
        # Filter usage records for this key and period
        relevant_records = [
            record for record in self._mock_usage_records
            if record.api_key_id == api_key_id 
            and period_start <= record.timestamp <= period_end
        ]
        
        # Calculate statistics
        stats = UsageStats(
            api_key_id=api_key_id,
            period_type=period_type,
            period_start=period_start,
            period_end=period_end,
            total_requests=len(relevant_records)
        )
        
        # Count by usage type
        for record in relevant_records:
            if record.usage_type == UsageType.EXTRACT:
                stats.extract_requests += 1
            elif record.usage_type == UsageType.SUMMARIZE:
                stats.summarize_requests += 1
            elif record.usage_type == UsageType.TAG:
                stats.tag_requests += 1
            elif record.usage_type == UsageType.CHAT:
                stats.chat_requests += 1
            elif record.usage_type == UsageType.UPLOAD:
                stats.upload_requests += 1
            
            if record.success:
                stats.successful_requests += 1
            else:
                stats.failed_requests += 1
            
            stats.total_processing_time += record.processing_time
            stats.total_data_processed += record.request_size + record.response_size
        
        # Calculate averages
        if stats.total_requests > 0:
            stats.avg_processing_time = stats.total_processing_time / stats.total_requests
            stats.error_rate = stats.failed_requests / stats.total_requests
        
        # Get limits and remaining quota
        api_key = self.get_api_key_by_id(api_key_id)
        if api_key:
            stats.total_monthly_limit = (
                api_key.monthly_extract_limit + 
                api_key.monthly_summarize_limit + 
                api_key.monthly_tag_limit + 
                api_key.monthly_chat_limit +
                api_key.monthly_upload_limit
            )
            stats.total_monthly_used = (
                api_key.current_extract_usage +
                api_key.current_summarize_usage + 
                api_key.current_tag_usage +
                api_key.current_chat_usage +
                api_key.current_upload_usage
            )
            stats.remaining_quota = stats.total_monthly_limit - stats.total_monthly_used
        
        return stats
    
    def reset_monthly_usage(self, key_id: str) -> bool:
        """Reset monthly usage counters"""
        api_key = self.get_api_key_by_id(key_id)
        if api_key:
            updates = {
                "current_extract_usage": 0,
                "current_summarize_usage": 0,
                "current_tag_usage": 0,
                "current_chat_usage": 0,
                "current_upload_usage": 0,
                "last_reset_at": datetime.utcnow()
            }
            return self.update_api_key(key_id, updates) is not None
        return False

# Global repository instance
api_key_repo = APIKeyRepository()