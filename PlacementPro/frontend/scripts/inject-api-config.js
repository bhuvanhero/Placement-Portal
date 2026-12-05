const fs = require('fs');
const path = require('path');

const apiUrl = process.env.API_URL || process.env.VITE_API_URL || 'http://localhost:5000';
const base = apiUrl.replace(/\/$/, '') + '/api';
const outPath = path.join(__dirname, '..', 'assets', 'js', 'api-config.js');
const content = `// API base URL — set at build time from API_URL env\nwindow.__API_BASE__ = '${base}';\n`;

fs.writeFileSync(outPath, content, 'utf8');
console.log('Wrote api-config.js with API_BASE:', base);
