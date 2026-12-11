import { React, ReactDOM, html } from "./ui.js";
import { DigitalTwinEngine } from "./three/DigitalTwinEngine.js";
import { loadGeoTiffLayer, LAND_COVER_CLASSES } from "./utils/rasterLoader.js";
import {
  fetchWeather,
  fetchAirQuality,
  fetchServerConfig,
  fetchTraffic,
} from "./utils/apiService.js";
import { Header } from "./components/Header.js";
import { LayerSidebar } from "./components/LayerSidebar.js";
import { FloatingToolbar } from "./components/FloatingToolbar.js";
import { BuildingInfoPanel } from "./components/BuildingInfoPanel.js";
import { EnvironmentPanel } from "./components/EnvironmentPanel.js";
import { CalibrationModal } from "./components/CalibrationModal.js";
import { StatusBar } from "./components/StatusBar.js";
import { UsersIcon, XIcon } from "./components/Icons.js";

const AUTHORS = [
  { name: "Raja Nur Anaya", nim: "24/535122/TK/59340" },
  { name: "Fatimah Azzahra", nim: "24/537668/TK/59612" },
  { name: "Thalita Al Farah M", nim: "24/542348/TK/60218" },
  { name: "Nayla Syaakira Yusuf", nim: "24/544035/TK/60470" },
];

const INITIAL_LAYER_STATE = {
  orthoVisible: true,
  orthoOpacity: 1.0,
  terrain3D: true,
  surfaceMode: "dtm",
  verticalExaggeration: 1.5,
  hillshadeVisible: false,
  hillshadeOpacity: 0.75,
  slopeVisible: false,
  slopeOpacity: 0.68,
  landCoverVisible: false,
  landCoverOpacity: 0.72,
  layerOrder: 0,
  contourVisible: false,
  buildingsVisible: true,
  activeLod: "LOD1",
  inspectMode: "building",
  autoOrbit: false,
};

const REFRESH_INTERVAL_SEC = 300; // 5 menit

