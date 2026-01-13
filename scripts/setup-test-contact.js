import dotenv from 'dotenv';
import { createOrUpdateContact, getContact } from '../services/ghl/contacts.js';
import { bookDiscoveryCall } from '../services/ghl/calendar.js';
import { DateTime } from 'luxon';

dotenv.config();

const TEST_PHONE = process.env.TEST_PHONE || '+447123456789';
const TEST_EMAIL = process.env.TEST_EMAIL || 'test@example.com';
const TEST_NAME = process.env.TEST_NAME || 'Test Contact';

async function setupTestContact() {
  console.log('🔧 Setting up test contact for verification...\n');

  try {
    // Step 1: Check if contact exists first
    console.log('📝 Checking for existing contact...');
    let contact = await getContact({ phone: TEST_PHONE, email: TEST_EMAIL });
    
    if (contact && contact.id) {
      console.log(`✅ Found existing contact: ${contact.id}`);
      console.log(`   Name: ${contact.firstName || ''} ${contact.lastName || ''}`);
      console.log(`   Phone: ${contact.phone}`);
      console.log(`   Email: ${contact.email || 'N/A'}\n`);
    } else {
      // Create new contact
      console.log('📝 Creating new test contact...');
      contact = await createOrUpdateContact({
        name: TEST_NAME,
        email: TEST_EMAIL,
        phone: TEST_PHONE,
        callSource: 'Test Setup'
      });

      console.log(`✅ Contact created: ${contact.id}`);
      console.log(`   Name: ${TEST_NAME}`);
      console.log(`   Phone: ${TEST_PHONE}`);
      console.log(`   Email: ${TEST_EMAIL}\n`);
    }

    // Step 2: Create a test appointment (1 hour from now)
    console.log('📅 Creating test appointment (1 hour from now)...');
    const appointmentTime = DateTime.now().plus({ hours: 1 });
    
    const contactName = contact.firstName && contact.lastName 
      ? `${contact.firstName} ${contact.lastName}`.trim()
      : TEST_NAME;
    const contactEmail = contact.email || TEST_EMAIL;
    const contactPhone = contact.phone || TEST_PHONE;
    
    const appointment = await bookDiscoveryCall({
      contactName: contactName,
      contactEmail: contactEmail,
      contactPhone: contactPhone,
      appointmentDate: appointmentTime.toFormat('yyyy-MM-dd'),
      appointmentTime: appointmentTime.toFormat('HH:mm'),
      timezone: 'Europe/London'
    });

    console.log(`✅ Appointment created: ${appointment.appointmentId || appointment.id}`);
    console.log(`   Date: ${appointmentTime.toFormat('yyyy-MM-dd HH:mm')}\n`);
    
    console.log('📋 Test Contact Details:');
    console.log(`   Contact ID: ${contact.id}`);
    console.log(`   Phone: ${contactPhone}`);
    console.log(`   Email: ${contactEmail}`);
    console.log(`   Name: ${contactName}\n`);
    
    console.log('💡 To use this contact in tests, set in .env:');
    console.log(`   TEST_PHONE=${contactPhone}`);
    console.log(`   TEST_EMAIL=${contactEmail}`);
    console.log(`   TEST_NAME="${contactName}"\n`);

    console.log('✅ Test contact setup complete!');
    console.log('\n📋 You can now run:');
    console.log('   node scripts/test-confirmation-with-verification.js\n');

  } catch (error) {
    console.error('❌ Error setting up test contact:', error.message);
    if (error.response) {
      console.error('   Response:', error.response.data);
    }
    process.exit(1);
  }
}

setupTestContact();

