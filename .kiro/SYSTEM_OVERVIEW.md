# Frisk Phishing Detection System - Complete Overview

## 🎯 System Purpose

Frisk is an AI-powered phishing detection and prevention system that analyzes URLs, emails, and text content to identify phishing threats. It provides real-time threat detection through a browser extension, web dashboard, and API, with subscription-based access tiers and payment integration.

## 🏗️ Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                    User Interfaces                              │
├─────────────────────────────────────────────────────────────────┤
│  React Dashboard (frisk/)  │  Browser Extension (extension/)    │
│  - URL Scanner             │  - Real-time Scanning              │
│  - Account Management      │  - Risk Visualization              │
│  - Pricing & Checkout      │  - Authentication                  │
└─────────────────────────────────────────────────────────────────┘
                              ↓ HTTP/REST
┌─────────────────────────────────────────────────────────────────┐
│                    FastAPI Backend                              │
├─────────────────────────────────────────────────────────────────┤
│  Authentication  │  Analysis  │  Subscriptions  │  Payments     │
│  - JWT tokens    │ - URL scan │ - Plans         │ - Checkout    │
│  - User mgmt     │ - Email    │ - Tiers         │ - Webhooks    │
│  - Protected     │ - SMS      │ - Usage         │ - Billing     │
│    endpoints     │ - Content  │ - Limits        │ - History     │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│                  Detection Engine                               │
├─────────────────────────────────────────────────────────────────┤
│  URLFeatureExtractor  →  PhishingDetector  →  TextAnalyzer     │
│  - 111 features       │  - Rule-based      │  - Urgency        │
│  - Character counts   │  - ML models       │  - Threats        │
│  - Domain props       │  - Hybrid scoring  │  - Rewards        │
│  - Network info       │  - Classification  │  - Credentials    │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│                    SQLite Database                              │
├─────────────────────────────────────────────────────────────────┤
│  Users  │  ScanHistory  │  Payments  │  WebhookEvents          │
└─────────────────────────────────────────────────────────────────┘
```

## 📋 Core Components

### 1. URL Feature Extractor
**Purpose**: Extract 111 features from URLs for analysis

**Features Extracted**:
- Character counts (dots, hyphens, underscores, slashes, etc.)
- Domain properties (length, vowel count, IP detection)
- Network properties (nameservers, MX records, SSL certificate)
- URL structure (length, parameters, email presence)

**Key Methods**:
- `extract_all_features(url)` - Extract all 111 features
- `_extract_network_features(domain, url)` - Get DNS/SSL info

### 2. Phishing Detector
**Purpose**: Classify URLs as safe, suspicious, or phishing

**Detection Methods**:
- **Rule-Based**: Brand impersonation, suspicious TLDs, phishing patterns
- **ML-Based**: DistilBERT + LoRA fine-tuning (optional)
- **Hybrid**: Intelligent score combination

**Suspicious Signals**:
- Brand impersonation (PayPal, Amazon, etc. in non-official domains)
- Suspicious TLDs (.xyz, .tk, .ml, .ga, .cf, .gq, .pw, .cc, .top, .work, .click, .loan, .win, .racing, .download)
- Phishing patterns (verify-, secure-, login-, account-, update-, confirm-)
- IP address as domain
- Missing SSL certificate
- @ symbol in URL
- URL shorteners (bit.ly, tinyurl, t.co, goo.gl, etc.)
- Excessive special characters or hyphens
- Very long URLs (>100 chars)

**Output**:
- Risk Score: 0-100
- Classification: safe, suspicious, or phishing
- Signals: List of detected threats

### 3. Text Analyzer
**Purpose**: Analyze email and text content for phishing indicators

**Detection Patterns**:
- Urgency: urgent, immediate, act now, limited time, expire, suspend, verify
- Threats: account suspend/block/lock, security alert/warning, unauthorized access
- Rewards: congratulations, winner, won, prize, lottery, free, gift
- Credentials: enter password, verify account, click link, log in

**Output**:
- Score: 0-1 probability
- Flags: List of detected patterns
- URLs: Extracted URLs for analysis

### 4. Authentication Module
**Purpose**: Handle user authentication and authorization

**Features**:
- Password hashing with bcrypt
- JWT tokens (1-hour access, 7-day refresh)
- Protected endpoints with token validation
- User registration and login

### 5. Payment Processing
**Purpose**: Handle subscription checkout and webhook processing

**Features**:
- Dodo Payments API integration
- Webhook signature verification (HMAC-SHA256)
- Webhook idempotency (prevent duplicate processing)
- Subscription status updates

**Webhook Events**:
- payment.succeeded → Activate subscription
- payment.failed → Store failure reason
- subscription.created → Activate subscription
- subscription.cancelled → Mark cancelled
- subscription.expired → Downgrade to free

### 6. Database Layer
**Purpose**: Persist user data, scan history, and payment records

**Models**:
- **User**: Email, password, subscription tier, scan count
- **ScanHistory**: Input, type, risk score, classification, signals
- **Payment**: Payment ID, status, plan, amount
- **WebhookEvent**: Webhook ID, event type, payload (for audit trail)

## 🔐 Security Features

- **Password Security**: Bcrypt hashing with salt
- **Token Security**: JWT with expiration (1 hour access, 7 days refresh)
- **Webhook Security**: HMAC-SHA256 signature verification
- **Input Validation**: Pydantic models for all requests
- **CORS**: Configured for authorized origins only
- **Protected Endpoints**: All sensitive operations require authentication

## 💳 Subscription Tiers

| Tier | Price | Scans/Month | Features |
|------|-------|-------------|----------|
| Free | $0 | 50 | URL analysis, basic detection, browser extension |
| Basic | $9.99 | 500 | URL & content analysis, AI detection, email scanning, priority support |
| Premium | $19.99 | Unlimited | All features + real-time monitoring, API access, analytics, team collaboration |

## 📊 API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login and get tokens
- `GET /api/auth/me` - Get current user info
- `GET /api/auth/history` - Get scan history

### Analysis
- `POST /api/analyze` - Analyze URL/text/email
- `POST /api/analyze-content` - Analyze page content

### Subscriptions
- `GET /api/plans` - Get available plans
- `GET /api/subscription` - Get current subscription
- `POST /api/checkout` - Create checkout session
- `GET /api/payments/history` - Get payment history
- `GET /api/customer-portal` - Get customer portal URL

### Webhooks
- `POST /api/webhooks/dodo-payments` - Handle payment webhooks

## 🧪 Testing Strategy

### Unit Tests
- Feature extraction with known URLs
- Detection with phishing/legitimate URLs
- Authentication and token validation
- Payment processing and webhook handling
- Database operations

### Property-Based Tests (20 Total)
- Feature extraction completeness and determinism
- Risk score bounds and classification consistency
- Clean domain safety and suspicious detection
- Text analysis pattern matching
- Authentication token validity and password security
- Scan history persistence and quota enforcement
- Webhook idempotency and signature verification
- Payment status transitions and subscription downgrades
- API input validation and authentication requirements

### Integration Tests
- End-to-end user flow (register → scan → upgrade → payment)
- Payment flow (checkout → webhook → subscription update)
- Webhook processing (signature verification → event handling)

## 🚀 Deployment Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                    Frontend Deployment                          │
├─────────────────────────────────────────────────────────────────┤
│  React Dashboard: Vercel/Netlify/S3 + CloudFront               │
│  Browser Extension: Chrome Web Store / Firefox Add-ons          │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│                    Backend Deployment                           │
├─────────────────────────────────────────────────────────────────┤
│  FastAPI: Docker container on AWS ECS / Heroku / Railway        │
│  Database: PostgreSQL on AWS RDS / Heroku Postgres              │
│  Cache: Redis for session/rate limiting (optional)              │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│                    External Services                            │
├─────────────────────────────────────────────────────────────────┤
│  Dodo Payments: Payment processing and subscriptions            │
│  DNS: Domain validation and MX/NS record lookup                 │
│  SSL/TLS: Certificate validation                                │
└─────────────────────────────────────────────────────────────────┘
```

