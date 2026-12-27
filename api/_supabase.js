// Shared zero-dependency Supabase PostgREST helper + 9-Crop Agri 4.0 Profiles
// Uses native Node fetch against process.env.SUPABASE_URL & process.env.SUPABASE_SERVICE_ROLE_KEY

export const DEFAULT_PRICES = [
  {
    id: 'demo-price-1',
    crop: 'Karbi Anglong Ginger',
    state: 'Assam',
    week_label: '2026-W52',
    mandi_rate: 60,
    export_rate: 85,
    export_powder_rate: 680,
    direct_target_rate: 68,
    advisory_note: 'Stop irrigation 14 days pre-harvest. Cure rhizomes 48 hrs in ventilated shade; never pack in plastic sacks.',
    is_active: true,
    created_at: '2026-12-26T00:00:00.000Z'
  },
  {
    id: 'demo-price-2',
    crop: 'Queen Pineapple',
    state: 'Tripura',
    week_label: '2026-W52',
    mandi_rate: 8,
    export_rate: 115,
    export_powder_rate: 420,
    direct_target_rate: 18,
    advisory_note: 'Harvest at 25-30% yellow shell eye stage with 2 cm stalk. Stack single-layer in breathable crates.',
    is_active: true,
    created_at: '2026-12-26T00:00:00.000Z'
  },
  {
    id: 'demo-price-3',
    crop: 'Khasi Mandarin',
    state: 'Meghalaya',
    week_label: '2026-W52',
    mandi_rate: 32,
    export_rate: 92,
    export_powder_rate: null,
    direct_target_rate: 46,
    advisory_note: 'Clip with 2 mm stem button; avoid pulling rind. Pre-cool in hill shade before 48-hr dispatch.',
    is_active: true,
    created_at: '2026-12-26T00:00:00.000Z'
  },
  {
    id: 'demo-price-4',
    crop: 'Chak-Hao Black Rice',
    state: 'Manipur',
    week_label: '2026-W52',
    mandi_rate: 95,
    export_rate: 195,
    export_powder_rate: 290,
    direct_target_rate: 138,
    advisory_note: 'Sun-dry on clean tarpaulin to <= 13.5% grain moisture before hermetic food-grade bagging.',
    is_active: true,
    created_at: '2026-12-26T00:00:00.000Z'
  },
  {
    id: 'demo-price-5',
    crop: 'Pahadi Ginger',
    state: 'Uttarakhand',
    week_label: '2026-W52',
    mandi_rate: 56,
    export_rate: 88,
    export_powder_rate: 650,
    direct_target_rate: 66,
    advisory_note: 'Brush off dry Himalayan soil only — avoid wet washing prior to 48-hr village grading.',
    is_active: true,
    created_at: '2026-12-26T00:00:00.000Z'
  },
  {
    id: 'demo-price-6',
    crop: 'Uttarakhand GI Tejpatta',
    state: 'Uttarakhand',
    week_label: '2026-W52',
    mandi_rate: 72,
    export_rate: 165,
    export_powder_rate: 310,
    direct_target_rate: 115,
    advisory_note: 'Shade-dry mature leaves to 10-12% moisture to preserve essential oil aroma and olive-green colour.',
    is_active: true,
    created_at: '2026-12-26T00:00:00.000Z'
  },
  {
    id: 'demo-price-7',
    crop: 'Munsiyari Rajma',
    state: 'Uttarakhand',
    week_label: '2026-W52',
    mandi_rate: 145,
    export_rate: 260,
    export_powder_rate: null,
    direct_target_rate: 195,
    advisory_note: 'Thresh gently at 12-13% seed moisture; sort split beans before 48-hr GI lot sealing.',
    is_active: true,
    created_at: '2026-12-26T00:00:00.000Z'
  },
  {
    id: 'demo-price-8',
    crop: 'Mandua & Jhangora Millets',
    state: 'Uttarakhand',
    week_label: '2026-W52',
    mandi_rate: 34,
    export_rate: 78,
    export_powder_rate: 140,
    direct_target_rate: 52,
    advisory_note: 'Dry grain heads below 12.5% moisture and de-stone cleanly for institutional & export millet buyers.',
    is_active: true,
    created_at: '2026-12-26T00:00:00.000Z'
  },
  {
    id: 'demo-price-9',
    crop: 'Kodo-Kutki & Chilli',
    state: 'Chhattisgarh',
    week_label: '2026-W52',
    mandi_rate: 38,
    export_rate: 84,
    export_powder_rate: 155,
    direct_target_rate: 56,
    advisory_note: 'Dry pods/grains on raised mats to <= 12% moisture to eliminate aflatoxin & discolouration risk.',
    is_active: true,
    created_at: '2026-12-26T00:00:00.000Z'
  }
];

