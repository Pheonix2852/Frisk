import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Shield, Brain, Link2, Globe, Search } from 'lucide-react';
import { Card, CardContent } from '@/components/ui';

gsap.registerPlugin(ScrollTrigger);

export function HowItWorks() {
  const sectionRef = useRef<HTMLElement>(null);
  const stepsRef = useRef<HTMLDivElement>(null);

  const steps = [
    {
      icon: Search,
      title: 'Input Analysis',
      description:
        'Paste any suspicious URL, SMS message, or email content into the scanner',
      color: 'neon-teal',
    },
    {
      icon: Brain,
      title: 'NLP Processing',
      description:
        'Our AI analyzes language patterns, urgency signals, and impersonation attempts',
      color: 'neon-violet',
    },
    {
      icon: Link2,
      title: 'URL Traversal',
      description:
        'We follow redirect chains and analyze final destinations for malicious content',
      color: 'neon-cyan',
    },
    {
      icon: Globe,
      title: 'Domain Trust',
      description:
        'Check domain age, SSL certificates, and cross-reference reputation databases',
      color: 'neon-orange',
    },
    {
      icon: Shield,
      title: 'Threat Classification',
      description:
        'Get a comprehensive risk score with detailed explainability for every detection',
      color: 'neon-teal',
    },
  ];

  useEffect(() => {
    if (!sectionRef.current || !stepsRef.current) return;

    const ctx = gsap.context(() => {
      // Section title animation
      gsap.fromTo(
        '.how-title',
        { opacity: 0, y: 30 },
        {
          opacity: 1,
          y: 0,
          duration: 0.8,
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top 80%',
          },
        }
      );

      // Steps animation
      gsap.fromTo(
        stepsRef.current?.children || [],
        { opacity: 0, x: -50 },
        {
          opacity: 1,
          x: 0,
          duration: 0.6,
          stagger: 0.15,
          scrollTrigger: {
            trigger: stepsRef.current,
            start: 'top 70%',
          },
        }
      );
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  return (
    <section ref={sectionRef} id="how-it-works" className="relative py-24">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="how-title text-center mb-16">
          <h2 className="text-3xl sm:text-4xl font-grotesk font-bold text-white mb-4">
            How Frisk Works
          </h2>
          <p className="text-gray-400 max-w-2xl mx-auto">
            Multi-layer AI analysis that catches what traditional spam filters miss
          </p>
        </div>

        {/* Process Steps */}
        <div ref={stepsRef} className="relative">
          {/* Connection Line */}
          <div className="hidden lg:block absolute left-[50%] top-0 bottom-0 w-px bg-gradient-to-b from-neon-teal/50 via-neon-violet/50 to-neon-teal/50" />

          {steps.map((step, index) => (
            <div
              key={step.title}
              className={`relative flex items-center gap-8 mb-12 last:mb-0 ${
                index % 2 === 0 ? 'lg:flex-row' : 'lg:flex-row-reverse'
              }`}
            >
              {/* Step Number */}
              <div className="hidden lg:flex absolute left-[50%] -translate-x-1/2 w-12 h-12 items-center justify-center rounded-full bg-cyber-dark border-2 border-neon-teal/50 z-10">
                <span className="font-mono text-lg font-bold text-neon-teal">
                  {(index + 1).toString().padStart(2, '0')}
                </span>
              </div>

              {/* Content */}
              <div className={`lg:w-1/2 ${index % 2 === 0 ? 'lg:pr-16 lg:text-right' : 'lg:pl-16'}`}>
                <Card glow="teal" className="bg-cyber-gray/30 inline-block w-full">
                  <CardContent className="p-6">
                    <div
                      className={`flex items-start gap-4 ${
                        index % 2 === 0 ? 'lg:flex-row-reverse lg:text-right' : ''
                      }`}
                    >
                      <div className={`p-3 rounded-lg bg-${step.color}/10 flex-shrink-0`}>
                        <step.icon className={`w-6 h-6 text-${step.color}`} />
                      </div>
                      <div>
                        <div className="lg:hidden mb-2">
                          <span className="text-xs font-mono text-gray-500">
                            STEP {(index + 1).toString().padStart(2, '0')}
                          </span>
                        </div>
                        <h3 className="text-xl font-grotesk font-semibold text-white mb-2">
                          {step.title}
                        </h3>
                        <p className="text-gray-400 text-sm">{step.description}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Spacer for alternating layout */}
              <div className="hidden lg:block lg:w-1/2" />
            </div>
          ))}
        </div>

        {/* Stats */}
        <div className="mt-20 grid grid-cols-2 md:grid-cols-4 gap-6">
          {[
            { value: '<100ms', label: 'Avg Response Time' },
            { value: '99.7%', label: 'Detection Accuracy' },
            { value: '0.01%', label: 'False Positive Rate' },
            { value: '15M+', label: 'Threats Analyzed' },
          ].map((stat) => (
            <div
              key={stat.label}
              className="text-center p-6 rounded-lg bg-cyber-gray/20 border border-cyber-light/20"
            >
              <div className="text-2xl sm:text-3xl font-grotesk font-bold text-neon-teal mb-1">
                {stat.value}
              </div>
              <div className="text-xs font-mono text-gray-500 uppercase">{stat.label}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
