# Requirements Document: Frisk Phishing Detection System

## Introduction

Frisk is an AI-powered phishing detection and prevention system that analyzes URLs, emails, and text content to identify phishing threats. The system provides real-time threat detection through a browser extension, web dashboard, and API, with subscription-based access tiers and payment integration.

## Glossary

- **Phishing**: Fraudulent attempts to obtain sensitive information by disguising communications as trustworthy sources
- **URL Feature Extractor**: Component that extracts 111 features from URLs for analysis (character counts, domain properties, network characteristics)
- **Detector**: ML/rule-based model that classifies URLs as safe, suspicious, or phishing
- **Risk Score**: Numerical value (0-100) indicating the likelihood of a URL being phishing
- **Subscription Tier**: User access level (free, basic, premium) determining scan limits and features
- **Scan History**: Record of all analyses performed by a user
- **Webhook**: Asynchronous notification from payment provider about transaction status
- **Dodo Payments**: Third-party payment processor for subscription management
- **LoRA**: Low-Rank Adaptation fine-tuning technique for efficient model training
- **Rule-Based Detection**: Detection using predefined patterns and heuristics without ML models

## Requirements

### Requirement 1: URL Analysis and Phishing Detection

**User Story:** As a user, I want to analyze URLs to determine if they are phishing attempts, so that I can protect myself from malicious links.

#### Acceptance Criteria

1. WHEN a user submits a URL for analysis, THE System SHALL extract 111 features from the URL including character counts, domain properties, and network characteristics
2. WHEN features are extracted, THE Detector SHALL classify the URL as safe, suspicious, or phishing based on ML model or rule-based detection
3. WHEN a URL is classified, THE System SHALL return a risk score (0-100) indicating phishing probability
4. WHEN a URL is analyzed, THE System SHALL identify and return specific threat signals (e.g., "suspicious TLD", "brand impersonation")
5. WHEN a URL contains no suspicious indicators, THE System SHALL classify it as safe with risk score below 30
6. WHEN a URL contains multiple suspicious indicators, THE System SHALL classify it as phishing with risk score above 70
7. WHEN a URL is between safe and phishing thresholds, THE System SHALL classify it as suspicious with risk score 30-70

### Requirement 2: Content Analysis for Phishing Indicators

**User Story:** As a user, I want to analyze email and text content for phishing indicators, so that I can identify suspicious messages.

#### Acceptance Criteria

1. WHEN a user submits email or text content for analysis, THE TextAnalyzer SHALL identify urgency patterns (urgent, immediate, act now, expire)
2. WHEN content is analyzed, THE TextAnalyzer SHALL identify threat patterns (account suspend, security alert, unauthorized access)
3. WHEN content is analyzed, THE TextAnalyzer SHALL identify reward/bait patterns (congratulations, winner, prize, free)
4. WHEN content is analyzed, THE TextAnalyzer SHALL identify credential request patterns (enter password, verify account, click link)
5. WHEN content contains URLs, THE System SHALL extract and analyze those URLs for phishing indicators
6. WHEN content contains shortened URLs, THE System SHALL flag them as higher risk
7. WHEN content is analyzed, THE System SHALL return a score (0-1) and list of detected flags

### Requirement 3: User Authentication and Account Management

**User Story:** As a user, I want to create an account and authenticate securely, so that I can access my scan history and manage my subscription.

#### Acceptance Criteria

1. WHEN a user registers with email and password, THE System SHALL create a new user account with hashed password
2. WHEN a user attempts to register with an email that already exists, THE System SHALL reject the registration with error message
3. WHEN a user logs in with correct credentials, THE System SHALL return JWT access and refresh tokens
4. WHEN a user logs in with incorrect credentials, THE System SHALL reject the login with error message
5. WHEN a user provides a valid access token, THE System SHALL authenticate the user and allow access to protected endpoints
6. WHEN a user requests their profile, THE System SHALL return user information including subscription tier and scan count
7. WHEN a user requests their scan history, THE System SHALL return paginated list of previous analyses ordered by date

### Requirement 4: Subscription Management and Billing

**User Story:** As a user, I want to upgrade my subscription to access more scans and features, so that I can use the service according to my needs.

#### Acceptance Criteria

