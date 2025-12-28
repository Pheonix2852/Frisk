import { useEffect, useState } from 'react';
import { Shield, Github, Twitter, Activity, Cpu, Database } from 'lucide-react';
import { api } from '@/lib/api';

export function Footer() {
  const currentYear = new Date().getFullYear();
  const [isApiOnline, setIsApiOnline] = useState(false);

  useEffect(() => {
    // Check API health on mount
    api.healthCheck().then(setIsApiOnline);
    
    // Check every 30 seconds
    const interval = setInterval(() => {
      api.healthCheck().then(setIsApiOnline);
    }, 30000);

    return () => clearInterval(interval);
  }, []);

  const systemStatus = [
    { label: 'Threat Feed', status: 'Active', icon: Activity, color: 'neon-green' },
    { label: 'ML Model', status: isApiOnline ? 'Online' : 'Fallback', icon: Cpu, color: isApiOnline ? 'neon-teal' : 'threat-suspicious' },
    { label: 'API', status: isApiOnline ? 'Connected' : 'Offline', icon: Database, color: isApiOnline ? 'neon-cyan' : 'neon-crimson' },
  ];

  return (
    <footer className="relative border-t border-cyber-light/20 bg-cyber-darker/50 backdrop-blur-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          {/* Brand */}
          <div className="md:col-span-2">
            <div className="flex items-center gap-3 mb-4">
              <Shield className="w-8 h-8 text-neon-teal" />
              <span className="font-grotesk text-xl font-bold text-white">FRISK</span>
            </div>
            <p className="text-gray-400 text-sm mb-6 max-w-md">
              AI-powered phishing detection and prevention. Protecting individuals and
              organizations from evolving cyber threats in real-time.
            </p>
            <div className="flex items-center gap-4">
              <a
                href="#"
                className="text-gray-500 hover:text-neon-teal transition-colors"
                aria-label="GitHub"
              >
                <Github className="w-5 h-5" />
              </a>
              <a
                href="#"
                className="text-gray-500 hover:text-neon-teal transition-colors"
                aria-label="Twitter"
              >
                <Twitter className="w-5 h-5" />
              </a>
            </div>
          </div>

          {/* Links */}
          <div>
            <h4 className="text-sm font-mono text-white uppercase tracking-wider mb-4">
              Resources
            </h4>
            <ul className="space-y-3">
              {['Documentation', 'API Reference', 'Threat Database', 'Research Papers'].map(
                (link) => (
                  <li key={link}>
                    <a
                      href="#"
                      className="text-sm text-gray-400 hover:text-neon-teal transition-colors"
                    >
                      {link}
                    </a>
                  </li>
                )
              )}
            </ul>
          </div>

          {/* System Status */}
          <div>
            <h4 className="text-sm font-mono text-white uppercase tracking-wider mb-4">
              System Status
            </h4>
            <div className="space-y-3">
              {systemStatus.map((item) => (
                <div key={item.label} className="flex items-center gap-3">
                  <span className="relative flex h-2 w-2">
                    <span
                      className={`animate-ping absolute inline-flex h-full w-full rounded-full bg-${item.color} opacity-75`}
                    />
                    <span
                      className={`relative inline-flex rounded-full h-2 w-2 bg-${item.color}`}
                    />
                  </span>
                  <span className="text-sm text-gray-400">{item.label}:</span>
                  <span className={`text-sm font-mono text-${item.color}`}>{item.status}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="mt-12 pt-8 border-t border-cyber-light/20">
          <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
            <p className="text-xs text-gray-500 font-mono">
              © {currentYear} Frisk Security. Built for Hackathon.
            </p>
            <div className="flex items-center gap-2">
              <span className="text-xs text-gray-600 font-mono">v1.0.0-beta</span>
              <span className="text-gray-600">|</span>
              <span className="text-xs text-gray-600 font-mono">Last updated: Dec 2024</span>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
