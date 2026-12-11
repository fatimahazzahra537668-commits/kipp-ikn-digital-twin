import { html } from "../ui.js";
import { CubeIcon, SlidersIcon, TargetIcon, UsersIcon } from "./Icons.js";

export function Header({
  ready,
  activePreset,
  onFocusPreset,
  onOpenCalibration,
  onOpenAuthors,
  envCollapsed,
  onToggleEnv,
}) {
  return html`
    <header className="top-header">
      <div className="brand-group">
        <div className="brand-logo" aria-hidden="true">
          <${CubeIcon} size=${19} />
        </div>
        <div className="brand-titles">
          <div className="brand-main">KIPP IKN — GEO DIGITAL TWIN</div>
          <div className="brand-sub">3D GEOSPATIAL MONITORING SYSTEM</div>
        </div>
        <div className="header-divider" />
        <div className="region-pill">
          <span>Kawasan:</span>
          <strong>KIPP Ibu Kota Nusantara</strong>
          <span>·</span>
          <span className="mono" style=${{ color: "var(--cyan)" }}>EPSG:32750</span>
        </div>
      </div>

      <div className="header-actions">
        <div className="quick-nav" role="group" aria-label="Fokus Kamera Cepat">
          <button
            className=${`quick-nav-btn ${activePreset === "overview" ? "active" : ""}`}
            onClick=${() => onFocusPreset("overview")}
            title="Tampilan keseluruhan kawasan KIPP"
          >
            Ikhtisar
          </button>
          <button
            className=${`quick-nav-btn ${activePreset === "ikn" ? "active" : ""}`}
            onClick=${() => onFocusPreset("ikn")}
            title="Fokus ke Istana Negara / IKN"
          >
            Istana IKN
          </button>
          <button
            className=${`quick-nav-btn ${activePreset === "perumahan" ? "active" : ""}`}
            onClick=${() => onFocusPreset("perumahan")}
            title="Fokus ke Perumahan RTJM IKN"
          >
            Perumahan
          </button>
          <button
            className=${`quick-nav-btn ${activePreset === "masjid" ? "active" : ""}`}
            onClick=${() => onFocusPreset("masjid")}
            title="Fokus ke Masjid Negara IKN"
          >
            Masjid
          </button>
          <button
            className=${`quick-nav-btn ${activePreset === "gereja" ? "active" : ""}`}
            onClick=${() => onFocusPreset("gereja")}
            title="Fokus ke Gereja Katolik IKN"
          >
            Gereja
          </button>
        </div>

        <button className="header-btn" onClick=${onOpenCalibration} title="Kalibrasi parameter transformasi model GLB">
          <${SlidersIcon} size=${14} />
          <span>Kalibrasi GLB</span>
        </button>

        <button className="header-btn" onClick=${onToggleEnv} title="Tampilkan atau sembunyikan panel lingkungan">
          <${TargetIcon} size=${14} />
          <span>${envCollapsed ? "Buka Monitoring" : "Monitoring"}</span>
        </button>

        <button className="header-btn" onClick=${onOpenAuthors} title="Lihat daftar tim pengembang">
          <${UsersIcon} size=${14} />
          <span>Tim</span>
        </button>

        <div className=${`status-badge ${ready ? "" : "loading"}`}>
          <span className="pulse-dot" />
          <span>${ready ? "SISTEM AKTIF · 3D READY" : "MEMUAT DATASET"}</span>
        </div>
      </div>
    </header>
  `;
}
