#!/usr/bin/env python3
"""
Automated Business Lead Collection Script
Collects business data and generates CSV for Retell batch calling

Usage:
    python collect-business-leads.py --keyword "digital marketing" --location "United States" --output leads.csv
"""

import csv
import re
import argparse
import requests
from typing import List, Dict, Optional
from datetime import datetime


class BusinessLeadCollector:
    """Collects business leads from various sources and formats for Retell"""
    
    def __init__(self):
        self.businesses = []
    
    def format_phone_number(self, phone: str) -> str:
        """
        Format phone number to E.164 format (+1234567890)
        Required format for Retell batch calling
        """
        if not phone:
            return ""
        
        # Remove all non-digit characters
        digits = re.sub(r'\D', '', str(phone))
        
        # Add US country code if missing (assuming 10-digit numbers are US)
        if len(digits) == 10:
            digits = '1' + digits
        
        # Format as E.164
        return f'+{digits}' if digits else ""
    
    def validate_phone(self, phone: str) -> bool:
        """Validate phone number is in correct E.164 format"""
        if not phone:
            return False
        
        formatted = self.format_phone_number(phone)
        # E.164 format: + followed by 10-15 digits
        return bool(re.match(r'^\+\d{10,15}$', formatted))
    
    def collect_from_google_places_api(self, query: str, location: str, 
                                       api_key: str, max_results: int = 100) -> List[Dict]:
        """
        Collect business data from Google Places API
        Requires Google Places API key (get from Google Cloud Console)
        
        Args:
            query: Search query (e.g., "digital marketing agency")
            location: Location filter (e.g., "New York, NY" or "United States")
            api_key: Google Places API key
            max_results: Maximum number of results to collect
        
        Returns:
            List of business dictionaries
        """
        print(f"🔍 Collecting businesses from Google Places API...")
        print(f"   Query: '{query}' in {location}")
        
        businesses = []
        next_page_token = None
        results_collected = 0
        
        # Text Search API
        search_url = "https://maps.googleapis.com/maps/api/place/textsearch/json"
        
        while results_collected < max_results:
            params = {
                "query": f"{query} in {location}",
                "key": api_key,
                "type": "establishment"
            }
            
            if next_page_token:
                params["pagetoken"] = next_page_token
                # Google requires a delay between page requests
                import time
                time.sleep(2)
            
            try:
                response = requests.get(search_url, params=params, timeout=10)
                response.raise_for_status()
                data = response.json()
                
                if data.get("status") != "OK":
                    print(f"   ⚠️  API Error: {data.get('status')}")
                    if data.get("status") == "ZERO_RESULTS":
                        print("   No results found")
                    break
                
                # Get details for each place (to get phone numbers)
                for place in data.get("results", []):
                    if results_collected >= max_results:
                        break
                    
                    place_id = place.get("place_id")
                    business = self._get_place_details(place_id, api_key, place)
                    
                    if business and business.get("phone_number"):
                        businesses.append(business)
                        results_collected += 1
                        print(f"   ✓ Collected: {business.get('company_name')} ({results_collected}/{max_results})")
                
                # Check for next page
                next_page_token = data.get("next_page_token")
                if not next_page_token:
                    break
                    
            except requests.exceptions.RequestException as e:
                print(f"   ❌ Error fetching data: {e}")
                break
        
        print(f"✅ Collected {len(businesses)} businesses from Google Places API")
        return businesses
    
    def _get_place_details(self, place_id: str, api_key: str, 
                          initial_data: Dict) -> Optional[Dict]:
        """Get detailed information for a specific place"""
        details_url = "https://maps.googleapis.com/maps/api/place/details/json"
        
        params = {
            "place_id": place_id,
            "fields": "name,formatted_phone_number,international_phone_number,address_components,formatted_address,website",
            "key": api_key
        }
        
        try:
            response = requests.get(details_url, params=params, timeout=10)
            response.raise_for_status()
            data = response.json()
            
            if data.get("status") != "OK":
                return None
            
            result = data.get("result", {})
            
            # Get phone number (prefer international format)
            phone = result.get("international_phone_number") or result.get("formatted_phone_number")
            if not phone:
                return None
            
            # Extract location from address components
            location = ""
            for component in result.get("address_components", []):
                if "locality" in component.get("types", []):
                    location = component.get("long_name", "")
                elif "administrative_area_level_1" in component.get("types", []):
                    if location:
                        location += f", {component.get('short_name', '')}"
                    else:
                        location = component.get("short_name", "")
            
            return {
                "company_name": result.get("name", "").strip(),
                "phone_number": self.format_phone_number(phone),
                "location": location or result.get("formatted_address", ""),
                "address": result.get("formatted_address", ""),
                "website": result.get("website", "")
            }
            
        except requests.exceptions.RequestException:
            return None
    
    def collect_from_apify(self, keyword: str, location: str, 
                           apify_token: str, max_results: int = 100) -> List[Dict]:
        """
        Collect business data from Apify US Business Scraper
        Requires Apify account and API token
        
        Note: This is a conceptual implementation. You'll need to:
        1. Sign up at apify.com
        2. Get your API token
        3. Use Apify's Python client library
        """
        print(f"🔍 Collecting businesses from Apify...")
        print(f"   Keyword: '{keyword}' in {location}")
        
        # Example using Apify API (you'll need to install: pip install apify-client)
        try:
            from apify_client import ApifyClient
            
            client = ApifyClient(apify_token)
            
            # Run the US Business Scraper actor
            run = client.actor("proscraper/us-business-scraper").call(
                run_input={
                    "keyword": keyword,
                    "location": location,
                    "maxResults": max_results
                }
            )
            
            # Fetch results
            businesses = []
            for item in client.dataset(run["defaultDatasetId"]).iterate_items():
                if item.get("phone"):
                    businesses.append({
                        "company_name": item.get("name", "").strip(),
                        "phone_number": self.format_phone_number(item.get("phone", "")),
                        "location": item.get("location", "").strip(),
                        "website": item.get("website", "")
                    })
            
            print(f"✅ Collected {len(businesses)} businesses from Apify")
            return businesses
            
        except ImportError:
            print("   ⚠️  Apify client not installed. Install with: pip install apify-client")
            print("   Or use Google Places API instead")
            return []
        except Exception as e:
            print(f"   ❌ Error with Apify: {e}")
            return []
    
    def clean_and_validate(self, businesses: List[Dict]) -> List[Dict]:
        """Clean and validate business data, remove duplicates"""
        print(f"🧹 Cleaning and validating {len(businesses)} businesses...")
        
        cleaned = []
        seen_phones = set()
        invalid_count = 0
        duplicate_count = 0
        
        for business in businesses:
            phone = business.get("phone_number", "")
            
            # Skip if invalid phone
            if not self.validate_phone(phone):
                invalid_count += 1
                continue
            
            # Skip duplicates
            if phone in seen_phones:
                duplicate_count += 1
                continue
            
            seen_phones.add(phone)
            
            # Clean company name
            company_name = business.get("company_name", "").strip()
            if not company_name:
                continue
            
            cleaned.append({
                "phone_number": phone,
                "company_name": company_name,
                "location": business.get("location", "").strip(),
                "first_name": self._extract_first_name(business.get("contact", "")),
                "website": business.get("website", "").strip()
            })
        
        print(f"✅ Cleaned data:")
        print(f"   Valid: {len(cleaned)}")
        print(f"   Invalid phones: {invalid_count}")
        print(f"   Duplicates removed: {duplicate_count}")
        
        return cleaned
    
    def _extract_first_name(self, contact: str) -> str:
        """Extract first name from contact string"""
        if not contact:
            return ""
        parts = contact.strip().split()
        return parts[0] if parts else ""
    
    def scrub_dnc_list(self, businesses: List[Dict], dnc_list: Optional[List[str]] = None) -> List[Dict]:
        """
        Remove businesses on Do Not Call list
        
        WARNING: This is a placeholder. In production, you MUST:
        1. Use a proper DNC API service
        2. Check against National DNC Registry
        3. Check against state DNC lists
        4. Maintain your own opt-out list
        
        Args:
            businesses: List of business dictionaries
            dnc_list: Optional list of phone numbers to exclude (for testing)
        
        Returns:
            Filtered list of businesses
        """
        print(f"🚫 Scrubbing Do Not Call list...")
        
        if not dnc_list:
            print("   ⚠️  WARNING: DNC scrubbing not implemented!")
            print("   ⚠️  You MUST implement proper DNC checking before production use!")
            print("   ⚠️  Consult TCPA compliance services or legal counsel")
            return businesses
        
        # Simple DNC check (replace with proper API in production)
        cleaned = []
        dnc_count = 0
        
        for business in businesses:
            phone = business.get("phone_number", "")
            if phone not in dnc_list:
                cleaned.append(business)
            else:
                dnc_count += 1
        
        print(f"✅ DNC scrubbing complete:")
        print(f"   Removed: {dnc_count} DNC numbers")
        print(f"   Remaining: {len(cleaned)}")
        
        return cleaned
    
    def generate_retell_csv(self, businesses: List[Dict], filename: str):
        """
        Generate CSV file compatible with Retell batch calling
        
        Required columns:
        - phone_number (required)
        
        Optional columns (for personalization):
        - company_name
        - first_name
        - location
        - Any custom variables you use in your agent prompt
        """
        if not businesses:
            print("❌ No businesses to export")
            return
        
        print(f"📄 Generating Retell CSV: {filename}")
        
        # Define columns for Retell CSV
        # Add/remove columns based on your agent's dynamic variables
        fieldnames = ["phone_number", "company_name", "first_name", "location"]
        
        try:
            with open(filename, 'w', newline='', encoding='utf-8') as csvfile:
                writer = csv.DictWriter(csvfile, fieldnames=fieldnames)
                writer.writeheader()
                
                for business in businesses:
                    writer.writerow({
                        "phone_number": business.get("phone_number", ""),
                        "company_name": business.get("company_name", ""),
                        "first_name": business.get("first_name", ""),
                        "location": business.get("location", "")
                    })
            
            print(f"✅ Successfully generated CSV with {len(businesses)} businesses")
            print(f"   File: {filename}")
            print(f"\n📋 Next steps:")
            print(f"   1. Review the CSV file")
            print(f"   2. Implement proper DNC scrubbing (CRITICAL!)")
            print(f"   3. Upload to Retell batch calling")
            print(f"   4. Configure your agent with dynamic variables:")
            print(f"      - {{company_name}}")
            print(f"      - {{first_name}}")
            print(f"      - {{location}}")
            
        except Exception as e:
            print(f"❌ Error generating CSV: {e}")


