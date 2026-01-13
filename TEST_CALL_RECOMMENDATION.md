# 🎯 Which Agent to Test First?

## 🥇 Recommended: Start with **INBOUND Agent**

### Why Inbound First?
- ✅ **Easiest to test** - Just call your inbound number
- ✅ **No setup required** - No GHL workflow needed
- ✅ **Tests core functionality** - Booking, qualification, contact creation
- ✅ **Quick verification** - Can verify everything works in 5 minutes

### How to Test Inbound Agent:
1. **Call your Retell inbound number:** `+12136931521`
2. **Go through full flow:**
   - Agent greets you
   - Ask about KEEY
   - Answer qualification questions (city, timeline, investment)
   - Book a discovery call
   - Provide name and email (spell email letter by letter)
3. **Verify in GHL:**
   - Contact created
   - Appointment booked
   - Qualification data saved

---

## 🥈 Second: Test **OUTBOUND Agent** (Optional)

### Why Test Outbound?
- ✅ Tests form submission → call flow
- ✅ Verifies GHL workflow integration
- ✅ Tests agent using form data (name, email, phone)

### How to Test Outbound Agent:
1. **Submit a test form** in GHL (or your form that triggers the workflow)
2. **Wait for call** (should trigger automatically)
3. **Go through same flow** as inbound
4. **Verify** agent uses form data correctly

**Note:** Requires GHL workflow configured to trigger Retell calls.

---

## 🥉 Third: Test **CONFIRMATION Agent** (Later)

### Why Test Confirmation Later?
- ⚠️ **Requires existing appointment** - Need to book one first
- ⚠️ **Timing dependent** - Calls 1 hour before appointment
- ✅ **Test after inbound/outbound** - Once you have appointments

### How to Test Confirmation Agent:
1. **Book an appointment** (via inbound or outbound test)
2. **Wait for confirmation call** (1 hour before appointment)
3. **Test rescheduling flow**
4. **Verify** appointment updated in GHL

---

## 🎯 My Recommendation

### **Start with INBOUND Agent** ✅

**Why:**
- Simplest to test
- Tests all core functionality
- No dependencies
- Quick verification

**After Inbound Test:**
- If successful → You can go live!
- If you want extra confidence → Test Outbound too
- Confirmation can be tested later with real appointments

---

## 📋 Test Call Checklist (Inbound)

**Before Call:**
- [ ] Server is running
- [ ] Health check works
- [ ] Calendar has available slots

**During Call:**
- [ ] Agent greets you
- [ ] Agent asks qualification questions
- [ ] Agent checks calendar availability
- [ ] Agent books appointment
- [ ] Agent confirms booking

**After Call:**
- [ ] Check GHL: Contact created
- [ ] Check GHL: Appointment in calendar
- [ ] Check GHL: Qualification data saved (city, timeline, investment)
- [ ] Check email: Calendar invite received
- [ ] Check server logs: No errors

---

## 🚀 Quick Start

**To test Inbound Agent right now:**

1. **Make sure server is running:**
   ```bash
   npm start
   ```

2. **Call your inbound number:**
   - Number: `+12136931521`
   - (Or whatever your Retell inbound number is)

3. **Go through the flow** and verify everything works!

---

## ✅ Success Criteria

**Test call is successful if:**
- ✅ Agent conversation flows naturally
- ✅ Qualification questions asked
- ✅ Appointment booked successfully
- ✅ Contact created in GHL
- ✅ Qualification data saved
- ✅ Calendar invite sent
- ✅ No errors in server logs

**If all ✅ → You're ready for production!**

---

**Recommended:** Start with **INBOUND Agent** - it's the easiest and tests everything you need! 🎯

