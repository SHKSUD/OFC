// Vercel Serverless Function: Meta WhatsApp Business Webhook (Farmer-Centric Multilingual + Weather + Agronomy)
// Endpoint: GET & POST /api/webhook
// Commands supported: YES / LOCK | PRICE | STORAGE / ROT | WEATHER | Any open agronomy question

import { DEFAULT_PRICES, getCropProfile, isDbConfigured, dbSelect, dbInsert } from './_supabase.js';
import { fetchVillageWeather, buildDeterministicAdvisory } from './advisory.js';

function currentLotCode(state = 'Assam') {
  const codeMap = { Assam: 'AS', Tripura: 'TR', Meghalaya: 'ML', Manipur: 'MN', Uttarakhand: 'UK', Chhattisgarh: 'CG' };
  const st = codeMap[state] || 'NE';
  return `LOT-${st}-2026-W52`;
}

function detectLangCode(farmerLang = '', msgText = '') {
  if (/[\u0980-\u09FF]/.test(msgText) || /assamese/i.test(farmerLang)) return 'as';
  if (/[\u0900-\u097F]/.test(msgText) || /hindi/i.test(farmerLang)) return 'hi';
  if (/bengali/i.test(farmerLang)) return 'bn';
  return 'en';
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

      let farmer = null;
      if (isDbConfigured() && from) {
        const fRes = await dbSelect('farmers', `phone=eq.${encodeURIComponent(from)}&limit=1`);
        if (!fRes.error && Array.isArray(fRes.data) && fRes.data.length > 0) {
          farmer = fRes.data[0];
        }
      }

      const cropName = farmer?.crop || 'Karbi Anglong Ginger';
      const prof = getCropProfile(cropName);
      const lang = detectLangCode(farmer?.language, text);
      const prices = await getActivePrices();
      const matchedPrice = prices.find((p) => p.crop.toLowerCase() === cropName.toLowerCase()) || prices[0];

      let replyText = '';
      let commitmentSaved = false;

      if (/^(yes|lock|হয়|हाँ)/i.test(text) || buttonId.startsWith('LOCK_')) {
        let lotTotalTonnes = null;
        const lotCode = currentLotCode(farmer?.state || prof.state);
        const committedTonnes = farmer ? Number(farmer.expected_tonnes || 1.2) : 1.2;

        if (isDbConfigured() && from) {
          const insRes = await dbInsert('lot_commitments', {
            lot_code: lotCode,
            farmer_code: farmer ? farmer.farmer_code : (buttonId.replace('LOCK_', '') || `WA-${from.slice(-4)}`),
            farmer_phone: from,
            crop: cropName,
            state: farmer ? farmer.state : prof.state,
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
          `[OneFarm Lot Confirmation · ${lotCode}]`,
          `Confirmed! Your ${committedTonnes}t ${cropName} harvest is pooled.`
        ];
        if (lotTotalTonnes !== null) {
          lines.push(`Current Pooled Lot: ${lotTotalTonnes}t / 20t export threshold.`);
        }
        lines.push(
          `• 48-Hr Village Grading Agent assigned (~${Math.ceil((committedTonnes * 1000) / prof.moisture.kgPerCrate)} breathable crates)`,
          `• Target QC: ${prof.moisture.label}`,
          `• Direct farmer-to-NERAMAC/buyer settlement (@ ~Rs.${matchedPrice.direct_target_rate}/kg)`
        );
        replyText = lines.join('\n');
      } else if (/^(weather|rain|मौसम|বতৰ)/i.test(text)) {
        const w = await fetchVillageWeather(cropName, lang);
        replyText = [
          `[OneFarm Harvest Weather · ${w.cluster}]`,
          `${w.headline}`,
          `${w.actionTip}`
        ].join('\n');
      } else if (/^(storage|rot|cure)/i.test(text) || buttonId.startsWith('ROT_')) {
        replyText = [
          `[OneFarm Zero-Rot Protocol · ${cropName}]`,
          `1. ${prof.steps[0]}`,
          `2. ${prof.steps[1]}`,
          `3. ${prof.steps[2]}`
        ].join('\n');
      } else if (/^(price|rate|mandi)/i.test(text)) {
        const lines = [`[OneFarm Monday 3-Number Price Signal]`];
        for (const p of prices.slice(0, 6)) {
          const powder = p.export_powder_rate ? ` | Powder Rs.${p.export_powder_rate}` : '';
          lines.push(`• ${p.crop}: Mandi Rs.${p.mandi_rate} | Export Rs.${p.export_rate}${powder} | Direct Rs.${p.direct_target_rate}/kg`);
        }
        lines.push(``, `Reply YES to join this week's 20t graded lot or WEATHER for 72-hr harvest forecast.`);
        replyText = lines.join('\n');
      } else if (text.length > 6) {
        const w = await fetchVillageWeather(cropName, lang);
        replyText = buildDeterministicAdvisory({
          crop: cropName,
          price: matchedPrice,
          profile: prof,
          question: text,
          lang,
          weather: w
        });
      } else {
        replyText = [
          `Namaskar from OneFarm (${cropName})!`,
          `• Reply PRICE for Monday's 3-number market signal`,
          `• Reply WEATHER for live 72-hr village harvest window`,
          `• Reply STORAGE for 48-hr zero-rot curing steps`,
          `• Reply YES to join this week's 20-50t graded export lot`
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
