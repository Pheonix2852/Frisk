# Design Document: Frisk Phishing Detection System

## Overview

Frisk is a full-stack phishing detection system with three main components:

1. **Backend API** (FastAPI): Handles URL/content analysis, user authentication, subscription management, and payment processing
2. **Frontend Dashboard** (React): Web interface for URL scanning, account management, and subscription upgrades
3. **Browser Extension** (JavaScript): Real-time URL scanning directly in the browser

The system uses a hybrid detection approach combining rule-based heuristics with optional fine-tuned ML models (DistilBERT with LoRA). Detection is performed on URLs by extracting 111 features and classifying them as safe, suspicious, or phishing.

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        Frontend Layer                            │
├─────────────────────────────────────────────────────────────────┤
│  React Dashboard (frisk/)  │  Browser Extension (extension/)    │
│  - URL Scanner             │  - Content Script                  │
│  - Auth Pages              │  - Popup UI                        │
│  - Pricing/Plans           │  - Background Worker               │
│  - Account Management      │  - Real-time Scanning              │
└─────────────────────────────────────────────────────────────────┘
                              ↓ HTTP/REST
┌─────────────────────────────────────────────────────────────────┐
│                      Backend API Layer                           │
├─────────────────────────────────────────────────────────────────┤
│  FastAPI Server (backend/main.py)                               │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │ Authentication & Authorization                           │  │
│  │ - JWT token generation/validation                        │  │
│  │ - User registration/login                                │  │
│  │ - Protected endpoint middleware                          │  │
│  └──────────────────────────────────────────────────────────┘  │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │ Analysis Endpoints                                       │  │
│  │ - POST /api/analyze (URL/text/email)                     │  │
│  │ - POST /api/analyze-content (page content)               │  │
│  │ - GET /api/auth/history (scan history)                   │  │
│  └──────────────────────────────────────────────────────────┘  │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │ Subscription & Payment                                   │  │
│  │ - GET /api/plans                                         │  │
│  │ - GET /api/subscription                                  │  │
│  │ - POST /api/checkout                                     │  │
│  │ - POST /api/webhooks/dodo-payments                       │  │
│  └──────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│                    Detection Engine Layer                        │
├─────────────────────────────────────────────────────────────────┤
│  URLFeatureExtractor (backend/features/url_extractor.py)        │
│  - Extracts 111 features from URLs                              │
│  - Character counts, domain properties, network info            │
│                              ↓                                   │
│  PhishingDetector (backend/models/detector.py)                  │
│  - Rule-based detection (heuristics)                            │
│  - ML model detection (DistilBERT + LoRA)                       │
│  - Hybrid scoring and classification                            │
│                              ↓                                   │
│  TextAnalyzer (backend/models/detector.py)                      │
│  - Email/SMS content analysis                                   │
│  - Pattern matching for urgency, threats, rewards               │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│                      Data Layer                                  │
├─────────────────────────────────────────────────────────────────┤
│  SQLite Database (backend/frisk.db)                             │
│  - Users (email, password, subscription)                        │
│  - ScanHistory (input, type, risk_score, classification)        │
│  - Payments (payment_id, status, plan)                          │
│  - WebhookEvents (webhook_id, event_type, payload)              │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│                   External Services                              │
├─────────────────────────────────────────────────────────────────┤
│  Dodo Payments API - Payment processing and subscriptions       │
│  DNS Resolver - Domain validation and MX/NS record lookup       │
│  SSL/TLS - Certificate validation                               │
└─────────────────────────────────────────────────────────────────┘
```

## Components and Interfaces

### 1. URL Feature Extractor

**Purpose**: Extract 111 features from URLs for analysis

**Key Methods**:
- `extract_all_features(url: str) -> Dict[str, Any]`: Extract all 111 features
- `_extract_char_counts(text: str, suffix: str) -> Dict[str, int]`: Count special characters
- `_extract_network_features(domain: str, url: str) -> Dict[str, Any]`: Get DNS/SSL info

**Features Extracted**:
- Character counts (dots, hyphens, underscores, slashes, etc.) at URL, domain, directory, file, and parameter levels
- Domain properties (length, vowel count, IP detection)
- Network properties (nameservers, MX records, SSL certificate, URL shortener detection)
- URL structure (length, parameter count, email presence)

### 2. Phishing Detector

**Purpose**: Classify URLs as safe, suspicious, or phishing

**Key Methods**:
- `predict(features: Dict, text_input: str) -> Dict`: Main prediction method
- `_model_predict(features: Dict, text_input: str) -> Dict`: ML model-based prediction
- `_fallback_predict(features: Dict, url: str) -> Dict`: Rule-based fallback
- `_rule_based_detection(features: Dict, url: str) -> Tuple[float, list]`: Rule-based scoring

**Detection Logic**:
1. Extract features from URL
2. Apply rule-based heuristics (brand impersonation, suspicious TLDs, patterns)
3. If ML model available, get model prediction
4. Combine scores intelligently:
   - Clean domain + no signals → reduce false positives
   - Clean domain + signals → weighted average
   - Suspicious domain + signals → trust higher score
5. Return risk score (0-100), classification, and signals

**Rule-Based Signals**:
- Brand impersonation (PayPal, Amazon, etc. in non-official domains)
- Suspicious TLDs (.xyz, .tk, .ml, .ga, .cf, .gq, .pw, .cc, .top, .work, .click, .loan, .win, .racing, .download)
- Phishing patterns (verify-, secure-, login-, account-, update-, confirm-)
- IP address as domain
- Missing SSL certificate
- @ symbol in URL
- URL shorteners (bit.ly, tinyurl, t.co, goo.gl, etc.)
- Excessive special characters or hyphens
- Very long URLs (>100 chars)

### 3. Text Analyzer

**Purpose**: Analyze email and text content for phishing indicators

**Key Methods**:
- `analyze(text: str) -> Dict[str, Any]`: Analyze text content

**Detection Patterns**:
- Urgency patterns: urgent, immediate, act now, limited time, expire, suspend, verify
- Threat patterns: account suspend/block/lock, security alert/warning, unauthorized access
- Reward patterns: congratulations, winner, won, prize, lottery, free, gift
- Credential requests: enter password, verify account, click link, log in
- URL extraction and analysis
- Brand impersonation detection

### 4. Authentication Module

**Purpose**: Handle user authentication and authorization

**Key Functions**:
- `verify_password(password: str, hashed: str) -> bool`: Verify password against hash
- `get_password_hash(password: str) -> str`: Hash password using bcrypt
- `create_access_token(data: dict) -> str`: Create JWT access token (1 hour expiry)
- `create_refresh_token(data: dict) -> str`: Create JWT refresh token (7 days expiry)
- `get_current_user(token: str) -> User`: Validate token and return user

**Security**:
- Passwords hashed with bcrypt
- JWT tokens with expiration
- Protected endpoints require valid token
- CORS configured for authorized origins

### 5. Payment Processing Module

**Purpose**: Handle subscription checkout and webhook processing

**Key Functions**:
- `create_checkout(plan: str, user: User) -> CheckoutResponse`: Create Dodo Payments checkout
- `handle_dodo_webhook(request: Request) -> dict`: Process payment webhooks
- `verify_webhook_signature(payload: str, headers: dict, key: str) -> bool`: Verify webhook authenticity

**Webhook Events Handled**:
- `payment.succeeded`: Update payment status and activate subscription
- `payment.failed`: Store failure reason
- `subscription.created`: Activate subscription
- `subscription.active`: Confirm subscription active
- `subscription.cancelled`: Mark subscription cancelled
- `subscription.expired`: Downgrade to free tier
- `subscription.on_hold`: Mark subscription on hold

**Idempotency**: Webhook events stored with ID to prevent duplicate processing

### 6. Database Models

**User Model**:
```python
- id: int (primary key)
- email: str (unique)
- hashed_password: str
- full_name: str (optional)
- is_active: bool
- created_at: datetime
- subscription_tier: str (free, basic, premium)
- subscription_status: str (active, cancelled, expired, on_hold)
- subscription_id: str (Dodo subscription ID)
- customer_id: str (Dodo customer ID)
- scans_this_month: int
- subscription_expires_at: datetime (optional)
```

**ScanHistory Model**:
```python
- id: int (primary key)
- user_id: int (foreign key)
- input_text: str
- input_type: str (url, text, email, content)
- risk_score: int (0-100)
- classification: str (safe, suspicious, phishing)
- signals: List[str] (JSON)
- created_at: datetime
```

**Payment Model**:
```python
- id: int (primary key)
- user_id: int (foreign key)
- payment_id: str (Dodo payment ID)
- subscription_id: str (Dodo subscription ID)
- amount: int (in cents)
- currency: str
- status: str (pending, succeeded, failed)
- plan: str (basic, premium)
- failure_reason: str (optional)
- created_at: datetime
- completed_at: datetime (optional)
```

**WebhookEvent Model**:
```python
- id: int (primary key)
- webhook_id: str (unique)
- event_type: str
- payload: str (JSON)
- processed: bool
- created_at: datetime
```

## Data Models

### Analysis Request/Response

**AnalyzeRequest**:
```python
{
  "input": "https://paypal-secure-login.xyz/verify",
  "type": "url"  # url, text, email, content
}
```

**AnalyzeResponse**:
```python
{
  "riskScore": 85,
  "classification": "phishing",
  "signals": [
    "Suspicious brand impersonation: 'paypal' in non-official domain",
    "Suspicious TLD: .xyz",
    "Suspicious URL pattern: 'verify-'"
  ],
  "details": {
    "nlpAnalysis": {
      "score": 0.82,
      "flags": ["phishing_pattern"]
    },
    "urlAnalysis": {
      "redirects": -1,
      "finalDomain": "paypal-secure-login.xyz",
      "trustScore": 15
    },
    "domainTrust": {
      "age": "Unknown",
      "reputation": "Unknown",
      "ssl": false
    },
    "aiDetection": {
      "probability": 0.85,
      "indicators": ["brand_impersonation", "suspicious_tld"]
    }
  }
}
```

### Subscription Models

**PlanInfo**:
```python
{
  "id": "basic",
  "name": "Basic",
  "price": 999,  # cents
  "currency": "USD",
  "interval": "month",
  "features": ["500 scans/month", "URL & content analysis", ...],
  "scan_limit": 500,
  "popular": true
}
```

**SubscriptionResponse**:
```python
{
  "tier": "basic",
  "status": "active",
  "scans_this_month": 245,
  "scan_limit": 500,
  "expires_at": "2025-01-28T00:00:00",
  "can_scan": true
}
```

## Correctness Properties

A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.

### Property 1: URL Feature Extraction Completeness

**For any** valid URL, extracting features and then checking the feature dictionary should contain all 111 expected feature keys with numeric or boolean values.

**Validates: Requirements 1.1**

### Property 2: Risk Score Bounds

**For any** URL analysis result, the risk_score field should be an integer between 0 and 100 inclusive.

**Validates: Requirements 1.3**

### Property 3: Classification Consistency

**For any** URL analysis result, the classification should be one of: "safe", "suspicious", or "phishing", and should be consistent with the risk_score (safe: 0-29, suspicious: 30-69, phishing: 70-100).

**Validates: Requirements 1.5, 1.6, 1.7**

### Property 4: Clean Domain Safety

**For any** URL with a clean domain structure (trusted TLD, no suspicious patterns, no signals), the risk_score should be below 30 and classification should be "safe".

**Validates: Requirements 1.5, 7.10**

### Property 5: Suspicious Signal Detection

**For any** URL containing multiple suspicious indicators (brand impersonation, suspicious TLD, phishing patterns), the system should detect at least one signal and risk_score should be above 30.

**Validates: Requirements 1.4, 7.1-7.9**

### Property 6: Text Analysis Pattern Matching

**For any** text content containing urgency patterns (urgent, immediate, expire), the TextAnalyzer should identify at least one flag and return a non-zero score.

**Validates: Requirements 2.1, 2.2, 2.3, 2.4**

### Property 7: Authentication Token Validity

**For any** user that successfully logs in, the returned access_token should be a valid JWT that can be decoded and contains the user's email in the "sub" claim.

**Validates: Requirements 3.3**

### Property 8: Password Hashing Irreversibility

**For any** password, the hashed password should be different from the original password, and verifying the original password against the hash should return true, but verifying a different password should return false.

**Validates: Requirements 3.1**

### Property 9: Scan History Persistence

**For any** scan performed by a user, querying the scan history should return that scan record with the same input, type, risk_score, and classification.

**Validates: Requirements 5.1, 5.2**

### Property 10: Subscription Tier Enforcement

**For any** user with a free tier subscription, attempting to perform more than 50 scans in a month should fail or be rejected after the 50th scan.

**Validates: Requirements 5.6, 4.8**

### Property 11: Webhook Idempotency

**For any** webhook event with the same webhook_id received twice, processing it twice should result in the same final state as processing it once (no duplicate updates).

**Validates: Requirements 6.9**

### Property 12: Webhook Signature Verification

**For any** webhook with an invalid signature, the system should reject it with a 401 error and not process the event.

**Validates: Requirements 6.3, 6.4**

### Property 13: Payment Status Transition

**For any** payment that transitions from "pending" to "succeeded", the associated user's subscription_tier should be updated to the plan specified in the payment record.

**Validates: Requirements 6.5, 4.5**

### Property 14: Subscription Expiration Downgrade

**For any** user with an expired subscription, their subscription_tier should be downgraded to "free" and scans_this_month should be reset to 0.

**Validates: Requirements 4.9**

### Property 15: API Input Validation

**For any** request to /api/analyze with invalid input (missing required fields, invalid type), the system should return a 400 error with validation details.

**Validates: Requirements 9.8**

### Property 16: Protected Endpoint Authentication

**For any** request to a protected endpoint without a valid access token, the system should return a 401 error.

**Validates: Requirements 9.7**

### Property 17: Scan Limit Enforcement

**For any** user at their monthly scan limit, attempting another scan should fail with an appropriate error message.

**Validates: Requirements 5.6, 4.8**

### Property 18: Feature Extraction Determinism

**For any** URL, extracting features multiple times should produce identical feature dictionaries (same keys and values).

**Validates: Requirements 1.1**

### Property 19: Rule-Based Detection Consistency

**For any** URL with the same features, rule-based detection should produce the same risk_score and signals across multiple invocations.

**Validates: Requirements 7.1-7.10**

### Property 20: ML Model Fallback

**For any** system where the ML model fails to load, the system should fall back to rule-based detection without errors and continue functioning.

**Validates: Requirements 8.2, 8.3**

## Error Handling

### Authentication Errors
- **401 Unauthorized**: Invalid or expired token
- **403 Forbidden**: User account inactive
- **400 Bad Request**: Invalid email format or password too short

### Payment Errors
- **400 Bad Request**: Invalid plan selection or missing required fields
- **500 Internal Server Error**: Payment provider API error
- **503 Service Unavailable**: Payment provider unreachable

### Analysis Errors
- **400 Bad Request**: Invalid input format or missing required fields
- **429 Too Many Requests**: Rate limiting (future enhancement)
- **500 Internal Server Error**: Feature extraction or model inference failure

### Database Errors
- **500 Internal Server Error**: Database connection failure or query error
- Automatic retry with exponential backoff for transient errors

### Webhook Errors
- **401 Unauthorized**: Invalid webhook signature
- **400 Bad Request**: Invalid JSON payload
- **500 Internal Server Error**: Database error during processing
- Webhook events stored for manual retry if needed

## Testing Strategy

### Unit Tests

**Feature Extraction Tests**:
- Test extraction of known URLs with expected feature values
- Test edge cases: empty URL, very long URL, special characters
- Test network feature extraction with mocked DNS/SSL calls
- Test default feature values when extraction fails

**Detection Tests**:
- Test rule-based detection with known phishing URLs
- Test rule-based detection with known legitimate URLs
- Test ML model loading and inference
- Test fallback to rule-based when model unavailable
- Test score combination logic for clean vs suspicious domains

**Authentication Tests**:
- Test password hashing and verification
- Test JWT token generation and validation
- Test token expiration
- Test protected endpoint access with/without token

**Payment Tests**:
- Test checkout session creation with mocked Dodo API
- Test webhook signature verification
- Test webhook event processing and idempotency
- Test subscription status updates

**Database Tests**:
- Test user creation and retrieval
- Test scan history storage and retrieval
- Test payment record storage
- Test webhook event storage

### Property-Based Tests

**Feature Extraction Properties**:
- Property 1: All 111 features present in output
- Property 18: Deterministic feature extraction

**Classification Properties**:
- Property 2: Risk score always 0-100
- Property 3: Classification matches risk score ranges
- Property 4: Clean domains classified as safe
- Property 5: Suspicious URLs detected

**Authentication Properties**:
- Property 7: Valid tokens decode correctly
- Property 8: Password hashing irreversible

**Data Persistence Properties**:
- Property 9: Scan history persists correctly
- Property 10: Scan limits enforced

**Payment Properties**:
- Property 11: Webhook idempotency
- Property 12: Invalid signatures rejected
- Property 13: Payment status updates subscription
- Property 14: Expired subscriptions downgraded

**API Properties**:
- Property 15: Invalid input rejected
- Property 16: Unauthenticated requests rejected
- Property 17: Scan limits enforced

**Consistency Properties**:
- Property 19: Rule-based detection consistent
- Property 20: ML model fallback works

### Test Configuration

- Minimum 100 iterations per property test
- Use hypothesis library for Python property tests
- Use fast-check for JavaScript property tests
- Mock external services (Dodo Payments, DNS, SSL)
- Use in-memory SQLite for test database
- Tag each test with feature name and property number

## Implementation Notes

### Technology Stack

**Backend**:
- FastAPI: Web framework
- SQLAlchemy: ORM
- Pydantic: Data validation
- PyTorch: ML framework (optional)
- Transformers: Pre-trained models
- PEFT: LoRA fine-tuning
- httpx: Async HTTP client
- python-jose: JWT handling
- passlib: Password hashing
- tldextract: Domain parsing
- dnspython: DNS queries

**Frontend**:
- React 19: UI framework
- TypeScript: Type safety
- Tailwind CSS: Styling
- GSAP: Animations
- React Router: Navigation
- Vite: Build tool

**Browser Extension**:
- Manifest V3: Extension API
- Content scripts: Page interaction
- Background worker: API calls
- Popup UI: User interface

**Database**:
- SQLite: Development/small deployments
- PostgreSQL: Production (recommended)

### Deployment Considerations

- Backend: Docker container, environment variables for secrets
- Frontend: Static hosting (Vercel, Netlify, S3)
- Extension: Chrome Web Store, Firefox Add-ons
- Database: Managed service (AWS RDS, Heroku Postgres)
- Payment: Dodo Payments API (test and live modes)

### Performance Optimizations

- Cache feature extraction results
- Use connection pooling for database
- Implement rate limiting on API endpoints
- Lazy load ML models
- Use CDN for frontend assets
- Implement pagination for scan history

### Security Considerations

- HTTPS only in production
- CORS configured for specific origins
- Rate limiting to prevent abuse
- Input validation on all endpoints
- SQL injection prevention via ORM
- CSRF protection for state-changing operations
- Secure webhook signature verification
- Regular security audits and dependency updates
