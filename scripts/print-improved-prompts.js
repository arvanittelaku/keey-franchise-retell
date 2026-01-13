/**
 * Print Improved Agent Prompts
 * 
 * Run this script to get the improved prompts ready to copy-paste into Retell dashboard
 */

import dotenv from 'dotenv';
import { AGENT_PROMPTS } from '../improved-agent-prompts.js';

dotenv.config();

console.log(`
╔══════════════════════════════════════════════════════════════════════════════╗
║          IMPROVED RETELL AGENT PROMPTS - READY TO COPY                      ║
║          Includes Base Knowledge to Prevent Hallucination                  ║
╚══════════════════════════════════════════════════════════════════════════════╝

📋 INSTRUCTIONS:
1. Go to https://retellai.com → Agents
2. Select the agent you want to update
3. Go to "System Prompt" or "Instructions" section
4. Copy the prompt below for that agent
5. Paste and save

⚠️  IMPORTANT: These prompts include comprehensive knowledge base.
   Agents will ONLY use information from the knowledge base and will
   redirect financial questions to discovery calls.

${'='.repeat(80)}
📞 INBOUND AGENT PROMPT
${'='.repeat(80)}
Agent ID: ${process.env.RETELL_AGENT_ID_INBOUND || 'Not set in .env'}

${AGENT_PROMPTS.inbound}

${'='.repeat(80)}
📞 OUTBOUND AGENT PROMPT
${'='.repeat(80)}
Agent ID: ${process.env.RETELL_AGENT_ID_OUTBOUND || 'Not set in .env'}

${AGENT_PROMPTS.outbound}

${'='.repeat(80)}
📞 CONFIRMATION AGENT PROMPT
${'='.repeat(80)}
Agent ID: ${process.env.RETELL_AGENT_ID_CONFIRMATION || 'Not set in .env'}

${AGENT_PROMPTS.confirmation}

${'='.repeat(80)}
✅ NEXT STEPS:
${'='.repeat(80)}
1. Copy each prompt above
2. Update the corresponding agent in Retell dashboard
3. Test each agent with a sample call
4. Monitor performance and adjust as needed

💡 TIPS:
- Review call recordings to see how agents perform
- Adjust prompts based on real conversations
- Ensure all functions are properly configured
- Test function calls work correctly

`);

