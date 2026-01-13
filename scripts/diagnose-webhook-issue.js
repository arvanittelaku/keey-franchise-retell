/**
 * Diagnose Webhook 404 Error
 * 
 * This script checks:
 * - Is server running?
 * - Is ngrok running?
 * - Is webhook URL correct?
 * - Can webhook be reached?
 * 
 * Usage: node scripts/diagnose-webhook-issue.js
 */

import dotenv from 'dotenv';
import axios from 'axios';
import { exec } from 'child_process';
import { promisify } from 'util';

dotenv.config();

const execAsync = promisify(exec);

const WEBHOOK_BASE_URL = process.env.WEBHOOK_BASE_URL;
const PORT = process.env.PORT || 3000;

// Color codes
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m'
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

function logSection(title) {
  console.log('\n' + '='.repeat(60));
  log(title, 'cyan');
  console.log('='.repeat(60));
}

function logTest(name, passed, details = null) {
  const icon = passed ? '✅' : '❌';
  const color = passed ? 'green' : 'red';
  log(`${icon} ${name}`, color);
  if (details && !passed) {
    console.log(`   ${details}`);
  }
}

/**
 * Check if server is running on localhost
 */
async function checkServerRunning() {
  logSection('CHECK 1: Server Running');

  try {
    const response = await axios.get(`http://localhost:${PORT}/health`, {
      timeout: 2000,
      validateStatus: () => true
    });

    if (response.status === 200) {
      logTest('Server is running on localhost', true);
      log(`   Health check response: ${JSON.stringify(response.data)}`, 'green');
      return true;
    } else {
      logTest('Server is running on localhost', false, `Status: ${response.status}`);
      return false;
    }
  } catch (error) {
    if (error.code === 'ECONNREFUSED') {
      logTest('Server is running on localhost', false, 'Server is NOT running. Start it with: npm start');
    } else {
      logTest('Server is running on localhost', false, error.message);
    }
    return false;
  }
}

/**
 * Check if ngrok is running
 */
async function checkNgrokRunning() {
  logSection('CHECK 2: ngrok Running');

  try {
    // Check ngrok API (runs on localhost:4040)
    const response = await axios.get('http://localhost:4040/api/tunnels', {
      timeout: 2000,
      validateStatus: () => true
    });

    if (response.status === 200 && response.data.tunnels) {
      const tunnels = response.data.tunnels;
      if (tunnels.length > 0) {
        const httpsTunnel = tunnels.find(t => t.proto === 'https');
        if (httpsTunnel) {
          logTest('ngrok is running', true);
          log(`   Public URL: ${httpsTunnel.public_url}`, 'green');
          log(`   Local URL: ${httpsTunnel.config.addr}`, 'green');
          
          // Check if it matches WEBHOOK_BASE_URL
          if (WEBHOOK_BASE_URL) {
            const matches = WEBHOOK_BASE_URL.includes(httpsTunnel.public_url.replace('https://', '').split('/')[0]);
            if (matches) {
              logTest('ngrok URL matches WEBHOOK_BASE_URL', true);
            } else {
              logTest('ngrok URL matches WEBHOOK_BASE_URL', false, 
                `Mismatch! ngrok: ${httpsTunnel.public_url}, .env: ${WEBHOOK_BASE_URL}`);
              log(`   ⚠️  Update WEBHOOK_BASE_URL in .env to: ${httpsTunnel.public_url}`, 'yellow');
            }
          }
          
          return httpsTunnel.public_url;
        }
      }
      logTest('ngrok is running', false, 'No HTTPS tunnel found');
      return null;
    } else {
      logTest('ngrok is running', false, 'ngrok API not accessible');
      return null;
    }
  } catch (error) {
    if (error.code === 'ECONNREFUSED') {
      logTest('ngrok is running', false, 'ngrok is NOT running. Start it with: ngrok http 3000');
    } else {
      logTest('ngrok is running', false, error.message);
    }
    return null;
  }
}

/**
 * Check if webhook endpoint is accessible
 */
