# How to Hide "Knowledge Base Retrieval" Tags

## What They Are:
"Knowledge Base Retrieval" tags are **Retell UI indicators** that show when the agent is retrieving information from the Knowledge Base. They're for **debugging/transparency** in the chat interface.

## Important:
**These tags are likely ONLY visible in Retell's chat/simulation view, NOT in actual phone calls.** Users on the phone won't hear or see these tags.

## To Hide Them (If Possible):

### Option 1: Retell Dashboard Settings
1. Go to **Retell Dashboard** → **Outbound Agent** → **Settings**
2. Look for:
   - "Realtime Transcription Settings"
   - "Display Settings"
   - "Chat Settings"
   - "Show Knowledge Base Indicators"
3. Disable any option that shows internal tags/indicators

### Option 2: Check Transcription Settings
1. Go to **Retell Dashboard** → **Outbound Agent** → **Realtime Transcription Settings**
2. Look for:
   - "Show retrieval indicators"
   - "Display Knowledge Base tags"
   - "Show internal tags"
3. Turn OFF if found

### Option 3: Test with Real Call
**The best way to verify:** Make an actual phone call (not chat simulation)
- These tags are likely **only visible in chat/simulation**
- In real calls, users only hear the agent's voice
- No tags or indicators are spoken

## If You Can't Find the Setting:
- It might not be configurable (Retell design choice)
- It's only for testing/debugging in chat view
- **Real calls won't show these tags** - users only hear the agent's responses

## Verification:
1. Make a real test call to your phone
2. Listen to the conversation
3. You should NOT hear "Knowledge Base Retrieval" - only the agent's natural responses

