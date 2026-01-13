#!/usr/bin/env node
/**
 * Automated Business Lead Collection Script (Node.js)
 * Collects business data and generates CSV for Retell batch calling
 * 
 * Usage:
 *   node scripts/collect-business-leads.js --keyword "digital marketing" --location "United States" --api-key YOUR_KEY --output leads.csv
 */

import axios from 'axios';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

class BusinessLeadCollector {
  constructor() {
    this.businesses = [];
  }

  /**
   * Format phone number to E.164 format (+1234567890)
   * Required format for Retell batch calling
   */
  formatPhoneNumber(phone) {
    if (!phone) return "";

    // Remove all non-digit characters
    const digits = phone.replace(/\D/g, '');

    // Add US country code if missing (assuming 10-digit numbers are US)
    const fullDigits = digits.length === 10 ? '1' + digits : digits;

    // Format as E.164
    return fullDigits ? `+${fullDigits}` : "";
  }

  /**
   * Validate phone number is in correct E.164 format
   */
  validatePhone(phone) {
    if (!phone) return false;
    const formatted = this.formatPhoneNumber(phone);
    // E.164 format: + followed by 10-15 digits
    return /^\+\d{10,15}$/.test(formatted);
  }

  /**
   * Collect business data from Google Places API
   * @param {string} query - Search query (e.g., "digital marketing agency")
   * @param {string} location - Location filter (e.g., "New York, NY" or "United States")
   * @param {string} apiKey - Google Places API key
   * @param {number} maxResults - Maximum number of results to collect
   * @returns {Promise<Array>} List of business objects
   */
  async collectFromGooglePlaces(query, location, apiKey, maxResults = 100) {
    console.log(`🔍 Collecting businesses from Google Places API...`);
    console.log(`   Query: '${query}' in ${location}`);

    const businesses = [];
    let nextPageToken = null;
    let resultsCollected = 0;

    const searchUrl = "https://maps.googleapis.com/maps/api/place/textsearch/json";

    while (resultsCollected < maxResults) {
      const params = {
        query: `${query} in ${location}`,
        key: apiKey,
        type: "establishment"
      };

      if (nextPageToken) {
        params.pagetoken = nextPageToken;
        // Google requires a delay between page requests
        await new Promise(resolve => setTimeout(resolve, 2000));
      }

      try {
        const response = await axios.get(searchUrl, { params, timeout: 10000 });
        const data = response.data;

        if (data.status !== "OK") {
          console.log(`   ⚠️  API Error: ${data.status}`);
          if (data.status === "ZERO_RESULTS") {
            console.log("   No results found");
          }
          break;
        }

        // Get details for each place (to get phone numbers)
        for (const place of data.results || []) {
          if (resultsCollected >= maxResults) break;

          const placeId = place.place_id;
          const business = await this.getPlaceDetails(placeId, apiKey, place);

          if (business && business.phone_number) {
            businesses.push(business);
            resultsCollected++;
            console.log(`   ✓ Collected: ${business.company_name} (${resultsCollected}/${maxResults})`);
          }
        }

        // Check for next page
        nextPageToken = data.next_page_token;
        if (!nextPageToken) break;

      } catch (error) {
        console.log(`   ❌ Error fetching data: ${error.message}`);
        break;
      }
    }

    console.log(`✅ Collected ${businesses.length} businesses from Google Places API`);
    return businesses;
  }

