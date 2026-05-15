require('dotenv').config();
const twilio = require('twilio');

const client = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);

async function debug() {
  console.log('--- Twilio Environment Audit ---');
  
  try {
    // 1. Check Account Info
    const account = await client.api.v2010.accounts(process.env.TWILIO_ACCOUNT_SID).fetch();
    console.log('Account Status:', account.status);
    console.log('Account Type:', account.type); // 'Trial' or 'Full'
    
    // 2. Check Recent Messages from THIS environment
    console.log('\n--- Recent Message Logs ---');
    const messages = await client.messages.list({ limit: 5 });
    
    if (messages.length === 0) {
      console.log('No messages found in Twilio logs for this SID.');
    }

    messages.forEach(m => {
      console.log(`\nSID: ${m.sid}`);
      console.log(`To: ${m.to}`);
      console.log(`Status: ${m.status}`);
      if (m.errorCode) {
        console.log(`❌ ERROR CODE: ${m.errorCode}`);
        console.log(`ErrorMessage: ${m.errorMessage}`);
      } else {
        console.log(`✅ No error reported yet.`);
      }
    });

    console.log('\n--- Analysis ---');
    const failed = messages.find(m => m.status === 'failed' || m.errorCode);
    if (failed) {
      if (failed.errorCode === 63018) console.log('ROOT CAUSE: Permission/Template Error. Sandbox keyword session likely expired.');
      if (failed.errorCode === 63003) console.log('ROOT CAUSE: Recipient has NOT joined the sandbox.');
      if (failed.errorCode === 21608) console.log('ROOT CAUSE: Recipient number is not verified in this TRIAL account.');
    } else {
      console.log('Messages are accepted but stuck. This usually indicates a carrier delay or a sandbox session that hasn\'t been initialized on the client phone.');
    }

  } catch (err) {
    console.error('Audit Failed:', err.message);
  }
}

debug();
