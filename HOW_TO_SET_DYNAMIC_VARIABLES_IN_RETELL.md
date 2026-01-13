# 📋 How to Set Dynamic Variables in Retell Test Chat

## 🎯 Overview

Dynamic variables are passed to Retell agents in two ways:

1. **Real Calls**: Automatically from GHL webhook (`routes/ghl-webhook.js`)
2. **Test Chat**: Manually set in Retell's test interface

---

## 🧪 Setting Variables in Retell Test Chat

### **Step 1: Open Retell Dashboard**

1. Go to your Retell Dashboard
2. Select the **Confirmation Agent**
3. Click on **"Test"** or **"Chat"** (test simulation)

### **Step 2: Set Dynamic Variables**

In Retell's test interface, you should see a section for **"Dynamic Variables"** or **"Variables"**. Set these values:

#### **For Confirmation Agent:**

```json
{
  "name": "Arvanit Telaku",
  "phone": "+441234567890",
  "email": "arvanit@finishmaker.com",
  "contact_id": "XsfKq5AMn9qDSGxwGDOi",
  "appointment_id": "abc123xyz",
  "appointment_time": "17:00",
  "appointment_date": "2026-01-08",
  "appointment_formatted_date": "8 January 2026",
  "appointment_time_formatted": "5:00 PM"
}
```

#### **For Inbound Agent:**

```json
{
  "phone": "+441234567890"
}
```

_(Note: Inbound only has phone - name/email collected during call)_

#### **For Outbound Agent:**

```json
{
  "name": "Arvanit Telaku",
  "phone": "+441234567890",
  "email": "arvanit@finishmaker.com",
  "contact_id": "XsfKq5AMn9qDSGxwGDOi"
}
```

### **Step 3: Where to Find Variable Input**

In Retell's test interface, look for:

- **"Variables"** tab/section
- **"Dynamic Variables"** input field
- **"Test Variables"** or **"Simulation Variables"**
- Sometimes it's a JSON editor or key-value pairs

**If you can't find it:**

- Check the **"Settings"** or **"Configuration"** of the test chat
- Look for **"Advanced"** or **"Options"** in the test interface
- Some Retell versions have it in a sidebar or dropdown

---

## 🔄 How Variables Are Set in Real Calls

### **Confirmation Calls** (`routes/ghl-webhook.js`)

When a confirmation call is triggered from GHL, the webhook automatically sets:

```javascript
retell_llm_dynamic_variables: {
  name: `${contact.firstName || ''} ${contact.lastName || ''}`.trim(),
  email: contact.email || '',
  phone: phone, // Normalized phone number
  contact_id: contact.id || contactId || '',
  appointment_id: appointment.id || '',
  appointment_time: "17:00", // HH:MM format
  appointment_date: "2026-01-08", // YYYY-MM-DD format
  appointment_formatted_date: "8 January 2026", // Readable format
  appointment_time_formatted: "5:00 PM" // Natural format with AM/PM
}
```

### **Outbound Calls** (`routes/ghl-webhook.js`)

```javascript
retell_llm_dynamic_variables: {
  name: `${contact.firstName || ''} ${contact.lastName || ''}`.trim(),
  email: contact.email || '',
  phone: phone,
  contact_id: contact.id || contactId || '',
  retry_number: retryNumber
}
```

### **Inbound Calls**

Only `{{phone}}` is available (from the call itself). Name and email are collected during the conversation.

---

## 📝 Example: Testing Confirmation Agent

### **1. Set Variables in Retell Test Chat:**

```
name: Arvanit Telaku
phone: +441234567890
email: arvanit@finishmaker.com
contact_id: XsfKq5AMn9qDSGxwGDOi
appointment_id: abc123xyz
appointment_time: 17:00
appointment_date: 2026-01-08
appointment_formatted_date: 8 January 2026
appointment_time_formatted: 5:00 PM
```

### **2. Expected Greeting:**

With these variables set, the agent should say:

> "Hi Arvanit Telaku! This is calling from KEEY Franchising. I'm calling to confirm your discovery call scheduled for 5:00 PM today - that's in about an hour. Are you still able to make it?"

### **3. Testing Rescheduling:**

When user asks to reschedule:

- Agent should use `{{appointment_id}}` directly (if available)
- OR use `{{contact_id}}` or `{{phone}}` to call `get_appointment_id`
- Should NOT call with empty object `{}`

---

## 🔍 Troubleshooting

### **Problem: Variables Not Working in Test**

**Solution:**

1. Check variable names match exactly (case-sensitive)
2. Make sure you're using the correct format (JSON or key-value pairs)
3. Some Retell versions require variables to be set before starting the test
4. Try refreshing the test interface

### **Problem: Agent Says "{{name}}" Instead of Actual Name**

**Solution:**

- This means variables aren't being passed correctly
- Check that variables are set in the test interface
- Verify variable names match what's in the prompt (`{{name}}`, not `name`)

### **Problem: Auto-Injection Not Working**

**Solution:**

- In real calls, auto-injection happens in `webhooks/retell.js`
- In test simulation, you must manually set variables
- Auto-injection only works for function calls, not for agent speech

---

## ✅ Quick Checklist

- [ ] Open Retell Dashboard → Agent → Test/Chat
- [ ] Find "Dynamic Variables" or "Variables" section
- [ ] Set all required variables (see examples above)
- [ ] Start test conversation
- [ ] Verify agent uses actual values (not variable names)
- [ ] Test rescheduling to ensure `get_appointment_id` works

---

## 📚 Related Files

- **`routes/ghl-webhook.js`**: Sets variables for real calls
- **`webhooks/retell.js`**: Auto-injects variables into function calls
- **`confirmation-agent-prompt.txt`**: Instructions for using variables
- **`inbound-agent-prompt.txt`**: Instructions for inbound variables
- **`outbound-agent-prompt-FIXED.txt`**: Instructions for outbound variables

---

**Note:** If you can't find the variable input in Retell's UI, it might be in a different location depending on your Retell version. Check Retell's documentation or contact their support for the exact location in your dashboard.
