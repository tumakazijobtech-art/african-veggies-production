const { TALKSASA_API_TOKEN, TALKSASA_SENDER_ID, SMS_MODE } = process.env;

export async function sendSms(phone, message) {
  // For testing on your computer only: prints the message instead of sending it.
  if (SMS_MODE === 'console') return console.log(`SMS to ${phone}: ${message}`);
  const res = await fetch('https://bulksms.talksasa.com/api/v3/sms/send', {
    method: 'POST',
    headers: { Authorization: `Bearer ${TALKSASA_API_TOKEN}`, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ recipient: phone, sender_id: TALKSASA_SENDER_ID, type: 'plain', message }),
    signal: AbortSignal.timeout(15000)
  });
  const body = await res.json().catch(() => null);
  if (!res.ok || !body || body.status === 'error') throw new Error(`Talksasa failed (${res.status}): ${body?.message ?? 'no details'}`);
}
