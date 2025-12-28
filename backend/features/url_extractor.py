"""
URL Feature Extractor for Phishing Detection
Extracts 111 features matching the dataset_full.csv columns
"""

import re
from urllib.parse import urlparse, parse_qs
from typing import Dict, Any
import tldextract
import socket
import ssl
import dns.resolver
from datetime import datetime

class URLFeatureExtractor:
    """Extract features from URLs for phishing detection."""
    
    # Special characters to count
    SPECIAL_CHARS = {
        'dot': '.', 'hyphen': '-', 'underline': '_', 'slash': '/',
        'questionmark': '?', 'equal': '=', 'at': '@', 'and': '&',
        'exclamation': '!', 'space': ' ', 'tilde': '~', 'comma': ',',
        'plus': '+', 'asterisk': '*', 'hashtag': '#', 'dollar': '$',
        'percent': '%'
    }
    
    VOWELS = set('aeiouAEIOU')
    
    def __init__(self):
        self.dns_resolver = dns.resolver.Resolver()
        self.dns_resolver.timeout = 2
        self.dns_resolver.lifetime = 2
    
    def extract_all_features(self, url: str) -> Dict[str, Any]:
        """Extract all 111 features from a URL."""
        try:
            parsed = urlparse(url if '://' in url else f'http://{url}')
            extracted = tldextract.extract(url)
            
            domain = extracted.domain + '.' + extracted.suffix if extracted.suffix else extracted.domain
            directory = '/'.join(parsed.path.split('/')[:-1]) if parsed.path else ''
            filename = parsed.path.split('/')[-1] if parsed.path else ''
            params = parsed.query
            
            features = {}
            
            # URL-level features
            features.update(self._extract_char_counts(url, 'url'))
            features['qty_tld_url'] = url.count(extracted.suffix) if extracted.suffix else 0
            features['length_url'] = len(url)
            
            # Domain-level features
            features.update(self._extract_char_counts(domain, 'domain'))
            features['qty_vowels_domain'] = sum(1 for c in domain if c in self.VOWELS)
            features['domain_length'] = len(domain)
            features['domain_in_ip'] = 1 if self._is_ip(extracted.domain) else 0
            features['server_client_domain'] = 1 if 'server' in domain.lower() or 'client' in domain.lower() else 0
            
            # Directory-level features
            features.update(self._extract_char_counts(directory, 'directory'))
            features['directory_length'] = len(directory)
            
            # File-level features  
            features.update(self._extract_char_counts(filename, 'file'))
            features['file_length'] = len(filename)
            
            # Parameter-level features
            features.update(self._extract_char_counts(params, 'params'))
            features['params_length'] = len(params)
            features['qty_params'] = len(parse_qs(params))
            features['tld_present_params'] = 1 if extracted.suffix and extracted.suffix in params else 0
            
            # Email in URL
            features['email_in_url'] = 1 if re.search(r'[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}', url) else 0
            
            # Network features (with safe defaults)
            network_features = self._extract_network_features(domain, url)
            features.update(network_features)
            
            return features
            
        except Exception as e:
            print(f"Error extracting features: {e}")
            return self._get_default_features()
    
    def _extract_char_counts(self, text: str, suffix: str) -> Dict[str, int]:
        """Count special characters in text."""
        counts = {}
        for name, char in self.SPECIAL_CHARS.items():
            counts[f'qty_{name}_{suffix}'] = text.count(char)
        return counts
    
    def _is_ip(self, domain: str) -> bool:
        """Check if domain is an IP address."""
        try:
            socket.inet_aton(domain)
            return True
        except:
            return False
    
    def _extract_network_features(self, domain: str, url: str) -> Dict[str, Any]:
        """Extract network-related features with safe defaults."""
        # URL shortener domains - check exact match or subdomain only
        url_shorteners = ['bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'ow.ly', 'is.gd', 'buff.ly', 
                         'cutt.ly', 'rb.gy', 'shorturl.at', 'tiny.cc', 'short.io']
        domain_lower = domain.lower()
        is_shortened = any(
            domain_lower == shortener or domain_lower.endswith('.' + shortener)
            for shortener in url_shorteners
        )
        
        features = {
            'time_response': -1,
            'domain_spf': -1,
            'asn_ip': -1,
            'time_domain_activation': -1,
            'time_domain_expiration': -1,
            'qty_ip_resolved': -1,
            'qty_nameservers': -1,
            'qty_mx_servers': -1,
            'ttl_hostname': -1,
            'tls_ssl_certificate': -1,
            'qty_redirects': -1,
            'url_google_index': -1,
            'domain_google_index': -1,
            'url_shortened': 1 if is_shortened else 0
        }
        
        # Try to get DNS info
        try:
            # Get nameservers
            ns_records = self.dns_resolver.resolve(domain, 'NS')
            features['qty_nameservers'] = len(list(ns_records))
        except:
            pass
        
        try:
            # Get MX records
            mx_records = self.dns_resolver.resolve(domain, 'MX')
            features['qty_mx_servers'] = len(list(mx_records))
        except:
            pass
        
        try:
            # Get A records (IPs)
            a_records = self.dns_resolver.resolve(domain, 'A')
            features['qty_ip_resolved'] = len(list(a_records))
        except:
            pass
        
        try:
            # Check SSL certificate
            context = ssl.create_default_context()
            with socket.create_connection((domain, 443), timeout=2) as sock:
                with context.wrap_socket(sock, server_hostname=domain) as ssock:
                    cert = ssock.getpeercert()
                    features['tls_ssl_certificate'] = 1 if cert else 0
        except:
            features['tls_ssl_certificate'] = 0
        
        return features
    
    def _get_default_features(self) -> Dict[str, Any]:
        """Return default feature values when extraction fails."""
        features = {}
        
        # URL features
        for char in self.SPECIAL_CHARS.keys():
            features[f'qty_{char}_url'] = 0
        features['qty_tld_url'] = 0
        features['length_url'] = 0
        
        # Domain features
        for char in self.SPECIAL_CHARS.keys():
            features[f'qty_{char}_domain'] = 0
        features['qty_vowels_domain'] = 0
        features['domain_length'] = 0
        features['domain_in_ip'] = 0
        features['server_client_domain'] = 0
        
        # Directory features
        for char in self.SPECIAL_CHARS.keys():
            features[f'qty_{char}_directory'] = 0
        features['directory_length'] = 0
        
        # File features
        for char in self.SPECIAL_CHARS.keys():
            features[f'qty_{char}_file'] = 0
        features['file_length'] = 0
        
        # Params features
        for char in self.SPECIAL_CHARS.keys():
            features[f'qty_{char}_params'] = 0
        features['params_length'] = 0
        features['qty_params'] = 0
        features['tld_present_params'] = 0
        
        # Other features
        features['email_in_url'] = 0
        features['time_response'] = -1
        features['domain_spf'] = -1
        features['asn_ip'] = -1
        features['time_domain_activation'] = -1
        features['time_domain_expiration'] = -1
        features['qty_ip_resolved'] = -1
        features['qty_nameservers'] = -1
        features['qty_mx_servers'] = -1
        features['ttl_hostname'] = -1
        features['tls_ssl_certificate'] = -1
        features['qty_redirects'] = -1
        features['url_google_index'] = -1
        features['domain_google_index'] = -1
        features['url_shortened'] = 0
        
        return features


