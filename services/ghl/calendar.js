import { DateTime } from 'luxon';
import { ghlApiRequest } from './client.js';
import { createOrUpdateContact } from './contacts.js';
// SMS functions removed - GHL workflows handle SMS automatically when confirmation_status updates
// import { sendCancellationSMS, sendReschedulingSMS } from '../sms.js';

// Helper function to get calendar ID (reads dynamically, not at module load time)
function getCalendarId() {
  const calendarId = process.env.GHL_CALENDAR_ID;
  if (!calendarId) {
    throw new Error('GHL_CALENDAR_ID is not configured. Please set it in your .env file.');
  }
  return calendarId;
}

export async function checkCalendarAvailability(params) {
  let {
    startDate,
    endDate,
    calendarTimezone = 'Europe/London',
    userTimezone
  } = params;

  if (!userTimezone) {
    // If userTimezone not provided, default to calendar timezone (backward compatibility)
    userTimezone = calendarTimezone;
    console.log(`⚠️  userTimezone not provided, defaulting to calendar timezone: ${userTimezone}`);
  }

  const CALENDAR_ID = getCalendarId();

  // ---------- DATE NORMALIZATION (using Luxon) ----------
  const today = DateTime.now().setZone(calendarTimezone).startOf('day');

  // Helper function to parse day names (monday, tuesday, etc.)
  function parseDayName(dayName, referenceDate = today) {
    const dayNames = {
      'monday': 1,
      'tuesday': 2,
      'wednesday': 3,
      'thursday': 4,
      'friday': 5,
      'saturday': 6,
      'sunday': 7,
      'mon': 1,
      'tue': 2,
      'wed': 3,
      'thu': 4,
      'fri': 5,
      'sat': 6,
      'sun': 7
    };
    const normalized = String(dayName).toLowerCase().trim();
    if (dayNames[normalized] !== undefined) {
      const refDayOfWeek = referenceDate.weekday; // 1 = Monday, 7 = Sunday
      const targetDay = dayNames[normalized];
      let daysToAdd = targetDay - refDayOfWeek;
      if (daysToAdd <= 0) {
        daysToAdd += 7; // Next week
      }
      return referenceDate.plus({ days: daysToAdd });
    }
    return null;
  }
  
  // Helper function to parse date ranges like "monday to friday"
  function parseDateRange(startStr, endStr) {
    const startDay = parseDayName(startStr);
    
    if (!startDay) return null;
    
    // For end day, use the start day as reference to ensure they're in the same week
    const endDay = parseDayName(endStr, startDay);
    
    if (startDay && endDay) {
      // Ensure end is after start (handle week wrap-around)
      let finalEnd = endDay;
      if (endDay < startDay) {
        // End day wrapped to next week, add 7 days
        finalEnd = endDay.plus({ days: 7 });
      }
      
      return {
        start: startDay,
        end: finalEnd.endOf('day')
      };
    }
    return null;
  }

  // Try parsing as date range first (e.g., "monday to friday")
  if (startDate && endDate && typeof startDate === 'string' && typeof endDate === 'string') {
    const range = parseDateRange(startDate, endDate);
    if (range) {
      startDate = range.start;
      endDate = range.end;
      console.log(`📅 Parsed date range "${startDate} to ${endDate}" → ${startDate.toISODate()} to ${endDate.toISODate()}`);
    }
  }
  
  // Parse startDate
  if (!startDate || startDate === 'today') {
    startDate = today;
  } else if (startDate === 'tomorrow') {
    startDate = today.plus({ days: 1 });
  } else if (typeof startDate === 'string') {
    // Try parsing as day name first (monday, tuesday, etc.)
    const dayNameDate = parseDayName(startDate);
    if (dayNameDate) {
      startDate = dayNameDate;
      console.log(`📅 Parsed day name "${startDate}" to date: ${startDate.toISODate()}`);
    } else {
      // Try parsing as ISO date
      const parsedDate = DateTime.fromISO(startDate, { zone: calendarTimezone });
      if (parsedDate.isValid) {
        startDate = parsedDate;
      } else {
        // Try parsing as string date (YYYY-MM-DD)
        const dateOnly = DateTime.fromFormat(startDate, 'yyyy-MM-dd', { zone: calendarTimezone });
        if (dateOnly.isValid) {
          startDate = dateOnly;
        } else {
          console.log(`⚠️  Invalid startDate "${startDate}", using today`);
          startDate = today;
        }
      }
    }
  } else if (DateTime.isDateTime(startDate)) {
    // Already a DateTime object, use as-is
    startDate = startDate.setZone(calendarTimezone);
  } else {
    startDate = today;
  }

  // Parse endDate
  if (!endDate || endDate === 'today') {
    endDate = startDate.endOf('day');
  } else if (endDate === 'tomorrow') {
    endDate = startDate.plus({ days: 1 }).endOf('day');
  } else if (typeof endDate === 'string') {
    // Try parsing as day name first
    const dayNameDate = parseDayName(endDate);
    if (dayNameDate) {
      endDate = dayNameDate.endOf('day');
      console.log(`📅 Parsed endDate day name "${endDate}" to date: ${endDate.toISODate()}`);
    } else {
      // Try parsing as ISO date
      const parsedDate = DateTime.fromISO(endDate, { zone: calendarTimezone });
      if (parsedDate.isValid) {
        endDate = parsedDate.endOf('day');
      } else {
        // Try parsing as string date (YYYY-MM-DD)
        const dateOnly = DateTime.fromFormat(endDate, 'yyyy-MM-dd', { zone: calendarTimezone });
        if (dateOnly.isValid) {
          endDate = dateOnly.endOf('day');
        } else {
          endDate = startDate.endOf('day');
        }
      }
    }
  } else if (DateTime.isDateTime(endDate)) {
    // Already a DateTime object, use as-is
    endDate = endDate.setZone(calendarTimezone).endOf('day');
  } else {
    endDate = startDate.endOf('day');
  }

  // Ensure startDate and endDate are DateTime objects
  if (!DateTime.isDateTime(startDate)) {
    startDate = today;
  }
  if (!DateTime.isDateTime(endDate)) {
    endDate = startDate.endOf('day');
  }

  // Auto-correct past dates
  if (startDate < today) {
    console.log(`⚠️  Auto-correcting past date: ${startDate.toISODate()} → ${today.toISODate()}`);
    startDate = today;
    endDate = today.endOf('day');
  }

  // Limit endDate to 30 days from startDate
  const daysDifference = endDate.diff(startDate, 'days').days;
  if (daysDifference > 30) {
    endDate = startDate.plus({ days: 30 }).endOf('day');
    console.log(`⚠️  Auto-correcting endDate: limited to 30 days from startDate`);
  }
  
  // Ensure endDate is at least equal to startDate
  if (endDate < startDate) {
    endDate = startDate.endOf('day');
    console.log(`⚠️  Auto-correcting endDate: endDate was before startDate, setting to end of startDate`);
  }

  // ---------- API CALL ----------
  const response = await ghlApiRequest(
    'GET',
    `/calendars/${CALENDAR_ID}/free-slots` +
    `?startDate=${startDate.toMillis()}` +
    `&endDate=${endDate.toMillis()}` +
    `&timezone=${encodeURIComponent(calendarTimezone)}`
  );

  console.log(`🔍 GHL API Response:`, JSON.stringify(response, null, 2));

  // Handle empty response
  if (!response || (!response.slots && !Array.isArray(response))) {
    // Check for date-keyed format
    const dateKeys = Object.keys(response || {}).filter(key => key !== 'traceId' && key !== 'meta');
    if (dateKeys.length === 0) {
      return { available: false, slots: [], count: 0 };
    }
  }

  // ---------- SLOT CONVERSION (using Luxon) ----------
  let allSlots = [];

  // Handle different GHL API response formats
  if (response.slots && Array.isArray(response.slots)) {
    // Format: { slots: [{ startTime: ..., available: true }] }
    console.log(`📋 Found ${response.slots.length} slots in array format`);
    allSlots = response.slots
      .filter(slot => slot.available !== false)
      .map(slot => {
        const calendarTime = DateTime.fromMillis(slot.startTime, { zone: calendarTimezone });
        const userTime = calendarTime.setZone(userTimezone);

        return {
          date: calendarTime.toISODate(),
          calendarTime: calendarTime.toFormat('HH:mm'),
          userTime: userTime.toFormat('HH:mm'),
          userDate: userTime.toISODate(),
          timestamp: slot.startTime
        };
      });
  } else if (Array.isArray(response)) {
    // Format: Direct array of slot times
    console.log(`📋 Found ${response.length} slots in direct array format`);
    for (const slotTime of response) {
      const calendarTime = DateTime.fromISO(slotTime, { zone: calendarTimezone });
      const userTime = calendarTime.setZone(userTimezone);
      
      allSlots.push({
        date: calendarTime.toISODate(),
        calendarTime: calendarTime.toFormat('HH:mm'),
        userTime: userTime.toFormat('HH:mm'),
        userDate: userTime.toISODate(),
        timestamp: calendarTime.toMillis()
      });
    }
  } else {
    // Format: { "2025-12-15": { "slots": ["2025-12-15T08:00:00Z", ...] }, ... }
    // OR: { "2025-12-15": ["2025-12-15T08:00:00Z", ...] }
    console.log(`📋 Parsing date-keyed format, keys:`, Object.keys(response));
    for (const dateKey in response) {
      if (dateKey === 'traceId' || dateKey === 'meta') continue;
      const dateData = response[dateKey];
      
      if (Array.isArray(dateData)) {
        // Format: { "2025-12-15": ["2025-12-15T08:00:00Z", ...] }
        console.log(`📅 Date ${dateKey} has ${dateData.length} slots (array format)`);
        for (const slotTime of dateData) {
          const calendarTime = DateTime.fromISO(slotTime, { zone: calendarTimezone });
          const userTime = calendarTime.setZone(userTimezone);
          
          allSlots.push({
            date: calendarTime.toISODate(),
            calendarTime: calendarTime.toFormat('HH:mm'),
            userTime: userTime.toFormat('HH:mm'),
            userDate: userTime.toISODate(),
            timestamp: calendarTime.toMillis()
          });
        }
      } else if (dateData && dateData.slots && Array.isArray(dateData.slots)) {
        // Format: { "2025-12-15": { "slots": ["2025-12-15T08:00:00Z", ...] } }
        console.log(`📅 Date ${dateKey} has ${dateData.slots.length} slots (nested format)`);
        for (const slotTime of dateData.slots) {
          const calendarTime = DateTime.fromISO(slotTime, { zone: calendarTimezone });
          const userTime = calendarTime.setZone(userTimezone);
          
          allSlots.push({
            date: calendarTime.toISODate(),
            calendarTime: calendarTime.toFormat('HH:mm'),
            userTime: userTime.toFormat('HH:mm'),
            userDate: userTime.toISODate(),
            timestamp: calendarTime.toMillis()
          });
        }
      }
    }
  }

  console.log(`✅ Total slots parsed: ${allSlots.length}`);

  if (allSlots.length === 0) {
    return {
      available: false,
      message: 'No available slots found in the requested time range.',
      slots: [],
      count: 0
    };
  }

  // ---------- FILTER OUT PAST SLOTS ----------
  const now = DateTime.now().setZone(calendarTimezone);
  const currentTimestamp = now.toMillis();
  // Add 30-minute buffer - don't show slots that are less than 30 minutes away
  // This prevents showing slots that become unavailable during the conversation
  const MINIMUM_ADVANCE_MS = 30 * 60 * 1000;
  
  console.log(`⏰ Current time (${calendarTimezone}): ${now.toFormat('yyyy-MM-dd HH:mm:ss')}`);
  console.log(`⏰ Current timestamp: ${currentTimestamp}`);
  console.log(`⏰ Minimum advance required: ${MINIMUM_ADVANCE_MS}ms (30 minutes)`);
  
  const futureSlots = allSlots.filter(slot => {
    const slotDateTime = DateTime.fromMillis(slot.timestamp, { zone: calendarTimezone });
    const isFuture = slot.timestamp > (currentTimestamp + MINIMUM_ADVANCE_MS);
    if (!isFuture) {
      console.log(`⏰ Filtered out past/too-close slot: ${slotDateTime.toFormat('yyyy-MM-dd HH:mm')} (${Math.round((currentTimestamp - slot.timestamp) / 60000)} minutes in the past or too close)`);
    }
    return isFuture;
  });

  console.log(`⏰ Filtered ${allSlots.length} slots to ${futureSlots.length} future slots (removed past/too-close slots)`);

  if (futureSlots.length === 0) {
    return {
      available: false,
      message: 'No available slots found in the requested time range (all slots are in the past).',
      slots: [],
      count: 0
    };
  }

  // ---------- 20-MIN FILTER ----------
  const APPOINTMENT_DURATION_MS = 20 * 60 * 1000;
  const filtered = [];
  let lastTime = null;

  for (const slot of futureSlots.sort((a, b) => a.timestamp - b.timestamp)) {
    if (!lastTime || slot.timestamp - lastTime >= APPOINTMENT_DURATION_MS) {
      filtered.push(slot);
      lastTime = slot.timestamp;
    }
  }

  console.log(`⏱️  Appointment duration: 20 minutes`);
  console.log(`📊 Filtered ${futureSlots.length} slots to ${filtered.length} slots (20-minute intervals)`);

  return {
    available: filtered.length > 0,
    slots: filtered,
    count: filtered.length
  };
}

