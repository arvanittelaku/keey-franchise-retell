#!/usr/bin/env node
/**
 * Real Estate Business Lead Collection for KEEY Franchising
 * Collects real estate agencies, estate agents, letting agents for franchise opportunities
 * 
 * Usage:
 *   node scripts/collect-real-estate-leads.js --api-key YOUR_GOOGLE_API_KEY --output real_estate_leads.csv
 */

import { BusinessLeadCollector } from './collect-business-leads.js';

const REAL_ESTATE_KEYWORDS = [
  "real estate agency",
  "estate agents",
  "letting agents",
  "property management company",
  "property sales",
  "estate agency",
  "letting agency"
];

const UK_CITIES = [
  "London, UK",
  "Manchester, UK",
  "Birmingham, UK",
  "Leeds, UK",
  "Liverpool, UK",
  "Sheffield, UK",
  "Bristol, UK",
  "Newcastle, UK",
  "Cardiff, UK",
  "Glasgow, UK",
  "Edinburgh, UK",
  "Belfast, UK"
];

async function collectRealEstateLeads() {
  const args = process.argv.slice(2);
  const options = {};
  
  for (let i = 0; i < args.length; i += 2) {
    const key = args[i]?.replace(/^--/, '');
    const value = args[i + 1];
    if (key && value) {
      options[key] = value;
    }
  }
  
  const apiKey = options['api-key'] || options.apikey || options.key;
  const output = options.output || options.o || `real_estate_leads_${Date.now()}.csv`;
  const maxPerSearch = parseInt(options['max-per-search'] || '50', 10);
  
  if (!apiKey) {
    console.log("❌ Missing Google Places API key");
    console.log("\nUsage:");
    console.log("  node scripts/collect-real-estate-leads.js \\");
    console.log("    --api-key YOUR_GOOGLE_API_KEY \\");
    console.log("    --output real_estate_leads.csv \\");
    console.log("    --max-per-search 50");
    process.exit(1);
  }
  
  const collector = new BusinessLeadCollector();
  const allBusinesses = [];
  
  console.log(`\n🏢 Collecting Real Estate Businesses for KEEY Franchising...\n`);
  console.log(`   Target: Estate agents, letting agents, property management companies`);
  console.log(`   Locations: 12 UK cities\n`);
  
  // Collect for each keyword + city combination
  for (const keyword of REAL_ESTATE_KEYWORDS) {
    for (const city of UK_CITIES) {
      console.log(`\n🔍 Searching: "${keyword}" in ${city}`);
      
      try {
        const businesses = await collector.collectFromGooglePlaces(
          keyword,
          city,
          apiKey,
          maxPerSearch
        );
        
        // Add metadata
        const enriched = businesses.map(b => ({
          ...b,
          business_type: "real estate",
          search_keyword: keyword,
          city: city
        }));
        
        allBusinesses.push(...enriched);
        
        // Small delay to respect rate limits
        await new Promise(resolve => setTimeout(resolve, 1000));
        
      } catch (error) {
        console.log(`   ⚠️  Error for ${keyword} in ${city}: ${error.message}`);
      }
    }
  }
  
  console.log(`\n✅ Total collected: ${allBusinesses.length} real estate businesses`);
  
  // Clean and validate
  const cleaned = collector.cleanAndValidate(allBusinesses);
  
  if (cleaned.length === 0) {
    console.log("❌ No valid businesses after cleaning");
    process.exit(1);
  }
  
  // Add business type to cleaned data
  const finalData = cleaned.map(b => ({
    ...b,
    business_type: "real estate"
  }));
  
  // Generate CSV
  collector.generateRetellCSV(finalData, output);
  
  console.log(`\n📊 Summary:`);
  console.log(`   Total businesses: ${allBusinesses.length}`);
  console.log(`   Valid businesses: ${cleaned.length}`);
  console.log(`   Output file: ${output}`);
  console.log(`\n📋 Next steps:`);
  console.log(`   1. Review CSV file`);
  console.log(`   2. Implement DNC scrubbing`);
  console.log(`   3. Upload to Retell batch calling`);
  console.log(`   4. Use real estate-specific agent prompt`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  collectRealEstateLeads().catch(error => {
    console.error("❌ Fatal error:", error);
    process.exit(1);
  });
}

export { collectRealEstateLeads };



