# 🎤 Microphone Troubleshooting Guide

**Complete guide to fix microphone issues when testing your Retell voice agent.**

---

## 🔍 Quick Diagnosis

**Where are you testing?**

- [ ] Retell Dashboard → Test Chat/Simulation
- [ ] Retell Dashboard → Phone Call Test
- [ ] Other browser-based interface

**What happens when you speak?**

- [ ] No audio indicator shows (no waveform, no "listening" indicator)
- [ ] Audio indicator shows but agent doesn't respond
- [ ] Agent responds but can't hear you clearly

---

## ✅ Step-by-Step Troubleshooting

### **Step 1: Check Browser Microphone Permissions**

#### **Chrome/Edge:**

1. Click the **lock icon** 🔒 in the address bar (left of URL)
2. Find **"Microphone"** in the permissions list
3. Set it to **"Allow"** (not "Block" or "Ask")
4. **Refresh the page** (F5 or Ctrl+R)

#### **Firefox:**

1. Click the **shield icon** 🛡️ in the address bar
2. Click **"Permissions"** → **"Microphone"**
3. Set to **"Allow"**
4. **Refresh the page**

#### **Safari:**

1. Go to **Safari** → **Preferences** → **Websites** → **Microphone**
2. Find `retell.ai` in the list
3. Set to **"Allow"**
4. **Refresh the page**

---

### **Step 2: Check Windows Microphone Privacy Settings**

**This is often the culprit on Windows!**

1. Press **Windows Key + I** (opens Settings)
2. Go to **Privacy & Security** → **Microphone**
3. Make sure **"Microphone access"** is **ON** ✅
4. Make sure **"Let apps access your microphone"** is **ON** ✅
5. Scroll down to **"Let desktop apps access your microphone"** → **ON** ✅
6. **Close and reopen your browser** (not just refresh)

---

### **Step 3: Check Which Microphone is Selected**

#### **In Windows:**

1. Right-click the **speaker icon** 🔊 in system tray (bottom right)
2. Select **"Sound settings"**
3. Scroll to **"Input"** section
4. Make sure the **correct microphone** is selected
5. **Test your microphone** - speak and watch the blue bar move
6. If no blue bar moves, your mic isn't working at the system level

#### **In Browser (Chrome/Edge):**

1. Go to **Settings** → **Privacy and security** → **Site settings** → **Microphone**
2. Click **"Manage"** next to "Allowed to use your microphone"
3. Find `retell.ai` and check which microphone is selected
4. Make sure it's the **correct one**

---

### **Step 4: Check Retell Interface Settings**

1. **In Retell Dashboard:**

   - Look for a **microphone icon** 🎤 or **audio settings** button
   - Click it and verify:
     - Microphone is **enabled** (not muted)
     - **Correct microphone** is selected
     - Volume/gain is **not set to 0**

2. **In Test Chat:**
   - Look for a **microphone button** or **"Start speaking"** button
   - Make sure it's **clicked/activated** (not grayed out)
   - Some interfaces require you to **hold** the button while speaking

---

### **Step 5: Test Microphone in Other Apps**

**Verify your microphone works elsewhere:**

1. **Windows Voice Recorder:**

   - Press **Windows Key**, type "Voice Recorder"
   - Record a short clip
   - Play it back - can you hear yourself?

2. **Browser Test:**

   - Go to: https://www.onlinemictest.com/
   - Click **"Test my mic"**
   - Speak - do you see the waveform moving?

3. **Zoom/Teams Test:**
   - Open Zoom or Teams
   - Join a test meeting
   - Can others hear you?

**If microphone doesn't work in ANY app:**

- It's a Windows/system issue, not Retell
- Check Windows privacy settings (Step 2)
- Check microphone drivers

**If microphone works in other apps but NOT Retell:**

- It's a browser permissions issue
- Go back to Step 1 (Browser Permissions)

---

### **Step 6: Clear Browser Cache & Permissions**

**Sometimes permissions get stuck:**

#### **Chrome/Edge:**

1. Click the **lock icon** 🔒 in address bar
2. Click **"Reset permissions"** (if available)
3. Or go to: `chrome://settings/content/microphone`
4. Remove `retell.ai` from the list
5. **Close browser completely** (all windows)
6. **Reopen browser** and go to Retell
7. **Grant permission again** when prompted

#### **Firefox:**

1. Go to: `about:preferences#privacy`
2. Scroll to **"Permissions"** → Click **"Settings"** next to Microphone
3. Remove `retell.ai` from the list
4. **Close and reopen browser**

---

### **Step 7: Try a Different Browser**

**If nothing works, try a different browser:**

- If using Chrome → Try **Edge** or **Firefox**
- If using Firefox → Try **Chrome** or **Edge**
- If using Edge → Try **Chrome**

**Why this helps:**

- Different browsers handle permissions differently
- One browser might have cached bad permissions
- Fresh browser = fresh permissions

