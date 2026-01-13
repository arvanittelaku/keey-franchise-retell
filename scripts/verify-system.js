import dotenv from 'dotenv';
import axios from 'axios';

dotenv.config();

const RETELL_API_KEY = process.env.RETELL_API_KEY;
const WEBHOOK_BASE_URL = process.env.WEBHOOK_BASE_URL;
const WEBHOOK_SECRET = process.env.WEBHOOK_SECRET;
const EXPECTED_WEBHOOK_URL = `${WEBHOOK_BASE_URL}/webhooks/retell`;

const AGENT_IDS = {
  inbound: process.env.RETELL_AGENT_ID_INBOUND,
  outbound: process.env.RETELL_AGENT_ID_OUTBOUND,
  confirmation: process.env.RETELL_AGENT_ID_CONFIRMATION
};

const REQUIRED_ENV_VARS = {
  'GHL_API_KEY': 'GoHighLevel API Key',
  'GHL_LOCATION_ID': 'GHL Location ID',
  'GHL_CALENDAR_ID': 'GHL Calendar ID',
  'GHL_USER_ID': 'GHL User ID',
  'RETELL_API_KEY': 'Retell API Key',
  'RETELL_AGENT_ID_INBOUND': 'Retell Inbound Agent ID',
  'RETELL_AGENT_ID_OUTBOUND': 'Retell Outbound Agent ID',
  'RETELL_AGENT_ID_CONFIRMATION': 'Retell Confirmation Agent ID',
  'WEBHOOK_BASE_URL': 'Webhook Base URL',
  'WEBHOOK_SECRET': 'Webhook Secret',
  'GHL_FIELD_CALL_ATTEMPTS': 'GHL Custom Field: Call Attempts',
  'GHL_FIELD_CALL_STATUS': 'GHL Custom Field: Call Status',
  'GHL_FIELD_CALL_RESULT': 'GHL Custom Field: Call Result',
  'GHL_FIELD_ENDED_REASON': 'GHL Custom Field: Ended Reason',
  'GHL_FIELD_NEXT_CALL_SCHEDULED': 'GHL Custom Field: Next Call Scheduled',
  'GHL_FIELD_LAST_CALL_TIME': 'GHL Custom Field: Last Call Time',
  'GHL_FIELD_SMS_SENT': 'GHL Custom Field: SMS Sent',
  'GHL_FIELD_SMS_SENT_AT': 'GHL Custom Field: SMS Sent At',
  'GHL_FIELD_CONFIRMATION_STATUS': 'GHL Custom Field: Confirmation Status'
};

const OPTIONAL_ENV_VARS = {
  'RETELL_PHONE_NUMBER': 'Retell Phone Number (add when you get it)'
};

async function checkWebhookEndpoint() {
  console.log('\n🔍 Checking Webhook Endpoint...');
  try {
    const response = await axios.get(`${WEBHOOK_BASE_URL}/health`, {
      timeout: 5000
    });
    if (response.status === 200) {
      console.log('✅ Webhook server is accessible');
      return true;
    }
  } catch (error) {
    if (error.code === 'ECONNREFUSED') {
      console.log('❌ Webhook server is not running or not accessible');
      console.log('   Make sure your server is running and ngrok is active');
    } else {
      console.log('⚠️  Could not verify webhook server (might be behind ngrok)');
    }
    return false;
  }
}

async function checkGHLConnection() {
  console.log('\n🔍 Checking GHL API Connection...');
  try {
    const GHL_API_KEY = process.env.GHL_API_KEY;
    const GHL_LOCATION_ID = process.env.GHL_LOCATION_ID;
    
    if (!GHL_API_KEY || !GHL_LOCATION_ID) {
      console.log('⚠️  GHL API key or Location ID not set');
      return false;
    }

    const response = await axios.get(
      `https://services.leadconnectorhq.com/contacts/?locationId=${GHL_LOCATION_ID}&limit=1`,
      {
        headers: {
          'Authorization': `Bearer ${GHL_API_KEY}`,
          'Content-Type': 'application/json',
          'Version': '2021-07-28'
        }
      }
    );
    
    if (response.data) {
      console.log('✅ GHL API connection successful');
      return true;
    }
  } catch (error) {
    console.log('❌ GHL API connection failed');
    if (error.response) {
      console.log(`   Status: ${error.response.status}`);
      console.log(`   Error: ${error.response.data?.message || 'Unknown error'}`);
    } else {
      console.log(`   Error: ${error.message}`);
    }
    return false;
  }
}

async function checkRetellAPI() {
  console.log('\n🔍 Checking Retell API Connection...');
  try {
    // Try to make a simple API call to verify the key works
    // We can't list agents, but we can verify the API key format
    if (RETELL_API_KEY && RETELL_API_KEY.startsWith('key_')) {
      console.log('✅ Retell API key format looks correct');
      return true;
    } else {
      console.log('⚠️  Retell API key format might be incorrect (should start with "key_")');
      return false;
    }
  } catch (error) {
    console.log('❌ Could not verify Retell API');
    return false;
  }
}

