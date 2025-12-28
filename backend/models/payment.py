"""
Payment Model for Transaction Tracking
"""

from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Float, Text
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from database import Base


class Payment(Base):
    """Track all payment transactions"""
    __tablename__ = "payments"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    
    # Dodo Payments IDs
    payment_id = Column(String(255), unique=True, index=True, nullable=True)  # Dodo payment ID
    subscription_id = Column(String(255), index=True, nullable=True)  # Dodo subscription ID
    
    # Payment details
    amount = Column(Integer, nullable=False)  # Amount in cents
    currency = Column(String(3), default="USD")
    status = Column(String(50), default="pending")  # pending, succeeded, failed, refunded
    
    # Plan info
    plan = Column(String(50), nullable=False)  # basic, premium
    
    # Metadata
    payment_method = Column(String(50), nullable=True)  # card, upi, etc
    receipt_url = Column(String(512), nullable=True)
    failure_reason = Column(Text, nullable=True)
    
    # Timestamps
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())
    completed_at = Column(DateTime(timezone=True), nullable=True)

    # Relationship
    user = relationship("User", backref="payments")

    def __repr__(self):
        return f"<Payment(id={self.id}, user_id={self.user_id}, amount={self.amount}, status={self.status})>"


class WebhookEvent(Base):
    """Track webhook events for idempotency"""
    __tablename__ = "webhook_events"

    id = Column(Integer, primary_key=True, index=True)
    webhook_id = Column(String(255), unique=True, index=True, nullable=False)  # Dodo webhook ID
    event_type = Column(String(100), nullable=False)
    payload = Column(Text, nullable=True)  # JSON payload
    processed = Column(Integer, default=0)  # 0=pending, 1=processed, 2=failed
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    processed_at = Column(DateTime(timezone=True), nullable=True)

    def __repr__(self):
        return f"<WebhookEvent(id={self.id}, type={self.event_type}, processed={self.processed})>"
