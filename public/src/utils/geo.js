/**
 * Geospatial coordinate & terrain classification utilities using Proj4js.
 */

const UTM50S_PROJ = "+proj=utm +zone=50 +south +datum=WGS84 +units=m +no_defs +type=crs";
const WGS84_PROJ = "EPSG:4326";

if (typeof window !== "undefined" && window.proj4) {
  window.proj4.defs("EPSG:32750", UTM50S_PROJ);
}

export function utm50sToWgs84(easting, northing) {
  if (!window.proj4) return [0, 0];
  return window.proj4("EPSG:32750", WGS84_PROJ, [easting, northing]);
}

export function wgs84ToUtm50s(lon, lat) {
  if (!window.proj4) return [0, 0];
  return window.proj4(WGS84_PROJ, "EPSG:32750", [lon, lat]);
}

/**
 * Scene coordinates (Three.js Y-up meters):
 *   +X = Easting - originEasting
 *   +Z = originNorthing - Northing  (so -Z is North)
 *   +Y = elevation * verticalExaggeration
 */
export function utmToScene(easting, northing, sceneOriginUtm) {
  return {
    x: easting - sceneOriginUtm[0],
    z: sceneOriginUtm[1] - northing,
  };
}

export function sceneToUtm(x, z, sceneOriginUtm) {
  return {
    easting: sceneOriginUtm[0] + x,
    northing: sceneOriginUtm[1] - z,
  };
}

export function classifySlope(deg) {
  if (deg === null || deg === undefined || Number.isNaN(deg)) return "—";
  if (deg < 2) return "Datar (0°–2°)";
  if (deg < 8) return "Landai (2°–8°)";
  if (deg < 15) return "Agak Curam (8°–15°)";
  if (deg < 30) return "Curam (15°–30°)";
  return "Sangat Curam (>30°)";
}

export function describeWeatherCode(code) {
  const map = {
    0: "Cerah",
    1: "Cerah Berawan",
    2: "Berawan Sebagian",
    3: "Mendung",
    45: "Berkabut",
    48: "Kabut Beku",
    51: "Gerimis Ringan",
    53: "Gerimis Sedang",
    55: "Gerimis Lebat",
    61: "Hujan Ringan",
    63: "Hujan Sedang",
    65: "Hujan Lebat",
    80: "Hujan Lokal Ringan",
    81: "Hujan Lokal Sedang",
    82: "Hujan Lokal Deras",
    95: "Badai Petir",
    96: "Badai Petir & Hujan Es",
    99: "Badai Petir Kuat",
  };
  return map[code] ?? `Kode ${code}`;
}

export function classifyAqi(aqi) {
  if (aqi == null) return { label: "N/A", cls: "aqi-mod" };
  if (aqi <= 50) return { label: "Baik", cls: "aqi-good" };
  if (aqi <= 100) return { label: "Sedang", cls: "aqi-mod" };
  return { label: "Tidak Sehat", cls: "aqi-poor" };
}

export function formatCompassBearing(azimuthRad) {
  let deg = ((azimuthRad * 180) / Math.PI) % 360;
  if (deg < 0) deg += 360;
  const dirs = ["U", "TL", "T", "TG", "S", "BD", "B", "BL"];
  const idx = Math.round(deg / 45) % 8;
  return `${Math.round(deg)}° ${dirs[idx]}`;
}
