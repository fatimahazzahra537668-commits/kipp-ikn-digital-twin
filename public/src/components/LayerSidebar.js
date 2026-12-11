import { html } from "../ui.js";
import {
  LayersIcon,
  MapIcon,
  MountainIcon,
  SunIcon,
  BuildingIcon,
  ChevronIcon,
  RotateIcon,
  TargetIcon,
  UsersIcon,
} from "./Icons.js";
import { LAND_COVER_CLASSES } from "../utils/rasterLoader.js";

export function LayerSidebar({
  collapsed,
  onToggleCollapse,
  state,
  lodLoading,
  onUpdateState,
  onResetLayers,
  onResetView,
  onFocusLandmark,
  metadata,
}) {
  const dtmMeta = metadata?.rasters?.dtm;
  const dsmMeta = metadata?.rasters?.dsm;
  const lcStats = metadata?.rasters?.landcover?.stats;

  return html`
    <div className=${`sidebar-wrapper ${collapsed ? "collapsed" : ""}`}>
      <aside className="glass-panel sidebar-panel" aria-label="Panel Kontrol Layer">
        <div className="sidebar-header">
          <div className="sidebar-title">
            <${LayersIcon} size=${15} />
            <span>Kontrol Layer & Model</span>
          </div>
          <span className="mono" style=${{ fontSize: "10px", color: "var(--text-muted)" }}>
            6 Raster · 10 GLB
          </span>
        </div>

        <div className="sidebar-scroll">
          <!-- BASE MAP -->
          <section className="layer-group">
            <div className="group-label">
              <span>BASE MAP</span>
              <span className="mono">orthofoto.tif</span>
            </div>
            <div className=${`layer-card ${state.orthoVisible ? "active" : ""}`}>
              <div className="layer-row">
                <div className="layer-meta">
                  <div className="layer-icon"><${MapIcon} /></div>
                  <div>
                    <div className="layer-name">Orthofoto KIPP</div>
                    <div className="layer-sub">Resolusi asal 0.051 m · Mosaic WebP</div>
                  </div>
                </div>
                <label className="switch">
                  <input
                    type="checkbox"
                    checked=${state.orthoVisible}
                    onChange=${(e) => onUpdateState({ orthoVisible: e.target.checked })}
                  />
                  <span className="switch-track" />
                </label>
              </div>
              ${state.orthoVisible &&
              html`
                <div className="slider-row">
                  <div className="slider-header">
                    <span>Opasitas Orthofoto</span>
                    <span>${Math.round(state.orthoOpacity * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    className="cyber-range"
                    min="0.1"
                    max="1"
                    step="0.02"
                    value=${state.orthoOpacity}
                    onInput=${(e) => onUpdateState({ orthoOpacity: parseFloat(e.target.value) })}
                  />
                </div>
              `}
            </div>
          </section>

          <!-- TERRAIN -->
          <section className="layer-group">
            <div className="group-label">
              <span>TERRAIN & PERMUKAAN</span>
              <span className="mono">DTM / DSM</span>
            </div>
            <div className=${`layer-card ${state.terrain3D ? "active" : ""}`}>
              <div className="layer-row">
                <div className="layer-meta">
                  <div className="layer-icon"><${MountainIcon} /></div>
                  <div>
                    <div className="layer-name">Terrain 3D</div>
                    <div className="layer-sub">
                      ${dtmMeta
                        ? `Elevasi ${dtmMeta.min.toFixed(1)}–${dtmMeta.max.toFixed(1)} m`
                        : "Topografi KIPP"}
                    </div>
                  </div>
                </div>
                <label className="switch">
                  <input
                    type="checkbox"
                    checked=${state.terrain3D}
                    onChange=${(e) => onUpdateState({ terrain3D: e.target.checked })}
                  />
                  <span className="switch-track" />
                </label>
              </div>

              <div className="segmented" role="group" aria-label="Sumber Elevasi Terrain">
                <button
                  className=${`seg-btn ${state.surfaceMode === "dtm" ? "active" : ""}`}
                  onClick=${() => onUpdateState({ surfaceMode: "dtm" })}
                  title="Digital Terrain Model (permukaan tanah)"
                >
                  DTM
                </button>
                <button
                  className=${`seg-btn ${state.surfaceMode === "dsm" ? "active" : ""}`}
                  onClick=${() => onUpdateState({ surfaceMode: "dsm" })}
                  title="Digital Surface Model (permukaan + kanopi/bangunan)"
                >
                  DSM
                </button>
                <button
                  className=${`seg-btn ${state.surfaceMode === "ndsm" ? "active" : ""}`}
                  onClick=${() => onUpdateState({ surfaceMode: "ndsm" })}
                  title="Perbandingan DSM − DTM (Tinggi objek permukaan)"
                >
                  DSM−DTM
                </button>
              </div>

              <div className="layer-sub" style=${{ fontSize: "10.5px" }}>
                ${state.surfaceMode === "dtm" &&
                `Aktif: dtm.tif (${dtmMeta ? `${dtmMeta.min.toFixed(1)}–${dtmMeta.max.toFixed(1)} m` : "—"})`}
                ${state.surfaceMode === "dsm" &&
                `Aktif: dsm.tif (${dsmMeta ? `${dsmMeta.min.toFixed(1)}–${dsmMeta.max.toFixed(1)} m` : "—"})`}
                ${state.surfaceMode === "ndsm" &&
                "Mode Perbandingan: Heatmap selisih tinggi DSM − DTM di atas DTM"}
              </div>

              ${state.terrain3D &&
              html`
                <div className="slider-row">
                  <div className="slider-header">
                    <span>Eksagerasi Vertikal</span>
                    <span>${state.verticalExaggeration.toFixed(1)}×</span>
                  </div>
                  <input
                    type="range"
                    className="cyber-range"
                    min="1.0"
                    max="4.0"
                    step="0.1"
                    value=${state.verticalExaggeration}
                    onInput=${(e) =>
                      onUpdateState({ verticalExaggeration: parseFloat(e.target.value) })}
                  />
                </div>
              `}
            </div>
          </section>

          <!-- ANALISIS PERMUKAAN -->
          <section className="layer-group">
            <div className="group-label">
              <span>ANALISIS PERMUKAAN</span>
              <span className="mono">0.5 m → 2.0 m</span>
            </div>

            <div className=${`layer-card ${state.hillshadeVisible ? "active" : ""}`}>
              <div className="layer-row">
                <div className="layer-meta">
                  <div className="layer-icon"><${SunIcon} /></div>
                  <div>
                    <div className="layer-name">Hillshade</div>
                    <div className="layer-sub">Hillshade_05m_filled.tif</div>
                  </div>
                </div>
                <label className="switch">
                  <input
                    type="checkbox"
                    checked=${state.hillshadeVisible}
                    onChange=${(e) => onUpdateState({ hillshadeVisible: e.target.checked })}
                  />
                  <span className="switch-track" />
                </label>
              </div>
              ${state.hillshadeVisible &&
              html`
                <div className="slider-row">
                  <div className="slider-header">
                    <span>Intensitas / Opasitas</span>
                    <span>${Math.round(state.hillshadeOpacity * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    className="cyber-range"
                    min="0.1"
                    max="1"
                    step="0.02"
                    value=${state.hillshadeOpacity}
                    onInput=${(e) =>
                      onUpdateState({ hillshadeOpacity: parseFloat(e.target.value) })}
                  />
                </div>
              `}
            </div>

            <div className=${`layer-card ${state.slopeVisible ? "active" : ""}`}>
              <div className="layer-row">
                <div className="layer-meta">
                  <div className="layer-icon"><${MountainIcon} /></div>
                  <div>
                    <div className="layer-name">Slope (Kemiringan Lereng)</div>
                    <div className="layer-sub">Slope_deg_05m_filled.tif</div>
                  </div>
                </div>
                <label className="switch">
                  <input
                    type="checkbox"
                    checked=${state.slopeVisible}
                    onChange=${(e) => onUpdateState({ slopeVisible: e.target.checked })}
                  />
                  <span className="switch-track" />
                </label>
              </div>
              ${state.slopeVisible &&
              html`
                <div className="slider-row">
                  <div className="slider-header">
                    <span>Opasitas Slope</span>
                    <span>${Math.round(state.slopeOpacity * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    className="cyber-range"
                    min="0.1"
                    max="1"
                    step="0.02"
                    value=${state.slopeOpacity}
                    onInput=${(e) => onUpdateState({ slopeOpacity: parseFloat(e.target.value) })}
                  />
                  <div className="slope-legend">
                    <div className="slope-bar" />
                    <div className="slope-ticks">
                      <span>0° Datar</span>
                      <span>15°</span>
                      <span>30°</span>
                      <span>55°+ Curam</span>
                    </div>
                  </div>
                </div>
              `}
            </div>

            <div className=${`layer-card ${state.landCoverVisible ? "active" : ""}`}>
              <div className="layer-row">
                <div className="layer-meta">
                  <div className="layer-icon"><${MapIcon} /></div>
                  <div>
                    <div className="layer-name">Tutupan Lahan</div>
                    <div className="layer-sub">4 Kelas (Ortho + nDSM + Slope)</div>
                  </div>
                </div>
                <label className="switch">
                  <input
                    type="checkbox"
                    checked=${state.landCoverVisible}
                    onChange=${(e) => onUpdateState({ landCoverVisible: e.target.checked })}
                  />
                  <span className="switch-track" />
                </label>
              </div>
              ${state.landCoverVisible &&
              html`
                <div className="slider-row">
                  <div className="slider-header">
                    <span>Opasitas Tutupan Lahan</span>
                    <span>${Math.round(state.landCoverOpacity * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    className="cyber-range"
                    min="0.1"
                    max="1"
                    step="0.02"
                    value=${state.landCoverOpacity}
                    onInput=${(e) =>
                      onUpdateState({ landCoverOpacity: parseFloat(e.target.value) })}
                  />
                  <div className="lc-legend">
                    ${[
                      [1, lcStats?.vegetasiPct],
                      [2, lcStats?.tubuhAirPct],
                      [3, lcStats?.lahanTerbukaPct],
                      [4, lcStats?.lahanTerbangunPct],
                    ].map(
                      ([code, pct]) => html`
                        <div className="lc-item" key=${code}>
                          <div className="lc-left">
                            <span
                              className="lc-swatch"
                              style=${{ background: LAND_COVER_CLASSES[code].color }}
                            />
                            <span>${LAND_COVER_CLASSES[code].label}</span>
                          </div>
                          ${pct !== undefined && html`<span className="lc-pct">${pct}%</span>`}
                        </div>
                      `
                    )}
                  </div>
                </div>
              `}
            </div>

            <div className="layer-card">
              <div className="layer-row" style=${{ justifyContent: "space-between" }}>
                <span style=${{ fontSize: "11.5px", color: "var(--text-secondary)" }}>
                  Garis Kontur Elevasi (5 m)
                </span>
                <label className="switch">
                  <input
                    type="checkbox"
                    checked=${state.contourVisible}
                    onChange=${(e) => onUpdateState({ contourVisible: e.target.checked })}
                  />
                  <span className="switch-track" />
                </label>
              </div>
              ${(state.hillshadeVisible || state.slopeVisible) &&
              html`
                <div className="slider-row">
                  <div className="slider-header">
                    <span>Urutan Layer Analisis</span>
                    <span>${state.layerOrder === 0 ? "Slope di Atas" : "Hillshade di Atas"}</span>
                  </div>
                  <button
                    className="btn-ghost"
                    onClick=${() => onUpdateState({ layerOrder: state.layerOrder === 0 ? 1 : 0 })}
                  >
                    Tukar Urutan Hillshade ↔ Slope
                  </button>
                </div>
              `}
            </div>
          </section>

          <!-- MODEL 3D BANGUNAN -->
          <section className="layer-group">
            <div className="group-label">
              <span>MODEL 3D BANGUNAN</span>
              <span className="mono">${state.activeLod}</span>
            </div>
            <div className=${`layer-card ${state.buildingsVisible ? "active" : ""}`}>
              <div className="layer-row">
                <div className="layer-meta">
                  <div className="layer-icon"><${BuildingIcon} /></div>
                  <div>
                    <div className="layer-name">Tampilkan Model Bangunan</div>
                    <div className="layer-sub">
                      ${lodLoading
                        ? `Memuat model ${state.activeLod}...`
                        : state.activeLod === "LOD1"
                        ? "lod1.glb + iknaja.glb (82 fitur)"
                        : "4 model (Istana, Masjid, Gereja, Perumahan)"}
                    </div>
                  </div>
                </div>
                <label className="switch">
                  <input
                    type="checkbox"
                    checked=${state.buildingsVisible}
                    onChange=${(e) => onUpdateState({ buildingsVisible: e.target.checked })}
                  />
                  <span className="switch-track" />
                </label>
              </div>

              <div className="segmented" role="group" aria-label="Pilih Tingkat Detail LOD">
                ${["LOD1", "LOD2", "LOD3"].map(
                  (lod) => html`
                    <button
                      key=${lod}
                      className=${`seg-btn ${state.activeLod === lod ? "active" : ""}`}
                      onClick=${() => onUpdateState({ activeLod: lod, buildingsVisible: true })}
                    >
                      ${lod.replace("LOD", "LOD ")}
                    </button>
                  `
                )}
              </div>

              ${state.activeLod !== "LOD1" &&
              html`
                <div style=${{ display: "flex", flexWrap: "wrap", gap: "5px" }}>
                  <button
                    className="btn-ghost"
                    style=${{ flex: "1 1 46%", padding: "5px 6px", fontSize: "11px" }}
                    onClick=${() => onFocusLandmark("ikn")}
                  >
                    Istana IKN
                  </button>
                  <button
                    className="btn-ghost"
                    style=${{ flex: "1 1 46%", padding: "5px 6px", fontSize: "11px" }}
                    onClick=${() => onFocusLandmark("masjid")}
                  >
                    Masjid
                  </button>
                  <button
                    className="btn-ghost"
                    style=${{ flex: "1 1 46%", padding: "5px 6px", fontSize: "11px" }}
                    onClick=${() => onFocusLandmark("gereja")}
                  >
                    Gereja
                  </button>
                  <button
                    className="btn-ghost"
                    style=${{ flex: "1 1 46%", padding: "5px 6px", fontSize: "11px" }}
                    onClick=${() => onFocusLandmark("perumahan")}
                  >
                    Perumahan
                  </button>
                </div>
              `}
            </div>
          </section>

          <!-- RESET -->
          <div className="btn-row">
            <button className="btn-ghost" onClick=${onResetLayers}>
              <${RotateIcon} size=${13} />
              <span>Reset Layer</span>
            </button>
            <button className="btn-ghost" onClick=${onResetView}>
              <${TargetIcon} size=${13} />
              <span>Tampilan Awal</span>
            </button>
          </div>

          <!-- TIM PENGEMBANG / AUTHORS -->
          <section className="layer-group">
            <div className="group-label">
              <span>TIM PENGEMBANG</span>
              <span className="mono">4 Authors</span>
            </div>
            <div className="layer-card">
              <div className="layer-row" style=${{ marginBottom: "2px" }}>
                <div className="layer-meta">
                  <div className="layer-icon"><${UsersIcon} /></div>
                  <div>
                    <div className="layer-name">Authors · KIPP IKN Twin</div>
                    <div className="layer-sub">Kembaran Digital 3D WebGIS</div>
                  </div>
                </div>
              </div>
              <div className="authors-list">
                ${[
                  { name: "Raja Nur Anaya", nim: "24/535122/TK/59340" },
                  { name: "Fatimah Azzahra", nim: "24/537668/TK/59612" },
                  { name: "Thalita Al Farah M", nim: "24/542348/TK/60218" },
                  { name: "Nayla Syaakira Yusuf", nim: "24/544035/TK/60470" },
                ].map(
                  (a) => html`
                    <div className="author-pill" key=${a.nim}>
                      <div className="author-name-wrap">
                        <span className="author-dot" />
                        <span>${a.name}</span>
                      </div>
                      <span className="author-nim">${a.nim}</span>
                    </div>
                  `
                )}
              </div>
            </div>
          </section>
        </div>
      </aside>

      <button
        className="sidebar-collapse-btn"
        onClick=${onToggleCollapse}
        title=${collapsed ? "Buka Panel Layer" : "Tutup Panel Layer"}
        aria-label=${collapsed ? "Buka Panel Layer" : "Tutup Panel Layer"}
      >
        <${ChevronIcon} dir=${collapsed ? "right" : "left"} />
      </button>
    </div>
  `;
}
