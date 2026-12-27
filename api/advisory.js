// Vercel Serverless Function: Live Open-Meteo Village Harvest Weather + Gemini AI Crop & Zero-Rot Doctor
// Endpoints:
//   GET  /api/advisory?crop=Karbi%20Anglong%20Ginger&lang=en
//   POST /api/advisory  { crop, question, lang, moisturePct, weatherSummary }

import { DEFAULT_PRICES, CROP_PROFILES, getCropProfile, evaluateMoisture, isDbConfigured, dbSelect } from './_supabase.js';

async function getPriceRow(crop) {
  if (isDbConfigured()) {
    const res = await dbSelect('weekly_prices', `crop=eq.${encodeURIComponent(crop)}&is_active=eq.true&limit=1`);
    if (!res.error && Array.isArray(res.data) && res.data.length > 0) return res.data[0];
  }
  return DEFAULT_PRICES.find((p) => p.crop.toLowerCase() === String(crop || '').toLowerCase()) || DEFAULT_PRICES[0];
}

export async function fetchVillageWeather(cropName, lang = 'en') {
  const prof = getCropProfile(cropName);
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${prof.lat}&longitude=${prof.lon}&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,relative_humidity_2m_mean&timezone=Asia%2FKolkata&forecast_days=5`;

  let days = [];
  let source = 'open_meteo_live';

  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 4500);
    const res = await fetch(url, { signal: ctrl.signal });
    clearTimeout(timer);
    if (!res.ok) throw new Error(`Open-Meteo HTTP ${res.status}`);
    const json = await res.json();
    const d = json.daily || {};
    const dates = d.time || [];
    days = dates.map((dt, idx) => ({
      date: dt,
      maxTempC: Math.round(Number(d.temperature_2m_max?.[idx] ?? 24)),
      minTempC: Math.round(Number(d.temperature_2m_min?.[idx] ?? 14)),
      rainMm: Number(Number(d.precipitation_sum?.[idx] ?? 0).toFixed(1)),
      humidityPct: Math.round(Number(d.relative_humidity_2m_mean?.[idx] ?? 68))
    }));
  } catch (e) {
    source = 'seasonal_fallback';
    const base = new Date();
    for (let i = 0; i < 5; i++) {
      const dt = new Date(base.getTime() + i * 86400000).toISOString().slice(0, 10);
      days.push({
        date: dt,
        maxTempC: prof.state === 'Uttarakhand' ? 19 - (i % 2) : 25 - (i % 2),
        minTempC: prof.state === 'Uttarakhand' ? 7 : 13,
        rainMm: i === 3 ? 1.2 : 0,
        humidityPct: 66 + i
      });
    }
  }

  const rain72h = Number(days.slice(0, 3).reduce((s, x) => s + x.rainMm, 0).toFixed(1));
  const avgHum = Math.round(days.slice(0, 3).reduce((s, x) => s + x.humidityPct, 0) / Math.max(1, Math.min(3, days.length)));

  let status = 'GOOD_TO_HARVEST';
  let headlines = {
    en: 'Good Window to Harvest & Shade-Cure',
    hi: 'कटाई और छांव में सुखाने के लिए उत्तम मौसम',
    as: 'শস্য চপোৱা আৰু ছাঁত শুকুৱাবলৈ উত্তম বতৰ',
    bn: 'ফসল তোলা ও ছায়ায় শুকানোর জন্য দারুণ আবহাওয়া'
  };
  let actionTips = {
    en: `Only ${rain72h} mm rain forecast over 72 hrs (${avgHum}% humidity). Lift mature crop in dry morning hours and start 48-hr ventilated curing.`,
    hi: `अगले 72 घंटों में केवल ${rain72h} मिमी बारिश (${avgHum}% नमी)। सुबह सूखे समय में फसल निकालें और 48-घंटे हवादार ग्रेडिंग शुरू करें।`,
    as: `অহা ৭২ ঘণ্টাত মাত্ৰ ${rain72h} মিঃমিঃ বৰষুণ (${avgHum}% আৰ্দ্ৰতা)। ৰাতিপুৱা শুকান বতৰত শস্য তুলি ৪৮ ঘণ্টীয়া গ্ৰেডিং আৰম্ভ কৰক।`,
    bn: `আগামী ৭২ ঘণ্টায় মাত্র ${rain72h} মিমি বৃষ্টি (${avgHum}% আর্দ্রতা)। সকালে শুকনো আবহাওয়ায় ফসল তুলে ৪৮ ঘণ্টার গ্রেডিং শুরু করুন।`
  };

  if (rain72h >= 15) {
    status = 'HOLD_RAIN_RISK';
    headlines = {
      en: 'Hold Harvest — Heavy Rain Risk Ahead',
      hi: 'कटाई रोकें — भारी बारिश और सड़न का खतरा',
      as: 'শস্য নুতুলিব — বৰষুণ আৰু পচনৰ আশংকা',
      bn: 'ফসল তোলা স্থগিত রাখুন — ভারী বৃষ্টির ঝুঁকি'
    };
    actionTips = {
      en: `${rain72h} mm rain expected in 72 hrs. Delay lifting so wet soil doesn't trigger fungal rot; move already-harvested lots under dry ventilated bamboo cover.`,
      hi: `72 घंटों में ${rain72h} मिमी बारिश का अनुमान। गीली मिट्टी में खुदाई न करें; निकाली गई फसल को हवादार छत के नीचे जालीदार क्रेट में रखें।`,
      as: `৭২ ঘণ্টাত ${rain72h} মিঃমিঃ বৰষুণৰ সম্ভাৱনা। তিতা মাটিত শস্য নুতুলিব; চপোৱা শস্য বায়ু চলাচল থকা ছাঁত জালী ক্ৰেটত ৰাখক।`,
      bn: `৭২ ঘণ্টায় ${rain72h} মিমি বৃষ্টির সম্ভাবনা। ভেজা মাটিতে ফসল তুলবেন না; তোলা ফসল বাতাস চলাচলকারী ছাউনির নিচে ক্রেটে রাখুন।`
    };
  } else if (rain72h >= 4 || avgHum >= 84) {
    status = 'CAUTION_SHADE_COVER';
    headlines = {
      en: 'Harvest Early Morning · Use Covered Shade Curing',
      hi: 'सुबह जल्दी कटाई करें · ढकी हुई हवादार छांव में रखें',
      as: 'ৰাতিপুৱা সোনকালে শস্য তোলক · ঢাকনিযুক্ত ছাঁত শুকুৱাওক',
      bn: 'সকালবেলা ফসল তুলুন · ঢাকা বাতাসযুক্ত ছায়ায় রাখুন'
    };
    actionTips = {
      en: `${rain72h} mm light rain / ${avgHum}% humidity over 72 hrs. Keep tarpaulin roof ready, avoid plastic sacks, and book 48-hr breathable crate pickup.`,
      hi: `72 घंटों में ${rain72h} मिमी हल्की बारिश / ${avgHum}% नमी। प्लास्टिक बोरी बिल्कुल न इस्तेमाल करें; जालीदार क्रेट और हवादार शेड तैयार रखें।`,
      as: `৭২ ঘণ্টাত ${rain72h} মিঃমিঃ পাতল বৰষুণ / ${avgHum}% আৰ্দ্ৰতা। প্লাষ্টিক বস্তা ব্যৱহাৰ নকৰিব; বায়ু চলাচল থকা ক্ৰেট ব্যৱহাৰ কৰক।`,
      bn: `৭২ ঘণ্টায় ${rain72h} মিমি হালকা বৃষ্টি / ${avgHum}% আর্দ্রতা। প্লাস্টিকের বস্তা এড়িয়ে চলুন এবং জালি ক্রেট ব্যবহার করুন।`
    };
  }

  return {
    source,
    cluster: prof.cluster,
    state: prof.state,
    coordinates: { lat: prof.lat, lon: prof.lon },
    rain72hMm: rain72h,
    avgHumidityPct: avgHum,
    status,
    headline: headlines[lang] || headlines.en,
    actionTip: actionTips[lang] || actionTips.en,
    headlines,
    actionTips,
    days
  };
}

