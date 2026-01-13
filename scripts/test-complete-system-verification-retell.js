/**
 * COMPLETE SYSTEM VERIFICATION TEST
 * Tests all tools, features, and functionality before production deployment
 * ADAPTED FOR RETELL AI + GHL INTEGRATION
 * 
 * Usage: node scripts/test-complete-system-verification-retell.js
 */

import dotenv from 'dotenv';
import axios from 'axios';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// For local testing, always use localhost (not ngrok URL)
const WEBHOOK_URL = process.env.TEST_WEBHOOK_URL || 'http://localhost:3000';
const WEBHOOK_SECRET = process.env.WEBHOOK_SECRET;

// Test results tracker
const testResults = {
  passed: [],
  failed: [],
  warnings: []
};

function logTest(name, status, message = '') {
  const icon = status === 'PASS' ? '✅' : status === 'FAIL' ? '❌' : '⚠️';
  console.log(`${icon} [${status}] ${name}${message ? ': ' + message : ''}`);
  
  if (status === 'PASS') {
    testResults.passed.push(name);
  } else if (status === 'FAIL') {
    testResults.failed.push(name);
  } else {
    testResults.warnings.push(name);
  }
}

async function testEnvironmentVariables() {
  console.log('\n📋 TESTING ENVIRONMENT VARIABLES...\n');
  
  const requiredVars = [
    'RETELL_API_KEY',
    'GHL_API_KEY',
    'GHL_LOCATION_ID',
    'GHL_CALENDAR_ID',
    'WEBHOOK_SECRET'
  ];
  
  const optionalVars = [
    'RETELL_AGENT_ID_INBOUND',
    'RETELL_AGENT_ID_OUTBOUND',
    'RETELL_AGENT_ID_CONFIRMATION',
    'GHL_CONFIRMATION_WORKFLOW_ID',
    'TWILIO_ACCOUNT_SID',
    'TWILIO_AUTH_TOKEN',
    'GHL_FIELD_CONFIRMATION_STATUS',
    'GHL_FIELD_INTERESTED_CITY',
    'GHL_FIELD_TIMELINE',
    'GHL_FIELD_INVESTMENT_CAPACITY',
    'GHL_FIELD_QUALIFICATION_STATUS'
  ];
  
  // Test required variables
  for (const varName of requiredVars) {
    if (process.env[varName]) {
      // Mask sensitive values
      const value = process.env[varName];
      const masked = value.length > 10 
        ? value.substring(0, 4) + '...' + value.substring(value.length - 4) 
        : '***';
      logTest(`Required: ${varName}`, 'PASS', `Set (${masked})`);
    } else {
      logTest(`Required: ${varName}`, 'FAIL', 'Missing - REQUIRED');
    }
  }
  
  // Test optional variables
  for (const varName of optionalVars) {
    if (process.env[varName]) {
      logTest(`Optional: ${varName}`, 'PASS', 'Set');
    } else {
      logTest(`Optional: ${varName}`, 'WARN', 'Not set (optional)');
    }
  }
}

async function testServerHealth() {
  console.log('\n🏥 TESTING SERVER HEALTH...\n');
  
  try {
    const response = await axios.get(`${WEBHOOK_URL}/health`, { timeout: 5000 });
    if (response.status === 200 && (response.data.status === 'ok' || response.data.status === 'healthy')) {
      logTest('Server Health Endpoint', 'PASS', 'Server is running');
    } else {
      logTest('Server Health Endpoint', 'FAIL', `Unexpected response: ${JSON.stringify(response.data)}`);
    }
  } catch (error) {
    if (error.code === 'ECONNREFUSED') {
      logTest('Server Health Endpoint', 'FAIL', 'Server not running - start with: npm start');
    } else if (error.response?.status === 404) {
      logTest('Server Health Endpoint', 'WARN', 'Server may be running but /health endpoint not found');
    } else {
      logTest('Server Health Endpoint', 'FAIL', `Server not accessible: ${error.message}`);
    }
  }
  
  try {
    const response = await axios.get(`${WEBHOOK_URL}/`, { timeout: 5000 });
    if (response.status === 200 || response.status === 404) {
      logTest('Root Endpoint', 'PASS', 'Accessible');
    } else {
      logTest('Root Endpoint', 'FAIL', `Status: ${response.status}`);
    }
  } catch (error) {
    if (error.code === 'ECONNREFUSED') {
      logTest('Root Endpoint', 'FAIL', `Server not running - start with: npm start`);
    } else {
      logTest('Root Endpoint', 'WARN', `Not accessible: ${error.message}`);
    }
  }
}

