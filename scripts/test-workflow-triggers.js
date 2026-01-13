import dotenv from 'dotenv';
import { updateConfirmationStatus } from '../services/ghl/confirmation.js';

dotenv.config();

const TEST_PHONE = process.env.TEST_PHONE || '+4440579734';

// Colors for console output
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

async function testWorkflowTriggers() {
  log('\n' + '='.repeat(70), 'blue');
  log('🧪 TESTING WORKFLOW TRIGGERS', 'blue');
  log('='.repeat(70) + '\n', 'blue');

  log(`📞 Test Phone: ${TEST_PHONE}\n`, 'cyan');

  // Check if workflow IDs are configured
  const confirmedId = process.env.GHL_WORKFLOW_CONFIRMED_ID;
  const cancelledId = process.env.GHL_WORKFLOW_CANCELLED_ID;
  const rescheduledId = process.env.GHL_WORKFLOW_RESCHEDULED_ID;

  log('📋 Workflow IDs Configuration:', 'cyan');
  log(`  ✅ Confirmed: ${confirmedId ? '✅ Set' : '❌ Not set'}`, confirmedId ? 'green' : 'red');
  log(`  ✅ Cancelled: ${cancelledId ? '✅ Set' : '❌ Not set'}`, cancelledId ? 'green' : 'red');
  log(`  ✅ Rescheduled: ${rescheduledId ? '✅ Set' : '❌ Not set'}`, rescheduledId ? 'green' : 'red');
  log('');

  if (!confirmedId || !cancelledId || !rescheduledId) {
    log('⚠️  Some workflow IDs are not set in .env', 'yellow');
    log('   The workflows will still trigger automatically via "Contact Changed" trigger', 'yellow');
    log('   But API triggers will be skipped\n', 'yellow');
  }

  log('🧪 Testing Status Updates (Workflows will trigger automatically)...\n', 'cyan');

  // Test 1: Confirmed
  log('📝 Test 1: Update to "confirmed"', 'yellow');
  try {
    const result1 = await updateConfirmationStatus({
      status: 'confirmed',
      phone: TEST_PHONE
    });
    log(`  ✅ Status updated: ${result1.success ? 'SUCCESS' : 'FAILED'}`, result1.success ? 'green' : 'red');
    log(`  📋 Message: ${result1.message}`, 'cyan');
    log('  ⏳ Workflow should trigger automatically (check GHL dashboard)\n', 'yellow');
  } catch (error) {
    log(`  ❌ Error: ${error.message}`, 'red');
  }

  // Wait a bit
  await new Promise(resolve => setTimeout(resolve, 2000));

  // Test 2: Cancelled
  log('📝 Test 2: Update to "cancelled"', 'yellow');
  try {
    const result2 = await updateConfirmationStatus({
      status: 'cancelled',
      phone: TEST_PHONE
    });
    log(`  ✅ Status updated: ${result2.success ? 'SUCCESS' : 'FAILED'}`, result2.success ? 'green' : 'red');
    log(`  📋 Message: ${result2.message}`, 'cyan');
    log('  ⏳ Workflow should trigger automatically (check GHL dashboard)\n', 'yellow');
  } catch (error) {
    log(`  ❌ Error: ${error.message}`, 'red');
  }

  // Wait a bit
  await new Promise(resolve => setTimeout(resolve, 2000));

  // Test 3: Rescheduled
  log('📝 Test 3: Update to "rescheduled"', 'yellow');
  try {
    const result3 = await updateConfirmationStatus({
      status: 'rescheduled',
      phone: TEST_PHONE
    });
    log(`  ✅ Status updated: ${result3.success ? 'SUCCESS' : 'FAILED'}`, result3.success ? 'green' : 'red');
    log(`  📋 Message: ${result3.message}`, 'cyan');
    log('  ⏳ Workflow should trigger automatically (check GHL dashboard)\n', 'yellow');
  } catch (error) {
    log(`  ❌ Error: ${error.message}`, 'red');
  }

  log('\n' + '='.repeat(70), 'blue');
  log('✅ TEST COMPLETE', 'blue');
  log('='.repeat(70) + '\n', 'blue');

  log('📋 Next Steps:', 'yellow');
  log('  1. Check GHL dashboard → Workflows → Execution Logs', 'yellow');
  log('  2. Verify that workflows were triggered for each status change', 'yellow');
  log('  3. Check if SMS messages were sent (if configured in workflows)', 'yellow');
  log('  4. Check if tags were added (if configured in workflows)', 'yellow');
  log('');
}

testWorkflowTriggers().catch(error => {
  console.error('❌ Fatal error:', error);
  process.exit(1);
});

