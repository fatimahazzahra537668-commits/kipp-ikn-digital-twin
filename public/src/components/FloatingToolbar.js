import { html } from "../ui.js";
import {
  CompassNeedleIcon,
  PlusIcon,
  MinusIcon,
  TiltIcon,
  OrbitIcon,
  RotateIcon,
  MaximizeIcon,
  CrosshairIcon,
} from "./Icons.js";
import { formatCompassBearing } from "../utils/geo.js";

export function FloatingToolbar({
  azimuthRad,
  autoOrbit,
  inspectMode,
  onSnapNorth,
  onZoomIn,
  onZoomOut,
  onToggleTilt,
  onToggleAutoOrbit,
  onToggleInspectMode,
  onResetCamera,
  onToggleFullscreen,
}) {
  return html`
    <div className="floating-toolbar" aria-label="Navigasi Peta 3D">
      <button
        className="compass-btn"
        onClick=${onSnapNorth}
        title=${`Arah Kamera: ${formatCompassBearing(azimuthRad)} — Klik untuk menghadap Utara`}
        aria-label="Kompas Arah Utara"
      >
        <${CompassNeedleIcon} azimuthRad=${azimuthRad} />
      </button>

      <div className="glass-panel tool-stack">
        <button className="tool-btn" onClick=${onZoomIn} title="Perbesar (Zoom In)">
          <${PlusIcon} />
        </button>
        <button className="tool-btn" onClick=${onZoomOut} title="Perkecil (Zoom Out)">
          <${MinusIcon} />
        </button>

        <div className="tool-sep" />

        <button
          className="tool-btn"
          onClick=${onToggleTilt}
          title="Ubah Sudut Kemiringan (Top-Down ↔ Oblique 3D)"
        >
          <${TiltIcon} />
        </button>
        <button
          className=${`tool-btn ${autoOrbit ? "active" : ""}`}
          onClick=${onToggleAutoOrbit}
          title="Putar Orbit Otomatis"
        >
          <${OrbitIcon} />
        </button>
        <button
          className=${`tool-btn ${inspectMode === "terrain" ? "active" : ""}`}
          onClick=${onToggleInspectMode}
          title=${inspectMode === "terrain"
            ? "Mode Probe Terrain Aktif (Klik terrain untuk cek elevasi & slope)"
            : "Mode Pilih Bangunan Aktif (Klik untuk pindah ke Mode Probe Terrain)"}
        >
          <${CrosshairIcon} />
        </button>

        <div className="tool-sep" />

        <button className="tool-btn" onClick=${onResetCamera} title="Reset Kamera ke Ikhtisar">
          <${RotateIcon} />
        </button>
        <button className="tool-btn" onClick=${onToggleFullscreen} title="Layar Penuh (Fullscreen)">
          <${MaximizeIcon} />
        </button>
      </div>
    </div>
  `;
}
