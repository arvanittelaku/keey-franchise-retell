import dotenv from 'dotenv';
import { ghlApiRequest } from '../services/ghl/client.js';

dotenv.config();

/**
 * Test different GHL API endpoints for appointment cancellation
 */
async function testAppointmentEndpoints() {
  console.log('🧪 Testing GHL Appointment Endpoints\n');
  
  // Use the appointment ID from the test
  const APPOINTMENT_ID = 'AvGvtbHnMYKLzXBGO0an'; // From your test results
  
  console.log(`Testing with appointment ID: ${APPOINTMENT_ID}\n`);
  
  // Test 1: Try PUT instead of PATCH
  console.log('📝 TEST 1: PUT /calendars/events/appointments/{id} (update status)\n');
  try {
    const putResponse = await ghlApiRequest(
      'PUT',
      `/calendars/events/appointments/${APPOINTMENT_ID}`,
      { appointmentStatus: 'cancelled' }
    );
    console.log('✅ PUT SUCCESS!');
    console.log('   Response:', JSON.stringify(putResponse, null, 2));
  } catch (error) {
    console.log('❌ PUT FAILED');
    console.log('   Status:', error.response?.status || 'N/A');
    console.log('   Error:', error.message);
    if (error.response?.data) {
      console.log('   Data:', JSON.stringify(error.response.data, null, 2));
    }
  }
  
  console.log('\n');
  
  // Test 2: Try different endpoint structure
  console.log('📝 TEST 2: PUT /calendars/appointments/{id} (alternative endpoint)\n');
  try {
    const putResponse2 = await ghlApiRequest(
      'PUT',
      `/calendars/appointments/${APPOINTMENT_ID}`,
      { appointmentStatus: 'cancelled' }
    );
    console.log('✅ PUT SUCCESS (alternative endpoint)!');
    console.log('   Response:', JSON.stringify(putResponse2, null, 2));
  } catch (error) {
    console.log('❌ PUT FAILED (alternative endpoint)');
    console.log('   Status:', error.response?.status || 'N/A');
    console.log('   Error:', error.message);
    if (error.response?.data) {
      console.log('   Data:', JSON.stringify(error.response.data, null, 2));
    }
  }
  
  console.log('\n');
  
  // Test 3: Try POST to cancel endpoint
  console.log('📝 TEST 3: POST /calendars/events/appointments/{id}/cancel\n');
  try {
    const postResponse = await ghlApiRequest(
      'POST',
      `/calendars/events/appointments/${APPOINTMENT_ID}/cancel`,
      {}
    );
    console.log('✅ POST /cancel SUCCESS!');
    console.log('   Response:', JSON.stringify(postResponse, null, 2));
  } catch (error) {
    console.log('❌ POST /cancel FAILED');
    console.log('   Status:', error.response?.status || 'N/A');
    console.log('   Error:', error.message);
    if (error.response?.data) {
      console.log('   Data:', JSON.stringify(error.response.data, null, 2));
    }
  }
  
  console.log('\n');
  
  // Test 4: Try PUT with status field
  console.log('📝 TEST 4: PUT /calendars/events/appointments/{id} (with status field)\n');
  try {
    const putResponse3 = await ghlApiRequest(
      'PUT',
      `/calendars/events/appointments/${APPOINTMENT_ID}`,
      { status: 'cancelled' }
    );
    console.log('✅ PUT SUCCESS (with status field)!');
    console.log('   Response:', JSON.stringify(putResponse3, null, 2));
  } catch (error) {
    console.log('❌ PUT FAILED (with status field)');
    console.log('   Status:', error.response?.status || 'N/A');
    console.log('   Error:', error.message);
    if (error.response?.data) {
      console.log('   Data:', JSON.stringify(error.response.data, null, 2));
    }
  }
  
  console.log('\n');
  
  // Test 5: Get appointment first to see structure
  console.log('📝 TEST 5: GET /calendars/events/appointments/{id} (check structure)\n');
  try {
    const getResponse = await ghlApiRequest(
      'GET',
      `/calendars/events/appointments/${APPOINTMENT_ID}`
    );
    console.log('✅ GET SUCCESS!');
    console.log('   Appointment structure:', JSON.stringify(getResponse, null, 2));
    console.log('\n   Fields to check:');
    console.log('   - appointmentStatus:', getResponse.appointmentStatus || getResponse.appointment?.appointmentStatus || 'N/A');
    console.log('   - status:', getResponse.status || getResponse.appointment?.status || 'N/A');
  } catch (error) {
    console.log('❌ GET FAILED');
    console.log('   Status:', error.response?.status || 'N/A');
    console.log('   Error:', error.message);
  }
}

testAppointmentEndpoints().catch(console.error);

