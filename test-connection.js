const https = require('https');

// ===== CONFIGURATION =====
// Load from environment variables or use defaults
const LOCATION_ID = process.env.GHL_LOCATION_ID || 'YOUR_LOCATION_ID_HERE';
const BEARER_TOKEN = process.env.GHL_BEARER_TOKEN || 'YOUR_BEARER_TOKEN_HERE';

// API Configuration
const BASE_URL = 'https://services.leadconnectorhq.com';

// ===== END CONFIGURATION =====

const headers = {
    'Accept': 'application/json',
    'Version': '2021-07-28',
    'Authorization': `Bearer ${BEARER_TOKEN}`,
    'Content-Type': 'application/json'
};

function validateConfig() {
    if (LOCATION_ID === 'YOUR_LOCATION_ID_HERE' || !LOCATION_ID) {
        console.error('❌ ERROR: Please set your GoHighLevel Location ID');
        console.error('   Option 1: Set environment variable GHL_LOCATION_ID');
        console.error('   Option 2: Edit LOCATION_ID in this script');
        return false;
    }

    if (BEARER_TOKEN === 'YOUR_BEARER_TOKEN_HERE' || !BEARER_TOKEN) {
        console.error('❌ ERROR: Please set your GoHighLevel Bearer Token');
        console.error('   Option 1: Set environment variable GHL_BEARER_TOKEN');
        console.error('   Option 2: Edit BEARER_TOKEN in this script');
        return false;
    }

    return true;
}

function makeAPIRequest(endpoint, options = {}) {
    return new Promise((resolve, reject) => {
        const url = `${BASE_URL}${endpoint}`;
        const startTime = Date.now();

        const requestOptions = {
            headers: headers,
            ...options
        };

        const req = https.request(url, requestOptions, (res) => {
            const responseTime = Date.now() - startTime;
            let data = '';

            res.on('data', (chunk) => {
                data += chunk;
            });

            res.on('end', () => {
                try {
                    if (res.statusCode >= 200 && res.statusCode < 300) {
                        const jsonData = JSON.parse(data);
                        resolve({
                            statusCode: res.statusCode,
                            headers: res.headers,
                            data: jsonData,
                            responseTime
                        });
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

async function testAPIConnection() {
    console.log('🔍 Testing GoHighLevel API Connection');
    console.log('=====================================\n');

    try {
        console.log('📊 Testing basic API connectivity...');
        const response = await makeAPIRequest(`/opportunities/search?location_id=${LOCATION_ID}&limit=1`);

        console.log('✅ API Connection Successful!');
        console.log(`   Response Time: ${response.responseTime}ms`);
        console.log(`   Status Code: ${response.statusCode}`);

        const opportunities = response.data.opportunities || [];
        console.log(`   Opportunities Found: ${opportunities.length}`);

        if (opportunities.length > 0) {
            const sample = opportunities[0];
            console.log('\n📋 Sample Opportunity:');
            console.log(`   ID: ${sample.id}`);
            console.log(`   Lead Name: ${sample.lead_name || 'N/A'}`);
            console.log(`   Pipeline: ${sample.pipeline_name || 'N/A'}`);
            console.log(`   Stage: ${sample.stage_name || 'N/A'}`);
            console.log(`   Value: $${sample.value ? (sample.value / 100).toFixed(2) : '0.00'}`);
        }

        // Test rate limits
        console.log('\n⏱️  Testing rate limits (3 requests)...');
        for (let i = 1; i <= 3; i++) {
            const testResponse = await makeAPIRequest(`/opportunities/search?location_id=${LOCATION_ID}&limit=1`);
            console.log(`   Request ${i}: ${testResponse.responseTime}ms (${testResponse.statusCode})`);
            await new Promise(resolve => setTimeout(resolve, 1000));
        }

        console.log('\n🎉 All tests passed! Your API connection is working correctly.');
        console.log('\n📝 Next steps:');
        console.log('   1. If you see opportunities above, the script will work');
        console.log('   2. Run the main script: node delete-opportunities.js');
        console.log('   3. Monitor the progress and results');

    } catch (error) {
        console.log('\n❌ API Connection Failed!');
        console.log(`Error: ${error.message}`);

        console.log('\n🔧 Troubleshooting:');
        console.log('   1. Check your GHL_BEARER_TOKEN is correct');
        console.log('   2. Verify your GHL_LOCATION_ID is valid');
        console.log('   3. Ensure your API key has proper permissions');
        console.log('   4. Check if your GoHighLevel account is active');

        process.exit(1);
    }
}

async function main() {
    console.log('🧪 GoHighLevel API Connection Test');
    console.log('==================================\n');

    if (!validateConfig()) {
        process.exit(1);
    }

    console.log('✅ Configuration validated');
    console.log(`   Location ID: ${LOCATION_ID}`);
    console.log(`   Bearer Token: ${BEARER_TOKEN.substring(0, 10)}...`);

    await testAPIConnection();
}

if (require.main === module) {
    main();
}
