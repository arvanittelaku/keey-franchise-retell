# Business Lead Collection Script

This script automatically collects business data and generates CSV files for Retell batch calling.

## Quick Start

### Prerequisites

```bash
# Install required packages
pip install requests

# Optional: For Apify integration
pip install apify-client
```

### Basic Usage

#### Using Google Places API (Recommended for beginners)

1. **Get Google Places API Key:**
   - Go to [Google Cloud Console](https://console.cloud.google.com/)
   - Create a project
   - Enable "Places API"
   - Create an API key

2. **Run the script:**
```bash
python scripts/collect-business-leads.py \
  --keyword "digital marketing agency" \
  --location "United States" \
  --source google \
  --api-key YOUR_GOOGLE_API_KEY \
  --max-results 100 \
  --output leads.csv
```

#### Using Apify

1. **Get Apify Token:**
   - Sign up at [Apify.com](https://apify.com)
   - Go to Settings > Integrations
   - Copy your API token

2. **Run the script:**
```bash
python scripts/collect-business-leads.py \
  --keyword "digital marketing" \
  --location "United States" \
  --source apify \
  --api-key YOUR_APIFY_TOKEN \
  --max-results 500 \
  --output leads.csv
```

## Command Line Options

```
--keyword          Search keyword (required)
                   Example: "digital marketing agency"

--location         Location filter (required)
                   Example: "United States" or "New York, NY"

--output           Output CSV filename (optional)
                   Default: leads_YYYYMMDD_HHMMSS.csv

--max-results      Maximum number of results (optional)
                   Default: 100

--source           Data source: "google" or "apify" (optional)
                   Default: google

--api-key          API key for selected source (required)
```

## Example Workflows

### Example 1: Collect Digital Marketing Agencies in New York

```bash
python scripts/collect-business-leads.py \
  --keyword "digital marketing agency" \
  --location "New York, NY" \
  --source google \
  --api-key YOUR_KEY \
  --max-results 200 \
  --output ny_digital_marketing.csv
```

### Example 2: Collect SEO Companies Nationwide

```bash
python scripts/collect-business-leads.py \
  --keyword "SEO company" \
  --location "United States" \
  --source apify \
  --api-key YOUR_TOKEN \
  --max-results 1000 \
  --output seo_companies.csv
```

## Output Format

The script generates a CSV file with the following columns:

```csv
phone_number,company_name,first_name,location
+1234567890,Acme Marketing,John,New York, NY
+1987654321,Digital Solutions,Jane,Los Angeles, CA
```

This format is compatible with Retell batch calling.

## Next Steps

1. **Review the CSV file** - Check data quality
2. **Implement DNC Scrubbing** - CRITICAL before production use!
3. **Upload to Retell** - Use Retell batch calling feature
4. **Configure Agent** - Set up dynamic variables in your agent prompt

## Important Notes

### ⚠️ Legal Compliance

**CRITICAL**: Before using this script in production:

1. **Implement DNC Scrubbing**
   - Check against National Do Not Call Registry
   - Check against state DNC lists
   - Maintain your own opt-out list

2. **TCPA Compliance**
   - Consult with legal counsel
   - Understand B2B calling exemptions
   - Implement opt-out mechanisms

3. **Data Privacy**
   - Only use publicly available data
   - Respect website terms of service
   - Handle data securely

### Current Limitations

- DNC scrubbing is **NOT implemented** (placeholder only)
- Phone number validation is basic
- No duplicate detection across multiple runs
- No data enrichment (emails, etc.)

### Recommended Enhancements

1. Add proper DNC API integration
2. Add email collection/enrichment
3. Add data deduplication across runs
4. Add scheduling/automation
5. Add data quality scoring

## Troubleshooting

### "No results found"
- Check your API key is valid
- Verify the keyword/location combination
- Try a broader search term

### "Invalid phone numbers"
- Some businesses may not have public phone numbers
- Google Places API may not return phone for all businesses
- Consider using Apify for better phone number coverage

### API Rate Limits
- Google Places API has usage limits
- Apify has usage-based pricing
- Consider batching requests with delays

## Support

For issues or questions:
1. Check the main guide: `AUTOMATED_COLD_CALLING_GUIDE.md`
2. Review Retell documentation
3. Consult legal counsel for compliance questions

