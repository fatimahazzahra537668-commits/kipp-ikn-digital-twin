import { html } from "../ui.js";
import { CloudIcon, RefreshIcon, XIcon } from "./Icons.js";
import { describeWeatherCode, classifyAqi } from "../utils/geo.js";

export function EnvironmentPanel({
  collapsed,
  onClose,
  weatherState,
  airState,
  trafficState,
  tomtomConfigured,
  lastUpdated,
  nextRefreshSec,
  onRefresh,
  coordsWgs84,
}) {
  if (collapsed) return null;

  const isLoading = weatherState.loading || airState.loading || trafficState.loading;
  const aqiInfo = classifyAqi(airState.data?.usAqi);

  return html`
    <aside className="glass-panel env-panel" aria-label="Monitoring Lingkungan Real-Time">
      <div className="env-header">
        <div className="env-title">
          <${CloudIcon} />
          <span>Monitoring Lingkungan</span>
        </div>
        <div style=${{ display: "flex", gap: "4px" }}>
          <button
            className=${`icon-btn ${isLoading ? "spin" : ""}`}
            onClick=${onRefresh}
            title="Perbarui data API sekarang"
          >
            <${RefreshIcon} />
          </button>
          <button className="icon-btn" onClick=${onClose} title="Sembunyikan panel">
            <${XIcon} />
          </button>
        </div>
      </div>

      <div className="env-body">
        <!-- CUACA (Open-Meteo Weather API) -->
        <div className="env-section">
          <div className="env-section-head">
            <span>Cuaca · Open-Meteo API</span>
            <span style=${{ color: "var(--cyan)" }}>
              ${weatherState.data ? describeWeatherCode(weatherState.data.weatherCode) : weatherState.loading ? "Memuat..." : "Error"}
            </span>
          </div>

          ${weatherState.error
            ? html`<div className="env-error">Gagal memuat cuaca: ${weatherState.error}</div>`
            : weatherState.loading && !weatherState.data
            ? html`<div style=${{ color: "var(--text-muted)", fontSize: "11px" }}>Mengambil data meteorologi...</div>`
            : weatherState.data &&
              html`
                <div className="metrics-grid">
                  <div className="metric-box">
                    <div className="metric-label">Temperatur</div>
                    <div className="metric-val">
                      ${weatherState.data.temperature?.toFixed(1)}<span className="unit">°C</span>
                    </div>
                  </div>
                  <div className="metric-box">
                    <div className="metric-label">Kelembapan</div>
                    <div className="metric-val">
                      ${weatherState.data.humidity}<span className="unit">%</span>
                    </div>
                  </div>
                  <div className="metric-box">
                    <div className="metric-label">Curah Hujan</div>
                    <div className="metric-val">
                      ${weatherState.data.precipitation?.toFixed(1)}<span className="unit">mm</span>
                    </div>
                  </div>
                  <div className="metric-box">
                    <div className="metric-label">Kecepatan Angin</div>
                    <div className="metric-val">
                      ${weatherState.data.windSpeed?.toFixed(1)}<span className="unit">km/h</span>
                    </div>
                  </div>
                </div>
              `}
        </div>

        <!-- KUALITAS UDARA (Open-Meteo Air Quality API) -->
        <div className="env-section">
          <div className="env-section-head">
            <span>Kualitas Udara · Air Quality API</span>
            ${airState.data &&
            html`<span className=${`aqi-pill ${aqiInfo.cls}`}>US AQI ${airState.data.usAqi ?? "—"} · ${aqiInfo.label}</span>`}
          </div>

          ${airState.error
            ? html`<div className="env-error">Gagal memuat kualitas udara: ${airState.error}</div>`
            : airState.loading && !airState.data
            ? html`<div style=${{ color: "var(--text-muted)", fontSize: "11px" }}>Mengambil data PM2.5 & polutan...</div>`
            : airState.data &&
              html`
                <div className="metrics-grid">
                  <div className="metric-box">
                    <div className="metric-label">PM2.5</div>
                    <div className="metric-val">
                      ${airState.data.pm25?.toFixed(1) ?? "—"}<span className="unit">µg/m³</span>
                    </div>
                  </div>
                  <div className="metric-box">
                    <div className="metric-label">PM10</div>
                    <div className="metric-val">
                      ${airState.data.pm10?.toFixed(1) ?? "—"}<span className="unit">µg/m³</span>
                    </div>
                  </div>
                  <div className="metric-box">
                    <div className="metric-label">NO₂</div>
                    <div className="metric-val">
                      ${airState.data.no2?.toFixed(1) ?? "—"}<span className="unit">µg/m³</span>
                    </div>
                  </div>
                  <div className="metric-box">
                    <div className="metric-label">Ozon (O₃)</div>
                    <div className="metric-val">
                      ${airState.data.o3?.toFixed(1) ?? "—"}<span className="unit">µg/m³</span>
                    </div>
                  </div>
                </div>
              `}
        </div>

        <!-- OPTIONAL TOMTOM TRAFFIC API -->
        ${tomtomConfigured &&
        html`
          <div className="env-section">
            <div className="env-section-head">
              <span>Arus Lalu Lintas · TomTom API</span>
            </div>
            ${trafficState.error
              ? html`<div className="env-error">${trafficState.error}</div>`
              : trafficState.data
              ? html`
                  <div className="metrics-grid">
                    <div className="metric-box">
                      <div className="metric-label">Kecepatan Saat Ini</div>
                      <div className="metric-val">
                        ${trafficState.data.currentSpeed}<span className="unit">km/h</span>
                      </div>
                    </div>
                    <div className="metric-box">
                      <div className="metric-label">Arus Bebas</div>
                      <div className="metric-val">
                        ${trafficState.data.freeFlowSpeed}<span className="unit">km/h</span>
                      </div>
                    </div>
                  </div>
                `
              : html`<div style=${{ color: "var(--text-muted)", fontSize: "11px" }}>Memuat data lalu lintas...</div>`}
          </div>
        `}

        <div className="env-footer">
          <span>
            ${coordsWgs84
              ? `Titik: ${coordsWgs84[1].toFixed(4)}°, ${coordsWgs84[0].toFixed(4)}°`
              : "KIPP IKN"}
          </span>
          <span className="mono">
            ${lastUpdated ? `Update ${lastUpdated} · ${nextRefreshSec}s` : "Sinkronisasi..."}
          </span>
        </div>
      </div>
    </aside>
  `;
}
