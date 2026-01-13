import { handleFunctionCall } from '../services/functionHandler.js';
import { handleCallStatus } from '../services/callStatusHandler.js';

export async function handleRetellWebhook(req, res) {
  try {
    console.log('📥 Retell Webhook Received');
    console.log('📋 Request Body:', JSON.stringify(req.body, null, 2));

    // Retell sends function calls directly in the request body
    // Check if it's a function call (has function_name or name field)
    const functionName = req.body.function_name || req.body.name || req.body.functionName;
    
    if (functionName) {
      // This is a function call
      // Retell can send parameters in different formats:
      // 1. req.body.args (Retell playground/test chat format)
      // 2. req.body.arguments (most common in production)
      // 3. req.body.parameters
      // 4. Directly in req.body (if none of the above, extract from req.body but exclude function_name and call fields)
      let parameters = req.body.args || req.body.arguments || req.body.parameters;
      
      // If parameters not found, extract from req.body (excluding function name fields and call object)
      if (!parameters || (typeof parameters === 'object' && Object.keys(parameters).length === 0)) {
        parameters = { ...req.body };
        delete parameters.function_name;
        delete parameters.name;
        delete parameters.functionName;
        delete parameters.arguments;
        delete parameters.parameters;
        delete parameters.args;
        delete parameters.call; // Exclude the call object that Retell sends
      }
      
      // CRITICAL: Extract phone number and dynamic variables from call context (for real calls)
      // Retell provides from_number and to_number in the call object or request body
      // In real calls, these are automatically available - agent should NOT ask for phone
      const callContext = req.body.call || req.body.call_data || {};
      const fromNumber = callContext.from_number || req.body.from_number || parameters.from_number;
      const toNumber = callContext.to_number || req.body.to_number || parameters.to_number;
      
      // Extract dynamic variables from call context (if available)
      // Retell may pass these in different locations:
      // 1. call.retell_llm_dynamic_variables (most common in real calls)
      // 2. req.body.retell_llm_dynamic_variables (alternative location)
      // 3. callContext.dynamic_variables (alternative format)
      // 4. req.body.dynamic_variables (alternative format)
      // 5. In test simulation, they might be in req.body directly (name, phone, email, contact_id, appointment_id)
      const dynamicVars = callContext.retell_llm_dynamic_variables || 
                         req.body.retell_llm_dynamic_variables || 
                         callContext.dynamic_variables ||
                         req.body.dynamic_variables ||
                         // Fallback: Check if variables are in req.body directly (test simulation)
                         (req.body.name || req.body.phone || req.body.email || req.body.contact_id || req.body.appointment_id ? {
                           name: req.body.name,
                           phone: req.body.phone,
                           email: req.body.email,
                           contact_id: req.body.contact_id,
                           appointment_id: req.body.appointment_id
                         } : {});
      
      // Automatically inject call context phone numbers into parameters
      // Priority: from_number (inbound) > to_number (outbound)
      // Only inject if not already provided (don't override if agent explicitly passed contactPhone)
      if (!parameters.contactPhone && (fromNumber || toNumber)) {
        if (fromNumber) {
          parameters.from_number = fromNumber;
          console.log(`📞 Auto-injected from_number from call context: ${fromNumber}`);
        }
        if (toNumber) {
          parameters.to_number = toNumber;
          console.log(`📞 Auto-injected to_number from call context: ${toNumber}`);
        }
      }
      
      // CRITICAL: Auto-inject phone number for book_discovery_call
      // ALWAYS use the real caller's number, even if agent passes a wrong one
      // For inbound calls: use from_number (caller's number) - ALWAYS override
      // For outbound calls: use to_number (recipient's number) - ALWAYS override
      if (functionName === 'book_discovery_call_keey_franchising' || functionName === 'book_discovery_call') {
        // Determine if this is an inbound call
        const RETELL_PHONE_NUMBER = process.env.RETELL_PHONE_NUMBER;
        const isInboundCall = fromNumber && toNumber && RETELL_PHONE_NUMBER && toNumber === RETELL_PHONE_NUMBER;
        
        // ALWAYS use the correct phone number from call context
        // Priority: from_number (inbound) > to_number (outbound) > dynamicVars.phone > agent's contactPhone
        if (isInboundCall && fromNumber) {
          // Inbound call: ALWAYS use caller's number (from_number)
          if (parameters.contactPhone && parameters.contactPhone !== fromNumber) {
            console.log(`⚠️ Agent passed wrong phone number: ${parameters.contactPhone}. Overriding with real caller's number: ${fromNumber}`);
          }
          parameters.contactPhone = fromNumber;
          console.log(`📞 Auto-injected contactPhone from from_number (inbound call): ${fromNumber}`);
        } else if (!isInboundCall && toNumber && toNumber !== RETELL_PHONE_NUMBER) {
          // Outbound call: use recipient's number (to_number)
          if (parameters.contactPhone && parameters.contactPhone !== toNumber) {
            console.log(`⚠️ Agent passed wrong phone number: ${parameters.contactPhone}. Overriding with recipient's number: ${toNumber}`);
          }
          parameters.contactPhone = toNumber;
          console.log(`📞 Auto-injected contactPhone from to_number (outbound call): ${toNumber}`);
        } else if (dynamicVars && dynamicVars.phone) {
          // Fallback: use from dynamic variables
          if (parameters.contactPhone && parameters.contactPhone !== dynamicVars.phone) {
            console.log(`⚠️ Agent passed wrong phone number: ${parameters.contactPhone}. Overriding with dynamic variable: ${dynamicVars.phone}`);
          }
          parameters.contactPhone = dynamicVars.phone;
          console.log(`📞 Auto-injected contactPhone from dynamic variables: ${dynamicVars.phone}`);
        } else if (!parameters.contactPhone) {
          // Last resort: use from_number or to_number if available
          if (fromNumber) {
            parameters.contactPhone = fromNumber;
            console.log(`📞 Auto-injected contactPhone from from_number (fallback): ${fromNumber}`);
          } else if (toNumber && toNumber !== RETELL_PHONE_NUMBER) {
            parameters.contactPhone = toNumber;
            console.log(`📞 Auto-injected contactPhone from to_number (fallback): ${toNumber}`);
          }
        }
      }
      
      // Auto-inject dynamic variables for functions that need them (only if parameter is empty/missing)
      // This helps with get_appointment_id, reschedule_appointment, etc.
      if (dynamicVars && Object.keys(dynamicVars).length > 0) {
        // For get_appointment_id: auto-inject contact_id, phone, email if missing
        if (functionName === 'get_appointment_id') {
          if (!parameters.contactId && !parameters.contact_id && dynamicVars.contact_id) {
            parameters.contactId = dynamicVars.contact_id;
            console.log(`🔗 Auto-injected contact_id from dynamic variables: ${dynamicVars.contact_id}`);
          }
          if (!parameters.phone && dynamicVars.phone) {
            parameters.phone = dynamicVars.phone;
            console.log(`📞 Auto-injected phone from dynamic variables: ${dynamicVars.phone}`);
          }
          if (!parameters.email && dynamicVars.email) {
            parameters.email = dynamicVars.email;
            console.log(`📧 Auto-injected email from dynamic variables: ${dynamicVars.email}`);
          }
        }
        
        // For reschedule_appointment: auto-inject appointment_id if missing
        if (functionName === 'reschedule_appointment') {
          if (!parameters.appointmentId && !parameters.appointment_id && dynamicVars.appointment_id) {
            parameters.appointmentId = dynamicVars.appointment_id;
            console.log(`📅 Auto-injected appointment_id from dynamic variables: ${dynamicVars.appointment_id}`);
          }
        }
        
        // For update_confirmation_status: auto-inject contact_id, phone, email if missing
        if (functionName === 'update_confirmation_status') {
          if (!parameters.contactId && !parameters.contact_id && dynamicVars.contact_id) {
            parameters.contactId = dynamicVars.contact_id;
            console.log(`🔗 Auto-injected contact_id from dynamic variables: ${dynamicVars.contact_id}`);
          }
          if (!parameters.phone && dynamicVars.phone) {
            parameters.phone = dynamicVars.phone;
            console.log(`📞 Auto-injected phone from dynamic variables: ${dynamicVars.phone}`);
          }
          if (!parameters.email && dynamicVars.email) {
            parameters.email = dynamicVars.email;
            console.log(`📧 Auto-injected email from dynamic variables: ${dynamicVars.email}`);
          }
        }
      }
      
      console.log('🔍 Extracted parameters:', JSON.stringify(parameters, null, 2));
      
      const result = await handleFunctionCall({
        function_name: functionName,
        parameters: parameters
      });
      return res.json(result);
    }

    // Handle Retell events
    // Retell can send events in different formats:
    // 1. { event: 'call_ended', call: {...} } - event at top level, call data nested
    // 2. { event: 'call_ended', call_id, agent_id, ... } - event at top level, call data at same level
    // 3. { call_id, agent_id, ... } - no event wrapper, direct call data
    const event = req.body.event;
    // Extract data - prioritize nested 'call' object, then 'data', then use body directly
    const data = req.body.call || req.body.data || (req.body.call_id ? req.body : null);
    
    if (event === 'function_calling' || event === 'function_call') {
      // Handle different data formats
      let functionCallData;
      if (data && (data.function_name || data.name)) {
        // Data already has function_name/name
        let parameters = data.parameters || data.arguments;
        
        // If parameters not found, extract from data (excluding function name fields)
        if (!parameters || (typeof parameters === 'object' && Object.keys(parameters).length === 0)) {
          parameters = { ...data };
          delete parameters.function_name;
          delete parameters.name;
          delete parameters.functionName;
          delete parameters.arguments;
          delete parameters.parameters;
        }
        
        functionCallData = {
          function_name: data.function_name || data.name,
          parameters: parameters
        };
      } else if (data && data.functionCallData) {
        // Nested functionCallData
        functionCallData = data.functionCallData;
      } else {
        // Use data as-is
        functionCallData = data;
      }
      const result = await handleFunctionCall(functionCallData);
      return res.json(result);
    }

    if (event === 'call_started') {
      console.log('📞 Call started:', data?.call_id);
    }

    if (event === 'call_ended' || event === 'status_update' || req.body.call_id) {
      // Handle call status for retry logic
      // Retell sends call data in different formats:
      // 1. { event: 'call_ended', call: {...} } - extract call object (most common)
      // 2. { event: 'call_ended', call_id, agent_id, ... } - use body directly
      // 3. { call_id, agent_id, ... } - use body directly (no event wrapper)
      let callData = null;
      
      if (req.body.call) {
        // Format 1: Nested call object
        callData = req.body.call;
      } else if (req.body.call_id) {
        // Format 2 or 3: Call data at top level
        callData = req.body;
      } else if (data && data.call_id) {
        // Format 2: Data object has call_id
        callData = data;
      }
      
      console.log('📞 Call ended/status update:', callData?.call_id);
      if (callData && callData.call_id) {
        await handleCallStatus(callData);
      } else {
        console.warn('⚠️  Call status event received but no call_id found:', JSON.stringify(req.body));
      }
    }

    // Acknowledge webhook
    res.json({ status: 'received' });
  } catch (error) {
    console.error('❌ Webhook error:', error);
    res.status(500).json({ error: error.message });
  }
}

