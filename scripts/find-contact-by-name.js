import dotenv from 'dotenv';
dotenv.config();

import { ghlApiRequest } from '../services/ghl/client.js';

async function findContactByName() {
  console.log('🔍 Finding Contact by Name');
  console.log('='.repeat(80));
  
  try {
    const response = await ghlApiRequest('GET', '/contacts/');
    
    if (!response || !response.contacts || response.contacts.length === 0) {
      console.log('❌ No contacts found');
      return;
    }
    
    const contacts = response.contacts;
    console.log(`📋 Found ${contacts.length} contacts\n`);
    
    // Show ALL contacts with their phone numbers
    console.log('📞 ALL CONTACTS IN GHL:');
    console.log('='.repeat(80));
    contacts.forEach((c, idx) => {
      const name = `${c.firstName || ''} ${c.lastName || ''}`.trim() || c.name || 'No name';
      const phone = c.phone || 'No phone';
      const email = c.email || 'No email';
      const id = c.id || 'No ID';
      console.log(`${idx + 1}. ${name}`);
      console.log(`   Phone: ${phone}`);
      console.log(`   Email: ${email}`);
      console.log(`   ID: ${id}`);
      console.log('');
    });
    
    // Check for contacts with appointments
    console.log('\n📅 Checking for contacts with appointments...');
    for (const contact of contacts.slice(0, 5)) {
      if (!contact.id) continue;
      try {
        // Try to get appointments for this contact
        const appointments = await ghlApiRequest('GET', `/contacts/${contact.id}/appointments`);
        if (appointments && appointments.appointments && appointments.appointments.length > 0) {
          console.log(`✅ ${contact.firstName || contact.name} (${contact.phone}) has ${appointments.appointments.length} appointment(s)`);
        }
      } catch (error) {
        // No appointments or can't fetch
      }
    }
    
  } catch (error) {
    console.error('❌ Error:', error.message);
  }
}

findContactByName();

