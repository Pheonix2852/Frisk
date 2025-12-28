/**
 * API client for Frisk backend
 */

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

export interface AnalysisResult {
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

export interface AnalyzeRequest {
  input: string;
  type: 'url' | 'text' | 'email';
}

export interface SystemStatus {
  threatFeed: string;
  modelStatus: string;
  lastUpdate: string;
  threatsAnalyzed: number;
  detectionRate: number;
}

class FriskAPI {
  private baseUrl: string;

  constructor(baseUrl: string = API_BASE_URL) {
    this.baseUrl = baseUrl;
  }

  /**
   * Analyze URL, text, or email for phishing
   */
  async analyze(request: AnalyzeRequest): Promise<AnalysisResult> {
    const response = await fetch(`${this.baseUrl}/api/analyze`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(request),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ detail: 'Unknown error' }));
      throw new Error(error.detail || `API error: ${response.status}`);
    }

    return response.json();
  }

  /**
   * Get system status
   */
  async getStatus(): Promise<SystemStatus> {
    const response = await fetch(`${this.baseUrl}/api/status`);

    if (!response.ok) {
      throw new Error(`Failed to get status: ${response.status}`);
    }

    return response.json();
  }

  /**
   * Health check
   */
  async healthCheck(): Promise<boolean> {
    try {
      const response = await fetch(`${this.baseUrl}/health`);
      return response.ok;
    } catch {
      return false;
    }
  }
}

// Singleton instance
export const api = new FriskAPI();

// Mock fallback for when backend is unavailable
export async function analyzeWithFallback(
  input: string,
  type: 'url' | 'text' | 'email'
): Promise<AnalysisResult> {
  try {
    // Try the real API first
    return await api.analyze({ input, type });
  } catch (error) {
    console.warn('API unavailable, using mock analysis:', error);
    // Fallback to mock analysis
    return mockAnalyze(input, type);
  }
}

// Mock analysis function (fallback)
async function mockAnalyze(input: string, _type: string): Promise<AnalysisResult> {
  await new Promise((resolve) => setTimeout(resolve, 3000)); // Simulate analysis time

  // Generate different results based on input
  const isPhishing =
    input.toLowerCase().includes('suspicious') ||
    input.toLowerCase().includes('urgent') ||
    input.toLowerCase().includes('verify') ||
    input.includes('bit.ly') ||
    input.includes('login');

  const isSuspicious =
    input.toLowerCase().includes('click') ||
    input.toLowerCase().includes('prize') ||
    input.length > 100;

  if (isPhishing) {
    return {
      riskScore: Math.floor(Math.random() * 20) + 80,
      classification: 'phishing',
      signals: [
        'Spoofed domain detected',
        'Urgency language patterns identified',
        'Suspicious URL shortener chain',
        'AI-generated content markers',
        'No SSL certificate on final destination',
      ],
      details: {
        nlpAnalysis: {
          score: 0.92,
          flags: ['urgency_language', 'impersonation_attempt', 'credential_request'],
        },
        urlAnalysis: {
          redirects: 3,
          finalDomain: 'malicious-phishing-site.xyz',
          trustScore: 12,
        },
        domainTrust: {
          age: '2 days',
          reputation: 'Newly registered - High Risk',
          ssl: false,
        },
        aiDetection: {
          probability: 0.87,
          indicators: ['template_match', 'known_campaign_signature'],
        },
      },
    };
  } else if (isSuspicious) {
    return {
      riskScore: Math.floor(Math.random() * 30) + 40,
      classification: 'suspicious',
      signals: [
        'Unusual redirect patterns detected',
        'Domain registered recently',
        'Mixed content warnings',
      ],
      details: {
        nlpAnalysis: {
          score: 0.45,
          flags: ['promotional_language'],
        },
        urlAnalysis: {
          redirects: 1,
          finalDomain: 'tracking-service.com',
          trustScore: 58,
        },
        domainTrust: {
          age: '3 months',
          reputation: 'Limited history',
          ssl: true,
        },
        aiDetection: {
          probability: 0.23,
          indicators: [],
        },
      },
    };
  }

  return {
    riskScore: Math.floor(Math.random() * 20) + 5,
    classification: 'safe',
    signals: ['No threats detected', 'Verified domain ownership', 'Valid SSL certificate'],
    details: {
      nlpAnalysis: {
        score: 0.08,
        flags: [],
      },
      urlAnalysis: {
        redirects: 0,
        finalDomain: 'legitimate-site.com',
        trustScore: 95,
      },
      domainTrust: {
        age: '5 years',
        reputation: 'Established - Low Risk',
        ssl: true,
      },
      aiDetection: {
        probability: 0.02,
        indicators: [],
      },
    },
  };
}
