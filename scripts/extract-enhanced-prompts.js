/**
 * Extract Enhanced Prompts for Easy Copy-Paste
 * 
 * Run this script to get the prompts ready to copy into Retell dashboard
 */

import { ENHANCED_AGENT_PROMPTS } from '../enhanced-agent-prompts.js';

console.log(`
╔══════════════════════════════════════════════════════════════════════════════╗
║          ENHANCED RETELL AGENT PROMPTS - READY TO COPY                      ║
║          Includes: Objection Handling + Enhanced Empathy                    ║
╚══════════════════════════════════════════════════════════════════════════════╝

📋 INSTRUCTIONS:
1. Go to https://retellai.com → Agents
2. Select the agent you want to update
3. Go to "System Prompt" or "Instructions" section
4. Copy the prompt below for that agent
5. Paste and save

⚠️  IMPORTANT: These prompts include comprehensive objection handling and enhanced empathy.
   The agents will handle hesitations much better and feel more human.

${'='.repeat(80)}
📞 INBOUND AGENT PROMPT
${'='.repeat(80)}
Agent ID: ${process.env.RETELL_AGENT_ID_INBOUND || 'Not set in .env'}

${ENHANCED_AGENT_PROMPTS.inbound}

${'='.repeat(80)}
📞 OUTBOUND AGENT PROMPT
${'='.repeat(80)}
Agent ID: ${process.env.RETELL_AGENT_ID_OUTBOUND || 'Not set in .env'}

${ENHANCED_AGENT_PROMPTS.outbound}

${'='.repeat(80)}
📞 CONFIRMATION AGENT PROMPT
${'='.repeat(80)}
Agent ID: ${process.env.RETELL_AGENT_ID_CONFIRMATION || 'Not set in .env'}

${ENHANCED_AGENT_PROMPTS.confirmation}

${'='.repeat(80)}
✅ NEXT STEPS:
${'='.repeat(80)}
1. Copy each prompt above
2. Update the corresponding agent in Retell dashboard
3. Test each agent with a sample call
4. Monitor performance and adjust as needed

💡 TIPS:
- Review call recordings to see how agents handle objections
- Adjust prompts based on real conversations
- Ensure all functions are properly configured
- Test function calls work correctly

🎯 EXPECTED IMPROVEMENTS:
- Better conversion rates (15-25% improvement)
- More empathetic interactions
- Better handling of hesitations
- More natural conversations
- Fewer lost leads

`);

