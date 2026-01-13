/**
 * Test Confirmation Call Script
 * 
 * This script triggers a confirmation call via the GHL webhook endpoint.
 * 
 * Usage:
 *   node scripts/test-confirmation-call.js --phone "+441234567890" --appointment-id "appt_123"
 */

import dotenv from 'dotenv';
import axios from 'axios';

dotenv.config();

const WEBHOOK_BASE_URL = process.env.WEBHOOK_BASE_URL || 'http://localhost:3000';
const WEBHOOK_ENDPOINT = `${WEBHOOK_BASE_URL}/webhooks/ghl`;

// Get parameters from command line args
const args = process.argv.slice(2);
let phoneNumber = null;
let appointmentId = null;
let contactName = 'Test User';
let contactEmail = 'test@example.com';
let contactId = `test_contact_${Date.now()}`;

// Parse command line arguments
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--phone' && args[i + 1]) {
    phoneNumber = args[i + 1];
  } else if (args[i] === '--appointment-id' && args[i + 1]) {
    appointmentId = args[i + 1];
  } else if (args[i] === '--name' && args[i + 1]) {
    contactName = args[i + 1];
  } else if (args[i] === '--email' && args[i + 1]) {
    contactEmail = args[i + 1];
  } else if (args[i] === '--contact-id' && args[i + 1]) {
    contactId = args[i + 1];
  }
}

// Validate required parameters
if (!phoneNumber) {
  console.log('\n' + '='.repeat(80));
  console.log('📞 CONFIRMATION CALL TEST');
  console.log('='.repeat(80));
  console.log('\n⚠️  Phone number is required!');
  console.log('\nUsage:');
  console.log('  node scripts/test-confirmation-call.js --phone "+441234567890" --appointment-id "appt_123"');
  console.log('\nExample:');
  console.log('  node scripts/test-confirmation-call.js --phone "+441234567890" --appointment-id "PhWAYqEKX0rFwDdNG2bb"');
  console.log('\n' + '='.repeat(80));
  process.exit(1);
}

if (!appointmentId) {
  console.log('\n⚠️  Appointment ID is required!');
  console.log('   Use --appointment-id "your_appointment_id"');
  process.exit(1);
}

// Validate phone number format (E.164)
const phoneRegex = /^\+[1-9]\d{1,14}$/;
if (!phoneRegex.test(phoneNumber.replace(/\s/g, ''))) {
  console.error('\n❌ Invalid phone number format!');
  console.error('   Phone number must be in E.164 format (e.g., +441234567890)');
  console.error(`   Received: ${phoneNumber}`);
  process.exit(1);
}

// Split name into first and last
const nameParts = contactName.split(' ');
const firstName = nameParts[0] || 'Test';
const lastName = nameParts.slice(1).join(' ') || 'User';

// Build webhook payload
const payload = {
  contact_id: contactId,
  customer: {
    number: phoneNumber,
    firstName: firstName,
    lastName: lastName,
    email: contactEmail
  },
  assistantOverrides: {
    variableValues: {
      contact_id: contactId,
      first_name: firstName,
      phone: phoneNumber,
      email: contactEmail,
      appointment_id: appointmentId,
      call_type: 'confirmation'
    }
  }
};

async function triggerConfirmationCall() {
  console.log('\n' + '='.repeat(80));
  console.log('📞 TRIGGERING CONFIRMATION CALL');
  console.log('='.repeat(80));
  console.log(`\n📋 Contact Details:`);
  console.log(`   Name: ${firstName} ${lastName}`);
  console.log(`   Phone: ${phoneNumber}`);
  console.log(`   Email: ${contactEmail}`);
  console.log(`   Contact ID: ${contactId}`);
  console.log(`   Appointment ID: ${appointmentId}`);
  console.log(`\n🌐 Webhook URL: ${WEBHOOK_ENDPOINT}`);
  console.log('\n📤 Sending webhook request...\n');

  try {
    const response = await axios.post(WEBHOOK_ENDPOINT, payload, {
      headers: {
        'Content-Type': 'application/json'
      },
      timeout: 30000 // 30 second timeout
    });

    console.log('✅ Webhook request successful!');
    console.log(`📥 Response Status: ${response.status}`);
    console.log(`📋 Response Data:`, JSON.stringify(response.data, null, 2));

    if (response.data.call_id) {
      console.log(`\n📞 Call ID: ${response.data.call_id}`);
      console.log('✅ Confirmation call initiated successfully!');
      console.log('\n⏳ You should receive a call within 10-30 seconds.');
      console.log('📱 Make sure your phone is ready to answer!');
    } else {
      console.log('\n⚠️  Call ID not returned. Check server logs for details.');
    }

    console.log('\n' + '='.repeat(80));
    console.log('✅ Test completed!');
    console.log('='.repeat(80) + '\n');

  } catch (error) {
    console.error('\n❌ Error triggering confirmation call:');
    
    if (error.response) {
      console.error(`   Status: ${error.response.status}`);
      console.error(`   Response:`, JSON.stringify(error.response.data, null, 2));
    } else if (error.request) {
      console.error('   No response received from server');
      console.error('   Make sure the server is running!');
      console.error(`   Server URL: ${WEBHOOK_BASE_URL}`);
    } else {
      console.error(`   Error: ${error.message}`);
    }

    console.log('\n' + '='.repeat(80));
    console.log('❌ Test failed!');
    console.log('='.repeat(80) + '\n');
    process.exit(1);
  }
}

// Run the test
triggerConfirmationCall();

