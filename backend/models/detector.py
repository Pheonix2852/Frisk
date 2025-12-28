"""
Phishing Detection Model - Inference Module
Loads fine-tuned Gemma model and provides prediction interface
"""

import os
import re
from typing import Dict, Any, Optional, Tuple
from pathlib import Path

# Try to import ML libraries (optional for rule-based mode)
TORCH_AVAILABLE = False
SKLEARN_AVAILABLE = False

try:
    import torch
    from transformers import AutoModelForSequenceClassification, AutoTokenizer
    from peft import PeftModel
    TORCH_AVAILABLE = True
except ImportError:
    pass

try:
    import joblib
    from sklearn.ensemble import RandomForestClassifier
    SKLEARN_AVAILABLE = True
except ImportError:
    pass


class PhishingDetector:
    """Phishing detection using fine-tuned DistilBERT model."""
    
    def __init__(
        self,
        model_path: str = "./models/distilbert-phishing-multi-lora",
        base_model: str = "distilbert-base-uncased",
        device: str = None,
        use_fallback: bool = True
    ):
        self.model_path = Path(model_path)
        self.base_model = base_model
        
        # Set device only if torch is available
        if TORCH_AVAILABLE:
            self.device = device or ("cuda" if torch.cuda.is_available() else "cpu")
        else:
            self.device = "cpu"
        
        self.use_fallback = use_fallback
        
        self.model = None
        self.tokenizer = None
        self.fallback_model = None
        
        self._load_model()
    
    def _load_model(self):
        """Load the fine-tuned model or fallback."""
        # Check if torch is available for model loading
        if not TORCH_AVAILABLE:
            print("PyTorch not available. Using rule-based fallback.")
            self._setup_fallback()
            return
            
        if self.model_path.exists() and (self.model_path / "adapter_config.json").exists():
            print(f"Loading fine-tuned model from {self.model_path}")
            self._load_lora_model()
        elif self.use_fallback:
            print("Fine-tuned model not found. Using rule-based fallback.")
            self._setup_fallback()
        else:
            raise FileNotFoundError(f"Model not found at {self.model_path}")
    
    def _load_lora_model(self):
        """Load LoRA fine-tuned DistilBERT model."""
        try:
            # Load tokenizer from fine-tuned model
            self.tokenizer = AutoTokenizer.from_pretrained(self.model_path)
            if self.tokenizer.pad_token is None:
                self.tokenizer.pad_token = self.tokenizer.eos_token
            
            # Load base model (DistilBERT doesn't need quantization)
            base = AutoModelForSequenceClassification.from_pretrained(
                self.base_model,
                num_labels=2,
                id2label={0: "legitimate", 1: "phishing"},
                label2id={"legitimate": 0, "phishing": 1}
            )
            
            # Load LoRA adapter
            self.model = PeftModel.from_pretrained(base, self.model_path)
            
            # Move to device
            if self.device == "cuda":
                self.model = self.model.to(self.device)
            
            self.model.eval()
            
            print(f"✅ Model loaded successfully on {self.device}!")
            
        except Exception as e:
            print(f"Error loading model: {e}")
            if self.use_fallback:
                self._setup_fallback()
            else:
                raise
    
    def _setup_fallback(self):
        """Setup rule-based fallback detector."""
        self.model = None
        self.tokenizer = None
        print("Using rule-based phishing detection")
    
    # Suspicious brand keywords that phishing sites often impersonate
    SUSPICIOUS_BRANDS = [
        'paypal', 'amazon', 'apple', 'microsoft', 'google', 'facebook', 'netflix',
        'bank', 'secure', 'login', 'verify', 'account', 'update', 'confirm',
        'signin', 'ebay', 'chase', 'wellsfargo', 'citibank', 'usps', 'fedex',
        'dhl', 'irs', 'covid', 'wallet', 'crypto', 'bitcoin', 'metamask'
    ]
    
    # Suspicious TLDs commonly used in phishing
    SUSPICIOUS_TLDS = ['.xyz', '.tk', '.ml', '.ga', '.cf', '.gq', '.pw', '.cc', '.top', '.work', '.click', '.loan', '.win', '.racing', '.download']
    
    # Trusted TLDs - legitimate companies use these
    TRUSTED_TLDS = ['.com', '.org', '.net', '.edu', '.gov', '.io', '.co', '.ai', '.app', '.dev', '.me', '.tv', '.us', '.uk', '.de', '.fr', '.jp', '.in', '.ca', '.au']
    
    # Patterns that indicate phishing (in domain, not path)
    PHISHING_DOMAIN_PATTERNS = [
        r'-login', r'login-', r'-secure', r'secure-', r'-verify', r'verify-',
        r'-account', r'account-', r'-update', r'update-', r'-confirm', r'confirm-',
        r'-signin', r'signin-', r'-auth', r'auth-', r'-validation', r'validation-',
        r'\d{5,}',  # 5+ consecutive digits
        r'[a-z]{20,}',  # Very long random string
    ]
    
    def _normalize_url(self, url: str) -> str:
        """
        Normalize URL to match training data format.
        Training data had URLs without protocol prefix.
        """
        if not url:
            return url
        # Remove protocol (https://, http://, ftp://)
        normalized = re.sub(r'^(https?|ftp)://', '', url)
        # Remove trailing slash
        normalized = normalized.rstrip('/')
        # Lowercase
        normalized = normalized.lower()
        return normalized
    
    def _extract_domain(self, url: str) -> str:
        """Extract the clean domain from a URL."""
        normalized = self._normalize_url(url)
        if not normalized:
            return ""
        # Get the domain part (before first /)
        domain = normalized.split('/')[0]
        # Remove www. prefix for comparison
        domain_clean = domain.replace('www.', '')
        return domain_clean
    
    def _get_tld(self, domain: str) -> str:
        """Extract TLD from domain."""
        if not domain:
            return ""
        parts = domain.split('.')
        if len(parts) >= 2:
            # Handle .co.uk, .com.au style TLDs
            if len(parts) >= 3 and parts[-2] in ['co', 'com', 'org', 'net', 'gov']:
                return '.' + '.'.join(parts[-2:])
            return '.' + parts[-1]
        return ""
    
    def _is_simple_clean_domain(self, url: str) -> bool:
        """
        Check if this is a simple, clean domain without suspicious patterns.
        Simple domains like 'chatgpt.com', 'openai.com' should pass.
        Suspicious domains like 'paypal-login-verify.xyz' should fail.
        """
        domain = self._extract_domain(url)
        if not domain:
            return False
        
        # Get just the main domain (before TLD)
        parts = domain.split('.')
        if len(parts) < 2:
            return False
        
        main_part = parts[0]  # e.g., 'chatgpt' from 'chatgpt.com'
        tld = self._get_tld(domain)
        
        # Check 1: Must have a trusted TLD
        if tld not in self.TRUSTED_TLDS:
            return False
        
        # Check 2: Domain should be reasonably short (most legit domains are < 20 chars)
        if len(main_part) > 25:
            return False
        
        # Check 3: Should not have suspicious patterns in main domain
        for pattern in self.PHISHING_DOMAIN_PATTERNS:
            if re.search(pattern, main_part):
                return False
        
        # Check 4: Should not have too many hyphens (legit domains rarely have > 1)
        if main_part.count('-') > 1:
            return False
        
        # Check 5: Should not contain suspicious brand + suspicious word combo
        for brand in self.SUSPICIOUS_BRANDS[:7]:  # Top brands only
            if brand in main_part and main_part != brand:
                # 'paypal' in 'paypal-secure' is suspicious
                # 'paypal' in 'paypal' is fine (it IS paypal.com)
                return False
        
        # Check 6: No IP address pattern
        if re.match(r'^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$', domain):
            return False
        
        return True
    
    def _has_suspicious_signals(self, features: Dict[str, Any], url: str = None) -> bool:
        """Check if URL has any suspicious signals from rule-based detection."""
        score, signals = self._rule_based_detection(features, url)
        # If rule-based score is high, it's suspicious
        return score >= 0.3 or len(signals) >= 2
    
    def _rule_based_detection(self, features: Dict[str, Any], url: str = None) -> Tuple[float, list]:
        """Rule-based phishing detection as fallback."""
        score = 0.0
        signals = []
        
        # Check for suspicious brand impersonation in URL
        if url:
            url_lower = url.lower()
            domain_part = url_lower.split('/')[2] if '://' in url_lower else url_lower.split('/')[0]
            
            # Check for brand names in non-official domains
            for brand in self.SUSPICIOUS_BRANDS:
                if brand in domain_part:
                    # Check if it's not the official domain
                    official_domains = [f'{brand}.com', f'{brand}.org', f'{brand}.net', f'www.{brand}.com']
                    if not any(domain_part.endswith(od) for od in official_domains) and not domain_part.startswith(f'{brand}.'):
                        score += 0.35
                        signals.append(f"Suspicious brand impersonation: '{brand}' in non-official domain")
                        break
            
            # Check for suspicious TLDs
            for tld in self.SUSPICIOUS_TLDS:
                if domain_part.endswith(tld):
                    score += 0.20
                    signals.append(f"Suspicious TLD: {tld}")
                    break
            
            # Check for common phishing URL patterns
            phishing_patterns = ['verify-', 'secure-', 'login-', 'account-', 'update-', 'confirm-', '-secure', '-login', '-verify']
            for pattern in phishing_patterns:
                if pattern in domain_part:
                    score += 0.25
                    signals.append(f"Suspicious URL pattern: '{pattern}'")
                    break
        
        # URL shortener (high risk)
        if features.get('url_shortened', 0) == 1:
            score += 0.25
            signals.append("URL shortener detected")
        
        # IP address as domain (high risk)
        if features.get('domain_in_ip', 0) == 1:
            score += 0.30
            signals.append("IP address used as domain")
        
        # No SSL certificate (medium risk)
        if features.get('tls_ssl_certificate', -1) == 0:
            score += 0.15
            signals.append("No SSL certificate")
        
        # Many dots in URL (suspicious)
        dots = features.get('qty_dot_url', 0)
        if dots > 4:
            score += min(0.15, (dots - 4) * 0.03)
            signals.append(f"Excessive dots in URL ({dots})")
        
        # Many hyphens in domain (suspicious)
        hyphens = features.get('qty_hyphen_domain', 0)
        if hyphens > 2:
            score += min(0.10, hyphens * 0.03)
            signals.append(f"Multiple hyphens in domain ({hyphens})")
        
        # @ symbol in URL (high risk)
        if features.get('qty_at_url', 0) > 0:
            score += 0.25
            signals.append("@ symbol in URL (potential redirect)")
        
        # Very long URL
        url_length = features.get('length_url', 0)
        if url_length > 100:
            score += min(0.15, (url_length - 100) * 0.001)
            signals.append(f"Unusually long URL ({url_length} chars)")
        
        # Email in URL
        if features.get('email_in_url', 0) == 1:
            score += 0.10
            signals.append("Email address in URL")
        
        # Many redirects
        redirects = features.get('qty_redirects', -1)
        if redirects > 2:
            score += min(0.20, redirects * 0.05)
            signals.append(f"Multiple redirects ({redirects})")
        
        # Many parameters
        params = features.get('qty_params', 0)
        if params > 5:
            score += min(0.10, params * 0.02)
            signals.append(f"Many URL parameters ({params})")
        
        # Clamp score
        score = min(1.0, max(0.0, score))
        
        return score, signals
    
    def predict(self, features: Dict[str, Any], text_input: str = None) -> Dict[str, Any]:
        """
        Predict if a URL is phishing based on features.
        
        Args:
            features: Extracted URL features
            text_input: Original text input for context (URL or message)
            
        Returns:
            Dict with risk_score, classification, and signals
        """
        if self.model is not None and self.tokenizer is not None:
            return self._model_predict(features, text_input)
        else:
            return self._fallback_predict(features, text_input)
    
    def _model_predict(self, features: Dict[str, Any], text_input: str = None) -> Dict[str, Any]:
        """Predict using the fine-tuned DistilBERT model."""
        original_url = text_input
        
        # NORMALIZE URL to match training data format
        if text_input:
            text = self._normalize_url(text_input)
        else:
            # Fallback to feature-based text if no URL provided
            text = self._features_to_text(features)
        
        # Get rule-based signals first
        rule_score, signals = self._rule_based_detection(features, original_url)
        
        # Check if this is a simple, clean domain with no suspicious signals
        is_clean_domain = self._is_simple_clean_domain(original_url) if original_url else False
        has_suspicious_signals = rule_score >= 0.25 or len(signals) >= 2
        
        # Tokenize
        inputs = self.tokenizer(
            text,
            return_tensors="pt",
            padding='max_length',
            truncation=True,
            max_length=128
        )
        
        # Move to device
        if self.device == "cuda":
            inputs = {k: v.to(self.device) for k, v in inputs.items()}
        
        # Predict
        with torch.no_grad():
            outputs = self.model(**inputs)
            probs = torch.softmax(outputs.logits, dim=-1)
            model_phishing_prob = probs[0][1].item()
        
        # SMART COMBINATION LOGIC:
        # If it's a clean domain AND model is uncertain AND no suspicious signals -> SAFE
        # If it's a clean domain AND model says phishing BUT no suspicious signals -> Reduce score significantly
        # If there ARE suspicious signals -> Trust the higher score
        
        if is_clean_domain and not has_suspicious_signals:
            # Clean domain with no red flags - likely a false positive from model
            # Cap the score at 15% max for clean domains
            final_prob = min(model_phishing_prob * 0.15, 0.15)
            signals = ['✓ Clean domain structure, no suspicious patterns detected']
        elif is_clean_domain and has_suspicious_signals:
            # Clean domain structure but some signals - use weighted average
            final_prob = (model_phishing_prob * 0.6) + (rule_score * 0.4)
        elif not is_clean_domain and has_suspicious_signals:
            # Suspicious domain with signals - trust the detection
            final_prob = max(model_phishing_prob, rule_score)
        else:
            # Not a clean domain but no signals - use model with slight reduction
            final_prob = model_phishing_prob * 0.8
        
        return {
            'risk_score': int(final_prob * 100),
            'classification': self._get_classification(final_prob),
            'confidence': final_prob,
            'signals': signals if signals else ['No specific threats detected'],
            'debug': {
                'model_score': int(model_phishing_prob * 100),
                'rule_score': int(rule_score * 100),
                'is_clean_domain': is_clean_domain,
                'has_signals': has_suspicious_signals
            }
        }
    
    def _fallback_predict(self, features: Dict[str, Any], url: str = None) -> Dict[str, Any]:
        """Predict using rule-based fallback."""
        score, signals = self._rule_based_detection(features, url)
        
        # If it's a clean domain with no suspicious signals, reduce score
        if url and self._is_simple_clean_domain(url) and score < 0.25:
            score = score * 0.3  # Significantly reduce false positives
            signals = ['✓ Clean domain structure'] if not signals else signals
        
        return {
            'risk_score': int(score * 100),
            'classification': self._get_classification(score),
            'confidence': score,
            'signals': signals if signals else ['No specific threats detected'],
        }
    
    def _features_to_text(self, features: Dict[str, Any]) -> str:
        """Convert features to natural language for model input."""
        parts = []
        
        parts.append(f"URL length: {features.get('length_url', 0)}")
        parts.append(f"Domain length: {features.get('domain_length', 0)}")
        
        if features.get('qty_dot_url', 0) > 3:
            parts.append(f"Many dots in URL ({features.get('qty_dot_url')})")
        if features.get('qty_hyphen_url', 0) > 2:
            parts.append(f"Multiple hyphens ({features.get('qty_hyphen_url')})")
        if features.get('qty_at_url', 0) > 0:
            parts.append("Contains @ symbol")
        if features.get('domain_in_ip', 0) == 1:
            parts.append("Domain is IP address")
        if features.get('url_shortened', 0) == 1:
            parts.append("URL shortener detected")
        if features.get('tls_ssl_certificate', -1) == 0:
            parts.append("No SSL certificate")
        elif features.get('tls_ssl_certificate', -1) == 1:
            parts.append("Has SSL certificate")
        
        return "Analyze this URL: " + "; ".join(parts) + "."
    
    def _get_classification(self, probability: float) -> str:
        """Convert probability to classification label."""
        if probability < 0.3:
            return "safe"
        elif probability < 0.7:
            return "suspicious"
        else:
            return "phishing"


