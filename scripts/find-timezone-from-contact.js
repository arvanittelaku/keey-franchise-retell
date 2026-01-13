import dotenv from 'dotenv';
import axios from 'axios';

dotenv.config();

const GHL_API_KEY = process.env.GHL_API_KEY;
const GHL_LOCATION_ID = process.env.GHL_LOCATION_ID;
const BASE_URL = 'https://services.leadconnectorhq.com';

async function findTimezoneFromContact() {
  try {
    // Fetch contacts to see timezone field structure
    const response = await axios.get(
      `${BASE_URL}/contacts/`,
      {
        headers: {
          'Authorization': `Bearer ${GHL_API_KEY}`,
          'Content-Type': 'application/json',
          'Version': '2021-07-28'
        },
        params: {
          locationId: GHL_LOCATION_ID,
          limit: 10
        }
      }
    );

    if (response.data && response.data.contacts) {
      console.log(`🔍 Checking ${response.data.contacts.length} contacts for timezone field...\n`);
      
      // Check each contact
      for (const contact of response.data.contacts) {
        // Check direct timezone property
        if (contact.timezone || contact.timeZone) {
          console.log(`✅ Found timezone in contact property:`);
          console.log(`   Contact: ${contact.firstName} ${contact.lastName}`);
          console.log(`   timezone: ${contact.timezone || contact.timeZone}`);
          console.log(`   (This is a built-in field, not a custom field)\n`);
        }
        
        // Check custom fields for timezone
        if (contact.customFields && Array.isArray(contact.customFields)) {
          const timezoneFields = contact.customFields.filter(field => {
            // We need to check by ID since we don't have the name
            // But we can look for fields with timezone-like values
            const value = (field.value || '').toLowerCase();
            return value.includes('europe') || 
                   value.includes('america') || 
                   value.includes('asia') ||
                   value.includes('london') ||
                   value.includes('new_york') ||
                   value.includes('timezone') ||
                   value.includes('time zone');
          });
          
          if (timezoneFields.length > 0) {
            console.log(`✅ Found timezone in custom fields:`);
            console.log(`   Contact: ${contact.firstName} ${contact.lastName}`);
            timezoneFields.forEach(field => {
              console.log(`   Field ID: ${field.id}`);
              console.log(`   Value: ${field.value}`);
            });
            console.log('');
          }
        }
      }
      
      // Also check the first contact's full structure
      if (response.data.contacts.length > 0) {
        const firstContact = response.data.contacts[0];
        console.log('='.repeat(60));
        console.log('\n📋 Sample Contact Structure:\n');
        console.log('Direct properties:');
        console.log(`   timezone: ${firstContact.timezone || 'N/A'}`);
        console.log(`   timeZone: ${firstContact.timeZone || 'N/A'}`);
        console.log('\nCustom Fields:');
        if (firstContact.customFields) {
          firstContact.customFields.forEach(field => {
            console.log(`   ID: ${field.id}, Value: ${field.value || '(empty)'}`);
          });
        }
      }
      
      console.log('\n💡 If "Time Zone" is a built-in GHL field (General Info),');
      console.log('   you can use contact.timezone directly - no custom field ID needed!');
      console.log('   Just leave GHL_FIELD_TIMEZONE empty or set it to an empty string.\n');
    }
  } catch (error) {
    console.error('❌ Error:', error.message);
    if (error.response) {
      console.error('Status:', error.response.status);
    }
  }
}

findTimezoneFromContact();

