# Agent Prompt Fixes - KEEY Spelling & City Listing

## Issues Reported
1. **KEEY being misspelled**: Agent was saying "key" instead of "KEEY"
2. **City listing format**: Agent was saying "one London, two Liverpool" instead of just "London, Liverpool"

## Fixes Applied

### 1. KEEY Spelling Fix
**Location**: Added at the top of the prompt (after the role description)

**Instructions Added**:
- The company name is spelled: **K-E-E-Y** (all capital letters)
- When speaking, you may pronounce it as "key" (like a door key), but you MUST always spell it correctly as "KEEY" when writing or when asked to spell it
- NEVER spell it as "key" - always use "KEEY" (K-E-E-Y)
- If someone asks you to spell the company name, say: "K-E-E-Y" (not "K-E-Y")

**Also Added to General Rules**:
- **COMPANY NAME SPELLING:** Always spell the company name as "K-E-E-Y" (KEEY), never as "key". When speaking, you may pronounce it as "key", but when spelling or writing, always use "KEEY".

### 2. City Listing Format Fix
**Location**: Added in the qualification section and general rules

**Instructions Added**:
- **CRITICAL - CITY LISTING FORMAT:** When listing available cities, ONLY say the city names - NEVER say numbers like "one London, two Liverpool". Just say: "London, Liverpool, Manchester, Birmingham" etc. (without any numbers or "one", "two", "first", "second", etc.)

**Also Added to General Rules**:
- **CITY LISTING FORMAT:** When listing available cities, ONLY say the city names without numbers. Say "London, Liverpool, Manchester" NOT "one London, two Liverpool, three Manchester". Never use ordinal numbers (first, second, third) or cardinal numbers (one, two, three) when listing cities.

## Next Steps

1. **Update Retell Agent Prompt**:
   - Go to Retell Dashboard → Inbound Agent → Settings → System Prompt
   - Copy the entire content from `inbound-agent-prompt.txt`
   - Paste it into the System Prompt field
   - Save and deploy

2. **Test the Fixes**:
   - Test with a real call or chat simulation
   - Ask: "What cities are available?" - Should list cities without numbers
   - Ask: "How do you spell KEEY?" - Should say "K-E-E-Y"
   - Verify agent doesn't say "one London, two Liverpool" anymore
   - Verify agent spells KEEY correctly when asked

## Files Modified
- `inbound-agent-prompt.txt` - Updated with both fixes