async function checkWebhookAccessible(ngrokUrl = null) {
  logSection('CHECK 3: Webhook Endpoint Accessible');

  const urlsToTest = [];
  
  // Always test localhost
  urlsToTest.push({
    url: `http://localhost:${PORT}/webhooks/retell`,
    name: 'localhost'
  });

  // Test ngrok URL if available
  if (ngrokUrl) {
    urlsToTest.push({
      url: `${ngrokUrl}/webhooks/retell`,
      name: 'ngrok'
    });
  }

  // Test WEBHOOK_BASE_URL if set
  if (WEBHOOK_BASE_URL && !ngrokUrl) {
    urlsToTest.push({
      url: `${WEBHOOK_BASE_URL}/webhooks/retell`,
      name: 'WEBHOOK_BASE_URL'
    });
  }

  let anyWorking = false;

  for (const { url, name } of urlsToTest) {
    try {
      log(`\nTesting ${name}: ${url}`, 'blue');
      
      const response = await axios.post(
        url,
        {
          function_name: 'check_calendar_availability',
          parameters: {
            startDate: new Date().toISOString().split('T')[0],
            endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
          }
        },
        {
          timeout: 5000,
          validateStatus: () => true,
          headers: {
            'Content-Type': 'application/json',
            'ngrok-skip-browser-warning': 'true'
          }
        }
      );

      if (response.status === 200) {
        logTest(`${name} webhook is accessible`, true);
        log(`   Response: ${JSON.stringify(response.data).substring(0, 200)}`, 'green');
        anyWorking = true;
      } else if (response.status === 404) {
        // Check if it's ngrok 404 page
        const isNgrok404 = typeof response.data === 'string' && response.data.includes('ngrok');
        if (isNgrok404) {
          logTest(`${name} webhook is accessible`, false, '404 - ngrok interstitial page or wrong URL');
        } else {
          logTest(`${name} webhook is accessible`, false, `404 - Endpoint not found`);
        }
      } else {
        logTest(`${name} webhook is accessible`, false, `Status: ${response.status}`);
      }
    } catch (error) {
      if (error.code === 'ECONNREFUSED') {
        logTest(`${name} webhook is accessible`, false, 'Connection refused - server not running');
      } else if (error.code === 'ENOTFOUND') {
        logTest(`${name} webhook is accessible`, false, 'DNS error - URL not found');
      } else {
        logTest(`${name} webhook is accessible`, false, error.message);
      }
    }
  }

  return anyWorking;
}

/**
 * Check Retell webhook configuration
 */
function checkRetellConfiguration() {
  logSection('CHECK 4: Retell Configuration');

  if (!WEBHOOK_BASE_URL) {
    logTest('WEBHOOK_BASE_URL is set', false, 'WEBHOOK_BASE_URL not found in .env');
    log('\n⚠️  Add to .env:', 'yellow');
    log('   WEBHOOK_BASE_URL=https://your-ngrok-url.ngrok-free.app', 'yellow');
    return false;
  }

  logTest('WEBHOOK_BASE_URL is set', true);
  log(`   Current: ${WEBHOOK_BASE_URL}`, 'green');

  // Check if it's localhost (shouldn't be for production)
  if (WEBHOOK_BASE_URL.includes('localhost') || WEBHOOK_BASE_URL.includes('127.0.0.1')) {
    logTest('WEBHOOK_BASE_URL is public URL', false, 'Should be ngrok URL, not localhost');
    log('   ⚠️  Retell can\'t reach localhost. Use ngrok URL.', 'yellow');
    return false;
  }

  logTest('WEBHOOK_BASE_URL is public URL', true);

  // Expected webhook URL
  const expectedWebhookUrl = `${WEBHOOK_BASE_URL}/webhooks/retell`;
  log(`\n📋 Expected Retell Webhook URL:`, 'cyan');
  log(`   ${expectedWebhookUrl}`, 'blue');
  log(`\n⚠️  Verify this matches your Retell Dashboard webhook URL!`, 'yellow');

  return true;
}

/**
 * Main diagnostic function
 */
