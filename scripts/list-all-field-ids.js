import dotenv from 'dotenv';
import axios from 'axios';

dotenv.config();

const GHL_API_KEY = process.env.GHL_API_KEY;
const GHL_LOCATION_ID = process.env.GHL_LOCATION_ID;
const BASE_URL = 'https://services.leadconnectorhq.com';

async function listAllFieldIds() {
  if (!GHL_API_KEY || !GHL_LOCATION_ID) {
    console.log('❌ GHL_API_KEY or GHL_LOCATION_ID not set');
    return;
  }

  try {
    // Fetch all contacts to collect all custom field IDs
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
          limit: 100
        }
      }
    );

    if (!contactsResponse.data.contacts || contactsResponse.data.contacts.length === 0) {
      console.log('❌ No contacts found. Create a test contact and fill in the custom fields first.');
      return;
    }

    console.log(`✅ Found ${contactsResponse.data.contacts.length} contacts\n`);
    console.log('📋 All Custom Field IDs Found:\n');
    console.log('(These are all the custom field IDs used in your contacts)\n');

    const fieldIdMap = new Map(); // id -> {values: Set, count: number}

    contactsResponse.data.contacts.forEach(contact => {
      if (contact.customFields && Array.isArray(contact.customFields)) {
        contact.customFields.forEach(field => {
          if (field.id) {
            if (!fieldIdMap.has(field.id)) {
              fieldIdMap.set(field.id, { values: new Set(), count: 0 });
            }
            const entry = fieldIdMap.get(field.id);
            if (field.value) {
              entry.values.add(field.value);
            }
            entry.count++;
          }
        });
      }
    });

    if (fieldIdMap.size === 0) {
      console.log('⚠️ No custom fields found in any contacts.');
      console.log('💡 Create a test contact and fill in your custom fields, then run this script again.\n');
      return;
    }

    // Display all field IDs
    let index = 1;
    for (const [id, data] of fieldIdMap.entries()) {
      const sampleValues = Array.from(data.values).slice(0, 3);
      console.log(`${index}. Field ID: ${id}`);
      console.log(`   Used in ${data.count} contact(s)`);
      if (sampleValues.length > 0) {
        console.log(`   Sample values: ${sampleValues.join(', ')}`);
      }
      console.log('');
      index++;
    }

    console.log('\n📝 Next Steps:\n');
    console.log('1. Go to GHL → Settings → Custom Fields → Contacts');
    console.log('2. Click on each of these 9 fields:');
    console.log('   - Call Attempts');
    console.log('   - Call Status');
    console.log('   - Call Result');
    console.log('   - Ended Reason');
    console.log('   - Next Call Scheduled');
    console.log('   - Last Call Time');
    console.log('   - SMS Sent');
    console.log('   - SMS Sent At');
    console.log('   - Timezone');
    console.log('\n3. For each field, check the Field ID in the URL or details');
    console.log('4. Match the Field ID to one of the IDs listed above');
    console.log('5. Add to your .env file like this:\n');
    console.log('GHL_FIELD_CALL_ATTEMPTS=<matched_id>');
    console.log('GHL_FIELD_CALL_STATUS=<matched_id>');
    console.log('... etc\n');

    console.log('💡 Tip: If you just created the fields, they might not appear here yet.');
    console.log('   Create a test contact and fill in all 9 fields, then run this script again.\n');

  } catch (error) {
    if (error.response) {
      console.error('❌ GHL API Error:', error.response.status);
      if (error.response.data) {
        console.error('Response:', JSON.stringify(error.response.data, null, 2));
      }
    } else {
      console.error('❌ Error:', error.message);
    }
  }
}

listAllFieldIds();

