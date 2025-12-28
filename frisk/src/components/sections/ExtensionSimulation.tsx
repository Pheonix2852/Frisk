import { useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import {
  Mail,
  Shield,
  AlertTriangle,
  X,
  CheckCircle,
  ExternalLink,
  User,
  Clock,
  Paperclip,
} from 'lucide-react';
import { Button, Card, CardContent } from '@/components/ui';

export function ExtensionSimulation() {
  const sectionRef = useRef<HTMLElement>(null);
  const [showWarning, setShowWarning] = useState(true);
  const [emailIndex, setEmailIndex] = useState(0);

  const emails = [
    {
      id: 1,
      from: 'security@paypa1-verify.com',
      fromDisplay: 'PayPal Security Team',
      subject: '⚠️ Action Required: Verify Your Account Immediately',
      time: '2 min ago',
      preview:
        'We have detected suspicious activity on your account. Please verify your identity within 24 hours to avoid account suspension...',
      isPhishing: true,
      riskScore: 94,
      threats: ['Spoofed domain', 'Urgency tactics', 'Credential harvesting link'],
    },
    {
      id: 2,
      from: 'noreply@github.com',
      fromDisplay: 'GitHub',
      subject: 'Your weekly digest from GitHub',
      time: '1 hour ago',
      preview:
        'Here is your weekly summary of activity across your repositories. You have 3 new stars and 2 pull requests waiting for review...',
      isPhishing: false,
      riskScore: 8,
      threats: [],
    },
    {
      id: 3,
      from: 'winner@prize-lottery.xyz',
      fromDisplay: 'International Prize Committee',
      subject: '🎉 Congratulations! You have won $1,000,000',
      time: '3 hours ago',
      preview:
        'You have been selected as the winner of our annual lottery. Click here to claim your prize before it expires in 48 hours...',
      isPhishing: true,
      riskScore: 98,
      threats: ['Known scam pattern', 'Suspicious domain', 'Prize/lottery fraud'],
    },
  ];

  const currentEmail = emails[emailIndex];

  useEffect(() => {
    if (!sectionRef.current) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            gsap.fromTo(
              entry.target,
              { opacity: 0, y: 50 },
              { opacity: 1, y: 0, duration: 1, ease: 'power3.out' }
            );
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1 }
    );

    observer.observe(sectionRef.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    setShowWarning(currentEmail.isPhishing);
  }, [currentEmail]);

  return (
    <section ref={sectionRef} id="extension" className="relative py-24 opacity-0">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-neon-violet/10 border border-neon-violet/30 mb-4">
            <span className="text-xs font-mono text-neon-violet uppercase">Coming Soon</span>
          </div>
          <h2 className="text-3xl sm:text-4xl font-grotesk font-bold text-white mb-4">
            Browser Extension Preview
          </h2>
          <p className="text-gray-400 max-w-2xl mx-auto">
            Real-time protection integrated directly into your email client. Get instant warnings
            before you click on malicious links.
          </p>
        </div>

        {/* Email Client Mockup */}
        <Card glow="violet" className="overflow-hidden">
          <CardContent className="p-0">
            {/* Email Client Header */}
            <div className="flex items-center justify-between px-4 py-3 bg-cyber-gray/50 border-b border-cyber-light/30">
              <div className="flex items-center gap-3">
                <Mail className="w-5 h-5 text-neon-violet" />
                <span className="font-mono text-sm text-white">Inbox</span>
                <span className="px-2 py-0.5 text-xs font-mono bg-neon-crimson/20 text-neon-crimson rounded">
                  {emails.filter((e) => e.isPhishing).length} threats detected
                </span>
              </div>
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1.5 px-2 py-1 rounded bg-neon-teal/10 border border-neon-teal/30">
                  <Shield className="w-3 h-3 text-neon-teal" />
                  <span className="text-xs font-mono text-neon-teal">Frisk Active</span>
                </div>
              </div>
            </div>

            <div className="flex flex-col lg:flex-row">
              {/* Email List */}
              <div className="lg:w-1/3 border-b lg:border-b-0 lg:border-r border-cyber-light/30">
                {emails.map((email, index) => (
                  <div
                    key={email.id}
                    onClick={() => setEmailIndex(index)}
                    className={`relative p-4 border-b border-cyber-light/20 cursor-pointer transition-colors ${
                      index === emailIndex
                        ? 'bg-cyber-gray/50'
                        : 'hover:bg-cyber-gray/30'
                    } ${email.isPhishing ? 'border-l-2 border-l-neon-crimson' : ''}`}
                  >
                    {email.isPhishing && (
                      <div className="absolute top-2 right-2">
                        <AlertTriangle className="w-4 h-4 text-neon-crimson" />
                      </div>
                    )}
                    <div className="flex items-center gap-2 mb-1">
                      <User className="w-4 h-4 text-gray-500" />
                      <span className="text-sm font-medium text-white truncate">
                        {email.fromDisplay}
                      </span>
                    </div>
                    <p className="text-sm text-gray-300 truncate mb-1">{email.subject}</p>
                    <div className="flex items-center gap-2">
                      <Clock className="w-3 h-3 text-gray-500" />
                      <span className="text-xs text-gray-500">{email.time}</span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Email Content */}
              <div className="lg:w-2/3 relative">
                {/* Phishing Warning Banner */}
                {showWarning && currentEmail.isPhishing && (
                  <div className="absolute top-0 left-0 right-0 z-10 m-4 animate-in slide-in-from-top duration-300">
                    <div className="rounded-lg bg-neon-crimson/20 border-2 border-neon-crimson/50 p-4 backdrop-blur-sm">
                      <div className="flex items-start gap-4">
                        <div className="flex-shrink-0 p-2 rounded-full bg-neon-crimson/20">
                          <AlertTriangle className="w-6 h-6 text-neon-crimson" />
                        </div>
                        <div className="flex-1">
                          <h4 className="text-lg font-grotesk font-semibold text-neon-crimson mb-1">
                            Phishing Attempt Detected
                          </h4>
                          <p className="text-sm text-gray-300 mb-3">
                            Frisk has identified this email as a potential phishing attack with a{' '}
                            <span className="font-mono text-neon-crimson font-bold">
                              {currentEmail.riskScore}%
                            </span>{' '}
                            threat confidence.
                          </p>
                          <div className="flex flex-wrap gap-2 mb-4">
                            {currentEmail.threats.map((threat, i) => (
                              <span
                                key={i}
                                className="px-2 py-0.5 text-xs font-mono bg-neon-crimson/20 text-neon-crimson rounded"
                              >
                                {threat}
                              </span>
                            ))}
                          </div>
                          <div className="flex items-center gap-3">
                            <Button variant="destructive" size="sm">
                              <X className="w-4 h-4 mr-1" />
                              Block Sender
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setShowWarning(false)}
                            >
                              Proceed Anyway
                            </Button>
                          </div>
                        </div>
                        <button
                          onClick={() => setShowWarning(false)}
                          className="text-gray-400 hover:text-white transition-colors"
                        >
                          <X className="w-5 h-5" />
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Safe Email Indicator */}
                {!currentEmail.isPhishing && (
                  <div className="absolute top-0 left-0 right-0 z-10 m-4">
                    <div className="rounded-lg bg-neon-teal/10 border border-neon-teal/30 p-3">
                      <div className="flex items-center gap-3">
                        <CheckCircle className="w-5 h-5 text-neon-teal" />
                        <span className="text-sm text-neon-teal">
                          Email verified safe by Frisk
                        </span>
                        <span className="ml-auto text-xs font-mono text-gray-500">
                          Risk: {currentEmail.riskScore}%
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Email Body */}
                <div
                  className={`p-6 ${
                    currentEmail.isPhishing && showWarning ? 'pt-36 lg:pt-44' : 'pt-20'
                  }`}
                >
                  <div className="mb-6">
                    <h3 className="text-xl font-grotesk font-semibold text-white mb-2">
                      {currentEmail.subject}
                    </h3>
                    <div className="flex items-center gap-4 text-sm text-gray-400">
                      <div className="flex items-center gap-2">
                        <User className="w-4 h-4" />
                        <span>{currentEmail.fromDisplay}</span>
                        <span className="text-xs font-mono text-gray-500">
                          &lt;{currentEmail.from}&gt;
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="prose prose-invert prose-sm max-w-none">
                    <p className="text-gray-300 leading-relaxed">{currentEmail.preview}</p>

                    {currentEmail.isPhishing && (
                      <div className="mt-4">
                        <a
                          href="#"
                          onClick={(e) => e.preventDefault()}
                          className="inline-flex items-center gap-2 px-4 py-2 rounded bg-neon-crimson/20 border border-neon-crimson/50 text-neon-crimson hover:bg-neon-crimson/30 transition-colors relative group"
                        >
                          <ExternalLink className="w-4 h-4" />
                          <span className="line-through opacity-50">Click here to verify</span>
                          <span className="absolute -top-8 left-1/2 -translate-x-1/2 px-2 py-1 rounded bg-cyber-black border border-cyber-light/30 text-xs font-mono text-neon-crimson opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
                            Link blocked by Frisk
                          </span>
                        </a>
                      </div>
                    )}

                    {!currentEmail.isPhishing && (
                      <div className="mt-4 flex items-center gap-2 text-sm text-gray-500">
                        <Paperclip className="w-4 h-4" />
                        <span>No attachments</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Features Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-12">
          {[
            {
              title: 'Real-Time Scanning',
              description: 'Every email is analyzed in real-time as it arrives in your inbox',
              icon: Shield,
            },
            {
              title: 'Link Protection',
              description: 'Malicious links are automatically blocked before you can click them',
              icon: ExternalLink,
            },
            {
              title: 'Zero False Positives',
              description: 'AI-powered detection ensures legitimate emails are never blocked',
              icon: CheckCircle,
            },
          ].map((feature) => (
            <Card key={feature.title} glow="teal" className="bg-cyber-gray/30">
              <CardContent className="p-6">
                <feature.icon className="w-8 h-8 text-neon-teal mb-4" />
                <h4 className="text-lg font-grotesk font-semibold text-white mb-2">
                  {feature.title}
                </h4>
                <p className="text-sm text-gray-400">{feature.description}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}
