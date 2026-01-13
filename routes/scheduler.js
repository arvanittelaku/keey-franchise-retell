import express from 'express';
import { checkAndTriggerRetries } from '../services/retryScheduler.js';

const router = express.Router();

/**
 * Endpoint to trigger retry check
 * Call this via cron job every 5 minutes
 */
router.post('/check-retries', async (req, res) => {
  try {
    const result = await checkAndTriggerRetries();
    res.json({
      success: true,
      ...result,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('❌ Scheduler error:', error);
    res.status(500).json({
      success: false,
      error: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

/**
 * Health check for scheduler
 */
router.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'retry-scheduler',
    timestamp: new Date().toISOString()
  });
});

export default router;

