import { html } from "../ui.js";

const S = {
  width: 16,
  height: 16,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: "1.8",
  strokeLinecap: "round",
  strokeLinejoin: "round",
};

export const CubeIcon = ({ size = 18 }) => html`
  <svg ...${S} width=${size} height=${size}>
    <path d="M12 2 3 7v10l9 5 9-5V7l-9-5z" />
    <path d="M3 7l9 5 9-5" />
    <path d="M12 22V12" />
  </svg>
`;

export const LayersIcon = ({ size = 16 }) => html`
  <svg ...${S} width=${size} height=${size}>
    <polygon points="12 2 2 7 12 12 22 7 12 2" />
    <polyline points="2 12 12 17 22 12" />
    <polyline points="2 17 12 22 22 17" />
  </svg>
`;

export const MapIcon = ({ size = 15 }) => html`
  <svg ...${S} width=${size} height=${size}>
    <polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6" />
    <line x1="8" y1="2" x2="8" y2="18" />
    <line x1="16" y1="6" x2="16" y2="22" />
  </svg>
`;

export const MountainIcon = ({ size = 15 }) => html`
  <svg ...${S} width=${size} height=${size}>
    <path d="m8 3 4 8 5-5 5 15H2L8 3z" />
  </svg>
`;

export const SunIcon = ({ size = 15 }) => html`
  <svg ...${S} width=${size} height=${size}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
  </svg>
`;

export const SlidersIcon = ({ size = 15 }) => html`
  <svg ...${S} width=${size} height=${size}>
    <line x1="4" y1="21" x2="4" y2="14" />
    <line x1="4" y1="10" x2="4" y2="3" />
    <line x1="12" y1="21" x2="12" y2="12" />
    <line x1="12" y1="8" x2="12" y2="3" />
    <line x1="20" y1="21" x2="20" y2="16" />
    <line x1="20" y1="12" x2="20" y2="3" />
    <line x1="1" y1="14" x2="7" y2="14" />
    <line x1="9" y1="8" x2="15" y2="8" />
    <line x1="17" y1="16" x2="23" y2="16" />
  </svg>
`;

export const BuildingIcon = ({ size = 15 }) => html`
  <svg ...${S} width=${size} height=${size}>
    <rect x="4" y="2" width="16" height="20" rx="2" />
    <path d="M9 22v-4h6v4" />
    <path d="M8 6h.01M16 6h.01M12 6h.01M12 10h.01M12 14h.01M16 10h.01M16 14h.01M8 10h.01M8 14h.01" />
  </svg>
`;

export const PlusIcon = ({ size = 16 }) => html`
  <svg ...${S} width=${size} height=${size}>
    <path d="M12 5v14M5 12h14" />
  </svg>
`;

export const MinusIcon = ({ size = 16 }) => html`
  <svg ...${S} width=${size} height=${size}>
    <path d="M5 12h14" />
  </svg>
`;

export const RotateIcon = ({ size = 16 }) => html`
  <svg ...${S} width=${size} height=${size}>
    <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
    <path d="M3 3v5h5" />
  </svg>
`;

export const TiltIcon = ({ size = 16 }) => html`
  <svg ...${S} width=${size} height=${size}>
    <path d="M2 17 12 22l10-5" />
    <path d="M2 12 12 17l10-5" />
    <path d="M12 2 2 7l10 5 10-5-10-5z" />
  </svg>
`;

export const OrbitIcon = ({ size = 16 }) => html`
  <svg ...${S} width=${size} height=${size}>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a8 8 0 0 0 .6-3 8 8 0 0 0-8-8 8 8 0 0 0-7.4 5" />
    <path d="M4.6 9A8 8 0 0 0 4 12a8 8 0 0 0 8 8 8 8 0 0 0 7.4-5" />
  </svg>
`;

export const MaximizeIcon = ({ size = 16 }) => html`
  <svg ...${S} width=${size} height=${size}>
    <path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3" />
  </svg>
`;

export const CrosshairIcon = ({ size = 16 }) => html`
  <svg ...${S} width=${size} height=${size}>
    <circle cx="12" cy="12" r="9" />
    <line x1="22" y1="12" x2="18" y2="12" />
    <line x1="6" y1="12" x2="2" y2="12" />
    <line x1="12" y1="6" x2="12" y2="2" />
    <line x1="12" y1="22" x2="12" y2="18" />
  </svg>
`;

export const CloudIcon = ({ size = 15 }) => html`
  <svg ...${S} width=${size} height=${size}>
    <path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" />
  </svg>
`;

export const RefreshIcon = ({ size = 14 }) => html`
  <svg ...${S} width=${size} height=${size}>
    <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
    <path d="M3 3v5h5" />
    <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
    <path d="M16 16h5v5" />
  </svg>
`;

export const XIcon = ({ size = 15 }) => html`
  <svg ...${S} width=${size} height=${size}>
    <path d="M18 6 6 18M6 6l12 12" />
  </svg>
`;

export const ChevronIcon = ({ size = 15, dir = "left" }) => {
  const rot = dir === "right" ? 180 : dir === "down" ? -90 : dir === "up" ? 90 : 0;
  return html`
    <svg ...${S} width=${size} height=${size} style=${{ transform: `rotate(${rot}deg)`, transition: "transform 200ms ease" }}>
      <path d="m15 18-6-6 6-6" />
    </svg>
  `;
};

export const TargetIcon = ({ size = 15 }) => html`
  <svg ...${S} width=${size} height=${size}>
    <circle cx="12" cy="12" r="10" />
    <circle cx="12" cy="12" r="3" />
  </svg>
`;

export const UsersIcon = ({ size = 15 }) => html`
  <svg ...${S} width=${size} height=${size}>
    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
  </svg>
`;

export const CompassNeedleIcon = ({ azimuthRad = 0 }) => {
  const deg = (azimuthRad * 180) / Math.PI;
  return html`
    <svg width="26" height="26" viewBox="0 0 24 24" style=${{ transform: `rotate(${deg}deg)`, transition: "transform 60ms linear" }}>
      <circle cx="12" cy="12" r="10" fill="none" stroke="rgba(56,189,248,0.35)" stroke-width="1.2" />
      <polygon points="12,3.5 14.8,12 12,10.5 9.2,12" fill="#38bdf8" />
      <polygon points="12,20.5 14.8,12 12,13.5 9.2,12" fill="#475569" />
      <circle cx="12" cy="12" r="1.4" fill="#f8fafc" />
    </svg>
  `;
};
