/**
 * Purchases Page
 * Shows payment history and billing information
 */

import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { 
  Receipt, 
  CreditCard, 
  Calendar, 
  Crown, 
  Star, 
  Sparkles,
  ArrowLeft,
  ExternalLink,
  CheckCircle,
  Clock,
  AlertCircle
} from 'lucide-react';
import { useAuth } from '@/lib/auth';

interface Payment {
  id: number;
  payment_id: string;
  subscription_id: string;
  amount: number;
  currency: string;
  status: string;
  plan: string;
  created_at: string;
}

export function Purchases() {
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loadingPayments, setLoadingPayments] = useState(true);

  // Redirect if not authenticated
  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      navigate('/');
    }
  }, [authLoading, isAuthenticated, navigate]);

  // Fetch payment history
  useEffect(() => {
    const fetchPayments = async () => {
      try {
        const token = localStorage.getItem('access_token');
        const response = await fetch('http://localhost:8000/api/payments/history', {
          headers: {
            'Authorization': `Bearer ${token}`,
          },
        });
        
        if (response.ok) {
          const data = await response.json();
          setPayments(data.payments || []);
        }
      } catch (error) {
        console.error('Failed to fetch payments:', error);
      } finally {
        setLoadingPayments(false);
      }
    };

    if (isAuthenticated) {
      fetchPayments();
    }
  }, [isAuthenticated]);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-cyber-black flex items-center justify-center">
        <div className="animate-pulse text-neon-teal">Loading...</div>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return null;
  }

  const tierLower = user.subscription_tier?.toLowerCase() || 'free';
  
  const tierConfig = {
    free: {
      label: 'Free',
      icon: Sparkles,
      gradient: 'from-gray-500/20 to-gray-600/20',
      borderColor: 'border-gray-500/30',
      textColor: 'text-gray-400',
      price: '$0',
    },
    basic: {
      label: 'Basic',
      icon: Star,
      gradient: 'from-blue-500/20 to-blue-600/20',
      borderColor: 'border-blue-500/30',
      textColor: 'text-blue-400',
      price: '$9.99',
    },
    premium: {
      label: 'Premium',
      icon: Crown,
      gradient: 'from-amber-500/20 to-amber-600/20',
      borderColor: 'border-amber-500/30',
      textColor: 'text-amber-400',
      price: '$29.99',
    },
  };

  const config = tierConfig[tierLower as keyof typeof tierConfig] || tierConfig.free;
  const TierIcon = config.icon;

  const getStatusIcon = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'succeeded':
      case 'completed':
      case 'paid':
        return <CheckCircle className="w-4 h-4 text-green-400" />;
      case 'pending':
      case 'processing':
        return <Clock className="w-4 h-4 text-amber-400" />;
      case 'failed':
      case 'cancelled':
        return <AlertCircle className="w-4 h-4 text-red-400" />;
      default:
        return <Clock className="w-4 h-4 text-gray-400" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'succeeded':
      case 'completed':
      case 'paid':
        return 'text-green-400 bg-green-400/10';
      case 'pending':
      case 'processing':
        return 'text-amber-400 bg-amber-400/10';
      case 'failed':
      case 'cancelled':
        return 'text-red-400 bg-red-400/10';
      default:
        return 'text-gray-400 bg-gray-400/10';
    }
  };

  return (
    <div className="min-h-screen bg-cyber-black pt-24 pb-12 px-4">
      <div className="max-w-4xl mx-auto">
        {/* Back Button */}
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-2 text-gray-400 hover:text-neon-teal transition-colors mb-6"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Dashboard
        </Link>

        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-white mb-2 flex items-center gap-3">
            <Receipt className="w-8 h-8 text-neon-teal" />
            Billing & Purchases
          </h1>
          <p className="text-gray-400">
            View your subscription details and payment history.
          </p>
        </div>

        {/* Current Subscription */}
        <div className={`bg-gradient-to-br ${config.gradient} border ${config.borderColor} rounded-xl p-6 mb-8`}>
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-4">
              <div className={`p-3 rounded-lg ${config.gradient.replace('from-', 'bg-').split(' ')[0]}`}>
                <TierIcon className={`w-8 h-8 ${config.textColor}`} />
              </div>
              <div>
                <h2 className="text-xl font-bold text-white capitalize">
                  {user.subscription_tier} Plan
                </h2>
                <p className="text-sm text-gray-400">
                  {user.subscription_status === 'active' ? 'Active subscription' : user.subscription_status}
                </p>
              </div>
            </div>
            <div className="text-right">
              <p className={`text-2xl font-bold ${config.textColor}`}>{config.price}</p>
              <p className="text-xs text-gray-500">/month</p>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-4 bg-cyber-black/30 rounded-lg">
            <div>
              <p className="text-xs text-gray-500 uppercase font-mono">Scan Limit</p>
              <p className="text-white font-medium">
                {user.scan_limit === -1 ? 'Unlimited' : `${user.scan_limit}/month`}
              </p>
            </div>
            <div>
              <p className="text-xs text-gray-500 uppercase font-mono">Used This Month</p>
              <p className="text-white font-medium">{user.scans_this_month || 0}</p>
            </div>
            <div>
              <p className="text-xs text-gray-500 uppercase font-mono">Status</p>
              <p className="text-green-400 font-medium capitalize">{user.subscription_status}</p>
            </div>
            <div>
              <p className="text-xs text-gray-500 uppercase font-mono">Member Since</p>
              <p className="text-white font-medium">
                {new Date(user.created_at).toLocaleDateString()}
              </p>
            </div>
          </div>

          {tierLower !== 'premium' && (
            <div className="mt-6 pt-6 border-t border-white/10">
              <Link
                to="/#pricing"
                className="inline-flex items-center gap-2 px-4 py-2 bg-neon-teal text-cyber-black font-medium rounded-lg hover:bg-neon-teal/90 transition-colors"
              >
                <Crown className="w-4 h-4" />
                Upgrade Plan
              </Link>
            </div>
          )}
        </div>

        {/* Payment History */}
        <div className="bg-cyber-dark/50 border border-cyber-light/20 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-cyber-light/20 flex items-center gap-3">
            <CreditCard className="w-5 h-5 text-neon-teal" />
            <h2 className="text-lg font-semibold text-white">Payment History</h2>
          </div>

          {loadingPayments ? (
            <div className="p-8 text-center text-gray-400">
              Loading payment history...
            </div>
          ) : payments.length === 0 ? (
            <div className="p-8 text-center">
              <Calendar className="w-12 h-12 text-gray-600 mx-auto mb-4" />
              <p className="text-gray-400 mb-2">No payments yet</p>
              <p className="text-sm text-gray-500">
                Your payment history will appear here after your first purchase.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-cyber-light/10">
              {payments.map((payment) => (
                <div key={payment.id} className="px-6 py-4 flex items-center justify-between hover:bg-cyber-light/5 transition-colors">
                  <div className="flex items-center gap-4">
                    {getStatusIcon(payment.status)}
                    <div>
                      <p className="text-sm text-white font-medium capitalize">
                        {payment.plan} Plan Subscription
                      </p>
                      <p className="text-xs text-gray-500">
                        {new Date(payment.created_at).toLocaleDateString('en-US', {
                          year: 'numeric',
                          month: 'long',
                          day: 'numeric'
                        })}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className={`px-2 py-1 text-xs font-medium rounded capitalize ${getStatusColor(payment.status)}`}>
                      {payment.status}
                    </span>
                    <span className="text-white font-medium">
                      ${(payment.amount / 100).toFixed(2)} {payment.currency?.toUpperCase()}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Manage Subscription */}
        <div className="mt-8 p-6 bg-cyber-dark/30 border border-cyber-light/20 rounded-xl">
          <h3 className="text-lg font-semibold text-white mb-2">Need Help?</h3>
          <p className="text-sm text-gray-400 mb-4">
            Contact our support team for billing questions or subscription changes.
          </p>
          <a
            href="mailto:support@frisk.app"
            className="inline-flex items-center gap-2 text-neon-teal hover:underline text-sm"
          >
            Contact Support
            <ExternalLink className="w-4 h-4" />
          </a>
        </div>
      </div>
    </div>
  );
}

export default Purchases;
