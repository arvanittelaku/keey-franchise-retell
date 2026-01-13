import dotenv from 'dotenv';
import { 
  checkCalendarAvailability, 
  bookDiscoveryCall, 
  rescheduleAppointment 
} from '../services/ghl/calendar.js';
import { createOrUpdateContact } from '../services/ghl/contacts.js';
import { getUpcomingAppointment } from '../services/callStatusHandler.js';

dotenv.config();

// Test configuration
const TEST_CONTACT = {
  name: 'Test User',
  email: `test-${Date.now()}@example.com`,
  phone: `+1555${Math.floor(Math.random() * 10000000).toString().padStart(7, '0')}`
};

let createdContactId = null;
let createdAppointmentId = null;
let testSlots = null;

/**
 * Color logging
 */
function log(message, color = 'reset') {
  const colors = {
    reset: '\x1b[0m',
    bright: '\x1b[1m',
    red: '\x1b[31m',
    green: '\x1b[32m',
    yellow: '\x1b[33m',
    blue: '\x1b[34m',
    magenta: '\x1b[35m',
    cyan: '\x1b[36m'
  };
  console.log(`${colors[color]}${message}${colors.reset}`);
}

/**
 * Test 1: Create test contact
 */
async function test1_CreateContact() {
  log('\n📝 TEST 1: Create Test Contact\n', 'cyan');
  
  try {
    const contact = await createOrUpdateContact({
      name: TEST_CONTACT.name,
      email: TEST_CONTACT.email,
      phone: TEST_CONTACT.phone
    });
    
    createdContactId = contact.id || contact.contact?.id;
    
    if (createdContactId) {
      log(`✅ Contact created: ${createdContactId}`, 'green');
      log(`   Name: ${TEST_CONTACT.name}`);
      log(`   Email: ${TEST_CONTACT.email}`);
      log(`   Phone: ${TEST_CONTACT.phone}`);
      return { success: true, contactId: createdContactId };
    } else {
      log('❌ Contact creation failed: No ID returned', 'red');
      return { success: false };
    }
  } catch (error) {
    log(`❌ Contact creation failed: ${error.message}`, 'red');
    return { success: false, error: error.message };
  }
}

/**
 * Test 2: Check calendar availability
 */
async function test2_CheckAvailability() {
  log('\n📅 TEST 2: Check Calendar Availability\n', 'cyan');
  
  try {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() + 1); // Tomorrow
    const endDate = new Date(startDate);
    endDate.setDate(endDate.getDate() + 7); // 7 days ahead
    
    const result = await checkCalendarAvailability({
      startDate: startDate.toISOString().split('T')[0],
      endDate: endDate.toISOString().split('T')[0],
      timezone: 'Europe/London'
    });
    
    if (result.available && result.slots && result.slots.length > 0) {
      testSlots = result.slots;
      log(`✅ Found ${result.slots.length} available slots`, 'green');
      log(`   First slot: ${result.slots[0].date} at ${result.slots[0].time}`);
      return { success: true, slots: result.slots };
    } else {
      log('❌ No available slots found', 'red');
      return { success: false };
    }
  } catch (error) {
    log(`❌ Calendar check failed: ${error.message}`, 'red');
    return { success: false, error: error.message };
  }
}

/**
 * Test 3: Book appointment
 */
async function test3_BookAppointment() {
  log('\n📆 TEST 3: Book Appointment\n', 'cyan');
  
  if (!testSlots || testSlots.length === 0) {
    log('❌ No slots available for booking', 'red');
    return { success: false };
  }
  
  try {
    const slot = testSlots[0];
    const result = await bookDiscoveryCall({
      contactName: TEST_CONTACT.name,
      contactEmail: TEST_CONTACT.email,
      contactPhone: TEST_CONTACT.phone,
      appointmentDate: slot.date,
      appointmentTime: slot.time,
      timezone: 'Europe/London'
    });
    
    if (result.success && result.appointmentId) {
      createdAppointmentId = result.appointmentId;
      log(`✅ Appointment booked: ${createdAppointmentId}`, 'green');
      log(`   Date: ${slot.date} at ${slot.time}`);
      log(`   Confirmation: ${result.confirmationNumber || 'N/A'}`);
      return { success: true, appointmentId: createdAppointmentId };
    } else {
      log('❌ Appointment booking failed: No appointment ID returned', 'red');
      return { success: false };
    }
  } catch (error) {
    log(`❌ Appointment booking failed: ${error.message}`, 'red');
    return { success: false, error: error.message };
  }
}

