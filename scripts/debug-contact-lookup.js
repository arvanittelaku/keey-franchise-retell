import dotenv from 'dotenv';
dotenv.config();

import { getContact } from '../services/ghl/contacts.js';
import { ghlApiRequest } from '../services/ghl/client.js';

const TEST_PHONE = process.env.TEST_PHONE || '+447946062791';

async function debugContactLookup() {
  console.log('🔍 Debugging Contact Lookup');
  console.log('='.repeat(80));
  console.log(`📞 Test Phone: ${TEST_PHONE}\n`);

  try {
    // Step 1: Get ALL contacts from GHL
    console.log('1️⃣ Fetching ALL contacts from GHL...');
    const response = await ghlApiRequest('GET', '/contacts/');
    
    if (!response || !response.contacts || response.contacts.length === 0) {
      console.log('   ❌ No contacts found in GHL database');
      return;
    }
    
    const contacts = response.contacts;
    console.log(`   ✅ Found ${contacts.length} contacts in GHL\n`);
    
    // Step 2: Show all phone numbers (first 10)
    console.log('2️⃣ Phone Numbers in GHL Database:');
    contacts.slice(0, 10).forEach((c, idx) => {
      const phone = c.phone || 'No phone';
      const name = c.firstName || c.name || 'No name';
      const id = c.id || 'No ID';
      console.log(`   ${idx + 1}. ${phone} - ${name} (ID: ${id})`);
    });
    if (contacts.length > 10) {
      console.log(`   ... and ${contacts.length - 10} more contacts\n`);
    } else {
      console.log('');
    }
    
    // Step 3: Try to find the test phone number
    console.log(`3️⃣ Searching for: ${TEST_PHONE}`);
    const normalizedTestPhone = TEST_PHONE.replace(/\s/g, '').replace(/^\+/, '');
    console.log(`   Normalized: ${normalizedTestPhone}\n`);
    
    let found = false;
    contacts.forEach((c, idx) => {
      if (!c.phone) return;
      
      const contactPhone = c.phone.replace(/\s/g, '').replace(/^\+/, '');
      const exactMatch = contactPhone === normalizedTestPhone;
      const withPlusMatch = c.phone === TEST_PHONE;
      const normalizedMatch = contactPhone === TEST_PHONE.replace(/\s/g, '');
      
      if (exactMatch || withPlusMatch || normalizedMatch) {
        found = true;
        console.log(`   ✅ MATCH FOUND!`);
        console.log(`      Contact ID: ${c.id}`);
        console.log(`      Name: ${c.firstName || c.name || 'No name'}`);
        console.log(`      Phone in DB: ${c.phone}`);
        console.log(`      Normalized DB: ${contactPhone}`);
        console.log(`      Test Phone: ${TEST_PHONE}`);
        console.log(`      Normalized Test: ${normalizedTestPhone}`);
        console.log(`      Match Type: ${exactMatch ? 'Exact' : withPlusMatch ? 'With Plus' : 'Normalized'}`);
        console.log('');
      }
    });
    
    if (!found) {
      console.log(`   ❌ Phone number ${TEST_PHONE} NOT FOUND in database`);
      console.log(`   💡 Possible reasons:`);
      console.log(`      1. Phone number format doesn't match`);
      console.log(`      2. Phone number stored differently in GHL`);
      console.log(`      3. Contact exists but with different phone number`);
      console.log('');
      
      // Step 4: Try different variations
      console.log('4️⃣ Trying Different Phone Number Variations:');
      const variations = [
        TEST_PHONE,
        TEST_PHONE.replace(/^\+/, ''),
        TEST_PHONE.replace(/\s/g, ''),
        TEST_PHONE.replace(/^\+/, '').replace(/\s/g, ''),
        '44' + TEST_PHONE.replace(/^\+44/, '').replace(/\s/g, ''),
        '0044' + TEST_PHONE.replace(/^\+44/, '').replace(/\s/g, ''),
      ];
      
      variations.forEach(variation => {
        const result = getContact({ phone: variation });
        if (result) {
          console.log(`   ✅ Found with variation: ${variation}`);
        }
      });
    }
    
    // Step 5: Test the getContact function
    console.log('\n5️⃣ Testing getContact Function:');
    const contact = await getContact({ phone: TEST_PHONE });
    if (contact) {
      console.log(`   ✅ getContact found contact: ${contact.id}`);
      console.log(`      Name: ${contact.firstName || contact.name}`);
      console.log(`      Phone: ${contact.phone}`);
    } else {
      console.log(`   ❌ getContact did NOT find contact`);
      console.log(`   💡 This means the phone number format doesn't match`);
    }
    
  } catch (error) {
    console.error('❌ Error:', error.message);
    if (error.response) {
      console.error('   Response:', error.response.data);
    }
  }
}

debugContactLookup();