export const CROP_PROFILES = {
  'Karbi Anglong Ginger': {
    state: 'Assam',
    stateCode: 'AS',
    cluster: 'Diphu · Karbi Anglong',
    lat: 25.84,
    lon: 93.43,
    giTag: true,
    harvestWindow: 'Nov – Feb',
    moisture: { min: 76, max: 82, borderMax: 84.5, kgPerCrate: 25, label: '76–82% cured rhizome moisture' },
    rotMiddleman: 0.30,
    rotOneFarm: 0.08,
    steps: [
      'Stop irrigation 14–21 days before lifting so rhizome skin hardens naturally.',
      'Brush dry soil gently by hand — never wet-wash ginger in the village.',
      'Cure 48 hours under ventilated bamboo shade and pack only in breathable mesh crates.'
    ]
  },
  'Queen Pineapple': {
    state: 'Tripura',
    stateCode: 'TR',
    cluster: 'Sepahijala · Agartala Belt',
    lat: 23.66,
    lon: 91.32,
    giTag: true,
    harvestWindow: 'May – Aug & Dec – Jan',
    moisture: { min: 82, max: 87, borderMax: 89, kgPerCrate: 18, label: '82–87% pulp moisture (12–15° Brix)' },
    rotMiddleman: 0.32,
    rotOneFarm: 0.08,
    steps: [
      'Harvest at 1–2 yellow eye rows (25% colour break) early morning before 9 AM.',
      'Leave a clean 2 cm peduncle stalk so crown fungus cannot enter the fruit.',
      'Place upright in padded ventilated crates within 48 hours — never heap loose in trucks.'
    ]
  },
  'Khasi Mandarin': {
    state: 'Meghalaya',
    stateCode: 'ML',
    cluster: 'Sohra · East Khasi Hills',
    lat: 25.57,
    lon: 91.89,
    giTag: true,
    harvestWindow: 'Nov – Jan',
    moisture: { min: 83, max: 88, borderMax: 90, kgPerCrate: 20, label: '83–88% fruit moisture (firm rind)' },
    rotMiddleman: 0.28,
    rotOneFarm: 0.07,
    steps: [
      'Use secateurs to clip fruit with a 2 mm stem button — never twist or tear the peel.',
      'Wait until morning dew dries completely before picking to prevent green mould.',
      'Size-grade within 48 hours into ventilated plastic crates (max 20 kg per crate).'
    ]
  },
  'Chak-Hao Black Rice': {
    state: 'Manipur',
    stateCode: 'MN',
    cluster: 'Imphal Valley Cluster',
    lat: 24.81,
    lon: 93.93,
    giTag: true,
    harvestWindow: 'Nov – Dec',
    moisture: { min: 10.5, max: 13.5, borderMax: 14.8, kgPerCrate: 40, label: '10.5–13.5% dry paddy/grain moisture' },
    rotMiddleman: 0.16,
    rotOneFarm: 0.04,
    steps: [
      'Harvest panicles at 20–22% field moisture before over-drying causes grain fissuring.',
      'Dry slowly on clean tarpaulin sheets (never bare road asphalt) down to <= 13.5% moisture.',
      'Seal in hermetic food-grade liners at 48-hr village grading to lock anthocyanin aroma.'
    ]
  },
  'Pahadi Ginger': {
    state: 'Uttarakhand',
    stateCode: 'UK',
    cluster: 'Almora & Nainital Hills',
    lat: 29.59,
    lon: 79.65,
    giTag: false,
    harvestWindow: 'Nov – Jan',
    moisture: { min: 75, max: 81.5, borderMax: 84, kgPerCrate: 25, label: '75–81.5% cured hill rhizome moisture' },
    rotMiddleman: 0.30,
    rotOneFarm: 0.08,
    steps: [
      'Lift rhizomes on clear dry mornings when terrace soil is friable, not sticky.',
      'Trim roots cleanly and dry-brush soil; keep bruised mother rhizomes separate.',
      'Shade-cure 48 hours in cross-ventilated hill sheds and load in mesh crates.'
    ]
  },
  'Uttarakhand GI Tejpatta': {
    state: 'Uttarakhand',
    stateCode: 'UK',
    cluster: 'Nainital · Dehradun Belt',
    lat: 30.31,
    lon: 78.03,
    giTag: true,
    harvestWindow: 'Oct – Mar',
    moisture: { min: 9.5, max: 12.0, borderMax: 13.5, kgPerCrate: 15, label: '9.5–12.0% shade-dried leaf moisture' },
    rotMiddleman: 0.20,
    rotOneFarm: 0.05,
    steps: [
      'Prune mature 3-veined aromatic branches in dry sunny weather only.',
      'Dry under ventilated shade (not harsh noon sun) for 3–4 days to keep olive-green colour & oil.',
      'Bundle uniformly at 10–12% moisture into moisture-barrier export cartons.'
    ]
  },
  'Munsiyari Rajma': {
    state: 'Uttarakhand',
    stateCode: 'UK',
    cluster: 'Munsiyari · Pithoragarh',
    lat: 30.06,
    lon: 80.23,
    giTag: true,
    harvestWindow: 'Oct – Dec',
    moisture: { min: 10.5, max: 13.0, borderMax: 14.5, kgPerCrate: 40, label: '10.5–13.0% dry seed moisture' },
    rotMiddleman: 0.15,
    rotOneFarm: 0.03,
    steps: [
      'Harvest pods once crisp and tan before mountain frost cracks the seed coat.',
      'Sun-dry on raised bamboo mats to <= 13% digital meter moisture.',
      'Hand-screen split or discoloured beans at 48-hr village QC for Grade-A GI lot pooling.'
    ]
  },
  'Mandua & Jhangora Millets': {
    state: 'Uttarakhand',
    stateCode: 'UK',
    cluster: 'Garhwal · Dehradun CoE Belt',
    lat: 30.15,
    lon: 78.77,
    giTag: false,
    harvestWindow: 'Oct – Dec',
    moisture: { min: 10.0, max: 12.5, borderMax: 14.0, kgPerCrate: 40, label: '10.0–12.5% dry millet moisture' },
    rotMiddleman: 0.18,
    rotOneFarm: 0.04,
    steps: [
      'Cut ear-heads once stalks turn golden and sun-dry thoroughly on clean sheets.',
      'Winnow and pass through village de-stoner screen to achieve zero grit/sand.',
      'Verify <= 12.5% moisture on digital meter before pooling into 20t institutional bags.'
    ]
  },
  'Kodo-Kutki & Chilli': {
    state: 'Chhattisgarh',
    stateCode: 'CG',
    cluster: 'Kabirdham · Kawardha Belt',
    lat: 22.01,
    lon: 81.23,
    giTag: false,
    harvestWindow: 'Nov – Feb',
    moisture: { min: 9.5, max: 12.0, borderMax: 13.5, kgPerCrate: 35, label: '9.5–12.0% safe storage moisture' },
    rotMiddleman: 0.22,
    rotOneFarm: 0.05,
    steps: [
      'Pick fully ripe bright-red pods / mature millet panicles after morning dew evaporates.',
      'Dry on raised mesh or clean tarpaulins (never bare soil) to block fungal aflatoxin.',
      'Grade at <= 12% digital moisture within 48 hours into sealed food-grade lot bags.'
    ]
  }
};