/**
 * Test 4: Verify appointment exists
 */
async function test4_VerifyAppointmentExists() {
  log('\n🔍 TEST 4: Verify Appointment Exists\n', 'cyan');
  
  if (!createdContactId) {
    log('❌ No contact ID available', 'red');
    return { success: false };
  }
  
  try {
    const appointment = await getUpcomingAppointment(createdContactId);
    
    if (appointment && appointment.id) {
      log(`✅ Appointment found: ${appointment.id}`, 'green');
      log(`   Start Time: ${appointment.startTime || 'N/A'}`);
      log(`   Status: ${appointment.appointmentStatus || 'N/A'}`);
      
      // Update createdAppointmentId if we got it from API
      if (!createdAppointmentId) {
        createdAppointmentId = appointment.id;
      }
      
      return { success: true, appointment };
    } else {
      log('❌ Appointment not found', 'red');
      return { success: false };
    }
  } catch (error) {
    log(`❌ Error verifying appointment: ${error.message}`, 'red');
    return { success: false, error: error.message };
  }
}

/**
 * Test 5: Cancel appointment (DELETE/PATCH test)
 */
async function test5_CancelAppointment() {
  log('\n❌ TEST 5: Cancel Appointment (DELETE/PATCH Test)\n', 'cyan');
  
  if (!createdAppointmentId) {
    log('❌ No appointment ID available', 'red');
    return { success: false };
  }
  
  log(`   Attempting to cancel appointment: ${createdAppointmentId}`, 'yellow');
  log('   This will test DELETE first, then PATCH if DELETE fails...\n', 'yellow');
  
  try {
    const result = await rescheduleAppointment({
      appointmentId: createdAppointmentId,
      action: 'cancel'
    });
    
    if (result.success) {
      log(`✅ Appointment cancelled successfully!`, 'green');
      log(`   Method: ${result.method || 'Unknown'}`);
      log(`   Message: ${result.message}`);
      
      // Verify appointment is gone
      log('\n   Verifying appointment is removed...', 'yellow');
      await new Promise(resolve => setTimeout(resolve, 2000)); // Wait 2 seconds
      
      const appointment = await getUpcomingAppointment(createdContactId);
      if (!appointment || appointment.id !== createdAppointmentId) {
        log('   ✅ Appointment successfully removed from calendar!', 'green');
      } else {
        log('   ⚠️  Appointment still exists (may be marked as cancelled)', 'yellow');
        log(`      Status: ${appointment.appointmentStatus || 'N/A'}`);
      }
      
      return { success: true, result };
    } else {
      log('❌ Appointment cancellation failed', 'red');
      return { success: false };
    }
  } catch (error) {
    log(`❌ Appointment cancellation FAILED with error:`, 'red');
    log(`   ${error.message}`, 'red');
    log('\n   This means DELETE and PATCH both failed.', 'yellow');
    log('   Your GHL API token may not support appointment deletion.', 'yellow');
    log('   Check your GHL API permissions or upgrade your plan.', 'yellow');
    return { success: false, error: error.message };
  }
}

/**
 * Test 6: Book new appointment for rescheduling test
 */
async function test6_BookNewAppointment() {
  log('\n📆 TEST 6: Book New Appointment (For Rescheduling Test)\n', 'cyan');
  
  if (!testSlots || testSlots.length < 2) {
    log('❌ Need at least 2 slots for rescheduling test', 'red');
    return { success: false };
  }
  
  try {
    const slot = testSlots[1]; // Use second slot
    const result = await bookDiscoveryCall({
      contactName: TEST_CONTACT.name,
      contactEmail: TEST_CONTACT.email,
      contactPhone: TEST_CONTACT.phone,
      appointmentDate: slot.date,
      appointmentTime: slot.time,
      timezone: 'Europe/London'
    });
    
    if (result.success && result.appointmentId) {
      createdAppointmentId = result.appointmentId;
      log(`✅ New appointment booked: ${createdAppointmentId}`, 'green');
      log(`   Date: ${slot.date} at ${slot.time}`);
      return { success: true, appointmentId: createdAppointmentId };
    } else {
      log('❌ Appointment booking failed', 'red');
      return { success: false };
    }
  } catch (error) {
    log(`❌ Appointment booking failed: ${error.message}`, 'red');
    return { success: false, error: error.message };
  }
}

