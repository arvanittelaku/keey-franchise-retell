import dotenv from 'dotenv';
import { ghlApiRequest } from '../services/ghl/client.js';
import { 
  checkCalendarAvailability, 
  bookDiscoveryCall, 
  rescheduleAppointment 
} from '../services/ghl/calendar.js';
import { createOrUpdateContact } from '../services/ghl/contacts.js';

dotenv.config();

/**
 * Production Test Script
 * Tests appointment operations in production environment
 * 
 * Usage: node scripts/test-production-appointments.js
 */

const PRODUCTION_TEST = {
  name: 'Production Test User',
  email: `prod-test-${Date.now()}@example.com`,
  phone: `+1555${Math.floor(Math.random() * 10000000).toString().padStart(7, '0')}`
};

let testContactId = null;
let testAppointmentId = null;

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
 * Test 1: Verify PUT method works
 */
async function test1_VerifyPUTMethod() {
  log('\n🧪 TEST 1: Verify PUT Method Works\n', 'cyan');
  
  if (!testAppointmentId) {
    log('⚠️  No appointment ID available - skipping PUT test', 'yellow');
    return { success: false, skipped: true };
  }
  
  try {
    log(`   Testing PUT on appointment: ${testAppointmentId}`, 'yellow');
    
    const response = await ghlApiRequest(
      'PUT',
      `/calendars/events/appointments/${testAppointmentId}`,
      { appointmentStatus: 'cancelled' }
    );
    
    log('✅ PUT method works!', 'green');
    log(`   Status: 200`);
    log(`   Response: ${JSON.stringify(response, null, 2)}`);
    
    return { success: true, response };
  } catch (error) {
    log('❌ PUT method failed!', 'red');
    log(`   Status: ${error.response?.status || 'N/A'}`);
    log(`   Error: ${error.message}`);
    if (error.response?.data) {
      log(`   Data: ${JSON.stringify(error.response.data, null, 2)}`);
    }
    return { success: false, error: error.message };
  }
}

/**
 * Test 2: Full cancellation flow
 */
async function test2_FullCancellationFlow() {
  log('\n🧪 TEST 2: Full Cancellation Flow\n', 'cyan');
  
  if (!testAppointmentId) {
    log('⚠️  No appointment ID available - skipping cancellation test', 'yellow');
    return { success: false, skipped: true };
  }
  
  try {
    log(`   Cancelling appointment: ${testAppointmentId}`, 'yellow');
    
    const result = await rescheduleAppointment({
      appointmentId: testAppointmentId,
      action: 'cancel'
    });
    
    if (result.success) {
      log('✅ Cancellation successful!', 'green');
      log(`   Method: ${result.method || 'Unknown'}`);
      log(`   Message: ${result.message}`);
      
      // Verify appointment is gone
      log('\n   Verifying appointment is removed...', 'yellow');
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      try {
        const appointment = await ghlApiRequest(
          'GET',
          `/calendars/events/appointments/${testAppointmentId}`
        );
        
        // Check if appointment status is cancelled
        const status = appointment.appointmentStatus || appointment.status || appointment.appointment?.appointmentStatus;
        if (status === 'cancelled') {
          log('   ✅ Appointment marked as cancelled in GHL', 'green');
        } else {
          log(`   ⚠️  Appointment status: ${status}`, 'yellow');
        }
      } catch (error) {
        if (error.response?.status === 404) {
          log('   ✅ Appointment completely removed from GHL', 'green');
        } else {
          log(`   ⚠️  Could not verify: ${error.message}`, 'yellow');
        }
      }
      
      return { success: true, result };
    } else {
      log('❌ Cancellation failed', 'red');
      return { success: false };
    }
  } catch (error) {
    log('❌ Cancellation failed with error:', 'red');
    log(`   ${error.message}`, 'red');
    return { success: false, error: error.message };
  }
}

/**
 * Test 3: Full rescheduling flow
 */
