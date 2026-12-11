import { html } from "../ui.js";

export function StatusBar({ cursor, cameraMetrics }) {
  const fmtE = cursor ? `${cursor.easting.toFixed(2)} E` : "—";
  const fmtN = cursor ? `${cursor.northing.toFixed(2)} N` : "—";
  const fmtLat = cursor ? `${cursor.lat.toFixed(6)}°` : "—";
  const fmtLon = cursor ? `${cursor.lon.toFixed(6)}°` : "—";
  const fmtDtm =
    cursor && cursor.dtmElev !== null ? `${cursor.dtmElev.toFixed(2)} m` : "—";
  const fmtDsm =
    cursor && cursor.dsmElev !== null ? `${cursor.dsmElev.toFixed(2)} m` : "—";
  const fmtSlope =
    cursor && cursor.slopeDeg !== null ? `${cursor.slopeDeg.toFixed(1)}°` : "—";

  const scaleLabel =
    cameraMetrics.scaleMeters >= 1000
      ? `${cameraMetrics.scaleMeters / 1000} km`
      : `${cameraMetrics.scaleMeters} m`;

  return html`
    <footer className="status-bar" aria-label="Status Bar Koordinat dan Skala">
      <div className="status-group">
        <div className="status-item">
          <span className="status-label">UTM 50S</span>
          <span className="mono" style=${{ color: "var(--text-primary)" }}>
            ${fmtE}, ${fmtN}
          </span>
        </div>
        <div className="status-item">
          <span className="status-label">WGS84</span>
          <span className="mono">${fmtLat}, ${fmtLon}</span>
        </div>
        <div className="status-item">
          <span className="status-label">DTM</span>
          <span className="mono" style=${{ color: "var(--cyan)" }}>${fmtDtm}</span>
        </div>
        <div className="status-item">
          <span className="status-label">DSM</span>
          <span className="mono">${fmtDsm}</span>
        </div>
        <div className="status-item">
          <span className="status-label">Slope</span>
          <span className="mono">${fmtSlope}</span>
        </div>
        ${cursor?.landCoverClass &&
        html`
          <div className="status-item">
            <span className="status-label">Tutupan</span>
            <span className="mono" style=${{ color: "var(--teal)" }}>
              ${cursor.landCoverClass}
            </span>
          </div>
        `}
      </div>

      <div className="status-group">
        <div className="status-item">
          <span className="status-label">CRS</span>
          <span className="mono" style=${{ color: "var(--teal)" }}>EPSG:32750 / 4326</span>
        </div>
        <div className="scale-bar-wrap" title="Skala perkiraan pada bidang target kamera">
          <div
            className="scale-bar-line"
            style=${{ width: `${cameraMetrics.scalePx || 90}px` }}
          />
          <span className="mono" style=${{ color: "var(--text-primary)" }}>
            ${scaleLabel}
          </span>
        </div>
      </div>
    </footer>
  `;
}
