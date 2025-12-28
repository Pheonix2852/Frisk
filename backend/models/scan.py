"""
Scan History Model
Stores analysis results for authenticated users
"""

from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey, Text, JSON
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from database import Base


class ScanHistory(Base):
    __tablename__ = "scan_history"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    
    # Scan details
    input_text = Column(Text, nullable=False)  # URL, email, or text analyzed
    input_type = Column(String(50), nullable=False)  # 'url', 'text', 'email', 'content'
    
    # Results
    risk_score = Column(Integer, nullable=False)  # 0-100
    classification = Column(String(50), nullable=False)  # 'safe', 'suspicious', 'phishing'
    signals = Column(JSON, nullable=True)  # List of detected signals
    details = Column(JSON, nullable=True)  # Full analysis details
    
    # Metadata
    created_at = Column(DateTime(timezone=True), server_default=func.now(), index=True)
    
    # Relationship to user
    user = relationship("User", back_populates="scans")

    def __repr__(self):
        return f"<ScanHistory(id={self.id}, user_id={self.user_id}, classification={self.classification})>"
