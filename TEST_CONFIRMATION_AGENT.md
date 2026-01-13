# 🧪 How to Test the Confirmation Agent

## ✅ Issue Fixed

The confirmation agent now receives **appointment time and date** as dynamic variables, so it can properly confirm appointments!

---

## 🎯 Testing Options

### **Option 1: Retell Chat Simulation** (Easiest - Recommended)

This is the **best way to test** without making a real call.

#### Steps:

1. **Go to Retell Dashboard**
   - Navigate to your **Confirmation Agent**
   - URL: `dashboard.retellai.com/agents/[confirmation-agent-id]`

2. **Open Test Chat**
   - Click the **"Test Chat"** button (top right)
   - This opens the chat simulation interface

3. **Set Dynamic Variables**
   - Click the **curly braces icon** `{}` (Dynamic Variables button)
   - A modal will open: **"Dynamic Variables"**

4. **Add Required Variables**
   Click **"+ Add"** and add these variables:
   
   ```
   Variable Name: name
   Test Value: Arvanit Telaku
   
   Variable Name: appointment_id
   Test Value: [any GHL appointment ID - optional for testing]
   
   Variable Name: appointment_time
   Test Value: 17:00
   
   Variable Name: appointment_date
   Test Value: 2026-01-08
   
   Variable Name: appointment_formatted_date
   Test Value: 8 January 2026
   
   Variable Name: appointment_time_formatted
   Test Value: 5:00 PM
   ```

5. **Click "Save"** to close the modal

6. **Start Chatting**
   - The agent should now greet you with: 
     *"Hi Arvanit Telaku! This is calling from KEEY Franchising. I'm calling to confirm your discovery call scheduled for 5:00 PM today - that's in about an hour. Are you still able to make it?"*

7. **Test Different Scenarios:**
   - ✅ **Confirm:** Say "yes" - agent should confirm and offer to answer questions
   - ✅ **Reschedule:** Say "no" or "I need to reschedule" - agent should offer new times
   - ✅ **Questions:** Ask about the franchise - agent should answer using Knowledge Base
   - ✅ **Cancel:** Say "I want to cancel" - agent should try to save it

---

### **Option 2: Real Call Test** (Most Realistic)

Test with an actual phone call:

1. **Book an Appointment**
   - Use the Inbound or Outbound agent to book a discovery call
   - Note the appointment ID and time

2. **Wait for Confirmation Call**
   - Confirmation calls are typically triggered 1 hour before the appointment
   - Or manually trigger via GHL webhook with `call_type: "confirmation"`

3. **Answer the Call**
   - Agent should mention the specific appointment time
   - Test different responses (confirm, reschedule, cancel)

---

### **Option 3: Manual Webhook Test** (Advanced)

Create a test script to trigger the confirmation call:

```javascript
// test-confirmation-call.js
const axios = require('axios');
require('dotenv').config();

async function testConfirmationCall() {
  const webhookUrl = 'http://localhost:3000/api/ghl-webhook'; // or your ngrok URL
  
  const payload = {
    call_type: 'confirmation',
    contact_id: 'YOUR_CONTACT_ID', // Replace with actual contact ID
    customer: {
      number: '+441234567890', // Your test phone number
      firstName: 'Arvanit',
      lastName: 'Telaku',
      email: 'arvanit@finishmaker.com'
    }
  };
  
  try {
    const response = await axios.post(webhookUrl, payload);
    console.log('✅ Confirmation call triggered:', response.data);
  } catch (error) {
    console.error('❌ Error:', error.response?.data || error.message);
  }
}

testConfirmationCall();
```

---

## ✅ What to Verify

### **1. Agent Greeting**
- ✅ Uses actual name: "Hi Arvanit Telaku!" (not "{{name}}")
- ✅ Mentions appointment time: "scheduled for 5:00 PM today"
- ✅ Mentions it's in about an hour

### **2. Confirmation Flow**
- ✅ If user says "yes": Agent confirms and offers to answer questions
- ✅ If user says "no": Agent offers to reschedule immediately
- ✅ If user asks questions: Agent answers using Knowledge Base

### **3. Rescheduling Flow**
- ✅ Agent uses `check_calendar_availability` to find new slots
- ✅ Agent presents slots with "UK time" mentioned
- ✅ Agent uses `reschedule_appointment` function correctly
- ✅ Agent confirms new appointment time

### **4. Function Calls**
- ✅ `check_calendar_availability` uses "today" for startDate (not hardcoded dates)
- ✅ `reschedule_appointment` uses correct appointment_id
- ✅ `update_confirmation_status` updates status correctly

---

## 🐛 Troubleshooting

### **Issue: Agent says "{{appointment_time_formatted}}" literally**
- **Fix:** Make sure you added the dynamic variable in Retell chat simulation
- **Check:** Variable name must be exactly: `appointment_time_formatted`

### **Issue: Agent doesn't know appointment time**
- **Fix:** Check that `getUpcomingAppointment` is working in GHL webhook
- **Check:** Verify appointment exists in GHL for the contact

### **Issue: Agent can't reschedule**
- **Fix:** Make sure `appointment_id` is passed as dynamic variable
- **Check:** Verify `reschedule_appointment` function is enabled in Retell

---

## 🎉 Success Criteria

✅ Agent greets with actual name and appointment time  
✅ Agent can confirm appointments  
✅ Agent can reschedule appointments  
✅ Agent uses Knowledge Base for questions  
✅ Agent doesn't hallucinate  
✅ Agent is concise and professional  

---

## 📝 Next Steps

After testing:
1. ✅ Update confirmation agent prompt in Retell Dashboard if needed
2. ✅ Test with real appointment booking
3. ✅ Monitor first few confirmation calls in production
4. ✅ Adjust prompt based on real call feedback

---

**Status:** ✅ **READY TO TEST**

