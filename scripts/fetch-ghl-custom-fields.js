/**
 * Script to fetch Custom Field IDs from GoHighLevel API
 * 
 * This script uses your GHL_API_KEY and GHL_LOCATION_ID from .env
 * to fetch all custom fields and help you identify the IDs you need.
 * 
 * Usage: node scripts/fetch-ghl-custom-fields.js
 */

import axios from 'axios';
import dotenv from 'dotenv';

dotenv.config();

// Direct API call to bypass automatic locationId addition
async function directGhlApiRequest(baseUrl, endpoint) {
  const apiKey = process.env.GHL_API_KEY;
  
  if (!apiKey) {
    throw new Error('GHL_API_KEY is not configured');
  }
  
  const url = `${baseUrl}${endpoint}`;
  
  try {
    const response = await axios({
      method: 'GET',
      url,
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Version': '2021-07-28',
        'Content-Type': 'application/json'
      },
      timeout: 30000
    });
    
    return response.data;
  } catch (error) {
    if (error.response) {
      const err = new Error(`GHL API Error: ${error.response.status} - ${JSON.stringify(error.response.data)}`);
      err.status = error.response.status;
      err.data = error.response.data;
      throw err;
    }
    throw error;
  }
}

// Fields we're looking for
const TARGET_FIELDS = [
  { name: 'Interested City', envVar: 'GHL_CUSTOM_FIELD_INTERESTED_CITY' },
  { name: 'Timeline', envVar: 'GHL_CUSTOM_FIELD_TIMELINE' },
  { name: 'Investment Capacity', envVar: 'GHL_CUSTOM_FIELD_INVESTMENT_CAPACITY' },
  { name: 'Qualification Status', envVar: 'GHL_CUSTOM_FIELD_QUALIFICATION_STATUS' },
  { name: 'Call Source', envVar: 'GHL_CUSTOM_FIELD_CALL_SOURCE' }
];