# Text analyzer for SMS/Email content
class TextAnalyzer:
    """Analyze text content for phishing indicators."""
    
    URGENCY_PATTERNS = [
        r'urgent', r'immediate', r'act now', r'limited time',
        r'expire', r'suspend', r'verify', r'confirm',
        r'within \d+ (hour|day|minute)', r'asap', r'important'
    ]
    
    THREAT_PATTERNS = [
        r'account.*(suspend|block|lock|terminat)',
        r'security.*(alert|warning|breach)',
        r'unauthori[sz]ed.*(access|activity|transaction)',
        r'unusual.*(activity|login|sign)',
        r'password.*(reset|change|expire)',
    ]
    
    REWARD_PATTERNS = [
        r'congratulation', r'winner', r'won', r'prize',
        r'lottery', r'selected', r'lucky', r'reward',
        r'\$[\d,]+', r'free', r'gift'
    ]
    
    CREDENTIAL_PATTERNS = [
        r'(enter|provide|confirm|verify).*(password|credential|ssn|social security)',
        r'(click|tap).*(link|here|below|button)',
        r'(log|sign).*(in|on)',
        r'update.*(information|payment|account)',
    ]
    
    def analyze(self, text: str) -> Dict[str, Any]:
        """Analyze text content for phishing indicators."""
        text_lower = text.lower()
        
        flags = []
        score = 0.0
        
        # Check urgency patterns
        urgency_count = sum(1 for p in self.URGENCY_PATTERNS if re.search(p, text_lower))
        if urgency_count > 0:
            score += min(0.25, urgency_count * 0.08)
            flags.append('urgency_language')
        
        # Check threat patterns
        threat_count = sum(1 for p in self.THREAT_PATTERNS if re.search(p, text_lower))
        if threat_count > 0:
            score += min(0.30, threat_count * 0.10)
            flags.append('threat_language')
        
        # Check reward patterns
        reward_count = sum(1 for p in self.REWARD_PATTERNS if re.search(p, text_lower))
        if reward_count > 0:
            score += min(0.20, reward_count * 0.07)
            flags.append('reward_bait')
        
        # Check credential request patterns
        cred_count = sum(1 for p in self.CREDENTIAL_PATTERNS if re.search(p, text_lower))
        if cred_count > 0:
            score += min(0.35, cred_count * 0.12)
            flags.append('credential_request')
        
        # Check for URLs in text
        url_pattern = r'https?://[^\s<>"{}|\\^`\[\]]+'
        urls = re.findall(url_pattern, text)
        if urls:
            flags.append('contains_urls')
            # Check for suspicious URL patterns
            for url in urls:
                if re.search(r'bit\.ly|tinyurl|t\.co|goo\.gl', url.lower()):
                    score += 0.15
                    flags.append('shortened_url')
                    break
        
        # Check for impersonation patterns
        impersonation_brands = [
            'paypal', 'amazon', 'netflix', 'apple', 'microsoft', 'google',
            'facebook', 'instagram', 'whatsapp', 'bank', 'chase', 'wells fargo'
        ]
        for brand in impersonation_brands:
            if brand in text_lower:
                # Check if it's in a suspicious context
                if re.search(rf'{brand}.*(verify|confirm|suspend|expire)', text_lower):
                    score += 0.15
                    flags.append('potential_impersonation')
                    break
        
        # Normalize score
        score = min(1.0, score)
        
        return {
            'score': score,
            'flags': flags,
            'urls_found': urls if urls else []
        }


# Global instances (lazy loaded)
_detector = None
_text_analyzer = None


def get_detector() -> PhishingDetector:
    """Get or create the phishing detector instance."""
    global _detector
    if _detector is None:
        _detector = PhishingDetector()
    return _detector


def get_text_analyzer() -> TextAnalyzer:
    """Get or create the text analyzer instance."""
    global _text_analyzer
    if _text_analyzer is None:
        _text_analyzer = TextAnalyzer()
    return _text_analyzer
