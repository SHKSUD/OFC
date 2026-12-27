// Vercel Serverless Function: Aggregated Lot Desk, Crop Profiles & Ops Overview
// Endpoint: GET /api/lots

import { DEFAULT_PRICES, CROP_PROFILES, isDbConfigured, dbSelect } from './_supabase.js';

const DEMO_FARMERS = [
  { id: 'df-1', farmer_code: 'OF-AS-205', name: 'Bikram Teron', phone: '919625597715', state: 'Assam', district: 'Karbi Anglong', crop: 'Karbi Anglong Ginger', expected_tonnes: 1.8, language: 'Assamese + English', harvest_window: 'Nov-Dec 2026', status: 'ACTIVE', created_at: '2026-12-20T08:00:00.000Z' },
  { id: 'df-2', farmer_code: 'OF-AS-206', name: 'Rina Rongpi', phone: '919864011223', state: 'Assam', district: 'Karbi Anglong', crop: 'Karbi Anglong Ginger', expected_tonnes: 2.4, language: 'Assamese + English', harvest_window: 'Nov-Dec 2026', status: 'ACTIVE', created_at: '2026-12-21T09:15:00.000Z' },
  { id: 'df-3', farmer_code: 'OF-AS-207', name: 'Hemanta Engti', phone: '919435099881', state: 'Assam', district: 'Golaghat', crop: 'Karbi Anglong Ginger', expected_tonnes: 3.1, language: 'Assamese', harvest_window: 'Dec 2026', status: 'ACTIVE', created_at: '2026-12-22T10:30:00.000Z' },
  { id: 'df-4', farmer_code: 'OF-TR-104', name: 'Sujit Debbarma', phone: '919774122334', state: 'Tripura', district: 'Sepahijala', crop: 'Queen Pineapple', expected_tonnes: 4.5, language: 'Bengali + English', harvest_window: 'Jan 2027', status: 'ACTIVE', created_at: '2026-12-23T07:45:00.000Z' },
  { id: 'df-5', farmer_code: 'OF-UK-301', name: 'Harish Rawat', phone: '919897100201', state: 'Uttarakhand', district: 'Almora', crop: 'Pahadi Ginger', expected_tonnes: 2.2, language: 'Hindi + English', harvest_window: 'Dec 2026', status: 'ACTIVE', created_at: '2026-12-24T11:00:00.000Z' },
  { id: 'df-6', farmer_code: 'OF-UK-302', name: 'Kavita Bisht', phone: '919412088412', state: 'Uttarakhand', district: 'Nainital', crop: 'Uttarakhand GI Tejpatta', expected_tonnes: 1.5, language: 'Hindi + English', harvest_window: 'Dec 2026', status: 'ACTIVE', created_at: '2026-12-25T09:20:00.000Z' },
  { id: 'df-7', farmer_code: 'OF-UK-303', name: 'Devendra Pangtey', phone: '919411177320', state: 'Uttarakhand', district: 'Munsiyari', crop: 'Munsiyari Rajma', expected_tonnes: 1.6, language: 'Hindi + English', harvest_window: 'Nov-Dec 2026', status: 'ACTIVE', created_at: '2026-12-25T14:10:00.000Z' },
  { id: 'df-8', farmer_code: 'OF-CG-401', name: 'Dinesh Markam', phone: '919300412290', state: 'Chhattisgarh', district: 'Kabirdham', crop: 'Kodo-Kutki & Chilli', expected_tonnes: 2.8, language: 'Hindi + English', harvest_window: 'Dec 2026', status: 'ACTIVE', created_at: '2026-12-26T07:40:00.000Z' }
];

