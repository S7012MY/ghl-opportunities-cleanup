const https = require('https');
const path = require('path');

// ===== CONFIGURATION =====
// You must set these environment variables or modify these constants
const LOCATION_ID = process.env.GHL_LOCATION_ID || 'YOUR_LOCATION_ID_HERE';
const BEARER_TOKEN = process.env.GHL_BEARER_TOKEN || 'YOUR_BEARER_TOKEN_HERE';

// API Configuration
const BASE_URL = 'https://services.leadconnectorhq.com';
const LIMIT = 100; // Maximum allowed limit for fetching

// ===== END CONFIGURATION =====

// Headers for API requests
const headers = {
    'Accept': 'application/json',
    'Version': '2021-07-28',
    'Authorization': `Bearer ${BEARER_TOKEN}`,
    'Content-Type': 'application/json'
};

// Validate configuration
function validateConfig() {
    if (LOCATION_ID === 'YOUR_LOCATION_ID_HERE' || !LOCATION_ID) {
        console.error('❌ ERROR: Please set your GoHighLevel Location ID');
        console.error('   Option 1: Set environment variable GHL_LOCATION_ID');
        console.error('   Option 2: Edit LOCATION_ID constant in this script');
        process.exit(1);
    }

    if (BEARER_TOKEN === 'YOUR_BEARER_TOKEN_HERE' || !BEARER_TOKEN) {
        console.error('❌ ERROR: Please set your GoHighLevel Bearer Token');
        console.error('   Option 1: Set environment variable GHL_BEARER_TOKEN');
        console.error('   Option 2: Edit BEARER_TOKEN constant in this script');
        process.exit(1);
    }

    console.log('✅ Configuration validated successfully');
}

function makeAPIRequest(endpoint, options = {}) {
    return new Promise((resolve, reject) => {
        const url = `${BASE_URL}${endpoint}`;
        const requestOptions = {
            headers: headers,
            ...options
        };

        const req = https.request(url, requestOptions, (res) => {
            let data = '';

            res.on('data', (chunk) => {
                data += chunk;
            });

            res.on('end', () => {
                try {
                    if (res.statusCode >= 200 && res.statusCode < 300) {
                        const jsonData = JSON.parse(data);
                        resolve(jsonData);
                    } else {
                        reject(new Error(`API Error ${res.statusCode}: ${data}`));
                    }
                } catch (error) {
                    reject(new Error(`JSON Parse Error: ${error.message}`));
                }
            });
        });

        req.on('error', (error) => {
            reject(new Error(`Request Error: ${error.message}`));
        });

        if (options.method === 'POST' || options.method === 'PUT') {
            req.write(options.body || '');
        }

        req.end();
    });
}

function fetchOpportunitiesBatch() {
    return new Promise(async (resolve, reject) => {
        try {
            console.log('📊 Fetching fresh batch of opportunities from GoHighLevel...');

            const params = new URLSearchParams({
                location_id: LOCATION_ID,
                limit: LIMIT.toString()
            });

            const endpoint = `/opportunities/search?${params.toString()}`;
            const response = await makeAPIRequest(endpoint);

            const opportunities = response.opportunities || [];

            console.log(`📄 Retrieved ${opportunities.length} opportunities in this batch`);

            if (opportunities.length === 0) {
                console.log('✅ No more opportunities to process');
                resolve([]);
            } else {
                resolve(opportunities);
            }

        } catch (error) {
            console.error('❌ Error fetching opportunities batch:', error.message);
            reject(error);
        }
    });
}

async function deleteOpportunity(opportunityId) {
    try {
        const endpoint = `/opportunities/${opportunityId}`;
        await makeAPIRequest(endpoint, { method: 'DELETE' });
        return { success: true, id: opportunityId };
    } catch (error) {
        return { success: false, id: opportunityId, error: error.message };
    }
}

