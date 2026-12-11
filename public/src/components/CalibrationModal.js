import { React, html } from "../ui.js";
import { XIcon, RotateIcon, SlidersIcon } from "./Icons.js";

export function CalibrationModal({
  open,
  onClose,
  calibration,
  defaultCalibration,
  onChangeParam,
  onResetCalibration,
}) {
  const [lodTab, setLodTab] = React.useState("LOD2");
  const [modelId, setModelId] = React.useState("lod2_gereja");

  React.useEffect(() => {
    const list = calibration?.lods?.[lodTab] || [];
    if (list.length > 0 && !list.some((m) => m.id === modelId)) {
      setModelId(list[0].id);
    }
  }, [lodTab, calibration, modelId]);

  if (!open || !calibration?.lods) return null;

  const list = calibration.lods[lodTab] || [];
  const cfg = list.find((m) => m.id === modelId) || list[0];
  if (!cfg) return null;

  const updateField = (field, raw) => {
    const val = parseFloat(raw);
    if (Number.isFinite(val)) {
      onChangeParam(lodTab, cfg.id, { [field]: val });
    }
  };

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(calibration, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "calibration.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  return html`
    <div className="modal-backdrop" onClick=${onClose}>
      <div className="glass-panel modal-card" onClick=${(e) => e.stopPropagation()}>
        <div className="sidebar-header">
          <div className="sidebar-title">
            <${SlidersIcon} />
            <span>Kalibrasi Transformasi Model GLB</span>
          </div>
          <button className="icon-btn" onClick=${onClose}><${XIcon} /></button>
        </div>

        <div className="modal-body">
          <p style=${{ fontSize: "11.5px", color: "var(--text-secondary)", lineHeight: 1.5 }}>
            Setiap model GLB telah digeoreferensikan terhadap DSM−DTM & Orthofoto. Pilih LOD dan
            model untuk menyempurnakan posisi secara real-time.
          </p>

          <div className="segmented">
            ${["LOD1", "LOD2", "LOD3"].map(
              (k) => html`
                <button
                  key=${k}
                  className=${`seg-btn ${lodTab === k ? "active" : ""}`}
                  onClick=${() => setLodTab(k)}
                >
                  ${k} (${(calibration.lods[k] || []).length})
                </button>
              `
            )}
          </div>

          <label className="field-label">
            <span>Pilih Model (${lodTab})</span>
            <select
              className="field-input"
              value=${cfg.id}
              onChange=${(e) => setModelId(e.target.value)}
            >
              ${list.map(
                (m) => html`<option key=${m.id} value=${m.id}>${m.label}</option>`
              )}
            </select>
          </label>

          <div className="layer-sub" style=${{ color: "var(--teal)" }}>
            ${cfg.georefStatus}
          </div>

          <div className="field-grid">
            <label className="field-label">
              <span>Origin Easting (UTM 50S, m)</span>
              <input
                type="number"
                step="0.5"
                className="field-input"
                value=${cfg.originEasting}
                onChange=${(e) => updateField("originEasting", e.target.value)}
              />
            </label>
            <label className="field-label">
              <span>Origin Northing (UTM 50S, m)</span>
              <input
                type="number"
                step="0.5"
                className="field-input"
                value=${cfg.originNorthing}
                onChange=${(e) => updateField("originNorthing", e.target.value)}
              />
            </label>
            <label className="field-label">
              <span>Offset Elevasi (m)</span>
              <input
                type="number"
                step="0.2"
                className="field-input"
                value=${cfg.elevationOffset}
                onChange=${(e) => updateField("elevationOffset", e.target.value)}
              />
            </label>
            <label className="field-label">
              <span>Rotasi Azimuth (°)</span>
              <input
                type="number"
                step="1"
                className="field-input"
                value=${cfg.rotationDeg}
                onChange=${(e) => updateField("rotationDeg", e.target.value)}
              />
            </label>
            <label className="field-label">
              <span>Faktor Skala</span>
              <input
                type="number"
                step="0.01"
                min="0.1"
                className="field-input"
                value=${cfg.scale}
                onChange=${(e) => updateField("scale", e.target.value)}
              />
            </label>
          </div>

          <div className="btn-row" style=${{ marginTop: "6px" }}>
            <button
              className="btn-ghost"
              onClick=${() => onResetCalibration(defaultCalibration)}
            >
              <${RotateIcon} size=${13} />
              <span>Kembalikan Default</span>
            </button>
            <button className="btn-ghost" onClick=${exportJson} style=${{ color: "var(--cyan)" }}>
              <span>Unduh calibration.json</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  `;
}
