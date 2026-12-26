// Vercel Serverless Function: Meta WhatsApp Business Webhook
// Endpoint: GET & POST /api/webhook
// Env Vars:
//   WHATSAPP_VERIFY_TOKEN     - Set to "onefarm_verify_4488" in Meta Developer Console & Vercel
//   WHATSAPP_TOKEN            - Meta Cloud API Permanent Access Token
//   WHATSAPP_PHONE_NUMBER_ID  - Meta WhatsApp Business Phone Number ID

import { DEFAULT_PRICES, isDbConfigured, dbSelect, dbInsert } from './_supabase.js';

function currentLotCode(state = 'AS') {
  const codeMap = { Assam: 'AS', Tripura: 'TR', Meghalaya: 'ML', Manipur: 'MN', Uttarakhand: 'UK', Chhattisgarh: 'CG' };
  const st = codeMap[state] || 'NE';
  return `LOT-${st}-2026-W52`;
}

async function getActivePrices() {
  if (isDbConfigured()) {
    const res = await dbSelect('weekly_prices', 'is_active=eq.true&order=crop.asc');
    if (!res.error && Array.isArray(res.data) && res.data.length > 0) {
      return res.data;
    }
  }
  return DEFAULT_PRICES;
}

export default async function handler(req, res) {
  // 1. Meta Webhook Verification (GET)
  if (req.method === 'GET') {
    const mode = req.query['hub.mode'];
    const token = req.query['hub.verify_token'];
    const challenge = req.query['hub.challenge'];
    const verifyToken = process.env.WHATSAPP_VERIFY_TOKEN || 'onefarm_verify_4488';

    if (mode === 'subscribe' && token === verifyToken) {
      return res.status(200).send(challenge);
    }
    return res.status(403).json({ error: 'Verification failed' });
  }

  // 2. Incoming Farmer WhatsApp Replies (POST)
  if (req.method === 'POST') {
    try {
      const entry = req.body?.entry?.[0];
      const change = entry?.changes?.[0]?.value;
      const msg = change?.messages?.[0];

      if (!msg) return res.status(200).json({ ok: true, ignored: true });

      const from = String(msg.from || '').replace(/[^\d]/g, '');
      const text = (msg.text?.body || msg.interactive?.button_reply?.title || '').trim();
      const buttonId = msg.interactive?.button_reply?.id || '';

      let replyText = '';
      let commitmentSaved = false;

      if (/^yes|lock/i.test(text) || buttonId.startsWith('LOCK_')) {
        let farmer = null;
        let lotTotalTonnes = null;
        let cropName = 'Karbi Anglong Ginger';
        let lotCode = 'LOT-AS-2026-W52';

        if (isDbConfigured() && from) {
          const fRes = await dbSelect('farmers', `phone=eq.${encodeURIComponent(from)}&limit=1`);
          if (!fRes.error && Array.isArray(fRes.data) && fRes.data.length > 0) {
            farmer = fRes.data[0];
            cropName = farmer.crop;
            lotCode = currentLotCode(farmer.state);
          }

          const prices = await getActivePrices();
          const matchedPrice = prices.find((p) => p.crop.toLowerCase() === cropName.toLowerCase()) || prices[0];
          const committedTonnes = farmer ? Number(farmer.expected_tonnes || 1.0) : 1.0;

          const insRes = await dbInsert('lot_commitments', {
            lot_code: lotCode,
            farmer_code: farmer ? farmer.farmer_code : (buttonId.replace('LOCK_', '') || `WA-${from.slice(-4)}`),
            farmer_phone: from,
            crop: cropName,
            state: farmer ? farmer.state : 'Assam',
            committed_tonnes: committedTonnes,
            target_rate: Number(matchedPrice?.direct_target_rate || 68),
            channel: 'NERAMAC',
            status: 'COMMITTED'
          });
          commitmentSaved = !insRes.error;

          const poolRes = await dbSelect('lot_commitments', `crop=eq.${encodeURIComponent(cropName)}&status=in.(COMMITTED,GRADED)`);
          if (!poolRes.error && Array.isArray(poolRes.data)) {
            lotTotalTonnes = poolRes.data.reduce((sum, row) => sum + Number(row.committed_tonnes || 0), 0).toFixed(1);
          }
        }

        const lines = [
          `[OneFarm Lot Confirmation]`,
          `Confirmed! Your ${cropName} harvest is pooled into ${lotCode}.`
        ];
        if (lotTotalTonnes !== null) {
          lines.push(`Current Pooled Lot: ${lotTotalTonnes}t / 20t export threshold.`);
        }
        lines.push(
          `• 48-Hr Village Grading Agent assigned`,
          `• Ventilated mesh crates scheduled`,
          `• Direct farmer-to-buyer settlement (zero middleman)`
        );
        replyText = lines.join('\n');
      } else if (/storage|rot|cure/i.test(text) || buttonId.startsWith('ROT_')) {
        replyText = [
          `[OneFarm Zero-Rot Advisory (30% -> 8%)]`,
          `1. Stop irrigation 14-21 days before lifting ginger.`,
          `2. Cure rhizomes in ventilated shade for 48 hours.`,
          `3. Never pack in plastic sacks - use OneFarm breathable mesh crates.`
        ].join('\n');
      } else if (/price|rate|mandi/i.test(text)) {
        const prices = await getActivePrices();
        const lines = [`[OneFarm Live 3-Number Price Signal]`];
        for (const p of prices.slice(0, 4)) {
          const powder = p.export_powder_rate ? ` | Powder Rs.${p.export_powder_rate}` : '';
          lines.push(`${p.crop}: Mandi Rs.${p.mandi_rate} | Export Rs.${p.export_rate}${powder} | Target Rs.${p.direct_target_rate}/kg`);
        }
        lines.push(`Reply YES to join this week's 20-50t graded lot.`);
        replyText = lines.join('\n');
      } else {
        replyText = [
          `Namaskar from OneFarm!`,
          `Reply PRICE for Monday's 3-number market signal, YES to join a 20-50t graded lot, or STORAGE for rot-prevention steps.`
        ].join('\n');
      }

      const apiToken = process.env.WHATSAPP_TOKEN;
      const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
      if (apiToken && phoneId && from) {
        await fetch(`https://graph.facebook.com/v21.0/${phoneId}/messages`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiToken}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            to: from,
            type: 'text',
            text: { body: replyText }
          })
        });
      }

      return res.status(200).json({ ok: true, repliedTo: from, commitmentSaved, preview: replyText });
    } catch (e) {
      return res.status(200).json({ ok: false, error: e.message });
    }
  }

  return res.status(405).end();
}
