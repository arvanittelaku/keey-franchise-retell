import dotenv from 'dotenv';
import axios from 'axios';

dotenv.config();

const GHL_API_KEY = process.env.GHL_API_KEY;
const GHL_LOCATION_ID = process.env.GHL_LOCATION_ID;
const BASE_URL = 'https://services.leadconnectorhq.com';

const REQUIRED_FIELDS = [
  'Call Attempts',
  'Call Status',
  'Call Result',
  'Ended Reason',
  'Next Call Scheduled',
  'Last Call Time',
  'SMS Sent',
  'SMS Sent At',
  'Timezone',
  'Time Zone', // Alternative name
  'Appointment Confirmation Status'
];

async function fetchCustomFields() {
  if (!GHL_API_KEY || !GHL_LOCATION_ID) {
    console.log('❌ GHL_API_KEY or GHL_LOCATION_ID not set');
    return;
  }

  console.log('🔍 Fetching custom fields from GHL API...\n');
  console.log(`Location ID: ${GHL_LOCATION_ID}\n`);

  try {
    // Try the endpoint from the guide
    const response = await axios.get(
      `${BASE_URL}/locations/${GHL_LOCATION_ID}/customFields`,
      {
        headers: {
          'Authorization': `Bearer ${GHL_API_KEY}`,
          'Content-Type': 'application/json',
          'Version': '2021-07-28'
        }
      }
    );

    console.log('✅ Successfully fetched custom fields!\n');
    console.log('='.repeat(60));

    if (response.data && response.data.customFields) {
      const fields = response.data.customFields;
      console.log(`Found ${fields.length} custom fields\n`);

      // Build mapping
      const mapping = {};
      const foundFields = [];
      const missingFields = [];

      fields.forEach(field => {
        const fieldName = field.name || field.fieldName || 'Unknown';
        const fieldId = field.id;
        const fieldKey = field.key || fieldName.toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, '');

        mapping[fieldKey] = fieldId;

        // Check if it's one of our required fields (normalize names for comparison)
        const normalizedFieldName = fieldName.toLowerCase().replace(/\s+/g, '');
        const isRequired = REQUIRED_FIELDS.some(r => {
          const normalizedRequired = r.toLowerCase().replace(/\s+/g, '');
          return normalizedFieldName === normalizedRequired ||
                 fieldName.toLowerCase() === r.toLowerCase() ||
                 normalizedFieldName === fieldKey.toLowerCase().replace(/\s+/g, '');
        });

        if (isRequired) {
          foundFields.push({ name: fieldName, id: fieldId, key: fieldKey });
        }
      });

      // Check which required fields we found (normalize for comparison)
      const foundFieldNames = foundFields.map(f => f.name.toLowerCase().replace(/\s+/g, ''));
      REQUIRED_FIELDS.forEach(requiredName => {
        const normalizedRequired = requiredName.toLowerCase().replace(/\s+/g, '');
        const found = foundFieldNames.includes(normalizedRequired);
        if (!found) {
          // Only add if it's not an alternative name (e.g., don't add both "Timezone" and "Time Zone")
          if (requiredName !== 'Time Zone' || !foundFieldNames.includes('timezone')) {
            missingFields.push(requiredName);
          }
        }
      });

      // Display found required fields
      if (foundFields.length > 0) {
        console.log('✅ Found Required Fields:\n');
        foundFields.forEach(field => {
          const envVar = getEnvVarName(field.name);
          console.log(`${envVar}=${field.id}`);
          console.log(`   Field Name: ${field.name}`);
          console.log(`   Field Key: ${field.key || 'N/A'}`);
          console.log('');
        });
      }

      // Display missing fields
      if (missingFields.length > 0) {
        console.log('❌ Missing Required Fields:\n');
        missingFields.forEach(name => {
          console.log(`   - ${name}`);
        });
        console.log('\n💡 Create these fields in GHL → Settings → Custom Fields → Contacts\n');
      }

      // Display all fields
      console.log('='.repeat(60));
      console.log('\n📋 All Custom Fields Found:\n');
      fields.forEach(field => {
        const name = field.name || field.fieldName || 'Unknown';
        const id = field.id;
        const isRequired = REQUIRED_FIELDS.some(r => r.toLowerCase() === name.toLowerCase());
        const marker = isRequired ? '✅' : '  ';
        console.log(`${marker} ${name}: ${id}`);
        if (field.key) {
          console.log(`     Key: ${field.key}`);
        }
      });

      // Generate .env format
      console.log('\n' + '='.repeat(60));
      console.log('\n📝 Copy this to your .env file:\n');
      foundFields.forEach(field => {
        const envVar = getEnvVarName(field.name);
        console.log(`${envVar}=${field.id}`);
      });

      if (missingFields.length > 0) {
        console.log('\n⚠️ Add these after creating the missing fields:');
        missingFields.forEach(name => {
          const envVar = getEnvVarName(name);
          console.log(`${envVar}=<FIELD_ID>`);
        });
      }

      return mapping;

    } else {
      console.log('❌ No custom fields found in response');
      console.log('Response structure:', JSON.stringify(response.data, null, 2));
    }

  } catch (error) {
    if (error.response) {
      console.error('❌ GHL API Error:', error.response.status);
      console.error('Response:', JSON.stringify(error.response.data, null, 2));
      
      if (error.response.status === 401) {
        console.log('\n💡 Your API key might not have permission to read custom fields');
        console.log('   Or the API key might be invalid');
      } else if (error.response.status === 404) {
        console.log('\n💡 The endpoint might be different for your GHL version');
        console.log('   Try getting field IDs manually from the dashboard');
      }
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
    'Timezone': 'GHL_FIELD_TIMEZONE',
    'Time Zone': 'GHL_FIELD_TIMEZONE', // Maps to same env var
    'Appointment Confirmation Status': 'GHL_FIELD_CONFIRMATION_STATUS'
  };
  return mapping[fieldName] || fieldName.toUpperCase().replace(/\s+/g, '_');
}

fetchCustomFields();

