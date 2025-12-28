/**
 * Scanner Page
 * Dedicated page for threat analysis
 */

import { AnalysisPanel } from '@/components/sections/AnalysisPanel';

export function Scanner() {
  return (
    <div className="min-h-screen bg-cyber-black pt-20">
      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="text-center mb-8">
          <h1 className="text-3xl md:text-4xl font-bold text-white mb-4">
            Threat <span className="text-neon-teal">Analysis</span> Console
          </h1>
          <p className="text-gray-400 max-w-2xl mx-auto">
            Enter a URL, email, or text to analyze for potential phishing threats. 
            Our AI-powered system will scan and provide detailed risk assessment.
          </p>
        </div>
        <AnalysisPanel />
      </div>
    </div>
  );
}

export default Scanner;