/**
 * Test 7: Reschedule appointment (DELETE old, create new)
 */
async function test7_RescheduleAppointment() {
  log('\n🔄 TEST 7: Reschedule Appointment (DELETE Old, Create New)\n', 'cyan');
  
  if (!createdAppointmentId) {
    log('❌ No appointment ID available', 'red');
    return { success: false };
  }
  
  if (!testSlots || testSlots.length < 3) {
    log('❌ Need at least 3 slots for rescheduling test', 'red');
    return { success: false };
  }
  
  const oldAppointmentId = createdAppointmentId;
  const newSlot = testSlots[2]; // Use third slot
  
  log(`   Old appointment: ${oldAppointmentId}`, 'yellow');
  log(`   New date/time: ${newSlot.date} at ${newSlot.time}`, 'yellow');
  log('   This will test DELETE old appointment, then create new one...\n', 'yellow');
  
  try {
    const result = await rescheduleAppointment({
      appointmentId: oldAppointmentId,
      action: 'reschedule',
      newDate: newSlot.date,
      newTime: newSlot.time,
      timezone: 'Europe/London'
    });
    
    if (result.success && result.newAppointmentId) {
      log(`✅ Appointment rescheduled successfully!`, 'green');
      log(`   Old appointment ID: ${oldAppointmentId}`);
      log(`   New appointment ID: ${result.newAppointmentId}`);
      log(`   New date: ${result.date} at ${result.time}`);
      
      // Verify old appointment is gone
      log('\n   Verifying old appointment is removed...', 'yellow');
      await new Promise(resolve => setTimeout(resolve, 2000)); // Wait 2 seconds
      
      const oldAppointment = await getUpcomingAppointment(createdContactId);
      if (oldAppointment && oldAppointment.id === oldAppointmentId) {
        log('   ⚠️  Old appointment still exists (may be marked as cancelled)', 'yellow');
        log(`      Status: ${oldAppointment.appointmentStatus || 'N/A'}`);
      } else {
        log('   ✅ Old appointment successfully removed!', 'green');
      }
      
      // Verify new appointment exists
      log('\n   Verifying new appointment exists...', 'yellow');
      const newAppointment = await getUpcomingAppointment(createdContactId);
      if (newAppointment && newAppointment.id === result.newAppointmentId) {
        log(`   ✅ New appointment confirmed: ${result.newAppointmentId}`, 'green');
      } else {
        log('   ⚠️  New appointment not found yet (may need a moment)', 'yellow');
      }
      
      createdAppointmentId = result.newAppointmentId; // Update for cleanup
      return { success: true, result };
    } else {
      log('❌ Appointment rescheduling failed', 'red');
      return { success: false };
    }
  } catch (error) {
    log(`❌ Appointment rescheduling FAILED with error:`, 'red');
    log(`   ${error.message}`, 'red');
    log('\n   This means the old appointment could not be cancelled.', 'yellow');
    log('   Your GHL API token may not support appointment deletion.', 'yellow');
    log('   Check your GHL API permissions or upgrade your plan.', 'yellow');
    return { success: false, error: error.message };
  }
}

/**
 * Cleanup: Cancel final appointment
 */
async function cleanup() {
  log('\n🧹 CLEANUP: Cancelling Final Appointment\n', 'cyan');
  
  if (!createdAppointmentId) {
    log('⚠️  No appointment to clean up', 'yellow');
    return;
  }
  
  try {
    await rescheduleAppointment({
      appointmentId: createdAppointmentId,
      action: 'cancel'
    });
    log('✅ Cleanup complete', 'green');
  } catch (error) {
    log(`⚠️  Cleanup failed: ${error.message}`, 'yellow');
    log('   You may need to manually cancel the appointment in GHL', 'yellow');
  }
}