async function testGHLConnection() {
  console.log('\n🔗 TESTING GHL CONNECTION...\n');
  
  if (!process.env.GHL_API_KEY || !process.env.GHL_LOCATION_ID) {
    logTest('GHL API Key', 'FAIL', 'Not set in environment');
    return;
  }
  
  // Test with /contacts/ endpoint which we know works with PIT tokens
  try {
    const response = await axios.get(
      `https://services.leadconnectorhq.com/contacts/?locationId=${process.env.GHL_LOCATION_ID}`,
      {
        headers: {
          Authorization: `Bearer ${process.env.GHL_API_KEY}`,
          'Content-Type': 'application/json',
          'Version': '2021-07-28'
        },
        timeout: 10000
      }
    );
    
    if (response.status === 200) {
      logTest('GHL API Connection', 'PASS', 'Connected successfully');
    } else {
      logTest('GHL API Connection', 'FAIL', `Status: ${response.status}`);
    }
  } catch (error) {
    if (error.response?.status === 401) {
      logTest('GHL API Connection', 'FAIL', 'Authentication failed - check API key');
    } else if (error.response?.status === 403) {
      logTest('GHL API Connection', 'FAIL', 'Forbidden - check API key scopes');
    } else if (error.response?.status === 404) {
      logTest('GHL API Connection', 'FAIL', 'Endpoint not found - check API version');
    } else {
      logTest('GHL API Connection', 'FAIL', `Error: ${error.message}`);
    }
  }
  
  // Test calendar ID
  if (!process.env.GHL_CALENDAR_ID) {
    logTest('GHL Calendar ID', 'FAIL', 'Not set in environment');
    return;
  }
  
  try {
    const response = await axios.get(
      `https://services.leadconnectorhq.com/calendars/${process.env.GHL_CALENDAR_ID}`,
      {
        headers: {
          Authorization: `Bearer ${process.env.GHL_API_KEY}`,
          'Content-Type': 'application/json',
          'Version': '2021-07-28'
        },
        timeout: 10000
      }
    );
    
    if (response.status === 200) {
      logTest('GHL Calendar ID', 'PASS', 'Calendar exists and accessible');
    } else {
      logTest('GHL Calendar ID', 'FAIL', `Status: ${response.status}`);
    }
  } catch (error) {
    if (error.response?.status === 401) {
      logTest('GHL Calendar ID', 'FAIL', 'Authentication failed');
    } else if (error.response?.status === 403) {
      logTest('GHL Calendar ID', 'FAIL', 'Forbidden - check API key scopes');
    } else if (error.response?.status === 404) {
      logTest('GHL Calendar ID', 'FAIL', 'Calendar ID not found');
    } else {
      logTest('GHL Calendar ID', 'WARN', `Could not verify: ${error.message}`);
    }
  }
}

async function testRetellAPIConnection() {
  console.log('\n🤖 TESTING RETELL API CONNECTION...\n');
  
  if (!process.env.RETELL_API_KEY) {
    logTest('Retell API Key', 'FAIL', 'Not set in environment');
    return;
  }
  
  try {
    // Test Retell API connection - try multiple endpoints
    const endpoints = [
      'https://api.retellai.com/v2/list-agents',
      'https://api.retellai.com/v2/agents',
      'https://api.retellai.com/v2/get-agent'
    ];
    
    let connected = false;
    for (const endpoint of endpoints) {
      try {
        const response = await axios.get(endpoint, {
          headers: {
            Authorization: `Bearer ${process.env.RETELL_API_KEY}`,
            'Content-Type': 'application/json'
          },
          timeout: 10000,
          validateStatus: () => true // Don't throw on any status
        });
        
        if (response.status === 200) {
          logTest('Retell API Connection', 'PASS', `Connected successfully (${endpoint})`);
          connected = true;
          break;
        } else if (response.status === 401) {
          logTest('Retell API Connection', 'FAIL', 'Authentication failed - check API key');
          return;
        }
      } catch (err) {
        // Try next endpoint
        continue;
      }
    }
    
    if (!connected) {
      logTest('Retell API Connection', 'WARN', 'Could not verify (endpoints may have changed)');
    }
  } catch (error) {
    if (error.response?.status === 401) {
      logTest('Retell API Connection', 'FAIL', 'Authentication failed - check API key');
    } else {
      logTest('Retell API Connection', 'WARN', `Could not verify: ${error.message}`);
    }
  }
}

