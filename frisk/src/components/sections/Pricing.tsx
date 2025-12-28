/**
 * Pricing Component - Subscription Plans
 */

import { useState, useEffect } from 'react';
import { Check, Zap, Shield, Crown, Loader2 } from 'lucide-react';
import { useAuth } from '@/lib/auth';

interface Plan {
  id: string;
  name: string;
  price: number;
  currency: string;
  interval: string;
  features: string[];
  scan_limit: number;
  popular: boolean;
}

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

// Fallback plans in case API is unavailable
const FALLBACK_PLANS: Plan[] = [
  {
    id: "free",
    name: "Free",
    price: 0,
    currency: "USD",
    interval: "month",
    features: [
      "50 scans per month",
      "URL analysis",
      "Basic threat detection",
      "Browser extension",
    ],
    scan_limit: 50,
    popular: false
  },
  {
    id: "basic",
    name: "Basic",
    price: 999,
    currency: "USD",
    interval: "month",
    features: [
      "500 scans per month",
      "URL & content analysis",
      "AI-powered detection",
      "Email scanning",
      "Priority support",
      "Scan history",
    ],
    scan_limit: 500,
    popular: true
  },
  {
    id: "premium",
    name: "Premium",
    price: 1999,
    currency: "USD",
    interval: "month",
    features: [
      "Unlimited scans",
      "All Basic features",
      "Real-time monitoring",
      "API access",
      "Advanced analytics",
      "Team collaboration",
      "Custom integrations",
      "Dedicated support",
    ],
    scan_limit: -1,
    popular: false
  }
];

