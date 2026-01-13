/**
 * Verify Updated System Prompts
 * 
 * Checks if prompts reference expanded knowledge base and have all improvements
 */

import dotenv from 'dotenv';
import fs from 'fs';

dotenv.config();

const AGENT_IDS = {
  inbound: process.env.RETELL_AGENT_ID_INBOUND,
  outbound: process.env.RETELL_AGENT_ID_OUTBOUND,
  confirmation: process.env.RETELL_AGENT_ID_CONFIRMATION
};

// Read the expanded knowledge base to check for key sections
const expandedKB = fs.readFileSync('EXPANDED_KNOWLEDGE_BASE.md', 'utf-8');

// Key indicators that expanded KB is present
const expandedKBIndicators = [
  'COMPREHENSIVE BASE KNOWLEDGE',
  'BUSINESS MODEL - DETAILED EXPLANATION',
  'FRANCHISE REQUIREMENTS',
  'LEAD QUALIFICATION - DETAILED',
  '6 qualification questions',
  'HOT LEAD:',
  'WARM LEAD:',
  'COLD LEAD:'
];

// Key indicators that updated system prompts are present
const updatedPromptIndicators = {
  inbound: [
    'comprehensive knowledge base',
    '6 qualification questions',
    'Territory Interest',
    'Motivation',
    'Goals',
    'Franchise Experience',
    'all 6 questions from knowledge base'
  ],
  outbound: [
    'comprehensive knowledge base',
    '6 qualification questions',
    'city context from knowledge base',
    'all 6 questions from knowledge base',
    'Motivation',
    'Goals'
  ],
  confirmation: [
    'comprehensive knowledge base',
    'IF THEY ASK QUESTIONS ABOUT KEEY',
    'use knowledge base if they ask questions'
  ]
};

function checkKnowledgeBase(prompt) {
  const checks = {
    hasExpandedKB: false,
    hasBasicKB: false,
    missingSections: [],
    foundSections: []
  };

  // Check for expanded KB indicators
  expandedKBIndicators.forEach(indicator => {
    if (prompt.includes(indicator)) {
      checks.foundSections.push(indicator);
      checks.hasExpandedKB = true;
    } else {
      checks.missingSections.push(indicator);
    }
  });

  // Check for basic KB (fallback check)
  if (prompt.includes('=== KEEY FRANCHISE - BASE KNOWLEDGE ===')) {
    checks.hasBasicKB = true;
  }

  return checks;
}

function checkSystemPrompt(prompt, agentType) {
  const indicators = updatedPromptIndicators[agentType] || [];
  const checks = {
    hasUpdatedPrompt: false,
    foundIndicators: [],
    missingIndicators: []
  };

  indicators.forEach(indicator => {
    if (prompt.toLowerCase().includes(indicator.toLowerCase())) {
      checks.foundIndicators.push(indicator);
    } else {
      checks.missingIndicators.push(indicator);
    }
  });

  // If most indicators are found, consider it updated
  if (checks.foundIndicators.length >= indicators.length * 0.7) {
    checks.hasUpdatedPrompt = true;
  }

  return checks;
}

function analyzePrompt(agentName, agentId) {
  console.log(`\n${'='.repeat(80)}`);
  console.log(`📋 ${agentName.toUpperCase()} - PROMPT VERIFICATION`);
  console.log(`   Agent ID: ${agentId}`);
  console.log('='.repeat(80));

  console.log('\n⚠️  Note: Retell API doesn\'t expose prompts programmatically.');
  console.log('   Please verify manually in Retell dashboard.\n');

  console.log('✅ CHECKLIST FOR MANUAL VERIFICATION:\n');

  console.log('1. KNOWLEDGE BASE CHECK:');
  console.log('   [ ] Prompt includes: "=== KEEY FRANCHISE - COMPREHENSIVE BASE KNOWLEDGE ==="');
  console.log('   [ ] Has "BUSINESS MODEL - DETAILED EXPLANATION" section');
  console.log('   [ ] Has "FRANCHISE REQUIREMENTS" section');
  console.log('   [ ] Has "LEAD QUALIFICATION - DETAILED" section');
  console.log('   [ ] Has all 6 qualification questions');
  console.log('   [ ] Has Hot/Warm/Cold lead scoring');

  console.log('\n2. SYSTEM PROMPT CHECK:');
  if (agentName === 'inbound') {
    console.log('   [ ] References "comprehensive knowledge base"');
    console.log('   [ ] Has all 6 qualification questions');
    console.log('   [ ] Includes: Territory Interest, Timeline, Investment Capacity, Franchise Experience, Motivation, Goals');
    console.log('   [ ] Uses detailed business model explanation');
  } else if (agentName === 'outbound') {
    console.log('   [ ] References "comprehensive knowledge base"');
    console.log('   [ ] Has all 6 qualification questions');
    console.log('   [ ] Uses city context from knowledge base');
    console.log('   [ ] References detailed business model');
  } else if (agentName === 'confirmation') {
    console.log('   [ ] References "comprehensive knowledge base"');
    console.log('   [ ] Has section for handling KEEY questions');
    console.log('   [ ] Uses knowledge base if questions arise');
  }

  console.log('\n3. QUALIFICATION CHECK:');
  console.log('   [ ] Asks about territory interest');
  console.log('   [ ] Asks about timeline');
  console.log('   [ ] Asks about investment capacity');
  console.log('   [ ] Asks about franchise experience');
  console.log('   [ ] Asks about motivation');
  console.log('   [ ] Asks about goals');

  console.log('\n4. KNOWLEDGE BASE USAGE:');
  console.log('   [ ] Uses territory context when discussing cities');
  console.log('   [ ] Uses detailed business model explanation');
  console.log('   [ ] References expanded FAQs');
  console.log('   [ ] Uses comprehensive redirect phrases');
}

