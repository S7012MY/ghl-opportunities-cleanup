# GoHighLevel Opportunities Cleanup Script

A Node.js script to safely delete all opportunities from your GoHighLevel account while preserving contacts, pipelines, and stages.

## 🤝 Need Help with GoHighLevel, AI, or Business Automations?

If you're looking for expert assistance with **GoHighLevel setup**, **AI integrations**, **business process automation**, or any other tech solutions for your business, feel free to reach out!

**Contact me on Facebook:** [@petru.wellcode](https://www.facebook.com/petru.wellcode/)

I'm here to help you optimize your workflows and implement cutting-edge solutions for your business. 💼

---

## ⚠️ Important Notice

**This script will permanently delete ALL opportunities from your GoHighLevel account.** Make sure you have backups and understand the consequences before running.

## Features

- ✅ **Safe Batch Deletion**: Deletes 100 opportunities at a time
- ✅ **Fresh API Calls**: Avoids pagination issues by re-querying after each batch
- ✅ **Data Preservation**: Keeps contacts, pipelines, and stages intact
- ✅ **Progress Tracking**: Real-time progress with detailed summaries
- ✅ **Error Handling**: Comprehensive error handling and recovery
- ✅ **Rate Limiting**: Respects API limits to prevent blocking
- ✅ **Resume Capability**: Can be stopped and restarted safely

## Prerequisites

- Node.js (v14 or higher)
- GoHighLevel API credentials (Bearer Token and Location ID)

## Installation

1. Clone or download this repository
2. Navigate to the project directory:
   ```bash
   cd ghl-opportunities-cleanup
   ```
3. Install dependencies:
   ```bash
   npm install
   ```

## Configuration

### Option 1: Environment Variables (Recommended)

Create a `.env` file in the project root:

```env
GHL_BEARER_TOKEN=your_bearer_token_here
GHL_LOCATION_ID=your_location_id_here
```

Then run:
```bash
node delete-opportunities.js
```

### Option 2: Direct Script Modification

Edit `delete-opportunities.js` and replace the constants:

```javascript
const LOCATION_ID = process.env.GHL_LOCATION_ID || 'YOUR_ACTUAL_LOCATION_ID';
const BEARER_TOKEN = process.env.GHL_BEARER_TOKEN || 'YOUR_ACTUAL_BEARER_TOKEN';
```

## Getting Your GoHighLevel Credentials

1. **Bearer Token**:
   - Go to GoHighLevel → Settings → API Keys
   - Generate a new API key with appropriate permissions
   - Copy the token (it will look like `pit_...`)

2. **Location ID**:
   - Go to GoHighLevel → Settings → Business Profile
   - Copy the Location ID from the URL or settings
   - It will look like `abc123def456`

## Usage

### Basic Usage
```bash
node delete-opportunities.js
```

### With Environment Variables
```bash
# Linux/Mac
export GHL_BEARER_TOKEN=your_token_here
export GHL_LOCATION_ID=your_location_id_here
node delete-opportunities.js

# Windows
set GHL_BEARER_TOKEN=your_token_here
set GHL_LOCATION_ID=your_location_id_here
node delete-opportunities.js
```

## How It Works

The script uses a **batch deletion strategy** to work around GoHighLevel's API limitations:

1. **Fetch**: Gets 100 opportunities from the API
2. **Delete**: Deletes all 100 opportunities
3. **Re-fetch**: Gets the next 100 fresh opportunities
4. **Repeat**: Continues until no more opportunities exist

### Why This Approach?

GoHighLevel's API has pagination issues:
- `startAfterId` pagination can get stuck in infinite loops
- API returns duplicate data
- Cursor-based pagination is unreliable

This batch approach:
- ✅ Avoids pagination entirely
- ✅ Gets fresh data each time
- ✅ No duplicate issues
- ✅ Reliable and predictable

## Safety Features

- **Configuration Validation**: Ensures credentials are set before running
- **Confirmation Prompt**: 5-second countdown to cancel if needed
- **Batch Limits**: Maximum 200 batches (20,000 opportunities) for safety
- **Rate Limiting**: 10-second delays between batches
- **Progress Tracking**: Detailed logging of each batch
- **Error Recovery**: Continues on individual failures
- **Results Logging**: Saves comprehensive results to JSON

## Output

The script generates a detailed results file: `ghl_batch_deletion_results_[timestamp].json`

Example output:
```json
{
  "summary": {
    "total_batches_processed": 5,
    "total_opportunities_deleted": 500,
    "failed_deletions": 0,
    "success_rate": "100.00%"
  },
  "batch_details": [...],
  "error_summary": {...},
  "preserved_data": {
    "contacts": "✅ Preserved",
    "pipelines": "✅ Preserved",
    "stages": "✅ Preserved"
  }
}
```

## Troubleshooting

### "API Error 429: Too Many Requests"
- The script hit GoHighLevel's rate limits
- Wait a few minutes and run the script again
- It will automatically resume from where it left off

### "No opportunities found"
- Your account may already be clean
- Or you may have the wrong Location ID

### "Invalid credentials"
- Double-check your Bearer Token and Location ID
- Ensure the API key has the right permissions

## API Permissions Required

Your GoHighLevel API key needs these permissions:
- `opportunities:read`
- `opportunities:delete`

## Limitations

- Maximum 20,000 opportunities (200 batches × 100)
- Requires manual restart if rate limited
- No partial batch recovery (all-or-nothing per batch)

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## License

MIT License - see LICENSE file for details.

## Disclaimer

This script is provided as-is. The author is not responsible for any data loss. Always backup your data before running deletion scripts. Test with small batches first if possible.

## Support

If you encounter issues:
1. Check the troubleshooting section
2. Verify your API credentials
3. Review the generated results file for error details
4. Create an issue on GitHub with the error details
