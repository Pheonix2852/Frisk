"""
User Model for Authentication
"""

from sqlalchemy import Column, Integer, String, Boolean, DateTime, Enum
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from database import Base
import enum


class SubscriptionTier(str, enum.Enum):
    FREE = "free"
    BASIC = "basic"
    PREMIUM = "premium"


class SubscriptionStatus(str, enum.Enum):
    ACTIVE = "active"
    CANCELLED = "cancelled"
    EXPIRED = "expired"
    ON_HOLD = "on_hold"
    TRIALING = "trialing"


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(255), unique=True, index=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    full_name = Column(String(255), nullable=True)
    is_active = Column(Boolean, default=True)
    is_superuser = Column(Boolean, default=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    # Subscription fields
    subscription_tier = Column(String(20), default=SubscriptionTier.FREE.value)
    subscription_status = Column(String(20), default=SubscriptionStatus.ACTIVE.value)
    subscription_id = Column(String(255), nullable=True)  # Dodo Payments subscription ID
    customer_id = Column(String(255), nullable=True)  # Dodo Payments customer ID
    subscription_expires_at = Column(DateTime(timezone=True), nullable=True)
    
    # Usage tracking
    scans_this_month = Column(Integer, default=0)
    scans_reset_at = Column(DateTime(timezone=True), server_default=func.now())

    # Relationship to scan history
    scans = relationship("ScanHistory", back_populates="user", cascade="all, delete-orphan")

    def __repr__(self):
        return f"<User(id={self.id}, email={self.email}, tier={self.subscription_tier})>"
    
    @property
    def scan_limit(self):
        """Get scan limit based on subscription tier."""
        limits = {
            SubscriptionTier.FREE.value: 50,
            SubscriptionTier.BASIC.value: 500,
            SubscriptionTier.PREMIUM.value: -1  # Unlimited
        }
        return limits.get(self.subscription_tier, 50)
    
    @property
    def can_scan(self):
        """Check if user can perform a scan."""
        if self.subscription_tier == SubscriptionTier.PREMIUM.value:
            return True
        return self.scans_this_month < self.scan_limit
