/**
 * Frisk - AI Phishing Detection Extension
 * Popup Logic
 */

// DOM Elements
const loadingState = document.getElementById('loading-state');
const errorState = document.getElementById('error-state');
const resultState = document.getElementById('result-state');
const skipState = document.getElementById('skip-state');
const errorMessage = document.getElementById('error-message');
const authStatus = document.getElementById('auth-status');
const subscriptionBanner = document.getElementById('subscription-banner');

// Result elements
const statusBanner = document.getElementById('status-banner');
const statusIcon = document.getElementById('status-icon');
const statusText = document.getElementById('status-text');
const statusDomain = document.getElementById('status-domain');
const riskValue = document.getElementById('risk-value');
const riskFill = document.getElementById('risk-fill');
const signalsList = document.getElementById('signals-list');
const detailsContent = document.getElementById('details-content');

// Buttons
const retryBtn = document.getElementById('retry-btn');
const rescanBtn = document.getElementById('rescan-btn');
const reportBtn = document.getElementById('report-btn');
const settingsBtn = document.getElementById('settings-btn');

// API Base URL
const API_URL = 'http://localhost:8000';

// Current tab info
let currentTab = null;
let currentUser = null;
let userSubscription = null;

/**
 * Initialize auth status display
 */
async function initAuth() {
  try {
    const storage = await chrome.storage.local.get(['access_token', 'user_email']);
    
    if (storage.access_token && storage.user_email) {
      currentUser = { email: storage.user_email };
      
      // Fetch subscription status
      await fetchSubscription(storage.access_token);
      
      authStatus.innerHTML = `
        <div class="auth-user">
          <span>👤</span>
          <span>${storage.user_email.split('@')[0]}</span>
          ${userSubscription ? `<span class="tier-badge ${userSubscription.tier}">${userSubscription.tier}</span>` : ''}
        </div>
        <button id="logout-btn" class="btn-logout">Logout</button>
      `;
      
      document.getElementById('logout-btn').addEventListener('click', async () => {
        await chrome.storage.local.remove(['access_token', 'refresh_token', 'user_email']);
        currentUser = null;
        userSubscription = null;
        initAuth();
        updateSubscriptionBanner();
      });
      
      updateSubscriptionBanner();
    } else {
      currentUser = null;
      userSubscription = null;
      authStatus.innerHTML = `
        <div class="auth-buttons">
          <button id="login-btn" class="btn-auth-small">Login</button>
          <button id="register-btn" class="btn-auth-small primary">Sign Up</button>
        </div>
      `;
      
      document.getElementById('login-btn').addEventListener('click', () => {
        chrome.tabs.create({ url: chrome.runtime.getURL('login.html') });
      });
      
      document.getElementById('register-btn').addEventListener('click', () => {
        chrome.tabs.create({ url: chrome.runtime.getURL('register.html') });
      });
      
      updateSubscriptionBanner();
    }
  } catch (error) {
    console.error('Auth init error:', error);
  }
}

/**
 * Fetch user subscription status
 */
async function fetchSubscription(token) {
  try {
    const response = await fetch(`${API_URL}/api/subscription`, {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });
    
    if (response.ok) {
      userSubscription = await response.json();
    }
  } catch (error) {
    console.error('Failed to fetch subscription:', error);
  }
}

/**
 * Update subscription banner
 */
function updateSubscriptionBanner() {
  if (!subscriptionBanner) return;
  
  if (!currentUser) {
    subscriptionBanner.innerHTML = `
      <div class="upgrade-prompt">
        <span>🔒 Sign in to track your scans</span>
      </div>
    `;
    subscriptionBanner.className = 'subscription-banner guest';
  } else if (userSubscription) {
    const { tier, scans_this_month, scan_limit, can_scan } = userSubscription;
    
    if (tier === 'free') {
      const usagePercent = Math.min((scans_this_month / scan_limit) * 100, 100);
      subscriptionBanner.innerHTML = `
        <div class="usage-info">
          <span>${scans_this_month}/${scan_limit} scans</span>
          <div class="usage-bar">
            <div class="usage-fill" style="width: ${usagePercent}%"></div>
          </div>
        </div>
        <button id="upgrade-btn" class="btn-upgrade">Upgrade</button>
      `;
      subscriptionBanner.className = 'subscription-banner free';
      
      document.getElementById('upgrade-btn')?.addEventListener('click', () => {
        chrome.tabs.create({ url: 'http://localhost:5173/#pricing' });
      });
    } else if (tier === 'basic') {
      const usagePercent = Math.min((scans_this_month / scan_limit) * 100, 100);
      subscriptionBanner.innerHTML = `
        <div class="usage-info">
          <span>⚡ Basic: ${scans_this_month}/${scan_limit} scans</span>
          <div class="usage-bar basic">
            <div class="usage-fill" style="width: ${usagePercent}%"></div>
          </div>
        </div>
      `;
      subscriptionBanner.className = 'subscription-banner basic';
    } else if (tier === 'premium') {
      subscriptionBanner.innerHTML = `
        <div class="premium-info">
          <span>👑 Premium - Unlimited Scans</span>
        </div>
      `;
      subscriptionBanner.className = 'subscription-banner premium';
    }
  }
}

