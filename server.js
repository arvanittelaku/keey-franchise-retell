import express from 'express';
import dotenv from 'dotenv';
import { handleRetellWebhook } from './webhooks/retell.js';
import { handleHealthCheck } from './routes/health.js';
import { handleGHLWebhook } from './routes/ghl-webhook.js';

// Load environment variables from .env file
dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Middleware to bypass ngrok browser warning for API requests
// This ensures Retell and GHL webhooks work even with free ngrok tier
app.use((req, res, next) => {
  // If request has ngrok-skip-browser-warning header, or is an API request (not browser)
  // Set header in response to bypass ngrok warning
  if (req.headers['ngrok-skip-browser-warning'] || 
      req.headers['user-agent']?.includes('axios') ||
      req.headers['user-agent']?.includes('node') ||
      req.path.startsWith('/webhooks/')) {
    res.setHeader('ngrok-skip-browser-warning', 'true');
  }
  next();
});

// Health check endpoint
app.get('/health', handleHealthCheck);

// Retell webhook endpoint (for function calls from agents)
app.post('/webhooks/retell', handleRetellWebhook);

// GHL webhook endpoint (for workflow-triggered calls)
app.post('/webhooks/ghl', handleGHLWebhook);

// Root endpoint
app.get('/', (req, res) => {
  res.json({ 
    status: 'ok', 
    message: 'KEEY Franchise Voice Agent Server',
    timestamp: new Date().toISOString()
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`📡 Health check: http://localhost:${PORT}/health`);
  console.log(`📥 Retell webhook: http://localhost:${PORT}/webhooks/retell`);
  console.log(`\n⚠️  Note: Server is for webhooks/functions only.`);
  console.log(`   Audio flows directly Twilio ↔ Retell (server not involved).`);
});