async function fetchCustomFields() {
  console.log('🔍 Fetching Custom Fields from GoHighLevel API...\n');
  
  try {
    const locationId = process.env.GHL_LOCATION_ID;
    
    // Try different base URLs and endpoint formats
    // GHL uses both api.gohighlevel.com and services.leadconnectorhq.com
    const baseUrls = [
      'https://services.leadconnectorhq.com',
      'https://api.gohighlevel.com/v1'
    ];
    
    const endpoints = [
      `/locations/${locationId}/customFields`,  // Path parameter format
      `/customFields?locationId=${locationId}`,   // Query param format
      '/customFields'                            // Simple format
    ];
    
    let customFields = null;
    let usedEndpoint = null;
    
    for (const baseUrl of baseUrls) {
      for (const endpoint of endpoints) {
        try {
          const fullUrl = `${baseUrl}${endpoint}`;
          console.log(`   Trying: ${fullUrl}...`);
          const response = await directGhlApiRequest(baseUrl, endpoint);
          
          // Handle different response formats
          if (response.customFields) {
            customFields = response.customFields;
            usedEndpoint = fullUrl;
            break;
          } else if (Array.isArray(response)) {
            customFields = response;
            usedEndpoint = fullUrl;
            break;
          } else if (response.data && Array.isArray(response.data)) {
            customFields = response.data;
            usedEndpoint = fullUrl;
            break;
          } else if (response.data && response.data.customFields) {
            customFields = response.data.customFields;
            usedEndpoint = fullUrl;
            break;
          } else if (response.fields && Array.isArray(response.fields)) {
            customFields = response.fields;
            usedEndpoint = fullUrl;
            break;
          }
        } catch (error) {
          if (error.status === 404) {
            console.log(`      ❌ 404 - Endpoint not found`);
          } else if (error.status === 401) {
            console.log(`      ❌ 401 - Not authorized for this scope`);
          } else if (error.status === 422) {
            console.log(`      ❌ 422 - Invalid request format`);
          } else {
            console.log(`      ❌ ${error.message}`);
          }
          continue;
        }
      }
      if (customFields) break; // Found it, stop trying
    }
    
    if (!customFields || customFields.length === 0) {
      console.error('❌ No custom fields found or unable to fetch them.');
      console.log('\n   Possible reasons:');
      console.log('   1. API endpoint might be different');
      console.log('   2. API key might not have permissions');
      console.log('   3. No custom fields exist in your GHL account');
      console.log('\n   💡 Try checking GHL API documentation or GHL dashboard manually');
      return;
    }
    
    console.log(`✅ Found ${customFields.length} custom field(s)!\n`);
    console.log(`   Used endpoint: ${usedEndpoint}\n`);
    
    // Display all custom fields
    console.log('📋 All Custom Fields in your GHL account:\n');
    console.log('─'.repeat(80));
    
    customFields.forEach((field, index) => {
      console.log(`\n${index + 1}. ${field.name || field.label || 'Unnamed Field'}`);
      console.log(`   ID: ${field.id || field._id || 'N/A'}`);
      console.log(`   Type: ${field.type || field.fieldType || 'N/A'}`);
      if (field.options && Array.isArray(field.options)) {
        console.log(`   Options: ${field.options.map(o => o.name || o.label || o).join(', ')}`);
      }
    });
    
    console.log('\n' + '─'.repeat(80));
    
    // Try to match target fields
    console.log('\n🎯 Matching Target Fields:\n');
    
    const foundFields = [];
    const missingFields = [];
    
    TARGET_FIELDS.forEach(target => {
      // Try multiple matching strategies
      const matches = customFields.filter(field => {
        const fieldName = (field.name || field.label || '').toLowerCase();
        const targetName = target.name.toLowerCase();
        
        // Exact match
        if (fieldName === targetName) return true;
        
        // Partial match (e.g., "Interested City" matches "City" or "Interest City")
        if (fieldName.includes(targetName) || targetName.includes(fieldName)) return true;
        
        // Word match (e.g., "Investment Capacity" matches "Investment" or "Capacity")
        const targetWords = targetName.split(' ');
        const fieldWords = fieldName.split(' ');
        if (targetWords.some(word => fieldWords.includes(word))) return true;
        
        return false;
      });
      
      if (matches.length > 0) {
        const match = matches[0]; // Use first match
        foundFields.push({
          target: target.name,
          envVar: target.envVar,
          fieldId: match.id || match._id,
          fieldName: match.name || match.label
        });
        console.log(`✅ ${target.name}`);
        console.log(`   Found: "${match.name || match.label}"`);
        console.log(`   ID: ${match.id || match._id}`);
        console.log(`   Add to .env: ${target.envVar}=${match.id || match._id}\n`);
      } else {
        missingFields.push(target.name);
        console.log(`❌ ${target.name} - NOT FOUND`);
        console.log(`   You'll need to create this field in GHL dashboard\n`);
      }
    });
    
    // Generate .env snippet
    if (foundFields.length > 0) {
      console.log('\n📝 Add these lines to your .env file:\n');
      console.log('# Qualification Data Custom Fields');
      foundFields.forEach(field => {
        console.log(`${field.envVar}=${field.fieldId}`);
      });
      console.log('');
      
      if (missingFields.length > 0) {
        console.log('# Missing fields - create these in GHL dashboard first:');
        missingFields.forEach(field => {
          console.log(`# ${field} - TODO: Create in GHL and add ID here`);
        });
        console.log('');
      }
    }
    
    // Show all fields for manual selection
    console.log('\n📋 All Custom Fields (for manual selection):\n');
    customFields.forEach(field => {
      console.log(`   ${field.name || field.label || 'Unnamed'}: ${field.id || field._id}`);
    });
    
  } catch (error) {
    console.error('❌ Error fetching custom fields:', error.message);
    if (error.response) {
      console.error('   Response status:', error.response.status);
      console.error('   Response data:', JSON.stringify(error.response.data, null, 2));
    }
    console.error('\n   Full error:', error);
  }
}

// Run the script
fetchCustomFields();