  /**
   * Get detailed information for a specific place
   */
  async getPlaceDetails(placeId, apiKey, initialData) {
    const detailsUrl = "https://maps.googleapis.com/maps/api/place/details/json";

    const params = {
      place_id: placeId,
      fields: "name,formatted_phone_number,international_phone_number,address_components,formatted_address,website",
      key: apiKey
    };

    try {
      const response = await axios.get(detailsUrl, { params, timeout: 10000 });
      const data = response.data;

      if (data.status !== "OK") return null;

      const result = data.result || {};

      // Get phone number (prefer international format)
      const phone = result.international_phone_number || result.formatted_phone_number;
      if (!phone) return null;

      // Extract location from address components
      let location = "";
      for (const component of result.address_components || []) {
        if (component.types.includes("locality")) {
          location = component.long_name;
        } else if (component.types.includes("administrative_area_level_1")) {
          if (location) {
            location += `, ${component.short_name}`;
          } else {
            location = component.short_name;
          }
        }
      }

      return {
        company_name: (result.name || "").trim(),
        phone_number: this.formatPhoneNumber(phone),
        location: location || result.formatted_address || "",
        address: result.formatted_address || "",
        website: result.website || ""
      };

    } catch (error) {
      return null;
    }
  }

  /**
   * Clean and validate business data, remove duplicates
   */
  cleanAndValidate(businesses) {
    console.log(`🧹 Cleaning and validating ${businesses.length} businesses...`);

    const cleaned = [];
    const seenPhones = new Set();
    let invalidCount = 0;
    let duplicateCount = 0;

    for (const business of businesses) {
      const phone = business.phone_number || "";

      // Skip if invalid phone
      if (!this.validatePhone(phone)) {
        invalidCount++;
        continue;
      }

      // Skip duplicates
      if (seenPhones.has(phone)) {
        duplicateCount++;
        continue;
      }

      seenPhones.add(phone);

      // Clean company name
      const companyName = (business.company_name || "").trim();
      if (!companyName) continue;

      cleaned.push({
        phone_number: phone,
        company_name: companyName,
        location: (business.location || "").trim(),
        first_name: this.extractFirstName(business.contact || ""),
        website: (business.website || "").trim()
      });
    }

    console.log(`✅ Cleaned data:`);
    console.log(`   Valid: ${cleaned.length}`);
    console.log(`   Invalid phones: ${invalidCount}`);
    console.log(`   Duplicates removed: ${duplicateCount}`);

    return cleaned;
  }

  /**
   * Extract first name from contact string
   */
  extractFirstName(contact) {
    if (!contact) return "";
    const parts = contact.trim().split(/\s+/);
    return parts[0] || "";
  }

  /**
   * Remove businesses on Do Not Call list
   * WARNING: This is a placeholder. Implement proper DNC checking!
   */
  scrubDNCList(businesses, dncList = null) {
    console.log(`🚫 Scrubbing Do Not Call list...`);

    if (!dncList || dncList.length === 0) {
      console.log(`   ⚠️  WARNING: DNC scrubbing not implemented!`);
      console.log(`   ⚠️  You MUST implement proper DNC checking before production use!`);
      console.log(`   ⚠️  Consult TCPA compliance services or legal counsel`);
      return businesses;
    }

    // Simple DNC check (replace with proper API in production)
    const cleaned = [];
    let dncCount = 0;

    for (const business of businesses) {
      const phone = business.phone_number || "";
      if (!dncList.includes(phone)) {
        cleaned.push(business);
      } else {
        dncCount++;
      }
    }

    console.log(`✅ DNC scrubbing complete:`);
    console.log(`   Removed: ${dncCount} DNC numbers`);
    console.log(`   Remaining: ${cleaned.length}`);

    return cleaned;
  }