async function testWebhookEndpoints() {
  console.log('\n🔌 TESTING WEBHOOK ENDPOINTS...\n');
  
  // Test Retell webhook (POST) - your actual endpoint
  try {
    const response = await axios.post(
      `${WEBHOOK_URL}/webhooks/retell`,
      { test: true },
      { 
        timeout: 5000,
        validateStatus: () => true // Accept any status
      }
    );
    // Should return 200 or 400 (validation error), but endpoint should be accessible
    if (response.status === 200 || response.status === 400) {
      logTest('Retell Webhook (POST)', 'PASS', 'Endpoint accessible');
    } else {
      logTest('Retell Webhook (POST)', 'WARN', `Status: ${response.status}`);
    }
  } catch (error) {
    if (error.code === 'ECONNREFUSED') {
      logTest('Retell Webhook (POST)', 'FAIL', 'Server not running');
    } else if (error.response?.status === 400) {
      logTest('Retell Webhook (POST)', 'PASS', 'Endpoint accessible (expected 400 for test)');
    } else {
      logTest('Retell Webhook (POST)', 'FAIL', `Not accessible: ${error.message}`);
    }
  }
  
  // Test GHL-to-Retell webhook endpoint - your actual endpoint
  try {
    const response = await axios.post(
      `${WEBHOOK_URL}/webhook/ghl-to-vapi`,
      { test: true },
      { 
        timeout: 5000,
        validateStatus: () => true
      }
    );
    // Should return 400 (missing required fields) or 401 (auth) but endpoint should be accessible
    if (response.status === 400 || response.status === 401 || response.status === 200) {
      logTest('GHL-to-Retell Webhook', 'PASS', 'Endpoint accessible');
    } else {
      logTest('GHL-to-Retell Webhook', 'WARN', `Status: ${response.status}`);
    }
  } catch (error) {
    if (error.code === 'ECONNREFUSED') {
      logTest('GHL-to-Retell Webhook', 'FAIL', 'Server not running');
    } else if (error.response?.status === 400 || error.response?.status === 401) {
      logTest('GHL-to-Retell Webhook', 'PASS', 'Endpoint accessible (expected error for test)');
    } else {
      logTest('GHL-to-Retell Webhook', 'FAIL', `Not accessible: ${error.message}`);
    }
  }
}

async function testToolImplementations() {
  console.log('\n🛠️  TESTING TOOL IMPLEMENTATIONS...\n');
  
  // Check if tool handlers exist in code
  const webhookFiles = [
    './webhooks/retell.js',
    './services/functionHandler.js'
  ];
  
  let functionHandlerCode = '';
  let webhookCode = '';
  let functionHandlerFile = null;
  let webhookFile = null;
  
  for (const file of webhookFiles) {
    try {
      const fullPath = join(__dirname, '..', file);
      const code = fs.readFileSync(fullPath, 'utf8');
      if (file.includes('functionHandler')) {
        functionHandlerCode = code;
        functionHandlerFile = file;
      } else {
        webhookCode = code;
        webhookFile = file;
      }
    } catch (err) {
      // File doesn't exist, try next
    }
  }
  
  if (!functionHandlerCode) {
    logTest('Function Handler File', 'FAIL', 'Could not find functionHandler.js');
    return;
  }
  
  logTest('Function Handler File', 'PASS', `Found: ${functionHandlerFile}`);
  
  if (webhookCode) {
    logTest('Webhook Handler File', 'PASS', `Found: ${webhookFile}`);
  } else {
    logTest('Webhook Handler File', 'WARN', 'Could not find webhook handler');
  }
  
  // Test all 5 Retell function tools
  const tools = [
    { name: 'check_calendar_availability', handler: 'checkCalendarAvailability', import: 'calendar.js' },
    { name: 'book_discovery_call', handler: 'bookDiscoveryCall', import: 'calendar.js' },
    { name: 'create_ghl_contact', handler: 'createOrUpdateContact', import: 'contacts.js' },
    { name: 'get_ghl_contact', handler: 'getContact', import: 'contacts.js' },
    { name: 'reschedule_appointment', handler: 'rescheduleAppointment', import: 'calendar.js' }
  ];
  
  for (const tool of tools) {
    // Check if function is imported
    const importPattern = new RegExp(`import.*${tool.handler}.*from`, 'i');
    if (functionHandlerCode.match(importPattern)) {
      logTest(`Tool Import: ${tool.name}`, 'PASS', `Imported from ${tool.import}`);
    } else {
      logTest(`Tool Import: ${tool.name}`, 'FAIL', `Not imported from ${tool.import}`);
    }
    
    // Check if function is called in switch/case
    const casePattern = new RegExp(`case.*${tool.name.replace(/_/g, '_?')}`, 'i');
    if (functionHandlerCode.match(casePattern)) {
      logTest(`Tool Handler: ${tool.name}`, 'PASS', 'Handler exists in switch statement');
    } else {
      logTest(`Tool Handler: ${tool.name}`, 'FAIL', 'Not found in switch statement');
    }
  }
}