1. THE System SHALL provide three subscription tiers: free (50 scans/month), basic (500 scans/month), premium (unlimited scans)
2. WHEN a user requests available plans, THE System SHALL return list of plans with pricing, features, and scan limits
3. WHEN a user initiates checkout for a subscription, THE System SHALL create a checkout session with Dodo Payments
4. WHEN a user completes payment, THE System SHALL receive webhook notification from Dodo Payments
5. WHEN a payment succeeds, THE System SHALL update user subscription tier and reset monthly scan count
6. WHEN a payment fails, THE System SHALL store failure reason and maintain user's current subscription
7. WHEN a user requests their subscription status, THE System SHALL return current tier, status, usage, and expiration date
8. WHEN a user's monthly scan limit is reached, THE System SHALL prevent further scans until next billing cycle
9. WHEN a subscription expires, THE System SHALL downgrade user to free tier and reset scan count

### Requirement 5: Scan History and Usage Tracking

**User Story:** As a user, I want to view my scan history and track my usage, so that I can see what I've analyzed and manage my quota.

#### Acceptance Criteria

1. WHEN a user performs a scan, THE System SHALL store the scan record with input, type, risk score, and classification
2. WHEN a user requests scan history, THE System SHALL return paginated list of scans ordered by most recent first
3. WHEN a user's scan count reaches their monthly limit, THE System SHALL increment scans_this_month counter
4. WHEN a new billing cycle begins, THE System SHALL reset scans_this_month counter to 0 for all users
5. WHEN a user views their subscription, THE System SHALL display current scan count and remaining quota
6. WHEN a user performs a scan, THE System SHALL check if they have remaining quota before processing

### Requirement 6: Payment Processing and Webhook Handling

**User Story:** As a system, I want to securely process payments and handle payment notifications, so that subscriptions are properly managed.

#### Acceptance Criteria

1. WHEN a checkout is initiated, THE System SHALL send request to Dodo Payments API with user and plan information
2. WHEN Dodo Payments responds, THE System SHALL extract checkout URL and return it to user
3. WHEN a webhook is received from Dodo Payments, THE System SHALL verify the webhook signature using HMAC-SHA256
4. WHEN a webhook signature is invalid, THE System SHALL reject the webhook with 401 error
5. WHEN a payment.succeeded webhook is received, THE System SHALL update payment status and user subscription
6. WHEN a subscription.created webhook is received, THE System SHALL activate subscription for user
7. WHEN a subscription.cancelled webhook is received, THE System SHALL mark subscription as cancelled
8. WHEN a subscription.expired webhook is received, THE System SHALL downgrade user to free tier
9. WHEN the same webhook is received twice, THE System SHALL process it only once (idempotency)
10. WHEN a webhook is processed, THE System SHALL store webhook event with ID and payload for audit trail

### Requirement 7: Rule-Based Phishing Detection

**User Story:** As the system, I want to detect phishing URLs using rule-based heuristics, so that detection works even without ML models.

#### Acceptance Criteria

1. WHEN a URL contains suspicious brand names in non-official domains, THE Detector SHALL add signal and increase risk score
2. WHEN a URL uses suspicious TLDs (.xyz, .tk, .ml, .ga, .cf), THE Detector SHALL add signal and increase risk score
3. WHEN a URL contains phishing patterns (verify-, secure-, login-), THE Detector SHALL add signal and increase risk score
4. WHEN a URL uses IP address as domain, THE Detector SHALL add signal and increase risk score
5. WHEN a URL lacks SSL certificate, THE Detector SHALL add signal and increase risk score
6. WHEN a URL contains @ symbol, THE Detector SHALL add signal and increase risk score
7. WHEN a URL is shortened (bit.ly, tinyurl, etc.), THE Detector SHALL add signal and increase risk score
8. WHEN a URL has excessive special characters or hyphens, THE Detector SHALL add signal and increase risk score
9. WHEN a URL is very long (>100 chars), THE Detector SHALL add signal and increase risk score
10. WHEN a URL has clean domain structure with trusted TLD and no signals, THE Detector SHALL classify as safe

### Requirement 8: ML Model Integration and Fallback

**User Story:** As the system, I want to use fine-tuned ML models for detection when available, with graceful fallback to rules.

#### Acceptance Criteria

1. WHEN the system starts, THE Detector SHALL attempt to load fine-tuned DistilBERT model with LoRA adapter
2. WHEN the model is not found, THE Detector SHALL fall back to rule-based detection
3. WHEN PyTorch is not available, THE Detector SHALL use rule-based detection without errors
4. WHEN a model is loaded, THE Detector SHALL use it for predictions on URL text
5. WHEN model prediction conflicts with rule-based signals, THE Detector SHALL weight both scores appropriately
6. WHEN a URL has clean domain structure, THE Detector SHALL reduce model's phishing probability to prevent false positives
7. WHEN a URL has suspicious signals, THE Detector SHALL trust the higher of model or rule-based score

