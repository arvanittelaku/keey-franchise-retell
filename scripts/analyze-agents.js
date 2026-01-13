import dotenv from 'dotenv';
import axios from 'axios';

dotenv.config();

const RETELL_API_KEY = process.env.RETELL_API_KEY;
const WEBHOOK_BASE_URL = process.env.WEBHOOK_BASE_URL;
const EXPECTED_WEBHOOK_URL = `${WEBHOOK_BASE_URL}/webhooks/retell`;

const AGENT_IDS = {
  inbound: {
    id: process.env.RETELL_AGENT_ID_INBOUND,
    name: 'Inbound Agent',
    expectedRole: 'Handle incoming calls, answer questions, book discovery calls',
    requiredFunctions: ['check_calendar_availability', 'book_discovery_call', 'create_ghl_contact', 'get_ghl_contact'],
    optionalFunctions: ['reschedule_appointment']
  },
  outbound: {
    id: process.env.RETELL_AGENT_ID_OUTBOUND,
    name: 'Outbound Agent',
    expectedRole: 'Call leads after form submission, reference the form, book discovery calls',
    requiredFunctions: ['check_calendar_availability', 'book_discovery_call', 'create_ghl_contact', 'get_ghl_contact'],
    optionalFunctions: ['reschedule_appointment']
  },
  confirmation: {
    id: process.env.RETELL_AGENT_ID_CONFIRMATION,
    name: 'Confirmation Agent',
    expectedRole: 'Confirm appointments, handle rescheduling/cancellations',
    requiredFunctions: ['check_calendar_availability', 'book_discovery_call', 'create_ghl_contact', 'get_ghl_contact', 'reschedule_appointment'],
    optionalFunctions: []
  }
};

async function fetchAgentConfig(agentId) {
  // Try multiple endpoint formats
  const endpoints = [
    `https://api.retellai.com/v2/agents/${agentId}`,
    `https://api.retellai.com/agents/${agentId}`,
    `https://api.retellai.com/v1/agents/${agentId}`,
    `https://api.retellai.com/v2/agent/${agentId}`,
    `https://api.retellai.com/agent/${agentId}`
  ];

  for (const endpoint of endpoints) {
    try {
      const response = await axios.get(endpoint, {
        headers: {
          'Authorization': `Bearer ${RETELL_API_KEY}`,
          'Content-Type': 'application/json'
        },
        timeout: 5000
      });
      
      if (response.data) {
        return { success: true, data: response.data, endpoint };
      }
    } catch (error) {
      if (error.response && error.response.status !== 404) {
        // Log non-404 errors but continue trying
        continue;
      }
    }
  }

  return { success: false, data: null };
}

async function fetchCallLogs(agentId) {
  try {
    // Try to fetch recent call logs for performance analysis
    const endpoints = [
      `https://api.retellai.com/v2/calls?agent_id=${agentId}&limit=10`,
      `https://api.retellai.com/calls?agent_id=${agentId}&limit=10`,
      `https://api.retellai.com/v1/calls?agent_id=${agentId}&limit=10`
    ];

    for (const endpoint of endpoints) {
      try {
        const response = await axios.get(endpoint, {
          headers: {
            'Authorization': `Bearer ${RETELL_API_KEY}`,
            'Content-Type': 'application/json'
          },
          timeout: 5000
        });
        
        if (response.data) {
          return { success: true, data: response.data };
        }
      } catch (error) {
        continue;
      }
    }
  } catch (error) {
    // Silently fail - call logs are optional
  }

  return { success: false, data: null };
}

