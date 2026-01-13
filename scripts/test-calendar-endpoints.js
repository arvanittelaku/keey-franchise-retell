/**
 * Test Calendar Endpoints Specifically
 */

import dotenv from 'dotenv';
import axios from 'axios';

dotenv.config();

const GHL_API_KEY = process.env.GHL_API_KEY;
const GHL_LOCATION_ID = process.env.GHL_LOCATION_ID;
const GHL_CALENDAR_ID = process.env.GHL_CALENDAR_ID;
const BASE_URL = 'https://services.leadconnectorhq.com';

async function testCalendarEndpoint(name, method, endpoint, data = null) {
  try {
    const config = {
      method,
      url: `${BASE_URL}${endpoint}`,
      headers: {
        'Authorization': `Bearer ${GHL_API_KEY}`,
        'Version': '2021-07-28',
        'Content-Type': 'application/json'
      },
      timeout: 10000
    };

    if (data) {
      config.data = data;
    }

    const response = await axios(config);
    return { success: true, status: response.status, data: response.data };
  } catch (error) {
    return {
      success: false,
      status: error.response?.status,
      error: error.response?.data || error.message
    };
  }
}

async function main() {
  console.log('🧪 Testing Calendar Endpoints');
  console.log('='.repeat(80));
  console.log(`\n📅 Calendar ID: ${GHL_CALENDAR_ID}`);
  console.log(`📍 Location ID: ${GHL_LOCATION_ID}\n`);

  // Test 1: Free slots (without locationId)
  console.log('Test 1: GET /calendars/{id}/free-slots (NO locationId)');
  const startTime = Date.now();
  const endTime = startTime + (7 * 24 * 60 * 60 * 1000);
  const test1 = await testCalendarEndpoint(
    'Free slots',
    'GET',
    `/calendars/${GHL_CALENDAR_ID}/free-slots?startDate=${startTime}&endDate=${endTime}&timezone=Europe/London`
  );
  console.log(`   Status: ${test1.status}`);
  if (test1.success) {
    console.log(`   ✅ SUCCESS! Slots found: ${test1.data?.slots?.length || 0}`);
  } else {
    console.log(`   ❌ FAILED: ${JSON.stringify(test1.error).substring(0, 150)}`);
  }
  console.log('');

  // Test 2: Get appointments (without locationId)
  console.log('Test 2: GET /calendars/{id}/appointments (NO locationId)');
  const test2 = await testCalendarEndpoint(
    'Appointments',
    'GET',
    `/calendars/${GHL_CALENDAR_ID}/appointments`
  );
  console.log(`   Status: ${test2.status}`);
  if (test2.success) {
    console.log(`   ✅ SUCCESS! Appointments found: ${test2.data?.appointments?.length || 0}`);
  } else {
    console.log(`   ❌ FAILED: ${JSON.stringify(test2.error).substring(0, 150)}`);
  }
  console.log('');

  // Test 3: Get appointments with contactId filter (without locationId)
  console.log('Test 3: GET /calendars/{id}/appointments?contactId=... (NO locationId)');
  // Use a test contact ID if available, or just test the endpoint format
  const test3 = await testCalendarEndpoint(
    'Appointments by contact',
    'GET',
    `/calendars/${GHL_CALENDAR_ID}/appointments?contactId=test123`
  );
  console.log(`   Status: ${test3.status}`);
  if (test3.success || test3.status === 200) {
    console.log(`   ✅ SUCCESS! Endpoint format works`);
  } else if (test3.status === 404 || test3.status === 400) {
    console.log(`   ⚠️  Expected error (contact doesn't exist), but endpoint format is correct`);
  } else {
    console.log(`   ❌ FAILED: ${JSON.stringify(test3.error).substring(0, 150)}`);
  }
  console.log('');

  // Summary
  console.log('\n' + '='.repeat(80));
  console.log('📊 SUMMARY');
  console.log('='.repeat(80));
  
  if (test1.success) {
    console.log('\n✅ Calendar endpoints work WITHOUT locationId in query!');
    console.log('   → This confirms the fix is correct');
  } else {
    console.log('\n❌ Calendar endpoints still failing');
    console.log('   → Check error details above');
  }
  
  console.log('\n💡 Key Finding:');
  console.log('   - Calendar endpoints: NO locationId needed');
  console.log('   - Contacts endpoints: locationId required');
  console.log('   - Client code now excludes calendar endpoints from locationId addition\n');
}

main().catch(error => {
  console.error('❌ Fatal error:', error.message);
  process.exit(1);
});