### Requirement 9: API Endpoints and Response Format

**User Story:** As a developer, I want to use the Frisk API to integrate phishing detection into my application.

#### Acceptance Criteria

1. WHEN a POST request is sent to /api/analyze with URL/text/email, THE System SHALL return analysis with risk score and signals
2. WHEN a GET request is sent to /api/plans, THE System SHALL return list of available subscription plans
3. WHEN a GET request is sent to /api/subscription, THE System SHALL return current user's subscription status
4. WHEN a POST request is sent to /api/checkout, THE System SHALL return checkout URL for payment
5. WHEN a GET request is sent to /api/auth/history, THE System SHALL return user's scan history
6. WHEN a POST request is sent to /api/webhooks/dodo-payments, THE System SHALL process payment webhook
7. WHEN an unauthenticated request is sent to protected endpoint, THE System SHALL return 401 error
8. WHEN an invalid request is sent, THE System SHALL return 400 error with validation details

### Requirement 10: Browser Extension Integration

**User Story:** As a user, I want to use a browser extension to scan URLs in real-time, so that I can check links before clicking them.

#### Acceptance Criteria

1. WHEN a user clicks on a URL in the extension, THE Extension SHALL send it to the backend API for analysis
2. WHEN the backend returns analysis, THE Extension SHALL display risk score and threat signals
3. WHEN a URL is classified as phishing, THE Extension SHALL show warning with red color
4. WHEN a URL is classified as suspicious, THE Extension SHALL show caution with yellow color
5. WHEN a URL is classified as safe, THE Extension SHALL show confirmation with green color
6. WHEN a user is not authenticated, THE Extension SHALL prompt for login
7. WHEN a user has reached their scan limit, THE Extension SHALL show message to upgrade subscription

### Requirement 11: Frontend Dashboard and User Interface

**User Story:** As a user, I want to use a web dashboard to analyze URLs and manage my account, so that I can access the service from any browser.

#### Acceptance Criteria

1. WHEN a user visits the dashboard, THE Frontend SHALL display hero section with call-to-action
2. WHEN a user enters a URL in the scanner, THE Frontend SHALL send it to backend and display results
3. WHEN analysis completes, THE Frontend SHALL show risk score, classification, and threat signals
4. WHEN a user clicks on a plan, THE Frontend SHALL redirect to checkout
5. WHEN a user completes payment, THE Frontend SHALL redirect to success page
6. WHEN a user is authenticated, THE Frontend SHALL display their profile and scan history
7. WHEN a user clicks logout, THE Frontend SHALL clear authentication tokens and redirect to home

### Requirement 12: Data Persistence and Database

**User Story:** As the system, I want to persist user data, scan history, and payment records, so that data is not lost.

#### Acceptance Criteria

1. WHEN a user registers, THE System SHALL store user record in database with hashed password
2. WHEN a user performs a scan, THE System SHALL store scan record with all analysis details
3. WHEN a payment is processed, THE System SHALL store payment record with status and details
4. WHEN a webhook is received, THE System SHALL store webhook event for audit trail
5. WHEN a user's subscription changes, THE System SHALL update user record with new tier and status
6. WHEN a user requests data, THE System SHALL retrieve it from database with proper filtering

## Non-Functional Requirements

### Performance
- URL analysis SHALL complete within 2 seconds
- API responses SHALL return within 500ms for cached data
- Database queries SHALL use appropriate indexes for fast retrieval

### Security
- Passwords SHALL be hashed using bcrypt or similar algorithm
- JWT tokens SHALL expire after 1 hour (access) and 7 days (refresh)
- Webhook signatures SHALL be verified using HMAC-SHA256
- CORS SHALL be configured to allow only authorized origins
- API endpoints SHALL validate all input using Pydantic models

### Reliability
- System SHALL handle network errors gracefully with appropriate error messages
- System SHALL retry failed payment API calls with exponential backoff
- System SHALL maintain data consistency during concurrent operations
- System SHALL log all errors and important events for debugging

### Scalability
- System SHALL support multiple concurrent users
- Database queries SHALL be optimized for large datasets
- API SHALL be stateless to allow horizontal scaling
