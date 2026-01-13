import dotenv from 'dotenv';
import { ghlApiRequest } from '../services/ghl/client.js';
import { getUpcomingAppointment } from '../services/callStatusHandler.js';

dotenv.config();

/**
 * Test if GHL API supports DELETE and PATCH for appointments
 */
async function testAppointmentDelete() {
  console.log('🧪 Testing GHL Appointment DELETE/PATCH Support\n');
  
  // Get a test appointment (you'll need to provide a contact ID with an appointment)
  const TEST_CONTACT_ID = process.env.TEST_CONTACT_ID;
  
  if (!TEST_CONTACT_ID) {
    console.log('⚠️  TEST_CONTACT_ID not set in .env');
    console.log('   To test, add TEST_CONTACT_ID=your_contact_id to .env');
    console.log('   Or we can find a contact with an appointment automatically...\n');
    
    // Try to find a contact with an appointment
    try {
      const contacts = await ghlApiRequest('GET', '/contacts/?limit=10');
      const contactsList = contacts.contacts || contacts.data || contacts || [];
      
      console.log(`📋 Checking ${contactsList.length} contacts for appointments...\n`);
      
      for (const contact of contactsList) {
        if (!contact.id) continue;
        
        try {
          const appointment = await getUpcomingAppointment(contact.id);
          if (appointment && appointment.id) {
            console.log(`✅ Found appointment for contact ${contact.id}:`);
            console.log(`   Appointment ID: ${appointment.id}`);
            console.log(`   Start Time: ${appointment.startTime || 'N/A'}\n`);
            
            await testDeleteAndPatch(appointment.id, contact.id);
            return;
          }
        } catch (error) {
          // Continue to next contact
        }
      }
      
      console.log('❌ No appointments found to test with');
      console.log('   Create a test appointment first, or set TEST_CONTACT_ID in .env');
    } catch (error) {
      console.error('❌ Error finding contacts:', error.message);
    }
    
    return;
  }
  
  // Use provided contact ID
  try {
    const appointment = await getUpcomingAppointment(TEST_CONTACT_ID);
    if (!appointment || !appointment.id) {
      console.log(`❌ No appointment found for contact ${TEST_CONTACT_ID}`);
      return;
    }
    
    console.log(`✅ Found appointment: ${appointment.id}`);
    await testDeleteAndPatch(appointment.id, TEST_CONTACT_ID);
  } catch (error) {
    console.error('❌ Error:', error.message);
  }
}

async function testDeleteAndPatch(appointmentId, contactId) {
  console.log(`\n🔍 Testing DELETE and PATCH for appointment ${appointmentId}\n`);
  
  // Test 1: Try PATCH first (safer - just marks as cancelled)
  console.log('📝 Test 1: PATCH (mark as cancelled)');
  try {
    const patchResponse = await ghlApiRequest(
      'PATCH',
      `/calendars/events/appointments/${appointmentId}`,
      { appointmentStatus: 'cancelled' }
    );
    console.log('✅ PATCH SUCCESS!');
    console.log('   Response:', JSON.stringify(patchResponse, null, 2));
    console.log('   ✅ You can use PATCH to cancel appointments\n');
    
    // Now test DELETE
    console.log('🗑️  Test 2: DELETE (remove appointment)');
    try {
      const deleteResponse = await ghlApiRequest(
        'DELETE',
        `/calendars/events/appointments/${appointmentId}`
      );
      console.log('✅ DELETE SUCCESS!');
      console.log('   Response:', JSON.stringify(deleteResponse, null, 2));
      console.log('   ✅ You can use DELETE to remove appointments\n');
      
      console.log('🎉 Both DELETE and PATCH work! Your API token supports full appointment management.');
    } catch (deleteError) {
      console.log('❌ DELETE FAILED');
      console.log('   Status:', deleteError.response?.status || 'N/A');
      console.log('   Error:', deleteError.message);
      console.log('   ⚠️  DELETE not supported, but PATCH works\n');
      
      console.log('💡 Solution: Use PATCH to mark as cancelled (appointment will be hidden in GHL)');
    }
  } catch (patchError) {
    console.log('❌ PATCH FAILED');
    console.log('   Status:', patchError.response?.status || 'N/A');
    console.log('   Error:', patchError.message);
    console.log('   ⚠️  PATCH not supported\n');
    
    // Try DELETE anyway
    console.log('🗑️  Test 2: DELETE (remove appointment)');
    try {
      const deleteResponse = await ghlApiRequest(
        'DELETE',
        `/calendars/events/appointments/${appointmentId}`
      );
      console.log('✅ DELETE SUCCESS!');
      console.log('   Response:', JSON.stringify(deleteResponse, null, 2));
      console.log('   ✅ You can use DELETE to remove appointments\n');
      
      console.log('💡 Solution: Use DELETE to remove appointments');
    } catch (deleteError) {
      console.log('❌ DELETE ALSO FAILED');
      console.log('   Status:', deleteError.response?.status || 'N/A');
      console.log('   Error:', deleteError.message);
      console.log('   ⚠️  Neither DELETE nor PATCH supported\n');
      
      console.log('🚨 PROBLEM: GHL API token does not support appointment deletion');
      console.log('   Options:');
      console.log('   1. Upgrade GHL API access');
      console.log('   2. Use GHL webhooks to sync status');
      console.log('   3. Manual cleanup required');
    }
  }
}

// Run the test
testAppointmentDelete().catch(console.error);