export function getCropProfile(crop) {
  if (crop && CROP_PROFILES[crop]) return CROP_PROFILES[crop];
  const key = Object.keys(CROP_PROFILES).find((k) => k.toLowerCase() === String(crop || '').toLowerCase());
  return key ? CROP_PROFILES[key] : CROP_PROFILES['Karbi Anglong Ginger'];
}

export function evaluateMoisture(crop, moisturePct) {
  const prof = getCropProfile(crop);
  const m = Number(moisturePct);
  const { min, max, borderMax, label } = prof.moisture;
  if (Number.isNaN(m)) {
    return { status: 'UNKNOWN', label: 'Enter moisture reading', targetRange: label };
  }
  if (m >= min && m <= max) {
    return {
      status: 'OPTIMAL',
      label: `Export Grade Optimal (${m}% within ${min}–${max}%)`,
      targetRange: label
    };
  }
  if ((m >= min - 2 && m < min) || (m > max && m <= borderMax)) {
    return {
      status: 'BORDERLINE',
      label: m > max
        ? `Slightly high (${m}% vs <= ${max}%) — cure 12–24 hrs in ventilated shade`
        : `Slightly dry (${m}% vs >= ${min}%) — pack promptly to avoid weight shrinkage`,
      targetRange: label
    };
  }
  return {
    status: m > borderMax ? 'HIGH_ROT_RISK' : 'OUT_OF_RANGE',
    label: m > borderMax
      ? `High Rot Risk (${m}% > ${borderMax}%) — hold packing & shade-dry immediately`
      : `Over-dried (${m}% < ${min - 2}%) — segregate for processing/powder lot`,
    targetRange: label
  };
}

