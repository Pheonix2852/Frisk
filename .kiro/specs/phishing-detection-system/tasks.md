# Implementation Plan: Frisk Phishing Detection System

## Overview

This implementation plan breaks down the Frisk phishing detection system into discrete, manageable tasks. The system is already partially implemented with a working backend API and frontend. This plan focuses on completing missing features, fixing bugs, and ensuring all requirements are met with comprehensive testing.

## Tasks

- [x] 1. Audit and Fix Core Backend API
  - Review main.py for incomplete webhook handling and payment flow
  - Complete the webhook signature verification implementation
  - Fix any truncated or incomplete code sections
  - Ensure all endpoints return proper error responses
  - _Requirements: 9.1-9.8_

- [x] 2. Complete URL Feature Extraction
  - [x] 2.1 Verify all 111 features are extracted correctly
    - Test with diverse URLs (legitimate, phishing, edge cases)
    - Validate feature names match expected schema
    - _Requirements: 1.1_
  
  - [x] 2.2 Write property test for feature extraction completeness
    - **Property 1: URL Feature Extraction Completeness**
    - **Property 18: Feature Extraction Determinism**
    - **Validates: Requirements 1.1**

- [x] 3. Implement and Test Phishing Detection
  - [x] 3.1 Verify rule-based detection logic
    - Test brand impersonation detection
    - Test suspicious TLD detection
    - Test phishing pattern detection
    - Test SSL certificate validation
    - _Requirements: 7.1-7.10_
  
  - [x] 3.2 Implement ML model loading with fallback
    - Load DistilBERT + LoRA model if available
    - Fall back to rule-based if model missing
    - Handle PyTorch import errors gracefully
    - _Requirements: 8.1-8.7_
  
  - [x] 3.3 Write property tests for detection
    - **Property 2: Risk Score Bounds**
    - **Property 3: Classification Consistency**
    - **Property 4: Clean Domain Safety**
    - **Property 5: Suspicious Signal Detection**
    - **Property 19: Rule-Based Detection Consistency**
    - **Property 20: ML Model Fallback**
    - **Validates: Requirements 1.3-1.7, 7.1-7.10, 8.1-8.7**

- [x] 4. Implement Text Analysis for Email/SMS
  - [x] 4.1 Complete TextAnalyzer implementation
    - Implement urgency pattern detection
    - Implement threat pattern detection
    - Implement reward/bait pattern detection
    - Implement credential request detection
    - _Requirements: 2.1-2.7_
  
  - [x] 4.2 Write property tests for text analysis
    - **Property 6: Text Analysis Pattern Matching**
    - **Validates: Requirements 2.1-2.4**

- [x] 5. Complete Authentication System
  - [x] 5.1 Verify password hashing and verification
    - Test bcrypt hashing
    - Test password verification
    - _Requirements: 3.1_
  
  - [x] 5.2 Verify JWT token generation and validation
    - Test access token creation (1 hour expiry)
    - Test refresh token creation (7 days expiry)
    - Test token validation
    - _Requirements: 3.3_
  
  - [x] 5.3 Test protected endpoints
    - Verify endpoints require valid token
    - Test with invalid/expired tokens
    - _Requirements: 3.3_
  
  - [x] 5.4 Write property tests for authentication
    - **Property 7: Authentication Token Validity**
    - **Property 8: Password Hashing Irreversibility**
    - **Validates: Requirements 3.1, 3.3**

- [x] 6. Complete Scan History and Usage Tracking
  - [x] 6.1 Verify scan history storage
    - Test scan record creation
    - Test scan record retrieval with pagination
    - _Requirements: 5.1-5.2_
  
  - [x] 6.2 Implement scan limit enforcement
    - Check scan count before allowing analysis
    - Increment counter after successful scan
    - Prevent scans when limit reached
    - _Requirements: 5.6, 4.8_
  
  - [x] 6.3 Implement monthly reset logic
    - Reset scans_this_month on billing cycle
    - Handle timezone considerations
    - _Requirements: 5.4_
  
  - [x] 6.4 Write property tests for scan tracking
    - **Property 9: Scan History Persistence**
    - **Property 10: Subscription Tier Enforcement**
    - **Property 17: Scan Limit Enforcement**
    - **Validates: Requirements 5.1-5.6, 4.8**

- [x] 7. Complete Payment Processing
  - [x] 7.1 Verify Dodo Payments API integration
    - Test checkout session creation
    - Test error handling for API failures
    - _Requirements: 6.1-6.2_
  
  - [x] 7.2 Complete webhook signature verification
    - Implement HMAC-SHA256 verification
    - Test with valid and invalid signatures
    - _Requirements: 6.3-6.4_
  
  - [x] 7.3 Implement webhook event processing
    - Handle payment.succeeded event
    - Handle payment.failed event
    - Handle subscription.created event
    - Handle subscription.cancelled event
    - Handle subscription.expired event
    - _Requirements: 6.5-6.8_
  
  - [x] 7.4 Implement webhook idempotency
    - Store webhook events with ID
    - Check for duplicate processing
    - _Requirements: 6.9-6.10_
  
  - [x] 7.5 Write property tests for payment processing
    - **Property 11: Webhook Idempotency**
    - **Property 12: Webhook Signature Verification**
    - **Property 13: Payment Status Transition**
    - **Property 14: Subscription Expiration Downgrade**
    - **Validates: Requirements 6.1-6.10, 4.5, 4.9**