function analyzeAgentConfiguration(agent, agentInfo) {
  const analysis = {
    agentName: agentInfo.name,
    agentId: agentInfo.id,
    issues: [],
    warnings: [],
    recommendations: [],
    strengths: [],
    score: 100
  };

  // Check webhook URL
  if (agent.webhook_url) {
    if (agent.webhook_url === EXPECTED_WEBHOOK_URL) {
      analysis.strengths.push('✅ Webhook URL is correctly configured');
    } else {
      analysis.issues.push(`❌ Webhook URL mismatch: ${agent.webhook_url}`);
      analysis.score -= 20;
    }
  } else {
    analysis.issues.push('❌ Webhook URL is missing');
    analysis.score -= 20;
  }

  // Analyze functions/tools
  if (agent.tools && Array.isArray(agent.tools)) {
    const functionNames = agent.tools
      .filter(tool => tool.type === 'function')
      .map(tool => tool.name || tool.function_name);

    // Check required functions
    agentInfo.requiredFunctions.forEach(func => {
      if (functionNames.includes(func)) {
        analysis.strengths.push(`✅ Required function "${func}" is configured`);
      } else {
        analysis.issues.push(`❌ Missing required function: "${func}"`);
        analysis.score -= 15;
      }
    });

    // Check optional functions
    agentInfo.optionalFunctions.forEach(func => {
      if (functionNames.includes(func)) {
        analysis.strengths.push(`✅ Optional function "${func}" is configured`);
      }
    });

    // Check function endpoints
    agent.tools.forEach(tool => {
      if (tool.type === 'function') {
        const funcName = tool.name || tool.function_name;
        if (tool.webhook_url) {
          if (tool.webhook_url !== EXPECTED_WEBHOOK_URL) {
            analysis.warnings.push(`⚠️  Function "${funcName}" has different endpoint: ${tool.webhook_url}`);
            analysis.score -= 5;
          }
        }
      }
    });

    analysis.strengths.push(`✅ Total functions configured: ${functionNames.length}`);
  } else {
    analysis.issues.push('❌ No functions/tools configured');
    analysis.score -= 30;
  }

  // Analyze system prompt
  const prompt = agent.system_prompt || agent.prompt || '';
  if (prompt) {
    const promptLength = prompt.length;
    const roleKeywords = agentInfo.expectedRole.toLowerCase().split(' ');
    
    // Check if prompt mentions expected role
    const promptLower = prompt.toLowerCase();
    const roleMatch = roleKeywords.filter(keyword => 
      keyword.length > 3 && promptLower.includes(keyword)
    ).length;

    if (promptLength < 100) {
      analysis.warnings.push('⚠️  System prompt seems too short (recommended: 200+ characters)');
      analysis.score -= 10;
    } else if (promptLength > 2000) {
      analysis.warnings.push('⚠️  System prompt might be too long (could confuse the agent)');
      analysis.score -= 5;
    } else {
      analysis.strengths.push(`✅ System prompt length is appropriate (${promptLength} characters)`);
    }

    if (roleMatch < roleKeywords.length / 2) {
      analysis.warnings.push('⚠️  System prompt might not clearly define the agent\'s role');
      analysis.recommendations.push('Consider adding more specific role instructions to the system prompt');
    } else {
      analysis.strengths.push('✅ System prompt appears to define the agent\'s role');
    }

    // Check for key responsibilities
    const responsibilities = {
      inbound: ['incoming', 'answer', 'questions', 'book', 'discovery'],
      outbound: ['form', 'submission', 'call', 'leads', 'book'],
      confirmation: ['confirm', 'appointment', 'reschedule', 'cancel']
    };

    const agentType = agentInfo.name.toLowerCase().includes('inbound') ? 'inbound' :
                      agentInfo.name.toLowerCase().includes('outbound') ? 'outbound' : 'confirmation';
    
    const requiredKeywords = responsibilities[agentType] || [];
    const foundKeywords = requiredKeywords.filter(keyword => 
      promptLower.includes(keyword)
    );

    if (foundKeywords.length < requiredKeywords.length / 2) {
      analysis.warnings.push(`⚠️  System prompt might be missing key responsibilities`);
      analysis.recommendations.push(`Consider mentioning: ${requiredKeywords.filter(k => !foundKeywords.includes(k)).join(', ')}`);
    }
  } else {
    analysis.issues.push('❌ System prompt is missing');
    analysis.score -= 25;
  }

  // Analyze first sentence
  const firstSentence = agent.first_sentence || agent.first_message || '';
  if (firstSentence) {
    if (firstSentence.length < 20) {
      analysis.warnings.push('⚠️  First sentence seems too short');
      analysis.score -= 5;
    } else if (firstSentence.length > 200) {
      analysis.warnings.push('⚠️  First sentence might be too long');
      analysis.score -= 5;
    } else {
      analysis.strengths.push(`✅ First sentence is configured (${firstSentence.length} characters)`);
    }

    // Check if first sentence matches agent role
    const firstLower = firstSentence.toLowerCase();
    if (agentInfo.name.includes('Outbound') && !firstLower.includes('form') && !firstLower.includes('submitted')) {
      analysis.warnings.push('⚠️  First sentence for outbound agent might not reference form submission');
    }
    if (agentInfo.name.includes('Confirmation') && !firstLower.includes('confirm')) {
      analysis.warnings.push('⚠️  First sentence for confirmation agent might not mention confirmation');
    }
  } else {
    analysis.warnings.push('⚠️  First sentence is not configured');
    analysis.score -= 10;
  }

  // Check voice and language
  if (agent.voice) {
    analysis.strengths.push(`✅ Voice is set: ${agent.voice}`);
  } else {
    analysis.warnings.push('⚠️  Voice not configured');
    analysis.score -= 5;
  }

  if (agent.language) {
    analysis.strengths.push(`✅ Language is set: ${agent.language}`);
  } else {
    analysis.warnings.push('⚠️  Language not configured');
    analysis.score -= 5;
  }

  // Generate overall recommendations
  if (analysis.score < 70) {
    analysis.recommendations.push('⚠️  Agent needs significant improvements before production use');
  } else if (analysis.score < 85) {
    analysis.recommendations.push('⚠️  Agent is functional but could be improved');
  } else {
    analysis.recommendations.push('✅ Agent is well-configured and ready for production');
  }

  return analysis;
}

