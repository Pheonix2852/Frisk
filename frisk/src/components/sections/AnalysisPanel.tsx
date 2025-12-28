import { useState, useRef, useEffect } from 'react';
import { gsap } from 'gsap';
import { Link2, MessageSquare, Mail, Search, AlertCircle } from 'lucide-react';
import { Button, Tabs, TabsList, TabsTrigger, TabsContent, Input, Textarea, Card, CardContent } from '@/components/ui';
import { ScanningAnimation } from './ScanningAnimation';
import { ThreatResults } from './ThreatResults';
import { analyzeWithFallback, type AnalysisResult } from '@/lib/api';

type AnalysisState = 'idle' | 'scanning' | 'complete';

export function AnalysisPanel() {
  const [activeTab, setActiveTab] = useState('url');
  const [urlInput, setUrlInput] = useState('');
  const [textInput, setTextInput] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [analysisState, setAnalysisState] = useState<AnalysisState>('idle');
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const sectionRef = useRef<HTMLElement>(null);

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

  const handleAnalyze = async () => {
    const input = activeTab === 'url' ? urlInput : activeTab === 'text' ? textInput : emailInput;
    if (!input.trim()) return;

    setAnalysisState('scanning');
    setResult(null);

    try {
      const inputType = activeTab as 'url' | 'text' | 'email';
      const analysisResult = await analyzeWithFallback(input, inputType);
      setResult(analysisResult);
      setAnalysisState('complete');
    } catch (error) {
      console.error('Analysis failed:', error);
      setAnalysisState('idle');
    }
  };

  const handleReset = () => {
    setAnalysisState('idle');
    setResult(null);
  };

  const getCurrentInput = () => {
    switch (activeTab) {
      case 'url':
        return urlInput;
      case 'text':
        return textInput;
      case 'email':
        return emailInput;
      default:
        return '';
    }
  };

  return (
    <section ref={sectionRef} id="scanner" className="relative py-24 opacity-0">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center mb-12">
          <h2 className="text-3xl sm:text-4xl font-grotesk font-bold text-white mb-4">
            Threat Analysis Console
          </h2>
          <p className="text-gray-400 max-w-2xl mx-auto">
            Paste any suspicious URL, text message, or email to analyze it for phishing indicators
            using our multi-layer AI detection system.
          </p>
        </div>

        {/* Analysis Card */}
        <Card glow="teal" className="overflow-hidden">
          <CardContent className="p-0">
            {analysisState === 'idle' && (
              <div className="p-6">
                <Tabs value={activeTab} onValueChange={setActiveTab}>
                  <TabsList className="grid w-full grid-cols-3 mb-6">
                    <TabsTrigger value="url" className="flex items-center gap-2">
                      <Link2 className="w-4 h-4" />
                      <span className="hidden sm:inline">URL Scanner</span>
                      <span className="sm:hidden">URL</span>
                    </TabsTrigger>
                    <TabsTrigger value="text" className="flex items-center gap-2">
                      <MessageSquare className="w-4 h-4" />
                      <span className="hidden sm:inline">SMS/Text</span>
                      <span className="sm:hidden">Text</span>
                    </TabsTrigger>
                    <TabsTrigger value="email" className="flex items-center gap-2">
                      <Mail className="w-4 h-4" />
                      <span className="hidden sm:inline">Email</span>
                      <span className="sm:hidden">Email</span>
                    </TabsTrigger>
                  </TabsList>

                  <TabsContent value="url">
                    <div className="space-y-4">
                      <div>
                        <label className="block text-sm font-mono text-gray-400 mb-2">
                          Suspicious URL
                        </label>
                        <Input
                          placeholder="https://suspicious-link.com/login?redirect=..."
                          value={urlInput}
                          onChange={(e) => setUrlInput(e.target.value)}
                        />
                      </div>
                      <div className="flex items-start gap-2 p-3 rounded-lg bg-cyber-gray/30 border border-cyber-light/20">
                        <AlertCircle className="w-4 h-4 text-neon-teal mt-0.5 flex-shrink-0" />
                        <p className="text-xs text-gray-400">
                          Try: "bit.ly/verify-account" or "paypa1-secure-login.com" to see phishing detection
                        </p>
                      </div>
                    </div>
                  </TabsContent>

                  <TabsContent value="text">
                    <div className="space-y-4">
                      <div>
                        <label className="block text-sm font-mono text-gray-400 mb-2">
                          SMS or Text Message Content
                        </label>
                        <Textarea
                          placeholder="Paste the full text message here, including any links..."
                          value={textInput}
                          onChange={(e) => setTextInput(e.target.value)}
                          className="min-h-[150px]"
                        />
                      </div>
                      <div className="flex items-start gap-2 p-3 rounded-lg bg-cyber-gray/30 border border-cyber-light/20">
                        <AlertCircle className="w-4 h-4 text-neon-teal mt-0.5 flex-shrink-0" />
                        <p className="text-xs text-gray-400">
                          Try: "URGENT: Your account has been suspended. Click here to verify your identity immediately!"
                        </p>
                      </div>
                    </div>
                  </TabsContent>

                  <TabsContent value="email">
                    <div className="space-y-4">
                      <div>
                        <label className="block text-sm font-mono text-gray-400 mb-2">
                          Email Content (Headers + Body)
                        </label>
                        <Textarea
                          placeholder="From: support@paypa1.com&#10;Subject: Action Required: Verify Your Account&#10;&#10;Dear Customer,&#10;We have detected suspicious activity..."
                          value={emailInput}
                          onChange={(e) => setEmailInput(e.target.value)}
                          className="min-h-[200px]"
                        />
                      </div>
                    </div>
                  </TabsContent>
                </Tabs>

                <div className="mt-6 flex justify-end">
                  <Button
                    onClick={handleAnalyze}
                    disabled={!getCurrentInput().trim()}
                    className="min-w-[180px]"
                  >
                    <Search className="w-4 h-4 mr-2" />
                    Analyze Threat
                  </Button>
                </div>
              </div>
            )}

            {analysisState === 'scanning' && (
              <ScanningAnimation input={getCurrentInput()} />
            )}

            {analysisState === 'complete' && result && (
              <ThreatResults result={result} onReset={handleReset} />
            )}
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