def get_feature_names() -> list:
    """Return the list of all feature names in order."""
    feature_names = []
    
    # URL features
    for char in ['dot', 'hyphen', 'underline', 'slash', 'questionmark', 'equal', 
                 'at', 'and', 'exclamation', 'space', 'tilde', 'comma', 'plus',
                 'asterisk', 'hashtag', 'dollar', 'percent']:
        feature_names.append(f'qty_{char}_url')
    feature_names.extend(['qty_tld_url', 'length_url'])
    
    # Domain features
    for char in ['dot', 'hyphen', 'underline', 'slash', 'questionmark', 'equal',
                 'at', 'and', 'exclamation', 'space', 'tilde', 'comma', 'plus',
                 'asterisk', 'hashtag', 'dollar', 'percent']:
        feature_names.append(f'qty_{char}_domain')
    feature_names.extend(['qty_vowels_domain', 'domain_length', 'domain_in_ip', 'server_client_domain'])
    
    # Directory features
    for char in ['dot', 'hyphen', 'underline', 'slash', 'questionmark', 'equal',
                 'at', 'and', 'exclamation', 'space', 'tilde', 'comma', 'plus',
                 'asterisk', 'hashtag', 'dollar', 'percent']:
        feature_names.append(f'qty_{char}_directory')
    feature_names.append('directory_length')
    
    # File features
    for char in ['dot', 'hyphen', 'underline', 'slash', 'questionmark', 'equal',
                 'at', 'and', 'exclamation', 'space', 'tilde', 'comma', 'plus',
                 'asterisk', 'hashtag', 'dollar', 'percent']:
        feature_names.append(f'qty_{char}_file')
    feature_names.append('file_length')
    
    # Params features
    for char in ['dot', 'hyphen', 'underline', 'slash', 'questionmark', 'equal',
                 'at', 'and', 'exclamation', 'space', 'tilde', 'comma', 'plus',
                 'asterisk', 'hashtag', 'dollar', 'percent']:
        feature_names.append(f'qty_{char}_params')
    feature_names.extend(['params_length', 'qty_params', 'tld_present_params'])
    
    # Other features
    feature_names.extend([
        'email_in_url', 'time_response', 'domain_spf', 'asn_ip',
        'time_domain_activation', 'time_domain_expiration', 'qty_ip_resolved',
        'qty_nameservers', 'qty_mx_servers', 'ttl_hostname', 'tls_ssl_certificate',
        'qty_redirects', 'url_google_index', 'domain_google_index', 'url_shortened'
    ])
    
    return feature_names


if __name__ == "__main__":
    # Test the extractor
    extractor = URLFeatureExtractor()
    test_urls = [
        "https://www.google.com/search?q=test",
        "http://192.168.1.1/admin/login.php",
        "https://paypa1-secure-login.com/verify?id=12345",
        "https://bit.ly/3xyz123"
    ]
    
    for url in test_urls:
        print(f"\n{'='*60}")
        print(f"URL: {url}")
        features = extractor.extract_all_features(url)
        print(f"Features extracted: {len(features)}")
        print(f"URL length: {features.get('length_url')}")
        print(f"Domain length: {features.get('domain_length')}")
        print(f"Is shortened: {features.get('url_shortened')}")
        print(f"SSL: {features.get('tls_ssl_certificate')}")
