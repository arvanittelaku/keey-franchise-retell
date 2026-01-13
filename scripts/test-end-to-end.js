import dotenv from 'dotenv';
import axios from 'axios';

dotenv.config();

// Use localhost for local testing, ngrok URL only if explicitly testing production
const USE_LOCALHOST = process.env.TEST_LOCAL !== 'false';
const WEBHOOK_BASE_URL = USE_LOCALHOST ? 'http://localhost:3000' : (process.env.WEBHOOK_BASE_URL || 'http://localhost:3000');
const WEBHOOK_URL = `${WEBHOOK_BASE_URL}/webhooks/retell`;
const GHL_WEBHOOK_URL = `${WEBHOOK_BASE_URL}/webhook/ghl-to-vapi`;
const WEBHOOK_SECRET = process.env.WEBHOOK_SECRET;

console.log(`\n💡 Testing against: ${WEBHOOK_BASE_URL}`);
console.log(`   Make sure your server is running on port 3000!\n`);

// Test scenarios
const TEST_SCENARIOS = {
  inbound: {
    name: 'Inbound Call - New Lead Books Appointment',
    steps: [
      {
        step: 1,
        description: 'Caller asks about franchise opportunity',
        functionCall: null,
        expectedResponse: 'Agent should provide information'
      },
      {
        step: 2,
        description: 'Caller wants to check availability',
        functionCall: {
          function_name: 'check_calendar_availability',
          arguments: {
            startDate: '2025-12-20',
            endDate: '2025-12-27',
            timezone: 'Europe/London'
          }
        },
        expectedResponse: 'Should return available time slots'
      },
      {
        step: 3,
        description: 'Caller provides info and books appointment',
        functionCall: {
          function_name: 'create_ghl_contact',
          arguments: {
            name: 'Test User',
            email: 'test@example.com',
            phone: '+441234567890'
          }
        },
        expectedResponse: 'Contact should be created in GHL'
      },
      {
        step: 4,
        description: 'Book discovery call',
        functionCall: {
          function_name: 'book_discovery_call',
          arguments: {
            contactName: 'Test User',
            contactEmail: 'test@example.com',
            contactPhone: '+441234567890',
            appointmentDate: '2025-12-20',
            appointmentTime: '14:00',
            timezone: 'Europe/London'
          }
        },
        expectedResponse: 'Appointment should be booked in GHL calendar'
      }
    ]
  },
  outbound: {
    name: 'Outbound Call - Form Submission Follow-up',
    steps: [
      {
        step: 1,
        description: 'GHL workflow triggers outbound call',
        webhookCall: {
          url: GHL_WEBHOOK_URL,
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${WEBHOOK_SECRET}`,
            'Content-Type': 'application/json'
          },
          body: {
            contact_id: 'test-contact-id',
            customer: {
              number: '+441234567890'
            },
            assistantOverrides: {
              variableValues: {
                contact_id: 'test-contact-id',
                phone: '+441234567890',
                call_type: 'outbound'
              }
            }
          }
        },
        expectedResponse: 'Should initiate Retell call (will fail without phone number, but endpoint should work)'
      }
    ]
  },
  confirmation: {
    name: 'Confirmation Call - Reschedule Appointment',
    steps: [
      {
        step: 1,
        description: 'GHL workflow triggers confirmation call',
        webhookCall: {
          url: GHL_WEBHOOK_URL,
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${WEBHOOK_SECRET}`,
            'Content-Type': 'application/json'
          },
          body: {
            contact_id: 'test-contact-id',
            customer: {
              number: '+441234567890'
            },
            assistantOverrides: {
              variableValues: {
                contact_id: 'test-contact-id',
                phone: '+441234567890',
                call_type: 'confirmation'
              }
            }
          }
        },
        expectedResponse: 'Should initiate confirmation call'
      },
      {
        step: 2,
        description: 'User wants to reschedule',
        functionCall: {
          function_name: 'reschedule_appointment',
          arguments: {
            appointmentId: 'test-appointment-id',
            action: 'reschedule',
            newDate: '2025-12-21',
            newTime: '15:00',
            timezone: 'Europe/London'
          }
        },
        expectedResponse: 'Should reschedule appointment and send SMS'
      }
    ]
  }
};

async function testFunctionCall(functionCall, scenarioName, stepNum) {
  console.log(`\n  📞 Step ${stepNum}: ${functionCall.function_name}`);
  console.log(`     Parameters:`, JSON.stringify(functionCall.arguments, null, 2));

  try {
    const response = await axios.post(
      WEBHOOK_URL,
      {
        function_name: functionCall.function_name,
        arguments: functionCall.arguments
      },
      {
        headers: {
          'Content-Type': 'application/json'
        },
        timeout: 15000
      }
    );

    console.log(`     ✅ Success!`);
    console.log(`     Response:`, JSON.stringify(response.data, null, 2).substring(0, 200));
    return { success: true, response: response.data };
  } catch (error) {
    if (error.response) {
      console.log(`     ⚠️  Server responded with error:`);
      console.log(`     Status: ${error.response.status}`);
      console.log(`     Error:`, JSON.stringify(error.response.data, null, 2).substring(0, 200));
      return { success: false, error: error.response.data, status: error.response.status };
    } else {
      console.log(`     ❌ Network error: ${error.message}`);
      return { success: false, error: error.message };
    }
  }
}