function getConfig() {
  const url = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  return { url, key };
}

export function isDbConfigured() {
  const { url, key } = getConfig();
  return Boolean(url && key);
}

function buildHeaders(key, extra = {}) {
  return {
    apikey: key,
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/json',
    Prefer: 'return=representation',
    ...extra
  };
}

export async function dbSelect(table, queryString = '') {
  const { url, key } = getConfig();
  if (!url || !key) return { configured: false, data: null, error: null };

  try {
    const qs = queryString ? (queryString.startsWith('?') ? queryString : `?${queryString}`) : '';
    const res = await fetch(`${url}/rest/v1/${table}${qs}`, {
      method: 'GET',
      headers: buildHeaders(key, { Prefer: '' })
    });
    const text = await res.text();
    const json = text ? JSON.parse(text) : null;
    if (!res.ok) {
      return { configured: true, data: null, error: (json && (json.message || json.hint)) || `HTTP ${res.status}` };
    }
    return { configured: true, data: Array.isArray(json) ? json : [], error: null };
  } catch (err) {
    return { configured: true, data: null, error: err.message };
  }
}

export async function dbInsert(table, payload) {
  const { url, key } = getConfig();
  if (!url || !key) return { configured: false, data: null, error: null };

  try {
    const res = await fetch(`${url}/rest/v1/${table}`, {
      method: 'POST',
      headers: buildHeaders(key),
      body: JSON.stringify(payload)
    });
    const text = await res.text();
    const json = text ? JSON.parse(text) : null;
    if (!res.ok) {
      return { configured: true, data: null, error: (json && (json.message || json.hint)) || `HTTP ${res.status}` };
    }
    return { configured: true, data: json, error: null };
  } catch (err) {
    return { configured: true, data: null, error: err.message };
  }
}

export async function dbUpsert(table, payload, onConflict = '') {
  const { url, key } = getConfig();
  if (!url || !key) return { configured: false, data: null, error: null };

  try {
    const qs = onConflict ? `?on_conflict=${encodeURIComponent(onConflict)}` : '';
    const res = await fetch(`${url}/rest/v1/${table}${qs}`, {
      method: 'POST',
      headers: buildHeaders(key, { Prefer: 'resolution=merge-duplicates,return=representation' }),
      body: JSON.stringify(payload)
    });
    const text = await res.text();
    const json = text ? JSON.parse(text) : null;
    if (!res.ok) {
      return { configured: true, data: null, error: (json && (json.message || json.hint)) || `HTTP ${res.status}` };
    }
    return { configured: true, data: json, error: null };
  } catch (err) {
    return { configured: true, data: null, error: err.message };
  }
}

export async function dbUpdate(table, queryString, patch) {
  const { url, key } = getConfig();
  if (!url || !key) return { configured: false, data: null, error: null };

  try {
    const qs = queryString ? (queryString.startsWith('?') ? queryString : `?${queryString}`) : '';
    const res = await fetch(`${url}/rest/v1/${table}${qs}`, {
      method: 'PATCH',
      headers: buildHeaders(key),
      body: JSON.stringify(patch)
    });
    const text = await res.text();
    const json = text ? JSON.parse(text) : null;
    if (!res.ok) {
      return { configured: true, data: null, error: (json && (json.message || json.hint)) || `HTTP ${res.status}` };
    }
    return { configured: true, data: json, error: null };
  } catch (err) {
    return { configured: true, data: null, error: err.message };
  }
}
