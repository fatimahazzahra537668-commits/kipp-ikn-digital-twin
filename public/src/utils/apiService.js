/**
 * Independent REST API clients for Open-Meteo Weather, Open-Meteo Air Quality,
 * and optional backend-proxied TomTom Traffic API.
 */

export async function fetchWeather(lat, lon) {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(6)}&longitude=${lon.toFixed(6)}` +
    `&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,rain,weather_code,wind_speed_10m,wind_direction_10m,surface_pressure` +
    `&timezone=Asia%2FMakassar`;

  const resp = await fetch(url);
  if (!resp.ok) {
    throw new Error(`Open-Meteo Weather HTTP ${resp.status}`);
  }
  const json = await resp.json();
  if (!json.current) {
    throw new Error("Respons Open-Meteo Weather tidak lengkap.");
  }
  return {
    temperature: json.current.temperature_2m,
    apparentTemp: json.current.apparent_temperature,
    humidity: json.current.relative_humidity_2m,
    precipitation: json.current.precipitation,
    rain: json.current.rain,
    windSpeed: json.current.wind_speed_10m,
    windDirection: json.current.wind_direction_10m,
    pressure: json.current.surface_pressure,
    weatherCode: json.current.weather_code,
    time: json.current.time,
  };
}

export async function fetchAirQuality(lat, lon) {
  const url =
    `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat.toFixed(6)}&longitude=${lon.toFixed(6)}` +
    `&current=pm2_5,pm10,us_aqi,european_aqi,carbon_monoxide,nitrogen_dioxide,ozone` +
    `&timezone=Asia%2FMakassar`;

  const resp = await fetch(url);
  if (!resp.ok) {
    throw new Error(`Open-Meteo Air Quality HTTP ${resp.status}`);
  }
  const json = await resp.json();
  if (!json.current) {
    throw new Error("Respons Open-Meteo Air Quality tidak lengkap.");
  }
  return {
    pm25: json.current.pm2_5,
    pm10: json.current.pm10,
    usAqi: json.current.us_aqi,
    euAqi: json.current.european_aqi,
    co: json.current.carbon_monoxide,
    no2: json.current.nitrogen_dioxide,
    o3: json.current.ozone,
    time: json.current.time,
  };
}

export async function fetchServerConfig() {
  try {
    const resp = await fetch("/api/config");
    if (!resp.ok) return { tomtomConfigured: false };
    return await resp.json();
  } catch {
    return { tomtomConfigured: false };
  }
}

export async function fetchTraffic(lat, lon) {
  const resp = await fetch(`/api/traffic?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}`);
  const json = await resp.json();
  if (!resp.ok || json.error) {
    throw new Error(json.error || `TomTom Traffic HTTP ${resp.status}`);
  }
  const seg = json.data?.flowSegmentData;
  if (!seg) {
    throw new Error("Data segmen lalu lintas tidak tersedia di titik ini.");
  }
  return {
    currentSpeed: seg.currentSpeed,
    freeFlowSpeed: seg.freeFlowSpeed,
    confidence: seg.confidence,
    roadClosure: seg.roadClosure,
    frc: seg.frc,
  };
}
