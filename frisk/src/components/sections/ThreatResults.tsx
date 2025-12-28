import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import {
  ShieldCheck,
  ShieldAlert,
  ShieldX,
  AlertTriangle,
  CheckCircle,
  ExternalLink,
  RotateCcw,
  Clock,
  Globe,
  Lock,
  Brain,
} from 'lucide-react';
import { Button, Card, CardContent, CardHeader, CardTitle } from '@/components/ui';

interface AnalysisResult {
  riskScore: number;
  classification: 'safe' | 'suspicious' | 'phishing';
  signals: string[];
  details: {
    nlpAnalysis: { score: number; flags: string[] };
    urlAnalysis: { redirects: number; finalDomain: string; trustScore: number };
    domainTrust: { age: string; reputation: string; ssl: boolean };
    aiDetection: { probability: number; indicators: string[] };
  };
}

interface ThreatResultsProps {
  result: AnalysisResult;
  onReset: () => void;
}

export function ThreatResults({ result, onReset }: ThreatResultsProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const gaugeRef = useRef<SVGCircleElement>(null);
  const scoreRef = useRef<HTMLSpanElement>(null);

  const classificationConfig = {
    safe: {
      icon: ShieldCheck,
      color: 'neon-teal',
      bgColor: 'bg-neon-teal/10',
      borderColor: 'border-neon-teal/50',
      textColor: 'text-neon-teal',
      label: 'SAFE',
      description: 'No threats detected',
    },
    suspicious: {
      icon: ShieldAlert,
      color: 'threat-suspicious',
      bgColor: 'bg-threat-suspicious/10',
      borderColor: 'border-threat-suspicious/50',
      textColor: 'text-threat-suspicious',
      label: 'SUSPICIOUS',
      description: 'Proceed with caution',
    },
    phishing: {
      icon: ShieldX,
      color: 'neon-crimson',
      bgColor: 'bg-neon-crimson/10',
      borderColor: 'border-neon-crimson/50',
      textColor: 'text-neon-crimson',
      label: 'PHISHING',
      description: 'High risk threat detected',
    },
  };

  const config = classificationConfig[result.classification];
  const Icon = config.icon;

  useEffect(() => {
    // Animate container in
    const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });

    tl.fromTo(containerRef.current, { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.6 });

    // Animate gauge
    if (gaugeRef.current) {
      const circumference = 2 * Math.PI * 54;
      const offset = circumference - (result.riskScore / 100) * circumference;

      gsap.fromTo(
        gaugeRef.current,
        { strokeDashoffset: circumference },
        { strokeDashoffset: offset, duration: 1.5, ease: 'power2.out', delay: 0.3 }
      );
    }

    // Animate score counter
    if (scoreRef.current) {
      const counter = { value: 0 };
      gsap.to(counter, {
        value: result.riskScore,
        duration: 1.5,
        delay: 0.3,
        ease: 'power2.out',
        onUpdate: function () {
          if (scoreRef.current) {
            scoreRef.current.textContent = Math.round(counter.value).toString();
          }
        },
      });
    }
  }, [result.riskScore]);

  const getGaugeColor = () => {
    if (result.riskScore < 30) return '#00f5d4';
    if (result.riskScore < 70) return '#fbbf24';
    return '#ff0a54';
  };

  return (
    <div ref={containerRef} className="p-6">
      {/* Header with Classification */}
      <div
        className={`flex items-center justify-between p-4 rounded-lg ${config.bgColor} border ${config.borderColor} mb-6`}
      >
        <div className="flex items-center gap-4">
          <Icon className={`w-10 h-10 ${config.textColor}`} />
          <div>
            <h3 className={`text-2xl font-grotesk font-bold ${config.textColor}`}>
              {config.label}
            </h3>
            <p className="text-sm text-gray-400">{config.description}</p>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={onReset}>
          <RotateCcw className="w-4 h-4 mr-2" />
          New Scan
        </Button>
      </div>

      {/* Risk Score Gauge */}
      <div className="flex flex-col md:flex-row gap-8 mb-8">
        <div className="flex flex-col items-center">
          <div className="relative w-36 h-36">
            <svg className="w-full h-full transform -rotate-90" viewBox="0 0 120 120">
              {/* Background circle */}
              <circle
                cx="60"
                cy="60"
                r="54"
                fill="none"
                stroke="#1a1a24"
                strokeWidth="8"
              />
              {/* Progress circle */}
              <circle
                ref={gaugeRef}
                cx="60"
                cy="60"
                r="54"
                fill="none"
                stroke={getGaugeColor()}
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={2 * Math.PI * 54}
                strokeDashoffset={2 * Math.PI * 54}
                style={{
                  filter: `drop-shadow(0 0 10px ${getGaugeColor()}50)`,
                }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span
                ref={scoreRef}
                className={`text-4xl font-grotesk font-bold ${config.textColor}`}
              >
                0
              </span>
              <span className="text-xs font-mono text-gray-500 uppercase">Risk Score</span>
            </div>
          </div>
          <p className="mt-4 text-sm text-gray-400 text-center max-w-[200px]">
            {result.riskScore < 30
              ? 'Low risk - appears legitimate'
              : result.riskScore < 70
              ? 'Medium risk - exercise caution'
              : 'High risk - likely malicious'}
          </p>
        </div>

        {/* Detected Signals */}
        <div className="flex-1">
          <h4 className="text-sm font-mono text-gray-400 uppercase mb-3 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" />
            Detected Signals
          </h4>
          <div className="space-y-2">
            {result.signals.map((signal, index) => (
              <div
                key={index}
                className={`flex items-start gap-3 p-3 rounded-lg ${
                  result.classification === 'safe'
                    ? 'bg-neon-teal/5 border border-neon-teal/20'
                    : result.classification === 'suspicious'
                    ? 'bg-threat-suspicious/5 border border-threat-suspicious/20'
                    : 'bg-neon-crimson/5 border border-neon-crimson/20'
                }`}
              >
                {result.classification === 'safe' ? (
                  <CheckCircle className="w-4 h-4 text-neon-teal mt-0.5 flex-shrink-0" />
                ) : (
                  <AlertTriangle
                    className={`w-4 h-4 ${
                      result.classification === 'suspicious'
                        ? 'text-threat-suspicious'
                        : 'text-neon-crimson'
                    } mt-0.5 flex-shrink-0`}
                  />
                )}
                <span className="text-sm text-gray-300">{signal}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Detailed Analysis Cards */}
      <h4 className="text-sm font-mono text-gray-400 uppercase mb-4">Detailed Analysis</h4>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* NLP Analysis */}
        <Card className="bg-cyber-gray/30">
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <Brain className="w-4 h-4 text-neon-violet" />
              NLP Analysis
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-400">Threat Probability</span>
                <span className="text-sm font-mono text-white">
                  {(result.details.nlpAnalysis.score * 100).toFixed(1)}%
                </span>
              </div>
              <div className="h-1.5 bg-cyber-dark rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-neon-teal to-neon-crimson"
                  style={{ width: `${result.details.nlpAnalysis.score * 100}%` }}
                />
              </div>
              {result.details.nlpAnalysis.flags.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-2">
                  {result.details.nlpAnalysis.flags.map((flag, i) => (
                    <span
                      key={i}
                      className="px-2 py-0.5 text-xs font-mono bg-neon-crimson/20 text-neon-crimson rounded"
                    >
                      {flag}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* URL Analysis */}
        <Card className="bg-cyber-gray/30">
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <ExternalLink className="w-4 h-4 text-neon-cyan" />
              URL Analysis
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-400">Redirect Chain</span>
                <span className="font-mono text-white">
                  {result.details.urlAnalysis.redirects} hops
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Final Domain</span>
                <span className="font-mono text-neon-teal truncate max-w-[150px]">
                  {result.details.urlAnalysis.finalDomain}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-gray-400">Trust Score</span>
                <span
                  className={`font-mono ${
                    result.details.urlAnalysis.trustScore > 70
                      ? 'text-neon-teal'
                      : result.details.urlAnalysis.trustScore > 40
                      ? 'text-threat-suspicious'
                      : 'text-neon-crimson'
                  }`}
                >
                  {result.details.urlAnalysis.trustScore}/100
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Domain Trust */}
        <Card className="bg-cyber-gray/30">
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <Globe className="w-4 h-4 text-neon-teal" />
              Domain Trust
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between items-center">
                <span className="text-gray-400 flex items-center gap-1">
                  <Clock className="w-3 h-3" /> Domain Age
                </span>
                <span className="font-mono text-white">{result.details.domainTrust.age}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Reputation</span>
                <span
                  className={`font-mono text-xs ${
                    result.details.domainTrust.reputation.includes('Low Risk')
                      ? 'text-neon-teal'
                      : result.details.domainTrust.reputation.includes('High Risk')
                      ? 'text-neon-crimson'
                      : 'text-threat-suspicious'
                  }`}
                >
                  {result.details.domainTrust.reputation}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-gray-400 flex items-center gap-1">
                  <Lock className="w-3 h-3" /> SSL Certificate
                </span>
                <span
                  className={`font-mono ${
                    result.details.domainTrust.ssl ? 'text-neon-teal' : 'text-neon-crimson'
                  }`}
                >
                  {result.details.domainTrust.ssl ? 'Valid' : 'Invalid/Missing'}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* AI Detection */}
        <Card className="bg-cyber-gray/30">
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <Brain className="w-4 h-4 text-neon-orange" />
              AI Content Detection
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-400">AI-Generated Probability</span>
                <span className="text-sm font-mono text-white">
                  {(result.details.aiDetection.probability * 100).toFixed(1)}%
                </span>
              </div>
              <div className="h-1.5 bg-cyber-dark rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-neon-orange to-neon-crimson"
                  style={{ width: `${result.details.aiDetection.probability * 100}%` }}
                />
              </div>
              {result.details.aiDetection.indicators.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-2">
                  {result.details.aiDetection.indicators.map((indicator, i) => (
                    <span
                      key={i}
                      className="px-2 py-0.5 text-xs font-mono bg-neon-orange/20 text-neon-orange rounded"
                    >
                      {indicator}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