async function analyzeCallPerformance(agentId, agentName) {
  const logs = await fetchCallLogs(agentId);
  
  if (!logs.success || !logs.data) {
    return {
      available: false,
      message: 'Call logs not available via API (check Retell dashboard for performance metrics)'
    };
  }

  // If we have call data, analyze it
  const calls = Array.isArray(logs.data) ? logs.data : (logs.data.calls || []);
  
  if (calls.length === 0) {
    return {
      available: true,
      message: 'No call history yet - agent needs to be tested',
      recommendations: ['Make test calls to generate performance data']
    };
  }

  // Analyze call metrics
  const successfulCalls = calls.filter(call => 
    call.status === 'ended' && call.duration > 30
  ).length;

  const avgDuration = calls.reduce((sum, call) => sum + (call.duration || 0), 0) / calls.length;

  return {
    available: true,
    totalCalls: calls.length,
    successfulCalls,
    successRate: (successfulCalls / calls.length * 100).toFixed(1),
    avgDuration: Math.round(avgDuration),
    recommendations: [
      `Success rate: ${(successfulCalls / calls.length * 100).toFixed(1)}%`,
      `Average call duration: ${Math.round(avgDuration)} seconds`,
      successfulCalls / calls.length < 0.5 ? '⚠️  Low success rate - review agent prompts and functions' : '✅ Good success rate'
    ]
  };
}