const DEMO_COMMITMENTS = [
  { id: 'dc-1', lot_code: 'LOT-AS-2026-W52', farmer_code: 'OF-AS-205', farmer_phone: '919625597715', crop: 'Karbi Anglong Ginger', state: 'Assam', committed_tonnes: 1.8, target_rate: 68, channel: 'NERAMAC', status: 'GRADED', created_at: '2026-12-23T08:00:00.000Z' },
  { id: 'dc-2', lot_code: 'LOT-AS-2026-W52', farmer_code: 'OF-AS-206', farmer_phone: '919864011223', crop: 'Karbi Anglong Ginger', state: 'Assam', committed_tonnes: 2.4, target_rate: 68, channel: 'NERAMAC', status: 'GRADED', created_at: '2026-12-23T10:12:00.000Z' },
  { id: 'dc-3', lot_code: 'LOT-AS-2026-W52', farmer_code: 'OF-AS-207', farmer_phone: '919435099881', crop: 'Karbi Anglong Ginger', state: 'Assam', committed_tonnes: 3.1, target_rate: 68, channel: 'EXPORT', status: 'COMMITTED', created_at: '2026-12-24T09:05:00.000Z' },
  { id: 'dc-4', lot_code: 'LOT-TR-2026-W52', farmer_code: 'OF-TR-104', farmer_phone: '919774122334', crop: 'Queen Pineapple', state: 'Tripura', committed_tonnes: 4.5, target_rate: 18, channel: 'EXPORT', status: 'COMMITTED', created_at: '2026-12-25T14:20:00.000Z' },
  { id: 'dc-5', lot_code: 'LOT-UK-2026-W52', farmer_code: 'OF-UK-301', farmer_phone: '919897100201', crop: 'Pahadi Ginger', state: 'Uttarakhand', committed_tonnes: 2.2, target_rate: 66, channel: 'NERAMAC', status: 'GRADED', created_at: '2026-12-26T06:30:00.000Z' },
  { id: 'dc-6', lot_code: 'LOT-UK-2026-W52', farmer_code: 'OF-UK-302', farmer_phone: '919412088412', crop: 'Uttarakhand GI Tejpatta', state: 'Uttarakhand', committed_tonnes: 1.5, target_rate: 115, channel: 'EXPORT', status: 'COMMITTED', created_at: '2026-12-26T08:15:00.000Z' },
  { id: 'dc-7', lot_code: 'LOT-UK-2026-W52', farmer_code: 'OF-UK-303', farmer_phone: '919411177320', crop: 'Munsiyari Rajma', state: 'Uttarakhand', committed_tonnes: 1.6, target_rate: 195, channel: 'EXPORT', status: 'COMMITTED', created_at: '2026-12-26T09:45:00.000Z' },
  { id: 'dc-8', lot_code: 'LOT-CG-2026-W52', farmer_code: 'OF-CG-401', farmer_phone: '919300412290', crop: 'Kodo-Kutki & Chilli', state: 'Chhattisgarh', committed_tonnes: 2.8, target_rate: 56, channel: 'EXPORT', status: 'COMMITTED', created_at: '2026-12-26T11:05:00.000Z' }
];

const DEMO_GRADING_LOGS = [
  { id: 'dg-1', lot_code: 'LOT-AS-2026-W52', farmer_code: 'OF-AS-205', agent_name: 'B. Rongpi', crop: 'Karbi Anglong Ginger', weight_kg: 1750, moisture_pct: 79.2, grade: 'A-Export', crate_count: 70, photo_url: null, notes: 'Clean dry soil brushing, low fiber, zero rot.', graded_at: '2026-12-25T09:30:00.000Z' },
  { id: 'dg-2', lot_code: 'LOT-AS-2026-W52', farmer_code: 'OF-AS-206', agent_name: 'B. Rongpi', crop: 'Karbi Anglong Ginger', weight_kg: 2320, moisture_pct: 80.1, grade: 'A-Export', crate_count: 93, photo_url: null, notes: '48-hr shade cured, ventilated mesh crates.', graded_at: '2026-12-25T12:10:00.000Z' },
  { id: 'dg-3', lot_code: 'LOT-UK-2026-W52', farmer_code: 'OF-UK-301', agent_name: 'S. Negi', crop: 'Pahadi Ginger', weight_kg: 2140, moisture_pct: 78.4, grade: 'A-Export', crate_count: 86, photo_url: null, notes: 'Almora hill lot, optimal rhizome curing.', graded_at: '2026-12-26T10:20:00.000Z' }
];

