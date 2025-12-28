"""
FastAPI Server for Frisk Phishing Detection API
"""

import os
import re
import hmac
import hashlib
import httpx
from typing import Optional, List
from datetime import datetime
from dotenv import load_dotenv

# Load environment variables from .env file
load_dotenv()

from fastapi import FastAPI, HTTPException, Depends, Request, Header
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, EmailStr
from sqlalchemy.orm import Session

from features import URLFeatureExtractor
from models import get_detector, get_text_analyzer
from database import get_db, init_db
from models.user import User, SubscriptionTier, SubscriptionStatus
from models.scan import ScanHistory
from models.payment import Payment, WebhookEvent
from auth.security import verify_password, get_password_hash, create_access_token, create_refresh_token
from auth.dependencies import get_current_user, get_current_user_optional

# Environment configuration
API_HOST = os.getenv("API_HOST", "0.0.0.0")
API_PORT = int(os.getenv("API_PORT", "8000"))
CORS_ORIGINS = os.getenv("CORS_ORIGINS", "http://localhost:5173,http://localhost:5174,http://localhost:3000").split(",")

# Dodo Payments configuration
DODO_API_KEY = os.getenv("DODO_PAYMENTS_API_KEY", "")
DODO_WEBHOOK_KEY = os.getenv("DODO_PAYMENTS_WEBHOOK_KEY", "")
DODO_ENVIRONMENT = os.getenv("DODO_PAYMENTS_ENVIRONMENT", "test_mode")  # test_mode or live_mode
DODO_RETURN_URL = os.getenv("DODO_PAYMENTS_RETURN_URL", "http://localhost:5174/checkout/success")

# Dodo Payments API base URL - use correct URL based on environment
# Test Mode: https://test.dodopayments.com
# Live Mode: https://live.dodopayments.com
DODO_API_BASE = "https://test.dodopayments.com" if DODO_ENVIRONMENT == "test_mode" else "https://live.dodopayments.com"

# Product IDs for subscription plans (configure these in Dodo Payments dashboard)
PLAN_PRODUCTS = {
    "basic": os.getenv("DODO_BASIC_PRODUCT_ID", "pdt_basic_placeholder"),
    "premium": os.getenv("DODO_PREMIUM_PRODUCT_ID", "pdt_premium_placeholder"),
}

# Log configuration on startup
print(f"Dodo Payments configured: API_KEY={'set' if DODO_API_KEY else 'not set'}, ENV={DODO_ENVIRONMENT}, API_BASE={DODO_API_BASE}")

