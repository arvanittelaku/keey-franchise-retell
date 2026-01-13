# Test Queries & End-to-End Conversation Sample

## 🎯 Quick Test Queries (Verify Fixes)

### Test 1: KEEY Spelling Fix
**Query**: "How do you spell KEEY?"
**Expected Response**: Should say "K-E-E-Y" (NOT "K-E-Y")
**What to Check**: 
- ✅ Agent spells it as "K-E-E-Y"
- ❌ Agent does NOT say "K-E-Y" or "key"

### Test 2: City Listing Format Fix
**Query**: "What cities are available?" or "Which cities do you operate in?"
**Expected Response**: Should list cities WITHOUT numbers
**Good Examples**:
- ✅ "We have opportunities in London, Liverpool, Manchester, Birmingham, Leeds, Sheffield, Bristol, Newcastle, Cardiff, Glasgow, Edinburgh, and Belfast."
- ✅ "We operate in 12 major UK cities including London, Liverpool, Manchester, and others."

**Bad Examples** (Should NOT happen):
- ❌ "We have one London, two Liverpool, three Manchester..."
- ❌ "First is London, second is Liverpool, third is Manchester..."
- ❌ "Number one is London, number two is Liverpool..."

### Test 3: Combined Test - Ask About Cities
**Query**: "Tell me about the cities you're available in"
**Expected Response**: 
- Should list cities without numbers
- Should mention "KEEY" (not "key") in the response
- Should be natural and conversational

---

## 📋 Complete End-to-End Conversation Sample

### Scenario: New Inbound Call - Full Qualification & Booking Flow

**You (Caller)**: "Hi, I'm interested in learning about KEEY franchising."

**Agent**: "Thank you for calling KEEY Franchising! I'm here to help you learn more about our franchise opportunity. How can I assist you today?"

---

**You**: "What is KEEY?"

**Agent**: "KEEY is a UK-based short-let property management franchise opportunity. We help franchisees build high-earning property businesses without needing to own property. We have opportunities in 12 major UK cities. Which city are you most interested in?"

**✅ Check**: 
- Agent says "KEEY" (not "key")
- Agent answers the question concisely
- Agent transitions to qualification naturally

---

**You**: "Which cities are available?"

**Agent**: "We have opportunities in London, Liverpool, Manchester, Birmingham, Leeds, Sheffield, Bristol, Newcastle, Cardiff, Glasgow, Edinburgh, and Belfast. Which city are you most interested in?"

**✅ Check**: 
- Cities listed WITHOUT numbers (no "one London, two Liverpool")
- Natural listing format
- Agent asks follow-up question

---

**You**: "How do you spell KEEY?"

**Agent**: "K-E-E-Y. It's spelled K-E-E-Y."

**✅ Check**: 
- Agent spells it correctly as "K-E-E-Y"
- Does NOT say "K-E-Y" or "key"

---

**You**: "I'm interested in London."

**Agent**: "Great choice—London is one of our available territories. What's your timeline for getting started? Are you looking to move forward in 1-3 months, 3-6 months, 6+ months, or are you just exploring at this stage?"

**✅ Check**: 
- Agent acknowledges the city choice
- Agent asks about timeline naturally

---

**You**: "1 to 3 months."

**Agent**: "That's a strong timeline—many of our successful franchisees started with a similar sense of urgency. How would you describe your investment capacity? Would you say it's high, medium, low, or would you prefer not to discuss that right now?"

**✅ Check**: 
- Agent acknowledges timeline
- Agent asks about investment capacity

---

**You**: "It's medium."

**Agent**: "Thank you for sharing that. Based on your interest in London and your timeline, would you like to book a 20-minute discovery call? On the call, our franchise advisor will cover: how the KEEY franchise works, earnings potential, investment requirements, territory availability, and whether your background is a good fit."

**✅ Check**: 
- Agent acknowledges investment capacity
- Agent offers discovery call AFTER collecting all qualification data
- Agent mentions "KEEY" (not "key")

---

**You**: "Yes, can we do it today?"

**Agent**: "Great! Let me check available time slots for you."

**[Agent calls check_calendar_availability function]**

**Agent**: "We have several time slots available today. Here are a few options in UK time: 16:00, 16:20, or 16:40. Which works best for you?"

