#!/usr/bin/env node
/**
 * Free Business Data Scraper using Puppeteer
 * 100% Free - No paid APIs required
 * 
 * WARNING: Always check website ToS and robots.txt before scraping
 * Only scrape public data, respect rate limits
 * 
 * Usage:
 *   npm install puppeteer  # One-time install
 *   node scripts/free-scraper-puppeteer.js --source yellowpages --query "digital marketing" --location "New York"
 */

import puppeteer from 'puppeteer';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

class FreeBusinessScraper {
  constructor() {
    this.businesses = [];
  }

  /**
   * Format phone number to E.164 format
   */
  formatPhone(phone) {
    if (!phone) return "";
    const digits = phone.replace(/\D/g, '');
    if (digits.length === 10) {
      return `+1${digits}`;
    } else if (digits.length === 11 && digits.startsWith('1')) {
      return `+${digits}`;
    }
    return digits ? `+${digits}` : "";
  }

  /**
   * Validate phone number
   */
  validatePhone(phone) {
    const formatted = this.formatPhone(phone);
    return /^\+\d{10,15}$/.test(formatted);
  }

  /**
   * Scrape Yellow Pages (public listings only)
   * WARNING: Check Yellow Pages ToS before using
   */
  async scrapeYellowPages(query, location, maxResults = 50) {
    console.log(`🔍 Scraping Yellow Pages (free, public data only)...`);
    console.log(`   Query: "${query}" in ${location}`);
    console.log(`   ⚠️  WARNING: Check Yellow Pages ToS before using`);
    
    const browser = await puppeteer.launch({ 
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox']
    });
    const page = await browser.newPage();
    
    // Set user agent to avoid detection
    await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36');
    
    try {
      const searchQuery = `${query} ${location}`;
      const url = `https://www.yellowpages.com/search?search_terms=${encodeURIComponent(query)}&geo_location_terms=${encodeURIComponent(location)}`;
      
      console.log(`   Navigating to: ${url.substring(0, 80)}...`);
      await page.goto(url, { waitUntil: 'networkidle2', timeout: 30000 });
      
      // Wait for results
      try {
        await page.waitForSelector('.result, .srp-listing', { timeout: 10000 });
      } catch (e) {
        console.log(`   ⚠️  No results found or page structure changed`);
        await browser.close();
        return [];
      }
      
      // Extract business data
      const businesses = await page.evaluate((max) => {
        const results = [];
        
        // Try different selectors (Yellow Pages may have changed structure)
        const listings = document.querySelectorAll('.result, .srp-listing, [data-did]');
        
        for (let i = 0; i < Math.min(listings.length, max); i++) {
          const listing = listings[i];
          
          // Try to find business name
          const nameEl = listing.querySelector('.business-name, .business-name-link, h2 a, .n');
          const name = nameEl?.textContent?.trim() || nameEl?.getAttribute('title')?.trim();
          
          // Try to find phone
          const phoneEl = listing.querySelector('.phone, .phones, [data-phone]');
          let phone = phoneEl?.textContent?.trim() || phoneEl?.getAttribute('data-phone') || '';
          
          // Try alternative phone selectors
          if (!phone) {
            const phoneLink = listing.querySelector('a[href^="tel:"]');
            phone = phoneLink?.getAttribute('href')?.replace('tel:', '') || '';
          }
          
          // Try to find address
          const addressEl = listing.querySelector('.adr, .street-address, .address');
          const address = addressEl?.textContent?.trim() || '';
          
          if (name && phone) {
            results.push({
              company_name: name,
              phone_number: phone,
              address: address
            });
          }
        }
        
        return results;
      }, maxResults);
      
      this.businesses.push(...businesses);
      console.log(`   ✅ Scraped ${businesses.length} businesses from Yellow Pages`);
      
    } catch (error) {
      console.log(`   ❌ Error scraping Yellow Pages: ${error.message}`);
      console.log(`   Note: Website structure may have changed or ToS violation`);
    } finally {
      await browser.close();
    }
    
    return businesses;
  }

  /**
   * Scrape local business directories (generic approach)
   * Works with various directory sites
   */
  async scrapeGenericDirectory(url, maxResults = 50) {
    console.log(`🔍 Scraping directory: ${url}`);
    
    const browser = await puppeteer.launch({ 
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox']
    });
    const page = await browser.newPage();
    
    await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36');
    
    try {
      await page.goto(url, { waitUntil: 'networkidle2', timeout: 30000 });
      
      // Wait a bit for content to load
      await page.waitForTimeout(2000);
      
      // Generic extraction - tries to find common patterns
      const businesses = await page.evaluate((max) => {
        const results = [];
        
        // Look for common business listing patterns
        const possibleSelectors = [
          '[itemtype*="LocalBusiness"]',
          '.business-listing',
          '.company',
          '[data-business]',
          '.listing'
        ];
        
        let listings = [];
        for (const selector of possibleSelectors) {
          listings = document.querySelectorAll(selector);
          if (listings.length > 0) break;
        }
        
        // If no specific selector, try to find phone numbers and work backwards
        if (listings.length === 0) {
          const phoneLinks = document.querySelectorAll('a[href^="tel:"]');
          phoneLinks.forEach(link => {
            const phone = link.getAttribute('href')?.replace('tel:', '');
            const parent = link.closest('article, .listing, .business, [class*="business"]');
            const name = parent?.querySelector('h2, h3, .name, .title')?.textContent?.trim();
            
            if (name && phone) {
              results.push({
                company_name: name,
                phone_number: phone,
                address: ''
              });
            }
          });
        } else {
          listings.forEach((listing, i) => {
            if (i >= max) return;
            
            const name = listing.querySelector('h2, h3, .name, .title, [itemprop="name"]')?.textContent?.trim();
            const phone = listing.querySelector('[href^="tel:"], [itemprop="telephone"], .phone')?.textContent?.trim() ||
                         listing.querySelector('[href^="tel:"]')?.getAttribute('href')?.replace('tel:', '');
            const address = listing.querySelector('[itemprop="address"], .address, .adr')?.textContent?.trim();
            
            if (name && phone) {
              results.push({
                company_name: name,
                phone_number: phone,
                address: address || ''
              });
            }
          });
        }
        
        return results.slice(0, max);
      }, maxResults);
      
      this.businesses.push(...businesses);
      console.log(`   ✅ Scraped ${businesses.length} businesses`);
      
    } catch (error) {
      console.log(`   ❌ Error: ${error.message}`);
    } finally {
      await browser.close();
    }
    
    return businesses;
  }