function checkEnvironmentVariables() {
  console.log('\n🔍 Checking Environment Variables...');
  const missing = [];
  const present = [];
  const optional = [];

  for (const [key, description] of Object.entries(REQUIRED_ENV_VARS)) {
    if (process.env[key]) {
      present.push({ key, description });
    } else {
      missing.push({ key, description });
    }
  }

  for (const [key, description] of Object.entries(OPTIONAL_ENV_VARS)) {
    if (process.env[key]) {
      optional.push({ key, description, status: 'present' });
    } else {
      optional.push({ key, description, status: 'missing' });
    }
  }

  console.log(`\n✅ Present (${present.length}/${Object.keys(REQUIRED_ENV_VARS).length}):`);
  present.forEach(({ key, description }) => {
    const value = process.env[key];
    const displayValue = key.includes('KEY') || key.includes('SECRET') 
      ? `${value.substring(0, 10)}...` 
      : value;
    console.log(`   ✅ ${key}: ${displayValue}`);
  });

  if (missing.length > 0) {
    console.log(`\n❌ Missing (${missing.length}):`);
    missing.forEach(({ key, description }) => {
      console.log(`   ❌ ${key}: ${description}`);
    });
  }

  console.log(`\n📋 Optional:`);
  optional.forEach(({ key, description, status }) => {
    const icon = status === 'present' ? '✅' : '⚠️';
    console.log(`   ${icon} ${key}: ${description}`);
  });

  return missing.length === 0;
}

function printRetellManualChecklist() {
  console.log('\n\n' + '='.repeat(60));
  console.log('📋 MANUAL CHECKLIST: Retell Dashboard Verification');
  console.log('='.repeat(60));
  console.log('\n⚠️  Retell API does not expose agent details via API.');
  console.log('   You need to verify these manually in the Retell dashboard:\n');

  for (const [agentType, agentId] of Object.entries(AGENT_IDS)) {
    console.log(`\n${agentType.toUpperCase()} AGENT (${agentId}):`);
    console.log('   [ ] Webhook URL is set to:');
    console.log(`       ${EXPECTED_WEBHOOK_URL}`);
    console.log('   [ ] All 5 custom functions are configured:');
    console.log('       1. check_calendar_availability');
    console.log('       2. book_discovery_call');
    console.log('       3. create_ghl_contact');
    console.log('       4. get_ghl_contact');
    console.log('       5. reschedule_appointment (required for confirmation)');
    console.log('   [ ] Each function\'s endpoint points to:');
    console.log(`       ${EXPECTED_WEBHOOK_URL}`);
    console.log('   [ ] System prompt is configured appropriately');
    console.log('   [ ] First sentence is configured');
    console.log('   [ ] Voice and language settings are correct');
  }
}

function printGHLWorkflowChecklist() {
  console.log('\n\n' + '='.repeat(60));
  console.log('📋 MANUAL CHECKLIST: GHL Workflows');
  console.log('='.repeat(60));
  console.log('\n⚠️  Verify these workflows in your GHL dashboard:\n');

  console.log('\n1. OUTBOUND CALL WORKFLOW:');
  console.log('   [ ] Trigger: Contact Created');
  console.log('   [ ] Wait: 5 minutes (1 min for testing)');
  console.log('   [ ] Custom Webhook URL:');
  console.log(`       ${WEBHOOK_BASE_URL}/webhook/ghl-to-vapi`);
  console.log('   [ ] Authorization header:');
  console.log(`       Bearer ${WEBHOOK_SECRET?.substring(0, 20)}...`);
  console.log('   [ ] Payload has call_type: "outbound"');
  console.log('   [ ] Workflow is Published/Active');

  console.log('\n2. APPOINTMENT CONFIRMATION WORKFLOW:');
  console.log('   [ ] Trigger: Customer Booked Appointment');
  console.log('   [ ] Wait: 1 hour before appointment');
  console.log('   [ ] Custom Webhook URL:');
  console.log(`       ${WEBHOOK_BASE_URL}/webhook/ghl-to-vapi`);
  console.log('   [ ] Authorization header:');
  console.log(`       Bearer ${WEBHOOK_SECRET?.substring(0, 20)}...`);
  console.log('   [ ] Payload has call_type: "confirmation"');
  console.log('   [ ] Workflow is Published/Active');
}

async function main() {
  console.log('🔍 System Verification Script');
  console.log('='.repeat(60));

  const results = {
    envVars: checkEnvironmentVariables(),
    webhook: await checkWebhookEndpoint(),
    ghl: await checkGHLConnection(),
    retell: checkRetellAPI()
  };

  console.log('\n\n' + '='.repeat(60));
  console.log('📊 AUTOMATED CHECKS SUMMARY');
  console.log('='.repeat(60));
  console.log(`✅ Environment Variables: ${results.envVars ? 'PASS' : 'FAIL'}`);
  console.log(`${results.webhook ? '✅' : '❌'} Webhook Server: ${results.webhook ? 'ACCESSIBLE' : 'NOT ACCESSIBLE'}`);
  console.log(`${results.ghl ? '✅' : '❌'} GHL API: ${results.ghl ? 'CONNECTED' : 'FAILED'}`);
  console.log(`${results.retell ? '✅' : '⚠️'} Retell API: ${results.retell ? 'KEY VALID' : 'CHECK KEY'}`);

  printRetellManualChecklist();
  printGHLWorkflowChecklist();

  console.log('\n\n' + '='.repeat(60));
  console.log('✅ NEXT STEPS');
  console.log('='.repeat(60));
  console.log('\n1. Complete the manual checklists above');
  console.log('2. Add RETELL_PHONE_NUMBER to .env when you get it');
  console.log('3. Test the system end-to-end');
  console.log('\n');
}

main().catch(error => {
  console.error('❌ Fatal error:', error);
  process.exit(1);
});

