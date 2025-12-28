/**
 * Checkout Success Component
 * Shown after successful payment completion
 */

import { useEffect, useState } from 'react';
import { CheckCircle, ArrowRight, Loader2, Download, Chrome, Shield, ExternalLink } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/lib/auth';

export function CheckoutSuccess() {
  const { refreshUser, user, isAuthenticated, getAuthHeaders } = useAuth();
  const [loading, setLoading] = useState(true);
  const [confirmStatus, setConfirmStatus] = useState<string>('');

  useEffect(() => {
    const confirmAndRefresh = async () => {
      try {
        // First, try to confirm the subscription (fallback for webhooks)
        const token = localStorage.getItem('access_token');
        if (token) {
          const confirmResponse = await fetch('http://localhost:8000/api/confirm-subscription', {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${token}`,
              'Content-Type': 'application/json'
            }
          });
          
          if (confirmResponse.ok) {
            const confirmData = await confirmResponse.json();
            console.log('Subscription confirmation:', confirmData);
            setConfirmStatus(confirmData.status);
          }
        }
        
        // Then refresh user data
        await refreshUser();
      } catch (error) {
        console.error('Error confirming subscription:', error);
      } finally {
        setLoading(false);
      }
    };
    
    confirmAndRefresh();
    
    // Poll for subscription update in case webhook arrives later
    const pollInterval = setInterval(async () => {
      await refreshUser();
    }, 3000);
    
    // Stop polling after 15 seconds
    setTimeout(() => {
      clearInterval(pollInterval);
    }, 15000);
    
    return () => clearInterval(pollInterval);
  }, []);

  return (
    <div className="min-h-screen bg-cyber-black flex items-center justify-center px-4">
      <div className="max-w-lg w-full text-center">
        {loading ? (
          <div className="flex flex-col items-center gap-4">
            <Loader2 className="w-12 h-12 text-neon-teal animate-spin" />
            <p className="text-gray-400">Confirming your subscription...</p>
          </div>
        ) : (
          <>
            {/* Success Icon */}
            <div className="mb-8">
              <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-green-500/20 mb-4">
                <CheckCircle className="w-12 h-12 text-green-500" />
              </div>
            </div>

            {/* Title */}
            <h1 className="text-3xl font-bold text-white mb-4">
              Payment Successful!
            </h1>

            {/* Message */}
            <p className="text-gray-400 mb-6">
              Thank you for subscribing to Frisk{' '}
              <span className="text-neon-teal font-semibold capitalize">
                {user?.subscription_tier || 'Premium'}
              </span>
              . Your account has been upgraded and you now have access to all features.
            </p>

            {/* Subscription Info */}
            {isAuthenticated && user && (
              <div className="bg-cyber-dark/50 border border-cyber-light/20 rounded-lg p-4 mb-8">
                <div className="flex justify-between items-center text-sm">
                  <span className="text-gray-400">Plan</span>
                  <span className="text-white capitalize">{user.subscription_tier}</span>
                </div>
                <div className="flex justify-between items-center text-sm mt-2">
                  <span className="text-gray-400">Scan Limit</span>
                  <span className="text-white">
                    {user.scan_limit === -1 ? 'Unlimited' : `${user.scan_limit}/month`}
                  </span>
                </div>
              </div>
            )}

            {/* Extension Download Section */}
            <div className="bg-gradient-to-r from-neon-teal/10 to-cyber-purple/10 border border-neon-teal/30 rounded-xl p-6 mb-8">
              <div className="flex items-center justify-center gap-2 mb-4">
                <Shield className="w-6 h-6 text-neon-teal" />
                <h3 className="text-lg font-semibold text-white">Get the Browser Extension</h3>
              </div>
              <p className="text-gray-400 text-sm mb-6">
                Install the Frisk browser extension for real-time phishing protection while you browse.
              </p>
              
              <div className="flex flex-col sm:flex-row gap-3 justify-center">
                {/* Chrome Extension Download */}
                <a
                  href="/extension/frisk-extension.crx"
                  download
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 bg-neon-teal text-cyber-black font-semibold rounded-lg hover:bg-neon-teal/90 transition-colors"
                >
                  <Download className="w-5 h-5" />
                  Download Extension
                </a>
                
                {/* Chrome Web Store Link */}
                <a
                  href="https://chrome.google.com/webstore"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 bg-cyber-dark border border-cyber-light/30 text-white font-medium rounded-lg hover:bg-cyber-light/10 transition-colors"
                >
                  <Chrome className="w-5 h-5" />
                  Chrome Web Store
                  <ExternalLink className="w-4 h-4" />
                </a>
              </div>
              
              <p className="text-xs text-gray-500 mt-4">
                Works with Chrome, Edge, Brave, and other Chromium browsers
              </p>
            </div>

            {/* CTA Buttons */}
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Link
                to="/"
                className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-neon-teal text-cyber-black font-semibold rounded-lg hover:bg-neon-teal/90 transition-colors"
              >
                Start Scanning
                <ArrowRight className="w-4 h-4" />
              </Link>
              
              <Link
                to="/dashboard"
                className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-cyber-dark border border-cyber-light/30 text-white font-medium rounded-lg hover:bg-cyber-light/10 transition-colors"
              >
                Go to Dashboard
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default CheckoutSuccess;
