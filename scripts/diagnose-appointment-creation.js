import dotenv from 'dotenv';
import { ghlApiRequest } from '../services/ghl/client.js';
import { createOrUpdateContact } from '../services/ghl/contacts.js';

dotenv.config();

const CALENDAR_ID = process.env.GHL_CALENDAR_ID;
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

async function diagnoseAppointmentCreation() {
  console.clear();
  log('\n🔍 DIAGNOSING APPOINTMENT CREATION ISSUE', 'cyan');
  log('='.repeat(60) + '\n', 'cyan');

  try {
    // Step 1: Create a test contact
    log('Step 1: Creating test contact...', 'blue');
    const timestamp = Date.now();
    const testPhone = `+44${Math.floor(1000000000 + Math.random() * 9000000000)}`;
    const testEmail = `diagnostic-${timestamp}@test.com`;

    let contact;
    try {
      contact = await createOrUpdateContact({
        name: `Diagnostic Test ${timestamp}`,
        email: testEmail,
        phone: testPhone,
        callSource: 'Diagnostic Test'
      });
      log(`✅ Contact created: ${contact.id}`, 'green');
    } catch (error) {
      log(`❌ Failed to create contact: ${error.message}`, 'red');
      console.error('Full error:', error);
      return;
    }

    // Step 2: Get available slots
    log('\nStep 2: Getting available slots...', 'blue');
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(14, 0, 0, 0);
    const startTimestamp = tomorrow.getTime();
    const endTimestamp = startTimestamp + (7 * 24 * 60 * 60 * 1000);

    let slots;
    try {
      const slotsResponse = await ghlApiRequest(
        'GET',
        `/calendars/${CALENDAR_ID}/free-slots?startDate=${startTimestamp}&endDate=${endTimestamp}&timezone=Europe/London`
      );
      log(`✅ Got slots response`, 'green');
      console.log('Slots response structure:', JSON.stringify(slotsResponse, null, 2).substring(0, 500));
      
      // Extract first slot
      let firstSlot = null;
      for (const dateKey in slotsResponse) {
        if (dateKey === 'traceId') continue;
        const dateData = slotsResponse[dateKey];
        if (dateData && dateData.slots && Array.isArray(dateData.slots) && dateData.slots.length > 0) {
          firstSlot = new Date(dateData.slots[0]);
          break;
        }
      }
      
      if (!firstSlot) {
        log('❌ No available slots found', 'red');
        return;
      }
      
      log(`✅ Found slot: ${firstSlot.toISOString()}`, 'green');
      slots = { startTime: firstSlot.getTime(), endTime: firstSlot.getTime() + (20 * 60 * 1000) };
    } catch (error) {
      log(`❌ Failed to get slots: ${error.message}`, 'red');
      console.error('Full error:', error);
      return;
    }

    // Step 3: Try to create appointment with different payload formats
    log('\nStep 3: Testing appointment creation with different formats...', 'blue');
    
    const testFormats = [
      {
        name: 'Format 1: Current format (calendarId, contactId, startTime, endTime)',
        data: {
          calendarId: CALENDAR_ID,
          contactId: contact.id,
          startTime: slots.startTime,
          endTime: slots.endTime,
          title: 'Diagnostic Test Appointment',
          notes: 'Testing appointment creation'
        }
      },
      {
        name: 'Format 2: Without calendarId (in URL only)',
        data: {
          contactId: contact.id,
          startTime: slots.startTime,
          endTime: slots.endTime,
          title: 'Diagnostic Test Appointment',
          notes: 'Testing appointment creation'
        }
      },
      {
        name: 'Format 3: With assignedUserId',
        data: {
          calendarId: CALENDAR_ID,
          contactId: contact.id,
          startTime: slots.startTime,
          endTime: slots.endTime,
          title: 'Diagnostic Test Appointment',
          assignedUserId: process.env.GHL_USER_ID,
          notes: 'Testing appointment creation'
        }
      },
      {
        name: 'Format 4: Minimal required fields only',
        data: {
          contactId: contact.id,
          startTime: slots.startTime,
          endTime: slots.endTime
        }
      }
    ];

    for (const format of testFormats) {
      log(`\n  Testing: ${format.name}`, 'yellow');
      try {
        const response = await ghlApiRequest(
          'POST',
          `/calendars/${CALENDAR_ID}/appointments`,
          format.data
        );
        
        log(`  ✅ SUCCESS!`, 'green');
        log(`  Response: ${JSON.stringify(response, null, 2).substring(0, 300)}`, 'green');
        
        if (response.appointment && response.appointment.id) {
          log(`  ✅ Appointment ID: ${response.appointment.id}`, 'green');
          log(`\n🎉 APPOINTMENT CREATED SUCCESSFULLY!`, 'green');
          log(`   Check your GHL calendar for appointment ID: ${response.appointment.id}`, 'cyan');
          return; // Success, stop testing
        }
      } catch (error) {
        log(`  ❌ Failed: ${error.message}`, 'red');
        if (error.response) {
          log(`  Status: ${error.response.status}`, 'red');
          log(`  Error Data: ${JSON.stringify(error.response.data, null, 2).substring(0, 400)}`, 'red');
        }
      }
    }

    log('\n❌ All formats failed. Checking GHL API documentation requirements...', 'red');

  } catch (error) {
    log(`\n❌ Diagnostic failed: ${error.message}`, 'red');
    console.error('Full error:', error);
  }
}

diagnoseAppointmentCreation();