  /**
   * Clean and validate data
   */
  cleanAndValidate() {
    console.log(`🧹 Cleaning and validating ${this.businesses.length} businesses...`);
    
    const cleaned = [];
    const seenPhones = new Set();
    let invalidCount = 0;
    let duplicateCount = 0;
    
    for (const business of this.businesses) {
      const phone = this.formatPhone(business.phone_number);
      
      if (!this.validatePhone(phone)) {
        invalidCount++;
        continue;
      }
      
      if (seenPhones.has(phone)) {
        duplicateCount++;
        continue;
      }
      
      seenPhones.add(phone);
      
      const companyName = (business.company_name || "").trim();
      if (!companyName) continue;
      
      cleaned.push({
        phone_number: phone,
        company_name: companyName,
        location: (business.address || "").trim()
      });
    }
    
    console.log(`✅ Cleaned data:`);
    console.log(`   Valid: ${cleaned.length}`);
    console.log(`   Invalid phones: ${invalidCount}`);
    console.log(`   Duplicates removed: ${duplicateCount}`);
    
    return cleaned;
  }

  /**
   * Export to CSV for Retell
   */
  exportToCSV(businesses, filename) {
    if (!businesses || businesses.length === 0) {
      console.log("❌ No businesses to export");
      return;
    }
    
    console.log(`📄 Generating CSV: ${filename}`);
    
    // Generate CSV manually
    const headers = ['phone_number', 'company_name', 'location'];
    const rows = [headers.join(',')];
    
    for (const business of businesses) {
      const row = [
        business.phone_number || '',
        `"${(business.company_name || '').replace(/"/g, '""')}"`,
        `"${(business.location || '').replace(/"/g, '""')}"`
      ];
      rows.push(row.join(','));
    }
    
    fs.writeFileSync(filename, rows.join('\n'), 'utf8');
    console.log(`✅ Exported ${businesses.length} businesses to ${filename}`);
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
  
  const source = options.source || options.s || 'yellowpages';
  const query = options.query || options.q;
  const location = options.location || options.l;
  const output = options.output || options.o || `free_leads_${Date.now()}.csv`;
  const maxResults = parseInt(options['max-results'] || options.m || '50', 10);
  
  if (!query || !location) {
    console.log("❌ Missing required parameters");
    console.log("\nUsage:");
    console.log("  node scripts/free-scraper-puppeteer.js \\");
    console.log("    --source yellowpages \\");
    console.log("    --query \"digital marketing agency\" \\");
    console.log("    --location \"New York, NY\" \\");
    console.log("    --max-results 100 \\");
    console.log("    --output leads.csv");
    console.log("\nRequired:");
    console.log("  --query, -q        Search query");
    console.log("  --location, -l     Location");
    console.log("\nOptional:");
    console.log("  --source, -s       Source (yellowpages, generic)");
    console.log("  --max-results, -m  Maximum results (default: 50)");
    console.log("  --output, -o      Output filename");
    console.log("\n⚠️  WARNING: Always check website ToS before scraping!");
    process.exit(1);
  }
  
  const scraper = new FreeBusinessScraper();
  
  console.log(`\n🚀 Starting free business data collection...\n`);
  
  try {
    if (source === 'yellowpages') {
      await scraper.scrapeYellowPages(query, location, maxResults);
    } else if (source === 'generic') {
      const url = options.url || `https://www.yellowpages.com/search?search_terms=${encodeURIComponent(query)}&geo_location_terms=${encodeURIComponent(location)}`;
      await scraper.scrapeGenericDirectory(url, maxResults);
    } else {
      console.log(`❌ Unknown source: ${source}`);
      console.log(`   Available sources: yellowpages, generic`);
      process.exit(1);
    }
    
    const cleaned = scraper.cleanAndValidate();
    
    if (cleaned.length === 0) {
      console.log("❌ No valid businesses after cleaning");
      process.exit(1);
    }
    
    scraper.exportToCSV(cleaned, output);
    
    console.log(`\n📋 Next steps:`);
    console.log(`   1. Review the CSV file: ${output}`);
    console.log(`   2. Implement DNC scrubbing (CRITICAL!)`);
    console.log(`   3. Upload to Retell batch calling`);
    console.log(`   4. Configure agent with dynamic variables`);
    
  } catch (error) {
    console.error("❌ Fatal error:", error);
    process.exit(1);
  }
}

// Run if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(error => {
    console.error("❌ Fatal error:", error);
    process.exit(1);
  });
}

export { FreeBusinessScraper };