async function main() {
  console.clear();
  log('\n🔍 WEBHOOK DIAGNOSTIC TOOL', 'cyan');
  log('='.repeat(60));
  log('\nThis tool checks why check_calendar_availability is failing with 404\n');

  const results = {
    serverRunning: false,
    ngrokRunning: false,
    webhookAccessible: false,
    configCorrect: false,
    ghlCalendarIdSet: false
  };

  // Check 1: Server
  results.serverRunning = await checkServerRunning();

  // Check 2: ngrok
  const ngrokUrl = await checkNgrokRunning();
  results.ngrokRunning = !!ngrokUrl;

  // Check 3: Webhook accessible
  results.webhookAccessible = await checkWebhookAccessible(ngrokUrl);

  // Check 4: Configuration
  results.configCorrect = checkRetellConfiguration();

  // Check 5: GHL Calendar ID
  logSection('CHECK 5: GHL Calendar ID Configuration');
  const ghlCalendarId = process.env.GHL_CALENDAR_ID;
  if (!ghlCalendarId) {
    logTest('GHL_CALENDAR_ID is set', false, 'GHL_CALENDAR_ID not found in .env file');
    log('\n⚠️  This is likely why check_calendar_availability is failing!', 'yellow');
    log('   Add to .env: GHL_CALENDAR_ID=your_calendar_id', 'yellow');
    log('   See: FIX_MISSING_GHL_CALENDAR_ID.md', 'yellow');
    results.ghlCalendarIdSet = false;
  } else {
    logTest('GHL_CALENDAR_ID is set', true);
    log(`   Calendar ID: ${ghlCalendarId}`, 'green');
    results.ghlCalendarIdSet = true;
  }

  // Test calendar availability function if GHL_CALENDAR_ID is set
  if (results.ghlCalendarIdSet && results.webhookAccessible) {
    logSection('CHECK 6: Test check_calendar_availability Function');
    try {
      const testUrl = ngrokUrl ? `${ngrokUrl}/webhooks/retell` : `http://localhost:${PORT}/webhooks/retell`;
      const response = await axios.post(
        testUrl,
        {
          function_name: 'check_calendar_availability',
          parameters: {
            startDate: new Date().toISOString().split('T')[0],
            endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
            timezone: 'Europe/London'
          }
        },
        {
          timeout: 10000,
          validateStatus: () => true,
          headers: {
            'Content-Type': 'application/json',
            'ngrok-skip-browser-warning': 'true'
          }
        }
      );

      if (response.status === 200) {
        const hasError = response.data?.error;
        const hasResult = response.data?.result;
        
        if (hasError && hasError.includes('GHL_CALENDAR_ID')) {
          logTest('check_calendar_availability function works', false, 'GHL_CALENDAR_ID not configured');
        } else if (hasError) {
          logTest('check_calendar_availability function works', false, `Error: ${hasError}`);
        } else if (hasResult) {
          logTest('check_calendar_availability function works', true);
          if (hasResult.available && hasResult.slots) {
            log(`   Found ${hasResult.slots.length} available slots`, 'green');
          }
        } else {
          logTest('check_calendar_availability function works', false, 'Unexpected response format');
        }
      } else {
        logTest('check_calendar_availability function works', false, `Status: ${response.status}`);
      }
    } catch (error) {
      logTest('check_calendar_availability function works', false, error.message);
    }
  }

  // Summary
  logSection('DIAGNOSIS SUMMARY');

  if (results.serverRunning && results.ngrokRunning && results.webhookAccessible && results.configCorrect && results.ghlCalendarIdSet) {
    log('\n✅ Everything looks good!', 'green');
    log('   check_calendar_availability should work now!', 'green');
    log('   If it still fails, check:', 'blue');
    log('   1. Retell webhook URL matches WEBHOOK_BASE_URL', 'blue');
    log('   2. Retell agent has correct function name', 'blue');
    log('   3. Server logs for errors', 'blue');
  } else {
    log('\n❌ Issues found:', 'red');
    
    if (!results.serverRunning) {
      log('   - Server is NOT running', 'red');
      log('     Fix: npm start', 'yellow');
    }
    
    if (!results.ngrokRunning) {
      log('   - ngrok is NOT running', 'red');
      log('     Fix: ngrok http 3000', 'yellow');
    }
    
    if (!results.webhookAccessible) {
      log('   - Webhook endpoint is NOT accessible', 'red');
      log('     Fix: Check server, ngrok, and webhook URL', 'yellow');
    }
    
    if (!results.configCorrect) {
      log('   - Configuration is incorrect', 'red');
      log('     Fix: Update WEBHOOK_BASE_URL in .env', 'yellow');
    }
    
    if (!results.ghlCalendarIdSet) {
      log('   - GHL_CALENDAR_ID is NOT set', 'red');
      log('     Fix: Add GHL_CALENDAR_ID=your_id to .env', 'yellow');
      log('     See: FIX_MISSING_GHL_CALENDAR_ID.md', 'yellow');
    }

    log('\n📋 Next Steps:', 'cyan');
    if (!results.serverRunning) {
      log('   1. Start server: npm start', 'blue');
    }
    if (!results.ngrokRunning) {
      log('   2. Start ngrok: ngrok http 3000', 'blue');
    }
    if (!results.configCorrect) {
      log('   3. Copy ngrok URL and update .env', 'blue');
      log('   4. Update Retell webhook URL', 'blue');
    }
    if (!results.ghlCalendarIdSet) {
      log('   5. Add GHL_CALENDAR_ID to .env (see FIX_MISSING_GHL_CALENDAR_ID.md)', 'blue');
    }
    log('   6. Restart server and test again', 'blue');
  }

  log('\n📄 Full guide: FIX_WEBHOOK_404_ERROR.md', 'blue');
}

// Run diagnostics
main().catch(console.error);

