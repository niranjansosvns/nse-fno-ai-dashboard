# NSE F&O AI Dashboard

Live NSE F&O trading dashboard with AI analysis powered by Groq (free).

## Start Every Day
```bash
# Tab 1 - NSE Data Server
cd ~/stock-nse-india && OPENAI_API_KEY=dummy npm start

# Tab 2 - AI Dashboard
cd ~/Desktop/nse-fno-dashboard && node dashboard.js
```
Open http://localhost:4000

## Files
- dashboard.js - Main server (use this)
- dashboard.html - Full 7-tab UI
- fix.js - Lightweight server
- ui.html - Simple UI

## Requirements
- Node.js 18+
- Groq API key free from console.groq.com
- stock-nse-india running on port 3000

## Disclaimer
Educational only. Not SEBI registered advice.
