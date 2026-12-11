import { html } from "../ui.js";
import { XIcon } from "./Icons.js";

export function BuildingInfoPanel({ selected, sidebarCollapsed, onClose }) {
  if (!selected) return null;

  const isBuilding = selected.type === "building";
  const fmt = (v, dec = 2, suffix = "") =>
    v !== null && v !== undefined && !Number.isNaN(v) ? `${v.toFixed(dec)}${suffix}` : "N/A";

  const title = isBuilding
    ? selected.attrNama ||
      selected.nodeName ||
      (selected.featureIdx !== undefined
        ? `Bangunan KIPP #${selected.featureIdx}`
        : "Objek Bangunan 3D")
    : "Titik Probe Permukaan Terrain";

  return html`
    <section
      className=${`glass-panel info-panel ${sidebarCollapsed ? "sidebar-collapsed" : ""}`}
      aria-label="Informasi Objek Spasial"
    >
      <div className="info-head">
        <div>
          <div className="info-badge">
            ${isBuilding ? `MODEL 3D · ${selected.lod}` : "ANALISIS LOKASI · EPSG:32750"}
          </div>
          <div className="info-title">${title}</div>
        </div>
        <button className="icon-btn" onClick=${onClose} title="Tutup panel informasi">
          <${XIcon} />
        </button>
      </div>

      <div className="info-body">
        ${isBuilding
          ? html`
              <div className="kv-row">
                <span className="kv-key">ID Objek</span>
                <span className="kv-val" style=${{ color: "var(--cyan)" }}>
                  ${selected.attrId || `#${selected.featureIdx ?? 0}`}
                  ${selected.layerId !== null ? ` (Layer ${selected.layerId})` : ""}
                </span>
              </div>
              <div className="kv-row">
                <span className="kv-key">Nama</span>
                <span className="kv-val">
                  ${selected.attrNama || selected.modelLabel || selected.nodeName || "—"}
                </span>
              </div>
              <div className="kv-row">
                <span className="kv-key">Jenis / Sumber</span>
                <span className="kv-val" style=${{ color: "var(--teal)" }}>
                  ${selected.attrJenis || selected.modelLabel || selected.lod}
                </span>
              </div>
              <div className="kv-row">
                <span className="kv-key">Tinggi Model (GLB)</span>
                <span className="kv-val" style=${{ color: "var(--cyan)" }}>
                  ${fmt(selected.modelHeight, 2, " m")}
                </span>
              </div>
              <div className="kv-row">
                <span className="kv-key">Dimensi BBox Lokal</span>
                <span className="kv-val">
                  ${selected.footprintSpan
                    ? `${selected.footprintSpan[0].toFixed(1)} × ${selected.footprintSpan[1].toFixed(1)} m`
                    : "N/A"}
                </span>
              </div>
              <div className="kv-row">
                <span className="kv-key">Elevasi Dasar (DTM)</span>
                <span className="kv-val">${fmt(selected.dtmElev, 2, " m")}</span>
              </div>
              <div className="kv-row">
                <span className="kv-key">Elevasi Permukaan (DSM)</span>
                <span className="kv-val">${fmt(selected.dsmElev, 2, " m")}</span>
              </div>
              <div className="kv-row">
                <span className="kv-key">Kemiringan Lereng Tapak</span>
                <span className="kv-val">${fmt(selected.slopeDeg, 1, "°")}</span>
              </div>
              <div className="kv-row">
                <span className="kv-key">Koordinat UTM 50S</span>
                <span className="kv-val">
                  ${Math.round(selected.easting)} E, ${Math.round(selected.northing)} N
                </span>
              </div>
              <div className="kv-row">
                <span className="kv-key">Koordinat WGS 84</span>
                <span className="kv-val">
                  ${selected.lat.toFixed(6)}°, ${selected.lon.toFixed(6)}°
                </span>
              </div>
            `
          : html`
              <div className="kv-row">
                <span className="kv-key">Tutupan Lahan</span>
                <span className="kv-val" style=${{ color: "var(--teal)" }}>
                  ${selected.landCoverClass || "—"}
                </span>
              </div>
              <div className="kv-row">
                <span className="kv-key">Elevasi Tanah (DTM)</span>
                <span className="kv-val" style=${{ color: "var(--cyan)" }}>
                  ${fmt(selected.dtmElev, 2, " m")}
                </span>
              </div>
              <div className="kv-row">
                <span className="kv-key">Elevasi Permukaan (DSM)</span>
                <span className="kv-val">${fmt(selected.dsmElev, 2, " m")}</span>
              </div>
              <div className="kv-row">
                <span className="kv-key">Tinggi Objek (DSM − DTM)</span>
                <span className="kv-val">${fmt(selected.ndsmElev, 2, " m")}</span>
              </div>
              <div className="kv-row">
                <span className="kv-key">Kemiringan Lereng (Slope)</span>
                <span className="kv-val">
                  ${fmt(selected.slopeDeg, 2, "°")} · ${selected.slopeClass}
                </span>
              </div>
              <div className="kv-row">
                <span className="kv-key">Nilai Hillshade</span>
                <span className="kv-val">
                  ${selected.hillshade !== null ? Math.round(selected.hillshade) : "Di luar cakupan"}
                </span>
              </div>
              <div className="kv-row">
                <span className="kv-key">Koordinat UTM 50S</span>
                <span className="kv-val">
                  ${selected.easting.toFixed(2)} E, ${selected.northing.toFixed(2)} N
                </span>
              </div>
              <div className="kv-row">
                <span className="kv-key">Koordinat WGS 84</span>
                <span className="kv-val">
                  ${selected.lat.toFixed(6)}°, ${selected.lon.toFixed(6)}°
                </span>
              </div>
            `}
      </div>
    </section>
  `;
}
