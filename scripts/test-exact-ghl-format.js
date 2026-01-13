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

async function testWithExactFormat() {
  console.clear();
  log('\n🔍 TESTING EXACT GHL API FORMAT', 'cyan');
  log('='.repeat(60) + '\n', 'cyan');

  // First, create a contact to use
  log('Step 1: Creating test contact...', 'blue');
  let contactId;
  try {
    const contactResponse = await axios.post(
      `${BASE_URL}/contacts/`,
      {
        firstName: 'Test',
        lastName: `User ${Date.now()}`,
        email: `test${Date.now()}@example.com`,
        phone: `+44${Math.floor(1000000000 + Math.random() * 9000000000)}`,
        locationId: GHL_LOCATION_ID
      },
      {
        headers: {
          'Authorization': `Bearer ${GHL_API_KEY}`,
          'Version': '2021-07-28',
          'Content-Type': 'application/json'
        }
      }
    );
    contactId = contactResponse.data.contact?.id;
    log(`✅ Contact created: ${contactId}`, 'green');
  } catch (error) {
    log(`❌ Failed to create contact: ${error.message}`, 'red');
    return;
  }

  // Get a slot time
  const slotTime = Date.now() + (24 * 60 * 60 * 1000); // Tomorrow
  const endTime = slotTime + (20 * 60 * 1000); // 20 minutes

  // Test different API versions and formats
  const apiVersions = ['2021-07-28', '2024-01-01', '2024-10-15'];
  const formats = [
    {
      name: 'Format 1: With calendarId in body',
      endpoint: `/calendars/${GHL_CALENDAR_ID}/appointments`,
      body: {
        calendarId: GHL_CALENDAR_ID,
        contactId: contactId,
        startTime: slotTime,
        endTime: endTime,
        title: 'Test Appointment'
      }
    },
    {
      name: 'Format 2: Without calendarId in body (only in URL)',
      endpoint: `/calendars/${GHL_CALENDAR_ID}/appointments`,
      body: {
        contactId: contactId,
        startTime: slotTime,
        endTime: endTime,
        title: 'Test Appointment'
      }
    },
    {
      name: 'Format 3: With locationId in body',
      endpoint: `/calendars/${GHL_CALENDAR_ID}/appointments`,
      body: {
        calendarId: GHL_CALENDAR_ID,
        locationId: GHL_LOCATION_ID,
        contactId: contactId,
        startTime: slotTime,
        endTime: endTime,
        title: 'Test Appointment'
      }
    },
    {
      name: 'Format 4: Minimal fields',
      endpoint: `/calendars/${GHL_CALENDAR_ID}/appointments`,
      body: {
        contactId: contactId,
        startTime: slotTime,
        endTime: endTime
      }
    },
    {
      name: 'Format 5: Using /appointments endpoint with calendarId in body',
      endpoint: `/appointments?locationId=${GHL_LOCATION_ID}`,
      body: {
        calendarId: GHL_CALENDAR_ID,
        contactId: contactId,
        startTime: slotTime,
        endTime: endTime
      }
    }
  ];

  for (const version of apiVersions) {
    log(`\n📌 Testing with API Version: ${version}`, 'cyan');
    
    for (const format of formats) {
      log(`\n  Testing: ${format.name}`, 'yellow');
      log(`  Endpoint: POST ${format.endpoint}`, 'yellow');
      
      try {
        const response = await axios.post(
          `${BASE_URL}${format.endpoint}`,
          format.body,
          {
            headers: {
              'Authorization': `Bearer ${GHL_API_KEY}`,
              'Version': version,
              'Content-Type': 'application/json'
            },
            validateStatus: () => true // Accept all status codes
          }
        );

        if (response.status === 200 || response.status === 201) {
          log(`  ✅ SUCCESS! Status: ${response.status}`, 'green');
          log(`  Response: ${JSON.stringify(response.data, null, 2).substring(0, 500)}`, 'green');
          if (response.data.appointment?.id) {
            log(`\n🎉 APPOINTMENT CREATED! ID: ${response.data.appointment.id}`, 'green');
            log(`   Check your GHL calendar!`, 'cyan');
            return; // Success!
          }
        } else if (response.status === 400 || response.status === 422) {
          log(`  ⚠️  Endpoint exists! Status: ${response.status}`, 'yellow');
          log(`  Error (this means endpoint is correct, just validation failed):`, 'yellow');
          log(`  ${JSON.stringify(response.data, null, 2).substring(0, 400)}`, 'yellow');
        } else if (response.status === 404) {
          log(`  ❌ 404 - Endpoint not found`, 'red');
        } else {
          log(`  ❌ Status: ${response.status}`, 'red');
          log(`  Response: ${JSON.stringify(response.data, null, 2).substring(0, 400)}`, 'red');
        }
      } catch (error) {
        if (error.response) {
          log(`  ❌ Error: ${error.response.status}`, 'red');
          log(`  ${JSON.stringify(error.response.data, null, 2).substring(0, 400)}`, 'red');
        } else {
          log(`  ❌ Network Error: ${error.message}`, 'red');
        }
      }
    }
  }

  log('\n❌ All formats failed. Need to check GHL API documentation.', 'red');
}

testWithExactFormat();