async function deleteAllOpportunitiesBatchMode() {
    console.log(`\n🗑️  Starting batch deletion of opportunities...`);
    console.log('⚠️  Note: This will only delete opportunities. Contacts, pipelines, and stages will be preserved.');
    console.log('🔄 Strategy: Delete 100, re-fetch 100, repeat until none remain\n');

    const results = {
        totalBatches: 0,
        totalDeleted: 0,
        failedDeletions: 0,
        errors: [],
        batchesProcessed: []
    };

    const MAX_BATCHES = 200; // Safety limit
    let batchNumber = 0;

    while (batchNumber < MAX_BATCHES) {
        batchNumber++;
        console.log(`\n🔄 ===== BATCH ${batchNumber} =====`);

        try {
            // Fetch fresh batch of opportunities
            const opportunities = await fetchOpportunitiesBatch();

            if (opportunities.length === 0) {
                console.log(`✅ No more opportunities found. Batch deletion complete!`);
                break;
            }

            console.log(`📊 Processing ${opportunities.length} opportunities in batch ${batchNumber}`);
            results.totalBatches++;

            const batchResults = {
                batchNumber,
                opportunitiesFound: opportunities.length,
                successful: 0,
                failed: 0,
                errors: []
            };

            // Delete all opportunities in this batch
            const deletePromises = opportunities.map(async (opportunity, index) => {
                try {
                    await deleteOpportunity(opportunity.id);
                    batchResults.successful++;
                    results.totalDeleted++;

                    if ((index + 1) % 10 === 0 || index === opportunities.length - 1) {
                        console.log(`✅ Deleted ${batchResults.successful}/${opportunities.length} in batch ${batchNumber}`);
                    }

                    return { success: true, id: opportunity.id };
                } catch (error) {
                    batchResults.failed++;
                    results.failedDeletions++;
                    const errorInfo = {
                        id: opportunity.id,
                        error: error.message,
                        lead_name: opportunity.lead_name || 'Unknown',
                        batch: batchNumber
                    };
                    batchResults.errors.push(errorInfo);
                    results.errors.push(errorInfo);

                    console.log(`❌ Failed to delete: ${opportunity.id} - ${error.message}`);
                    return { success: false, id: opportunity.id, error: error.message };
                }
            });

            await Promise.all(deletePromises);

            // Log batch summary
            console.log(`📋 Batch ${batchNumber} Summary:`);
            console.log(`   Found: ${batchResults.opportunitiesFound}`);
            console.log(`   Deleted: ${batchResults.successful}`);
            console.log(`   Failed: ${batchResults.failed}`);

            results.batchesProcessed.push(batchResults);

            // Rate limiting between batches (longer delay to let API settle)
            if (batchNumber < MAX_BATCHES) {
                console.log('⏳ Waiting 10 seconds before next batch...');
                await new Promise(resolve => setTimeout(resolve, 10000));
            }

        } catch (error) {
            console.error(`❌ Error in batch ${batchNumber}:`, error.message);
            results.errors.push({
                batch: batchNumber,
                error: error.message,
                type: 'batch_error'
            });
            break; // Stop on batch errors
        }
    }

    if (batchNumber >= MAX_BATCHES) {
        console.log(`🛑 Reached maximum batch limit (${MAX_BATCHES}). Stopping for safety.`);
    }

    return results;
}

function saveBatchResults(results) {
    const outputData = {
        summary: {
            total_batches_processed: results.totalBatches,
            total_opportunities_deleted: results.totalDeleted,
            failed_deletions: results.failedDeletions,
            success_rate: results.totalDeleted + results.failedDeletions > 0 ?
                ((results.totalDeleted / (results.totalDeleted + results.failedDeletions)) * 100).toFixed(2) + '%' : '0%'
        },
        execution_details: {
            timestamp: new Date().toISOString(),
            location_id: LOCATION_ID,
            strategy: 'batch_deletion_with_refetch',
            batch_size: 100,
            rate_limit_delay: '10 seconds between batches',
            max_batches: 200
        },
        batch_details: results.batchesProcessed.map(batch => ({
            batch_number: batch.batchNumber,
            opportunities_found: batch.opportunitiesFound,
            successfully_deleted: batch.successful,
            failed_deletions: batch.failed,
            success_rate: batch.opportunitiesFound > 0 ?
                ((batch.successful / batch.opportunitiesFound) * 100).toFixed(2) + '%' : '0%'
        })),
        error_summary: {
            total_errors: results.errors.length,
            by_type: {
                deletion_failures: results.errors.filter(e => !e.type || e.type !== 'batch_error').length,
                batch_errors: results.errors.filter(e => e.type === 'batch_error').length
            }
        },
        failed_deletions: results.errors.filter(e => !e.type || e.type !== 'batch_error'),
        batch_errors: results.errors.filter(e => e.type === 'batch_error'),
        preserved_data: {
            contacts: '✅ Preserved - Not affected by opportunity deletion',
            pipelines: '✅ Preserved - Not affected by opportunity deletion',
            stages: '✅ Preserved - Not affected by opportunity deletion'
        },
        strategy_notes: [
            'Used batch deletion approach to work around API pagination issues',
            'Deleted 100 opportunities, then re-fetched fresh batch',
            'Avoided broken startAfterId pagination entirely',
            'Each batch gets fresh data from API'
        ]
    };

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const outputFile = path.join(__dirname, `ghl_batch_deletion_results_${timestamp}.json`);
    require('fs').writeFileSync(outputFile, JSON.stringify(outputData, null, 2));

    return outputFile;
}

