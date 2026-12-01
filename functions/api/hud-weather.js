const WEATHER_CACHE_SECONDS = 45 * 60;
const WEATHER_TIMEOUT_MS = 2500;

async function getWeather(context, latitude, longitude) {
  const cacheKey = new URL(context.request.url);
  const refresh = cacheKey.searchParams.get('refresh') === '1';
  cacheKey.search = new URLSearchParams({ latitude, longitude }).toString();

  const cache = await caches.open('hud-weather').catch(() => null);
  if (cache && !refresh) {
    const hit = await cache.match(cacheKey.href).catch(() => null);
    if (hit) return { weather: await hit.json(), cached: true };
  }

  const url = new URL('https://api.open-meteo.com/v1/forecast');
  url.search = new URLSearchParams({
    latitude,
    longitude,
    current: 'temperature_2m,weather_code,is_day',
    timezone: 'auto',
  }).toString();
  const response = await fetch(url, { signal: AbortSignal.timeout(WEATHER_TIMEOUT_MS) });
  if (!response.ok) throw new Error('Open-Meteo HTTP ' + response.status);

  const { current } = await response.json();
  if (!Number.isFinite(current?.weather_code)) throw new Error('Invalid weather response');

  const weather = {
    code: current.weather_code,
    temperature: Number.isFinite(current.temperature_2m) ? current.temperature_2m : null,
    isDay: Number.isFinite(current.is_day) ? current.is_day === 1 : null,
    timestamp: Date.now(),
  };
  if (cache) {
    const cachedResponse = Response.json(weather, {
      headers: { 'Cache-Control': `public, max-age=${WEATHER_CACHE_SECONDS}` },
    });
    context.waitUntil(cache.put(cacheKey.href, cachedResponse).catch(() => {}));
  }
  return { weather, cached: false };
}

export async function onRequestGet(context) {
  const location = context.request.cf;
  const name = location?.city || location?.region || null;
  const latitude = Number.parseFloat(location?.latitude);
  const longitude = Number.parseFloat(location?.longitude);
  let result = { weather: null, cached: false };

  if (Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180) {
    try {
      result = await getWeather(context, latitude, longitude);
    } catch {
      // 上游天气不可用时仍返回已经识别的地区。
    }
  }

  return Response.json(
    { name, ...result },
    {
      headers: { 'Cache-Control': 'private, no-store' },
    },
  );
}