export function buildDeterministicAdvisory({ crop, price, profile, question = '', lang = 'en', moisturePct, weather }) {
  const q = String(question || '').toLowerCase();
  const mEval = (moisturePct !== undefined && moisturePct !== null && moisturePct !== '')
    ? evaluateMoisture(crop, moisturePct)
    : null;

  const powderTxt = price.export_powder_rate ? ` (processed powder reaches Rs.${price.export_powder_rate}/kg)` : '';

  if (/neramac|buyer|sell|price|rate|mandi|middleman|دام|भाव|दाम|বেচা|দাম/i.test(q)) {
    const map = {
      en: [
        `• Stop Selling Blind: Local mandi middlemen pay ~Rs.${price.mandi_rate}/kg for ${crop}, while fresh export lots fetch Rs.${price.export_rate}/kg${powderTxt}.`,
        `• Direct Target Rate: OneFarm pools 200+ farmers into 20-50t lots so you sell directly to NERAMAC or verified buyers at ~Rs.${price.direct_target_rate}/kg (zero middleman).`,
        `• Next Step: Tap "Join This Week's 20t Lot" or reply YES on WhatsApp (+91 8368289737) to lock 48-hr village grading.`
      ],
      hi: [
        `• बिना जानकारी न बेचें: स्थानीय मंडी/बिचौलिया ${crop} का ~₹${price.mandi_rate}/kg देता है, जबकि एक्सपोर्ट ग्रेड ₹${price.export_rate}/kg तक जाता है।`,
        `• सीधा NERAMAC / खरीदार भाव: OneFarm 20–50 टन का सामूहिक लॉट बनाता है जिससे आपको सीधे ~₹${price.direct_target_rate}/kg मिलता है (बिना बिचौलिए के)।`,
        `• अगला कदम: ऐप में "20t लॉट से जुड़ें" दबाएं या WhatsApp पर YES भेजें — 48 घंटे में गांव पर ग्रेडिंग होगी।`
      ],
      as: [
        `• অন্ধভাৱে বিক্ৰী নকৰিব: মধ্যভোগীয়ে ${crop}-ৰ বাবে ~₹${price.mandi_rate}/kg দিয়ে, কিন্তু ৰপ্তানি বজাৰত ই ₹${price.export_rate}/kg পৰ্যন্ত পায়।`,
        `• পোনপটীয়া NERAMAC / ক্ৰেতাৰ মূল্য: OneFarm-ৰ ২০-৫০ টন গোটত যোগ দিলে আপুনি পোনপটীয়াকৈ ~₹${price.direct_target_rate}/kg লাভ কৰিব।`,
        `• পৰৱৰ্তী পদক্ষেপ: তলত "২০ টন গোটত যোগ দিয়ক" টিপক বা WhatsApp-ত YES লিখক।`
      ],
      bn: [
        `• না জেনে বিক্রি করবেন না: স্থানীয় মধ্যস্বত্বভোগী ${crop}-এর দাম ~₹${price.mandi_rate}/kg দেয়, অথচ রপ্তানি বাজারে তা ₹${price.export_rate}/kg।`,
        `• সরাসরি NERAMAC / ক্রেতার দর: OneFarm ২০-৫০ টনের লট তৈরি করে যাতে আপনি সরাসরি ~₹${price.direct_target_rate}/kg পান।`,
        `• পরবর্তী ধাপ: অ্যাপে "২০ টন লটে যোগ দিন" চাপুন অথবা WhatsApp-এ YES পাঠান।`
      ]
    };
    return (map[lang] || map.en).join('\n');
  }

  if (/moist|meter|qc|grade|export|नमी|আৰ্দ্ৰতা|আর্দ্রতা/i.test(q) || mEval) {
    const statusLine = mEval ? `Current Meter Reading: ${mEval.label}. ` : '';
    const map = {
      en: [
        `• Target QC Spec (${crop}): ${profile.moisture.label}. ${statusLine}`,
        `• Crate Standard: Pack ~${profile.moisture.kgPerCrate} kg per ventilated mesh crate — never seal warm produce in polythene or fertilizer sacks.`,
        `• Digital Receipt: At 48-hr village inspection, your exact weight, moisture % and Grade-A tag are logged so buyers pay full export-linked value.`
      ],
      hi: [
        `• एक्सपोर्ट नमी मानक (${crop}): ${profile.moisture.min}–${profile.moisture.max}% आदर्श नमी। ${statusLine}`,
        `• क्रेट नियम: प्रति जालीदार हवादार क्रेट ~${profile.moisture.kgPerCrate} kg भरें — प्लास्टिक/यूरिया बोरी का उपयोग कभी न करें।`,
        `• डिजिटल रसीद: 48-घंटे गांव जांच में वजन, नमी % और ग्रेड-A दर्ज होता है जिससे सीधा भुगतान सुरक्षित रहता है।`
      ],
      as: [
        `• ৰপ্তানি আৰ্দ্ৰতা মানদণ্ড (${crop}): ${profile.moisture.min}–${profile.moisture.max}% আদৰ্শ আৰ্দ্ৰতা। ${statusLine}`,
        `• ক্ৰেট নিয়ম: প্ৰতিটো জালী ক্ৰেটত ~${profile.moisture.kgPerCrate} kg ভৰাওক — প্লাষ্টিক বস্তাত কেতিয়াও নথব।`,
        `• ডিজিটেল ৰচিদ: ৪৮ ঘণ্টীয়া গ্ৰেডিঙত ওজন আৰু আৰ্দ্ৰতা নথিভুক্ত হয় যাতে আপুনি সম্পূৰ্ণ মূল্য পায়।`
      ],
      bn: [
        `• রপ্তানি আর্দ্রতা মান (${crop}): ${profile.moisture.min}–${profile.moisture.max}% আদর্শ আর্দ্রতা। ${statusLine}`,
        `• ক্রেট নিয়ম: প্রতিটি জালি ক্রেটে ~${profile.moisture.kgPerCrate} কেজি রাখুন — প্লাস্টিক বস্তা ব্যবহার করবেন না।`,
        `• ডিজিটাল রশিদ: ৪৮ ঘণ্টার গ্রামীন গ্রেডিংয়ে ওজন ও আর্দ্রতা নথিভুক্ত থাকে।`
      ]
    };
    return (map[lang] || map.en).join('\n');
  }

  if (/when|harvest|rain|weather|time|lift|कब|मौसम|बारिश|কেতিয়া|বতৰ|কখন|বৃষ্টি/i.test(q)) {
    const wTip = weather ? weather.actionTip : `Optimal harvest season is ${profile.harvestWindow}.`;
    return [
      `• Live Cluster Window (${profile.cluster}): ${weather ? weather.headline : profile.harvestWindow}`,
      `• Field Timing Advice: ${wTip}`,
      `• Pre-Harvest Rule: ${profile.steps[0]}`
    ].join('\n');
  }

  // Default: Zero-Rot 30% -> 8% Post-Harvest Protocol
  return [
    `• Zero-Rot Step 1 (${crop}): ${profile.steps[0]}`,
    `• Zero-Rot Step 2: ${profile.steps[1]}`,
    `• Zero-Rot Step 3: ${profile.steps[2]} (Cuts post-harvest loss from ${Math.round(profile.rotMiddleman * 100)}% down to ${Math.round(profile.rotOneFarm * 100)}%).`
  ].join('\n');
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();

  if (req.method === 'GET') {
    const crop = String(req.query?.crop || 'Karbi Anglong Ginger').trim();
    const lang = String(req.query?.lang || 'en').trim().toLowerCase();
    const prof = getCropProfile(crop);
    const price = await getPriceRow(crop);
    const weather = await fetchVillageWeather(crop, lang);

    return res.status(200).json({
      ok: true,
      crop,
      profile: prof,
      price,
      weather,
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY)
    });
  }

  if (req.method === 'POST') {
    const body = req.body || {};
    const crop = String(body.crop || 'Karbi Anglong Ginger').trim();
    const question = String(body.question || 'How do I prevent post-harvest rot and get the best direct buyer rate?').trim();
    const lang = String(body.lang || 'en').trim().toLowerCase();
    const moisturePct = body.moisturePct;

    const profile = getCropProfile(crop);
    const price = await getPriceRow(crop);
    const weather = await fetchVillageWeather(crop, lang);

    const apiKey = process.env.GEMINI_API_KEY;
    if (apiKey) {
      const langNames = { en: 'English', hi: 'Hindi (Devanagari)', as: 'Assamese', bn: 'Bengali' };
      const sysPrompt = [
        `You are OneFarm's Agri 4.0 Crop & Zero-Rot Doctor helping smallholder farmers in ${profile.cluster}, ${profile.state}.`,
        `Respond strictly in ${langNames[lang] || 'simple farmer-friendly English'} using at most 3 concise bullet points (•).`,
        `Ground every number in real OneFarm data for ${crop}:`,
        `- Local middleman/mandi rate: Rs.${price.mandi_rate}/kg | Export fresh: Rs.${price.export_rate}/kg | Direct NERAMAC/Buyer target: Rs.${price.direct_target_rate}/kg`,
        `- Optimal QC moisture: ${profile.moisture.label} (~${profile.moisture.kgPerCrate} kg per ventilated crate)`,
        `- Live 72-hr village forecast: ${weather.rain72hMm} mm rain, ${weather.avgHumidityPct}% humidity (${weather.status})`,
        `- OneFarm model: Asset-light, zero middleman, 48-hr village grading cutting rot from ${Math.round(profile.rotMiddleman * 100)}% to ${Math.round(profile.rotOneFarm * 100)}%.`
      ].join('\n');

      try {
        const gRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: sysPrompt }] },
              contents: [{ role: 'user', parts: [{ text: question }] }],
              generationConfig: { temperature: 0.25, maxOutputTokens: 320 }
            })
          }
        );
        const gJson = await gRes.json();
        const aiText = gJson?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (gRes.ok && aiText) {
          return res.status(200).json({
            ok: true,
            source: 'gemini_live',
            crop,
            answer: aiText,
            weather
          });
        }
      } catch (e) {
        // Fall through cleanly to deterministic agronomy engine
      }
    }

    const answer = buildDeterministicAdvisory({ crop, price, profile, question, lang, moisturePct, weather });
    return res.status(200).json({
      ok: true,
      source: 'agronomy_engine',
      crop,
      answer,
      weather
    });
  }

  return res.status(405).json({ ok: false, error: 'Method not allowed' });
}