/**
 * Calendar Health Check - Run BEFORE entering booking flow
 * Returns true if calendar has slots available today/tomorrow
 */
export async function calendarHealthCheck(userTimezone = 'Europe/London') {
  try {
    // Check today
    const todayCheck = await checkCalendarAvailability({
      startDate: 'today',
      endDate: 'today',
      calendarTimezone: 'Europe/London',
      userTimezone
    });

    if (todayCheck.available && todayCheck.count > 0) {
      return { healthy: true, message: 'Calendar has slots available today' };
    }

    // Check tomorrow
    const tomorrowCheck = await checkCalendarAvailability({
      startDate: 'tomorrow',
      endDate: 'tomorrow',
      calendarTimezone: 'Europe/London',
      userTimezone
    });

    if (tomorrowCheck.available && tomorrowCheck.count > 0) {
      return { healthy: true, message: 'Calendar has slots available tomorrow' };
    }

    return { healthy: false, message: 'No slots available today or tomorrow' };
  } catch (error) {
    console.error('Calendar health check error:', error);
    return { healthy: false, message: `Calendar health check failed: ${error.message}` };
  }
}

export async function bookDiscoveryCall(params) {
  const {
    contactName,
    contactEmail,
    contactPhone,
    appointmentDate,
    appointmentTime,
    timezone = 'Europe/London',
    contactId: providedContactId, // Allow passing existing contact ID
    // Allow phone number from call context (Retell dynamic variables)
    from_number, // For inbound calls: caller's phone number
    to_number,    // For outbound calls: recipient's phone number
    // Qualification data (collected during conversation)
    interestedCity,      // City/territory they're interested in
    timeline,            // Timeline: 1-3 months, 3-6 months, 6+ months, exploring
    investmentCapacity,  // Investment capacity: High, Medium, Low, Not Discussed
    qualificationStatus  // Qualification status: Hot, Warm, Cold (optional - can be auto-determined)
  } = params;
  const CALENDAR_ID = getCalendarId();
  
  // Use phone number from call context if not provided directly
  // Priority: contactPhone > from_number > to_number
  const finalContactPhone = contactPhone || from_number || to_number;
  
  if (!finalContactPhone) {
    throw new Error('Phone number is required. Provide contactPhone, or ensure from_number/to_number is available from call context.');
  }
  
  console.log(`📞 Using phone number: ${finalContactPhone} (source: ${contactPhone ? 'provided' : from_number ? 'from_number' : 'to_number'})`);

  // Auto-correct dates: Handle "today", "tomorrow", and past dates
  // Get today's date in UTC (always current, no manual updates needed)
  const now = new Date();
  const todayUTC = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const todayStr = todayUTC.toISOString().split('T')[0]; // Format: YYYY-MM-DD
  
  let finalAppointmentDate = appointmentDate;
  
  // Handle relative date terms: "today", "tomorrow", etc.
  const dateLower = String(appointmentDate || '').toLowerCase().trim();
  if (dateLower === 'today' || dateLower === '') {
    finalAppointmentDate = todayStr;
    console.log(`📅 Auto-corrected "today" to: ${finalAppointmentDate}`);
  } else if (dateLower === 'tomorrow') {
    const tomorrow = new Date(todayUTC);
    tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
    finalAppointmentDate = tomorrow.toISOString().split('T')[0];
    console.log(`📅 Auto-corrected "tomorrow" to: ${finalAppointmentDate}`);
  } else {
    // Parse as date and check if it's in the past
    const dateObj = new Date(finalAppointmentDate + 'T00:00:00Z'); // Parse as UTC
    if (dateObj < todayUTC) {
      console.log(`⚠️  Auto-correcting past date: ${finalAppointmentDate} → ${todayStr}`);
      finalAppointmentDate = todayStr;
    }
  }
  
  // CRITICAL: Always default to UK timezone if not specified
  if (!timezone || timezone === 'America/New_York' || timezone === 'Eastern') {
    console.log(`⚠️  Auto-correcting timezone: ${timezone} → Europe/London (UK timezone)`);
    // Note: timezone is already set in params, but we'll use Europe/London for date calculations
  }

  // Validate date and time BEFORE creating contact (fail fast)
  // CRITICAL: Convert user's local time to UK calendar time
  // The agent passes appointmentTime in user's timezone, but calendar operates in UK time
  const [year, month, day] = finalAppointmentDate.split('-').map(Number);
  const [hour, minute] = appointmentTime.split(':').map(Number);
  
  // CRITICAL: Convert user's local time to UK time (calendar timezone)
  // Example: User says "4:00 PM" in Skopje (16:00) → Convert to UK time (15:00)
  const calendarTimezone = 'Europe/London';
  const userTimezoneForBooking = timezone || calendarTimezone;
  
  // Create DateTime in user's timezone
  const userDateTime = DateTime.fromObject(
    { year, month, day, hour, minute },
    { zone: userTimezoneForBooking }
  );
  
  // Convert to UK time (calendar timezone)
  const ukDateTime = userDateTime.setZone(calendarTimezone);
  
  console.log(`🕐 Time conversion: ${appointmentTime} ${userTimezoneForBooking} → ${ukDateTime.toFormat('HH:mm')} ${calendarTimezone}`);
  
  // Use UK time for the appointment (calendar operates in UK time)
  const appointmentDateTimeUTC = ukDateTime.toUTC().toJSDate();
  
  // Validate that the date is valid
  if (!ukDateTime.isValid) {
    throw new Error(`Invalid appointment date/time: ${finalAppointmentDate} ${appointmentTime} in ${userTimezoneForBooking}`);
  }
  
  // Validate using UK time (calendar timezone)
  const nowInUK = DateTime.now().setZone(calendarTimezone);
  const todayInUK = nowInUK.startOf('day');
  const appointmentDateInUK = ukDateTime.startOf('day');
  
  if (appointmentDateInUK < todayInUK) {
    // Date is definitely in the past
    throw new Error(`Cannot book appointments in the past. The requested date ${finalAppointmentDate} is in the past. Please select a future date.`);
  }
  
  if (appointmentDateInUK.equals(todayInUK)) {
    // Same day - check if time is in the past (with 15-minute buffer)
    const fifteenMinutesAgo = nowInUK.minus({ minutes: 15 });
    if (ukDateTime < fifteenMinutesAgo) {
      throw new Error(`Cannot book appointments in the past. The requested time ${appointmentTime} ${userTimezoneForBooking} (${ukDateTime.toFormat('HH:mm')} UK time) today is in the past. Please select a future time.`);
    }
  }
  
  // If we get here, the appointment is valid (either future date, or same day with future time)
  const appointmentDateTime = appointmentDateTimeUTC;
  
  // Validate time format (basic check)
  const timeRegex = /^([0-1][0-9]|2[0-3]):[0-5][0-9]$/;
  if (!timeRegex.test(appointmentTime)) {
    throw new Error(`Invalid time format: ${appointmentTime}. Expected format: HH:MM (24-hour)`);
  }

  // Sanitize email (remove trailing commas, spaces, etc.)
  const sanitizedEmail = contactEmail ? contactEmail.trim().replace(/[,;]+$/, '') : contactEmail;
  if (sanitizedEmail !== contactEmail) {
    console.log(`🧹 Sanitized email: "${contactEmail}" → "${sanitizedEmail}"`);
  }

  // First, ensure contact exists
  let contactId = providedContactId;
  try {
    // Auto-determine qualification status if not provided
    let finalQualificationStatus = qualificationStatus;
    if (!finalQualificationStatus) {
      // Auto-determine based on timeline and investment
      if (timeline && (timeline.includes('1-3') || timeline.includes('1 to 3'))) {
        finalQualificationStatus = investmentCapacity === 'High' ? 'Hot' : 'Warm';
      } else if (timeline && (timeline.includes('3-6') || timeline.includes('3 to 6'))) {
        finalQualificationStatus = 'Warm';
      } else if (timeline && timeline.toLowerCase().includes('exploring')) {
        finalQualificationStatus = 'Cold';
      } else {
        finalQualificationStatus = 'Warm'; // Default
      }
    }
    
    // Try to create/update contact - this will return existing contact if duplicate
    // CRITICAL: Pass qualification data so it's saved to GHL custom fields
    const contact = await createOrUpdateContact({
      name: contactName,
      email: sanitizedEmail, // Use sanitized email
      phone: finalContactPhone, // Use phone from call context if not provided
      interestedCity: interestedCity,      // City they're interested in
      timeline: timeline,                  // Timeline for getting started
      investmentCapacity: investmentCapacity, // Investment capacity
      qualificationStatus: finalQualificationStatus // Hot/Warm/Cold
    });
    contactId = contact.id;
    console.log(`✅ Contact ready: ${contactId} (${contact.created ? 'created' : 'updated'})`);
  } catch (error) {
    console.error('Error creating/updating contact:', error);
    
    // Log the actual error for debugging
    const actualError = error.errorData || error.response?.data || error.message || error;
    console.error('📋 Actual error details:', JSON.stringify(actualError, null, 2));
    
    // If duplicate error, extract contact ID from error response if available
    if (error.message && error.message.includes('duplicated')) {
      // Try to extract contact ID from error response - GHL includes it in error.meta.contactId
      // Check multiple error structures to handle different error formats
      let errorData = error.errorData || error.response?.data || error.cause?.errorData || error.data || {};
      
      // Log error structure for debugging
      console.log('🔍 Duplicate contact error - checking for contactId in:', {
        hasErrorData: !!error.errorData,
        hasResponseData: !!error.response?.data,
        hasCauseErrorData: !!error.cause?.errorData,
        hasData: !!error.data,
        errorDataKeys: Object.keys(errorData || {})
      });
      
      if (errorData?.meta?.contactId) {
        contactId = errorData.meta.contactId;
        console.log(`✅ Using contact ID from duplicate error: ${contactId}`);
      } else {
        // Fallback: try to get contact by phone/email with retry logic
        console.log('⚠️ Contact ID not in error, trying to fetch by phone/email with retry...');
        try {
          const { getContact } = await import('./contacts.js');
          
          // Retry up to 3 times with increasing delays
          let existingContact = null;
          for (let attempt = 1; attempt <= 3; attempt++) {
            const waitTime = attempt * 1000; // 1s, 2s, 3s
            console.log(`   Attempt ${attempt}/3: Waiting ${waitTime}ms for GHL sync...`);
            await new Promise(resolve => setTimeout(resolve, waitTime));
            
            existingContact = await getContact({ phone: contactPhone, email: contactEmail });
            if (existingContact && existingContact.id) {
              contactId = existingContact.id;
              console.log(`✅ Retrieved existing contact: ${contactId} (attempt ${attempt})`);
              break;
            }
          }
          
          if (!contactId) {
            // Last resort: log the full error to help debug
            console.error('Full error object:', JSON.stringify(error, null, 2));
            console.error('ErrorData structure:', JSON.stringify(errorData, null, 2));
            throw new Error('Contact exists but could not be retrieved after retries. Please try again in a moment.');
          }
        } catch (getError) {
          console.error('Error fetching existing contact:', getError);
          throw new Error('Failed to retrieve existing contact. The contact may need a moment to sync. Please try again.');
        }
      }
    } else {
      // Provide more specific error message
      const errorMessage = error.errorData?.message || error.response?.data?.message || error.message || 'Unknown error';
      const errorDetails = error.errorData || error.response?.data || {};
      console.error('❌ Contact creation failed:', {
        message: errorMessage,
        details: errorDetails,
        email: sanitizedEmail,
        phone: finalContactPhone ? 'provided' : 'missing'
      });
      
      // Check for common validation errors
      if (errorMessage.includes('email') || errorMessage.includes('invalid')) {
        throw new Error(`Invalid email format: "${sanitizedEmail}". Please provide a valid email address.`);
      } else if (errorMessage.includes('phone') || errorMessage.includes('number')) {
        throw new Error(`Invalid phone number format. Please provide a valid phone number (e.g., +1234567890).`);
      } else {
        throw new Error(`Failed to create contact: ${errorMessage}. Please check the information and try again.`);
      }
    }
  }
  
  if (!contactId) {
    throw new Error('No contact ID available. Cannot book appointment.');
  }

  // Date/time already validated above, now convert to ISO format
  const startTimeISO = appointmentDateTime.toISOString(); // ISO 8601 format

  // Get locationId dynamically
  function getLocationId() {
    const locationId = process.env.GHL_LOCATION_ID;
    if (!locationId) {
      throw new Error('GHL_LOCATION_ID is not configured. Please set it in your .env file.');
    }
    return locationId;
  }
  const locationId = getLocationId();

  const appointmentData = {
    calendarId: CALENDAR_ID,
    locationId: locationId, // Required in body
    contactId: contactId,
    startTime: startTimeISO, // ISO 8601 string format, not Unix timestamp (already in UTC)
    timezone: calendarTimezone, // Calendar operates in UK timezone, not user's timezone
    title: 'Discovery Call - KEEY Franchise',
    appointmentStatus: 'confirmed'
    // Note: assignedUserId and notes may not be supported, keeping minimal required fields
  };
  
  console.log(`📅 Booking appointment: ${ukDateTime.toFormat('yyyy-MM-dd HH:mm')} ${calendarTimezone} (user requested: ${appointmentTime} ${userTimezoneForBooking})`);

  // Correct endpoint: POST /calendars/events/appointments (not /calendars/{id}/appointments)
  console.log('📤 Creating appointment with data:', JSON.stringify(appointmentData, null, 2));
  
  const response = await ghlApiRequest(
    'POST',
    `/calendars/events/appointments`,
    appointmentData
  );

  console.log('📥 Appointment creation response:', JSON.stringify(response, null, 2));

  // Handle different response formats - GHL returns appointment directly in response
  // Response format: { id: "...", calendarId: "...", contactId: "...", ... }
  const appointmentId = response.id 
    || response.appointment?.id 
    || response.data?.id 
    || response.data?.appointment?.id
    || response.appointmentId;

  if (!appointmentId) {
    console.error('❌ No appointment ID found in response. Full response:', JSON.stringify(response, null, 2));
    throw new Error('Appointment creation succeeded but no appointment ID was returned. Please check GHL calendar manually.');
  }

  console.log(`✅ Appointment created successfully! ID: ${appointmentId}`);

  // CRITICAL: Extract ACTUAL booked date from GHL response (not the date we passed in)
  // GHL returns the appointment with the actual date/time it was booked for
  let actualBookedDate = finalAppointmentDate; // Default to what we passed
  let actualBookedTime = appointmentTime; // Default to what we passed
  
  // Try to get actual date from response
  if (response.startTime) {
    const bookedDateTime = DateTime.fromISO(response.startTime, { zone: calendarTimezone });
    if (bookedDateTime.isValid) {
      actualBookedDate = bookedDateTime.toISODate(); // YYYY-MM-DD format
      actualBookedTime = bookedDateTime.toFormat('HH:mm'); // HH:mm format
      console.log(`📅 Actual booked date/time from GHL: ${actualBookedDate} ${actualBookedTime} ${calendarTimezone}`);
    }
  } else if (response.appointment?.startTime) {
    const bookedDateTime = DateTime.fromISO(response.appointment.startTime, { zone: calendarTimezone });
    if (bookedDateTime.isValid) {
      actualBookedDate = bookedDateTime.toISODate();
      actualBookedTime = bookedDateTime.toFormat('HH:mm');
      console.log(`📅 Actual booked date/time from GHL (nested): ${actualBookedDate} ${actualBookedTime} ${calendarTimezone}`);
    }
  }

  return {
    success: true,
    appointmentId: appointmentId,
    confirmationNumber: appointmentId, // Use appointment ID as confirmation
    date: actualBookedDate, // Use ACTUAL date from GHL response, not what agent passed
    time: actualBookedTime, // Use ACTUAL time from GHL response
    timezone: timezone,
    // Include formatted date for agent to use in confirmation message
    formattedDate: DateTime.fromISO(actualBookedDate, { zone: calendarTimezone }).toFormat('d MMMM yyyy'), // e.g., "8 January 2026"
    message: `Appointment booked successfully for ${actualBookedDate} at ${actualBookedTime} ${timezone}.`
  };
}

