import { config } from './config.js';

// OpenStreetMap Nominatim qoidalari: soniyasiga 1 tadan ko'p so'rov yo'q va User-Agent ko'rsatilishi shart.
// https://operations.osmfoundation.org/policies/nominatim/
let queue = Promise.resolve();
let lastCall = 0;

function throttled(fn) {
  const run = queue.then(async () => {
    const wait = Math.max(0, lastCall + 1100 - Date.now());
    if (wait) await new Promise((r) => setTimeout(r, wait));
    lastCall = Date.now();
    return fn();
  });
  queue = run.catch(() => {});
  return run;
}

function formatAddress(data) {
  const a = data?.address;
  if (!a) return data?.display_name ? String(data.display_name).split(',').slice(0, 4).join(',').trim() : '';

  const street = [a.road || a.pedestrian || a.footway || a.path || '', a.house_number || '']
    .filter(Boolean)
    .join(' ');
  const area = a.neighbourhood || a.quarter || a.suburb || a.city_district || a.residential || '';
  const city = a.city || a.town || a.village || a.municipality || a.state || '';

  const parts = [street, area, city].filter(Boolean);
  // bir xil so'zni ikki marta yozmaslik
  const unique = parts.filter((p, i) => parts.indexOf(p) === i);
  if (unique.length) return unique.join(', ');
  return data.display_name ? String(data.display_name).split(',').slice(0, 4).join(',').trim() : '';
}

/**
 * Koordinatadan matnli manzil topadi. Topolmasa bo'sh qator qaytaradi
 * (mijoz manzilni o'zi yozadi), shuning uchun hech qachon xato tashlamaydi.
 */
export async function reverseGeocode(lat, lon) {
  const url =
    `${config.geocoderUrl}/reverse?format=jsonv2&addressdetails=1&zoom=18` +
    `&accept-language=uz,ru,en&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}`;
  try {
    const data = await throttled(async () => {
      const res = await fetch(url, {
        headers: { 'User-Agent': 'BurgeriX-MiniApp/1.0', Accept: 'application/json' },
        signal: AbortSignal.timeout(7000),
      });
      if (!res.ok) throw new Error(`geocoder ${res.status}`);
      return res.json();
    });
    return formatAddress(data);
  } catch (err) {
    console.warn('[geocode]', err?.message || err);
    return '';
  }
}
