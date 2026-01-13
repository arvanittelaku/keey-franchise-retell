/**
 * Diagnose GHL 403 Error
 * 
 * Tests various scenarios to identify the root cause
 */

import dotenv from 'dotenv';
import axios from 'axios';

dotenv.config();

const GHL_API_KEY = process.env.GHL_API_KEY;
const GHL_LOCATION_ID = process.env.GHL_LOCATION_ID;
const BASE_URL = 'https://services.leadconnectorhq.com';

if (!GHL_API_KEY || !GHL_LOCATION_ID) {
  console.error('❌ GHL_API_KEY and GHL_LOCATION_ID must be set in .env');
  process.exit(1);
}

async function testRequest(method, endpoint, data = null) {
  try {
    const config = {
      method,
      url: `${BASE_URL}${endpoint}`,
      headers: {
        'Authorization': `Bearer ${GHL_API_KEY}`,
        'Version': '2021-07-28',
        'Content-Type': 'application/json'
      },
      timeout: 10000
    };

    if (data) {
      config.data = data;
    }

    const response = await axios(config);
    return { success: true, status: response.status, data: response.data };
  } catch (error) {
    return {
      success: false,
      status: error.response?.status,
      error: error.response?.data || error.message,
      headers: error.response?.headers
    };
  }
}

async function diagnose() {
  console.log('🔍 GHL API 403 Error Diagnosis');
  console.log('='.repeat(80));
  console.log(`\n📍 Location ID: ${GHL_LOCATION_ID}`);
  console.log(`🔑 API Key Format: ${GHL_API_KEY.substring(0, 20)}... (${GHL_API_KEY.length} chars)`);
  
  if (GHL_API_KEY.length < 100) {
    console.log('   ⚠️  API Key seems short - newer tokens are 250+ characters');
  } else {
    console.log('   ✅ API Key length looks correct');
  }
  console.log('');

  // Test 1: Can we read contacts? (This worked in previous test)
  console.log('Test 1: Can we READ contacts?');
  const test1 = await testRequest('GET', `/contacts?locationId=${GHL_LOCATION_ID}`);
  if (test1.success) {
    console.log(`   ✅ SUCCESS! Can read contacts (${test1.data?.contacts?.length || 0} found)`);
    console.log('   → Token has READ access to this location');
  } else {
    console.log(`   ❌ FAILED: ${test1.status} - ${JSON.stringify(test1.error).substring(0, 100)}`);
    console.log('   → Token does NOT have READ access');
  }
  console.log('');

  // Test 2: Try to create contact with locationId in body
  console.log('Test 2: Can we CREATE contact with locationId in body?');
  const uniqueEmail = `test-${Date.now()}@example.com`;
  const uniquePhone = `+4412345${Math.floor(Math.random() * 10000)}`;
  const test2 = await testRequest('POST', '/contacts/', {
    firstName: 'Test',
    lastName: 'Diagnosis',
    email: uniqueEmail,
    phone: uniquePhone,
    locationId: GHL_LOCATION_ID
  });
  
  if (test2.success) {
    console.log(`   ✅ SUCCESS! Contact created: ${test2.data?.contact?.id || 'N/A'}`);
    console.log('   → Token has CREATE access to this location');
    console.log('   → Endpoint format is CORRECT');
    
    // Clean up - delete the test contact
    if (test2.data?.contact?.id) {
      try {
        await testRequest('DELETE', `/contacts/${test2.data.contact.id}?locationId=${GHL_LOCATION_ID}`);
        console.log('   → Test contact deleted');
      } catch (e) {
        // Ignore cleanup errors
      }
    }
  } else {
    console.log(`   ❌ FAILED: ${test2.status}`);
    const errorMsg = JSON.stringify(test2.error).substring(0, 200);
    console.log(`   Error: ${errorMsg}`);
    
    if (test2.status === 403) {
      console.log('\n   🔍 403 ERROR ANALYSIS:');
      console.log('   → Token does NOT have CREATE access to this location');
      console.log('   → Possible causes:');
      console.log('      1. Token was created in different location');
      console.log('      2. Token missing "contacts.write" scope');
      console.log('      3. Location has restrictions');
      console.log('      4. Token is expired or invalid');
    } else if (test2.status === 400) {
      console.log('   → Endpoint works, but request format might be wrong');
    }
  }
  console.log('');

  // Test 3: Check token info (if possible)
  console.log('Test 3: Checking token validity...');
  try {
    // Try to get location info to verify token works
    const test3 = await testRequest('GET', `/locations/${GHL_LOCATION_ID}`);
    if (test3.success) {
      console.log(`   ✅ Token can access location info`);
      console.log(`   → Location name: ${test3.data?.location?.name || 'N/A'}`);
    } else {
      console.log(`   ⚠️  Cannot access location info: ${test3.status}`);
    }
  } catch (e) {
    console.log('   ⚠️  Cannot verify location access');
  }
  console.log('');

  // Summary and recommendations
  console.log('\n' + '='.repeat(80));
  console.log('📊 DIAGNOSIS SUMMARY');
  console.log('='.repeat(80));

  if (test1.success && test2.success) {
    console.log('\n✅ Everything works! Your token has full access.');
    console.log('   The 403 errors you saw earlier might have been:');
    console.log('   - Temporary issues');
    console.log('   - Rate limiting');
    console.log('   - Specific endpoint issues');
  } else if (test1.success && !test2.success) {
    console.log('\n⚠️  PARTIAL ACCESS:');
    console.log('   ✅ Can READ contacts');
    console.log('   ❌ Cannot CREATE contacts');
    console.log('\n   🔧 FIX:');
    console.log('   1. Verify token has "contacts.write" or "contacts.create" scope');
    console.log('   2. Verify token was created in location: ' + GHL_LOCATION_ID);
    console.log('   3. Regenerate token with all scopes enabled');
  } else {
    console.log('\n❌ NO ACCESS:');
    console.log('   ❌ Cannot READ contacts');
    console.log('   ❌ Cannot CREATE contacts');
    console.log('\n   🔧 FIX:');
    console.log('   1. Verify token is correct');
    console.log('   2. Verify location ID is correct');
    console.log('   3. Verify token was created in this location');
    console.log('   4. Regenerate token');
  }

  console.log('\n💡 RECOMMENDED ACTIONS:');
  console.log('   1. Go to GHL Dashboard → Settings → Private Integrations');
  console.log('   2. Check which location the token was created in');
  console.log('   3. Verify it matches: ' + GHL_LOCATION_ID);
  console.log('   4. If different, recreate token in correct location');
  console.log('   5. Enable ALL required scopes');
  console.log('   6. Update .env with new token');
  console.log('   7. Restart server and test again\n');
}

diagnose().catch(error => {
  console.error('❌ Fatal error:', error.message);
  process.exit(1);
});