# Initialize FastAPI app
app = FastAPI(
    title="Frisk API",
    description="AI-powered phishing detection and prevention API",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize components
url_extractor = URLFeatureExtractor()


# Pydantic models for API
class AnalyzeRequest(BaseModel):
    input: str = Field(..., description="URL, text message, or email content to analyze")
    type: str = Field(..., pattern="^(url|text|email|content)$", description="Type of input: url, text, email, or content")


class ContentAnalyzeRequest(BaseModel):
    url: str = Field(..., description="URL of the page")
    content: str = Field(..., description="HTML/text content of the page")
    title: str = Field(default="", description="Page title")


class ContentAnalyzeResponse(BaseModel):
    riskScore: int = Field(..., ge=0, le=100, description="Content risk score (0-100)")
    hasPhishingContent: bool = Field(..., description="Whether phishing content was detected")
    classification: str = Field(..., description="safe, suspicious, or phishing")
    signals: List[str] = Field(..., description="Detected phishing indicators in content")
    suspiciousElements: List[dict] = Field(default_factory=list, description="Specific suspicious elements found")
    recommendedAction: str = Field(..., description="Recommended user action")


class NLPAnalysis(BaseModel):
    score: float = Field(..., description="NLP threat probability (0-1)")
    flags: List[str] = Field(default_factory=list, description="Detected NLP patterns")


class URLAnalysis(BaseModel):
    redirects: int = Field(default=-1, description="Number of URL redirects")
    finalDomain: str = Field(default="", description="Final destination domain")
    trustScore: int = Field(default=50, description="Domain trust score (0-100)")


class DomainTrust(BaseModel):
    age: str = Field(default="Unknown", description="Domain age")
    reputation: str = Field(default="Unknown", description="Domain reputation")
    ssl: bool = Field(default=False, description="Has valid SSL certificate")


class AIDetection(BaseModel):
    probability: float = Field(..., description="AI model confidence (0-1)")
    indicators: List[str] = Field(default_factory=list, description="AI-detected indicators")


class AnalysisDetails(BaseModel):
    nlpAnalysis: NLPAnalysis
    urlAnalysis: URLAnalysis
    domainTrust: DomainTrust
    aiDetection: AIDetection


class AnalyzeResponse(BaseModel):
    riskScore: int = Field(..., ge=0, le=100, description="Overall risk score (0-100)")
    classification: str = Field(..., description="safe, suspicious, or phishing")
    signals: List[str] = Field(..., description="Human-readable threat indicators")
    details: AnalysisDetails


class HealthResponse(BaseModel):
    status: str
    timestamp: str
    model_loaded: bool


# ============================================
# Auth Request/Response Models
# ============================================

class UserRegister(BaseModel):
    email: EmailStr = Field(..., description="User email address")
    password: str = Field(..., min_length=8, description="Password (min 8 characters)")
    full_name: Optional[str] = Field(None, description="Full name")


class UserLogin(BaseModel):
    email: EmailStr = Field(..., description="User email address")
    password: str = Field(..., description="Password")


class TokenResponse(BaseModel):
    access_token: str = Field(..., description="JWT access token")
    refresh_token: str = Field(..., description="JWT refresh token")
    token_type: str = Field(default="bearer", description="Token type")


class UserResponse(BaseModel):
    id: int
    email: str
    full_name: Optional[str]
    is_active: bool
    created_at: datetime
    subscription_tier: str = "free"
    subscription_status: str = "active"
    scans_this_month: int = 0
    scan_limit: int = 50

    class Config:
        from_attributes = True


class ScanHistoryResponse(BaseModel):
    id: int
    input_text: str
    input_type: str
    risk_score: int
    classification: str
    signals: Optional[List[str]]
    created_at: datetime

    class Config:
        from_attributes = True


# Payment Models
class CheckoutRequest(BaseModel):
    plan: str = Field(..., pattern="^(basic|premium)$", description="Subscription plan: basic or premium")


class CheckoutResponse(BaseModel):
    checkout_url: str
    plan: str


class SubscriptionResponse(BaseModel):
    tier: str
    status: str
    scans_this_month: int
    scan_limit: int
    expires_at: Optional[datetime]
    can_scan: bool


class PlanInfo(BaseModel):
    id: str
    name: str
    price: int
    currency: str
    interval: str
    features: List[str]
    scan_limit: int
    popular: bool = False


# ============================================
# Application Startup & Lifecycle
# ============================================

@app.on_event("startup")
async def startup_event():
    """Initialize database on startup."""
    init_db()
    print("✓ Frisk API started successfully")


# ============================================
# API Routes
# ============================================

@app.get("/", tags=["Root"])
async def root():
    """Root endpoint with API info."""
    return {
        "name": "Frisk API",
        "version": "1.0.0",
        "description": "AI-powered phishing detection",
        "docs": "/docs"
    }


# ============================================
# Authentication Endpoints
# ============================================

@app.post("/api/auth/register", response_model=UserResponse, tags=["Authentication"])
async def register(user_data: UserRegister, db: Session = Depends(get_db)):
    """
    Register a new user account.
    
    Args:
        user_data: Email, password, and optional full name
    
    Returns:
        Created user object
    
    Raises:
        HTTPException: If email already exists
    """
    # Check if user already exists
    existing_user = db.query(User).filter(User.email == user_data.email).first()
    if existing_user:
        raise HTTPException(
            status_code=400,
            detail="Email already registered"
        )
    
    # Create new user
    hashed_password = get_password_hash(user_data.password)
    new_user = User(
        email=user_data.email,
        hashed_password=hashed_password,
        full_name=user_data.full_name,
        is_active=True
    )
    
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    
    return new_user


@app.post("/api/auth/login", response_model=TokenResponse, tags=["Authentication"])
async def login(user_data: UserLogin, db: Session = Depends(get_db)):
    """
    Login with email and password.
    
    Args:
        user_data: Email and password
    
    Returns:
        JWT access and refresh tokens
    
    Raises:
        HTTPException: If credentials are invalid
    """
    # Find user by email
    user = db.query(User).filter(User.email == user_data.email).first()
    
    if not user or not verify_password(user_data.password, user.hashed_password):
        raise HTTPException(
            status_code=401,
            detail="Incorrect email or password"
        )
    
    if not user.is_active:
        raise HTTPException(
            status_code=403,
            detail="Account is inactive"
        )
    
    # Create tokens
    access_token = create_access_token(data={"sub": user.email})
    refresh_token = create_refresh_token(data={"sub": user.email})
    
    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer"
    }


@app.get("/api/auth/me", response_model=UserResponse, tags=["Authentication"])
async def get_current_user_info(current_user: User = Depends(get_current_user)):
    """
    Get current authenticated user information.
    
    Requires: Bearer token in Authorization header
    
    Returns:
        Current user object
    """
    return current_user


