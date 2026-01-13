import dotenv from 'dotenv';
dotenv.config();

const WEBHOOK_BASE_URL = process.env.WEBHOOK_BASE_URL || 'http://localhost:3000';

console.log('\n' + '='.repeat(80));
console.log('🔍 GHL WORKFLOW CONFIGURATION VERIFICATION');
console.log('='.repeat(80));
console.log('\n📋 Workflows Found in Your GHL Dashboard:\n');

const workflows = {
  'Outbound Call Workflow': {
    purpose: 'Trigger outbound call after form submission',
    expectedTrigger: 'Contact Created or Contact Updated (from form)',
    expectedAction: `Call webhook: ${WEBHOOK_BASE_URL}/webhooks/ghl`,
    expectedPayload: {
      contact_id: '{{contact.id}}',
      customer: {
        number: '{{contact.phone}}',
        firstName: '{{contact.firstName}}',
        lastName: '{{contact.lastName}}'
      },
      assistantOverrides: {
        variableValues: {
          call_type: 'outbound'
        }
      }
    },
    timing: '5 minutes after form submission (or immediately)',
    status: '✅ Published (94 contacts)'
  },
  'Appointment Confirmation Workflow': {
    purpose: 'Trigger confirmation call 1 hour before appointment',
    expectedTrigger: 'Appointment Created or Appointment Updated',
    expectedCondition: '1 hour before appointment start time',
    expectedAction: `Call webhook: ${WEBHOOK_BASE_URL}/webhooks/ghl`,
    expectedPayload: {
      contact_id: '{{contact.id}}',
      customer: {
        number: '{{contact.phone}}',
        firstName: '{{contact.firstName}}',
        lastName: '{{contact.lastName}}'
      },
      assistantOverrides: {
        variableValues: {
          call_type: 'confirmation',
          appointment_id: '{{appointment.id}}'
        }
      }
    },
    timing: '1 hour before appointment start time',
    status: '✅ Published (33 contacts)'
  },
  'Appointment Confirmed - Follow-up': {
    purpose: 'Send SMS when appointment is confirmed',
    expectedTrigger: 'Contact Changed (custom field updated)',
    expectedCondition: 'Custom field confirmation_status = "confirmed"',
    expectedAction: 'Send SMS with confirmation message',
    status: '✅ Published (31 contacts)'
  },
  'Appointment Cancelled - Follow up': {
    purpose: 'Send SMS when appointment is cancelled',
    expectedTrigger: 'Contact Changed (custom field updated)',
    expectedCondition: 'Custom field confirmation_status = "cancelled"',
    expectedAction: 'Send SMS with cancellation message',
    status: '✅ Published (2 contacts)'
  },
  'Appointment Rescheduled - Follow-up': {
    purpose: 'Send SMS when appointment is rescheduled',
    expectedTrigger: 'Contact Changed (custom field updated)',
    expectedCondition: 'Custom field confirmation_status = "rescheduled"',
    expectedAction: 'Send SMS with rescheduling message',
    status: '✅ Published (4 contacts)'
  },
  'Smart Retry Caller': {
    purpose: 'Handle retry logic for failed calls',
    expectedTrigger: 'Contact Changed or Scheduled Time',
    expectedAction: `Call webhook: ${WEBHOOK_BASE_URL}/webhooks/ghl or ${WEBHOOK_BASE_URL}/scheduler/check-retries`,
    status: '✅ Published (485 contacts)'
  }
};

// Display workflow information
for (const [name, config] of Object.entries(workflows)) {
  console.log(`\n📌 ${name}`);
  console.log(`   Purpose: ${config.purpose}`);
  console.log(`   Status: ${config.status}`);
  
  if (config.expectedTrigger) {
    console.log(`   Trigger: ${config.expectedTrigger}`);
  }
  
  if (config.expectedCondition) {
    console.log(`   Condition: ${config.expectedCondition}`);
  }
  
  if (config.expectedAction) {
    console.log(`   Action: ${config.expectedAction}`);
  }
  
  if (config.timing) {
    console.log(`   Timing: ${config.timing}`);
  }
  
  if (config.expectedPayload) {
    console.log(`   Expected Payload:`);
    console.log(`   ${JSON.stringify(config.expectedPayload, null, 6).split('\n').map(l => '   ' + l).join('\n')}`);
  }
}

console.log('\n' + '='.repeat(80));
console.log('✅ VERIFICATION CHECKLIST');
console.log('='.repeat(80));
console.log('\nFor each workflow above, verify in GHL Dashboard:\n');

console.log('1️⃣  OUTBOUND CALL WORKFLOW:');
console.log('   ☐ Trigger: Contact Created/Updated (from form submission)');
console.log('   ☐ Action: Webhook → POST to /webhooks/ghl');
console.log('   ☐ Payload includes: contact_id, customer.number, call_type="outbound"');
console.log('   ☐ Timing: 5 minutes delay (or immediately)');

console.log('\n2️⃣  APPOINTMENT CONFIRMATION WORKFLOW:');
console.log('   ☐ Trigger: Appointment Created/Updated');
console.log('   ☐ Condition: 1 hour before appointment start time');
console.log('   ☐ Action: Webhook → POST to /webhooks/ghl');
console.log('   ☐ Payload includes: contact_id, appointment_id, call_type="confirmation"');

console.log('\n3️⃣  APPOINTMENT CONFIRMED - FOLLOW-UP:');
console.log('   ☐ Trigger: Contact Changed');
console.log('   ☐ Condition: Custom field confirmation_status = "confirmed"');
console.log('   ☐ Action: Send SMS');

console.log('\n4️⃣  APPOINTMENT CANCELLED - FOLLOW UP:');
console.log('   ☐ Trigger: Contact Changed');
console.log('   ☐ Condition: Custom field confirmation_status = "cancelled"');
console.log('   ☐ Action: Send SMS');

console.log('\n5️⃣  APPOINTMENT RESCHEDULED - FOLLOW-UP:');
console.log('   ☐ Trigger: Contact Changed');
console.log('   ☐ Condition: Custom field confirmation_status = "rescheduled"');
console.log('   ☐ Action: Send SMS');

console.log('\n6️⃣  SMART RETRY CALLER:');
console.log('   ☐ Trigger: Contact Changed (when call_status = "retry_scheduled")');
console.log('   ☐ Condition: next_call_scheduled time has arrived');
console.log('   ☐ Action: Webhook → POST to /webhooks/ghl or /scheduler/check-retries');

console.log('\n' + '='.repeat(80));
console.log('💡 NEXT STEPS');
console.log('='.repeat(80));
console.log('\n1. Open each workflow in GHL Dashboard');
console.log('2. Verify trigger conditions match above');
console.log('3. Verify webhook URL points to: ' + WEBHOOK_BASE_URL + '/webhooks/ghl');
console.log('4. Verify payload format matches expected structure');
console.log('5. Test each workflow with a test contact/appointment');
console.log('\n✅ Once verified, your system is 100% complete!\n');