function main() {
  console.log('🔍 Verifying Updated System Prompts');
  console.log('='.repeat(80));
  console.log('\n📚 Checking Expanded Knowledge Base File...\n');

  // Check if expanded KB file exists
  if (!fs.existsSync('EXPANDED_KNOWLEDGE_BASE.md')) {
    console.log('❌ EXPANDED_KNOWLEDGE_BASE.md not found!');
    console.log('   Please ensure the expanded knowledge base file exists.\n');
    return;
  }

  const kbContent = fs.readFileSync('EXPANDED_KNOWLEDGE_BASE.md', 'utf-8');
  console.log('✅ Expanded Knowledge Base file found');
  console.log(`   Size: ${kbContent.length} characters`);
  console.log(`   Lines: ${kbContent.split('\n').length}`);

  // Check KB content
  const kbChecks = {
    hasComprehensive: kbContent.includes('COMPREHENSIVE BASE KNOWLEDGE'),
    hasBusinessModel: kbContent.includes('BUSINESS MODEL - DETAILED EXPLANATION'),
    hasQualification: kbContent.includes('LEAD QUALIFICATION - DETAILED'),
    has6Questions: kbContent.includes('6 qualification questions') || 
                   (kbContent.match(/Qualification Questions to Ask:/g) || []).length > 0
  };

  console.log('\n📊 Knowledge Base Content Check:');
  console.log(`   ${kbChecks.hasComprehensive ? '✅' : '❌'} Has "COMPREHENSIVE BASE KNOWLEDGE"`);
  console.log(`   ${kbChecks.hasBusinessModel ? '✅' : '❌'} Has detailed business model`);
  console.log(`   ${kbChecks.hasQualification ? '✅' : '❌'} Has detailed qualification section`);
  console.log(`   ${kbChecks.has6Questions ? '✅' : '❌'} Has 6 qualification questions`);

  // Analyze each agent
  console.log('\n\n' + '='.repeat(80));
  console.log('🤖 AGENT PROMPT VERIFICATION');
  console.log('='.repeat(80));

  for (const [key, agentId] of Object.entries(AGENT_IDS)) {
    if (!agentId) {
      console.log(`\n⚠️  ${key} agent ID is missing from .env`);
      continue;
    }

    analyzePrompt(key, agentId);
  }

  console.log('\n\n' + '='.repeat(80));
  console.log('📋 MANUAL VERIFICATION INSTRUCTIONS');
  console.log('='.repeat(80));

  console.log(`
1. Go to Retell Dashboard → Agents
2. For each agent, check the System Prompt
3. Verify:
   - Expanded knowledge base is at the top
   - Updated system prompt instructions follow
   - All 6 qualification questions are mentioned
   - References to "comprehensive knowledge base"

4. Compare with:
   - EXPANDED_KNOWLEDGE_BASE.md (for knowledge base)
   - UPDATED_SYSTEM_PROMPTS_WITH_EXPANDED_KB.md (for system prompts)

✅ If all checks pass, your prompts are properly updated!
`);

  console.log('\n💡 Next: Research GHL API endpoints to fix 403 errors\n');
}

main();

