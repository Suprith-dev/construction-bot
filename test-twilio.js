require('dotenv').config();
const twilio = require('twilio');

const accountSid = process.env.TWILIO_ACCOUNT_SID;
const authToken = process.env.TWILIO_AUTH_TOKEN;
const from = process.env.TWILIO_WHATSAPP_NUMBER;
const to = 'whatsapp:+917981564978'; // Target phone from logs

const client = twilio(accountSid, authToken);

console.log('--- Twilio Diagnostic ---');
console.log('Account SID:', accountSid ? 'FOUND' : 'MISSING');
console.log('Auth Token:', authToken ? 'FOUND' : 'MISSING');
console.log('From Number:', from);
console.log('To Number:', to);
console.log('-------------------------');

async function test() {
  try {
    console.log('Attempting to send direct WhatsApp message...');
    const message = await client.messages.create({
      from: from,
      to: to,
      body: '🚀 Twilio Diagnostic: This is a direct test message from your construction bot backend.'
    });
    console.log('✅ SUCCESS!');
    console.log('Message SID:', message.sid);
    console.log('Status:', message.status);
    console.log('\nNOTE: If you still don\'t see this on your phone:');
    console.log('1. Ensure you have joined the sandbox by texting "' + (from.includes('+14155238886') ? 'join [keyword]' : 'nothing') + '" to ' + from);
    console.log('2. Check your Twilio Console logs for error 63018 (Template required) or 63003 (Channel not configured).');
  } catch (err) {
    console.error('❌ FAILED!');
    console.error('Error Code:', err.code);
    console.error('Error Message:', err.message);
  }
}

test();
