import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { Shield, Zap, Brain, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui';
import { GlowOrb } from '@/components/effects/AnimatedBackground';

export function Hero() {
  const containerRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const subtitleRef = useRef<HTMLParagraphElement>(null);
  const statsRef = useRef<HTMLDivElement>(null);
  const ctaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const tl = gsap.timeline({
      defaults: { ease: 'power3.out' },
      delay: 0.5,
    });

    // Title reveal with split text effect
    tl.fromTo(
      titleRef.current,
      { opacity: 0, y: 60, clipPath: 'inset(100% 0 0 0)' },
      { opacity: 1, y: 0, clipPath: 'inset(0% 0 0 0)', duration: 1.2 }
    )
      .fromTo(
        subtitleRef.current,
        { opacity: 0, y: 30 },
        { opacity: 1, y: 0, duration: 0.8 },
        '-=0.6'
      )
      .fromTo(
        statsRef.current?.children || [],
        { opacity: 0, y: 40, scale: 0.9 },
        { opacity: 1, y: 0, scale: 1, duration: 0.6, stagger: 0.15 },
        '-=0.4'
      )
      .fromTo(
        ctaRef.current,
        { opacity: 0, y: 20 },
        { opacity: 1, y: 0, duration: 0.6 },
        '-=0.3'
      );
  }, []);

  const stats = [
    { icon: Shield, value: '99.7%', label: 'Detection Rate', color: 'neon-teal' },
    { icon: Zap, value: '<50ms', label: 'Analysis Time', color: 'neon-violet' },
    { icon: Brain, value: '15M+', label: 'Threats Analyzed', color: 'neon-cyan' },
    { icon: AlertTriangle, value: '847K', label: 'Attacks Blocked', color: 'neon-crimson' },
  ];

  const scrollToScanner = () => {
    const scanner = document.querySelector('#scanner');
    if (scanner) {
      gsap.to(window, {
        duration: 1,
        scrollTo: { y: scanner, offsetY: 80 },
        ease: 'power3.inOut',
      });
    }
  };

  return (
    <section
      ref={containerRef}
      className="relative min-h-screen flex items-center justify-center pt-20 overflow-hidden"
    >
      {/* Glow Orbs */}
      <GlowOrb className="w-96 h-96 bg-neon-teal/20 -top-48 -left-48" />
      <GlowOrb className="w-80 h-80 bg-neon-violet/20 -bottom-40 -right-40" />
      <GlowOrb className="w-64 h-64 bg-neon-crimson/10 top-1/3 right-1/4" />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        {/* Badge */}
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-cyber-gray/50 border border-cyber-light/30 mb-8">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-neon-green opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-neon-green"></span>
          </span>
          <span className="text-xs font-mono text-gray-400 uppercase tracking-wider">
            Real-Time Threat Detection Active
          </span>
        </div>

        {/* Title */}
        <h1
          ref={titleRef}
          className="text-5xl sm:text-6xl lg:text-7xl xl:text-8xl font-grotesk font-bold text-white mb-6 tracking-tight"
        >
          Phishing Defense
          <br />
          <span className=" text-neon-teal  ">
            Reimagined
          </span>
        </h1>

        {/* Subtitle */}
        <p
          ref={subtitleRef}
          className="max-w-2xl mx-auto text-lg sm:text-xl text-gray-400 mb-12 font-light"
        >
          AI-powered phishing detection that analyzes URLs, messages, and emails in real-time.
          Stop threats before they compromise your security.
        </p>

        {/* Stats Grid */}
        <div
          ref={statsRef}
          className="grid grid-cols-2 lg:grid-cols-4 gap-4 max-w-4xl mx-auto mb-12"
        >
          {stats.map((stat) => (
            <div
              key={stat.label}
              className="group relative p-4 rounded-xl bg-cyber-dark/50 border border-cyber-light/30 hover:border-neon-teal/30 transition-all duration-300 hover:shadow-[0_0_30px_rgba(0,245,212,0.1)]"
            >
              <stat.icon className={`w-5 h-5 text-${stat.color} mb-2 mx-auto`} />
              <div className="text-2xl sm:text-3xl font-grotesk font-bold text-white mb-1">
                {stat.value}
              </div>
              <div className="text-xs font-mono text-gray-500 uppercase tracking-wider">
                {stat.label}
              </div>
            </div>
          ))}
        </div>

        {/* CTA */}
        <div ref={ctaRef} className="flex flex-col sm:flex-row items-center justify-center gap-4">
          <Button size="lg" onClick={scrollToScanner}>
            Analyze Threat Now
          </Button>
          <Button size="lg" variant="outline">
            View Documentation
          </Button>
        </div>

        {/* Terminal Preview */}
        <div className="mt-16 max-w-3xl mx-auto">
          <div className="rounded-lg border border-cyber-light/30 bg-cyber-dark/80 backdrop-blur-sm overflow-hidden">
            <div className="flex items-center gap-2 px-4 py-3 border-b border-cyber-light/20 bg-cyber-gray/30">
              <div className="w-3 h-3 rounded-full bg-neon-crimson/80" />
              <div className="w-3 h-3 rounded-full bg-threat-suspicious/80" />
              <div className="w-3 h-3 rounded-full bg-neon-green/80" />
              <span className="ml-3 text-xs font-mono text-gray-500">frisk_terminal_v1.0</span>
            </div>
            <div className="p-4 font-mono text-sm text-left">
              <div className="text-gray-500">$ frisk analyze --url "suspicious-link.com/login"</div>
              <div className="mt-2 text-neon-teal">
                <span className="text-gray-500">[</span>
                <span className="text-neon-green">✓</span>
                <span className="text-gray-500">]</span> Initializing threat scanner...
              </div>
              <div className="text-neon-teal">
                <span className="text-gray-500">[</span>
                <span className="text-neon-green">✓</span>
                <span className="text-gray-500">]</span> Running NLP analysis...
              </div>
              <div className="text-neon-teal">
                <span className="text-gray-500">[</span>
                <span className="text-neon-green">✓</span>
                <span className="text-gray-500">]</span> Checking URL redirects...
              </div>
              <div className="text-neon-crimson mt-2">
                <span className="text-gray-500">[</span>
                <span className="text-neon-crimson">!</span>
                <span className="text-gray-500">]</span> THREAT DETECTED: Phishing attempt identified
              </div>
              <div className="mt-2 text-gray-400">
                Risk Score: <span className="text-neon-crimson font-bold">87/100</span>
              </div>
              <div className="text-gray-500 mt-2 cursor-blink">_</div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