---

### **Step 8: Check for Browser Extensions**

**Some extensions block microphone access:**

1. **Disable all extensions temporarily:**

   - Chrome: `chrome://extensions/` → Toggle all OFF
   - Firefox: `about:addons` → Disable all
   - Edge: `edge://extensions/` → Toggle all OFF

2. **Test Retell again**

3. **If it works:** Re-enable extensions one by one to find the culprit

**Common culprits:**

- Privacy extensions (Privacy Badger, Ghostery)
- Ad blockers (uBlock Origin, AdBlock Plus)
- Security extensions

---

### **Step 9: Check Windows Audio Services**

**Make sure Windows audio services are running:**

1. Press **Windows Key + R**
2. Type: `services.msc` and press Enter
3. Find **"Windows Audio"** service
4. Make sure it's **Running** (Status column)
5. If not running, right-click → **Start**
6. Set **Startup type** to **"Automatic"**

---

### **Step 10: Update Audio Drivers**

**Outdated drivers can cause issues:**

1. Press **Windows Key + X**
2. Select **"Device Manager"**
3. Expand **"Audio inputs and outputs"**
4. Right-click your microphone → **"Update driver"**
5. Select **"Search automatically for drivers"**
6. Restart computer after update

---

## 🎯 Most Common Fixes (Try These First!)

### **Fix #1: Windows Privacy Settings** (Most Common!)

```
Windows Settings → Privacy → Microphone → Allow access ✅
```

### **Fix #2: Browser Permissions**

```
Browser → Lock icon → Microphone → Allow ✅
```

### **Fix #3: Wrong Microphone Selected**

```
Windows Sound Settings → Input → Select correct mic ✅
```

### **Fix #4: Microphone Muted**

```
Check system tray microphone icon → Unmute ✅
```

---

## 🔧 Advanced Troubleshooting

### **Check Browser Console for Errors:**

1. Press **F12** (opens Developer Tools)
2. Go to **Console** tab
3. Try using microphone in Retell
4. Look for **red error messages**
5. Common errors:
   - `NotAllowedError` → Permission denied
   - `NotFoundError` → Microphone not found
   - `NotReadableError` → Microphone in use by another app

### **Check Retell Network Requests:**

1. Press **F12** → **Network** tab
2. Filter by **"Media"** or **"WebSocket"**
3. Try using microphone
4. Look for failed requests (red entries)

---

## 📞 Still Not Working?

**If none of the above fixes work:**

1. **Check Retell Documentation:**

   - Retell might have specific microphone requirements
   - Check their support/docs for known issues

2. **Test on a Different Computer:**

   - If it works on another computer → Your computer has the issue
   - If it doesn't work anywhere → Retell/account issue

3. **Contact Retell Support:**
   - They might have account-specific settings
   - They can check if there are any restrictions

---

## ✅ Verification Checklist

After trying fixes, verify:

- [ ] Microphone works in Windows Voice Recorder ✅
- [ ] Microphone works in browser test (onlinemictest.com) ✅
- [ ] Browser shows microphone permission as "Allow" ✅
- [ ] Windows Privacy → Microphone → All settings ON ✅
- [ ] Correct microphone selected in Windows ✅
- [ ] Correct microphone selected in browser ✅
- [ ] Retell interface shows microphone as active/enabled ✅
- [ ] No browser extensions blocking microphone ✅

---

## 🎯 Quick Test

**After applying fixes, test quickly:**

1. Go to: https://www.onlinemictest.com/
2. Click **"Test my mic"**
3. Speak - **waveform should move** ✅
4. If waveform moves → Microphone works, issue is with Retell permissions
5. If waveform doesn't move → Microphone issue, check Windows/system settings

---

## 🚨 URGENT: Waveform Not Moving (System-Level Issue)

**IMPORTANT:** If you only see "Microphone access" and "Let apps access your microphone" (no "Let desktop apps access your microphone" option), that's normal for some Windows 11 versions. The first two settings being ON is sufficient.

Since Chrome has accessed your microphone recently (visible in Recent activity), the issue is likely:

1. Chrome's individual permission might be blocked
2. Microphone volume is at 0 or muted
3. Wrong microphone selected
4. Microphone driver issue

**If the waveform test doesn't move, your microphone isn't working at the Windows level.**

### **Step 1: Check Windows Privacy Settings (CRITICAL!)**

1. Press **Windows Key + I** (opens Settings)
2. Go to **Privacy & Security** → **Microphone**
3. **CRITICAL SETTINGS:**
   - ✅ **"Microphone access"** must be **ON**
   - ✅ **"Let apps access your microphone"** must be **ON**
   - ✅ **"Let desktop apps access your microphone"** must be **ON**
4. **Scroll down** and check:
   - ✅ Make sure your browser (Chrome/Edge/Firefox) is **allowed**