**✅ Check**: 
- Agent immediately checks availability (doesn't ask redundant questions)
- Agent presents time slots clearly with "UK time" mentioned
- Agent doesn't say "no slots for today" if slots are returned

---

**You**: "16:00 works for me."

**Agent**: "Perfect! I'll reserve the 16:00 slot for you. Could I get your name, please?"

**✅ Check**: 
- Agent asks for name AFTER time selection
- Agent doesn't make up a name

---

**You**: "It's John Smith."

**Agent**: "Thank you, John! And what's the best email address to send your calendar invite to?"

**✅ Check**: 
- Agent uses the name provided
- Agent asks for email

---

**You**: "john.smith@example.com"

**Agent**: "Thank you! Just to make sure I have it right, could you please spell that email address letter by letter for me?"

**✅ Check**: 
- Agent asks to confirm email by spelling

---

**You**: "j o h n dot s m i t h at e x a m p l e dot c o m"

**Agent**: "Perfect! Your discovery call is booked for [DATE] at 16:00 UK time. You'll receive a calendar invite at john.smith@example.com shortly. If you have any questions before the call, feel free to reach out. Looking forward to helping you explore the KEEY franchise opportunity!"

**[Agent calls book_discovery_call function with ALL parameters including qualification data]**

**✅ Check**: 
- Agent confirms booking with correct date/time
- Agent mentions "UK time"
- Agent mentions "KEEY" (not "key")
- Function call includes:
  - ✅ contactName: "John Smith"
  - ✅ contactEmail: "john.smith@example.com"
  - ✅ contactPhone: [actual caller's number]
  - ✅ appointmentDate: [correct date]
  - ✅ appointmentTime: "16:00"
  - ✅ interestedCity: "London"
  - ✅ timeline: "1-3 months"
  - ✅ investmentCapacity: "Medium"
  - ✅ timezone: "Europe/London"

---

## 🔍 Additional Test Scenarios

### Test Scenario A: Direct City Question
**You**: "What cities can I operate in?"
**Expected**: List cities without numbers, mention KEEY correctly

### Test Scenario B: Spelling Question Mid-Conversation
**You**: "Can you spell that company name again?"
**Expected**: "K-E-E-Y" (not "K-E-Y")

### Test Scenario C: Multiple City Mentions
**You**: "Is KEEY available in London? What about Manchester?"
**Expected**: 
- Agent mentions "KEEY" (not "key")
- Agent answers about both cities naturally
- No numbered lists

### Test Scenario D: Full Flow with Different Answers
**You**: "I'm exploring, interested in Manchester, and my investment capacity is low."
**Expected**: 
- Agent acknowledges all three qualification points
- Agent still offers discovery call
- All data passed to booking function

---

## ✅ Verification Checklist

After testing, verify:

### KEEY Spelling Fix:
- [ ] Agent spells KEEY as "K-E-E-Y" when asked
- [ ] Agent uses "KEEY" (not "key") throughout conversation
- [ ] Agent pronounces it as "key" but spells it correctly

### City Listing Fix:
- [ ] Agent lists cities WITHOUT numbers
- [ ] Agent doesn't say "one London, two Liverpool"
- [ ] Agent doesn't use ordinal numbers (first, second, third)
- [ ] Agent doesn't use cardinal numbers (one, two, three) when listing cities

### Overall Functionality:
- [ ] Agent greets naturally
- [ ] Agent collects qualification data (city, timeline, investment)
- [ ] Agent checks calendar availability correctly
- [ ] Agent collects name and email
- [ ] Agent confirms email by spelling
- [ ] Agent books appointment with ALL required fields
- [ ] Qualification data (interestedCity, timeline, investmentCapacity) is passed to booking function
- [ ] Phone number is auto-injected correctly

---

## 🚨 Red Flags (If You See These, Fixes Aren't Applied)

### KEEY Spelling Issues:
- ❌ Agent says "K-E-Y" when asked to spell
- ❌ Agent writes "key" in responses
- ❌ Agent consistently says "key" instead of "KEEY"

### City Listing Issues:
- ❌ Agent says "one London, two Liverpool"
- ❌ Agent says "first is London, second is Liverpool"
- ❌ Agent says "number one is London, number two is Liverpool"
- ❌ Agent uses any numbers when listing cities

### General Issues:
- ❌ Agent doesn't collect qualification data before booking
- ❌ Agent makes up names
- ❌ Agent doesn't confirm email by spelling
- ❌ Booking function missing qualification fields

---

## 📝 Testing Notes

1. **Test in Retell Chat Simulation First**: 
   - Set dynamic variable `{{phone}}` to a test number
   - Test the conversation flow
   - Verify function calls include all parameters

2. **Test with Real Call**:
   - Make an actual inbound call
   - Follow the conversation sample
   - Check logs to verify function calls

3. **Check Server Logs**:
   - Verify `book_discovery_call` includes all three qualification fields
   - Verify phone number is correct
   - Verify no errors in booking process

---

## 🎯 Quick Test Commands

Copy these into Retell Chat Simulation:

```
Test 1: "How do you spell KEEY?"
Test 2: "What cities are available?"
Test 3: "I'm interested in learning about KEEY. What cities can I operate in?"
Test 4: "Can you spell the company name?"
Test 5: Full conversation flow (use the sample above)
```

---

## 📊 Expected Function Call Format

When booking, the function call should look like this:

```json
{
  "name": "book_discovery_call_keey_franchising",
  "arguments": {
    "contactName": "John Smith",
    "contactEmail": "john.smith@example.com",
    "contactPhone": "+1234567890",
    "appointmentDate": "2026-01-09",
    "appointmentTime": "16:00",
    "interestedCity": "London",
    "timeline": "1-3 months",
    "investmentCapacity": "Medium",
    "timezone": "Europe/London"
  }
}
```

**Critical**: All three qualification fields (interestedCity, timeline, investmentCapacity) MUST be present.

