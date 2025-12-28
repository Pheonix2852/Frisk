/**
 * Frisk - AI Phishing Detection Extension
 * Content Script
 * 
 * Injects warning overlays for phishing sites, scans links, and analyzes page content
 */

(function() {
  'use strict';

  // Prevent multiple injections
  if (window.__friskInjected) return;
  window.__friskInjected = true;

  let warningOverlay = null;
  let contentWarningBanner = null;
  let linkTooltip = null;
  let contentScanComplete = false;
  let statusWidget = null;
  let currentScanResult = null;
  let contentScanResult = null;

  /**
   * Extract text content from page for analysis
   */
  function extractPageContent() {
    const bodyText = document.body ? document.body.innerText : '';
    const forms = document.querySelectorAll('form');
    const inputs = document.querySelectorAll('input');
    const links = document.querySelectorAll('a[href]');
    
    let formHtml = '';
    forms.forEach(form => {
      formHtml += form.outerHTML + '\n';
    });
    
    const metaDescription = document.querySelector('meta[name="description"]')?.content || '';
    const metaKeywords = document.querySelector('meta[name="keywords"]')?.content || '';
    
    const content = `
      TITLE: ${document.title}
      META_DESC: ${metaDescription}
      META_KEYWORDS: ${metaKeywords}
      FORMS: ${formHtml}
      BODY_TEXT: ${bodyText.substring(0, 10000)}
    `;
    
    return {
      content: content,
      title: document.title,
      url: window.location.href,
      hasPasswordField: document.querySelector('input[type="password"]') !== null,
      hasForm: forms.length > 0,
      formCount: forms.length,
      linkCount: links.length,
      inputCount: inputs.length
    };
  }

  /**
   * Create floating status widget
   */
  function createStatusWidget() {
    if (statusWidget) return;

    const widget = document.createElement('div');
    widget.id = 'frisk-status-widget';
    widget.className = 'frisk-widget-loading';
    widget.innerHTML = `
      <div class="frisk-widget-mini" id="frisk-widget-mini">
        <div class="frisk-widget-icon">🛡️</div>
        <div class="frisk-widget-score">...</div>
      </div>
      <div class="frisk-widget-expanded" id="frisk-widget-expanded">
        <div class="frisk-widget-header">
          <div class="frisk-widget-logo">🛡️ Frisk</div>
          <button class="frisk-widget-close" id="frisk-widget-close">×</button>
        </div>
        <div class="frisk-widget-body">
          <div class="frisk-widget-loading-text">Scanning...</div>
        </div>
      </div>
    `;

    document.body.appendChild(widget);
    statusWidget = widget;

    // Mini widget click to expand
    document.getElementById('frisk-widget-mini').addEventListener('click', (e) => {
      e.stopPropagation();
      widget.classList.add('frisk-widget-open');
    });

    // Close button
    document.getElementById('frisk-widget-close').addEventListener('click', (e) => {
      e.stopPropagation();
      widget.classList.remove('frisk-widget-open');
    });

    // Click outside to close
    document.addEventListener('click', (e) => {
      if (!widget.contains(e.target)) {
        widget.classList.remove('frisk-widget-open');
      }
    });
  }

  /**
   * Update status widget with scan results
   */
  function updateStatusWidget(urlResult, contentResult) {
    if (!statusWidget) createStatusWidget();
    
    // Combine results - use higher risk score
    const urlScore = urlResult?.riskScore || 0;
    const contentScore = contentResult?.riskScore || 0;
    const combinedScore = Math.max(urlScore, contentScore);
    
    let status = 'safe';
    let statusText = 'Safe';
    let statusColor = '#10b981';
    
    if (combinedScore > 60) {
      status = 'danger';
      statusText = 'Danger';
      statusColor = '#ef4444';
    } else if (combinedScore > 30) {
      status = 'warning';
      statusText = 'Caution';
      statusColor = '#f59e0b';
    }

    // Update mini widget
    statusWidget.className = `frisk-widget-${status}`;
    statusWidget.querySelector('.frisk-widget-score').textContent = `${combinedScore}%`;

    // Build expanded content
    const domain = new URL(window.location.href).hostname;
    const urlSignals = urlResult?.signals || [];
    const contentSignals = contentResult?.signals || [];
    const allSignals = [...new Set([...urlSignals, ...contentSignals])].slice(0, 5);
    
    const expandedBody = statusWidget.querySelector('.frisk-widget-body');
    expandedBody.innerHTML = `
      <div class="frisk-widget-main">
        <div class="frisk-widget-score-large ${status}">
          <span class="frisk-score-number">${combinedScore}%</span>
          <span class="frisk-score-label">Risk Score</span>
        </div>
        <div class="frisk-widget-status ${status}">
          <span class="frisk-status-badge">${statusText.toUpperCase()}</span>
        </div>
      </div>
      
      <div class="frisk-widget-domain">
        <span class="frisk-domain-label">Domain</span>
        <span class="frisk-domain-value">${domain}</span>
      </div>

      <div class="frisk-widget-breakdown">
        <div class="frisk-breakdown-item">
          <span class="frisk-breakdown-label">URL Analysis</span>
          <span class="frisk-breakdown-score ${urlScore > 60 ? 'danger' : urlScore > 30 ? 'warning' : 'safe'}">${urlScore}%</span>
        </div>
        <div class="frisk-breakdown-item">
          <span class="frisk-breakdown-label">Content Analysis</span>
          <span class="frisk-breakdown-score ${contentScore > 60 ? 'danger' : contentScore > 30 ? 'warning' : 'safe'}">${contentScore}%</span>
        </div>
      </div>

      ${allSignals.length > 0 && allSignals[0] !== 'No suspicious patterns detected' ? `
        <div class="frisk-widget-signals">
          <span class="frisk-signals-title">⚠️ Signals Detected</span>
          <ul class="frisk-signals-list">
            ${allSignals.map(s => `<li>${s}</li>`).join('')}
          </ul>
        </div>
      ` : `
        <div class="frisk-widget-signals frisk-signals-safe">
          <span class="frisk-signals-title">✓ No Threats Detected</span>
          <p class="frisk-signals-message">This page appears to be safe.</p>
        </div>
      `}

      <div class="frisk-widget-actions">
        ${combinedScore > 40 ? `
          <button class="frisk-widget-btn frisk-btn-report" id="frisk-widget-report">Report Issue</button>
        ` : ''}
        <button class="frisk-widget-btn frisk-btn-rescan" id="frisk-widget-rescan">↻ Rescan</button>
      </div>

      <div class="frisk-widget-footer">
        Powered by <strong>Frisk AI</strong>
      </div>
    `;

    // Add rescan handler
    document.getElementById('frisk-widget-rescan')?.addEventListener('click', (e) => {
      e.stopPropagation();
      contentScanComplete = false;
      currentScanResult = null;
      contentScanResult = null;
      statusWidget.className = 'frisk-widget-loading';
      statusWidget.querySelector('.frisk-widget-score').textContent = '...';
      expandedBody.innerHTML = '<div class="frisk-widget-loading-text">Rescanning...</div>';
      
      // Trigger rescan
      fetchUrlScanResult();
      setTimeout(analyzePageContent, 500);
    });

    // Report handler
    document.getElementById('frisk-widget-report')?.addEventListener('click', (e) => {
      e.stopPropagation();
      alert('Report submitted. Thank you for helping improve Frisk!');
    });
  }

  /**
   * Fetch URL scan result from background
   */
  async function fetchUrlScanResult() {
    try {
      const tabs = await chrome.runtime.sendMessage({ type: 'GET_CURRENT_TAB' });
      const result = await chrome.runtime.sendMessage({
        type: 'SCAN_URL',
        url: window.location.href
      });
      
      if (result && !result.error) {
        currentScanResult = result;
        updateStatusWidget(currentScanResult, contentScanResult);
      }
    } catch (e) {
      console.error('Frisk: Failed to fetch URL scan result:', e);
    }
  }

  /**
   * Show content analysis warning banner (non-blocking)
   */
  function showContentWarningBanner(data) {
    if (contentWarningBanner) return;

    const banner = document.createElement('div');
    banner.id = 'frisk-content-banner';
    banner.innerHTML = `
      <div class="frisk-banner-content">
        <div class="frisk-banner-icon">⚠️</div>
        <div class="frisk-banner-text">
          <strong>Frisk Alert:</strong> Suspicious content detected on this page
          <span class="frisk-banner-score">${data.riskScore}% risk</span>
        </div>
        <div class="frisk-banner-actions">
          <button id="frisk-banner-details" class="frisk-banner-btn">View Details</button>
          <button id="frisk-banner-dismiss" class="frisk-banner-btn frisk-banner-btn-dismiss">×</button>
        </div>
      </div>
    `;

    document.body.insertBefore(banner, document.body.firstChild);
    contentWarningBanner = banner;
    document.body.style.marginTop = '60px';

    document.getElementById('frisk-banner-details').addEventListener('click', () => {
      showContentWarning(data);
    });

    document.getElementById('frisk-banner-dismiss').addEventListener('click', () => {
      banner.classList.add('frisk-banner-dismissed');
      setTimeout(() => {
        banner.remove();
        contentWarningBanner = null;
        document.body.style.marginTop = '';
      }, 300);
    });
  }

  /**
   * Show full content warning overlay with details
   */
  function showContentWarning(data) {
    // Remove any existing overlay first
    const existingOverlay = document.getElementById('frisk-content-warning-overlay');
    if (existingOverlay) {
      existingOverlay.remove();
      document.body.style.overflow = '';
    }
    
    if (contentWarningBanner) {
      contentWarningBanner.remove();
      contentWarningBanner = null;
      document.body.style.marginTop = '';
    }

    const overlay = document.createElement('div');
    overlay.id = 'frisk-content-warning-overlay';
    overlay.innerHTML = `
      <div class="frisk-content-warning-container">
        <div class="frisk-warning-header">
          <div class="frisk-warning-icon-large">🛡️</div>
          <h1>Content Analysis Alert</h1>
          <p class="frisk-warning-subtitle">Frisk AI has analyzed this page's content</p>
        </div>

        <div class="frisk-content-risk">
          <div class="frisk-risk-circle ${data.classification}">
            <span class="frisk-risk-number">${data.riskScore}%</span>
            <span class="frisk-risk-label">Risk</span>
          </div>
          <div class="frisk-risk-info">
            <h2 class="frisk-classification-${data.classification}">${data.classification.toUpperCase()}</h2>
            <p>${data.recommendedAction}</p>
          </div>
        </div>

        <div class="frisk-content-signals">
          <h3>🔍 Detected Signals</h3>
          <ul>
            ${(data.signals || []).map(signal => `
              <li class="frisk-signal-item">
                <span class="frisk-signal-icon">⚠</span>
                <span>${signal}</span>
              </li>
            `).join('')}
          </ul>
        </div>

        ${data.suspiciousElements && data.suspiciousElements.length > 0 ? `
          <div class="frisk-suspicious-elements">
            <h3>🎯 Suspicious Elements</h3>
            <div class="frisk-elements-list">
              ${data.suspiciousElements.map(el => `
                <div class="frisk-element-item ${el.severity || 'medium'}">
                  <span class="frisk-element-type">${el.type.replace('_', ' ')}</span>
                  ${el.brand ? `<span class="frisk-element-detail">Brand: ${el.brand}</span>` : ''}
                  ${el.url ? `<span class="frisk-element-detail">URL: ${el.url.substring(0, 50)}...</span>` : ''}
                  ${el.reason ? `<span class="frisk-element-detail">${el.reason}</span>` : ''}
                </div>
              `).join('')}
            </div>
          </div>
        ` : ''}

        <div class="frisk-content-actions">
          <button id="frisk-content-leave" class="frisk-btn frisk-btn-safe">
            ← Leave This Page
          </button>
          <button id="frisk-content-proceed" class="frisk-btn frisk-btn-outline">
            I Understand, Continue
          </button>
        </div>

        <div class="frisk-content-footer">
          <p>Analysis powered by <strong>Frisk AI</strong></p>
          <p class="frisk-footer-note">This analysis is based on content patterns. Use your judgment.</p>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);
    document.body.style.overflow = 'hidden';

    // Leave button handler
    const leaveBtn = document.getElementById('frisk-content-leave');
    if (leaveBtn) {
      leaveBtn.addEventListener('click', function() {
        document.body.style.overflow = '';
        overlay.remove();
        if (window.history.length > 1) {
          window.history.back();
        } else {
          window.location.href = 'https://www.google.com';
        }
      });
    }

    // Proceed button handler - FIXED: restore scroll immediately
    const proceedBtn = document.getElementById('frisk-content-proceed');
    if (proceedBtn) {
      proceedBtn.addEventListener('click', function() {
        // Restore scrolling IMMEDIATELY before animation
        document.body.style.overflow = '';
        document.body.style.overflowX = '';
        document.body.style.overflowY = '';
        document.body.style.position = '';
        document.body.style.width = '';
        document.body.style.height = '';
        document.body.style.top = '';
        
        // Disable pointer events on overlay to allow interaction with page below
        overlay.style.pointerEvents = 'none';
        
        // Fade out animation
        overlay.style.transition = 'opacity 0.3s ease-out';
        overlay.style.opacity = '0';
        
        // Remove after animation completes
        setTimeout(function() {
          if (overlay && overlay.parentNode) {
            overlay.parentNode.removeChild(overlay);
          }
        }, 350);
      });
    }
  }

  /**
   * Create and show the phishing warning overlay
   */
  function showPhishingWarning(data) {
    if (warningOverlay) return;

    const overlay = document.createElement('div');
    overlay.id = 'frisk-warning-overlay';
    overlay.innerHTML = `
      <div class="frisk-warning-container">
        <div class="frisk-warning-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
            <line x1="12" y1="9" x2="12" y2="13"></line>
            <line x1="12" y1="17" x2="12.01" y2="17"></line>
          </svg>
        </div>
        <h1 class="frisk-warning-title">⚠️ Phishing Alert</h1>
        <p class="frisk-warning-subtitle">Frisk AI has detected this website as potentially dangerous</p>
        
        <div class="frisk-risk-meter">
          <div class="frisk-risk-label">Risk Score</div>
          <div class="frisk-risk-bar">
            <div class="frisk-risk-fill" style="width: ${data.riskScore}%"></div>
          </div>
          <div class="frisk-risk-value">${data.riskScore}%</div>
        </div>

        <div class="frisk-warning-signals">
          <h3>Warning Signals Detected:</h3>
          <ul>
            ${(data.signals || []).map(signal => `<li>${signal}</li>`).join('')}
          </ul>
        </div>

        <div class="frisk-warning-details">
          <p><strong>URL:</strong> <span class="frisk-url">${window.location.href}</span></p>
          <p><strong>Classification:</strong> <span class="frisk-classification">${data.classification}</span></p>
        </div>

        <div class="frisk-warning-actions">
          <button id="frisk-go-back" class="frisk-btn frisk-btn-safe">
            ← Go Back to Safety
          </button>
          <button id="frisk-proceed" class="frisk-btn frisk-btn-danger">
            Proceed Anyway (Not Recommended)
          </button>
        </div>

        <div class="frisk-warning-footer">
          <p>Protected by <strong>Frisk AI</strong> - Real-time Phishing Detection</p>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);
    warningOverlay = overlay;

    // Add event listeners
    document.getElementById('frisk-go-back').addEventListener('click', () => {
      if (window.history.length > 1) {
        window.history.back();
      } else {
        window.location.href = 'https://www.google.com';
      }
    });

    document.getElementById('frisk-proceed').addEventListener('click', () => {
      overlay.classList.add('frisk-dismissed');
      setTimeout(() => {
        overlay.remove();
        warningOverlay = null;
      }, 300);
    });

    // Prevent scrolling on body
    document.body.style.overflow = 'hidden';
  }

  /**
   * Hide the warning overlay
   */
  function hideWarningOverlay() {
    if (warningOverlay) {
      warningOverlay.remove();
      warningOverlay = null;
      document.body.style.overflow = '';
    }
  }

  /**
   * Create tooltip for link scanning
   */
  function createTooltip() {
    if (linkTooltip) return linkTooltip;

    const tooltip = document.createElement('div');
    tooltip.id = 'frisk-link-tooltip';
    tooltip.className = 'frisk-tooltip';
    tooltip.style.display = 'none';
    document.body.appendChild(tooltip);
    linkTooltip = tooltip;
    return tooltip;
  }

  /**
   * Show tooltip near a link
   */
  function showTooltip(element, status, message) {
    const tooltip = createTooltip();
    const rect = element.getBoundingClientRect();
    
    tooltip.className = `frisk-tooltip frisk-tooltip-${status}`;
    tooltip.innerHTML = `
      <span class="frisk-tooltip-icon">${status === 'safe' ? '✓' : status === 'warning' ? '!' : '✗'}</span>
      <span class="frisk-tooltip-text">${message}</span>
    `;
    
    tooltip.style.display = 'block';
    tooltip.style.left = `${rect.left + window.scrollX}px`;
    tooltip.style.top = `${rect.bottom + window.scrollY + 5}px`;
  }

  /**
   * Hide tooltip
   */
  function hideTooltip() {
    if (linkTooltip) {
      linkTooltip.style.display = 'none';
    }
  }

  /**
   * Scan a link URL
   */
  async function scanLink(url) {
    try {
      const response = await chrome.runtime.sendMessage({
        type: 'SCAN_URL',
        url: url
      });
      
      if (response && !response.error) {
        return response;
      }
    } catch (e) {
      console.error('Link scan failed:', e);
    }
    return null;
  }

  /**
   * Add visual indicator to a scanned link
   */
  function markLink(link, result) {
    if (!result) return;
    
    const score = result.riskScore;
    let status = 'safe';
    
    if (score > 60) {
      status = 'danger';
    } else if (score > 30) {
      status = 'warning';
    }

    // Add data attribute
    link.dataset.friskStatus = status;
    link.dataset.friskScore = score;

    // Add visual indicator
    if (!link.querySelector('.frisk-link-indicator')) {
      const indicator = document.createElement('span');
      indicator.className = `frisk-link-indicator frisk-link-${status}`;
      indicator.innerHTML = status === 'safe' ? '✓' : status === 'warning' ? '!' : '✗';
      indicator.title = `Frisk: ${score}% risk`;
      link.appendChild(indicator);
    }
  }

  /**
   * Scan all external links on the page
   */
  async function scanPageLinks() {
    const links = document.querySelectorAll('a[href^="http"]');
    const currentHost = window.location.hostname;
    
    for (const link of links) {
      try {
        const url = new URL(link.href);
        
        // Skip same-domain links
        if (url.hostname === currentHost) continue;
        
        // Skip if already scanned
        if (link.dataset.friskScanned) continue;
        
        link.dataset.friskScanned = 'true';
        
        // Add hover handlers
        link.addEventListener('mouseenter', async (e) => {
          const result = await scanLink(link.href);
          if (result) {
            markLink(link, result);
            const status = result.riskScore > 60 ? 'danger' : result.riskScore > 30 ? 'warning' : 'safe';
            showTooltip(link, status, `${result.riskScore}% risk - ${result.classification}`);
          }
        });
        
        link.addEventListener('mouseleave', hideTooltip);
      } catch (e) {
        // Invalid URL, skip
      }
    }
  }

  /**
   * Perform content analysis - scrapes page and sends to backend
   */
  async function analyzePageContent() {
    if (contentScanComplete) return;
    contentScanComplete = true;

    try {
      const pageData = extractPageContent();
      
      // Only analyze pages with forms, password fields, or suspicious keywords
      const shouldAnalyze = pageData.hasPasswordField || 
                           pageData.hasForm || 
                           pageData.content.toLowerCase().includes('login') ||
                           pageData.content.toLowerCase().includes('sign in') ||
                           pageData.content.toLowerCase().includes('verify') ||
                           pageData.content.toLowerCase().includes('account');
      
      if (!shouldAnalyze) {
        console.log('Frisk: Page does not require deep content analysis');
        // Still update widget with content score of 0
        contentScanResult = { riskScore: 0, signals: [], classification: 'safe' };
        updateStatusWidget(currentScanResult, contentScanResult);
        return;
      }

      console.log('Frisk: Analyzing page content...');
      
      // Send to background for analysis
      const result = await chrome.runtime.sendMessage({
        type: 'ANALYZE_CONTENT',
        data: pageData
      });

      if (result && !result.error) {
        console.log('Frisk: Content analysis result:', result);
        contentScanResult = result;
        
        // Update status widget
        updateStatusWidget(currentScanResult, contentScanResult);
        
        // Store result for popup
        chrome.runtime.sendMessage({
          type: 'STORE_CONTENT_RESULT',
          data: {
            url: window.location.href,
            result: result
          }
        });

        // Show warning based on severity
        if (result.hasPhishingContent) {
          if (result.riskScore >= 60) {
            showContentWarning(result);
          } else if (result.riskScore >= 40) {
            showContentWarningBanner(result);
          }
        }
      } else {
        // No content analysis needed, just update widget
        contentScanResult = { riskScore: 0, signals: [], classification: 'safe' };
        updateStatusWidget(currentScanResult, contentScanResult);
      }
    } catch (e) {
      console.error('Frisk: Content analysis failed:', e);
      contentScanResult = { riskScore: 0, signals: [], classification: 'safe' };
      updateStatusWidget(currentScanResult, contentScanResult);
    }
  }

  /**
   * Initialize content script
   */
  function init() {
    // Create status widget immediately
    createStatusWidget();
    
    // Fetch URL scan result
    fetchUrlScanResult();
    
    // Listen for messages from background script
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      if (message.type === 'PHISHING_DETECTED') {
        showPhishingWarning(message.data);
        sendResponse({ received: true });
      }
      
      if (message.type === 'CONTENT_PHISHING_DETECTED') {
        if (message.data.riskScore >= 60) {
          showContentWarning(message.data);
        } else {
          showContentWarningBanner(message.data);
        }
        sendResponse({ received: true });
      }
      
      if (message.type === 'URL_SCAN_COMPLETE') {
        currentScanResult = message.data;
        updateStatusWidget(currentScanResult, contentScanResult);
        sendResponse({ received: true });
      }
      
      if (message.type === 'HIDE_WARNING') {
        hideWarningOverlay();
        sendResponse({ received: true });
      }

      if (message.type === 'GET_PAGE_INFO') {
        const pageData = extractPageContent();
        sendResponse({
          title: document.title,
          url: window.location.href,
          links: Array.from(document.querySelectorAll('a[href^="http"]')).length,
          hasPasswordField: pageData.hasPasswordField,
          formCount: pageData.formCount
        });
      }

      if (message.type === 'GET_PAGE_CONTENT') {
        const pageData = extractPageContent();
        sendResponse(pageData);
      }

      if (message.type === 'TRIGGER_CONTENT_SCAN') {
        contentScanComplete = false;
        analyzePageContent();
        sendResponse({ triggered: true });
      }
    });

    // Scan page links after a delay
    setTimeout(scanPageLinks, 2000);
    
    // Analyze page content after page fully loads
    setTimeout(analyzePageContent, 3000);
  }

  // Initialize when DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