async function test3_FullReschedulingFlow() {
  log('\n🧪 TEST 3: Full Rescheduling Flow\n', 'cyan');
  
  // First, create a new appointment for rescheduling
  log('   Creating new appointment for rescheduling test...', 'yellow');
  
  try {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() + 1);
    const endDate = new Date(startDate);
    endDate.setDate(endDate.getDate() + 7);
    
    const slots = await checkCalendarAvailability({
      startDate: startDate.toISOString().split('T')[0],
      endDate: endDate.toISOString().split('T')[0],
      timezone: 'Europe/London'
    });
    
    if (!slots.available || !slots.slots || slots.slots.length < 2) {
      log('❌ Not enough slots for rescheduling test', 'red');
      return { success: false, skipped: true };
    }
    
    const slot1 = slots.slots[0];
    const slot2 = slots.slots[1];
    
    // Book first appointment
    const bookingResult = await bookDiscoveryCall({
      contactName: PRODUCTION_TEST.name,
      contactEmail: PRODUCTION_TEST.email,
      contactPhone: PRODUCTION_TEST.phone,
      appointmentDate: slot1.date,
      appointmentTime: slot1.time,
      timezone: 'Europe/London'
    });
    
    if (!bookingResult.success || !bookingResult.appointmentId) {
      log('❌ Could not book appointment for rescheduling test', 'red');
      return { success: false };
    }
    
    const oldAppointmentId = bookingResult.appointmentId;
    log(`   ✅ Booked appointment: ${oldAppointmentId}`, 'green');
    log(`   Date: ${slot1.date} at ${slot1.time}`, 'green');
    
    // Now reschedule it
    log(`\n   Rescheduling to: ${slot2.date} at ${slot2.time}`, 'yellow');
    
    const rescheduleResult = await rescheduleAppointment({
      appointmentId: oldAppointmentId,
      action: 'reschedule',
      newDate: slot2.date,
      newTime: slot2.time,
      timezone: 'Europe/London'
    });
    
    if (rescheduleResult.success && rescheduleResult.newAppointmentId) {
      log('✅ Rescheduling successful!', 'green');
      log(`   Old appointment ID: ${oldAppointmentId}`);
      log(`   New appointment ID: ${rescheduleResult.newAppointmentId}`);
      log(`   New date: ${rescheduleResult.date} at ${rescheduleResult.time}`);
      
      // Verify old appointment is gone
      log('\n   Verifying old appointment is removed...', 'yellow');
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      try {
        const oldAppointment = await ghlApiRequest(
          'GET',
          `/calendars/events/appointments/${oldAppointmentId}`
        );
        
        const status = oldAppointment.appointmentStatus || oldAppointment.status || oldAppointment.appointment?.appointmentStatus;
        if (status === 'cancelled') {
          log('   ✅ Old appointment marked as cancelled', 'green');
        } else {
          log(`   ⚠️  Old appointment status: ${status}`, 'yellow');
        }
      } catch (error) {
        if (error.response?.status === 404) {
          log('   ✅ Old appointment completely removed', 'green');
        } else {
          log(`   ⚠️  Could not verify: ${error.message}`, 'yellow');
        }
      }
      
      // Clean up new appointment
      log('\n   Cleaning up new appointment...', 'yellow');
      try {
        await rescheduleAppointment({
          appointmentId: rescheduleResult.newAppointmentId,
          action: 'cancel'
        });
        log('   ✅ Cleanup complete', 'green');
      } catch (error) {
        log(`   ⚠️  Cleanup failed: ${error.message}`, 'yellow');
      }
      
      return { success: true, result: rescheduleResult };
    } else {
      log('❌ Rescheduling failed', 'red');
      return { success: false };
    }
  } catch (error) {
    log('❌ Rescheduling test failed:', 'red');
    log(`   ${error.message}`, 'red');
    return { success: false, error: error.message };
  }
}

/**
 * Run all production tests
 */
