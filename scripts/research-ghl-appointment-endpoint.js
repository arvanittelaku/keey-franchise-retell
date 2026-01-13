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
      validateStatus: () => true // Accept all status codes
    };

    if (data) {
      config.data = data;
    }

    const response = await axios(config);
    return {
      status: response.status,
      data: response.data,
      success: response.status >= 200 && response.status < 300
    };
  } catch (error) {
    return {
      status: error.response?.status || 0,
      data: error.response?.data || { message: error.message },
      success: false,
      error: error.message
    };
  }
}

async function researchEndpoints() {
  console.clear();
  log('\n🔍 RESEARCHING GHL APPOINTMENT ENDPOINTS', 'cyan');
  log('='.repeat(60) + '\n', 'cyan');

  // Test various endpoint formats
  const endpointsToTest = [
    // Format 1: Current (failing)
    {
      name: 'POST /calendars/{calendarId}/appointments',
      method: 'POST',
      endpoint: `/calendars/${GHL_CALENDAR_ID}/appointments`,
      data: {
        contactId: 'test',
        startTime: Date.now(),
        endTime: Date.now() + 3600000
      }
    },
    // Format 2: With locationId in path
    {
      name: 'POST /locations/{locationId}/calendars/{calendarId}/appointments',
      method: 'POST',
      endpoint: `/locations/${GHL_LOCATION_ID}/calendars/${GHL_CALENDAR_ID}/appointments`,
      data: {
        contactId: 'test',
        startTime: Date.now(),
        endTime: Date.now() + 3600000
      }
    },
    // Format 3: Just appointments
    {
      name: 'POST /appointments',
      method: 'POST',
      endpoint: `/appointments?locationId=${GHL_LOCATION_ID}`,
      data: {
        calendarId: GHL_CALENDAR_ID,
        contactId: 'test',
        startTime: Date.now(),
        endTime: Date.now() + 3600000
      }
    },
    // Format 4: Appointments under location
    {
      name: 'POST /locations/{locationId}/appointments',
      method: 'POST',
      endpoint: `/locations/${GHL_LOCATION_ID}/appointments`,
      data: {
        calendarId: GHL_CALENDAR_ID,
        contactId: 'test',
        startTime: Date.now(),
        endTime: Date.now() + 3600000
      }
    },
    // Format 5: Check what GET endpoints work first
    {
      name: 'GET /calendars/{calendarId}/appointments (to see format)',
      method: 'GET',
      endpoint: `/calendars/${GHL_CALENDAR_ID}/appointments`,
      data: null
    },
    {
      name: 'GET /appointments (to see format)',
      method: 'GET',
      endpoint: `/appointments?locationId=${GHL_LOCATION_ID}`,
      data: null
    }
  ];

  for (const test of endpointsToTest) {
    log(`\nTesting: ${test.name}`, 'blue');
    log(`  Endpoint: ${test.method} ${test.endpoint}`, 'yellow');
    
    const result = await testEndpoint(test.method, test.endpoint, test.data);
    
    if (result.success) {
      log(`  ✅ Status: ${result.status}`, 'green');
      log(`  Response: ${JSON.stringify(result.data, null, 2).substring(0, 300)}`, 'green');
    } else {
      log(`  ❌ Status: ${result.status}`, 'red');
      if (result.status === 404) {
        log(`  ❌ Endpoint not found - wrong format`, 'red');
      } else if (result.status === 400 || result.status === 422) {
        log(`  ⚠️  Endpoint exists but validation failed (this is good!)`, 'yellow');
        log(`  Error: ${JSON.stringify(result.data, null, 2).substring(0, 400)}`, 'yellow');
      } else {
        log(`  Error: ${JSON.stringify(result.data, null, 2).substring(0, 400)}`, 'red');
      }
    }
  }

  log('\n📚 Next Steps:', 'cyan');
  log('1. Check which endpoint format returns 400/422 (means endpoint exists)', 'cyan');
  log('2. Review GHL API docs for correct appointment creation format', 'cyan');
  log('3. May need to use different API version or endpoint structure', 'cyan');
}

researchEndpoints();