def main():
    parser = argparse.ArgumentParser(
        description="Collect business leads and generate CSV for Retell batch calling"
    )
    parser.add_argument(
        "--keyword",
        type=str,
        required=True,
        help="Search keyword (e.g., 'digital marketing agency')"
    )
    parser.add_argument(
        "--location",
        type=str,
        required=True,
        help="Location (e.g., 'United States' or 'New York, NY')"
    )
    parser.add_argument(
        "--output",
        type=str,
        default=f"leads_{datetime.now().strftime('%Y%m%d_%H%M%S')}.csv",
        help="Output CSV filename"
    )
    parser.add_argument(
        "--max-results",
        type=int,
        default=100,
        help="Maximum number of results to collect"
    )
    parser.add_argument(
        "--source",
        type=str,
        choices=["google", "apify"],
        default="google",
        help="Data source: 'google' (Places API) or 'apify'"
    )
    parser.add_argument(
        "--api-key",
        type=str,
        help="API key (Google Places API key or Apify token)"
    )
    
    args = parser.parse_args()
    
    # Initialize collector
    collector = BusinessLeadCollector()
    
    # Collect data based on source
    if args.source == "google":
        if not args.api_key:
            print("❌ Error: --api-key required for Google Places API")
            print("   Get your API key from: https://console.cloud.google.com/")
            return
        
        businesses = collector.collect_from_google_places_api(
            query=args.keyword,
            location=args.location,
            api_key=args.api_key,
            max_results=args.max_results
        )
    elif args.source == "apify":
        if not args.api_key:
            print("❌ Error: --api-key required for Apify (your Apify token)")
            print("   Get your token from: https://console.apify.com/")
            return
        
        businesses = collector.collect_from_apify(
            keyword=args.keyword,
            location=args.location,
            apify_token=args.api_key,
            max_results=args.max_results
        )
    
    if not businesses:
        print("❌ No businesses collected. Check your API key and try again.")
        return
    
    # Clean and validate
    cleaned = collector.clean_and_validate(businesses)
    
    if not cleaned:
        print("❌ No valid businesses after cleaning")
        return
    
    # DNC scrubbing (placeholder - implement properly!)
    print("\n⚠️  WARNING: DNC scrubbing is not implemented!")
    print("   You MUST implement proper DNC checking before using in production!")
    final_list = collector.scrub_dnc_list(cleaned)
    
    # Generate CSV
    collector.generate_retell_csv(final_list, args.output)


if __name__ == "__main__":
    main()

