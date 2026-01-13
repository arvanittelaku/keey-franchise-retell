import dotenv from 'dotenv';
dotenv.config();

import { ghlApiRequest } from '../services/ghl/client.js';

const TEST_PHONE = process.env.TEST_PHONE || '+4440579734';

async function verifyWorkflowTriggers() {
  console.log('\n======================================================================');
  console.log('🔍 VERIFYING WORKFLOW TRIGGER CONDITIONS');
  console.log('======================================================================\n');

  try {
    // Get test contact using the getContact function
    console.log(`📞 Finding contact: ${TEST_PHONE}`);
    const { getContact } = await import('../services/ghl/contacts.js');
    const contact = await getContact({ phone: TEST_PHONE });
    
    if (!contact || !contact.id) {
      console.log('❌ Contact not found');
      return;
    }

    const contactId = contact.id;
    console.log(`✅ Found contact: ${contact.name || contactId} (${contactId})\n`);

    // Get current custom field value
    const contactDetails = await ghlApiRequest('GET', `/contacts/${contactId}`);
    const customFields = contactDetails.contact?.customFields || contactDetails.customFields || [];
    
    const confirmationField = customFields.find(f => 
      f.id === process.env.GHL_FIELD_CONFIRMATION_STATUS ||
      f.name?.toLowerCase().includes('confirmation')
    );

    console.log('📋 Current Custom Field Value:');
    if (confirmationField) {
      console.log(`   Field ID: ${confirmationField.id}`);
      console.log(`   Field Name: ${confirmationField.name || 'N/A'}`);
      console.log(`   Current Value: "${confirmationField.value}"`);
      console.log(`   Value Type: ${typeof confirmationField.value}`);
    } else {
      console.log('   ⚠️ Confirmation status field not found');
    }

    console.log('\n📋 Expected Values (from code):');
    console.log('   - "confirmed" (lowercase)');
    console.log('   - "cancelled" (lowercase)');
    console.log('   - "rescheduled" (lowercase)');

    console.log('\n📋 Workflow Trigger Checklist:');
    console.log('   For "Appointment Cancelled - Follow-up":');
    console.log('   [ ] Trigger: "Contact Changed"');
    console.log('   [ ] Field: "Appointment Confirmation Status" (or matching field)');
    console.log('   [ ] Operator: "Equals" (NOT "Has changed to")');
    console.log('   [ ] Value: "cancelled" (lowercase, exact match)');
    console.log('\n   For "Appointment Rescheduled - Follow-up":');
    console.log('   [ ] Trigger: "Contact Changed"');
    console.log('   [ ] Field: "Appointment Confirmation Status" (or matching field)');
    console.log('   [ ] Operator: "Equals" (NOT "Has changed to")');
    console.log('   [ ] Value: "rescheduled" (lowercase, exact match)');

    console.log('\n💡 Most Common Issues:');
    console.log('   1. Operator is "Has changed to" instead of "Equals"');
    console.log('   2. Value has wrong capitalization (e.g., "Cancelled" instead of "cancelled")');
    console.log('   3. Value doesn\'t match exactly (e.g., "cancel" instead of "cancelled")');
    console.log('   4. Field name doesn\'t match (check the exact field name in GHL)');

    console.log('\n✅ Next Steps:');
    console.log('   1. Go to each workflow → Builder');
    console.log('   2. Click on "Contact Changed" trigger');
    console.log('   3. Check the filter condition');
    console.log('   4. Make sure:');
    console.log('      - Operator is "Equals"');
    console.log('      - Value is lowercase: "cancelled" or "rescheduled"');
    console.log('      - Value matches exactly what\'s shown above');
    console.log('   5. Save and test again');

  } catch (error) {
    console.error('❌ Error:', error.message);
    console.error(error);
  }
}

verifyWorkflowTriggers().catch(console.error);