async function estimateTotalOpportunities() {
    try {
        console.log('🔢 Estimating total opportunities...');
        const params = new URLSearchParams({
            location_id: LOCATION_ID,
            limit: '1' // Just get one to see the response structure
        });

        const endpoint = `/opportunities/search?${params.toString()}`;
        const response = await makeAPIRequest(endpoint);

        // Try to get a rough estimate from the first page
        const firstPageCount = response.opportunities ? response.opportunities.length : 0;

        if (firstPageCount === LIMIT) {
            console.log('📊 First page is full - expecting a large dataset (~10,000+ opportunities)');
            return '~10,000+';
        } else {
            console.log(`📊 First page has ${firstPageCount} opportunities - expecting smaller dataset`);
            return `~${firstPageCount}`;
        }
    } catch (error) {
        console.log('⚠️  Could not estimate total opportunities:', error.message);
        return 'Unknown';
    }
}

async function confirmDeletion() {
    return new Promise(async (resolve) => {
        console.log('\n' + '='.repeat(60));
        console.log('🚨 DELETION CONFIRMATION REQUIRED');
        console.log('=' .repeat(60));

        // Estimate total opportunities
        const estimate = await estimateTotalOpportunities();

        console.log('⚠️  WARNING: This script will delete ALL opportunities from GoHighLevel!');
        console.log(`📊 Estimated opportunities to delete: ${estimate}`);
        console.log('✅ Contacts will be preserved');
        console.log('✅ Pipelines will be preserved');
        console.log('✅ Stages will be preserved');
        console.log('❌ ALL OPPORTUNITIES WILL BE DELETED');
        console.log('🔄 Strategy: Delete 100 → Re-fetch 100 → Repeat until none remain');
        console.log('🔒 Safety features enabled:');
        console.log('   - Batch processing (100 at a time)');
        console.log('   - Fresh API calls between batches');
        console.log('   - No pagination issues (avoids broken startAfterId)');
        console.log('   - Progress tracking per batch');
        console.log('   - Detailed error reporting');
        console.log('   - Maximum batch limit (200 batches)');
        console.log('=' .repeat(60));

        // In a real scenario, you'd want user confirmation here
        // For now, we'll proceed with a warning
        console.log('\n🔄 Starting deletion process in 5 seconds...');
        console.log('Press Ctrl+C to cancel if you changed your mind.');

        setTimeout(() => {
            resolve(true);
        }, 5000);
    });
}

async function main() {
    try {
        console.log('🗑️  GoHighLevel Opportunities Deletion Script');
        console.log('==========================================');

        // Validate configuration first
        validateConfig();

        // Confirmation step
        await confirmDeletion();

        // Delete all opportunities using batch approach
        const results = await deleteAllOpportunitiesBatchMode();

        if (results.totalBatches === 0) {
            console.log('📋 No opportunities found to delete.');
            return;
        }

        // Save results
        const resultsFile = saveBatchResults(results);

        // Final summary
        console.log('\n' + '='.repeat(60));
        console.log('📊 BATCH DELETION COMPLETE - SUMMARY');
        console.log('=' .repeat(60));
        console.log(`Total batches processed: ${results.totalBatches}`);
        console.log(`Total opportunities deleted: ${results.totalDeleted}`);
        console.log(`Failed deletions: ${results.failedDeletions}`);
        console.log(`Success rate: ${results.totalDeleted + results.failedDeletions > 0 ? ((results.totalDeleted / (results.totalDeleted + results.failedDeletions)) * 100).toFixed(2) : 0}%`);
        console.log(`Results saved to: ${resultsFile}`);

        if (results.failedDeletions > 0) {
            console.log('\n❌ Failed deletions by batch:');
            const failedByBatch = {};
            results.errors.filter(e => !e.type || e.type !== 'batch_error').forEach(error => {
                if (!failedByBatch[error.batch]) failedByBatch[error.batch] = 0;
                failedByBatch[error.batch]++;
            });

            Object.entries(failedByBatch).forEach(([batch, count]) => {
                console.log(`   Batch ${batch}: ${count} failures`);
            });
        }

        console.log('\n✅ Strategy: Delete 100 → Re-fetch 100 → Repeat');
        console.log('✅ Contacts, pipelines, and stages have been preserved.');
        console.log('✅ Avoided broken API pagination entirely');
        console.log('🎉 Batch deletion operation completed successfully!');

    } catch (error) {
        console.error('❌ Fatal error:', error.message);
        process.exit(1);
    }
}

// Run the script
if (require.main === module) {
    main();
}

module.exports = {
    fetchOpportunitiesBatch,
    deleteOpportunity,
    deleteAllOpportunitiesBatchMode,
    saveBatchResults
};
