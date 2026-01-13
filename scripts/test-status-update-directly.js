import dotenv from 'dotenv';
import { getContact } from '../services/ghl/contacts.js';
import { ghlApiRequest } from '../services/ghl/client.js';

dotenv.config();

const TEST_PHONE = process.env.TEST_PHONE || '+4440579734';
const GHL_FIELD_CONFIRMATION_STATUS = process.env.GHL_FIELD_CONFIRMATION_STATUS;

async function testStatusUpdateDirectly() {
  console.log('🧪 Testing Status Update Directly\n');

  if (!GHL_FIELD_CONFIRMATION_STATUS) {
    console.error('❌ GHL_FIELD_CONFIRMATION_STATUS not set in .env');
    process.exit(1);
  }

  try {
    // Step 1: Get contact
    console.log('📝 Step 1: Getting contact...');
    const contact = await getContact({ phone: TEST_PHONE });
    
    if (!contact || !contact.id) {
      console.error('❌ Contact not found');
      process.exit(1);
    }

    console.log(`✅ Contact found: ${contact.id}`);
    console.log(`   Name: ${contact.firstName || ''} ${contact.lastName || ''}`);
    console.log(`   Phone: ${contact.phone}\n`);

    // Step 2: Check current status
    console.log('📋 Step 2: Checking current status...');
    const statusField = contact.customFields?.find(
      f => f.id === GHL_FIELD_CONFIRMATION_STATUS
    );
    
    if (statusField) {
      console.log(`   Current status: "${statusField.value || 'empty'}"`);
    } else {
      console.log('   Current status: Field not found (will be created)\n');
    }

    // Step 3: Update to "test_status_1"
    console.log('\n🔄 Step 3: Updating status to "test_status_1"...');
    await ghlApiRequest('PUT', `/contacts/${contact.id}`, {
      customFields: [
        {
          id: GHL_FIELD_CONFIRMATION_STATUS,
          value: 'test_status_1'
        }
      ]
    });
    console.log('✅ Update sent to GHL');

    // Step 4: Wait and verify
    console.log('\n⏳ Step 4: Waiting 5 seconds for GHL sync...');
    await new Promise(resolve => setTimeout(resolve, 5000));

    const contact2 = await getContact({ phone: TEST_PHONE });
    const statusField2 = contact2.customFields?.find(
      f => f.id === GHL_FIELD_CONFIRMATION_STATUS
    );

    if (statusField2 && statusField2.value === 'test_status_1') {
      console.log('✅ Status update verified: "test_status_1"');
    } else {
      console.log(`❌ Status update failed. Expected "test_status_1", got "${statusField2?.value || 'nothing'}"`);
    }

    // Step 5: Update to "test_status_2"
    console.log('\n🔄 Step 5: Updating status to "test_status_2"...');
    await ghlApiRequest('PUT', `/contacts/${contact.id}`, {
      customFields: [
        {
          id: GHL_FIELD_CONFIRMATION_STATUS,
          value: 'test_status_2'
        }
      ]
    });
    console.log('✅ Update sent to GHL');

    // Step 6: Wait and verify
    console.log('\n⏳ Step 6: Waiting 5 seconds for GHL sync...');
    await new Promise(resolve => setTimeout(resolve, 5000));

    const contact3 = await getContact({ phone: TEST_PHONE });
    const statusField3 = contact3.customFields?.find(
      f => f.id === GHL_FIELD_CONFIRMATION_STATUS
    );

    if (statusField3 && statusField3.value === 'test_status_2') {
      console.log('✅ Status update verified: "test_status_2"');
      console.log('\n✅ CONCLUSION: Status updates are working correctly!');
    } else {
      console.log(`❌ Status update failed. Expected "test_status_2", got "${statusField3?.value || 'nothing'}"`);
      console.log('\n❌ CONCLUSION: Status updates are NOT persisting in GHL');
      console.log('   This needs to be fixed before deployment!');
    }

    // Step 7: Clean up - set back to empty or original
    console.log('\n🧹 Step 7: Cleaning up...');
    await ghlApiRequest('PUT', `/contacts/${contact.id}`, {
      customFields: [
        {
          id: GHL_FIELD_CONFIRMATION_STATUS,
          value: ''
        }
      ]
    });
    console.log('✅ Cleanup complete\n');

  } catch (error) {
    console.error('❌ Error:', error.message);
    if (error.response) {
      console.error('   Response:', error.response.data);
    }
    process.exit(1);
  }
}

testStatusUpdateDirectly();