function buildLotSummary(prices, commitments, gradingLogs) {
  const map = new Map();

  for (const p of prices) {
    map.set(p.crop, {
      crop: p.crop,
      state: p.state,
      targetLotTonnes: 20,
      committedTonnes: 0,
      gradedTonnes: 0,
      farmerSet: new Set(),
      moistureSum: 0,
      moistureCount: 0,
      crateCount: 0,
      directTargetRate: Number(p.direct_target_rate || 0),
      exportRate: Number(p.export_rate || 0),
      exportPowderRate: p.export_powder_rate ? Number(p.export_powder_rate) : null,
      mandiRate: Number(p.mandi_rate || 0),
      gradeACount: 0,
      totalLogs: 0
    });
  }

  for (const c of commitments) {
    if (!map.has(c.crop)) {
      map.set(c.crop, {
        crop: c.crop,
        state: c.state || 'NER',
        targetLotTonnes: 20,
        committedTonnes: 0,
        gradedTonnes: 0,
        farmerSet: new Set(),
        moistureSum: 0,
        moistureCount: 0,
        crateCount: 0,
        directTargetRate: Number(c.target_rate || 0),
        exportRate: 0,
        exportPowderRate: null,
        mandiRate: 0,
        gradeACount: 0,
        totalLogs: 0
      });
    }
    const entry = map.get(c.crop);
    entry.committedTonnes += Number(c.committed_tonnes || 0);
    if (c.farmer_code) entry.farmerSet.add(c.farmer_code);
  }

  for (const g of gradingLogs) {
    if (!map.has(g.crop)) {
      map.set(g.crop, {
        crop: g.crop,
        state: 'NER',
        targetLotTonnes: 20,
        committedTonnes: 0,
        gradedTonnes: 0,
        farmerSet: new Set(),
        moistureSum: 0,
        moistureCount: 0,
        crateCount: 0,
        directTargetRate: 0,
        exportRate: 0,
        exportPowderRate: null,
        mandiRate: 0,
        gradeACount: 0,
        totalLogs: 0
      });
    }
    const entry = map.get(g.crop);
    entry.gradedTonnes += Number(g.weight_kg || 0) / 1000;
    entry.crateCount += Number(g.crate_count || 0);
    if (g.moisture_pct !== null && g.moisture_pct !== undefined && !Number.isNaN(Number(g.moisture_pct))) {
      entry.moistureSum += Number(g.moisture_pct);
      entry.moistureCount += 1;
    }
    if (g.farmer_code) entry.farmerSet.add(g.farmer_code);
    if (/^A/i.test(String(g.grade || ''))) entry.gradeACount += 1;
    entry.totalLogs += 1;
  }

  return Array.from(map.values()).map((e) => ({
    crop: e.crop,
    state: e.state,
    targetLotTonnes: e.targetLotTonnes,
    committedTonnes: Number(e.committedTonnes.toFixed(2)),
    gradedTonnes: Number(e.gradedTonnes.toFixed(2)),
    progressPct: Math.min(100, Math.round((e.committedTonnes / e.targetLotTonnes) * 100)),
    farmerCount: e.farmerSet.size,
    avgMoisturePct: e.moistureCount ? Number((e.moistureSum / e.moistureCount).toFixed(1)) : null,
    crateCount: e.crateCount,
    gradeACount: e.gradeACount,
    totalLogs: e.totalLogs,
    mandiRate: e.mandiRate,
    exportRate: e.exportRate,
    exportPowderRate: e.exportPowderRate,
    directTargetRate: e.directTargetRate
  }));
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'GET') return res.status(405).json({ ok: false, error: 'Method not allowed' });

  const whatsappConnected = Boolean(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID);

  if (!isDbConfigured()) {
    return res.status(200).json({
      ok: true,
      mode: 'demo',
      dbConnected: false,
      whatsappConnected,
      cropProfiles: CROP_PROFILES,
      prices: DEFAULT_PRICES,
      farmers: DEMO_FARMERS,
      commitments: DEMO_COMMITMENTS,
      gradingLogs: DEMO_GRADING_LOGS,
      lotSummary: buildLotSummary(DEFAULT_PRICES, DEMO_COMMITMENTS, DEMO_GRADING_LOGS)
    });
  }

  const [pricesRes, farmersRes, commRes, logsRes] = await Promise.all([
    dbSelect('weekly_prices', 'is_active=eq.true&order=crop.asc'),
    dbSelect('farmers', 'order=created_at.desc&limit=500'),
    dbSelect('lot_commitments', 'order=created_at.desc&limit=500'),
    dbSelect('grading_logs', 'order=graded_at.desc&limit=200')
  ]);

  const anyError = pricesRes.error || farmersRes.error || commRes.error || logsRes.error;
  if (anyError) {
    return res.status(200).json({
      ok: true,
      mode: 'demo',
      dbConnected: false,
      whatsappConnected,
      warning: anyError,
      cropProfiles: CROP_PROFILES,
      prices: DEFAULT_PRICES,
      farmers: DEMO_FARMERS,
      commitments: DEMO_COMMITMENTS,
      gradingLogs: DEMO_GRADING_LOGS,
      lotSummary: buildLotSummary(DEFAULT_PRICES, DEMO_COMMITMENTS, DEMO_GRADING_LOGS)
    });
  }

  // Merge DB active prices with any new crops in DEFAULT_PRICES not yet seeded in DB
  const dbPrices = pricesRes.data || [];
  const existingCrops = new Set(dbPrices.map((p) => p.crop));
  const mergedPrices = [...dbPrices, ...DEFAULT_PRICES.filter((p) => !existingCrops.has(p.crop))];

  const farmers = farmersRes.data || [];
  const commitments = commRes.data || [];
  const gradingLogs = logsRes.data || [];

  return res.status(200).json({
    ok: true,
    mode: 'live',
    dbConnected: true,
    whatsappConnected,
    cropProfiles: CROP_PROFILES,
    prices: mergedPrices,
    farmers,
    commitments,
    gradingLogs,
    lotSummary: buildLotSummary(mergedPrices, commitments, gradingLogs)
  });
}
