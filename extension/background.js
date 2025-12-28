/**
 * Frisk - AI Phishing Detection Extension
 * Background Service Worker
 * 
 * Handles URL scanning, badge updates, and communication with the FastAPI backend
 */

const API_BASE_URL = 'http://localhost:8000';
const API_ANALYZE_URL = `${API_BASE_URL}/api/analyze`;
const API_ANALYZE_CONTENT_URL = `${API_BASE_URL}/api/analyze-content`;

// Cache for scan results to avoid re-scanning the same URL
const scanCache = new Map();
const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

// Badge colors for different risk levels
const BADGE_COLORS = {
  safe: '#10B981',      // Green
  warning: '#F59E0B',   // Yellow/Orange
  danger: '#EF4444',    // Red
  scanning: '#6366F1',  // Purple
  error: '#6B7280'      // Gray
};

// URLs to skip scanning
const SKIP_PATTERNS = [
  /^chrome:\/\//,
  /^chrome-extension:\/\//,
  /^edge:\/\//,
  /^about:/,
  /^file:\/\//,
  /^localhost/,
  /^127\.0\.0\.1/,
  /^192\.168\./,
  /^10\./,
  /^172\.(1[6-9]|2[0-9]|3[01])\./
];

/**
 * Check if URL should be skipped
 */
function shouldSkipUrl(url) {
  if (!url) return true;
  return SKIP_PATTERNS.some(pattern => pattern.test(url));
}

/**
 * Extract domain from URL
 */
function extractDomain(url) {
  try {
    const urlObj = new URL(url);
    return urlObj.hostname;
  } catch {
    return url;
  }
}

/**
 * Update the extension badge
 */
async function updateBadge(tabId, status, score = null) {
  const badgeConfig = {
    safe: { text: '✓', color: BADGE_COLORS.safe },
    warning: { text: '!', color: BADGE_COLORS.warning },
    danger: { text: '✗', color: BADGE_COLORS.danger },
    scanning: { text: '...', color: BADGE_COLORS.scanning },
    error: { text: '?', color: BADGE_COLORS.error }
  };

  const config = badgeConfig[status] || badgeConfig.error;
  
  // If we have a score, show it instead of symbol
  const text = score !== null ? `${score}%` : config.text;
  
  try {
    await chrome.action.setBadgeText({ tabId, text });
    await chrome.action.setBadgeBackgroundColor({ tabId, color: config.color });
  } catch (e) {
    console.error('Failed to update badge:', e);
  }
}

/**
 * Analyze URL using the Frisk API
 */
async function analyzeUrl(url) {
  // Check cache first
  const cached = scanCache.get(url);
  if (cached && Date.now() - cached.timestamp < CACHE_DURATION) {
    return cached.result;
  }

  try {
    const response = await fetch(API_ANALYZE_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        input: url,
        type: 'url'
      })
    });

    if (!response.ok) {
      throw new Error(`API error: ${response.status}`);
    }

    const result = await response.json();
    
    // Cache the result
    scanCache.set(url, {
      result,
      timestamp: Date.now()
    });

    return result;
  } catch (error) {
    console.error('API request failed:', error);
    throw error;
  }
}

/**
 * Analyze page content using the Frisk API
 */
async function analyzeContent(url, content, title) {
  // Check cache first with content hash
  const cacheKey = `content_${url}`;
  const cached = scanCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < CACHE_DURATION) {
    return cached.result;
  }

  try {
    const response = await fetch(API_ANALYZE_CONTENT_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        url: url,
        content: content,
        title: title || ''
      })
    });

    if (!response.ok) {
      throw new Error(`API error: ${response.status}`);
    }

    const result = await response.json();
    
    // Cache the result
    scanCache.set(cacheKey, {
      result,
      timestamp: Date.now()
    });

    return result;
  } catch (error) {
    console.error('Content analysis API request failed:', error);
    throw error;
  }
}

/**
 * Get risk level from score
 */
function getRiskLevel(score) {
  if (score <= 30) return 'safe';
  if (score <= 60) return 'warning';
  return 'danger';
}

/**
 * Main scan function
 */
async function scanTab(tabId, url) {
  if (shouldSkipUrl(url)) {
    await updateBadge(tabId, 'safe');
    return null;
  }

  // Update badge to scanning state
  await updateBadge(tabId, 'scanning');

  try {
    const result = await analyzeUrl(url);
    const riskLevel = getRiskLevel(result.riskScore);
    
    // Update badge with result
    await updateBadge(tabId, riskLevel, result.riskScore);

    // Store result for popup
    await chrome.storage.local.set({
      [`scan_${tabId}`]: {
        url,
        domain: extractDomain(url),
        result,
        timestamp: Date.now()
      }
    });

    // If dangerous, notify content script to show warning
    if (riskLevel === 'danger') {
      try {
        await chrome.tabs.sendMessage(tabId, {
          type: 'PHISHING_DETECTED',
          data: result
        });
      } catch (e) {
        // Content script might not be ready yet
        console.log('Could not send message to content script');
      }
    }

    // Always notify content script of URL scan completion for widget
    try {
      await chrome.tabs.sendMessage(tabId, {
        type: 'URL_SCAN_COMPLETE',
        data: result
      });
    } catch (e) {
      // Content script might not be ready yet
    }

    return result;
  } catch (error) {
    console.error('Scan failed:', error);
    await updateBadge(tabId, 'error');
    
    // Store error state
    await chrome.storage.local.set({
      [`scan_${tabId}`]: {
        url,
        domain: extractDomain(url),
        error: error.message,
        timestamp: Date.now()
      }
    });

    return null;
  }
}