// URLs to skip
const SKIP_PATTERNS = [
  /^chrome:\/\//,
  /^chrome-extension:\/\//,
  /^edge:\/\//,
  /^about:/,
  /^file:\/\//,
  /^localhost/,
  /^127\.0\.0\.1/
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
 * Get risk level from score
 */
function getRiskLevel(score) {
  if (score <= 30) return 'safe';
  if (score <= 60) return 'warning';
  return 'danger';
}

/**
 * Show a specific state
 */
function showState(state) {
  loadingState.classList.add('hidden');
  errorState.classList.add('hidden');
  resultState.classList.add('hidden');
  skipState.classList.add('hidden');
  
  state.classList.remove('hidden');
}

/**
 * Display scan results
 */
function displayResults(data) {
  const { url, domain, result, error } = data;
  
  if (error) {
    errorMessage.textContent = error;
    showState(errorState);
    return;
  }
  
  if (!result) {
    errorMessage.textContent = 'No scan results available';
    showState(errorState);
    return;
  }
  
  const riskLevel = getRiskLevel(result.riskScore);
  
  // Update status banner
  statusBanner.className = `status-banner ${riskLevel}`;
  statusIcon.textContent = riskLevel === 'safe' ? '✓' : riskLevel === 'warning' ? '!' : '✗';
  statusText.textContent = result.classification.charAt(0).toUpperCase() + result.classification.slice(1);
  statusDomain.textContent = domain || extractDomain(url);
  
  // Update risk meter
  riskValue.textContent = `${result.riskScore}%`;
  riskValue.className = `risk-value ${riskLevel}`;
  riskFill.style.width = `${result.riskScore}%`;
  riskFill.className = `risk-fill ${riskLevel}`;
  
  // Update signals
  signalsList.innerHTML = '';
  const signals = result.signals || [];
  
  if (signals.length === 0) {
    signals.push('No concerning signals detected');
  }
  
  signals.forEach(signal => {
    const isPositive = signal.includes('✓') || signal.toLowerCase().includes('clean') || signal.toLowerCase().includes('safe');
    const isNegative = signal.toLowerCase().includes('suspicious') || 
                       signal.toLowerCase().includes('phishing') || 
                       signal.toLowerCase().includes('detected') ||
                       signal.toLowerCase().includes('impersonation');
    
    const iconClass = isPositive ? 'positive' : isNegative ? 'negative' : 'neutral';
    const iconText = isPositive ? '✓' : isNegative ? '!' : '•';
    
    const li = document.createElement('li');
    li.innerHTML = `
      <span class="signal-icon ${iconClass}">${iconText}</span>
      <span class="signal-text">${signal}</span>
    `;
    signalsList.appendChild(li);
  });
  
  // Update details
  const details = result.details || {};
  detailsContent.innerHTML = `
    <div class="detail-row">
      <span class="detail-label">URL</span>
      <span class="detail-value">${url}</span>
    </div>
    <div class="detail-row">
      <span class="detail-label">Domain</span>
      <span class="detail-value">${domain || extractDomain(url)}</span>
    </div>
    <div class="detail-row">
      <span class="detail-label">AI Confidence</span>
      <span class="detail-value">${details.aiDetection?.probability !== undefined ? 
        (details.aiDetection.probability * 100).toFixed(1) + '%' : 'N/A'}</span>
    </div>
    <div class="detail-row">
      <span class="detail-label">Trust Score</span>
      <span class="detail-value">${details.urlAnalysis?.trustScore || 'N/A'}</span>
    </div>
    <div class="detail-row">
      <span class="detail-label">SSL Certificate</span>
      <span class="detail-value">${details.domainTrust?.ssl ? 'Valid ✓' : 'Invalid ✗'}</span>
    </div>
    <div class="detail-row">
      <span class="detail-label">Reputation</span>
      <span class="detail-value">${details.domainTrust?.reputation || 'Unknown'}</span>
    </div>
  `;
  
  showState(resultState);
}

/**
 * Fetch scan results for current tab
 */
async function fetchResults() {
  showState(loadingState);
  
  try {
    // Get current tab
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    currentTab = tab;
    
    if (!tab || !tab.url) {
      showState(skipState);
      return;
    }
    
    // Check if URL should be skipped
    if (shouldSkipUrl(tab.url)) {
      showState(skipState);
      return;
    }
    
    // Request scan results from background script
    const scanData = await chrome.runtime.sendMessage({
      type: 'GET_SCAN_RESULT',
      tabId: tab.id
    });
    
    if (scanData) {
      displayResults(scanData);
    } else {
      // No cached results, trigger a new scan
      await rescan();
    }
  } catch (error) {
    console.error('Error fetching results:', error);
    errorMessage.textContent = error.message || 'Failed to get scan results';
    showState(errorState);
  }
}

/**
 * Trigger a re-scan
 */
async function rescan() {
  if (!currentTab || !currentTab.url) return;
  
  showState(loadingState);
  
  try {
    const result = await chrome.runtime.sendMessage({
      type: 'RESCAN',
      tabId: currentTab.id,
      url: currentTab.url
    });
    
    if (result) {
      displayResults({
        url: currentTab.url,
        domain: extractDomain(currentTab.url),
        result
      });
    } else {
      errorMessage.textContent = 'Scan returned no results. Is the backend running?';
      showState(errorState);
    }
  } catch (error) {
    console.error('Rescan error:', error);
    errorMessage.textContent = error.message || 'Failed to scan page';
    showState(errorState);
  }
}

/**
 * Open settings page
 */
function openSettings() {
  chrome.runtime.openOptionsPage();
}

/**
 * Report false positive/negative
 */
function reportIssue() {
  if (!currentTab || !currentTab.url) return;
  
  const reportUrl = `mailto:support@frisk.security?subject=Frisk%20Report&body=URL:%20${encodeURIComponent(currentTab.url)}%0A%0ADescription:%20`;
  chrome.tabs.create({ url: reportUrl });
}

// Event Listeners
retryBtn.addEventListener('click', rescan);
rescanBtn.addEventListener('click', rescan);
reportBtn.addEventListener('click', reportIssue);
settingsBtn.addEventListener('click', openSettings);

// Initialize on popup open
document.addEventListener('DOMContentLoaded', () => {
  initAuth();
  fetchResults();
});