- [x] 8. Verify Subscription Management
  - [x] 8.1 Test subscription tier enforcement
    - Verify free tier has 50 scan limit
    - Verify basic tier has 500 scan limit
    - Verify premium tier has unlimited scans
    - _Requirements: 4.1_
  
  - [x] 8.2 Test subscription status endpoints
    - GET /api/plans returns all plans
    - GET /api/subscription returns user status
    - _Requirements: 4.2, 4.7_
  
  - [x] 8.3 Test subscription downgrade on expiration
    - Verify expired subscriptions downgrade to free
    - Verify scan count resets
    - _Requirements: 4.9_

- [x] 9. Verify API Endpoints and Validation
  - [x] 9.1 Test /api/analyze endpoint
    - Test with valid URL
    - Test with valid email
    - Test with valid text
    - Test with invalid input
    - _Requirements: 9.1_
  
  - [x] 9.2 Test /api/auth endpoints
    - Test registration with valid/invalid data
    - Test login with correct/incorrect credentials
    - Test /api/auth/me with valid token
    - _Requirements: 3.1-3.3_
  
  - [x] 9.3 Test protected endpoints
    - Verify 401 error without token
    - Verify 401 error with invalid token
    - _Requirements: 9.7_
  
  - [x] 9.4 Test input validation
    - Test with missing required fields
    - Test with invalid field types
    - Test with out-of-range values
    - _Requirements: 9.8_
  
  - [x] 9.5 Write property tests for API validation
    - **Property 15: API Input Validation**
    - **Property 16: Protected Endpoint Authentication**
    - **Validates: Requirements 9.7-9.8**

- [x] 10. Checkpoint - Ensure all backend tests pass
  - Run all unit tests
  - Run all property-based tests
  - Verify no regressions
  - _Requirements: All_

- [x] 11. Complete Frontend Dashboard
  - [x] 11.1 Verify URL scanner component
    - Test URL input and submission
    - Test result display
    - Test risk score visualization
    - _Requirements: 11.2_
  
  - [x] 11.2 Verify authentication pages
    - Test login page
    - Test registration page
    - Test token storage
    - _Requirements: 11.1_
  
  - [x] 11.3 Verify subscription pages
    - Test plans display
    - Test checkout redirect
    - Test success page after payment
    - _Requirements: 11.4-11.5_
  
  - [x] 11.4 Verify account management
    - Test profile display
    - Test scan history display
    - Test logout functionality
    - _Requirements: 11.6-11.7_

- [x] 12. Complete Browser Extension
  - [x] 12.1 Verify extension manifest and permissions
    - Check manifest.json configuration
    - Verify required permissions
    - _Requirements: 10.1_
  
  - [x] 12.2 Implement content script for URL detection
    - Detect URLs on page
    - Send to backend for analysis
    - _Requirements: 10.1_
  
  - [x] 12.3 Implement popup UI
    - Display analysis results
    - Show risk score with color coding
    - Show threat signals
    - _Requirements: 10.2-10.5_
  
  - [x] 12.4 Implement authentication in extension
    - Prompt for login if not authenticated
    - Store and use authentication token
    - _Requirements: 10.6_
  
  - [x] 12.5 Implement scan limit checking
    - Check user's remaining quota
    - Show upgrade message if limit reached
    - _Requirements: 10.7_

- [x] 13. Integration Testing
  - [x] 13.1 Test end-to-end user flow
    - Register new user
    - Perform URL analysis
    - Verify scan history
    - Upgrade subscription
    - Verify new scan limit
    - _Requirements: All_
  
  - [x] 13.2 Test payment flow
    - Initiate checkout
    - Simulate payment completion
    - Verify subscription updated
    - _Requirements: 4.3-4.5_
  
  - [x] 13.3 Test webhook processing
    - Send test webhook
    - Verify signature validation
    - Verify subscription updated
    - _Requirements: 6.1-6.10_

- [x] 14. Final Checkpoint - Ensure all tests pass
  - Run complete test suite
  - Verify all properties pass
  - Check code coverage
  - Verify no regressions
  - _Requirements: All_

## Notes

- All tasks are required for comprehensive implementation
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation
- Property tests validate universal correctness properties
- Unit tests validate specific examples and edge cases
- All code should follow existing project conventions
- Use existing test frameworks (pytest for Python, Jest for JavaScript)