async function main() {
  console.log('🔍 Agent Configuration & Performance Analysis');
  console.log('='.repeat(70));
  console.log(`\n📡 Expected Webhook URL: ${EXPECTED_WEBHOOK_URL}\n`);

  if (!RETELL_API_KEY) {
    console.error('❌ RETELL_API_KEY is not set');
    process.exit(1);
  }

  const results = [];

  for (const [key, agentInfo] of Object.entries(AGENT_IDS)) {
    if (!agentInfo.id) {
      console.log(`\n⚠️  ${agentInfo.name} ID is missing from .env`);
      continue;
    }

    console.log(`\n${'='.repeat(70)}`);
    console.log(`📋 Analyzing: ${agentInfo.name.toUpperCase()}`);
    console.log(`   Agent ID: ${agentInfo.id}`);
    console.log(`   Expected Role: ${agentInfo.expectedRole}`);
    console.log('='.repeat(70));

    const fetchResult = await fetchAgentConfig(agentInfo.id);

    if (!fetchResult.success) {
      console.log('\n❌ Could not fetch agent configuration from API');
      console.log('   Retell API does not expose agent details programmatically');
      console.log('   You need to check the Retell dashboard manually');
      console.log('\n📋 Manual Checklist:');
      console.log(`   [ ] Webhook URL = ${EXPECTED_WEBHOOK_URL}`);
      console.log(`   [ ] Required functions: ${agentInfo.requiredFunctions.join(', ')}`);
      if (agentInfo.optionalFunctions.length > 0) {
        console.log(`   [ ] Optional functions: ${agentInfo.optionalFunctions.join(', ')}`);
      }
      continue;
    }

    const agent = fetchResult.data;
    const analysis = analyzeAgentConfiguration(agent, agentInfo);

    // Print analysis
    console.log(`\n📊 Configuration Score: ${analysis.score}/100\n`);

    if (analysis.strengths.length > 0) {
      console.log('✅ Strengths:');
      analysis.strengths.forEach(s => console.log(`   ${s}`));
    }

    if (analysis.warnings.length > 0) {
      console.log('\n⚠️  Warnings:');
      analysis.warnings.forEach(w => console.log(`   ${w}`));
    }

    if (analysis.issues.length > 0) {
      console.log('\n❌ Issues:');
      analysis.issues.forEach(i => console.log(`   ${i}`));
    }

    if (analysis.recommendations.length > 0) {
      console.log('\n💡 Recommendations:');
      analysis.recommendations.forEach(r => console.log(`   ${r}`));
    }

    // Analyze call performance
    console.log('\n📞 Call Performance:');
    const performance = await analyzeCallPerformance(agentInfo.id, agentInfo.name);
    if (performance.available) {
      if (performance.message) {
        console.log(`   ${performance.message}`);
      }
      if (performance.totalCalls !== undefined) {
        console.log(`   Total Calls: ${performance.totalCalls}`);
        console.log(`   Success Rate: ${performance.successRate}%`);
        console.log(`   Avg Duration: ${performance.avgDuration}s`);
      }
      if (performance.recommendations) {
        performance.recommendations.forEach(r => console.log(`   ${r}`));
      }
    } else {
      console.log(`   ${performance.message}`);
    }

    results.push({
      agent: agentInfo.name,
      score: analysis.score,
      hasIssues: analysis.issues.length > 0
    });
  }

  // Summary
  console.log(`\n\n${'='.repeat(70)}`);
  console.log('📊 OVERALL SUMMARY');
  console.log('='.repeat(70));

  results.forEach(r => {
    const status = r.hasIssues ? '❌' : (r.score >= 85 ? '✅' : '⚠️');
    console.log(`${status} ${r.agent}: ${r.score}/100`);
  });

  const avgScore = results.reduce((sum, r) => sum + r.score, 0) / results.length;
  console.log(`\n📈 Average Score: ${avgScore.toFixed(1)}/100`);

  if (avgScore >= 85) {
    console.log('\n🎉 All agents are well-configured!');
  } else if (avgScore >= 70) {
    console.log('\n⚠️  Agents are functional but could use improvements');
  } else {
    console.log('\n❌ Agents need significant configuration improvements');
  }

  console.log('\n💡 Tip: Check Retell dashboard for detailed call analytics and performance metrics');
  console.log('   URL: https://retellai.com → Agents → [Select Agent] → Analytics\n');
}

main().catch(error => {
  console.error('❌ Fatal error:', error.message);
  process.exit(1);
});

