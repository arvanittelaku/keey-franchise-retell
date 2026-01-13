import dotenv from 'dotenv';
import { bookDiscoveryCall, checkCalendarAvailability } from '../services/ghl/calendar.js';
import { createOrUpdateContact } from '../services/ghl/contacts.js';
import { ghlApiRequest } from '../services/ghl/client.js';

dotenv.config();

const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m'
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

async function testRealBooking() {
  console.clear();
  log('\n🧪 REAL APPOINTMENT BOOKING TEST', 'cyan');
  log('This will create a real contact and book a real appointment\n', 'yellow');

  try {
    // Step 1: Check calendar availability
    log('\n📅 Step 1: Checking calendar availability...', 'blue');
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const nextWeek = new Date();
    nextWeek.setDate(nextWeek.getDate() + 7);

    const availability = await checkCalendarAvailability({
      startDate: tomorrow.toISOString().split('T')[0],
      endDate: nextWeek.toISOString().split('T')[0],
      timezone: 'Europe/London'
    });

    if (!availability.available || availability.slots.length === 0) {
      log('⚠️  No available slots found. This might be why no appointments are being created.', 'yellow');
      log('   Make sure your calendar has available time slots configured.', 'yellow');
      return;
    }

    log(`✅ Found ${availability.slots.length} available slots`, 'green');
    log(`   First available: ${availability.slots[0].date} at ${availability.slots[0].time}`, 'green');

    // Step 2: Create a unique test contact
    log('\n👤 Step 2: Creating test contact...', 'blue');
    const timestamp = Date.now();
    const testPhone = `+44${Math.floor(1000000000 + Math.random() * 9000000000)}`;
    const testEmail = `test-booking-${timestamp}@keey-test.com`;

    let contact;
    try {
      contact = await createOrUpdateContact({
        name: `Test Booking ${timestamp}`,
        email: testEmail,
        phone: testPhone,
        callSource: 'Real Booking Test'
      });
      log(`✅ Contact created: ${contact.id}`, 'green');
      log(`   Name: ${contact.firstName} ${contact.lastName}`, 'green');
      log(`   Email: ${testEmail}`, 'green');
      log(`   Phone: ${testPhone}`, 'green');
    } catch (error) {
      log(`❌ Failed to create contact: ${error.message}`, 'red');
      if (error.message.includes('duplicated')) {
        log('   GHL is preventing duplicate contacts. Try with a different email/phone.', 'yellow');
      }
      return;
    }

    // Step 3: Book appointment using first available slot
    log('\n📞 Step 3: Booking appointment...', 'blue');
    const firstSlot = availability.slots[0];
    
    try {
      // Use the contact we just created - pass the contact ID if available
      const bookingParams = {
        contactName: `${contact.firstName} ${contact.lastName}`,
        contactEmail: testEmail,
        contactPhone: testPhone,
        appointmentDate: firstSlot.date,
        appointmentTime: firstSlot.time,
        timezone: 'Europe/London'
      };
      
      // If we have a contact ID, add it to skip duplicate creation
      if (contact.id) {
        bookingParams.contactId = contact.id;
      }
      
      const bookingResult = await bookDiscoveryCall(bookingParams);

      if (bookingResult.success && bookingResult.appointmentId) {
        log(`✅ APPOINTMENT BOOKED SUCCESSFULLY!`, 'green');
        log(`   Appointment ID: ${bookingResult.appointmentId}`, 'green');
        log(`   Date: ${bookingResult.date}`, 'green');
        log(`   Time: ${bookingResult.time}`, 'green');
        log(`   Timezone: ${bookingResult.timezone}`, 'green');
        log(`\n📋 Check your GHL calendar for:`, 'cyan');
        log(`   - Date: ${bookingResult.date}`, 'cyan');
        log(`   - Time: ${bookingResult.time}`, 'cyan');
        log(`   - Contact: ${contact.firstName} ${contact.lastName}`, 'cyan');
      } else {
        log(`❌ Booking failed: No appointment ID returned`, 'red');
        log(`   Result: ${JSON.stringify(bookingResult, null, 2)}`, 'yellow');
      }
    } catch (error) {
      log(`❌ Failed to book appointment: ${error.message}`, 'red');
      console.error('Full error:', error);
    }

    // Step 4: Verify appointment exists in GHL
    log('\n🔍 Step 4: Verifying appointment in GHL...', 'blue');
    try {
      // Correct endpoint: GET /contacts/{contactId}/appointments
      const appointmentsResponse = await ghlApiRequest(
        'GET',
        `/contacts/${contact.id}/appointments`
      );

      // Handle different response formats
      const appointments = appointmentsResponse.appointments || appointmentsResponse.data || appointmentsResponse || [];
      const appointmentsArray = Array.isArray(appointments) ? appointments : [];

      if (appointmentsArray.length > 0) {
        const latestAppointment = appointmentsArray
          .sort((a, b) => {
            const aTime = typeof a.startTime === 'string' ? new Date(a.startTime).getTime() : a.startTime;
            const bTime = typeof b.startTime === 'string' ? new Date(b.startTime).getTime() : b.startTime;
            return bTime - aTime;
          })[0];
        
        log(`✅ Found appointment in GHL:`, 'green');
        log(`   Appointment ID: ${latestAppointment.id}`, 'green');
        const startTime = typeof latestAppointment.startTime === 'string' 
          ? new Date(latestAppointment.startTime) 
          : new Date(latestAppointment.startTime);
        log(`   Start Time: ${startTime.toLocaleString()}`, 'green');
        log(`   Title: ${latestAppointment.title || 'N/A'}`, 'green');
      } else {
        log(`⚠️  No appointments found for this contact in GHL`, 'yellow');
        log(`   This might be a sync delay. Check your calendar manually.`, 'yellow');
      }
    } catch (error) {
      log(`⚠️  Could not verify appointment: ${error.message}`, 'yellow');
      log(`   Check your calendar manually to confirm.`, 'yellow');
    }

    log('\n✅ Test completed!', 'green');
    log('   Check your GHL calendar to see if the appointment appears.\n', 'cyan');

  } catch (error) {
    log(`\n❌ Test failed with error: ${error.message}`, 'red');
    console.error('Full error:', error);
  }
}

testRealBooking();