export function Pricing() {
  const { user, isAuthenticated, getAuthHeaders } = useAuth();
  const [plans, setPlans] = useState<Plan[]>(FALLBACK_PLANS);
  const [loading, setLoading] = useState(true);
  const [checkoutLoading, setCheckoutLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchPlans();
  }, []);

  const fetchPlans = async () => {
    try {
      const response = await fetch(`${API_URL}/api/plans`);
      if (response.ok) {
        const data = await response.json();
        if (data && data.length > 0) {
          setPlans(data);
        }
      }
    } catch (err) {
      console.error('Failed to fetch plans, using fallback:', err);
      // Keep fallback plans
    } finally {
      setLoading(false);
    }
  };

  const handleSubscribe = async (planId: string) => {
    if (!isAuthenticated) {
      setError('Please log in to subscribe');
      return;
    }

    if (planId === 'free') {
      return; // Free plan, no action needed
    }

    setCheckoutLoading(planId);
    setError(null);

    try {
      const response = await fetch(`${API_URL}/api/checkout`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeaders(),
        },
        body: JSON.stringify({ plan: planId }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.detail || 'Failed to create checkout');
      }

      const data = await response.json();
      
      // Redirect to checkout
      window.location.href = data.checkout_url;
    } catch (err: any) {
      setError(err.message || 'Failed to start checkout');
    } finally {
      setCheckoutLoading(null);
    }
  };

  const getPlanIcon = (planId: string) => {
    switch (planId) {
      case 'free':
        return <Shield className="w-8 h-8" />;
      case 'basic':
        return <Zap className="w-8 h-8" />;
      case 'premium':
        return <Crown className="w-8 h-8" />;
      default:
        return <Shield className="w-8 h-8" />;
    }
  };

  const formatPrice = (price: number) => {
    return (price / 100).toFixed(2);
  };

  const isCurrentPlan = (planId: string) => {
    return user?.subscription_tier === planId;
  };

  if (loading) {
    return (
      <section id="pricing" className="py-24 px-4 bg-gradient-to-b from-cyber-black to-cyber-dark">
        <div className="max-w-7xl mx-auto flex justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-neon-teal" />
        </div>
      </section>
    );
  }

  return (
    <section id="pricing" className="py-24 px-4 bg-gradient-to-b from-cyber-black to-cyber-dark">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="text-center mb-16">
          <h2 className="text-4xl md:text-5xl font-grotesk font-bold text-white mb-4">
            Choose Your <span className="text-neon-teal">Protection</span> Level
          </h2>
          <p className="text-gray-400 text-lg max-w-2xl mx-auto">
            From casual browsing to enterprise security, we've got you covered.
            Start free and upgrade when you need more.
          </p>
        </div>

        {/* Error Message */}
        {error && (
          <div className="max-w-md mx-auto mb-8 p-4 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400 text-center">
            {error}
          </div>
        )}

        {/* Plans Grid */}
        <div className="grid md:grid-cols-3 gap-8 max-w-6xl mx-auto">
          {plans.map((plan) => (
            <div
              key={plan.id}
              className={`relative rounded-2xl p-8 transition-all duration-300 ${
                plan.popular
                  ? 'bg-gradient-to-b from-neon-teal/20 to-cyber-dark border-2 border-neon-teal shadow-lg shadow-neon-teal/20 scale-105'
                  : 'bg-cyber-dark/50 border border-cyber-light/20 hover:border-neon-teal/50'
              }`}
            >
              {/* Popular Badge */}
              {plan.popular && (
                <div className="absolute -top-4 left-1/2 -translate-x-1/2 px-4 py-1 bg-neon-teal text-cyber-black text-sm font-bold rounded-full">
                  Most Popular
                </div>
              )}

              {/* Plan Icon & Name */}
              <div className={`mb-6 ${plan.popular ? 'text-neon-teal' : 'text-gray-400'}`}>
                {getPlanIcon(plan.id)}
              </div>
              <h3 className="text-2xl font-bold text-white mb-2">{plan.name}</h3>

              {/* Price */}
              <div className="mb-6">
                {plan.price === 0 ? (
                  <div className="text-4xl font-bold text-white">Free</div>
                ) : (
                  <div className="flex items-baseline gap-1">
                    <span className="text-4xl font-bold text-white">
                      ${formatPrice(plan.price)}
                    </span>
                    <span className="text-gray-400">/{plan.interval}</span>
                  </div>
                )}
              </div>

              {/* Scan Limit */}
              <div className="mb-6 text-sm text-gray-400">
                {plan.scan_limit === -1 ? (
                  <span className="text-neon-teal font-semibold">Unlimited scans</span>
                ) : (
                  <span>{plan.scan_limit} scans/month</span>
                )}
              </div>

              {/* Features */}
              <ul className="space-y-3 mb-8">
                {plan.features.map((feature, idx) => (
                  <li key={idx} className="flex items-start gap-3 text-gray-300">
                    <Check className={`w-5 h-5 flex-shrink-0 mt-0.5 ${
                      plan.popular ? 'text-neon-teal' : 'text-green-500'
                    }`} />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>

              {/* CTA Button */}
              <button
                onClick={() => handleSubscribe(plan.id)}
                disabled={checkoutLoading === plan.id || isCurrentPlan(plan.id)}
                className={`w-full py-3 px-6 rounded-lg font-semibold transition-all duration-200 ${
                  isCurrentPlan(plan.id)
                    ? 'bg-green-500/20 text-green-400 border border-green-500/30 cursor-default'
                    : plan.popular
                    ? 'bg-neon-teal text-cyber-black hover:bg-neon-teal/90'
                    : plan.id === 'free'
                    ? 'bg-cyber-light/10 text-white border border-cyber-light/30 hover:bg-cyber-light/20'
                    : 'bg-white/10 text-white border border-white/20 hover:bg-white/20'
                } disabled:opacity-50 disabled:cursor-not-allowed`}
              >
                {checkoutLoading === plan.id ? (
                  <span className="flex items-center justify-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Processing...
                  </span>
                ) : isCurrentPlan(plan.id) ? (
                  'Current Plan'
                ) : plan.id === 'free' ? (
                  'Get Started'
                ) : (
                  'Subscribe Now'
                )}
              </button>
            </div>
          ))}
        </div>

        {/* Footer Note */}
        <p className="text-center text-gray-500 text-sm mt-12">
          All plans include our browser extension. Cancel anytime.
          <br />
          Payments securely processed by Dodo Payments.
        </p>
      </div>
    </section>
  );
}

export default Pricing;
