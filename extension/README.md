# Frisk Browser Extension 🛡️

AI-powered phishing detection browser extension for Chrome, Edge, and other Chromium-based browsers.

## Features

- **Real-time URL Scanning** - Automatically scans pages when you navigate
- **AI-Powered Detection** - Uses a fine-tuned DistilBERT model for accurate phishing detection
- **Visual Warnings** - Full-page warning overlay for dangerous sites
- **Link Scanning** - Hover over links to see their risk score
- **Badge Indicators** - Color-coded badge shows risk level at a glance
- **Whitelist Support** - Exclude trusted domains from scanning

## Installation

### Prerequisites

1. Make sure the Frisk backend is running:
   ```bash
   cd backend
   py -3.12 -m uvicorn main:app --host 0.0.0.0 --port 8000
   ```

### Load Extension in Chrome/Edge

1. Open your browser and navigate to:
   - **Chrome**: `chrome://extensions/`
   - **Edge**: `edge://extensions/`

2. Enable **Developer mode** (toggle in top-right corner)

3. Click **Load unpacked**

4. Select the `extension` folder (`D:\Hackathon\extension`)

5. The Frisk extension icon should appear in your toolbar

## Usage

### Automatic Scanning
- The extension automatically scans every page you visit
- Look at the badge icon for quick status:
  - 🟢 **Green (0-30%)** - Safe
  - 🟡 **Yellow (31-60%)** - Suspicious
  - 🔴 **Red (61-100%)** - Dangerous

### Popup Details
Click the extension icon to see:
- Overall risk score
- Classification (safe/warning/phishing)
- Detected warning signals
- Detailed analysis report

### Link Scanning
- Hover over external links to see their risk assessment
- Dangerous links will be marked with a red indicator

### Warning Overlay
When you visit a high-risk site (>60% risk):
- A full-page warning will appear
- You can go back to safety or proceed anyway

### Settings
Click the gear icon in the popup to:
- Toggle auto-scanning
- Enable/disable warning overlays
- Manage whitelisted domains

## Architecture

```
extension/
├── manifest.json      # Extension configuration
├── background.js      # Service worker - handles scanning
├── content.js         # Content script - injects warnings
├── content.css        # Warning overlay styles
├── popup.html         # Popup UI
├── popup.css          # Popup styles
├── popup.js           # Popup logic
├── options.html       # Settings page
└── icons/             # Extension icons
```

## API Integration

The extension communicates with the Frisk FastAPI backend:

- **Endpoint**: `http://localhost:8000/api/analyze`
- **Method**: POST
- **Body**: `{ "input": "url-to-scan", "type": "url" }`

## Development

### Reload After Changes
1. Make your changes
2. Go to `chrome://extensions/`
3. Click the refresh icon on the Frisk extension

### Debug
- Right-click extension icon → "Inspect popup" for popup DevTools
- Go to `chrome://extensions/` → "Service worker" link for background script logs
- Right-click page → "Inspect" for content script logs

## Troubleshooting

### Extension not scanning?
1. Check if the backend is running at `http://localhost:8000`
2. Open popup and click "Re-scan"
3. Check the console for errors

### Warning overlay not showing?
1. Go to Settings → Enable "Show Warning Overlays"
2. Make sure the site's risk score is above 60%

### Badge not updating?
1. Refresh the page
2. Check if the extension has permissions for the site

## License

MIT License - Feel free to use and modify!
