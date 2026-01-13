import dotenv from 'dotenv';
dotenv.config();

import { ghlApiRequest } from '../services/ghl/client.js';

const GHL_CALENDAR_ID = process.env.GHL_CALENDAR_ID;

if (!GHL_CALENDAR_ID) {
  console.error('❌ GHL_CALENDAR_ID is not set in .env file');
  process.exit(1);
}

async function checkCalendarConfig() {
  console.log('🔍 Checking GHL Calendar Configuration');
  console.log('='.repeat(80));
  console.log(`📅 Calendar ID: ${GHL_CALENDAR_ID}\n`);

  try {
    // Get calendar details
    console.log('📋 Fetching calendar details...');
    const calendar = await ghlApiRequest('GET', `/calendars/${GHL_CALENDAR_ID}`);
    
    console.log('\n✅ Calendar Configuration:');
    console.log(JSON.stringify(calendar, null, 2));
    
    // Check for key settings
    console.log('\n📊 Key Settings:');
    console.log(`   Name: ${calendar.name || 'N/A'}`);
    console.log(`   Timezone: ${calendar.timezone || 'N/A'}`);
    console.log(`   Slot Duration: ${calendar.slotDuration || calendar.duration || 'N/A'} minutes`);
    console.log(`   Business Hours: ${calendar.businessHours ? JSON.stringify(calendar.businessHours) : 'N/A'}`);
    console.log(`   Start Time: ${calendar.startTime || calendar.businessHours?.start || 'N/A'}`);
    console.log(`   End Time: ${calendar.endTime || calendar.businessHours?.end || 'N/A'}`);
    console.log(`   Interval: ${calendar.interval || calendar.slotInterval || 'N/A'} minutes`);
    
    // Check if we can get availability settings
    if (calendar.availability) {
      console.log(`\n📅 Availability Settings:`);
      console.log(JSON.stringify(calendar.availability, null, 2));
    }
    
    // Get actual slots for today to see what's being returned
    console.log('\n\n🔍 Checking Actual Slots for Today...');
    const today = new Date();
    const todayStr = today.toISOString().split('T')[0];
    const startTimestamp = new Date(todayStr + 'T00:00:00Z').getTime();
    const endTimestamp = new Date(todayStr + 'T23:59:59Z').getTime();
    
    const slots = await ghlApiRequest(
      'GET',
      `/calendars/${GHL_CALENDAR_ID}/free-slots?startDate=${startTimestamp}&endDate=${endTimestamp}&timezone=Europe/London`
    );
    
    console.log('\n📊 Slots Returned for Today:');
    if (slots[todayStr] && slots[todayStr].slots) {
      const slotTimes = slots[todayStr].slots.map(s => {
        const d = new Date(s);
        return d.toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit' });
      });
      console.log(`   Total slots: ${slotTimes.length}`);
      console.log(`   First slot: ${slotTimes[0] || 'N/A'}`);
      console.log(`   Last slot: ${slotTimes[slotTimes.length - 1] || 'N/A'}`);
      console.log(`   Sample slots: ${slotTimes.slice(0, 10).join(', ')}${slotTimes.length > 10 ? '...' : ''}`);
      
      // Check interval
      if (slotTimes.length >= 2) {
        const first = new Date(slots[todayStr].slots[0]);
        const second = new Date(slots[todayStr].slots[1]);
        const interval = (second - first) / (1000 * 60); // minutes
        console.log(`   ⏱️  Actual interval: ${interval} minutes`);
      }
    } else {
      console.log('   No slots found for today');
    }
    
    console.log('\n\n✅ Configuration Check Complete!');
    console.log('\n📝 What to Check:');
    console.log('   1. Slot Duration should be 20 minutes');
    console.log('   2. Start time should be 9:00 AM (09:00)');
    console.log('   3. End time should be 6:00 PM (18:00)');
    console.log('   4. Interval should be 20 minutes (or match slot duration)');
    console.log('\n💡 If settings are wrong, update them in GHL Dashboard:');
    console.log('   - Go to Calendar settings');
    console.log('   - Update slot duration to 20 minutes');
    console.log('   - Set business hours: 9:00 AM - 6:00 PM');
    
  } catch (error) {
    console.error('\n❌ Error checking calendar:', error.message);
    if (error.response) {
      console.error('   Response:', error.response.data);
    }
  }
}

checkCalendarConfig();

