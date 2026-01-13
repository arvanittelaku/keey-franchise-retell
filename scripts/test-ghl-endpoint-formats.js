/**
 * Test Different GHL API Endpoint Formats
 * 
 * Tests various endpoint formats to find the correct one for Private Integration Tokens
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

const testContact = {
  firstName: 'Test',
  lastName: 'User',
  email: 'test@example.com',
  phone: '+441234567890'
};

async function testEndpoint(name, method, endpoint, data = null, headers = {}) {
  try {
    const config = {
      method,
      url: `${BASE_URL}${endpoint}`,
      headers: {
        'Authorization': `Bearer ${GHL_API_KEY}`,
        'Version': '2021-07-28',
        'Content-Type': 'application/json',
        ...headers
      },
      timeout: 10000
    };

    if (data) {
      config.data = data;
    }

    const response = await axios(config);
    
    return {
      success: true,
      status: response.status,
      data: response.data
    };
  } catch (error) {
    return {
      success: false,
      status: error.response?.status,
      error: error.response?.data || error.message
    };
  }
}

async function runTests() {
  console.log('🧪 Testing GHL API Endpoint Formats');
  console.log('='.repeat(80));
  console.log(`\n📍 Location ID: ${GHL_LOCATION_ID}`);
  console.log(`🔑 API Key: ${GHL_API_KEY.substring(0, 20)}...\n`);

  const tests = [];

  // Test 1: GET /contacts with locationId query
  console.log('Test 1: GET /contacts?locationId={locationId}');
  const test1 = await testEndpoint(
    'GET contacts query',
    'GET',
    `/contacts?locationId=${GHL_LOCATION_ID}`
  );
  tests.push({ name: 'GET /contacts?locationId', ...test1 });
  console.log(`   Status: ${test1.status}`);
  if (test1.success) {
    console.log(`   ✅ SUCCESS! Contacts found: ${test1.data?.contacts?.length || 0}`);
  } else {
    console.log(`   ❌ FAILED: ${JSON.stringify(test1.error).substring(0, 100)}`);
  }
  console.log('');

  // Test 2: GET /locations/{locationId}/contacts
  console.log('Test 2: GET /locations/{locationId}/contacts');
  const test2 = await testEndpoint(
    'GET contacts path',
    'GET',
    `/locations/${GHL_LOCATION_ID}/contacts`
  );
  tests.push({ name: 'GET /locations/{id}/contacts', ...test2 });
  console.log(`   Status: ${test2.status}`);
  if (test2.success) {
    console.log(`   ✅ SUCCESS! Contacts found: ${test2.data?.contacts?.length || 0}`);
  } else {
    console.log(`   ❌ FAILED: ${JSON.stringify(test2.error).substring(0, 100)}`);
  }
  console.log('');

  // Test 3: POST /contacts with locationId in body
  console.log('Test 3: POST /contacts/ with locationId in body');
  const test3 = await testEndpoint(
    'POST contacts body',
    'POST',
    '/contacts/',
    { ...testContact, locationId: GHL_LOCATION_ID }
  );
  tests.push({ name: 'POST /contacts/ (body)', ...test3 });
  console.log(`   Status: ${test3.status}`);
  if (test3.success) {
    console.log(`   ✅ SUCCESS! Contact created: ${test3.data?.contact?.id || 'N/A'}`);
  } else {
    console.log(`   ❌ FAILED: ${JSON.stringify(test3.error).substring(0, 100)}`);
  }
  console.log('');

  // Test 4: POST /contacts?locationId={locationId} with locationId in body
  console.log('Test 4: POST /contacts?locationId={locationId} with locationId in body');
  const test4 = await testEndpoint(
    'POST contacts query+body',
    'POST',
    `/contacts?locationId=${GHL_LOCATION_ID}`,
    { ...testContact, locationId: GHL_LOCATION_ID }
  );
  tests.push({ name: 'POST /contacts?locationId (query+body)', ...test4 });
  console.log(`   Status: ${test4.status}`);
  if (test4.success) {
    console.log(`   ✅ SUCCESS! Contact created: ${test4.data?.contact?.id || 'N/A'}`);
  } else {
    console.log(`   ❌ FAILED: ${JSON.stringify(test4.error).substring(0, 100)}`);
  }
  console.log('');

  // Test 5: POST /contacts?locationId={locationId} without locationId in body
  console.log('Test 5: POST /contacts?locationId={locationId} without locationId in body');
  const test5 = await testEndpoint(
    'POST contacts query only',
    'POST',
    `/contacts?locationId=${GHL_LOCATION_ID}`,
    testContact // No locationId in body
  );
  tests.push({ name: 'POST /contacts?locationId (query only)', ...test5 });
  console.log(`   Status: ${test5.status}`);
  if (test5.success) {
    console.log(`   ✅ SUCCESS! Contact created: ${test5.data?.contact?.id || 'N/A'}`);
  } else {
    console.log(`   ❌ FAILED: ${JSON.stringify(test5.error).substring(0, 100)}`);
  }
  console.log('');

  // Test 6: POST /locations/{locationId}/contacts
  console.log('Test 6: POST /locations/{locationId}/contacts');
  const test6 = await testEndpoint(
    'POST contacts path',
    'POST',
    `/locations/${GHL_LOCATION_ID}/contacts`,
    testContact // No locationId in body
  );
  tests.push({ name: 'POST /locations/{id}/contacts', ...test6 });
  console.log(`   Status: ${test6.status}`);
  if (test6.success) {
    console.log(`   ✅ SUCCESS! Contact created: ${test6.data?.contact?.id || 'N/A'}`);
  } else {
    console.log(`   ❌ FAILED: ${JSON.stringify(test6.error).substring(0, 100)}`);
  }
  console.log('');

  // Test 7: Without Version header
  console.log('Test 7: GET /contacts?locationId={locationId} WITHOUT Version header');
  const test7 = await testEndpoint(
    'GET contacts no version',
    'GET',
    `/contacts?locationId=${GHL_LOCATION_ID}`,
    null,
    { 'Version': undefined } // Remove version header
  );
  tests.push({ name: 'GET /contacts (no version)', ...test7 });
  console.log(`   Status: ${test7.status}`);
  if (test7.success) {
    console.log(`   ✅ SUCCESS! Contacts found: ${test7.data?.contacts?.length || 0}`);
  } else {
    console.log(`   ❌ FAILED: ${JSON.stringify(test7.error).substring(0, 100)}`);
  }
  console.log('');

  // Summary
  console.log('\n' + '='.repeat(80));
  console.log('📊 TEST SUMMARY');
  console.log('='.repeat(80));

  const successful = tests.filter(t => t.success);
  const failed = tests.filter(t => !t.success);

  console.log(`\n✅ Successful: ${successful.length}/${tests.length}`);
  successful.forEach(test => {
    console.log(`   ✅ ${test.name} - Status: ${test.status}`);
  });

  console.log(`\n❌ Failed: ${failed.length}/${tests.length}`);
  failed.forEach(test => {
    console.log(`   ❌ ${test.name} - Status: ${test.status}`);
    if (test.error) {
      const errorStr = JSON.stringify(test.error).substring(0, 150);
      console.log(`      Error: ${errorStr}`);
    }
  });

  // Recommendations
  console.log('\n' + '='.repeat(80));
  console.log('💡 RECOMMENDATIONS');
  console.log('='.repeat(80));

  if (successful.length > 0) {
    const bestTest = successful[0];
    console.log(`\n✅ Use this format: ${bestTest.name}`);
    console.log('   Update your code to use this endpoint format.');
  } else {
    console.log('\n⚠️  All tests failed. Possible issues:');
    console.log('   1. API key might be invalid or expired');
    console.log('   2. Location ID might be incorrect');
    console.log('   3. Token might not have required scopes');
    console.log('   4. Token might be created for different location');
    console.log('   5. Account might have restrictions');
    console.log('\n💡 Next steps:');
    console.log('   - Verify API key is correct and not expired');
    console.log('   - Verify location ID matches the location where token was created');
    console.log('   - Check GHL dashboard for any account restrictions');
    console.log('   - Try regenerating the API key');
  }

  console.log('');
}

runTests().catch(error => {
  console.error('❌ Fatal error:', error.message);
  process.exit(1);
});

