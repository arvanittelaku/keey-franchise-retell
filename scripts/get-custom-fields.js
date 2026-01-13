import dotenv from 'dotenv';

dotenv.config();

console.log('📋 Custom Fields Required for Retry System:\n');
console.log('Create these 9 custom fields in GHL (Settings → Custom Fields → Contacts):\n');

const requiredFields = [
  { 
    name: 'Call Attempts', 
    type: 'Number', 
    default: '0', 
    env: 'GHL_FIELD_CALL_ATTEMPTS',
    description: 'Tracks number of retry attempts (0, 1, 2, 3)'
  },
  { 
    name: 'Call Status', 
    type: 'Text', 
    default: '', 
    env: 'GHL_FIELD_CALL_STATUS',
    description: 'Values: "retry_scheduled", "success", "needs_manual_followup", "sms_sent"'
  },
  { 
    name: 'Call Result', 
    type: 'Text', 
    default: '', 
    env: 'GHL_FIELD_CALL_RESULT',
    description: 'Values: "busy", "no_answer", "voicemail", "answered", "failed"'
  },
  { 
    name: 'Ended Reason', 
    type: 'Text', 
    default: '', 
    env: 'GHL_FIELD_ENDED_REASON',
    description: 'Stores Retell\'s end_reason from call'
  },
  { 
    name: 'Next Call Scheduled', 
    type: 'Text', 
    default: '', 
    env: 'GHL_FIELD_NEXT_CALL_SCHEDULED',
    description: 'ISO timestamp of next retry call (e.g., "2025-12-11T14:30:00.000Z")'
  },
  { 
    name: 'Last Call Time', 
    type: 'Text', 
    default: '', 
    env: 'GHL_FIELD_LAST_CALL_TIME',
    description: 'ISO timestamp of last call attempt'
  },
  { 
    name: 'SMS Sent', 
    type: 'Text', 
    default: 'no', 
    env: 'GHL_FIELD_SMS_SENT',
    description: 'Values: "yes" or "no"'
  },
  { 
    name: 'SMS Sent At', 
    type: 'Text', 
    default: '', 
    env: 'GHL_FIELD_SMS_SENT_AT',
    description: 'ISO timestamp when SMS was sent'
  },
  { 
    name: 'Timezone', 
    type: 'Text', 
    default: 'Europe/London', 
    env: 'GHL_FIELD_TIMEZONE',
    description: 'Customer timezone (e.g., "Europe/London", "America/New_York")'
  }
];

requiredFields.forEach((field, index) => {
  console.log(`${index + 1}. ${field.name}`);
  console.log(`   Type: ${field.type}`);
  console.log(`   Description: ${field.description}`);
  console.log(`   .env variable: ${field.env}=<FIELD_ID>`);
  console.log('');
});

console.log('\n📝 How to Get Field IDs:\n');
console.log('1. Go to GHL → Settings → Custom Fields → Contacts');
console.log('2. Create each field listed above');
console.log('3. Click on each field to open its details');
console.log('4. The Field ID is shown in:');
console.log('   - The URL: .../custom-fields/[FIELD_ID]');
console.log('   - Or in the field details panel');
console.log('5. Copy each Field ID and add to your .env file like this:\n');
console.log('GHL_FIELD_CALL_ATTEMPTS=abc123xyz');
console.log('GHL_FIELD_CALL_STATUS=def456uvw');
console.log('GHL_FIELD_CALL_RESULT=ghi789rst');
console.log('... etc\n');

console.log('💡 Note: GHL API doesn\'t have a direct endpoint to list custom fields.');
console.log('   You need to get the IDs manually from the dashboard.\n');
