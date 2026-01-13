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
  'Timezone'
];

async function fetchCustomFieldIds() {
  if (!GHL_API_KEY) {
    console.log('❌ GHL_API_KEY is not set in .env file');
    return;
  }

  if (!GHL_LOCATION_ID) {
    console.log('❌ GHL_LOCATION_ID is not set in .env file');
    return;
  }

  try {
    // Method 1: Try to get custom fields from locations endpoint
    console.log('🔍 Trying to fetch custom fields from locations endpoint...\n');
    
    try {
      const locationResponse = await axios.get(
        `${BASE_URL}/locations/${GHL_LOCATION_ID}`,
        {
          headers: {
            'Authorization': `Bearer ${GHL_API_KEY}`,
            'Version': '2021-07-28',
            'Content-Type': 'application/json'
          }
        }
      );
      
      console.log('✅ Location data retrieved');
      if (locationResponse.data.customFields) {
        console.log('Found custom fields in location data');
        displayFields(locationResponse.data.customFields);
        return;
      }
    } catch (err) {
      console.log('⚠️ Could not get custom fields from location endpoint');
    }

    // Method 2: Fetch contacts and extract custom field IDs from their structure
    console.log('🔍 Trying to fetch contacts to extract custom field structure...\n');
    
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
          limit: 10
        }
      }
    );

    if (contactsResponse.data.contacts && contactsResponse.data.contacts.length > 0) {
      console.log(`✅ Found ${contactsResponse.data.contacts.length} contacts`);
      
      // Get all unique custom fields from contacts
      const allCustomFields = new Map();
      
      contactsResponse.data.contacts.forEach(contact => {
        if (contact.customFields && Array.isArray(contact.customFields)) {
          contact.customFields.forEach(field => {
            if (field.id && field.name) {
              allCustomFields.set(field.id, field.name);
            }
          });
        }
      });

      if (allCustomFields.size > 0) {
        console.log(`\n📋 Found ${allCustomFields.size} custom fields from contacts:\n`);
        
        // Match required fields
        const foundFields = [];
        const missingFields = [];
        
        REQUIRED_FIELDS.forEach(requiredName => {
          let found = false;
          for (const [id, name] of allCustomFields.entries()) {
            if (name === requiredName || name.toLowerCase() === requiredName.toLowerCase()) {
              foundFields.push({ name, id, requiredName });
              found = true;
              break;
            }
          }
          if (!found) {
            missingFields.push(requiredName);
          }
        });

        // Display found fields
        if (foundFields.length > 0) {
          console.log('✅ Found Required Fields:\n');
          foundFields.forEach(field => {
            const envVar = getEnvVarName(field.requiredName);
            console.log(`${envVar}=${field.id}`);
          });
          console.log('\n');
        }

        // Display missing fields
        if (missingFields.length > 0) {
          console.log('❌ Missing Fields (create these in GHL):\n');
          missingFields.forEach(name => {
            console.log(`   - ${name}`);
          });
          console.log('\n');
        }

        // Display all custom fields found
        console.log('📋 All Custom Fields Found:\n');
        for (const [id, name] of allCustomFields.entries()) {
          const isRequired = REQUIRED_FIELDS.some(r => r.toLowerCase() === name.toLowerCase());
          const marker = isRequired ? '✅' : '  ';
          console.log(`${marker} ${name}: ${id}`);
        }

        return;
      }
    }

    // Method 3: Try to get field definitions from a different endpoint
    console.log('\n🔍 Trying alternative method...\n');
    
    // Try fetching a single contact with all fields
    try {
      if (contactsResponse.data.contacts && contactsResponse.data.contacts.length > 0) {
        const firstContactId = contactsResponse.data.contacts[0].id;
        const contactDetailResponse = await axios.get(
          `${BASE_URL}/contacts/${firstContactId}`,
          {
            headers: {
              'Authorization': `Bearer ${GHL_API_KEY}`,
              'Version': '2021-07-28',
              'Content-Type': 'application/json'
            }
          }
        );

        if (contactDetailResponse.data.contact?.customFields) {
          console.log('✅ Found custom fields in contact details\n');
          displayFields(contactDetailResponse.data.contact.customFields);
          return;
        }
      }
    } catch (err) {
      console.log('⚠️ Could not get contact details');
    }

    console.log('\n❌ Could not automatically fetch custom field IDs');
    console.log('📝 Please get them manually from GHL dashboard:\n');
    console.log('1. Go to Settings → Custom Fields → Contacts');
    console.log('2. Click on each field');
    console.log('3. Copy the Field ID from the URL or field details\n');

  } catch (error) {
    if (error.response) {
      console.error('❌ GHL API Error:', error.response.status);
      console.error('Response:', JSON.stringify(error.response.data, null, 2));
      if (error.response.status === 401) {
        console.log('\n💡 Your GHL_API_KEY might be invalid or expired');
      }
    } else {
      console.error('❌ Error:', error.message);
    }
  }
}

function displayFields(fields) {
  if (!Array.isArray(fields)) {
    console.log('⚠️ Fields is not an array');
    return;
  }

  const foundFields = [];
  const missingFields = [];

  REQUIRED_FIELDS.forEach(requiredName => {
    const found = fields.find(f => 
      f.name === requiredName || 
      f.name?.toLowerCase() === requiredName.toLowerCase() ||
      f.fieldName === requiredName ||
      f.fieldName?.toLowerCase() === requiredName.toLowerCase()
    );
    
    if (found && found.id) {
      foundFields.push({ name: found.name || found.fieldName, id: found.id, requiredName });
    } else {
      missingFields.push(requiredName);
    }
  });

  if (foundFields.length > 0) {
    console.log('✅ Found Required Fields - Copy to .env:\n');
    foundFields.forEach(field => {
      const envVar = getEnvVarName(field.requiredName);
      console.log(`${envVar}=${field.id}`);
    });
    console.log('\n');
  }

  if (missingFields.length > 0) {
    console.log('❌ Missing Fields (create these in GHL):\n');
    missingFields.forEach(name => {
      console.log(`   - ${name}`);
    });
    console.log('\n');
  }

  console.log('📋 All Custom Fields Found:\n');
  fields.forEach(field => {
    const name = field.name || field.fieldName || 'Unknown';
    const id = field.id || 'No ID';
    const isRequired = REQUIRED_FIELDS.some(r => r.toLowerCase() === name.toLowerCase());
    const marker = isRequired ? '✅' : '  ';
    console.log(`${marker} ${name}: ${id}`);
  });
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

fetchCustomFieldIds();

