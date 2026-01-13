import dotenv from 'dotenv';
import axios from 'axios';

dotenv.config();

const GHL_API_KEY = process.env.GHL_API_KEY;
const GHL_LOCATION_ID = process.env.GHL_LOCATION_ID;
const GHL_CALENDAR_ID = process.env.GHL_CALENDAR_ID;
const BASE_URL = 'https://services.leadconnectorhq.com';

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

async function testEndpoint(method, endpoint, data = null) {
  try {
    const config = {
      method,
      url: `${BASE_URL}${endpoint}`,
      headers: {
        'Authorization': `Bearer ${GHL_API_KEY}`,
        'Version': '2021-07-28',
        'Content-Type': 'application/json'
      },
      timeout: 10000,
      validateStatus: () => true
    };

    if (data) {
      config.data = data;
    }

    const response = await axios(config);
    return {
      status: response.status,
      data: response.data,
      success: response.status >= 200 && response.status < 300,
      exists: response.status !== 404 // 404 means endpoint doesn't exist
    };
  } catch (error) {
    return {
      status: error.response?.status || 0,
      data: error.response?.data || { message: error.message },
      success: false,
      exists: error.response?.status !== 404
    };
  }
}

async function discoverEndpoints() {
  console.clear();
  log('\n🔍 DISCOVERING GHL APPOINTMENT ENDPOINTS', 'cyan');
  log('='.repeat(60) + '\n', 'cyan');

  // Test various endpoint patterns
  const endpointsToTest = [
    // Calendar-based endpoints
    { method: 'GET', endpoint: `/calendars/${GHL_CALENDAR_ID}`, data: null, name: 'Get calendar info' },
    { method: 'GET', endpoint: `/calendars/${GHL_CALENDAR_ID}/appointments`, data: null, name: 'GET appointments from calendar' },
    { method: 'POST', endpoint: `/calendars/${GHL_CALENDAR_ID}/appointments`, data: { contactId: 'test', startTime: Date.now(), endTime: Date.now() + 3600000 }, name: 'POST appointment to calendar' },
    
    // Location-based endpoints
    { method: 'GET', endpoint: `/locations/${GHL_LOCATION_ID}/appointments`, data: null, name: 'GET appointments from location' },
    { method: 'POST', endpoint: `/locations/${GHL_LOCATION_ID}/appointments`, data: { calendarId: GHL_CALENDAR_ID, contactId: 'test', startTime: Date.now(), endTime: Date.now() + 3600000 }, name: 'POST appointment to location' },
    
    // Direct appointments
    { method: 'GET', endpoint: `/appointments?locationId=${GHL_LOCATION_ID}`, data: null, name: 'GET appointments with locationId' },
    { method: 'POST', endpoint: `/appointments`, data: { locationId: GHL_LOCATION_ID, calendarId: GHL_CALENDAR_ID, contactId: 'test', startTime: Date.now(), endTime: Date.now() + 3600000 }, name: 'POST appointment directly' },
    
    // Alternative patterns
    { method: 'GET', endpoint: `/calendars/${GHL_CALENDAR_ID}/events`, data: null, name: 'GET calendar events' },
    { method: 'POST', endpoint: `/calendars/${GHL_CALENDAR_ID}/events`, data: { contactId: 'test', startTime: Date.now(), endTime: Date.now() + 3600000 }, name: 'POST calendar event' },
    
    // Check if there's a different API path
    { method: 'GET', endpoint: `/v2/calendars/${GHL_CALENDAR_ID}/appointments`, data: null, name: 'GET v2 appointments' },
    { method: 'POST', endpoint: `/v2/calendars/${GHL_CALENDAR_ID}/appointments`, data: { contactId: 'test', startTime: Date.now(), endTime: Date.now() + 3600000 }, name: 'POST v2 appointment' },
    
    // Check API root
    { method: 'GET', endpoint: `/`, data: null, name: 'API root' },
  ];

  log('Testing endpoints to find which ones exist...\n', 'blue');

  const existingEndpoints = [];
  const workingEndpoints = [];

  for (const test of endpointsToTest) {
    log(`Testing: ${test.name}`, 'yellow');
    log(`  ${test.method} ${test.endpoint}`, 'yellow');
    
    const result = await testEndpoint(test.method, test.endpoint, test.data);
    
    if (result.status === 404) {
      log(`  ❌ 404 - Does not exist`, 'red');
    } else if (result.exists) {
      log(`  ✅ Endpoint EXISTS! Status: ${result.status}`, 'green');
      existingEndpoints.push({ ...test, result });
      
      if (result.success) {
        log(`  ✅ SUCCESS!`, 'green');
        workingEndpoints.push({ ...test, result });
        log(`  Response: ${JSON.stringify(result.data, null, 2).substring(0, 300)}`, 'green');
      } else if (result.status === 400 || result.status === 422) {
        log(`  ⚠️  Endpoint exists but validation failed (good sign!)`, 'yellow');
        log(`  Error: ${JSON.stringify(result.data, null, 2).substring(0, 300)}`, 'yellow');
      } else {
        log(`  Status: ${result.status}`, 'yellow');
        log(`  Response: ${JSON.stringify(result.data, null, 2).substring(0, 300)}`, 'yellow');
      }
    }
    
    // Small delay to avoid rate limiting
    await new Promise(resolve => setTimeout(resolve, 200));
  }

  log('\n' + '='.repeat(60), 'cyan');
  log('SUMMARY', 'cyan');
  log('='.repeat(60) + '\n', 'cyan');

  if (existingEndpoints.length > 0) {
    log(`✅ Found ${existingEndpoints.length} existing endpoint(s):`, 'green');
    existingEndpoints.forEach(ep => {
      log(`  - ${ep.method} ${ep.endpoint} (Status: ${ep.result.status})`, 'green');
    });
  } else {
    log('❌ No existing appointment endpoints found', 'red');
  }

  if (workingEndpoints.length > 0) {
    log(`\n🎉 Found ${workingEndpoints.length} working endpoint(s):`, 'green');
    workingEndpoints.forEach(ep => {
      log(`  - ${ep.method} ${ep.endpoint}`, 'green');
    });
  }
}

discoverEndpoints();

