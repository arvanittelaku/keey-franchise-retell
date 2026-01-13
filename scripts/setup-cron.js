/**
 * Instructions for setting up cron job to check retries
 * 
 * This script should run every 5 minutes to check for scheduled retries
 * and trigger them when the time arrives.
 */

console.log(`
╔══════════════════════════════════════════════════════════════╗
║         Retry Scheduler - Cron Job Setup Guide              ║
╚══════════════════════════════════════════════════════════════╝

Since GHL workflows don't support waiting until a custom field timestamp,
we use a server-side cron job instead.

📋 SETUP OPTIONS:

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

OPTION 1: Using node-cron (Recommended for local/server)

1. Install node-cron:
   npm install node-cron

2. Add to server.js:
   import cron from 'node-cron';
   import { checkAndTriggerRetries } from './services/retryScheduler.js';
   
   // Run every 5 minutes
   cron.schedule('*/5 * * * *', async () => {
     console.log('🕐 Running retry check...');
     await checkAndTriggerRetries();
   });

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

OPTION 2: Using external cron service (Recommended for production)

Use a service like:
- cron-job.org (free)
- EasyCron (free tier)
- GitHub Actions (free)
- Vercel Cron (if using Vercel)

Configure to call:
POST https://YOUR_SERVER_URL/scheduler/check-retries
Every 5 minutes: */5 * * * *

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

OPTION 3: Using GHL Workflow with Time Delay

Since GHL can't wait until custom field, use a simpler approach:

1. Create workflow with trigger: call_status = "retry_scheduled"
2. Add Wait action: Wait 5 minutes (fixed delay)
3. Add Condition: Check if current time >= next_call_scheduled
4. If true: Trigger webhook
5. If false: Wait another 5 minutes (loop)

This is less efficient but works if you can't use cron.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

📝 RECOMMENDED: Use node-cron for simplicity

Add this to your server.js:

import cron from 'node-cron';
import { checkAndTriggerRetries } from './services/retryScheduler.js';

// Run every 5 minutes
cron.schedule('*/5 * * * *', async () => {
  console.log('🕐 [Cron] Checking for scheduled retries...');
  try {
    await checkAndTriggerRetries();
  } catch (error) {
    console.error('❌ [Cron] Error:', error);
  }
});

console.log('✅ Cron job scheduled: Check retries every 5 minutes');

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

`);