## 📈 Performance Targets

- URL analysis: < 2 seconds
- API response time: < 500ms (cached data)
- Database queries: Optimized with indexes
- Concurrent users: Horizontal scaling ready
- Uptime: 99.9% SLA

## 🔄 Data Flow Examples

### URL Analysis Flow
1. User submits URL via dashboard or extension
2. Backend receives request and validates input
3. URLFeatureExtractor extracts 111 features
4. PhishingDetector applies rule-based detection
5. If ML model available, gets model prediction
6. Combines scores intelligently
7. Returns risk score, classification, and signals
8. Frontend displays results with color coding
9. ScanHistory record stored in database

### Payment Flow
1. User clicks "Upgrade" button
2. Frontend redirects to checkout
3. Backend creates checkout session with Dodo Payments
4. User completes payment on Dodo Payments
5. Dodo Payments sends webhook to backend
6. Backend verifies webhook signature
7. Backend updates user subscription and payment status
8. Frontend redirects to success page
9. User can now use upgraded tier

### Webhook Processing Flow
1. Dodo Payments sends webhook event
2. Backend receives webhook
3. Backend verifies HMAC-SHA256 signature
4. Backend checks for duplicate (idempotency)
5. Backend processes event (update subscription, payment status)
6. Backend stores webhook event for audit trail
7. Backend returns 200 OK to Dodo Payments

## 🎓 Key Design Decisions

1. **Hybrid Detection**: Rule-based + optional ML for robustness
2. **Graceful Fallback**: Works without ML models
3. **Smart Scoring**: Reduces false positives for clean domains
4. **Webhook Idempotency**: Prevents duplicate subscription updates
5. **JWT Authentication**: Stateless, scalable authentication
6. **Feature-Rich**: 111 features for comprehensive analysis
7. **Modular Architecture**: Easy to extend and maintain

## 📚 Documentation

- **Requirements**: 12 major requirements with acceptance criteria
- **Design**: Complete architecture with 20 correctness properties
- **Tasks**: 14 implementation tasks with sub-tasks
- **Properties**: 20 property-based tests for correctness validation

## 🎯 Success Criteria

✅ All 12 requirements implemented
✅ All 20 correctness properties passing
✅ All 14 tasks completed
✅ 100% of critical paths tested
✅ Zero security vulnerabilities
✅ < 2 second analysis time
✅ 99.9% uptime in production

---

**System Status**: Specification Complete
**Ready to Execute**: Yes
**Next Step**: Start with Task 1 in `.kiro/specs/phishing-detection-system/tasks.md`