5. **Close ALL browser windows completely**
6. **Reopen browser** and test again

### **Step 2: Check Windows Sound Settings**

1. Right-click the **speaker icon** 🔊 in system tray (bottom right)
2. Select **"Sound settings"**
3. Scroll to **"Input"** section
4. **Check:**
   - Is a microphone listed? (If not, Windows doesn't detect your mic)
   - Is the correct microphone selected?
   - **Test your microphone** - speak loudly and watch the blue bar
   - If blue bar doesn't move → Continue to Step 3

### **Step 3: Check Microphone Volume & Unmute**

1. In **Sound settings** → **Input** section
2. Click **"Test your microphone"** or **"Device properties"**
3. **Check:**
   - **Volume slider** is NOT at 0 (should be at least 50%)
   - **Microphone is NOT muted** (no red X or mute icon)
4. **Adjust volume** to 70-80%
5. **Test again** - speak and watch the blue bar

### **Step 4: Check Device Manager**

1. Press **Windows Key + X**
2. Select **"Device Manager"**
3. Expand **"Audio inputs and outputs"**
4. **Look for:**
   - Your microphone device (might be called "Microphone", "Built-in Microphone", or your headset name)
   - **Yellow warning triangle** ⚠️ = Driver issue
   - **Red X** = Device disabled
5. **If you see a warning:**
   - Right-click the device → **"Update driver"**
   - Select **"Search automatically for drivers"**
   - Restart computer after update

### **Step 5: Check if Microphone is Disabled**

1. In **Device Manager** → **Audio inputs and outputs**
2. Right-click your microphone device
3. If you see **"Enable device"** → Click it (device was disabled)
4. If you see **"Disable device"** → Device is enabled (good)

### **Step 6: Check Windows Audio Service**

1. Press **Windows Key + R**
2. Type: `services.msc` and press Enter
3. Find **"Windows Audio"** in the list
4. **Check:**
   - **Status** should be **"Running"**
   - **Startup type** should be **"Automatic"**
5. **If not running:**
   - Right-click → **Start**
   - Right-click → **Properties** → Set Startup type to **"Automatic"**

### **Step 7: Test Microphone in Windows Voice Recorder**

1. Press **Windows Key**
2. Type: **"Voice Recorder"**
3. Press Enter
4. Click the **red record button** 🎙️
5. **Speak for 5 seconds**
6. Click **Stop**
7. **Play it back** - can you hear yourself?

**Results:**

- ✅ **Can hear yourself** → Microphone works! Go back to browser permissions
- ❌ **Can't hear yourself** → Continue to Step 8

### **Step 8: Check Physical Connections**

**If using external microphone/headset:**

1. **Unplug and replug** the microphone/headset
2. **Try a different USB port** (if USB)
3. **Check the mute button** on your headset (if it has one)
4. **Check volume controls** on your headset
5. **Try a different microphone** (if available) to test if it's hardware

**If using built-in laptop microphone:**

1. **Check if there's a physical mute switch** on your laptop
2. **Check keyboard shortcuts** - some laptops have Fn+F4 or similar to mute mic
3. **Check laptop settings** - some have microphone disabled in BIOS

### **Step 9: Run Windows Audio Troubleshooter**

1. Press **Windows Key + I**
2. Go to **System** → **Troubleshoot** → **Other troubleshooters**
3. Find **"Recording Audio"**
4. Click **"Run"**
5. Follow the prompts
6. **Restart computer** after troubleshooting

### **Step 10: Update Audio Drivers**

1. Press **Windows Key + X**
2. Select **"Device Manager"**
3. Expand **"Audio inputs and outputs"**
4. Right-click your microphone → **"Update driver"**
5. Select **"Search automatically for drivers"**
6. **If that doesn't work:**
   - Right-click → **"Uninstall device"** (check "Delete driver" if shown)
   - **Restart computer**
   - Windows will reinstall drivers automatically

---

## 🎯 Quick Fix Checklist (If Waveform Not Moving)

**Do these in order:**

1. ✅ **Windows Privacy** → Microphone → All settings ON
2. ✅ **Sound Settings** → Input → Test microphone (blue bar should move)
3. ✅ **Sound Settings** → Input → Volume NOT at 0, NOT muted
4. ✅ **Device Manager** → Audio inputs → No warnings, device enabled
5. ✅ **Windows Audio Service** → Running
6. ✅ **Voice Recorder** → Can record and hear playback
7. ✅ **Physical connections** → Unplug/replug, check mute buttons
8. ✅ **Audio Troubleshooter** → Run Windows troubleshooter
9. ✅ **Update Drivers** → Update audio drivers
10. ✅ **Restart Computer** → After all changes

**After each step, test on https://www.onlinemictest.com/**

---

**Last Updated:** 2026-01-09  
**Status:** Comprehensive troubleshooting guide with system-level fixes