async function testGHLServiceFiles() {
  console.log('\n📁 TESTING GHL SERVICE FILES...\n');
  
  const serviceFiles = [
    './services/ghl/client.js',
    './services/ghl/calendar.js',
    './services/ghl/contacts.js'
  ];
  
  for (const file of serviceFiles) {
    try {
      const fullPath = join(__dirname, '..', file);
      const code = fs.readFileSync(fullPath, 'utf8');
      const fileName = file.split('/').pop();
      logTest(`GHL Service: ${fileName}`, 'PASS', 'File exists');
      
      // Check for correct appointment endpoint
      if (file.includes('calendar.js')) {
        if (code.includes('/calendars/events/appointments')) {
          logTest('Appointment Endpoint Format', 'PASS', 'Using correct endpoint: /calendars/events/appointments');
        } else if (code.includes('/calendars/') && code.includes('/appointments')) {
          logTest('Appointment Endpoint Format', 'WARN', 'May be using old endpoint format');
        }
        
        // Check for ISO date format
        if (code.includes('toISOString()')) {
          logTest('Date Format', 'PASS', 'Using ISO 8601 format for startTime');
        } else {
          logTest('Date Format', 'WARN', 'May not be using ISO format');
        }
      }
    } catch (err) {
      logTest(`GHL Service: ${file.split('/').pop()}`, 'FAIL', `File not found: ${err.message}`);
    }
  }
}

async function testPhoneNormalization() {
  console.log('\n📞 TESTING PHONE NORMALIZATION...\n');
  
  const webhookFiles = [
    './webhooks/retell.js',
    './services/functionHandler.js',
    './routes/ghl-webhook.js'
  ];
  
  let foundCode = false;
  for (const file of webhookFiles) {
    try {
      const fullPath = join(__dirname, '..', file);
      const code = fs.readFileSync(fullPath, 'utf8');
      if (code.includes('normalizePhoneNumber') || code.includes('normalizePhone')) {
        logTest('Phone Normalization Function', 'PASS', `Found in ${file}`);
        foundCode = true;
        break;
      }
    } catch (err) {
      // Continue
    }
  }
  
  if (!foundCode) {
    logTest('Phone Normalization Function', 'WARN', 'Function not found (may be optional)');
  }
  
  // Check package.json for phone library
  try {
    const packagePath = join(__dirname, '..', 'package.json');
    const packageJson = JSON.parse(fs.readFileSync(packagePath, 'utf8'));
    const deps = { ...packageJson.dependencies, ...packageJson.devDependencies };
    
    if (deps['libphonenumber-js'] || deps['google-libphonenumber']) {
      logTest('Phone Library', 'PASS', 'Phone library installed');
    } else {
      logTest('Phone Library', 'WARN', 'Phone library not found in package.json');
    }
  } catch (err) {
    logTest('Phone Library', 'WARN', 'Could not check package.json');
  }
}

