import dotenv from 'dotenv';
import { getContact } from '../services/ghl/contacts.js';
import { updateConfirmationStatus } from '../services/ghl/confirmation.js';

dotenv.config();

const TEST_PHONE = process.env.TEST_PHONE || '+4440579734';

async function testStatusUpdateDirectly() {
  console.log('🧪 Testing Status Update Directly\n');
  console.log(`📞 Test Phone: ${TEST_PHONE}\n`);

  try {
    // Step 1: Get contact before update
    console.log('📋 Step 1: Getting contact before update...');
    const contactBefore = await getContact({ phone: TEST_PHONE });
    if (!contactBefore) {
      console.error('❌ Contact not found');
      return;
    }

    console.log(`✅ Contact found: ${contactBefore.id}`);
    console.log(`   Current custom fields:`, contactBefore.customFields?.length || 0);
    
    const statusFieldBefore = contactBefore.customFields?.find(
      f => f.id === process.env.GHL_FIELD_CONFIRMATION_STATUS
    );
    console.log(`   Current status: "${statusFieldBefore?.value || 'none'}"\n`);

    // Step 2: Update status to "confirmed"
    console.log('📝 Step 2: Updating status to "confirmed"...');
    const result = await updateConfirmationStatus({
      status: 'confirmed',
      phone: TEST_PHONE
    });

    console.log('✅ Update result:', result);
    console.log('');

    // Step 3: Wait for GHL sync
    console.log('⏳ Step 3: Waiting 5 seconds for GHL sync...');
    await new Promise(resolve => setTimeout(resolve, 5000));

    // Step 4: Get contact after update
    console.log('📋 Step 4: Getting contact after update...');
    const contactAfter = await getContact({ phone: TEST_PHONE });
    
    const statusFieldAfter = contactAfter?.customFields?.find(
      f => f.id === process.env.GHL_FIELD_CONFIRMATION_STATUS
    );

    console.log(`   Status field found: ${statusFieldAfter ? 'YES' : 'NO'}`);
    if (statusFieldAfter) {
      console.log(`   Status value: "${statusFieldAfter.value}"`);
      console.log(`   Expected: "confirmed"`);
      console.log(`   Match: ${statusFieldAfter.value === 'confirmed' ? '✅ YES' : '❌ NO'}`);
    } else {
      console.log('   ⚠️  Status field not found in contact');
      console.log('   Available custom fields:', contactAfter?.customFields?.map(f => f.id).join(', ') || 'none');
    }

    console.log('\n' + '='.repeat(60));
    if (statusFieldAfter && statusFieldAfter.value === 'confirmed') {
      console.log('✅ SUCCESS: Status update is working correctly!');
    } else {
      console.log('❌ ISSUE: Status update may not be working');
      console.log('   Check:');
      console.log('   1. Is GHL_FIELD_CONFIRMATION_STATUS correct?');
      console.log('   2. Does the contact have permission to update custom fields?');
      console.log('   3. Is the custom field ID correct in GHL?');
    }
    console.log('='.repeat(60));

  } catch (error) {
    console.error('❌ Error:', error.message);
    if (error.stack) {
      console.error(error.stack);
    }
  }
}

testStatusUpdateDirectly();

