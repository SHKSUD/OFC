// Shared zero-dependency Supabase PostgREST helper for Vercel Serverless Functions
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
    advisory_note: 'Stop irrigation 14 days pre-harvest. Cure rhizomes 48 hrs in ventilated shade.',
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
    advisory_note: 'Harvest at 25-30% yellow shell eye stage. Use breathable crates to prevent bruising.',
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
    advisory_note: 'Clip with 2mm stem button; avoid pulling. Pre-cool before 48-hr dispatch.',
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
    advisory_note: 'Maintain grain moisture <= 13.5% before hermetically sealed packing.',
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
    advisory_note: 'Brush off dry hill soil only - avoid wet washing prior to 48-hr village grading.',
    is_active: true,
    created_at: '2026-12-26T00:00:00.000Z'
  }
];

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
