import dotenv from 'dotenv';
import axios from 'axios';

dotenv.config();

const GHL_API_KEY = process.env.GHL_API_KEY;
const GHL_LOCATION_ID = process.env.GHL_LOCATION_ID;
const BASE_URL = 'https://services.leadconnectorhq.com';

async function findTimezoneField() {
  try {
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

    if (response.data && response.data.customFields) {
      const fields = response.data.customFields;
      
      // Search for timezone-related fields
      const timezoneFields = fields.filter(field => {
        const name = (field.name || '').toLowerCase();
        const key = (field.key || '').toLowerCase();
        return name.includes('time') && (name.includes('zone') || name.includes('timezone')) ||
               key.includes('timezone') || key.includes('time_zone');
      });

      console.log('🔍 Searching for Timezone/Time Zone field...\n');
      
      if (timezoneFields.length > 0) {
        console.log('✅ Found timezone-related fields:\n');
        timezoneFields.forEach(field => {
          console.log(`   Name: ${field.name}`);
          console.log(`   Key: ${field.key || 'N/A'}`);
          console.log(`   ID: ${field.id}`);
          console.log(`   Type: ${field.type || 'N/A'}`);
          console.log('');
        });
        
        // Use the first one found
        const timezoneField = timezoneFields[0];
        console.log('='.repeat(60));
        console.log('\n📝 Add this to your .env file:\n');
        console.log(`GHL_FIELD_TIMEZONE=${timezoneField.id}`);
      } else {
        console.log('❌ No timezone field found');
        console.log('\n📋 All fields (searching for "time" or "zone"):\n');
        fields.forEach(field => {
          const name = (field.name || '').toLowerCase();
          const key = (field.key || '').toLowerCase();
          if (name.includes('time') || name.includes('zone') || key.includes('time') || key.includes('zone')) {
            console.log(`   ${field.name} (${field.key || 'N/A'}): ${field.id}`);
          }
        });
      }
    }
  } catch (error) {
    console.error('❌ Error:', error.message);
    if (error.response) {
      console.error('Status:', error.response.status);
      console.error('Data:', JSON.stringify(error.response.data, null, 2));
    }
  }
}

findTimezoneField();