export async function rescheduleAppointment(params) {
  const { appointmentId, action, newDate, newTime, timezone = 'Europe/London', skipStatusUpdate = false } = params;
  const CALENDAR_ID = getCalendarId();

  if (action === 'cancel') {
    // Get appointment first to retrieve contactId
    // Correct endpoint: GET /calendars/events/appointments/{id}
    const appointment = await ghlApiRequest(
      'GET',
      `/calendars/events/appointments/${appointmentId}`
    );
    
    const contactId = appointment.appointment?.contactId || appointment.contactId || appointment.contactId;
    
    // CRITICAL: We MUST remove the appointment from GHL calendar
    // Try DELETE first (preferred - completely removes appointment)
    let deleteSuccess = false;
    let patchSuccess = false;
    let lastError = null;
    
    try {
      await ghlApiRequest(
        'DELETE',
        `/calendars/events/appointments/${appointmentId}`
      );
      deleteSuccess = true;
      console.log('✅ Appointment deleted via DELETE endpoint');
    } catch (deleteError) {
      lastError = deleteError;
      // DELETE not supported - try PUT (GHL API uses PUT, not PATCH)
      try {
        console.log('🔄 Attempting PUT to cancel appointment:', {
          appointmentId,
          endpoint: `/calendars/events/appointments/${appointmentId}`,
          payload: { appointmentStatus: 'cancelled' },
          timestamp: new Date().toISOString()
        });
        
        await ghlApiRequest(
          'PUT',
          `/calendars/events/appointments/${appointmentId}`,
          { appointmentStatus: 'cancelled' }
        );
        patchSuccess = true;
        console.log('✅ Appointment marked as cancelled via PUT endpoint', {
          appointmentId,
          method: 'PUT',
          timestamp: new Date().toISOString()
        });
      } catch (putError) {
        lastError = putError;
        // PUT also failed - try alternative: update status field
        try {
          console.log('🔄 Attempting PUT with status field:', {
            appointmentId,
            endpoint: `/calendars/events/appointments/${appointmentId}`,
            payload: { status: 'cancelled' },
            timestamp: new Date().toISOString()
          });
          
          await ghlApiRequest(
            'PUT',
            `/calendars/events/appointments/${appointmentId}`,
            { status: 'cancelled' }
          );
          patchSuccess = true;
          console.log('✅ Appointment marked as cancelled via PUT (status field)', {
            appointmentId,
            method: 'PUT (status)',
            timestamp: new Date().toISOString()
          });
        } catch (putError2) {
          lastError = putError2;
          // All methods failed - this is a critical error
          const errorMessage = `Failed to cancel appointment in GHL calendar. DELETE failed: ${deleteError.message || deleteError.response?.status || 'Unknown'}. PUT (appointmentStatus) failed: ${putError.message || putError.response?.status || 'Unknown'}. PUT (status) failed: ${putError2.message || putError2.response?.status || 'Unknown'}.`;
          console.error('❌ CRITICAL:', errorMessage);
          throw new Error(`Cannot cancel appointment in GHL calendar. Please check your GHL API permissions. Error: ${errorMessage}`);
        }
      }
    }
    
    // Update confirmation status to 'cancelled'
    // Note: SMS is sent automatically by GHL workflow when confirmation_status updates
    // CRITICAL: Preserve all existing custom fields when updating status
    // Skip if status was already updated (e.g., when called from updateConfirmationStatus)
    if (!skipStatusUpdate && contactId) {
      try {
        const CONFIRMATION_STATUS_FIELD = process.env.GHL_FIELD_CONFIRMATION_STATUS;
        if (CONFIRMATION_STATUS_FIELD) {
          // Get existing contact to preserve other custom fields
          // GHL PUT with customFields replaces ALL fields, so we must merge
          let existingCustomFields = [];
          try {
            const existingContact = await ghlApiRequest('GET', `/contacts/${contactId}`);
            existingCustomFields = existingContact.contact?.customFields || existingContact.customFields || [];
          } catch (getError) {
            console.warn('⚠️ Could not fetch existing contact fields, proceeding with single field update');
          }
          
          // Merge: Remove existing confirmation_status field if present, then add new one
          const updatedCustomFields = existingCustomFields
            .filter(f => f.id !== CONFIRMATION_STATUS_FIELD)
            .concat([{ id: CONFIRMATION_STATUS_FIELD, value: 'cancelled' }]);
          
          await ghlApiRequest('PUT', `/contacts/${contactId}`, {
            customFields: updatedCustomFields
          });
          console.log('✅ Cancellation status updated - SMS will be sent by GHL workflow');
        }
      } catch (error) {
        // Don't fail the cancellation if status update fails (appointment is already cancelled)
        console.error('⚠️  Error updating cancellation status (non-critical):', error.message);
      }
    }
    
    return {
      success: true,
      action: 'cancelled',
      message: deleteSuccess 
        ? 'Appointment has been deleted successfully from GHL calendar.'
        : 'Appointment has been marked as cancelled in GHL calendar.',
      cancelledInGHL: true,
      method: deleteSuccess ? 'DELETE' : 'PUT'
    };
  }

  if (action === 'reschedule') {
    if (!newDate || !newTime) {
      throw new Error('New date and time are required for rescheduling.');
    }

    // Validate new appointment time
    const newAppointmentDateTime = new Date(`${newDate}T${newTime}`);
    if (isNaN(newAppointmentDateTime.getTime())) {
      throw new Error(`Invalid reschedule date/time: ${newDate} ${newTime}`);
    }
    
    // Validate that the new appointment is not in the past and has 30-minute buffer
    const now = new Date();
    const MINIMUM_ADVANCE_MS = 30 * 60 * 1000; // 30 minutes
    const minimumAllowedTime = now.getTime() + MINIMUM_ADVANCE_MS;
    
    if (newAppointmentDateTime.getTime() < minimumAllowedTime) {
      const minutesUntilSlot = Math.round((newAppointmentDateTime.getTime() - now.getTime()) / 60000);
      throw new Error(`Cannot reschedule to a time less than 30 minutes away. The selected time is ${minutesUntilSlot > 0 ? `${minutesUntilSlot} minutes` : 'in the past'}. Please select a time at least 30 minutes in the future.`);
    }
    
    // Validate time format (basic check)
    const timeRegex = /^([0-1][0-9]|2[0-3]):[0-5][0-9]$/;
    if (!timeRegex.test(newTime)) {
      throw new Error(`Invalid time format: ${newTime}. Expected format: HH:MM (24-hour)`);
    }

    // Get contact from old appointment FIRST (before deleting)
    // Correct endpoint: GET /calendars/events/appointments/{id}
    const oldAppointment = await ghlApiRequest(
      'GET',
      `/calendars/events/appointments/${appointmentId}`
    );

    // Get contactId before deleting
    const contactId = oldAppointment.appointment?.contactId || oldAppointment.contactId || oldAppointment.data?.contactId;
    if (!contactId) {
      throw new Error('Could not find contact ID for the appointment to reschedule.');
    }

    // CRITICAL: We MUST remove the old appointment before creating a new one
    // This prevents duplicate appointments in the calendar
    let oldAppointmentCancelled = false;
    let cancellationMethod = null;
    
    try {
      await ghlApiRequest(
        'DELETE',
        `/calendars/events/appointments/${appointmentId}`
      );
      oldAppointmentCancelled = true;
      cancellationMethod = 'DELETE';
      console.log('✅ Old appointment deleted via DELETE endpoint');
    } catch (deleteError) {
      // DELETE not supported - try PUT (GHL API uses PUT, not PATCH)
      try {
        console.log('🔄 Attempting PUT to cancel old appointment (rescheduling):', {
          appointmentId,
          endpoint: `/calendars/events/appointments/${appointmentId}`,
          payload: { appointmentStatus: 'cancelled' },
          timestamp: new Date().toISOString()
        });
        
        await ghlApiRequest(
          'PUT',
          `/calendars/events/appointments/${appointmentId}`,
          { appointmentStatus: 'cancelled' }
        );
        oldAppointmentCancelled = true;
        cancellationMethod = 'PUT';
        console.log('✅ Old appointment marked as cancelled via PUT endpoint', {
          appointmentId,
          method: 'PUT',
          timestamp: new Date().toISOString()
        });
      } catch (putError) {
        // PUT failed - try alternative: update status field
        try {
          console.log('🔄 Attempting PUT with status field (rescheduling):', {
            appointmentId,
            endpoint: `/calendars/events/appointments/${appointmentId}`,
            payload: { status: 'cancelled' },
            timestamp: new Date().toISOString()
          });
          
          await ghlApiRequest(
            'PUT',
            `/calendars/events/appointments/${appointmentId}`,
            { status: 'cancelled' }
          );
          oldAppointmentCancelled = true;
          cancellationMethod = 'PUT (status)';
          console.log('✅ Old appointment marked as cancelled via PUT (status field)', {
            appointmentId,
            method: 'PUT (status)',
            timestamp: new Date().toISOString()
          });
        } catch (putError2) {
          // All methods failed - this is a critical error
          const errorMessage = `Failed to cancel old appointment in GHL calendar. DELETE failed: ${deleteError.message || deleteError.response?.status || 'Unknown'}. PUT (appointmentStatus) failed: ${putError.message || putError.response?.status || 'Unknown'}. PUT (status) failed: ${putError2.message || putError2.response?.status || 'Unknown'}. Cannot create new appointment as it would result in duplicate appointments.`;
          console.error('❌ CRITICAL:', errorMessage);
          throw new Error(`Cannot reschedule appointment. Failed to cancel old appointment in GHL calendar. Please check your GHL API permissions. Error: ${errorMessage}`);
        }
      }
    }
    
    if (!oldAppointmentCancelled) {
      throw new Error('Failed to cancel old appointment. Cannot proceed with rescheduling to avoid duplicate appointments.');
    }

    // Book new appointment
    const appointmentDateTime = new Date(`${newDate}T${newTime}`);
    const startTimeISO = appointmentDateTime.toISOString(); // ISO 8601 format
    
    function getLocationId() {
      const locationId = process.env.GHL_LOCATION_ID;
      if (!locationId) {
        throw new Error('GHL_LOCATION_ID is not configured. Please set it in your .env file.');
      }
      return locationId;
    }
    const locationId = getLocationId();

    const appointmentData = {
      calendarId: CALENDAR_ID,
      locationId: locationId, // Required in body
      contactId: contactId,
      startTime: startTimeISO, // ISO 8601 string format
      timezone: timezone,
      title: 'Discovery Call - KEEY Franchise',
      appointmentStatus: 'confirmed'
    };

    // Correct endpoint: POST /calendars/events/appointments
    const response = await ghlApiRequest(
      'POST',
      `/calendars/events/appointments`,
      appointmentData
    );

    // Handle different response formats
    const newAppointmentId = response.appointment?.id || response.id || response.data?.id || response.data?.appointment?.id;
    const newAppointment = response.appointment || response.data || response;

    // Update confirmation status to 'rescheduled'
    // Note: SMS is sent automatically by GHL workflow when confirmation_status updates
    // CRITICAL: Preserve all existing custom fields when updating status
    // Skip if status was already updated (e.g., when called from updateConfirmationStatus)
    if (!skipStatusUpdate && contactId && newAppointment) {
      try {
        const CONFIRMATION_STATUS_FIELD = process.env.GHL_FIELD_CONFIRMATION_STATUS;
        if (CONFIRMATION_STATUS_FIELD) {
          // Get existing contact to preserve other custom fields
          // GHL PUT with customFields replaces ALL fields, so we must merge
          let existingCustomFields = [];
          try {
            const existingContact = await ghlApiRequest('GET', `/contacts/${contactId}`);
            existingCustomFields = existingContact.contact?.customFields || existingContact.customFields || [];
          } catch (getError) {
            console.warn('⚠️ Could not fetch existing contact fields, proceeding with single field update');
          }
          
          // Merge: Remove existing confirmation_status field if present, then add new one
          const updatedCustomFields = existingCustomFields
            .filter(f => f.id !== CONFIRMATION_STATUS_FIELD)
            .concat([{ id: CONFIRMATION_STATUS_FIELD, value: 'rescheduled' }]);
          
          await ghlApiRequest('PUT', `/contacts/${contactId}`, {
            customFields: updatedCustomFields
          });
          console.log('✅ Rescheduling status updated - SMS will be sent by GHL workflow');
        }
      } catch (error) {
        // Don't fail the rescheduling if status update fails
        console.error('❌ Error updating rescheduling status:', error);
      }
    }

    return {
      success: true,
      action: 'rescheduled',
      newAppointmentId: newAppointmentId,
      date: newDate,
      time: newTime,
      timezone: timezone,
      message: `Appointment rescheduled to ${newDate} at ${newTime} ${timezone}.`
    };
  }

  throw new Error('Invalid action. Use "cancel" or "reschedule".');
}