  /**
   * Generate CSV file compatible with Retell batch calling
   */
  generateRetellCSV(businesses, filename) {
    if (!businesses || businesses.length === 0) {
      console.log("❌ No businesses to export");
      return;
    }

    console.log(`📄 Generating Retell CSV: ${filename}`);

    // Define columns for Retell CSV
    // Add/remove columns based on your agent's dynamic variables
    const records = businesses.map(business => ({
      phone_number: business.phone_number || "",
      company_name: business.company_name || "",
      first_name: business.first_name || "",
      location: business.location || ""
    }));

    try {
      // Generate CSV manually (no external dependency needed)
      const headers = ["phone_number", "company_name", "first_name", "location"];
      const csvRows = [headers.join(",")];

      for (const record of records) {
        const row = headers.map(header => {
          const value = record[header] || "";
          // Escape quotes and wrap in quotes if contains comma or quote
          if (value.includes(",") || value.includes('"') || value.includes("\n")) {
            return `"${value.replace(/"/g, '""')}"`;
          }
          return value;
        });
        csvRows.push(row.join(","));
      }

      const csv = csvRows.join("\n");
      fs.writeFileSync(filename, csv, 'utf8');

      console.log(`✅ Successfully generated CSV with ${businesses.length} businesses`);
      console.log(`   File: ${filename}`);
      console.log(`\n📋 Next steps:`);
      console.log(`   1. Review the CSV file`);
      console.log(`   2. Implement proper DNC scrubbing (CRITICAL!)`);
      console.log(`   3. Upload to Retell batch calling`);
      console.log(`   4. Configure your agent with dynamic variables:`);
      console.log(`      - {{company_name}}`);
      console.log(`      - {{first_name}}`);
      console.log(`      - {{location}}`);

    } catch (error) {
      console.log(`❌ Error generating CSV: ${error.message}`);
    }
  }
}

/**
 * Main function
 */
async function main() {
  // Parse command line arguments
  const args = process.argv.slice(2);
  const options = {};

  for (let i = 0; i < args.length; i += 2) {
    const key = args[i]?.replace(/^--/, '');
    const value = args[i + 1];
    if (key && value) {
      options[key] = value;
    }
  }

  // Required parameters
  const keyword = options.keyword || options.k;
  const location = options.location || options.l;
  const apiKey = options['api-key'] || options.apikey || options.key;

  if (!keyword || !location || !apiKey) {
    console.log("❌ Missing required parameters");
    console.log("\nUsage:");
    console.log("  node scripts/collect-business-leads.js \\");
    console.log("    --keyword \"digital marketing agency\" \\");
    console.log("    --location \"United States\" \\");
    console.log("    --api-key YOUR_GOOGLE_API_KEY \\");
    console.log("    --output leads.csv");
    console.log("\nRequired:");
    console.log("  --keyword, -k        Search keyword");
    console.log("  --location, -l       Location filter");
    console.log("  --api-key, --key     Google Places API key");
    console.log("\nOptional:");
    console.log("  --output, -o        Output CSV filename (default: leads_TIMESTAMP.csv)");
    console.log("  --max-results, -m    Maximum results (default: 100)");
    process.exit(1);
  }

  const output = options.output || options.o || `leads_${Date.now()}.csv`;
  const maxResults = parseInt(options['max-results'] || options.m || '100', 10);

  // Initialize collector
  const collector = new BusinessLeadCollector();

  // Collect data
  console.log(`\n🚀 Starting business lead collection...\n`);
  const businesses = await collector.collectFromGooglePlaces(
    keyword,
    location,
    apiKey,
    maxResults
  );

  if (!businesses || businesses.length === 0) {
    console.log("❌ No businesses collected. Check your API key and try again.");
    process.exit(1);
  }

  // Clean and validate
  const cleaned = collector.cleanAndValidate(businesses);

  if (!cleaned || cleaned.length === 0) {
    console.log("❌ No valid businesses after cleaning");
    process.exit(1);
  }

  // DNC scrubbing (placeholder - implement properly!)
  console.log(`\n⚠️  WARNING: DNC scrubbing is not implemented!`);
  console.log(`   You MUST implement proper DNC checking before using in production!\n`);
  const finalList = collector.scrubDNCList(cleaned);

  // Generate CSV
  collector.generateRetellCSV(finalList, output);
}

// Run if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(error => {
    console.error("❌ Fatal error:", error);
    process.exit(1);
  });
}

export { BusinessLeadCollector };

// Also export as default for easier imports
export default BusinessLeadCollector;

