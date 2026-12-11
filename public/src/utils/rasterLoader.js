/**
 * Browser-side GeoTIFF reader using GeoTIFF.js.
 * Loads web-optimized GeoTIFF rasters (Float32 / Uint8) and provides exact geospatial sampling.
 */

export async function loadGeoTiffLayer(url, metaEntry) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Gagal memuat ${url} (HTTP ${response.status})`);
  }
  const arrayBuffer = await response.arrayBuffer();
  const tiff = await window.GeoTIFF.fromArrayBuffer(arrayBuffer);
  const image = await tiff.getImage();
  const width = image.getWidth();
  const height = image.getHeight();
  const rasters = await image.readRasters({ interleave: false });
  const data = rasters[0];
  const bbox = image.getBoundingBox(); // [minX, minY, maxX, maxY] in EPSG:32750
  const nodata = image.getGDALNoData();

  return {
    width,
    height,
    data,
    bounds: bbox && bbox.length === 4 ? bbox : metaEntry.boundsUtm,
    nodata: nodata !== null && nodata !== undefined ? nodata : metaEntry.nodata,
  };
}

/**
 * Bilinear sampling at EPSG:32750 (easting, northing).
 * Returns null if outside bounds or inside NoData.
 */
export function sampleRasterBilinear(raster, easting, northing) {
  if (!raster) return null;
  const [minX, minY, maxX, maxY] = raster.bounds;
  if (easting < minX || easting > maxX || northing < minY || northing > maxY) {
    return null;
  }

  const u = ((easting - minX) / (maxX - minX)) * (raster.width - 1);
  const v = ((maxY - northing) / (maxY - minY)) * (raster.height - 1);

  const x0 = Math.floor(u);
  const y0 = Math.floor(v);
  const x1 = Math.min(raster.width - 1, x0 + 1);
  const y1 = Math.min(raster.height - 1, y0 + 1);
  const fx = u - x0;
  const fy = v - y0;

  const { data, width, nodata } = raster;
  const isValid = (val) => {
    if (!Number.isFinite(val)) return false;
    if (nodata !== null && nodata !== undefined) {
      if (Math.abs(val - nodata) < 1e-3) return false;
    }
    return val > -1000;
  };

  const v00 = data[y0 * width + x0];
  const v10 = data[y0 * width + x1];
  const v01 = data[y1 * width + x0];
  const v11 = data[y1 * width + x1];

  if (!isValid(v00) || !isValid(v10) || !isValid(v01) || !isValid(v11)) {
    // Fallback to nearest valid corner
    const candidates = [v00, v10, v01, v11].filter(isValid);
    return candidates.length ? candidates[0] : null;
  }

  const top = v00 * (1 - fx) + v10 * fx;
  const bot = v01 * (1 - fx) + v11 * fx;
  return top * (1 - fy) + bot * fy;
}

/**
 * Nearest-neighbor sampling for discrete categorical rasters (e.g. Land Cover classes).
 */
export function sampleRasterNearest(raster, easting, northing) {
  if (!raster) return null;
  const [minX, minY, maxX, maxY] = raster.bounds;
  if (easting < minX || easting > maxX || northing < minY || northing > maxY) {
    return null;
  }
  const col = Math.round(((easting - minX) / (maxX - minX)) * (raster.width - 1));
  const row = Math.round(((maxY - northing) / (maxY - minY)) * (raster.height - 1));
  const val = raster.data[row * raster.width + col];
  if (raster.nodata !== null && val === raster.nodata) return null;
  return val;
}

export const LAND_COVER_CLASSES = {
  1: { label: "Vegetasi", color: "#6ab260", rgb: [106, 178, 96] },
  2: { label: "Tubuh Air", color: "#6cacd6", rgb: [108, 172, 214] },
  3: { label: "Lahan Terbuka", color: "#daba7e", rgb: [218, 186, 126] },
  4: { label: "Lahan Terbangun", color: "#c0a080", rgb: [192, 160, 128] },
};

export function classifyLandCover(code) {
  return LAND_COVER_CLASSES[code]?.label || "Di luar cakupan";
}

export function buildLandCoverRgbaBuffer(lcRaster) {
  const { width, height, data } = lcRaster;
  const rgba = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const code = data[i];
    const p = i * 4;
    const cls = LAND_COVER_CLASSES[code];
    if (!cls) {
      rgba[p + 3] = 0;
    } else {
      rgba[p] = cls.rgb[0];
      rgba[p + 1] = cls.rgb[1];
      rgba[p + 2] = cls.rgb[2];
      rgba[p + 3] = 240;
    }
  }
  return rgba;
}

/**
 * Convert Slope degrees Float32 raster to RGBA buffer for GPU visualization.
 * Color ramp: 0 deg (emerald) -> 8 deg (lime) -> 18 deg (amber) -> 32 deg (orange) -> 55+ deg (crimson)
 */
export function buildSlopeRgbaBuffer(slopeRaster) {
  const { width, height, data, nodata } = slopeRaster;
  const rgba = new Uint8Array(width * height * 4);
  const stops = [
    [0, 16, 185, 129],   // #10b981
    [8, 132, 204, 22],   // #84cc16
    [18, 234, 179, 8],   // #eab308
    [32, 249, 115, 22],  // #f97316
    [55, 239, 68, 68],   // #ef4444
  ];

  for (let i = 0; i < width * height; i++) {
    const val = data[i];
    const p = i * 4;
    if (!Number.isFinite(val) || (nodata !== null && Math.abs(val - nodata) < 1e-3) || val < 0) {
      rgba[p + 3] = 0;
      continue;
    }
    const clamped = Math.max(0, Math.min(60, val));
    let r = stops[stops.length - 1][1];
    let g = stops[stops.length - 1][2];
    let b = stops[stops.length - 1][3];
    for (let s = 0; s < stops.length - 1; s++) {
      if (clamped >= stops[s][0] && clamped <= stops[s + 1][0]) {
        const t = (clamped - stops[s][0]) / (stops[s + 1][0] - stops[s][0]);
        r = Math.round(stops[s][1] + (stops[s + 1][1] - stops[s][1]) * t);
        g = Math.round(stops[s][2] + (stops[s + 1][2] - stops[s][2]) * t);
        b = Math.round(stops[s][3] + (stops[s + 1][3] - stops[s][3]) * t);
        break;
      }
    }
    rgba[p] = r;
    rgba[p + 1] = g;
    rgba[p + 2] = b;
    rgba[p + 3] = 235;
  }
  return rgba;
}

/**
 * Convert Hillshade uint8 raster to RGBA buffer (transparent where nodata == 0).
 */
export function buildHillshadeRgbaBuffer(hillRaster) {
  const { width, height, data } = hillRaster;
  const rgba = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const val = data[i];
    const p = i * 4;
    if (val === 0) {
      rgba[p + 3] = 0;
    } else {
      rgba[p] = val;
      rgba[p + 1] = val;
      rgba[p + 2] = val;
      rgba[p + 3] = 255;
    }
  }
  return rgba;
}
