import dotenv from 'dotenv';
dotenv.config();

import { ghlApiRequest } from '../services/ghl/client.js';

const GHL_CALENDAR_ID = process.env.GHL_CALENDAR_ID;
const GHL_LOCATION_ID = process.env.GHL_LOCATION_ID;

if (!GHL_CALENDAR_ID) {
  console.error('❌ GHL_CALENDAR_ID is not set in .env file');
  process.exit(1);
}

async function checkWhySlotsStartLate() {
  console.log('🔍 Investigating Why Slots Start at 11:40 AM Instead of 9:00 AM');
  console.log('='.repeat(80));
  console.log(`📅 Calendar ID: ${GHL_CALENDAR_ID}\n`);

  try {
    // Get today's date
    const today = new Date();
    const todayStr = today.toISOString().split('T')[0];
    const startTimestamp = new Date(todayStr + 'T00:00:00Z').getTime();
    const endTimestamp = new Date(todayStr + 'T23:59:59Z').getTime();
    
    console.log(`📅 Checking: ${todayStr} (Today)`);
    console.log(`⏰ Time range: 00:00:00 to 23:59:59 UTC\n`);

    // 1. Check existing appointments for today
    console.log('1️⃣ Checking existing appointments for today...');
    try {
      const appointments = await ghlApiRequest(
        'GET',
        `/calendars/${GHL_CALENDAR_ID}/appointments?startDate=${startTimestamp}&endDate=${endTimestamp}`
      );
      
      console.log(`   Found ${appointments?.appointments?.length || appointments?.length || 0} appointments today`);
      
      if (appointments?.appointments && appointments.appointments.length > 0) {
        console.log('\n   📋 Existing Appointments:');
        appointments.appointments.forEach((apt, idx) => {
          const startTime = new Date(apt.startTime || apt.start_time);
          const endTime = new Date(apt.endTime || apt.end_time);
          const ukStart = startTime.toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit' });
          const ukEnd = endTime.toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit' });
          console.log(`   ${idx + 1}. ${ukStart} - ${ukEnd} (${apt.title || 'No title'})`);
        });
      } else {
        console.log('   ✅ No existing appointments blocking slots');
      }
    } catch (error) {
      console.log(`   ⚠️  Could not fetch appointments: ${error.message}`);
    }

    // 2. Check free slots
    console.log('\n2️⃣ Checking free slots...');
    const slots = await ghlApiRequest(
      'GET',
      `/calendars/${GHL_CALENDAR_ID}/free-slots?startDate=${startTimestamp}&endDate=${endTimestamp}&timezone=Europe/London`
    );
    
    if (slots[todayStr] && slots[todayStr].slots) {
      const slotTimes = slots[todayStr].slots.map(s => {
        const d = new Date(s);
        return {
          utc: d.toISOString(),
          uk: d.toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit' }),
          timestamp: d.getTime()
        };
      });
      
      console.log(`   Total slots: ${slotTimes.length}`);
      console.log(`   First slot: ${slotTimes[0]?.uk} (UTC: ${slotTimes[0]?.utc})`);
      console.log(`   Last slot: ${slotTimes[slotTimes.length - 1]?.uk}`);
      
      // Check if there's a gap before first slot
      const firstSlotTime = new Date(slotTimes[0].utc);
      const nineAM = new Date(todayStr + 'T09:00:00Z');
      const nineAMUK = new Date(nineAM.toLocaleString('en-US', { timeZone: 'Europe/London' }));
      
      console.log(`\n   🔍 Gap Analysis:`);
      console.log(`   Expected first slot: 09:00 (9:00 AM UK)`);
      console.log(`   Actual first slot: ${slotTimes[0].uk}`);
      
      if (firstSlotTime > nineAM) {
        const gapMinutes = (firstSlotTime - nineAM) / (1000 * 60);
        console.log(`   ⚠️  Gap: ${gapMinutes} minutes (${Math.round(gapMinutes / 60)} hours) before first slot`);
        console.log(`   💡 This suggests slots are being blocked or filtered out`);
      }
      
      // Show first 10 slots
      console.log(`\n   📊 First 10 slots:`);
      slotTimes.slice(0, 10).forEach((slot, idx) => {
        console.log(`   ${idx + 1}. ${slot.uk}`);
      });
    }

    // 3. Check calendar settings that might affect availability
    console.log('\n3️⃣ Checking calendar settings...');
    const calendar = await ghlApiRequest('GET', `/calendars/${GHL_CALENDAR_ID}`);
    
    console.log(`   Pre buffer: ${calendar.calendar?.preBuffer || 0} ${calendar.calendar?.preBufferUnit || 'mins'}`);
    console.log(`   Post buffer: ${calendar.calendar?.slotBuffer || 0} ${calendar.calendar?.slotBufferUnit || 'mins'}`);
    console.log(`   Minimum scheduling notice: ${calendar.calendar?.minimumSchedulingNotice || 'Not set'}`);
    
    // Check team member availability
    if (calendar.calendar?.teamMembers && calendar.calendar.teamMembers.length > 0) {
      console.log(`\n   👤 Team Member: ${calendar.calendar.teamMembers[0].userId}`);
      console.log(`   💡 Calendar uses team member's personal availability`);
    }

    // 4. Check current time vs first slot
    console.log('\n4️⃣ Current Time Analysis:');
    const now = new Date();
    const nowUK = now.toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit' });
    console.log(`   Current time (UK): ${nowUK}`);
    console.log(`   Current time (UTC): ${now.toISOString()}`);
    
    if (slots[todayStr] && slots[todayStr].slots && slots[todayStr].slots.length > 0) {
      const firstSlot = new Date(slots[todayStr].slots[0]);
      const firstSlotUK = firstSlot.toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit' });
      
      if (firstSlot > now) {
        const minutesUntilFirst = (firstSlot - now) / (1000 * 60);
        console.log(`   ⏰ First slot is ${Math.round(minutesUntilFirst)} minutes from now`);
        
        // Check if there's a pattern - is first slot always "next hour" or "next 20-minute mark"?
        const nextHour = new Date(now);
        nextHour.setMinutes(0, 0, 0);
        nextHour.setHours(nextHour.getHours() + 1);
        
        const next20Min = new Date(now);
        next20Min.setMinutes(Math.ceil(next20Min.getMinutes() / 20) * 20, 0, 0);
        if (next20Min <= now) {
          next20Min.setMinutes(next20Min.getMinutes() + 20);
        }
        
        console.log(`   🔍 Next hour mark: ${nextHour.toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit' })}`);
        console.log(`   🔍 Next 20-min mark: ${next20Min.toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit' })}`);
        
        if (Math.abs(firstSlot - next20Min) < 60000) { // Within 1 minute
          console.log(`   ✅ First slot matches next 20-minute mark (GHL rounds to next available slot)`);
        }
      } else {
        console.log(`   ⚠️  First slot is in the past (might be filtered out)`);
      }
    }
    
    // 5. Check if we can get slots for tomorrow (when it's earlier in the day)
    console.log('\n5️⃣ Checking Tomorrow (to see if slots start at 9 AM when day is fresh):');
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowStr = tomorrow.toISOString().split('T')[0];
    const tomorrowStart = new Date(tomorrowStr + 'T00:00:00Z').getTime();
    const tomorrowEnd = new Date(tomorrowStr + 'T23:59:59Z').getTime();
    
    try {
      const tomorrowSlots = await ghlApiRequest(
        'GET',
        `/calendars/${GHL_CALENDAR_ID}/free-slots?startDate=${tomorrowStart}&endDate=${tomorrowEnd}&timezone=Europe/London`
      );
      
      console.log(`   📋 Tomorrow slots response keys:`, Object.keys(tomorrowSlots));
      
      // Handle different response formats
      let tomorrowSlotArray = null;
      if (tomorrowSlots[tomorrowStr] && tomorrowSlots[tomorrowStr].slots) {
        tomorrowSlotArray = tomorrowSlots[tomorrowStr].slots;
      } else if (tomorrowSlots[tomorrowStr] && Array.isArray(tomorrowSlots[tomorrowStr])) {
        tomorrowSlotArray = tomorrowSlots[tomorrowStr];
      } else if (Array.isArray(tomorrowSlots.slots)) {
        tomorrowSlotArray = tomorrowSlots.slots;
      } else if (Array.isArray(tomorrowSlots)) {
        tomorrowSlotArray = tomorrowSlots;
      }
      
      if (tomorrowSlotArray && tomorrowSlotArray.length > 0) {
        const firstTomorrowSlot = new Date(tomorrowSlotArray[0]);
        const firstTomorrowUK = firstTomorrowSlot.toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit' });
        console.log(`   Tomorrow's first slot: ${firstTomorrowUK}`);
        console.log(`   Total tomorrow slots: ${tomorrowSlotArray.length}`);
        
        // Show first 5 slots
        console.log(`   First 5 slots: ${tomorrowSlotArray.slice(0, 5).map(s => {
          const d = new Date(s);
          return d.toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit' });
        }).join(', ')}`);
        
        if (firstTomorrowUK === '09:00') {
          console.log(`   ✅ Tomorrow starts at 9 AM - confirms availability is correct!`);
          console.log(`   💡 Today's slots start late because it's already past 9 AM (current time: ${nowUK})`);
        } else {
          console.log(`   ⚠️  Tomorrow also doesn't start at 9 AM - availability might still need fixing`);
          console.log(`   💡 First slot is ${firstTomorrowUK} instead of 09:00`);
        }
      } else {
        console.log(`   ⚠️  No slots found for tomorrow (response format might be different)`);
        console.log(`   📋 Full response:`, JSON.stringify(tomorrowSlots, null, 2).substring(0, 500));
      }
    } catch (error) {
      console.log(`   ⚠️  Could not check tomorrow: ${error.message}`);
    }

    console.log('\n\n✅ Investigation Complete!');
    console.log('\n💡 Possible Causes:');
    console.log('   1. Existing appointments blocking early slots');
    console.log('   2. Minimum scheduling notice preventing immediate bookings');
    console.log('   3. Buffer times reducing available slots');
    console.log('   4. Timezone conversion issues');
    console.log('   5. Calendar sync delay (changes take time to reflect)');
    
  } catch (error) {
    console.error('\n❌ Error:', error.message);
    if (error.response) {
      console.error('   Response:', error.response.data);
    }
  }
}

checkWhySlotsStartLate();

