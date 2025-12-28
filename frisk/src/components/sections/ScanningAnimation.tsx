import { useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { Brain, Link2, Shield, Cpu, CheckCircle } from 'lucide-react';

interface ScanningAnimationProps {
  input: string;
}

interface ScanStep {
  id: string;
  label: string;
  icon: React.ElementType;
  logs: string[];
}

const scanSteps: ScanStep[] = [
  {
    id: 'nlp',
    label: 'NLP Analysis',
    icon: Brain,
    logs: [
      'Tokenizing input text...',
      'Running sentiment analysis...',
      'Detecting urgency patterns...',
      'Checking impersonation markers...',
    ],
  },
  {
    id: 'url',
    label: 'URL Traversal',
    icon: Link2,
    logs: [
      'Resolving URL redirects...',
      'Following redirect chain...',
      'Analyzing final destination...',
      'Extracting domain metadata...',
    ],
  },
  {
    id: 'trust',
    label: 'Domain Trust',
    icon: Shield,
    logs: [
      'Querying WHOIS database...',
      'Checking domain age...',
      'Validating SSL certificate...',
      'Scanning reputation databases...',
    ],
  },
  {
    id: 'ai',
    label: 'AI Detection',
    icon: Cpu,
    logs: [
      'Loading ML model weights...',
      'Running inference pipeline...',
      'Cross-referencing threat signatures...',
      'Calculating confidence score...',
    ],
  },
];

export function ScanningAnimation({ input }: ScanningAnimationProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [currentStep, setCurrentStep] = useState(0);
  const [currentLog, setCurrentLog] = useState(0);
  const [completedSteps, setCompletedSteps] = useState<string[]>([]);
  const terminalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Animate container in
    gsap.fromTo(
      containerRef.current,
      { opacity: 0, scale: 0.95 },
      { opacity: 1, scale: 1, duration: 0.5, ease: 'power3.out' }
    );
  }, []);

  useEffect(() => {
    if (currentStep >= scanSteps.length) return;

    const step = scanSteps[currentStep];
    const logDelay = 600; // Time between logs

    if (currentLog < step.logs.length) {
      const timer = setTimeout(() => {
        setCurrentLog((prev) => prev + 1);
        // Auto-scroll terminal
        if (terminalRef.current) {
          terminalRef.current.scrollTop = terminalRef.current.scrollHeight;
        }
      }, logDelay);
      return () => clearTimeout(timer);
    } else {
      // Step complete, move to next
      const timer = setTimeout(() => {
        setCompletedSteps((prev) => [...prev, step.id]);
        setCurrentStep((prev) => prev + 1);
        setCurrentLog(0);
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [currentStep, currentLog]);

  const progress = ((currentStep + currentLog / (scanSteps[currentStep]?.logs.length || 1)) / scanSteps.length) * 100;

  return (
    <div ref={containerRef} className="p-6">
      {/* Input Preview */}
      <div className="mb-6 p-3 rounded-lg bg-cyber-gray/50 border border-cyber-light/30">
        <span className="text-xs font-mono text-gray-500 block mb-1">ANALYZING INPUT:</span>
        <span className="text-sm font-mono text-gray-300 break-all line-clamp-2">
          {input}
        </span>
      </div>

      {/* Progress Bar */}
      <div className="mb-8">
        <div className="flex justify-between items-center mb-2">
          <span className="text-xs font-mono text-gray-400 uppercase">Scan Progress</span>
          <span className="text-xs font-mono text-neon-teal">{Math.round(progress)}%</span>
        </div>
        <div className="h-1 bg-cyber-gray rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-neon-teal to-neon-cyan transition-all duration-300 ease-out"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {/* Step Indicators */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
        {scanSteps.map((step, index) => {
          const isComplete = completedSteps.includes(step.id);
          const isActive = currentStep === index;

          return (
            <div
              key={step.id}
              className={`relative p-4 rounded-lg border transition-all duration-300 ${
                isComplete
                  ? 'bg-neon-teal/10 border-neon-teal/50'
                  : isActive
                  ? 'bg-cyber-gray/50 border-neon-violet/50 animate-pulse'
                  : 'bg-cyber-dark/50 border-cyber-light/30'
              }`}
            >
              <div className="flex flex-col items-center text-center">
                {isComplete ? (
                  <CheckCircle className="w-6 h-6 text-neon-teal mb-2" />
                ) : (
                  <step.icon
                    className={`w-6 h-6 mb-2 ${
                      isActive ? 'text-neon-violet' : 'text-gray-500'
                    }`}
                  />
                )}
                <span
                  className={`text-xs font-mono ${
                    isComplete
                      ? 'text-neon-teal'
                      : isActive
                      ? 'text-neon-violet'
                      : 'text-gray-500'
                  }`}
                >
                  {step.label}
                </span>
              </div>
              {isActive && (
                <div className="absolute -inset-px rounded-lg border-2 border-neon-violet/50 animate-pulse" />
              )}
            </div>
          );
        })}
      </div>

      {/* Terminal Output */}
      <div className="rounded-lg border border-cyber-light/30 bg-cyber-black/80 overflow-hidden">
        <div className="flex items-center gap-2 px-4 py-2 border-b border-cyber-light/20 bg-cyber-gray/30">
          <div className="w-2 h-2 rounded-full bg-neon-crimson/80" />
          <div className="w-2 h-2 rounded-full bg-threat-suspicious/80" />
          <div className="w-2 h-2 rounded-full bg-neon-green/80" />
          <span className="ml-2 text-xs font-mono text-gray-500">scan_output.log</span>
        </div>
        <div
          ref={terminalRef}
          className="p-4 font-mono text-xs h-48 overflow-y-auto"
        >
          <div className="text-neon-teal mb-2">
            $ frisk --scan --deep-analysis
          </div>
          {scanSteps.slice(0, currentStep + 1).map((step, stepIndex) => (
            <div key={step.id} className="mb-3">
              <div className="text-gray-400 mb-1">
                <span className="text-neon-violet">[{step.id.toUpperCase()}]</span> Initializing{' '}
                {step.label}...
              </div>
              {step.logs
                .slice(0, stepIndex < currentStep ? step.logs.length : currentLog)
                .map((log, logIndex) => (
                  <div key={logIndex} className="text-gray-500 pl-4">
                    → {log}
                    {stepIndex === currentStep && logIndex === currentLog - 1 && (
                      <span className="inline-block w-2 h-3 ml-1 bg-neon-teal animate-pulse" />
                    )}
                  </div>
                ))}
              {completedSteps.includes(step.id) && (
                <div className="text-neon-green pl-4">✓ {step.label} complete</div>
              )}
            </div>
          ))}
          {currentStep >= scanSteps.length && (
            <div className="text-neon-teal mt-2">
              <span className="text-gray-500">[</span>DONE
              <span className="text-gray-500">]</span> Analysis complete. Generating report...
            </div>
          )}
        </div>
      </div>

      {/* Scanning Radar Animation */}
      <div className="mt-6 flex justify-center">
        <div className="relative w-24 h-24">
          <div className="absolute inset-0 rounded-full border border-neon-teal/30" />
          <div className="absolute inset-2 rounded-full border border-neon-teal/20" />
          <div className="absolute inset-4 rounded-full border border-neon-teal/10" />
          <div
            className="absolute inset-0 rounded-full"
            style={{
              background:
                'conic-gradient(from 0deg, transparent 0deg, rgba(0,245,212,0.3) 60deg, transparent 120deg)',
              animation: 'spin 2s linear infinite',
            }}
          />
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="w-2 h-2 rounded-full bg-neon-teal animate-ping" />
          </div>
        </div>
      </div>
    </div>
  );
}