/**
 * Run all tests
 */
async function runAllTests() {
  log('🧪 APPOINTMENT CANCELLATION & RESCHEDULING TEST SUITE\n', 'bright');
  log('='.repeat(60), 'cyan');
  
  const results = {
    createContact: null,
    checkAvailability: null,
    bookAppointment: null,
    verifyAppointment: null,
    cancelAppointment: null,
    bookNewAppointment: null,
    rescheduleAppointment: null
  };
  
  try {
    // Test 1: Create contact
    results.createContact = await test1_CreateContact();
    if (!results.createContact.success) {
      log('\n❌ Cannot continue without a contact', 'red');
      return;
    }
    
    // Test 2: Check availability
    results.checkAvailability = await test2_CheckAvailability();
    if (!results.checkAvailability.success) {
      log('\n❌ Cannot continue without available slots', 'red');
      return;
    }
    
    // Test 3: Book appointment
    results.bookAppointment = await test3_BookAppointment();
    if (!results.bookAppointment.success) {
      log('\n❌ Cannot continue without an appointment', 'red');
      return;
    }
    
    // Test 4: Verify appointment exists
    results.verifyAppointment = await test4_VerifyAppointmentExists();
    
    // Test 5: Cancel appointment (CRITICAL TEST)
    results.cancelAppointment = await test5_CancelAppointment();
    
    // Test 6: Book new appointment for rescheduling
    results.bookNewAppointment = await test6_BookNewAppointment();
    if (!results.bookNewAppointment.success) {
      log('\n⚠️  Skipping rescheduling test (could not book new appointment)', 'yellow');
    } else {
      // Test 7: Reschedule appointment (CRITICAL TEST)
      results.rescheduleAppointment = await test7_RescheduleAppointment();
    }
    
    // Cleanup
    await cleanup();
    
    // Summary
    log('\n' + '='.repeat(60), 'cyan');
    log('\n📊 TEST SUMMARY\n', 'bright');
    
    log(`Create Contact: ${results.createContact.success ? '✅ PASS' : '❌ FAIL'}`, 
        results.createContact.success ? 'green' : 'red');
    log(`Check Availability: ${results.checkAvailability.success ? '✅ PASS' : '❌ FAIL'}`, 
        results.checkAvailability.success ? 'green' : 'red');
    log(`Book Appointment: ${results.bookAppointment.success ? '✅ PASS' : '❌ FAIL'}`, 
        results.bookAppointment.success ? 'green' : 'red');
    log(`Verify Appointment: ${results.verifyAppointment.success ? '✅ PASS' : '❌ FAIL'}`, 
        results.verifyAppointment.success ? 'green' : 'red');
    log(`Cancel Appointment: ${results.cancelAppointment.success ? '✅ PASS' : '❌ FAIL'}`, 
        results.cancelAppointment.success ? 'green' : 'red');
    
    if (results.bookNewAppointment) {
      log(`Book New Appointment: ${results.bookNewAppointment.success ? '✅ PASS' : '❌ FAIL'}`, 
          results.bookNewAppointment.success ? 'green' : 'red');
    }
    
    if (results.rescheduleAppointment) {
      log(`Reschedule Appointment: ${results.rescheduleAppointment.success ? '✅ PASS' : '❌ FAIL'}`, 
          results.rescheduleAppointment.success ? 'green' : 'red');
    }
    
    // Critical tests
    log('\n🎯 CRITICAL TESTS:', 'bright');
    if (results.cancelAppointment.success) {
      log('   ✅ Cancellation works - Appointments can be removed!', 'green');
    } else {
      log('   ❌ Cancellation FAILED - Check GHL API permissions!', 'red');
    }
    
    if (results.rescheduleAppointment && results.rescheduleAppointment.success) {
      log('   ✅ Rescheduling works - Old appointments are removed!', 'green');
    } else if (results.rescheduleAppointment) {
      log('   ❌ Rescheduling FAILED - Check GHL API permissions!', 'red');
    }
    
  } catch (error) {
    log(`\n❌ Test suite error: ${error.message}`, 'red');
    console.error(error);
  }
}

// Run tests
runAllTests().catch(console.error);

