# ⚡ Quick Pre-Launch Check (5 Minutes)

**Run this BEFORE your first test call to ensure everything is ready.**

---

## ✅ Automated Checks (Already Done)

Based on `verify-system.js` output:
- ✅ **Environment Variables:** All 19 required variables set
- ✅ **Webhook Server:** Accessible at `https://robbyn-expressible-cognately.ngrok-free.dev`
- ✅ **GHL API:** Connected and working
- ✅ **Retell API:** Key valid

---

## 📋 Manual Checks (Do These Now)

### 1. Qualification Data Custom Fields (2 min)

**Check your `.env` file has these:**
- [ ] `GHL_CUSTOM_FIELD_INTERESTED_CITY=...`
- [ ] `GHL_CUSTOM_FIELD_TIMELINE=...`
- [ ] `GHL_CUSTOM_FIELD_INVESTMENT_CAPACITY=...`
- [ ] `GHL_CUSTOM_FIELD_QUALIFICATION_STATUS=...`
- [ ] `GHL_CUSTOM_FIELD_CALL_SOURCE=...`

**If missing:** These are required for qualification data to be saved. Add them to `.env`.

---

### 2. Retell Dashboard - Quick Verification (2 min)

**For each agent (Inbound, Outbound, Confirmation):**

- [ ] **Webhook URL** = `https://robbyn-expressible-cognately.ngrok-free.dev/webhooks/retell`
- [ ] **System Prompt** = Updated (from prompt files)
- [ ] **Functions Enabled:**
  - [ ] `check_calendar_availability_keey_franchising`
  - [ ] `book_discovery_call_keey_franchising`
  - [ ] `reschedule_appointment` (Confirmation agent only)
- [ ] **Knowledge Base** = Connected to agent

**Quick Test:** Use Retell's "Test Function" feature to verify webhook connectivity.

---

### 3. Server Status (1 min)

- [ ] Server is running (`npm start`)
- [ ] No errors in console
- [ ] Health check works: Visit `https://robbyn-expressible-cognately.ngrok-free.dev/health`

---

## 🎯 You're Ready If:

✅ All automated checks passed  
✅ Qualification custom fields in `.env`  
✅ Retell agents configured correctly  
✅ Server running without errors  

---

## 🚀 Next Step:

**Make your first test call!**

See `PRE_LAUNCH_TEST_PLAN.md` for detailed test call instructions.

---

## ⚠️ If Something's Missing:

1. **Missing Custom Fields:** Run `node scripts/fetch-ghl-custom-fields.js` to find IDs
2. **Webhook Not Working:** Check ngrok is running and URL is correct
3. **Retell Functions Not Working:** Verify webhook URL in Retell dashboard
4. **Server Errors:** Check logs and fix issues

---

**Last Checked:** {{DATE}}