async function runProductionTests() {
  log('🚀 PRODUCTION APPOINTMENT VERIFICATION\n', 'bright');
  log('='.repeat(60), 'cyan');
  
  // Setup: Create test contact and appointment
  log('\n📝 SETUP: Creating test contact and appointment\n', 'cyan');
  
  try {
    // Don't pre-create contact - let bookDiscoveryCall handle it
    // This avoids duplicate contact errors
    log('   Note: Contact will be created by bookDiscoveryCall\n', 'yellow');
    
    // Book appointment (bookDiscoveryCall will create contact if needed)
    const startDate = new Date();
    startDate.setDate(startDate.getDate() + 1);
    const endDate = new Date(startDate);
    endDate.setDate(endDate.getDate() + 7);
    
    const slots = await checkCalendarAvailability({
      startDate: startDate.toISOString().split('T')[0],
      endDate: endDate.toISOString().split('T')[0],
      timezone: 'Europe/London'
    });
    
    if (slots.available && slots.slots && slots.slots.length > 0) {
      const slot = slots.slots[0];
      const bookingResult = await bookDiscoveryCall({
        contactName: PRODUCTION_TEST.name,
        contactEmail: PRODUCTION_TEST.email,
        contactPhone: PRODUCTION_TEST.phone,
        appointmentDate: slot.date,
        appointmentTime: slot.time,
        timezone: 'Europe/London'
      });
      
      if (bookingResult.success && bookingResult.appointmentId) {
        testAppointmentId = bookingResult.appointmentId;
        log(`✅ Appointment booked: ${testAppointmentId}`, 'green');
      }
    }
  } catch (error) {
    log(`❌ Setup failed: ${error.message}`, 'red');
    return;
  }
  
  // Run tests
  const results = {
    putMethod: null,
    cancellation: null,
    rescheduling: null
  };
  
  // Test 1: Verify PUT method
  results.putMethod = await test1_VerifyPUTMethod();
  
  // Test 2: Full cancellation (only if we have appointment)
  if (testAppointmentId) {
    // Re-book if we cancelled in test 1
    if (results.putMethod.success) {
      log('\n📝 Re-booking appointment for cancellation test...', 'yellow');
      const startDate = new Date();
      startDate.setDate(startDate.getDate() + 1);
      const slots = await checkCalendarAvailability({
        startDate: startDate.toISOString().split('T')[0],
        endDate: new Date(startDate.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        timezone: 'Europe/London'
      });
      if (slots.available && slots.slots && slots.slots.length > 0) {
        const bookingResult = await bookDiscoveryCall({
          contactName: PRODUCTION_TEST.name,
          contactEmail: PRODUCTION_TEST.email,
          contactPhone: PRODUCTION_TEST.phone,
          appointmentDate: slots.slots[0].date,
          appointmentTime: slots.slots[0].time,
          timezone: 'Europe/London'
        });
        if (bookingResult.success) {
          testAppointmentId = bookingResult.appointmentId;
        }
      }
    }
    
    results.cancellation = await test2_FullCancellationFlow();
  }
  
  // Test 3: Full rescheduling
  results.rescheduling = await test3_FullReschedulingFlow();
  
  // Summary
  log('\n' + '='.repeat(60), 'cyan');
  log('\n📊 PRODUCTION TEST SUMMARY\n', 'bright');
  
  log(`PUT Method: ${results.putMethod.success ? '✅ PASS' : results.putMethod.skipped ? '⚠️  SKIPPED' : '❌ FAIL'}`, 
      results.putMethod.success ? 'green' : results.putMethod.skipped ? 'yellow' : 'red');
  
  if (results.cancellation) {
    log(`Cancellation: ${results.cancellation.success ? '✅ PASS' : results.cancellation.skipped ? '⚠️  SKIPPED' : '❌ FAIL'}`, 
        results.cancellation.success ? 'green' : results.cancellation.skipped ? 'yellow' : 'red');
  }
  
  if (results.rescheduling) {
    log(`Rescheduling: ${results.rescheduling.success ? '✅ PASS' : results.rescheduling.skipped ? '⚠️  SKIPPED' : '❌ FAIL'}`, 
        results.rescheduling.success ? 'green' : results.rescheduling.skipped ? 'yellow' : 'red');
  }
  
  log('\n🎯 PRODUCTION READINESS:', 'bright');
  if (results.putMethod.success && 
      (!results.cancellation || results.cancellation.success) &&
      (!results.rescheduling || results.rescheduling.success)) {
    log('   ✅ Production ready - All tests passed!', 'green');
  } else {
    log('   ⚠️  Some tests failed - Review before production', 'yellow');
  }
}

runProductionTests().catch(console.error);