// Listen for navigation completion
chrome.webNavigation.onCompleted.addListener(async (details) => {
  // Only scan main frame
  if (details.frameId !== 0) return;
  
  await scanTab(details.tabId, details.url);
});

// Listen for tab updates (URL changes without full navigation)
chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  if (changeInfo.status === 'complete' && tab.url) {
    await scanTab(tabId, tab.url);
  }
});

// Listen for tab activation (switching tabs)
chrome.tabs.onActivated.addListener(async (activeInfo) => {
  try {
    const tab = await chrome.tabs.get(activeInfo.tabId);
    if (tab.url) {
      // Check if we have cached results
      const stored = await chrome.storage.local.get(`scan_${activeInfo.tabId}`);
      const scanData = stored[`scan_${activeInfo.tabId}`];
      
      if (scanData && scanData.result) {
        const riskLevel = getRiskLevel(scanData.result.riskScore);
        await updateBadge(activeInfo.tabId, riskLevel, scanData.result.riskScore);
      } else if (!shouldSkipUrl(tab.url)) {
        // Re-scan if no cached result
        await scanTab(activeInfo.tabId, tab.url);
      }
    }
  } catch (e) {
    console.error('Tab activation handler error:', e);
  }
});

// Clean up when tab is closed
chrome.tabs.onRemoved.addListener((tabId) => {
  chrome.storage.local.remove(`scan_${tabId}`);
});

// Handle messages from popup or content script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'GET_SCAN_RESULT') {
    chrome.storage.local.get(`scan_${message.tabId}`).then(result => {
      sendResponse(result[`scan_${message.tabId}`] || null);
    });
    return true; // Keep channel open for async response
  }
  
  if (message.type === 'RESCAN') {
    scanTab(message.tabId, message.url).then(result => {
      sendResponse(result);
    });
    return true;
  }
  
  if (message.type === 'SCAN_URL') {
    analyzeUrl(message.url).then(result => {
      sendResponse(result);
    }).catch(error => {
      sendResponse({ error: error.message });
    });
    return true;
  }

  if (message.type === 'GET_SETTINGS') {
    chrome.storage.sync.get(['autoScan', 'showWarnings', 'whitelist']).then(settings => {
      sendResponse({
        autoScan: settings.autoScan !== false,
        showWarnings: settings.showWarnings !== false,
        whitelist: settings.whitelist || []
      });
    });
    return true;
  }

  if (message.type === 'GET_CURRENT_TAB') {
    chrome.tabs.query({ active: true, currentWindow: true }).then(tabs => {
      sendResponse(tabs[0] || null);
    });
    return true;
  }

  if (message.type === 'ANALYZE_CONTENT') {
    const { url, content, title } = message.data;
    analyzeContent(url, content, title).then(result => {
      // Store content analysis result
      if (sender.tab) {
        chrome.storage.local.set({
          [`content_${sender.tab.id}`]: {
            url,
            result,
            timestamp: Date.now()
          }
        });
        
        // If high risk, notify content script
        if (result.riskScore >= 60) {
          chrome.tabs.sendMessage(sender.tab.id, {
            type: 'CONTENT_PHISHING_DETECTED',
            data: result
          }).catch(e => console.log('Could not send content warning to tab'));
        }
      }
      sendResponse(result);
    }).catch(error => {
      console.error('Content analysis failed:', error);
      sendResponse({ error: error.message });
    });
    return true;
  }

  if (message.type === 'GET_CONTENT_RESULT') {
    chrome.storage.local.get(`content_${message.tabId}`).then(result => {
      sendResponse(result[`content_${message.tabId}`] || null);
    });
    return true;
  }
});

// Initialize on install
chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    // Set default settings
    chrome.storage.sync.set({
      autoScan: true,
      showWarnings: true,
      whitelist: []
    });
    
    console.log('Frisk extension installed');
  }
});

// Periodic cache cleanup
setInterval(() => {
  const now = Date.now();
  for (const [url, data] of scanCache.entries()) {
    if (now - data.timestamp > CACHE_DURATION) {
      scanCache.delete(url);
    }
  }
}, 60 * 1000); // Clean every minute