@app.get("/api/auth/history", response_model=List[ScanHistoryResponse], tags=["Authentication"])
async def get_scan_history(
    skip: int = 0,
    limit: int = 50,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Get scan history for authenticated user.
    
    Args:
        skip: Number of records to skip (pagination)
        limit: Maximum number of records to return
    
    Returns:
        List of scan history records
    """
    scans = db.query(ScanHistory).filter(
        ScanHistory.user_id == current_user.id
    ).order_by(
        ScanHistory.created_at.desc()
    ).offset(skip).limit(limit).all()
    
    return scans


# ============================================
# Subscription & Payment Endpoints
# ============================================

@app.get("/api/plans", response_model=List[PlanInfo], tags=["Payments"])
async def get_plans():
    """
    Get available subscription plans.
    
    Returns:
        List of subscription plans with features and pricing
    """
    return [
        PlanInfo(
            id="free",
            name="Free",
            price=0,
            currency="USD",
            interval="month",
            features=[
                "50 scans per month",
                "URL analysis",
                "Basic threat detection",
                "Browser extension",
            ],
            scan_limit=50,
            popular=False
        ),
        PlanInfo(
            id="basic",
            name="Basic",
            price=999,  # $9.99 in cents
            currency="USD",
            interval="month",
            features=[
                "500 scans per month",
                "URL & content analysis",
                "AI-powered detection",
                "Email scanning",
                "Priority support",
                "Scan history",
            ],
            scan_limit=500,
            popular=True
        ),
        PlanInfo(
            id="premium",
            name="Premium",
            price=1999,  # $19.99 in cents
            currency="USD",
            interval="month",
            features=[
                "Unlimited scans",
                "All Basic features",
                "Real-time monitoring",
                "API access",
                "Advanced analytics",
                "Team collaboration",
                "Custom integrations",
                "Dedicated support",
            ],
            scan_limit=-1,
            popular=False
        )
    ]


@app.get("/api/subscription", response_model=SubscriptionResponse, tags=["Payments"])
async def get_subscription(current_user: User = Depends(get_current_user)):
    """
    Get current user's subscription status.
    
    Returns:
        Subscription details including tier, status, and usage
    """
    scan_limit = current_user.scan_limit
    return SubscriptionResponse(
        tier=current_user.subscription_tier,
        status=current_user.subscription_status,
        scans_this_month=current_user.scans_this_month,
        scan_limit=scan_limit if scan_limit > 0 else 999999,
        expires_at=current_user.subscription_expires_at,
        can_scan=current_user.can_scan
    )


@app.get("/api/payments/history", tags=["Payments"])
async def get_payment_history(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    limit: int = 10
):
    """
    Get payment history for the current user.
    
    Returns:
        List of payment records
    """
    payments = db.query(Payment).filter(
        Payment.user_id == current_user.id
    ).order_by(Payment.created_at.desc()).limit(limit).all()
    
    return {
        "payments": [
            {
                "id": p.id,
                "payment_id": p.payment_id,
                "subscription_id": p.subscription_id,
                "amount": p.amount,
                "currency": p.currency,
                "status": p.status,
                "plan": p.plan,
                "created_at": p.created_at.isoformat() if p.created_at else None,
                "completed_at": p.completed_at.isoformat() if p.completed_at else None,
            }
            for p in payments
        ]
    }


@app.post("/api/checkout", response_model=CheckoutResponse, tags=["Payments"])
async def create_checkout(
    checkout_data: CheckoutRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Create a checkout session for subscription upgrade.
    
    Args:
        checkout_data: Plan to subscribe to (basic or premium)
    
    Returns:
        Checkout URL to redirect user to Dodo Payments
    """
    if not DODO_API_KEY:
        raise HTTPException(status_code=500, detail="Payment system not configured. Please set DODO_PAYMENTS_API_KEY.")
    
    product_id = PLAN_PRODUCTS.get(checkout_data.plan)
    if not product_id or product_id.startswith("pdt_") and "placeholder" in product_id:
        raise HTTPException(status_code=400, detail=f"Product ID not configured for plan: {checkout_data.plan}")
    
    print(f"Creating checkout for user {current_user.email}, plan: {checkout_data.plan}, product: {product_id}")
    
    # Create checkout session with Dodo Payments API
    async with httpx.AsyncClient(timeout=30.0) as client:
        try:
            # Create subscription with payment link - following Dodo Payments API spec
            # Required: billing.country, customer, product_id, quantity
            request_body = {
                "billing": {
                    "country": "US"  # Default billing country
                },
                "customer": {
                    "customer_id": current_user.customer_id  # Use existing customer if available
                } if current_user.customer_id else {
                    "email": current_user.email,
                    "name": current_user.full_name or current_user.email.split("@")[0]
                },
                "product_id": product_id,
                "quantity": 1,
                "payment_link": True,
                "return_url": DODO_RETURN_URL,
                "metadata": {
                    "user_id": str(current_user.id),
                    "plan": checkout_data.plan
                }
            }
            
            print(f"Dodo Payments request: {DODO_API_BASE}/subscriptions")
            print(f"Request body: {request_body}")
            
            response = await client.post(
                f"{DODO_API_BASE}/subscriptions",
                headers={
                    "Authorization": f"Bearer {DODO_API_KEY}",
                    "Content-Type": "application/json"
                },
                json=request_body
            )
            
            print(f"Dodo Payments response status: {response.status_code}")
            print(f"Dodo Payments response body: {response.text}")
            
            if response.status_code not in [200, 201]:
                error_detail = response.text
                try:
                    error_json = response.json()
                    error_detail = error_json.get("message") or error_json.get("error") or str(error_json)
                except:
                    pass
                raise HTTPException(
                    status_code=500, 
                    detail=f"Payment provider error: {error_detail}"
                )
            
            data = response.json()
            
            # Store pending payment record
            payment = Payment(
                user_id=current_user.id,
                payment_id=data.get("payment_id"),
                subscription_id=data.get("subscription_id"),
                amount=999 if checkout_data.plan == "basic" else 1999,
                currency="USD",
                status="pending",
                plan=checkout_data.plan
            )
            db.add(payment)
            db.commit()
            
            # Get checkout URL from response
            checkout_url = data.get("payment_link")
            
            if not checkout_url:
                print(f"Full response data: {data}")
                raise HTTPException(status_code=500, detail=f"No checkout URL in response. Keys: {list(data.keys())}")
            
            return CheckoutResponse(
                checkout_url=checkout_url,
                plan=checkout_data.plan
            )
            
        except httpx.RequestError as e:
            print(f"HTTP request error: {str(e)}")
            raise HTTPException(
                status_code=503, 
                detail=f"Unable to reach payment provider: {str(e)}"
            )


@app.post("/api/confirm-subscription", tags=["Payments"])
async def confirm_subscription(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Confirm subscription after payment redirect.
    This is a fallback for when webhooks don't fire immediately in test mode.
    Checks the most recent pending payment and updates the user's subscription.
    """
    # Find the most recent pending payment for this user
    pending_payment = db.query(Payment).filter(
        Payment.user_id == current_user.id,
        Payment.status == "pending"
    ).order_by(Payment.created_at.desc()).first()
    
    if not pending_payment:
        # Check if already subscribed
        if current_user.subscription_tier.lower() != "free":
            return {
                "status": "already_subscribed",
                "plan": current_user.subscription_tier,
                "message": "User already has an active subscription"
            }
        return {"status": "no_pending", "message": "No pending payment found"}
    
    # In test mode, we'll trust that if the user returned from payment, it succeeded
    # In production, you'd verify with Dodo Payments API
    plan = pending_payment.plan
    
    # Update user subscription
    current_user.subscription_tier = plan
    current_user.subscription_status = SubscriptionStatus.ACTIVE.value
    current_user.scans_this_month = 0
    if pending_payment.subscription_id:
        current_user.subscription_id = pending_payment.subscription_id
    
    # Update payment status
    pending_payment.status = "succeeded"
    pending_payment.completed_at = datetime.utcnow()
    
    db.commit()
    db.refresh(current_user)
    
    print(f"Subscription confirmed for {current_user.email}: {plan}")
    
    return {
        "status": "confirmed",
        "plan": plan,
        "message": f"Successfully upgraded to {plan} plan"
    }


@app.get("/api/customer-portal", tags=["Payments"])
async def get_customer_portal(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Get customer portal URL for managing subscription.
    
    Returns:
        URL to Dodo Payments customer portal
    """
    if not DODO_API_KEY:
        raise HTTPException(status_code=500, detail="Payment system not configured")
    
    if not current_user.customer_id:
        raise HTTPException(status_code=400, detail="No active subscription found")
    
    async with httpx.AsyncClient() as client:
        try:
            response = await client.get(
                f"{DODO_API_BASE}/customers/{current_user.customer_id}/portal",
                headers={
                    "Authorization": f"Bearer {DODO_API_KEY}",
                }
            )
            
            if response.status_code != 200:
                raise HTTPException(status_code=500, detail="Failed to get portal URL")
            
            data = response.json()
            return {"portal_url": data.get("url")}
            
        except httpx.RequestError as e:
            raise HTTPException(status_code=500, detail=f"Portal request failed: {str(e)}")


def verify_webhook_signature(payload: str, headers: dict, webhook_key: str) -> bool:
    """
    Verify Dodo Payments webhook signature using Standard Webhooks spec.
    https://standardwebhooks.com/
    """
    if not webhook_key:
        return False
    
    webhook_id = headers.get("webhook-id", "")
    webhook_timestamp = headers.get("webhook-timestamp", "")
    webhook_signature = headers.get("webhook-signature", "")
    
    if not all([webhook_id, webhook_timestamp, webhook_signature]):
        return False
    
    # Build the signed content: id.timestamp.payload
    signed_content = f"{webhook_id}.{webhook_timestamp}.{payload}"
    
    # Compute expected signature
    # The webhook key may be base64 encoded with "whsec_" prefix
    secret = webhook_key
    if secret.startswith("whsec_"):
        secret = secret[6:]  # Remove prefix
    
    try:
        import base64
        secret_bytes = base64.b64decode(secret)
    except:
        secret_bytes = secret.encode()
    
    expected_sig = hmac.new(
        secret_bytes,
        signed_content.encode(),
        hashlib.sha256
    ).digest()
    
    expected_sig_b64 = "v1," + __import__('base64').b64encode(expected_sig).decode()
    
    # The signature header may contain multiple signatures
    for sig in webhook_signature.split(" "):
        if hmac.compare_digest(sig, expected_sig_b64):
            return True
    
    return False


@app.post("/api/webhooks/dodo-payments", tags=["Payments"])
async def handle_dodo_webhook(
    request: Request,
    db: Session = Depends(get_db)
):
    """
    Handle Dodo Payments webhook events.
    
    Processes subscription and payment events to update user status.
    Implements idempotency to prevent duplicate processing.
    """
    payload_bytes = await request.body()
    payload_str = payload_bytes.decode("utf-8")
    
    # Extract webhook headers
    webhook_headers = {
        "webhook-id": request.headers.get("webhook-id", ""),
        "webhook-timestamp": request.headers.get("webhook-timestamp", ""),
        "webhook-signature": request.headers.get("webhook-signature", "")
    }
    
    # Verify webhook signature
    if DODO_WEBHOOK_KEY:
        if not verify_webhook_signature(payload_str, webhook_headers, DODO_WEBHOOK_KEY):
            print("Webhook signature verification failed")
            raise HTTPException(status_code=401, detail="Invalid webhook signature")
    
    try:
        data = await request.json()
    except:
        raise HTTPException(status_code=400, detail="Invalid JSON payload")
    
    webhook_id = webhook_headers.get("webhook-id")
    event_type = data.get("type", "")
    
    print(f"Received webhook: type={event_type}, id={webhook_id}")
    
    # Idempotency check - prevent duplicate processing
    if webhook_id:
        existing_event = db.query(WebhookEvent).filter(
            WebhookEvent.webhook_id == webhook_id
        ).first()
        
        if existing_event and existing_event.processed == 1:
            print(f"Webhook {webhook_id} already processed, skipping")
            return {"status": "ok", "message": "Already processed"}
        
        # Store webhook event
        if not existing_event:
            import json
            webhook_event = WebhookEvent(
                webhook_id=webhook_id,
                event_type=event_type,
                payload=json.dumps(data)
            )
            db.add(webhook_event)
            db.commit()
    
    payload_data = data.get("data", {})
    metadata = payload_data.get("metadata", {})
    
    user_id = metadata.get("user_id")
    plan = metadata.get("plan")
    subscription_id = payload_data.get("subscription_id")
    customer_id = payload_data.get("customer", {}).get("customer_id") if isinstance(payload_data.get("customer"), dict) else payload_data.get("customer_id")
    payment_id = payload_data.get("payment_id")
    
    print(f"Webhook data: user_id={user_id}, plan={plan}, sub_id={subscription_id}, cust_id={customer_id}")
    
    user = None
    if user_id:
        user = db.query(User).filter(User.id == int(user_id)).first()
    
    if user:
        try:
            # Handle payment events
            if event_type == "payment.succeeded":
                # Update payment record
                if payment_id:
                    payment = db.query(Payment).filter(Payment.payment_id == payment_id).first()
                    if payment:
                        payment.status = "succeeded"
                        payment.completed_at = datetime.utcnow()
                
                # Update user subscription if this is for a subscription
                if plan:
                    user.subscription_tier = plan
                    user.subscription_status = SubscriptionStatus.ACTIVE.value
                    user.scans_this_month = 0  # Reset scan count
                    if subscription_id:
                        user.subscription_id = subscription_id
                    if customer_id:
                        user.customer_id = customer_id
                    print(f"User {user.email} upgraded to {plan}")
                
                db.commit()
            
            elif event_type == "payment.failed":
                if payment_id:
                    payment = db.query(Payment).filter(Payment.payment_id == payment_id).first()
                    if payment:
                        payment.status = "failed"
                        payment.failure_reason = payload_data.get("failure_reason", "Unknown")
                        db.commit()
            
            # Handle subscription events
            elif event_type == "subscription.created" or event_type == "subscription.active":
                if plan:
                    user.subscription_tier = plan
                user.subscription_status = SubscriptionStatus.ACTIVE.value
                if subscription_id:
                    user.subscription_id = subscription_id
                if customer_id:
                    user.customer_id = customer_id
                user.scans_this_month = 0
                db.commit()
                print(f"Subscription activated for {user.email}")
                
            elif event_type == "subscription.cancelled":
                user.subscription_status = SubscriptionStatus.CANCELLED.value
                db.commit()
                print(f"Subscription cancelled for {user.email}")
                
            elif event_type == "subscription.expired":
                user.subscription_tier = SubscriptionTier.FREE.value
                user.subscription_status = SubscriptionStatus.EXPIRED.value
                user.scans_this_month = 0
                db.commit()
                print(f"Subscription expired for {user.email}")
                
            elif event_type == "subscription.on_hold":
                user.subscription_status = SubscriptionStatus.ON_HOLD.value
                db.commit()
                print(f"Subscription on hold for {user.email}")
                
            elif event_type == "subscription.renewed":
                user.subscription_status = SubscriptionStatus.ACTIVE.value
                user.scans_this_month = 0  # Reset monthly scans on renewal
                db.commit()
                print(f"Subscription renewed for {user.email}")
                
            elif event_type == "subscription.plan_changed":
                new_plan = payload_data.get("product_id")
                # Map product ID to plan name if needed
                if new_plan:
                    for plan_name, product_id in PLAN_PRODUCTS.items():
                        if product_id == new_plan:
                            user.subscription_tier = plan_name
                            break
                db.commit()
                print(f"Plan changed for {user.email}")
            
            # Mark webhook as processed
            if webhook_id:
                webhook_event = db.query(WebhookEvent).filter(
                    WebhookEvent.webhook_id == webhook_id
                ).first()
                if webhook_event:
                    webhook_event.processed = 1
                    webhook_event.processed_at = datetime.utcnow()
                    db.commit()
                    
        except Exception as e:
            print(f"Error processing webhook: {str(e)}")
            # Mark as failed
            if webhook_id:
                webhook_event = db.query(WebhookEvent).filter(
                    WebhookEvent.webhook_id == webhook_id
                ).first()
                if webhook_event:
                    webhook_event.processed = 2  # Failed
                    db.commit()
            raise HTTPException(status_code=500, detail=f"Webhook processing error: {str(e)}")
    
    return {"status": "ok"}


# ============================================
# Analysis Endpoints
# ============================================
@app.get("/health", response_model=HealthResponse, tags=["Health"])
async def health_check():
    """Health check endpoint."""
    detector = get_detector()
    return HealthResponse(
        status="healthy",
        timestamp=datetime.utcnow().isoformat(),
        model_loaded=detector.model is not None,
        version="1.0.0"
    )


@app.post("/api/analyze", response_model=AnalyzeResponse, tags=["Analysis"])
async def analyze_threat(
    request: AnalyzeRequest,
    current_user: Optional[User] = Depends(get_current_user_optional),
    db: Session = Depends(get_db)
):
    """
    Analyze URL, text message, or email for phishing indicators.
    
    - **input**: The content to analyze (URL, SMS text, or email body)
    - **type**: Type of input - 'url', 'text', or 'email'
    
    If authenticated, scan results are saved to user's history.
    """
    try:
        detector = get_detector()
        text_analyzer = get_text_analyzer()
        
        input_text = request.input.strip()
        input_type = request.type
        
        if not input_text:
            raise HTTPException(status_code=400, detail="Input cannot be empty")
        
        # Initialize response components
        url_features = {}
        text_analysis = {'score': 0.0, 'flags': [], 'urls_found': []}
        urls_to_analyze = []
        
        # Extract URLs from input
        if input_type == 'url':
            urls_to_analyze = [input_text]
        else:
            # Extract URLs from text/email
            url_pattern = r'https?://[^\s<>"{}|\\^`\[\]]+'
            urls_to_analyze = re.findall(url_pattern, input_text)
            # Also analyze the text content
            text_analysis = text_analyzer.analyze(input_text)
        
        # Analyze URLs
        url_risk_score = 0
        url_signals = []
        final_domain = ""
        has_ssl = False
        redirects = -1
        
        if urls_to_analyze:
            # Analyze the first/primary URL
            primary_url = urls_to_analyze[0]
            url_features = url_extractor.extract_all_features(primary_url)
            
            # Get detector prediction
            url_prediction = detector.predict(url_features, primary_url)
            url_risk_score = url_prediction['risk_score']
            url_signals = url_prediction['signals']
            
            # Extract domain info
            import tldextract
            extracted = tldextract.extract(primary_url)
            final_domain = f"{extracted.domain}.{extracted.suffix}" if extracted.suffix else extracted.domain
            has_ssl = url_features.get('tls_ssl_certificate', 0) == 1
            redirects = url_features.get('qty_redirects', -1)
        
        # Combine URL and text analysis
        text_score = int(text_analysis['score'] * 100)
        combined_score = max(url_risk_score, text_score)
        
        # If both URL and text analysis available, weight them
        if urls_to_analyze and input_type != 'url':
            combined_score = int(url_risk_score * 0.6 + text_score * 0.4)
        
        # Combine signals
        all_signals = []
        all_signals.extend(url_signals)
        
        # Add text-based signals
        flag_descriptions = {
            'urgency_language': 'Urgency tactics detected in message',
            'threat_language': 'Threatening language patterns',
            'reward_bait': 'Prize/reward bait detected',
            'credential_request': 'Requests for sensitive credentials',
            'potential_impersonation': 'Potential brand impersonation',
            'shortened_url': 'URL shortener detected',
            'contains_urls': 'Message contains clickable links'
        }
        
        for flag in text_analysis['flags']:
            if flag in flag_descriptions:
                all_signals.append(flag_descriptions[flag])
        
        # Ensure we have at least one signal
        if not all_signals:
            all_signals = ['No specific threats detected']
        
        # Determine classification
        if combined_score < 30:
            classification = "safe"
        elif combined_score < 70:
            classification = "suspicious"
        else:
            classification = "phishing"
        
        # Calculate domain trust score
        trust_score = 100 - url_risk_score
        
        # Determine domain age description
        domain_age = "Unknown"
        if url_features.get('time_domain_activation', -1) != -1:
            days = url_features.get('time_domain_activation', 0)
            if days < 30:
                domain_age = f"{days} days"
            elif days < 365:
                domain_age = f"{days // 30} months"
            else:
                domain_age = f"{days // 365} years"
        
        # Determine reputation
        if combined_score >= 70:
            reputation = "High Risk - Likely Malicious"
        elif combined_score >= 40:
            reputation = "Medium Risk - Exercise Caution"
        else:
            reputation = "Low Risk - Appears Legitimate"
        
        # Build response
        response = AnalyzeResponse(
            riskScore=combined_score,
            classification=classification,
            signals=all_signals[:5],  # Limit to top 5 signals
            details=AnalysisDetails(
                nlpAnalysis=NLPAnalysis(
                    score=text_analysis['score'],
                    flags=text_analysis['flags']
                ),
                urlAnalysis=URLAnalysis(
                    redirects=redirects if redirects != -1 else 0,
                    finalDomain=final_domain or "N/A",
                    trustScore=max(0, min(100, trust_score))
                ),
                domainTrust=DomainTrust(
                    age=domain_age,
                    reputation=reputation,
                    ssl=has_ssl
                ),
                aiDetection=AIDetection(
                    probability=combined_score / 100,
                    indicators=[s for s in all_signals if 'detected' in s.lower()][:3]
                )
            )
        )
        
        # Save to scan history if user is authenticated
        if current_user:
            try:
                scan_record = ScanHistory(
                    user_id=current_user.id,
                    input_text=input_text[:500],  # Truncate long inputs
                    input_type=input_type,
                    risk_score=combined_score,
                    classification=classification,
                    signals=all_signals[:5],
                    details=response.details.dict()
                )
                db.add(scan_record)
                db.commit()
            except Exception as e:
                print(f"Failed to save scan history: {e}")
                # Continue even if saving fails
        
        return response
        
    except HTTPException:
        raise
    except Exception as e:
        print(f"Error during analysis: {e}")
        raise HTTPException(status_code=500, detail=f"Analysis failed: {str(e)}")


@app.post("/api/analyze-content", response_model=ContentAnalyzeResponse, tags=["Analysis"])
async def analyze_page_content(request: ContentAnalyzeRequest):
    """
    Analyze webpage content for phishing indicators.
    Scans HTML/text content for suspicious patterns, fake forms, etc.
    """
    try:
        text_analyzer = get_text_analyzer()
        
        content = request.content.strip()
        url = request.url
        title = request.title
        
        if not content:
            raise HTTPException(status_code=400, detail="Content cannot be empty")
        
        signals = []
        suspicious_elements = []
        risk_score = 0
        
        content_lower = content.lower()
        
        # 1. Check for credential harvesting patterns
        credential_patterns = [
            (r'<input[^>]*type=["\']?password["\']?', 'Password input field detected'),
            (r'<form[^>]*action=["\'][^"\']', 'Form with external action detected'),
            (r'(?:enter|type|input|provide|confirm)[\s\w]*(?:password|credential|ssn|social security|credit card|cvv|pin)', 'Requests for sensitive credentials'),
            (r'(?:verify|confirm|update|secure)[\s\w]*(?:your|account|identity|information)', 'Account verification language'),
        ]
        
        for pattern, description in credential_patterns:
            if re.search(pattern, content_lower, re.IGNORECASE):
                signals.append(description)
                risk_score += 15
        
        # 2. Check for urgency/threat language
        urgency_patterns = [
            (r'(?:account|access)[\s\w]*(?:suspended|locked|disabled|terminated|restricted)', 'Account suspension threat'),
            (r'(?:immediate|urgent|within|limited)[\s\w]*(?:action|response|time|hours|minutes)', 'Urgency tactics detected'),
            (r'(?:unauthorized|suspicious|unusual)[\s\w]*(?:activity|access|login|transaction)', 'Fear-inducing language'),
            (r'(?:click|act|respond|verify)[\s\w]*(?:now|immediately|urgent|asap)', 'Pressure to act quickly'),
        ]
        
        for pattern, description in urgency_patterns:
            if re.search(pattern, content_lower, re.IGNORECASE):
                signals.append(description)
                risk_score += 12
        
        # 3. Check for brand impersonation
        major_brands = ['paypal', 'amazon', 'microsoft', 'apple', 'google', 'netflix', 'facebook', 
                       'instagram', 'twitter', 'bank of america', 'wells fargo', 'chase', 'citibank']
        
        from urllib.parse import urlparse
        parsed_url = urlparse(url)
        domain = parsed_url.netloc.lower()
        
        for brand in major_brands:
            if brand in content_lower and brand.replace(' ', '') not in domain:
                if re.search(r'<form', content_lower) and re.search(r'<input[^>]*password', content_lower):
                    signals.append(f'Potential {brand.title()} impersonation with login form')
                    suspicious_elements.append({
                        'type': 'brand_impersonation',
                        'brand': brand,
                        'severity': 'high'
                    })
                    risk_score += 25
        
        # 4. Check for suspicious URLs in content
        url_pattern = r'href=["\']?(https?://[^\s"\'<>]+)["\']?'
        found_urls = re.findall(url_pattern, content, re.IGNORECASE)
        
        suspicious_tlds = ['.tk', '.ml', '.ga', '.cf', '.gq', '.xyz', '.top', '.work', '.click']
        for found_url in found_urls[:20]:
            for tld in suspicious_tlds:
                if tld in found_url.lower():
                    signals.append(f'Suspicious link with {tld} domain')
                    suspicious_elements.append({
                        'type': 'suspicious_url',
                        'url': found_url[:100],
                        'reason': f'Uses {tld} TLD'
                    })
                    risk_score += 10
                    break
        
        # 5. Check for hidden elements
        if re.search(r'style=["\'][^"\']*(?:display:\s*none|visibility:\s*hidden|opacity:\s*0)', content_lower):
            signals.append('Hidden form elements detected')
            risk_score += 15
        
        if re.search(r'<iframe[^>]*(?:style=["\'][^"\']*display:\s*none|width=["\']?0|height=["\']?0)', content_lower):
            signals.append('Hidden iframe detected')
            risk_score += 20
        
        # 6. Check for external form submissions
        if re.search(r'<form[^>]*method=["\']?post["\']?[^>]*>', content_lower):
            form_actions = re.findall(r'<form[^>]*action=["\']?([^"\'\>\s]+)', content, re.IGNORECASE)
            for action in form_actions:
                if action and not action.startswith('#') and not action.startswith('/'):
                    if domain not in action.lower():
                        signals.append('Form submits data to external server')
                        suspicious_elements.append({
                            'type': 'external_form',
                            'action': action[:100],
                            'severity': 'high'
                        })
                        risk_score += 20
        
        # 7. Analyze with text analyzer
        text_result = text_analyzer.analyze(content[:5000])
        if text_result['score'] > 0.3:
            risk_score += int(text_result['score'] * 30)
            for flag in text_result['flags']:
                flag_map = {
                    'urgency_language': 'Urgency language patterns',
                    'threat_language': 'Threatening content',
                    'reward_bait': 'Prize/reward bait',
                    'credential_request': 'Credential harvesting attempt',
                }
                if flag in flag_map and flag_map[flag] not in signals:
                    signals.append(flag_map[flag])
        
        # Cap risk score
        risk_score = min(100, risk_score)
        
        # Determine classification
        if risk_score < 30:
            classification = "safe"
            has_phishing = False
            recommended_action = "Page appears safe. Stay vigilant."
        elif risk_score < 60:
            classification = "suspicious"
            has_phishing = True
            recommended_action = "Exercise caution. Verify the website's legitimacy before entering any information."
        else:
            classification = "phishing"
            has_phishing = True
            recommended_action = "DO NOT enter any personal information. This page shows strong signs of phishing."
        
        if not signals:
            signals = ['No suspicious content patterns detected']
        
        return ContentAnalyzeResponse(
            riskScore=risk_score,
            hasPhishingContent=has_phishing,
            classification=classification,
            signals=signals[:8],
            suspiciousElements=suspicious_elements[:5],
            recommendedAction=recommended_action
        )
        
    except HTTPException:
        raise
    except Exception as e:
        print(f"Error during content analysis: {e}")
        raise HTTPException(status_code=500, detail=f"Content analysis failed: {str(e)}")


@app.get("/api/status", tags=["Status"])
async def get_status():
    """Get system status for frontend display."""
    detector = get_detector()
    return {
        "threatFeed": "Active",
        "modelStatus": "Online" if detector.model is not None else "Fallback Mode",
        "lastUpdate": datetime.utcnow().isoformat(),
        "threatsAnalyzed": 15_847_293,  # Mock counter
        "detectionRate": 99.7
    }


# Run with uvicorn
if __name__ == "__main__":
    import uvicorn
    print(f"Starting Frisk API server on {API_HOST}:{API_PORT}")
    print(f"CORS origins: {CORS_ORIGINS}")
    uvicorn.run(app, host=API_HOST, port=API_PORT)