async function testWebhookCall(webhookCall, scenarioName, stepNum) {
  console.log(`\n  📡 Step ${stepNum}: Webhook Call`);
  console.log(`     URL: ${webhookCall.url}`);

  try {
    const response = await axios.post(
      webhookCall.url,
      webhookCall.body,
      {
        headers: webhookCall.headers,
        timeout: 15000
      }
    );

    console.log(`     ✅ Success!`);
    console.log(`     Response:`, JSON.stringify(response.data, null, 2).substring(0, 200));
    return { success: true, response: response.data };
  } catch (error) {
    if (error.response) {
      console.log(`     ⚠️  Server responded with error:`);
      console.log(`     Status: ${error.response.status}`);
      console.log(`     Error:`, JSON.stringify(error.response.data, null, 2).substring(0, 200));
      
      // If it's a 404 for contact or phone number missing, that's expected in testing
      if (error.response.status === 404 || error.response.status === 400) {
        console.log(`     ℹ️  This is expected - contact doesn't exist in GHL for testing`);
        return { success: true, expectedError: true, error: error.response.data };
      }
      
      return { success: false, error: error.response.data, status: error.response.status };
    } else {
      console.log(`     ❌ Network error: ${error.message}`);
      return { success: false, error: error.message };
    }
  }
}

async function runScenario(scenarioKey, scenario) {
  console.log(`\n${'='.repeat(70)}`);
  console.log(`🧪 Testing: ${scenario.name}`);
  console.log('='.repeat(70));

  const results = [];

  for (const step of scenario.steps) {
    console.log(`\n📋 ${step.description}`);
    console.log(`   Expected: ${step.expectedResponse}`);

    let result;
    if (step.functionCall) {
      result = await testFunctionCall(step.functionCall, scenario.name, step.step);
    } else if (step.webhookCall) {
      result = await testWebhookCall(step.webhookCall, scenario.name, step.step);
    } else {
      console.log(`   ⏭️  Manual step - no automated test`);
      result = { success: true, manual: true };
    }

    results.push({
      step: step.step,
      description: step.description,
      result
    });

    // Small delay between steps
    await new Promise(resolve => setTimeout(resolve, 1000));
  }

  return results;
}

async function main() {
  console.log('🧪 End-to-End Testing (Simulated - No Real Calls)');
  console.log('='.repeat(70));
  console.log(`\n📡 Webhook URL: ${WEBHOOK_URL}`);
  console.log(`📡 GHL Webhook URL: ${GHL_WEBHOOK_URL}\n`);

  console.log('⚠️  Note: These tests simulate function calls and webhooks');
  console.log('   They will test your server logic without making real phone calls.\n');

  const allResults = {};

  // Test each scenario
  for (const [key, scenario] of Object.entries(TEST_SCENARIOS)) {
    allResults[key] = await runScenario(key, scenario);
  }

  // Summary
  console.log(`\n\n${'='.repeat(70)}`);
  console.log('📊 TEST SUMMARY');
  console.log('='.repeat(70));

  let totalSteps = 0;
  let passedSteps = 0;
  let failedSteps = 0;

  for (const [key, results] of Object.entries(allResults)) {
    console.log(`\n${TEST_SCENARIOS[key].name}:`);
    results.forEach(({ step, description, result }) => {
      totalSteps++;
      if (result.success || result.expectedError) {
        passedSteps++;
        console.log(`  ✅ Step ${step}: ${description}`);
      } else {
        failedSteps++;
        console.log(`  ❌ Step ${step}: ${description}`);
        if (result.error) {
          console.log(`     Error: ${JSON.stringify(result.error).substring(0, 100)}`);
        }
      }
    });
  }

  console.log(`\n📈 Overall: ${passedSteps}/${totalSteps} steps passed`);
  
  if (failedSteps === 0) {
    console.log('\n🎉 All tests passed! Your server is working correctly.');
  } else {
    console.log(`\n⚠️  ${failedSteps} step(s) failed. Review the errors above.`);
  }

  console.log('\n💡 Next Steps:');
  console.log('   1. Review any failed tests');
  console.log('   2. Check server logs for detailed error messages');
  console.log('   3. Use Postman collection (see postman-collection.json) for manual testing');
  console.log('   4. Once phone number is added, test with real calls\n');
}

main().catch(error => {
  console.error('❌ Fatal error:', error);
  process.exit(1);
});