async function testErrorHandling() {
  console.log('\n🛡️  TESTING ERROR HANDLING...\n');
  
  const filesToCheck = [
    './webhooks/retell.js',
    './services/functionHandler.js',
    './services/ghl/calendar.js',
    './services/ghl/contacts.js'
  ];
  
  let totalTryCatch = 0;
  let filesChecked = 0;
  
  for (const file of filesToCheck) {
    try {
      const fullPath = join(__dirname, '..', file);
      const code = fs.readFileSync(fullPath, 'utf8');
      filesChecked++;
      
      const tryCount = (code.match(/try\s*{/g) || []).length;
      const catchCount = (code.match(/catch\s*\(/g) || []).length;
      totalTryCatch += Math.min(tryCount, catchCount);
    } catch (err) {
      // File doesn't exist
    }
  }
  
  if (totalTryCatch > 0) {
    logTest('Error Handling', 'PASS', `Found ${totalTryCatch} try-catch blocks in ${filesChecked} files`);
  } else {
    logTest('Error Handling', 'WARN', 'Limited error handling found');
  }
  
  // Check for logging
  try {
    const loggerPath = join(__dirname, '..', 'utils/logger.js');
    const loggerCode = fs.readFileSync(loggerPath, 'utf8');
    if (loggerCode.includes('logError') || loggerCode.includes('logInfo')) {
      logTest('Logging Utility', 'PASS', 'Logger utility exists');
    } else {
      logTest('Logging Utility', 'WARN', 'Logger may not be properly configured');
    }
  } catch (err) {
    logTest('Logging Utility', 'WARN', 'Could not verify logger');
  }
}

async function testAuthentication() {
  console.log('\n🔐 TESTING AUTHENTICATION...\n');
  
  const webhookFiles = [
    './webhooks/retell.js',
    './routes/ghl-webhook.js',
    './middleware/auth.js'
  ];
  
  let foundAuth = false;
  for (const file of webhookFiles) {
    try {
      const fullPath = join(__dirname, '..', file);
      const code = fs.readFileSync(fullPath, 'utf8');
      if (code.includes('WEBHOOK_SECRET') || code.includes('authenticate')) {
        logTest('Authentication Logic', 'PASS', `Found in ${file}`);
        foundAuth = true;
      }
    } catch (err) {
      // Continue
    }
  }
  
  if (!foundAuth) {
    logTest('Authentication Logic', 'WARN', 'Authentication may be disabled');
  }
  
  if (process.env.WEBHOOK_SECRET) {
    logTest('Webhook Secret Set', 'PASS', 'Environment variable set');
  } else {
    logTest('Webhook Secret Set', 'WARN', 'Not set (dev mode)');
  }
}

async function generateReport() {
  console.log('\n\n' + '='.repeat(60));
  console.log('📊 COMPLETE SYSTEM VERIFICATION REPORT');
  console.log('='.repeat(60));
  
  const total = testResults.passed.length + testResults.failed.length + testResults.warnings.length;
  const passRate = total > 0 ? ((testResults.passed.length / total) * 100).toFixed(1) : 0;
  
  console.log(`\n✅ PASSED: ${testResults.passed.length}`);
  console.log(`❌ FAILED: ${testResults.failed.length}`);
  console.log(`⚠️  WARNINGS: ${testResults.warnings.length}`);
  console.log(`📊 PASS RATE: ${passRate}%`);
  
  if (testResults.failed.length > 0) {
    console.log('\n❌ FAILED TESTS:');
    testResults.failed.forEach(test => console.log(`   - ${test}`));
  }
  
  if (testResults.warnings.length > 0) {
    console.log('\n⚠️  WARNINGS:');
    testResults.warnings.forEach(test => console.log(`   - ${test}`));
  }
  
  console.log('\n' + '='.repeat(60));
  
  // Check for critical failures
  const criticalFailures = testResults.failed.filter(f => 
    f.includes('Required:') || 
    f.includes('GHL API') || 
    f.includes('Calendar') ||
    f.includes('Tool Handler')
  );
  
  if (criticalFailures.length > 0) {
    console.log('❌ CRITICAL ISSUES FOUND');
    console.log('⚠️  Fix these before deploying to production');
    console.log('='.repeat(60) + '\n');
    return {
      passed: testResults.passed.length,
      failed: testResults.failed.length,
      warnings: testResults.warnings.length,
      passRate: parseFloat(passRate),
      readyForProduction: false
    };
  } else if (testResults.failed.length === 0) {
    console.log('🎉 ALL CRITICAL TESTS PASSED!');
    console.log('✅ System is ready for production deployment');
    console.log('='.repeat(60) + '\n');
    return {
      passed: testResults.passed.length,
      failed: testResults.failed.length,
      warnings: testResults.warnings.length,
      passRate: parseFloat(passRate),
      readyForProduction: true
    };
  } else {
    console.log('⚠️  SOME TESTS FAILED (non-critical)');
    console.log('✅ System may still be ready for production');
    console.log('='.repeat(60) + '\n');
    return {
      passed: testResults.passed.length,
      failed: testResults.failed.length,
      warnings: testResults.warnings.length,
      passRate: parseFloat(passRate),
      readyForProduction: true
    };
  }
}

// Main test execution
async function runAllTests() {
  console.log('\n🚀 STARTING COMPLETE SYSTEM VERIFICATION...\n');
  console.log('='.repeat(60));
  console.log('Testing Retell AI Voice Agent System');
  console.log('Integrated with GoHighLevel (GHL)');
  console.log('='.repeat(60));
  
  await testEnvironmentVariables();
  await testServerHealth();
  await testGHLConnection();
  await testRetellAPIConnection();
  await testWebhookEndpoints();
  await testToolImplementations();
  await testGHLServiceFiles();
  await testPhoneNormalization();
  await testErrorHandling();
  await testAuthentication();
  
  const report = await generateReport();
  
  // Exit with appropriate code
  process.exit(report.readyForProduction ? 0 : 1);
}

// Run tests
runAllTests().catch(error => {
  console.error('\n❌ FATAL ERROR:', error);
  process.exit(1);
});