function App() {
  const canvasRef = React.useRef(null);
  const engineRef = React.useRef(null);

  const [loadProgress, setLoadProgress] = React.useState(5);
  const [loadText, setLoadText] = React.useState("Memuat metadata geospasial KIPP IKN...");
  const [ready, setReady] = React.useState(false);
  const [fatalError, setFatalError] = React.useState(null);

  const [metadata, setMetadata] = React.useState(null);
  const [defaultCalib, setDefaultCalib] = React.useState(null);
  const [calibration, setCalibration] = React.useState(null);
  const [calibOpen, setCalibOpen] = React.useState(false);
  const [authorsOpen, setAuthorsOpen] = React.useState(false);

  const [layerState, setLayerState] = React.useState(INITIAL_LAYER_STATE);
  const [lodLoading, setLodLoading] = React.useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = React.useState(false);
  const [envCollapsed, setEnvCollapsed] = React.useState(false);
  const [activePreset, setActivePreset] = React.useState("overview");

  const [cursor, setCursor] = React.useState(null);
  const [selected, setSelected] = React.useState(null);
  const [cameraMetrics, setCameraMetrics] = React.useState({
    azimuthRad: 0,
    scaleMeters: 200,
    scalePx: 90,
  });

  // Independent API Monitoring states
  const [tomtomConfigured, setTomtomConfigured] = React.useState(false);
  const [weatherState, setWeatherState] = React.useState({
    loading: true,
    data: null,
    error: null,
  });
  const [airState, setAirState] = React.useState({
    loading: true,
    data: null,
    error: null,
  });
  const [trafficState, setTrafficState] = React.useState({
    loading: false,
    data: null,
    error: null,
  });
  const [lastUpdated, setLastUpdated] = React.useState(null);
  const [nextRefreshSec, setNextRefreshSec] = React.useState(REFRESH_INTERVAL_SEC);

  // Boot 3D Digital Twin
  React.useEffect(() => {
    let cancelled = false;

    async function boot() {
      try {
        const [metaResp, calResp, attrResp, srvCfg] = await Promise.all([
          fetch("/data/metadata.json"),
          fetch("/data/calibration.json"),
          fetch("/data/lod1_attributes.json").catch(() => null),
          fetchServerConfig(),
        ]);
        const meta = await metaResp.json();
        const cal = await calResp.json();
        const lod1Attrs = attrResp && attrResp.ok ? await attrResp.json() : { features: {} };
        if (cancelled) return;

        // Restore saved calibration overrides from localStorage if any
        const savedCalRaw = localStorage.getItem("kipp_ikn_calibration_v3");
        let activeCal = JSON.parse(JSON.stringify(cal));
        if (savedCalRaw) {
          try {
            const parsed = JSON.parse(savedCalRaw);
            if (parsed?.lods?.LOD1 && parsed?.lods?.LOD2 && parsed?.lods?.LOD3) {
              activeCal = parsed;
            }
          } catch {}
        }

        setMetadata(meta);
        setDefaultCalib(cal);
        setCalibration(activeCal);
        setTomtomConfigured(Boolean(srvCfg?.tomtomConfigured));

        setLoadProgress(18);
        setLoadText("Membaca raster GeoTIFF DTM & DSM via GeoTIFF.js...");
        const dtmRaster = await loadGeoTiffLayer(`/${meta.rasters.dtm.file}`, meta.rasters.dtm);
        if (cancelled) return;
        setLoadProgress(36);
        const dsmRaster = await loadGeoTiffLayer(`/${meta.rasters.dsm.file}`, meta.rasters.dsm);
        if (cancelled) return;

        setLoadProgress(52);
        setLoadText("Membaca layer Hillshade, Slope & Tutupan Lahan GeoTIFF...");
        const [hillRaster, slopeRaster, lcRaster] = await Promise.all([
          loadGeoTiffLayer(`/${meta.rasters.hillshade.file}`, meta.rasters.hillshade),
          loadGeoTiffLayer(`/${meta.rasters.slope.file}`, meta.rasters.slope),
          meta.rasters.landcover
            ? loadGeoTiffLayer(`/${meta.rasters.landcover.file}`, meta.rasters.landcover)
            : Promise.resolve(null),
        ]);
        if (cancelled) return;

        const engine = new DigitalTwinEngine(canvasRef.current, {
          onCursorMove: (info) => setCursor(info),
          onSelectObject: (obj) => setSelected(obj),
          onCameraChange: (metrics) => setCameraMetrics(metrics),
        });
        engineRef.current = engine;

        await engine.init(
          meta,
          activeCal,
          {
            dtm: dtmRaster,
            dsm: dsmRaster,
            hillshade: hillRaster,
            slope: slopeRaster,
            landcover: lcRaster,
          },
          lod1Attrs,
          (pct, msg) => {
            if (!cancelled) {
              setLoadProgress(pct);
              setLoadText(msg);
            }
          }
        );

        if (!cancelled) setReady(true);
      } catch (err) {
        console.error(err);
        if (!cancelled) setFatalError(err.message || "Gagal menginisialisasi Digital Twin.");
      }
    }

    boot();
    return () => {
      cancelled = true;
      engineRef.current?.dispose();
    };
  }, []);

  // Independent API polling using EPSG:4326 center from metadata
  const refreshApis = React.useCallback(async () => {
    if (!metadata?.areaCenterWgs84) return;
    const [lon, lat] = metadata.areaCenterWgs84;

    setWeatherState((s) => ({ ...s, loading: true, error: null }));
    setAirState((s) => ({ ...s, loading: true, error: null }));

    fetchWeather(lat, lon)
      .then((data) => setWeatherState({ loading: false, data, error: null }))
      .catch((err) =>
        setWeatherState((s) => ({ loading: false, data: s.data, error: err.message }))
      );

    fetchAirQuality(lat, lon)
      .then((data) => setAirState({ loading: false, data, error: null }))
      .catch((err) =>
        setAirState((s) => ({ loading: false, data: s.data, error: err.message }))
      );

    if (tomtomConfigured) {
      setTrafficState((s) => ({ ...s, loading: true, error: null }));
      fetchTraffic(lat, lon)
        .then((data) => setTrafficState({ loading: false, data, error: null }))
        .catch((err) =>
          setTrafficState((s) => ({ loading: false, data: s.data, error: err.message }))
        );
    }

    const now = new Date();
    setLastUpdated(
      now.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit" })
    );
    setNextRefreshSec(REFRESH_INTERVAL_SEC);
  }, [metadata, tomtomConfigured]);

  React.useEffect(() => {
    if (!metadata) return;
    refreshApis();
    const timer = setInterval(() => {
      setNextRefreshSec((prev) => {
        if (prev <= 1) {
          refreshApis();
          return REFRESH_INTERVAL_SEC;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [metadata, refreshApis]);

  const updateLayers = React.useCallback(async (patch) => {
    setLayerState((prev) => ({ ...prev, ...patch }));
    if (patch.activeLod !== undefined) {
      setSelected(null);
      setLodLoading(true);
    }
    try {
      await engineRef.current?.updateState(patch);
    } finally {
      if (patch.activeLod !== undefined) setLodLoading(false);
    }
  }, []);

  const handleResetLayers = () => {
    updateLayers(INITIAL_LAYER_STATE);
    engineRef.current?.clearSelection();
    setSelected(null);
  };

  const handleFocusPreset = (preset) => {
    setActivePreset(preset);
    engineRef.current?.focusLandmark(preset);
  };

  const handleCalibChange = (lodKey, modelId, params) => {
    if (!engineRef.current) return;
    const updated = engineRef.current.updateCalibrationModel(lodKey, modelId, params);
    const cloned = JSON.parse(JSON.stringify(updated));
    setCalibration(cloned);
    localStorage.setItem("kipp_ikn_calibration_v3", JSON.stringify(cloned));
  };

  const handleResetCalib = (def) => {
    if (!def || !engineRef.current) return;
    localStorage.removeItem("kipp_ikn_calibration_v3");
    const fresh = JSON.parse(JSON.stringify(def));
    for (const k of ["LOD1", "LOD2", "LOD3"]) {
      for (const cfg of fresh.lods[k] || []) {
        engineRef.current.updateCalibrationModel(k, cfg.id, cfg);
      }
    }
    setCalibration(fresh);
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.();
    } else {
      document.exitFullscreen?.();
    }
  };

  return html`
    <div className="app-shell">
      <${Header}
        ready=${ready}
        activePreset=${activePreset}
        onFocusPreset=${handleFocusPreset}
        onOpenCalibration=${() => setCalibOpen(true)}
        onOpenAuthors=${() => setAuthorsOpen(true)}
        envCollapsed=${envCollapsed}
        onToggleEnv=${() => setEnvCollapsed((v) => !v)}
      />

      <main className="workspace">
        <div
          ref=${canvasRef}
          className=${`canvas-container ${layerState.inspectMode === "terrain" ? "inspect-cursor" : ""}`}
        />

        ${!ready &&
        html`
          <div className="loading-overlay">
            <div className="loader-ring" />
            <div className="display-font" style=${{ fontSize: "15px", fontWeight: 600 }}>
              KIPP IKN — GEO DIGITAL TWIN
            </div>
            <div style=${{ fontSize: "12px", color: fatalError ? "var(--danger)" : "var(--text-secondary)" }}>
              ${fatalError || loadText}
            </div>
            ${!fatalError &&
            html`
              <div className="loader-bar-bg">
                <div className="loader-bar-fill" style=${{ width: `${loadProgress}%` }} />
              </div>
            `}
          </div>
        `}

        <${LayerSidebar}
          collapsed=${sidebarCollapsed}
          onToggleCollapse=${() => setSidebarCollapsed((v) => !v)}
          state=${layerState}
          lodLoading=${lodLoading}
          onUpdateState=${updateLayers}
          onResetLayers=${handleResetLayers}
          onResetView=${() => handleFocusPreset("overview")}
          onFocusLandmark=${handleFocusPreset}
          metadata=${metadata}
        />

        <${EnvironmentPanel}
          collapsed=${envCollapsed}
          onClose=${() => setEnvCollapsed(true)}
          weatherState=${weatherState}
          airState=${airState}
          trafficState=${trafficState}
          tomtomConfigured=${tomtomConfigured}
          lastUpdated=${lastUpdated}
          nextRefreshSec=${nextRefreshSec}
          onRefresh=${refreshApis}
          coordsWgs84=${metadata?.areaCenterWgs84}
        />

        <${FloatingToolbar}
          azimuthRad=${cameraMetrics.azimuthRad}
          autoOrbit=${layerState.autoOrbit}
          inspectMode=${layerState.inspectMode}
          onSnapNorth=${() => engineRef.current?.snapNorth()}
          onZoomIn=${() => engineRef.current?.zoomStep(0.75)}
          onZoomOut=${() => engineRef.current?.zoomStep(1.33)}
          onToggleTilt=${() => engineRef.current?.toggleTilt()}
          onToggleAutoOrbit=${() => updateLayers({ autoOrbit: !layerState.autoOrbit })}
          onToggleInspectMode=${() =>
            updateLayers({
              inspectMode: layerState.inspectMode === "building" ? "terrain" : "building",
            })
          }
          onResetCamera=${() => handleFocusPreset("overview")}
          onToggleFullscreen=${toggleFullscreen}
        />

        ${layerState.landCoverVisible &&
        html`
          <div className=${`glass-panel map-legend-chip ${sidebarCollapsed ? "sidebar-collapsed" : ""}`}>
            <div style=${{ fontSize: "10.5px", fontWeight: 700, letterSpacing: "0.1em", color: "var(--cyan)", marginBottom: "6px" }}>
              TUTUPAN LAHAN · KIPP
            </div>
            <div className="lc-legend">
              ${[1, 2, 3, 4].map(
                (code) => html`
                  <div className="lc-item" key=${code}>
                    <div className="lc-left">
                      <span className="lc-swatch" style=${{ background: LAND_COVER_CLASSES[code].color }} />
                      <span>${LAND_COVER_CLASSES[code].label}</span>
                    </div>
                  </div>
                `
              )}
            </div>
          </div>
        `}

        <${BuildingInfoPanel}
          selected=${selected}
          sidebarCollapsed=${sidebarCollapsed}
          onClose=${() => {
            setSelected(null);
            engineRef.current?.clearSelection();
          }}
        />
      </main>

      <${StatusBar} cursor=${cursor} cameraMetrics=${cameraMetrics} />

      <${CalibrationModal}
        open=${calibOpen}
        onClose=${() => setCalibOpen(false)}
        calibration=${calibration}
        defaultCalibration=${defaultCalib}
        onChangeParam=${handleCalibChange}
        onResetCalibration=${handleResetCalib}
      />

      ${authorsOpen &&
      html`
        <div className="modal-backdrop" onClick=${() => setAuthorsOpen(false)}>
          <div className="glass-panel modal-card" onClick=${(e) => e.stopPropagation()}>
            <div className="sidebar-header">
              <div className="sidebar-title">
                <${UsersIcon} />
                <span>Tim Pengembang · KIPP IKN Digital Twin</span>
              </div>
              <button className="icon-btn" onClick=${() => setAuthorsOpen(false)}>
                <${XIcon} />
              </button>
            </div>
            <div className="modal-body">
              <p style=${{ fontSize: "12px", color: "var(--text-secondary)", lineHeight: 1.5 }}>
                Aplikasi WebGIS 3D Geospatial Monitoring System untuk Kawasan Inti Pusat Pemerintahan (KIPP) Ibu Kota Nusantara.
              </p>
              <div style=${{ display: "flex", flexDirection: "column", gap: "8px" }}>
                ${AUTHORS.map(
                  (a) => html`
                    <div
                      key=${a.nim}
                      style=${{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        padding: "10px 12px",
                        borderRadius: "9px",
                        background: "rgba(14, 24, 44, 0.85)",
                        border: "1px solid var(--glass-border-subtle)",
                      }}
                    >
                      <div style=${{ display: "flex", alignItems: "center", gap: "10px" }}>
                        <span className="author-dot" style=${{ width: "7px", height: "7px" }} />
                        <span style=${{ fontWeight: 600, fontSize: "13px" }}>${a.name}</span>
                      </div>
                      <span className="mono" style=${{ fontSize: "11px", color: "var(--cyan)" }}>
                        ${a.nim}
                      </span>
                    </div>
                  `
                )}
              </div>
            </div>
          </div>
        </div>
      `}
    </div>
  `;
}

const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(html`<${App} />`);
