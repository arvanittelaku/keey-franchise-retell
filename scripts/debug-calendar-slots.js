/**
 * Debug Calendar Slots
 * Check what GHL API actually returns vs what we filter
 */

import dotenv from 'dotenv';
import { ghlApiRequest } from '../services/ghl/client.js';
import { DateTime } from 'luxon';

dotenv.config();

const CALENDAR_ID = process.env.GHL_CALENDAR_ID;
const calendarTimezone = 'Europe/London';

async function debugCalendarSlots() {
  console.log('\n' + '='.repeat(80));
  console.log('🔍 DEBUGGING CALENDAR SLOTS');
  console.log('='.repeat(80));
  
  const now = DateTime.now().setZone(calendarTimezone);
  const today = now.startOf('day');
  const endOfDay = today.endOf('day');
  
  console.log(`\n⏰ Current time: ${now.toFormat('yyyy-MM-dd HH:mm:ss')} ${calendarTimezone}`);
  console.log(`📅 Checking slots for: ${today.toFormat('yyyy-MM-dd')}`);
  console.log(`   From: ${today.toFormat('HH:mm')} (start of day)`);
  console.log(`   To: ${endOfDay.toFormat('HH:mm')} (end of day)`);
  
  try {
    const response = await ghlApiRequest(
      'GET',
      `/calendars/${CALENDAR_ID}/free-slots` +
      `?startDate=${today.toMillis()}` +
      `&endDate=${endOfDay.toMillis()}` +
      `&timezone=${encodeURIComponent(calendarTimezone)}`
    );
    
    console.log('\n📋 Raw GHL API Response:');
    console.log(JSON.stringify(response, null, 2));
    
    // Parse slots
    let allSlots = [];
    
    if (response.slots && Array.isArray(response.slots)) {
      allSlots = response.slots.map(slot => ({
        timestamp: slot.startTime,
        time: DateTime.fromMillis(slot.startTime, { zone: calendarTimezone }).toFormat('HH:mm'),
        available: slot.available
      }));
    } else if (Array.isArray(response)) {
      allSlots = response.map(slotTime => {
        const dt = DateTime.fromISO(slotTime, { zone: calendarTimezone });
        return {
          timestamp: dt.toMillis(),
          time: dt.toFormat('HH:mm'),
          available: true
        };
      });
    } else {
      // Date-keyed format
      for (const dateKey in response) {
        if (dateKey === 'traceId' || dateKey === 'meta') continue;
        const dateData = response[dateKey];
        const slots = Array.isArray(dateData) ? dateData : (dateData.slots || []);
        slots.forEach(slotTime => {
          const dt = DateTime.fromISO(slotTime, { zone: calendarTimezone });
          allSlots.push({
            timestamp: dt.toMillis(),
            time: dt.toFormat('HH:mm'),
            available: true
          });
        });
      }
    }
    
    console.log(`\n📊 Total slots from GHL API: ${allSlots.length}`);
    console.log('   Slots:', allSlots.map(s => s.time).join(', '));
    
    // Check which are past vs future
    const currentTimestamp = now.toMillis();
    const pastSlots = allSlots.filter(s => s.timestamp < currentTimestamp);
    const futureSlots = allSlots.filter(s => s.timestamp >= currentTimestamp);
    
    console.log(`\n⏰ Past slots (filtered out): ${pastSlots.length}`);
    if (pastSlots.length > 0) {
      console.log('   Times:', pastSlots.map(s => s.time).join(', '));
    }
    
    console.log(`\n✅ Future slots (shown): ${futureSlots.length}`);
    if (futureSlots.length > 0) {
      console.log('   Times:', futureSlots.map(s => s.time).join(', '));
    }
    
    console.log('\n' + '='.repeat(80));
    console.log('💡 CONCLUSION:');
    if (allSlots.length > futureSlots.length) {
      console.log('   GHL API returns ALL slots (including past ones)');
      console.log('   Our code correctly filters out past slots');
      console.log('   This is why you only see afternoon slots - morning slots are in the past!');
    } else {
      console.log('   GHL API only returns future slots');
      console.log('   This is why morning slots are missing');
    }
    console.log('='.repeat(80));
    
  } catch (error) {
    console.error('❌ Error:', error.message);
  }
}

debugCalendarSlots();

