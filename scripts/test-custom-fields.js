import dotenv from 'dotenv';
import axios from 'axios';

dotenv.config();

const GHL_API_KEY = process.env.GHL_API_KEY;
const GHL_LOCATION_ID = process.env.GHL_LOCATION_ID;
const BASE_URL = 'https://services.leadconnectorhq.com';

// Test values for each field
const TEST_VALUES = {
  'Call Attempts': '0',
  'Call Status': 'test_status',
  'Call Result': 'test_result',
  'Ended Reason': 'test_reason',
  'Next Call Scheduled': '2025-12-11T10:00:00.000Z',
  'Last Call Time': '2025-12-11T09:00:00.000Z',
  'SMS Sent': 'no',
  'SMS Sent At': '2025-12-11T09:30:00.000Z',
  'Timezone': 'Europe/London'
};

async function testCustomFields() {
  if (!GHL_API_KEY || !GHL_LOCATION_ID) {
    console.log('❌ GHL_API_KEY or GHL_LOCATION_ID not set');
    return;
  }

  console.log('📝 Instructions:\n');
  console.log('1. Go to GHL → Contacts');
  console.log('2. Create a test contact (or use an existing one)');
  console.log('3. Manually fill in the custom fields with these test values:\n');
  
  Object.entries(TEST_VALUES).forEach(([name, value]) => {
    console.log(`   ${name}: ${value}`);
  });

  console.log('\n4. After filling the fields, run this script again with the contact ID');
  console.log('5. Or, if you already have a contact with these fields filled, provide the contact ID\n');

  // Try to find a contact that might have these fields
  try {
    const contactsResponse = await axios.get(
      `${BASE_URL}/contacts/`,
      {
        headers: {
          'Authorization': `Bearer ${GHL_API_KEY}`,
          'Version': '2021-07-28',
          'Content-Type': 'application/json'
        },
        params: {
          locationId: GHL_LOCATION_ID,
          limit: 50
        }
      }
    );

    if (contactsResponse.data.contacts && contactsResponse.data.contacts.length > 0) {
      console.log(`\n🔍 Checking ${contactsResponse.data.contacts.length} contacts for custom fields...\n`);
      
      // Check each contact for our custom fields
      for (const contact of contactsResponse.data.contacts) {
        if (contact.customFields && contact.customFields.length > 0) {
          // Try to match fields by their values
          const matchedFields = [];
          
          contact.customFields.forEach(field => {
            const value = field.value || '';
            // Try to match by value
            Object.entries(TEST_VALUES).forEach(([name, testValue]) => {
              if (value === testValue || value.includes(testValue) || testValue.includes(value)) {
                matchedFields.push({ name, id: field.id, value: field.value });
              }
            });
          });

          if (matchedFields.length > 0) {
            console.log(`✅ Found fields in contact: ${contact.firstName || 'Unknown'} ${contact.lastName || ''} (${contact.id})\n`);
            matchedFields.forEach(field => {
              const envVar = getEnvVarName(field.name);
              console.log(`${envVar}=${field.id}`);
            });
            console.log('\n');
          }
        }
      }
    }

    // Alternative: Show all custom fields found across all contacts
    console.log('\n📋 All Custom Field IDs Found (you need to manually match them):\n');
    
    const allFieldIds = new Set();
    contactsResponse.data.contacts.forEach(contact => {
      if (contact.customFields) {
        contact.customFields.forEach(field => {
          if (field.id) {
            allFieldIds.add(JSON.stringify({ id: field.id, value: field.value || '(empty)' }));
          }
        });
      }
    });

    if (allFieldIds.size > 0) {
      console.log('Found these custom field IDs (match them manually to field names):\n');
      allFieldIds.forEach(fieldStr => {
        const field = JSON.parse(fieldStr);
        console.log(`   ID: ${field.id} | Value: ${field.value}`);
      });
      console.log('\n💡 To match them:');
      console.log('   1. Go to GHL → Settings → Custom Fields → Contacts');
      console.log('   2. Click on each field');
      console.log('   3. The Field ID is in the URL: .../custom-fields/[FIELD_ID]');
      console.log('   4. Match the ID to the field name and add to .env\n');
    }

  } catch (error) {
    if (error.response) {
      console.error('❌ GHL API Error:', error.response.status);
      console.error('Response:', JSON.stringify(error.response.data, null, 2));
    } else {
      console.error('❌ Error:', error.message);
    }
  }
}

function getEnvVarName(fieldName) {
  const mapping = {
    'Call Attempts': 'GHL_FIELD_CALL_ATTEMPTS',
    'Call Status': 'GHL_FIELD_CALL_STATUS',
    'Call Result': 'GHL_FIELD_CALL_RESULT',
    'Ended Reason': 'GHL_FIELD_ENDED_REASON',
    'Next Call Scheduled': 'GHL_FIELD_NEXT_CALL_SCHEDULED',
    'Last Call Time': 'GHL_FIELD_LAST_CALL_TIME',
    'SMS Sent': 'GHL_FIELD_SMS_SENT',
    'SMS Sent At': 'GHL_FIELD_SMS_SENT_AT',
    'Timezone': 'GHL_FIELD_TIMEZONE'
  };
  return mapping[fieldName] || fieldName.toUpperCase().replace(/\s+/g, '_');
}

testCustomFields();

