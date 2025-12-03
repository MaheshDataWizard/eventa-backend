// test-r2.js - FIXED VERSION (put in F:\eventa-backend\)
import 'dotenv/config' // Load .env FIRST
import { ListObjectsV2Command } from '@aws-sdk/client-s3';
import { r2 } from './config/r2Client.js'; // Adjust path if needed

async function testR2() {
  // DEBUG FIRST - before any R2 calls
  console.log('🔍 .env DEBUG:');
  console.log('R2_ACCOUNT_ID length:', process.env.R2_ACCOUNT_ID?.length || 'MISSING');
  console.log('R2_ACCESS_KEY_ID length:', process.env.R2_ACCESS_KEY_ID?.length || 'MISSING');
  console.log('R2_SECRET_ACCESS_KEY length:', process.env.R2_SECRET_ACCESS_KEY?.length || 'MISSING');
  console.log('R2_BUCKET_NAME:', process.env.R2_BUCKET_NAME || 'MISSING');
  
  if (!process.env.R2_ACCESS_KEY_ID || !process.env.R2_SECRET_ACCESS_KEY || !process.env.R2_BUCKET_NAME) {
    console.error('❌ MISSING .env vars - Check formatting');
    return;
  }

  try {
    const command = new ListObjectsV2Command({
      Bucket: process.env.R2_BUCKET_NAME,
      MaxKeys: 5
    });
    
    console.log('🌐 Testing bucket:', process.env.R2_BUCKET_NAME);
    const result = await r2.send(command);
    console.log('✅ SUCCESS! Found:', result.Contents?.length || 0, 'objects');
  } catch (error) {
    console.error('❌ R2 Error:', error.message);
    console.error('HTTP Status:', error.$metadata?.httpStatusCode);
    console.error('Request ID:', error.$metadata?.requestId);
  }
}

testR2();
