/**
 * Dashboard Page
 * User dashboard with subscription info, quick actions, and stats
 */

import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { 
  Activity, 
  Scan, 
  Download, 
  Crown, 
  Star, 
  Sparkles,
  AlertTriangle,
  CheckCircle,
  ArrowRight,
  BarChart3,
  Clock,
  Zap,
  Receipt
} from 'lucide-react';
import { useAuth } from '@/lib/auth';

interface ScanHistory {
  id: number;
  url: string;
  classification: string;
  risk_score: number;
  timestamp: string;
}

export function Dashboard() {
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [scanHistory, setScanHistory] = useState<ScanHistory[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);

  // Redirect if not authenticated
  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      navigate('/');
    }
  }, [authLoading, isAuthenticated, navigate]);

  // Fetch scan history
  useEffect(() => {
    const fetchHistory = async () => {
      try {
        const token = localStorage.getItem('access_token');
        const response = await fetch('http://localhost:8000/api/scans/history?limit=5', {
          headers: {
            'Authorization': `Bearer ${token}`,
          },
        });
        
        if (response.ok) {
          const data = await response.json();
          setScanHistory(data.scans || []);
        }
      } catch (error) {
        console.error('Failed to fetch scan history:', error);
      } finally {
        setLoadingHistory(false);
      }
    };

    if (isAuthenticated) {
      fetchHistory();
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
    },
    basic: {
      label: 'Basic',
      icon: Star,
      gradient: 'from-blue-500/20 to-blue-600/20',
      borderColor: 'border-blue-500/30',
      textColor: 'text-blue-400',
    },
    premium: {
      label: 'Premium',
      icon: Crown,
      gradient: 'from-amber-500/20 to-amber-600/20',
      borderColor: 'border-amber-500/30',
      textColor: 'text-amber-400',
    },
  };

  const config = tierConfig[tierLower as keyof typeof tierConfig] || tierConfig.free;
  const TierIcon = config.icon;

  const scansUsed = user.scans_this_month || 0;
  const scanLimit = user.scan_limit || 5;
  const scansRemaining = scanLimit === -1 ? 'Unlimited' : Math.max(0, scanLimit - scansUsed);
  const scanPercentage = scanLimit === -1 ? 0 : Math.min(100, (scansUsed / scanLimit) * 100);

  return (
    <div className="min-h-screen bg-cyber-black pt-24 pb-12 px-4">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-white mb-2">
            Welcome back, {user.full_name || user.email.split('@')[0]}!
          </h1>
          <p className="text-gray-400">
            Manage your subscription, view scan history, and access quick actions.
          </p>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {/* Subscription Card */}
          <div className={`bg-gradient-to-br ${config.gradient} border ${config.borderColor} rounded-xl p-6`}>
            <div className="flex items-center justify-between mb-4">
              <span className="text-gray-400 text-sm font-mono uppercase">Current Plan</span>
              <TierIcon className={`w-5 h-5 ${config.textColor}`} />
            </div>
            <p className={`text-2xl font-bold ${config.textColor} capitalize`}>
              {user.subscription_tier}
            </p>
            <p className="text-xs text-gray-500 mt-1">
              {user.subscription_status === 'active' ? 'Active' : user.subscription_status}
            </p>
          </div>

          {/* Scans Used Card */}
          <div className="bg-cyber-dark/50 border border-cyber-light/20 rounded-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <span className="text-gray-400 text-sm font-mono uppercase">Scans Used</span>
              <Scan className="w-5 h-5 text-neon-teal" />
            </div>
            <p className="text-2xl font-bold text-white">
              {scansUsed} / {scanLimit === -1 ? '∞' : scanLimit}
            </p>
            <div className="mt-2 h-2 bg-cyber-black rounded-full overflow-hidden">
              <div 
                className="h-full bg-neon-teal transition-all duration-300"
                style={{ width: `${scanLimit === -1 ? 100 : scanPercentage}%` }}
              />
            </div>
          </div>

          {/* Remaining Scans Card */}
          <div className="bg-cyber-dark/50 border border-cyber-light/20 rounded-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <span className="text-gray-400 text-sm font-mono uppercase">Remaining</span>
              <Zap className="w-5 h-5 text-cyber-purple" />
            </div>
            <p className="text-2xl font-bold text-white">
              {typeof scansRemaining === 'number' ? scansRemaining : scansRemaining}
            </p>
            <p className="text-xs text-gray-500 mt-1">scans this month</p>
          </div>

          {/* Detection Rate Card */}
          <div className="bg-cyber-dark/50 border border-cyber-light/20 rounded-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <span className="text-gray-400 text-sm font-mono uppercase">Detection Rate</span>
              <BarChart3 className="w-5 h-5 text-green-400" />
            </div>
            <p className="text-2xl font-bold text-green-400">99.2%</p>
            <p className="text-xs text-gray-500 mt-1">accuracy</p>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
          {/* Scan Now Card */}
          <Link
            to="/#scanner"
            className="group bg-gradient-to-br from-neon-teal/10 to-cyber-purple/10 border border-neon-teal/30 rounded-xl p-6 hover:border-neon-teal/50 transition-all"
          >
            <div className="flex items-center gap-4 mb-4">
              <div className="p-3 bg-neon-teal/20 rounded-lg">
                <Scan className="w-6 h-6 text-neon-teal" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-white">Scan URL</h3>
                <p className="text-sm text-gray-400">Analyze any URL for threats</p>
              </div>
            </div>
            <div className="flex items-center text-neon-teal text-sm font-medium">
              Start Scanning
              <ArrowRight className="w-4 h-4 ml-2 group-hover:translate-x-1 transition-transform" />
            </div>
          </Link>

          {/* Download Extension Card */}
          <a
            href="/extension/frisk-extension.crx"
            download
            className="group bg-cyber-dark/50 border border-cyber-light/20 rounded-xl p-6 hover:border-cyber-purple/50 transition-all"
          >
            <div className="flex items-center gap-4 mb-4">
              <div className="p-3 bg-cyber-purple/20 rounded-lg">
                <Download className="w-6 h-6 text-cyber-purple" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-white">Browser Extension</h3>
                <p className="text-sm text-gray-400">Real-time protection</p>
              </div>
            </div>
            <div className="flex items-center text-cyber-purple text-sm font-medium">
              Download Now
              <ArrowRight className="w-4 h-4 ml-2 group-hover:translate-x-1 transition-transform" />
            </div>
          </a>

          {/* Upgrade Card (only show if not premium) */}
          {tierLower !== 'premium' && (
            <Link
              to="/#pricing"
              className="group bg-gradient-to-br from-amber-500/10 to-amber-600/10 border border-amber-500/30 rounded-xl p-6 hover:border-amber-500/50 transition-all"
            >
              <div className="flex items-center gap-4 mb-4">
                <div className="p-3 bg-amber-500/20 rounded-lg">
                  <Crown className="w-6 h-6 text-amber-400" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-white">Upgrade Plan</h3>
                  <p className="text-sm text-gray-400">Unlock unlimited scans</p>
                </div>
              </div>
              <div className="flex items-center text-amber-400 text-sm font-medium">
                View Plans
                <ArrowRight className="w-4 h-4 ml-2 group-hover:translate-x-1 transition-transform" />
              </div>
            </Link>
          )}

          {/* Billing Link for premium users */}
          {tierLower === 'premium' && (
            <Link
              to="/purchases"
              className="group bg-cyber-dark/50 border border-cyber-light/20 rounded-xl p-6 hover:border-neon-teal/50 transition-all"
            >
              <div className="flex items-center gap-4 mb-4">
                <div className="p-3 bg-neon-teal/20 rounded-lg">
                  <Receipt className="w-6 h-6 text-neon-teal" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-white">Billing</h3>
                  <p className="text-sm text-gray-400">View payment history</p>
                </div>
              </div>
              <div className="flex items-center text-neon-teal text-sm font-medium">
                View Purchases
                <ArrowRight className="w-4 h-4 ml-2 group-hover:translate-x-1 transition-transform" />
              </div>
            </Link>
          )}
        </div>

        {/* Recent Scans */}
        <div className="bg-cyber-dark/50 border border-cyber-light/20 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-cyber-light/20 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Clock className="w-5 h-5 text-neon-teal" />
              <h2 className="text-lg font-semibold text-white">Recent Scans</h2>
            </div>
            <Link to="/scanner" className="text-sm text-neon-teal hover:underline">
              View All
            </Link>
          </div>

          {loadingHistory ? (
            <div className="p-8 text-center text-gray-400">
              Loading scan history...
            </div>
          ) : scanHistory.length === 0 ? (
            <div className="p-8 text-center">
              <Activity className="w-12 h-12 text-gray-600 mx-auto mb-4" />
              <p className="text-gray-400 mb-4">No scans yet</p>
              <Link
                to="/#scanner"
                className="inline-flex items-center gap-2 px-4 py-2 bg-neon-teal text-cyber-black font-medium rounded-lg hover:bg-neon-teal/90 transition-colors"
              >
                Start Your First Scan
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-cyber-light/10">
              {scanHistory.map((scan) => (
                <div key={scan.id} className="px-6 py-4 flex items-center justify-between hover:bg-cyber-light/5 transition-colors">
                  <div className="flex items-center gap-4">
                    {scan.classification === 'phishing' ? (
                      <AlertTriangle className="w-5 h-5 text-red-400" />
                    ) : scan.classification === 'suspicious' ? (
                      <AlertTriangle className="w-5 h-5 text-amber-400" />
                    ) : (
                      <CheckCircle className="w-5 h-5 text-green-400" />
                    )}
                    <div>
                      <p className="text-sm text-white truncate max-w-md">
                        {scan.url}
                      </p>
                      <p className="text-xs text-gray-500">
                        {new Date(scan.timestamp).toLocaleString()}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className={`text-sm font-medium capitalize ${
                      scan.classification === 'phishing' ? 'text-red-400' :
                      scan.classification === 'suspicious' ? 'text-amber-400' :
                      'text-green-400'
                    }`}>
                      {scan.classification}
                    </span>
                    <span className="text-xs text-gray-500 font-mono">
                      {scan.risk_score}% risk
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default Dashboard;
