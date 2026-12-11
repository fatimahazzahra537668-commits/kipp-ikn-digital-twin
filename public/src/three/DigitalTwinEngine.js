import * as THREE from "three";
import { OrbitControls } from "three/addons/OrbitControls.js";
import { GLTFLoader } from "three/addons/GLTFLoader.js";
import {
  sceneToUtm,
  utmToScene,
  utm50sToWgs84,
  classifySlope,
} from "../utils/geo.js";
import {
  sampleRasterBilinear,
  sampleRasterNearest,
  buildSlopeRgbaBuffer,
  buildHillshadeRgbaBuffer,
  buildLandCoverRgbaBuffer,
  classifyLandCover,
} from "../utils/rasterLoader.js";

const TERRAIN_VERT = /* glsl */ `
  attribute float aDtmElev;
  attribute float aDsmElev;

  varying vec3 vWorldPos;
  varying vec3 vNormal;
  varying float vDtmElev;
  varying float vDsmElev;

  void main() {
    vNormal = normalize(normalMatrix * normal);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vDtmElev = aDtmElev;
    vDsmElev = aDsmElev;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const TERRAIN_FRAG = /* glsl */ `
  uniform vec2 uSceneOriginUtm;
  uniform vec4 uOrthoBounds;
  uniform vec4 uHillBounds;
  uniform vec4 uSlopeBounds;

  uniform sampler2D uOrthoOverview;
  uniform sampler2D uOrthoQ00;
  uniform sampler2D uOrthoQ01;
  uniform sampler2D uOrthoQ10;
  uniform sampler2D uOrthoQ11;
  uniform float uOrthoHiResReady;
  uniform float uOrthoVisible;
  uniform float uOrthoOpacity;

  uniform sampler2D uHillTex;
  uniform float uHillVisible;
  uniform float uHillOpacity;

  uniform sampler2D uSlopeTex;
  uniform float uSlopeVisible;
  uniform float uSlopeOpacity;

  uniform sampler2D uLandCoverTex;
  uniform vec4 uLandCoverBounds;
  uniform float uLandCoverVisible;
  uniform float uLandCoverOpacity;

  uniform float uLayerOrder;
  uniform float uNdsmMode;
  uniform float uContourVisible;

  uniform vec3 uSunDir;
  uniform vec3 uHighlightWorldXZ;

  varying vec3 vWorldPos;
  varying vec3 vNormal;
  varying float vDtmElev;
  varying float vDsmElev;

  vec2 boundsUv(vec2 en, vec4 b) {
    return vec2(
      (en.x - b.x) / (b.z - b.x),
      (en.y - b.y) / (b.w - b.y)
    );
  }

  bool inBounds(vec2 uv) {
    return uv.x >= 0.0 && uv.x <= 1.0 && uv.y >= 0.0 && uv.y <= 1.0;
  }

  vec4 sampleOrtho(vec2 en) {
    vec2 uv = boundsUv(en, uOrthoBounds);
    if (!inBounds(uv)) return vec4(0.0);
    if (uOrthoHiResReady < 0.5) {
      return texture2D(uOrthoOverview, uv);
    }
    if (uv.y >= 0.5) {
      if (uv.x < 0.5) {
        return texture2D(uOrthoQ00, vec2(uv.x * 2.0, (uv.y - 0.5) * 2.0));
      } else {
        return texture2D(uOrthoQ01, vec2((uv.x - 0.5) * 2.0, (uv.y - 0.5) * 2.0));
      }
    } else {
      if (uv.x < 0.5) {
        return texture2D(uOrthoQ10, vec2(uv.x * 2.0, uv.y * 2.0));
      } else {
        return texture2D(uOrthoQ11, vec2((uv.x - 0.5) * 2.0, uv.y * 2.0));
      }
    }
  }

  vec3 ndsmRamp(float h) {
    float t = clamp(h / 32.0, 0.0, 1.0);
    vec3 c0 = vec3(0.06, 0.45, 0.52);
    vec3 c1 = vec3(0.13, 0.83, 0.93);
    vec3 c2 = vec3(0.96, 0.62, 0.04);
    vec3 c3 = vec3(0.96, 0.25, 0.37);
    if (t < 0.33) return mix(c0, c1, t / 0.33);
    if (t < 0.66) return mix(c1, c2, (t - 0.33) / 0.33);
    return mix(c2, c3, (t - 0.66) / 0.34);
  }

  void main() {
    vec2 en = vec2(
      uSceneOriginUtm.x + vWorldPos.x,
      uSceneOriginUtm.y - vWorldPos.z
    );

    float elevNorm = clamp(vDtmElev / 100.0, 0.0, 1.0);
    vec3 baseColor = mix(vec3(0.06, 0.10, 0.18), vec3(0.15, 0.23, 0.34), elevNorm);

    if (uOrthoVisible > 0.5) {
      vec4 ortho = sampleOrtho(en);
      float alpha = ortho.a < 0.85 ? 0.0 : ortho.a * uOrthoOpacity;
      baseColor = mix(baseColor, ortho.rgb, alpha);
    }

    vec2 lcUv = boundsUv(en, uLandCoverBounds);
    if (uLandCoverVisible > 0.5 && inBounds(lcUv)) {
      vec4 lcSample = texture2D(uLandCoverTex, lcUv);
      if (lcSample.a > 0.1) {
        baseColor = mix(baseColor, lcSample.rgb, lcSample.a * uLandCoverOpacity);
      }
    }

    vec2 hillUv = boundsUv(en, uHillBounds);
    vec4 hillSample = (uHillVisible > 0.5 && inBounds(hillUv))
      ? texture2D(uHillTex, hillUv)
      : vec4(0.0);

    vec2 slopeUv = boundsUv(en, uSlopeBounds);
    vec4 slopeSample = (uSlopeVisible > 0.5 && inBounds(slopeUv))
      ? texture2D(uSlopeTex, slopeUv)
      : vec4(0.0);

    if (uLayerOrder < 0.5) {
      if (hillSample.a > 0.05) {
        vec3 shaded = baseColor * mix(0.45, 1.35, hillSample.r);
        baseColor = mix(baseColor, shaded, hillSample.a * uHillOpacity);
      }
      if (slopeSample.a > 0.05) {
        baseColor = mix(baseColor, slopeSample.rgb, slopeSample.a * uSlopeOpacity);
      }
    } else {
      if (slopeSample.a > 0.05) {
        baseColor = mix(baseColor, slopeSample.rgb, slopeSample.a * uSlopeOpacity);
      }
      if (hillSample.a > 0.05) {
        vec3 shaded = baseColor * mix(0.45, 1.35, hillSample.r);
        baseColor = mix(baseColor, shaded, hillSample.a * uHillOpacity);
      }
    }

    if (uNdsmMode > 0.5) {
      float diff = max(0.0, vDsmElev - vDtmElev);
      if (diff > 1.2) {
        float w = clamp((diff - 1.2) / 10.0, 0.25, 0.82);
        baseColor = mix(baseColor, ndsmRamp(diff), w);
      }
    }

    if (uContourVisible > 0.5) {
      float interval = 5.0;
      float coord = vDtmElev / interval;
      float grid = abs(fract(coord - 0.5) - 0.5) / max(0.0001, fwidth(coord));
      float line = 1.0 - min(grid, 1.0);
      baseColor = mix(baseColor, vec3(0.22, 0.74, 0.97), line * 0.45);
    }

    vec3 N = normalize(vNormal);
    float ndotl = max(dot(N, normalize(uSunDir)), 0.0);
    float light = 0.58 + 0.45 * ndotl;
    vec3 color = baseColor * light;

    if (uHighlightWorldXZ.z > 0.1) {
      float d = distance(vWorldPos.xz, uHighlightWorldXZ.xy);
      float r = uHighlightWorldXZ.z;
      float ring = smoothstep(2.2, 0.0, abs(d - r));
      float inner = smoothstep(4.5, 0.0, d);
      color = mix(color, vec3(0.22, 0.74, 0.97), clamp(ring * 0.9 + inner * 0.45, 0.0, 1.0));
    }

    gl_FragColor = vec4(color, 1.0);
  }
`;

/**
 * Splits a multi-building merged mesh (e.g. PERUMAHAN_LOD2_FIX 3DGeom-1) into
 * independent spatial building meshes in Y-up space so each house can snap
 * cleanly to its own local DTM terrain elevation and be picked individually.
 */
function splitMeshIntoBuildingClusters(mesh, cellSize = 5.0) {
  const geom = mesh.geometry;
  const posAttr = geom.attributes.position;
  if (!posAttr) return [];

  const normAttr = geom.attributes.normal;
  const uvAttr = geom.attributes.uv;
  const index = geom.index;
  const vertCount = index ? index.count : posAttr.count;
  const triCount = Math.floor(vertCount / 3);
  if (triCount === 0) return [];

  mesh.updateMatrixWorld(true);
  const mat = mesh.matrixWorld;
  const normalMat = new THREE.Matrix3().getNormalMatrix(mat);

  const triPositions = new Float32Array(triCount * 9);
  const triNormals = normAttr ? new Float32Array(triCount * 9) : null;
  const triUvs = uvAttr ? new Float32Array(triCount * 6) : null;

  const cellMap = new Map();
  const triCell = new Array(triCount);
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();

  for (let t = 0; t < triCount; t++) {
    let cx = 0;
    let cz = 0;
    for (let k = 0; k < 3; k++) {
      const vi = index ? index.getX(t * 3 + k) : t * 3 + k;
      v.fromBufferAttribute(posAttr, vi).applyMatrix4(mat);
      const base = t * 9 + k * 3;
      triPositions[base] = v.x;
      triPositions[base + 1] = v.y;
      triPositions[base + 2] = v.z;
      cx += v.x;
      cz += v.z;

      if (triNormals) {
        n.fromBufferAttribute(normAttr, vi).applyMatrix3(normalMat).normalize();
        triNormals[base] = n.x;
        triNormals[base + 1] = n.y;
        triNormals[base + 2] = n.z;
      }
      if (triUvs) {
        triUvs[t * 6 + k * 2] = uvAttr.getX(vi);
        triUvs[t * 6 + k * 2 + 1] = uvAttr.getY(vi);
      }
    }
    cx /= 3;
    cz /= 3;
    const gx = Math.floor(cx / cellSize);
    const gz = Math.floor(cz / cellSize);
    const key = `${gx},${gz}`;
    triCell[t] = [gx, gz, key];
    if (!cellMap.has(key)) cellMap.set(key, []);
    cellMap.get(key).push(t);
  }

  // Connected components via 8-neighbor BFS on occupied grid cells
  const visitedCells = new Set();
  const clusters = [];

  for (const [startKey] of cellMap) {
    if (visitedCells.has(startKey)) continue;
    const queue = [startKey];
    visitedCells.add(startKey);
    const clusterTris = [];

    while (queue.length > 0) {
      const curKey = queue.pop();
      const tris = cellMap.get(curKey);
      if (!tris) continue;
      for (const ti of tris) clusterTris.push(ti);
      const [gx, gz] = triCell[tris[0]];
      for (let dx = -1; dx <= 1; dx++) {
        for (let dz = -1; dz <= 1; dz++) {
          if (dx === 0 && dz === 0) continue;
          const nKey = `${gx + dx},${gz + dz}`;
          if (cellMap.has(nKey) && !visitedCells.has(nKey)) {
            visitedCells.add(nKey);
            queue.push(nKey);
          }
        }
      }
    }

    // Build geometry & check vertical extent (skip tiny < 1.8m noise/mannequin)
    const nTri = clusterTris.length;
    const pArr = new Float32Array(nTri * 9);
    const nArr = triNormals ? new Float32Array(nTri * 9) : null;
    const uArr = triUvs ? new Float32Array(nTri * 6) : null;
    let minY = Infinity;
    let maxY = -Infinity;

    for (let i = 0; i < nTri; i++) {
      const t = clusterTris[i];
      pArr.set(triPositions.subarray(t * 9, t * 9 + 9), i * 9);
      for (let k = 0; k < 3; k++) {
        const y = triPositions[t * 9 + k * 3 + 1];
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
      if (nArr) nArr.set(triNormals.subarray(t * 9, t * 9 + 9), i * 9);
      if (uArr) uArr.set(triUvs.subarray(t * 6, t * 6 + 6), i * 6);
    }

    if (maxY - minY < 1.8) continue;

    // Normalize cluster Y so base sits at y = 0
    for (let i = 1; i < pArr.length; i += 3) {
      pArr[i] -= minY;
    }

    const cGeom = new THREE.BufferGeometry();
    cGeom.setAttribute("position", new THREE.BufferAttribute(pArr, 3));
    if (nArr) {
      cGeom.setAttribute("normal", new THREE.BufferAttribute(nArr, 3));
    } else {
      cGeom.computeVertexNormals();
    }
    if (uArr) {
      cGeom.setAttribute("uv", new THREE.BufferAttribute(uArr, 2));
    }
    cGeom.computeBoundingBox();

    const cMesh = new THREE.Mesh(cGeom, mesh.material);
    cMesh.castShadow = true;
    cMesh.receiveShadow = true;
    cMesh.name = `${mesh.name || "Cluster"}-${clusters.length + 1}`;
    clusters.push(cMesh);
  }

  return clusters;
}

export class DigitalTwinEngine {
  constructor(container, callbacks) {
    this.container = container;
    this.callbacks = callbacks || {};

    this.metadata = null;
    this.calibration = null;
    this.lod1Attributes = {};
    this.rasters = { dtm: null, dsm: null, hillshade: null, slope: null, landcover: null };

    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.controls = null;
    this.terrainMesh = null;
    this.terrainGrid = null;
    this.gridHelper = null;

    this.buildingsRoot = new THREE.Group();
    this.lodGroups = { LOD1: null, LOD2: null, LOD3: null };
    this.modelInstances = { LOD1: [], LOD2: [], LOD3: [] };

    this.selectedMesh = null;
    this.selectedOrigMaterials = null;
    this.selectionBoxHelper = null;

    this.state = {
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

    this._animFrame = null;
    this._pointerDownPos = null;
    this._lastHoverEmit = 0;
    this._raycaster = new THREE.Raycaster();
    this._pointer = new THREE.Vector2();
    this._disposed = false;
  }

  async init(metadata, calibration, rasters, lod1Attributes, onProgress) {
    this.metadata = metadata;
    this.calibration = JSON.parse(JSON.stringify(calibration));
    this.rasters = rasters;
    this.lod1Attributes = lod1Attributes?.features || {};

    this._initThree();
    onProgress?.(68, "Membangun mesh terrain 3D (DTM & DSM)...");
    this._buildTerrainMesh();

    onProgress?.(78, "Menyiapkan layer Hillshade, Slope, & Orthofoto...");
    await this._loadTerrainTextures();

    onProgress?.(90, "Memuat model bangunan 3D LOD 1...");
    await this.ensureLodLoaded("LOD1");
    this.applyCalibrationForLod("LOD1");
    this._syncLodVisibility();

    this.resetCamera("overview");
    this._bindEvents();
    this._animate();
    onProgress?.(100, "Digital Twin siap.");
  }

  _initThree() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x050a14);
    this.scene.fog = new THREE.FogExp2(0x050a14, 0.000055);

    this.camera = new THREE.PerspectiveCamera(48, w / h, 2, 22000);
    this.camera.position.set(0, 1450, 1950);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.container.innerHTML = "";
    this.container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.075;
    this.controls.maxPolarAngle = Math.PI * 0.485;
    this.controls.minDistance = 40;
    this.controls.maxDistance = 8500;
    this.controls.screenSpacePanning = false;
    this.controls.addEventListener("change", () => this._emitCameraMetrics());

    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x0f172a, 0.95);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfffbeb, 1.55);
    sun.position.set(1600, 2400, 1400);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 200;
    sun.shadow.camera.far = 7500;
    const d = 2400;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    this.scene.add(sun);

    const rim = new THREE.DirectionalLight(0x38bdf8, 0.35);
    rim.position.set(-1800, 900, -1500);
    this.scene.add(rim);

    this.gridHelper = new THREE.GridHelper(6400, 32, 0x164e63, 0x0f2137);
    this.gridHelper.position.y = -4;
    this.scene.add(this.gridHelper);

    this.scene.add(this.buildingsRoot);
  }

  _buildTerrainMesh() {
    const dtm = this.rasters.dtm;
    const dsm = this.rasters.dsm;
    const [minE, minN, maxE, maxN] = dtm.bounds;
    const origin = this.metadata.sceneOriginUtm;

    const cols = 400;
    const rows = Math.round(cols * ((maxN - minN) / (maxE - minE)));
    const count = cols * rows;

    const positions = new Float32Array(count * 3);
    const dtmElevs = new Float32Array(count);
    const dsmElevs = new Float32Array(count);
    const validMask = new Uint8Array(count);

    for (let r = 0; r < rows; r++) {
      const ty = r / (rows - 1);
      const northing = maxN - ty * (maxN - minN);
      for (let c = 0; c < cols; c++) {
        const tx = c / (cols - 1);
        const easting = minE + tx * (maxE - minE);
        const idx = r * cols + c;

        const dtmVal = sampleRasterBilinear(dtm, easting, northing);
        const dsmVal = sampleRasterBilinear(dsm, easting, northing);

        const pos = utmToScene(easting, northing, origin);
        positions[idx * 3] = pos.x;
        positions[idx * 3 + 2] = pos.z;

        if (dtmVal !== null) {
          validMask[idx] = 1;
          dtmElevs[idx] = dtmVal;
          dsmElevs[idx] = dsmVal !== null ? dsmVal : dtmVal;
          positions[idx * 3 + 1] = dtmVal * this.state.verticalExaggeration;
        } else {
          validMask[idx] = 0;
          dtmElevs[idx] = 0;
          dsmElevs[idx] = 0;
          positions[idx * 3 + 1] = 0;
        }
      }
    }

    const indices = [];
    for (let r = 0; r < rows - 1; r++) {
      for (let c = 0; c < cols - 1; c++) {
        const a = r * cols + c;
        const b = a + 1;
        const cIdx = (r + 1) * cols + c;
        const d = cIdx + 1;
        if (validMask[a] && validMask[cIdx] && validMask[b]) {
          indices.push(a, cIdx, b);
        }
        if (validMask[b] && validMask[cIdx] && validMask[d]) {
          indices.push(b, cIdx, d);
        }
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute("aDtmElev", new THREE.BufferAttribute(dtmElevs, 1));
    geometry.setAttribute("aDsmElev", new THREE.BufferAttribute(dsmElevs, 1));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();

    this.terrainGrid = { cols, rows, dtmElevs, dsmElevs, validMask, geometry };

    const dummyTex = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1, THREE.RGBAFormat);
    dummyTex.needsUpdate = true;

    const orthoB = this.metadata.rasters.orthofoto.boundsUtm;
    const hillB = this.rasters.hillshade.bounds;
    const slopeB = this.rasters.slope.bounds;
    const lcB = this.rasters.landcover?.bounds || orthoB;

    const material = new THREE.ShaderMaterial({
      vertexShader: TERRAIN_VERT,
      fragmentShader: TERRAIN_FRAG,
      uniforms: {
        uSceneOriginUtm: { value: new THREE.Vector2(origin[0], origin[1]) },
        uOrthoBounds: { value: new THREE.Vector4(orthoB[0], orthoB[1], orthoB[2], orthoB[3]) },
        uHillBounds: { value: new THREE.Vector4(hillB[0], hillB[1], hillB[2], hillB[3]) },
        uSlopeBounds: { value: new THREE.Vector4(slopeB[0], slopeB[1], slopeB[2], slopeB[3]) },
        uLandCoverBounds: { value: new THREE.Vector4(lcB[0], lcB[1], lcB[2], lcB[3]) },
        uOrthoOverview: { value: dummyTex },
        uOrthoQ00: { value: dummyTex },
        uOrthoQ01: { value: dummyTex },
        uOrthoQ10: { value: dummyTex },
        uOrthoQ11: { value: dummyTex },
        uOrthoHiResReady: { value: 0.0 },
        uOrthoVisible: { value: 1.0 },
        uOrthoOpacity: { value: 1.0 },
        uHillTex: { value: dummyTex },
        uHillVisible: { value: 0.0 },
        uHillOpacity: { value: 0.75 },
        uSlopeTex: { value: dummyTex },
        uSlopeVisible: { value: 0.0 },
        uSlopeOpacity: { value: 0.68 },
        uLandCoverTex: { value: dummyTex },
        uLandCoverVisible: { value: 0.0 },
        uLandCoverOpacity: { value: 0.72 },
        uLayerOrder: { value: 0.0 },
        uNdsmMode: { value: 0.0 },
        uContourVisible: { value: 0.0 },
        uSunDir: { value: new THREE.Vector3(0.55, 0.78, 0.42).normalize() },
        uHighlightWorldXZ: { value: new THREE.Vector3(0, 0, 0) },
      },
      extensions: { derivatives: true },
    });

    this.terrainMesh = new THREE.Mesh(geometry, material);
    this.terrainMesh.receiveShadow = true;
    this.terrainMesh.name = "KIPP_TERRAIN";
    this.scene.add(this.terrainMesh);
  }

  async _loadTerrainTextures() {
    const texLoader = new THREE.TextureLoader();
    const loadTex = (url) =>
      new Promise((resolve, reject) => {
        texLoader.load(
          url,
          (tex) => {
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.wrapS = THREE.ClampToEdgeWrapping;
            tex.wrapT = THREE.ClampToEdgeWrapping;
            tex.minFilter = THREE.LinearMipmapLinearFilter;
            tex.magFilter = THREE.LinearFilter;
            tex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
            resolve(tex);
          },
          undefined,
          reject
        );
      });

    const u = this.terrainMesh.material.uniforms;

    const hillRgba = buildHillshadeRgbaBuffer(this.rasters.hillshade);
    const hillTex = new THREE.DataTexture(
      hillRgba,
      this.rasters.hillshade.width,
      this.rasters.hillshade.height,
      THREE.RGBAFormat
    );
    hillTex.flipY = true;
    hillTex.minFilter = THREE.LinearFilter;
    hillTex.magFilter = THREE.LinearFilter;
    hillTex.needsUpdate = true;
    u.uHillTex.value = hillTex;

    const slopeRgba = buildSlopeRgbaBuffer(this.rasters.slope);
    const slopeTex = new THREE.DataTexture(
      slopeRgba,
      this.rasters.slope.width,
      this.rasters.slope.height,
      THREE.RGBAFormat
    );
    slopeTex.flipY = true;
    slopeTex.minFilter = THREE.LinearFilter;
    slopeTex.magFilter = THREE.LinearFilter;
    slopeTex.needsUpdate = true;
    u.uSlopeTex.value = slopeTex;

    if (this.rasters.landcover) {
      const lcRgba = buildLandCoverRgbaBuffer(this.rasters.landcover);
      const lcTex = new THREE.DataTexture(
        lcRgba,
        this.rasters.landcover.width,
        this.rasters.landcover.height,
        THREE.RGBAFormat
      );
      lcTex.flipY = true;
      lcTex.minFilter = THREE.NearestFilter;
      lcTex.magFilter = THREE.NearestFilter;
      lcTex.needsUpdate = true;
      u.uLandCoverTex.value = lcTex;
    }

    const orthoMeta = this.metadata.rasters.orthofoto;
    try {
      u.uOrthoOverview.value = await loadTex(`/${orthoMeta.overview}`);
    } catch (e) {
      console.warn("Overview orthophoto load error:", e);
    }

    Promise.all(
      orthoMeta.tiles.map(async (t) => {
        const tex = await loadTex(`/${t.file}`);
        return { id: t.id, tex };
      })
    )
      .then((results) => {
        for (const { id, tex } of results) {
          if (id === "q00") u.uOrthoQ00.value = tex;
          if (id === "q01") u.uOrthoQ01.value = tex;
          if (id === "q10") u.uOrthoQ10.value = tex;
          if (id === "q11") u.uOrthoQ11.value = tex;
        }
        u.uOrthoHiResReady.value = 1.0;
      })
      .catch((err) => console.warn("Hi-res ortho tiles load warning:", err));
  }

  _updateTerrainHeights() {
    if (!this.terrainGrid) return;
    const { dtmElevs, dsmElevs, validMask, geometry } = this.terrainGrid;
    const posAttr = geometry.attributes.position;
    const exag = this.state.terrain3D ? this.state.verticalExaggeration : 0.0;
    const useDsm = this.state.surfaceMode === "dsm";

    for (let i = 0; i < validMask.length; i++) {
      if (!validMask[i]) continue;
      const h = useDsm ? dsmElevs[i] : dtmElevs[i];
      posAttr.array[i * 3 + 1] = h * exag;
    }
    posAttr.needsUpdate = true;
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();

    this.terrainMesh.material.uniforms.uNdsmMode.value =
      this.state.surfaceMode === "ndsm" ? 1.0 : 0.0;

    this.applyCalibrationForLod(this.state.activeLod);
  }

  async _loadSingleModelInstance(lodKey, cfg) {
    const loader = new GLTFLoader();
    const gltf = await new Promise((resolve, reject) => {
      loader.load(`/${cfg.url}`, resolve, undefined, reject);
    });

    const group = new THREE.Group();
    group.name = `MODEL_${cfg.id}`;
    const modelScene = gltf.scene;

    // Strip unwanted duplicate nodes (e.g. Assembly-1 in lod3_ikn / PERUMAHAN) BEFORE computing bbox
    if (cfg.ignoreNodeNames && cfg.ignoreNodeNames.length > 0) {
      const toRemove = [];
      modelScene.traverse((obj) => {
        if (cfg.ignoreNodeNames.includes(obj.name)) {
          toRemove.push(obj);
        }
      });
      for (const obj of toRemove) {
        obj.parent?.remove(obj);
      }
    }

    modelScene.updateMatrixWorld(true);

    let activeContainer = modelScene;
    let useBakedYAxis = false;

    if (cfg.snapClustersToDtm) {
      // Flatten & split large merged building meshes into individual Y-up building clusters
      const clusterGroup = new THREE.Group();
      clusterGroup.name = `CLUSTERS_${cfg.id}`;
      const sourceMeshes = [];
      modelScene.traverse((obj) => {
        if (obj.isMesh) sourceMeshes.push(obj);
      });

      for (const m of sourceMeshes) {
        m.geometry.computeBoundingBox();
        const box = m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld);
        const spanX = box.max.x - box.min.x;
        const spanZ = box.max.z - box.min.z;
        const spanY = box.max.y - box.min.y;

        if (spanY < 1.8) continue; // skip SimLab human mannequin

        if (Math.max(spanX, spanZ) > 120) {
          const splitMeshes = splitMeshIntoBuildingClusters(m, 5.0);
          for (const sm of splitMeshes) clusterGroup.add(sm);
        } else {
          // Bake world transform into a standalone Y-up mesh
          m.updateMatrixWorld(true);
          const clonedGeom = m.geometry.clone();
          clonedGeom.applyMatrix4(m.matrixWorld);
          clonedGeom.computeBoundingBox();
          const minY = clonedGeom.boundingBox.min.y;
          clonedGeom.translate(0, -minY, 0);
          clonedGeom.computeBoundingBox();
          const sm = new THREE.Mesh(clonedGeom, m.material);
          sm.castShadow = true;
          sm.receiveShadow = true;
          sm.name = m.name || "Building";
          clusterGroup.add(sm);
        }
      }
      activeContainer = clusterGroup;
      useBakedYAxis = true;
    } else if (cfg.centerModelPivot) {
      const bbox = new THREE.Box3().setFromObject(modelScene);
      const center = bbox.getCenter(new THREE.Vector3());
      modelScene.position.set(-center.x, -bbox.min.y, -center.z);
    }

    activeContainer.updateMatrixWorld(true);
    const entries = [];
    let meshCounter = 0;

    activeContainer.traverse((obj) => {
      if (!obj.isMesh) return;
      obj.castShadow = true;
      obj.receiveShadow = true;

      if (lodKey === "LOD1") {
        obj.material = new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          roughness: 0.36,
          metalness: 0.32,
          emissive: new THREE.Color(0x082f49),
          emissiveIntensity: 0.3,
        });
      } else if (obj.material) {
        obj.material = obj.material.clone();
        if (!obj.material.map && obj.material.color) {
          obj.material.side = THREE.DoubleSide;
          if (obj.material.roughness > 0.9) obj.material.roughness = 0.52;
        }
      }

      obj.geometry.computeBoundingBox();
      obj.updateMatrixWorld(true);
      const worldBox = obj.geometry.boundingBox.clone().applyMatrix4(obj.matrixWorld);

      // Walk up parent chain to inherit GLB extras (handles multi-mesh features like #78/#79)
      const mergedExtras = {};
      let cur = obj;
      while (cur) {
        if (cur.userData) {
          for (const [k, v] of Object.entries(cur.userData)) {
            if (mergedExtras[k] === undefined && v !== null && v !== undefined) {
              mergedExtras[k] = v;
            }
          }
        }
        cur = cur.parent;
      }

      const featureIdx =
        mergedExtras.featureIdx !== undefined ? mergedExtras.featureIdx : meshCounter;

      entries.push({
        mesh: obj,
        index: meshCounter,
        featureIdx,
        layerId: mergedExtras.layerId ?? null,
        extrasId: mergedExtras.id ?? null,
        extrasNama: mergedExtras.nama ?? mergedExtras.name ?? null,
        extrasJenis: mergedExtras.jenis ?? mergedExtras.type ?? null,
        nodeName: obj.name || null,
        baseBox: worldBox,
      });
      meshCounter++;
    });

    group.add(activeContainer);
    return {
      id: cfg.id,
      lodKey,
      group,
      entries,
      useBakedYAxis,
    };
  }

  async ensureLodLoaded(lodKey) {
    if (this.lodGroups[lodKey]) return this.lodGroups[lodKey];
    const cfgList = this.calibration.lods?.[lodKey] || [];
    const lodGroup = new THREE.Group();
    lodGroup.name = `GROUP_${lodKey}`;

    const instances = await Promise.all(
      cfgList.map((cfg) => this._loadSingleModelInstance(lodKey, cfg))
    );

    for (const inst of instances) {
      lodGroup.add(inst.group);
    }

    this.lodGroups[lodKey] = lodGroup;
    this.modelInstances[lodKey] = instances;
    this.buildingsRoot.add(lodGroup);
    return lodGroup;
  }

  _applyModelCalibration(lodKey, inst, cfg) {
    const { group, entries, useBakedYAxis } = inst;
    const exag = this.state.terrain3D ? this.state.verticalExaggeration : 0.0;
    const origin = this.metadata.sceneOriginUtm;
    const sceneXZ = utmToScene(cfg.originEasting, cfg.originNorthing, origin);

    group.position.set(sceneXZ.x, 0, sceneXZ.z);
    group.rotation.set(0, -THREE.MathUtils.degToRad(cfg.rotationDeg || 0), 0);
    group.scale.setScalar(cfg.scale || 1.0);
    group.updateMatrixWorld(true);

    const rotRad = THREE.MathUtils.degToRad(cfg.rotationDeg || 0);
    const cosR = Math.cos(rotRad);
    const sinR = Math.sin(rotRad);
    const s = cfg.scale || 1.0;

    const landmarkBaseDtm =
      sampleRasterBilinear(this.rasters.dtm, cfg.originEasting, cfg.originNorthing) ?? 0;

    for (const entry of entries) {
      const b = entry.baseBox;
      const cxLocal = (b.min.x + b.max.x) * 0.5 * s;
      const czLocal = (b.min.z + b.max.z) * 0.5 * s;
      const dx = (b.max.x - b.min.x) * s;
      const dz = (b.max.z - b.min.z) * s;
      const height = (b.max.y - b.min.y) * s;

      const wx = cxLocal * cosR - czLocal * sinR;
      const wz = cxLocal * sinR + czLocal * cosR;
      const easting = cfg.originEasting + wx;
      const northing = cfg.originNorthing - wz;

      let groundElev = landmarkBaseDtm;
      if (cfg.snapEachMeshToDtm || cfg.snapClustersToDtm) {
        const samples = [
          [easting, northing],
          [easting - dx * 0.38, northing - dz * 0.38],
          [easting + dx * 0.38, northing - dz * 0.38],
          [easting - dx * 0.38, northing + dz * 0.38],
          [easting + dx * 0.38, northing + dz * 0.38],
        ]
          .map(([se, sn]) => sampleRasterBilinear(this.rasters.dtm, se, sn))
          .filter((v) => v !== null);
        groundElev = samples.length ? Math.min(...samples) : landmarkBaseDtm;

        const targetWorldY = (groundElev + (cfg.elevationOffset || 0)) * exag;
        if (useBakedYAxis) {
          entry.mesh.position.y = targetWorldY / s;
        } else {
          // lod1.glb has Z-up -> Y-up root matrix on parent node[106]
          entry.mesh.position.z = targetWorldY / s;
        }
      } else {
        const targetWorldY = (landmarkBaseDtm + (cfg.elevationOffset || 0)) * exag;
        group.position.y = targetWorldY;
      }

      const dtmCenter = sampleRasterBilinear(this.rasters.dtm, easting, northing);
      const dsmCenter = sampleRasterBilinear(this.rasters.dsm, easting, northing);
      const slopeCenter = sampleRasterBilinear(this.rasters.slope, easting, northing);
      const lcCode = sampleRasterNearest(this.rasters.landcover, easting, northing);
      const [lon, lat] = utm50sToWgs84(easting, northing);

      const lookup =
        cfg.id === "lod1_kipp" ? this.lod1Attributes[String(entry.featureIdx)] || null : null;

      entry.mesh.userData.buildingInfo = {
        lod: lodKey,
        modelId: cfg.id,
        modelLabel: cfg.label,
        featureIdx: entry.featureIdx,
        layerId: entry.layerId,
        attrId:
          lookup?.id ??
          entry.extrasId ??
          `${cfg.id.toUpperCase()}-${String(entry.featureIdx).padStart(2, "0")}`,
        attrNama: lookup?.nama ?? entry.extrasNama ?? null,
        attrJenis: lookup?.jenis ?? entry.extrasJenis ?? null,
        nodeName: entry.nodeName,
        easting,
        northing,
        lon,
        lat,
        dtmElev: dtmCenter ?? groundElev,
        dsmElev: dsmCenter,
        slopeDeg: slopeCenter,
        landCoverClass: lcCode ? classifyLandCover(lcCode) : null,
        modelHeight: height,
        footprintSpan: [dx, dz],
      };
    }
  }

  applyCalibrationForLod(lodKey) {
    const instances = this.modelInstances[lodKey] || [];
    const cfgList = this.calibration.lods?.[lodKey] || [];
    for (const inst of instances) {
      const cfg = cfgList.find((c) => c.id === inst.id);
      if (cfg) this._applyModelCalibration(lodKey, inst, cfg);
    }
    if (this.selectionBoxHelper && this.selectedMesh) {
      this.selectionBoxHelper.update();
    }
  }

  _syncLodVisibility() {
    for (const key of ["LOD1", "LOD2", "LOD3"]) {
      const grp = this.lodGroups[key];
      if (grp) {
        grp.visible = this.state.buildingsVisible && this.state.activeLod === key;
      }
    }
  }

  async updateState(patch) {
    const prevTerrainNeedsUpdate =
      patch.terrain3D !== undefined ||
      patch.surfaceMode !== undefined ||
      patch.verticalExaggeration !== undefined;

    Object.assign(this.state, patch);

    if (patch.activeLod !== undefined || patch.buildingsVisible !== undefined) {
      this._syncLodVisibility();
      if (patch.activeLod !== undefined) {
        this.clearSelection();
      }
    }

    if (patch.activeLod && !this.lodGroups[patch.activeLod]) {
      await this.ensureLodLoaded(patch.activeLod);
      this.applyCalibrationForLod(patch.activeLod);
      this._syncLodVisibility();
    }

    if (prevTerrainNeedsUpdate) {
      this._updateTerrainHeights();
    }

    if (this.terrainMesh) {
      const u = this.terrainMesh.material.uniforms;
      u.uOrthoVisible.value = this.state.orthoVisible ? 1.0 : 0.0;
      u.uOrthoOpacity.value = this.state.orthoOpacity;
      u.uHillVisible.value = this.state.hillshadeVisible ? 1.0 : 0.0;
      u.uHillOpacity.value = this.state.hillshadeOpacity;
      u.uSlopeVisible.value = this.state.slopeVisible ? 1.0 : 0.0;
      u.uSlopeOpacity.value = this.state.slopeOpacity;
      u.uLandCoverVisible.value = this.state.landCoverVisible ? 1.0 : 0.0;
      u.uLandCoverOpacity.value = this.state.landCoverOpacity;
      u.uLayerOrder.value = this.state.layerOrder;
      u.uContourVisible.value = this.state.contourVisible ? 1.0 : 0.0;
    }

    if (patch.autoOrbit !== undefined && this.controls) {
      this.controls.autoRotate = this.state.autoOrbit;
      this.controls.autoRotateSpeed = 0.65;
    }
  }

  updateCalibrationModel(lodKey, modelId, params) {
    const list = this.calibration.lods?.[lodKey] || [];
    const cfg = list.find((c) => c.id === modelId);
    if (cfg) {
      Object.assign(cfg, params);
      this.applyCalibrationForLod(lodKey);
    }
    return this.calibration;
  }

  focusLandmark(preset) {
    const origin = this.metadata.sceneOriginUtm;
    const exag = this.state.terrain3D ? this.state.verticalExaggeration : 0.0;

    const flyTo = (easting, northing, dx, dy, dz, targetOffsetY = 12) => {
      const p = utmToScene(easting, northing, origin);
      const ground = (sampleRasterBilinear(this.rasters.dtm, easting, northing) ?? 25) * exag;
      this.controls.target.set(p.x, ground + targetOffsetY, p.z);
      this.camera.position.set(p.x + dx, ground + dy, p.z + dz);
    };

    if (preset === "overview") {
      const c = this.metadata.areaCenterUtm;
      flyTo(c[0], c[1], 1200, 1500, 1750, 0);
    } else if (preset === "ikn") {
      flyTo(466381.34, 9893878.98, 200, 175, 240, 14);
    } else if (preset === "perumahan") {
      flyTo(467015.94, 9892312.98, 250, 190, 290, 8);
    } else if (preset === "masjid") {
      flyTo(468891.0, 9891837.5, 250, 195, 290, 20);
    } else if (preset === "gereja") {
      flyTo(468762.0, 9891610.0, 145, 130, 175, 14);
    }
    this.controls.update();
  }

  resetCamera(mode = "overview") {
    this.focusLandmark(mode);
  }

  zoomStep(factor) {
    const dir = new THREE.Vector3().subVectors(this.camera.position, this.controls.target);
    const dist = dir.length();
    const nextDist = THREE.MathUtils.clamp(dist * factor, this.controls.minDistance, this.controls.maxDistance);
    dir.setLength(nextDist);
    this.camera.position.copy(this.controls.target).add(dir);
    this.controls.update();
  }

  snapNorth() {
    const offset = new THREE.Vector3().subVectors(this.camera.position, this.controls.target);
    const horizDist = Math.hypot(offset.x, offset.z);
    this.camera.position.set(
      this.controls.target.x,
      this.controls.target.y + offset.y,
      this.controls.target.z + Math.max(10, horizDist)
    );
    this.controls.update();
  }

  toggleTilt() {
    const offset = new THREE.Vector3().subVectors(this.camera.position, this.controls.target);
    const r = offset.length();
    const polar = Math.acos(THREE.MathUtils.clamp(offset.y / r, -1, 1));
    const targetPolar = polar < 0.45 ? 0.92 : 0.08;
    const az = Math.atan2(offset.x, offset.z);
    this.camera.position.set(
      this.controls.target.x + r * Math.sin(targetPolar) * Math.sin(az),
      this.controls.target.y + r * Math.cos(targetPolar),
      this.controls.target.z + r * Math.sin(targetPolar) * Math.cos(az)
    );
    this.controls.update();
  }

  clearSelection() {
    if (this.selectedMesh && this.selectedOrigMaterials) {
      this.selectedMesh.material = this.selectedOrigMaterials;
    }
    this.selectedMesh = null;
    this.selectedOrigMaterials = null;
    if (this.selectionBoxHelper) {
      this.scene.remove(this.selectionBoxHelper);
      this.selectionBoxHelper.dispose();
      this.selectionBoxHelper = null;
    }
    if (this.terrainMesh) {
      this.terrainMesh.material.uniforms.uHighlightWorldXZ.value.set(0, 0, 0);
    }
  }

  _highlightMesh(mesh) {
    this.clearSelection();
    this.selectedMesh = mesh;
    this.selectedOrigMaterials = mesh.material;

    const hlMat = mesh.material.clone
      ? mesh.material.clone()
      : new THREE.MeshStandardMaterial({ color: 0x38bdf8 });
    if (hlMat.emissive) {
      hlMat.emissive.setHex(0x0284c7);
      hlMat.emissiveIntensity = 0.85;
    }
    mesh.material = hlMat;

    this.selectionBoxHelper = new THREE.BoxHelper(mesh, 0x38bdf8);
    this.scene.add(this.selectionBoxHelper);
  }

  _bindEvents() {
    const dom = this.renderer.domElement;

    this._onResize = () => {
      if (!this.container || this._disposed) return;
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
      this._emitCameraMetrics();
    };
    window.addEventListener("resize", this._onResize);

    this._onPointerDown = (e) => {
      this._pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    this._onPointerMove = (e) => {
      const now = performance.now();
      if (now - this._lastHoverEmit < 45) return;
      this._lastHoverEmit = now;

      const rect = dom.getBoundingClientRect();
      this._pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this._pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this._raycaster.setFromCamera(this._pointer, this.camera);

      if (this.terrainMesh) {
        const hits = this._raycaster.intersectObject(this.terrainMesh, false);
        if (hits.length > 0) {
          const p = hits[0].point;
          const { easting, northing } = sceneToUtm(p.x, p.z, this.metadata.sceneOriginUtm);
          const [lon, lat] = utm50sToWgs84(easting, northing);
          const dtmElev = sampleRasterBilinear(this.rasters.dtm, easting, northing);
          const dsmElev = sampleRasterBilinear(this.rasters.dsm, easting, northing);
          const slopeDeg = sampleRasterBilinear(this.rasters.slope, easting, northing);
          const lcCode = sampleRasterNearest(this.rasters.landcover, easting, northing);
          this.callbacks.onCursorMove?.({
            easting,
            northing,
            lon,
            lat,
            dtmElev,
            dsmElev,
            slopeDeg,
            landCoverClass: lcCode ? classifyLandCover(lcCode) : null,
          });
        }
      }
    };

    this._onPointerUp = (e) => {
      if (!this._pointerDownPos) return;
      const dist = Math.hypot(
        e.clientX - this._pointerDownPos.x,
        e.clientY - this._pointerDownPos.y
      );
      this._pointerDownPos = null;
      if (dist > 5) return;

      const rect = dom.getBoundingClientRect();
      this._pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this._pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this._raycaster.setFromCamera(this._pointer, this.camera);

      if (this.state.inspectMode === "building" && this.state.buildingsVisible) {
        const activeGroup = this.lodGroups[this.state.activeLod];
        if (activeGroup && activeGroup.visible) {
          const hits = this._raycaster.intersectObject(activeGroup, true);
          if (hits.length > 0) {
            const hitMesh = hits[0].object;
            this._highlightMesh(hitMesh);
            const info = hitMesh.userData.buildingInfo;
            if (info) {
              this.callbacks.onSelectObject?.({ type: "building", ...info });
              return;
            }
          }
        }
      }

      if (this.terrainMesh) {
        const hits = this._raycaster.intersectObject(this.terrainMesh, false);
        if (hits.length > 0) {
          this.clearSelection();
          const p = hits[0].point;
          this.terrainMesh.material.uniforms.uHighlightWorldXZ.value.set(p.x, p.z, 18.0);
          const { easting, northing } = sceneToUtm(p.x, p.z, this.metadata.sceneOriginUtm);
          const [lon, lat] = utm50sToWgs84(easting, northing);
          const dtmElev = sampleRasterBilinear(this.rasters.dtm, easting, northing);
          const dsmElev = sampleRasterBilinear(this.rasters.dsm, easting, northing);
          const slopeDeg = sampleRasterBilinear(this.rasters.slope, easting, northing);
          const hillshade = sampleRasterBilinear(this.rasters.hillshade, easting, northing);
          const lcCode = sampleRasterNearest(this.rasters.landcover, easting, northing);
          this.callbacks.onSelectObject?.({
            type: "terrain",
            easting,
            northing,
            lon,
            lat,
            dtmElev,
            dsmElev,
            ndsmElev:
              dtmElev !== null && dsmElev !== null ? Math.max(0, dsmElev - dtmElev) : null,
            slopeDeg,
            slopeClass: classifySlope(slopeDeg),
            hillshade,
            landCoverClass: lcCode ? classifyLandCover(lcCode) : "Di luar cakupan",
          });
        }
      }
    };

    dom.addEventListener("pointerdown", this._onPointerDown);
    dom.addEventListener("pointermove", this._onPointerMove);
    dom.addEventListener("pointerup", this._onPointerUp);
  }

  _emitCameraMetrics() {
    if (!this.camera || !this.controls || !this.container) return;
    const offset = new THREE.Vector3().subVectors(this.camera.position, this.controls.target);
    const azimuth = Math.atan2(offset.x, offset.z);
    const dist = offset.length();
    const vFov = THREE.MathUtils.degToRad(this.camera.fov);
    const h = this.container.clientHeight || 800;
    const metersPerPx = (2 * dist * Math.tan(vFov / 2)) / h;

    const niceMeters = [10, 20, 50, 100, 200, 500, 1000, 2000];
    let chosenMeters = 200;
    let barPx = 90;
    for (const m of niceMeters) {
      const px = m / metersPerPx;
      if (px >= 60 && px <= 135) {
        chosenMeters = m;
        barPx = Math.round(px);
        break;
      }
    }
    this.callbacks.onCameraChange?.({
      azimuthRad: azimuth,
      scaleMeters: chosenMeters,
      scalePx: barPx,
    });
  }

  _animate() {
    if (this._disposed) return;
    this._animFrame = requestAnimationFrame(() => this._animate());
    this.controls?.update();
    this.renderer?.render(this.scene, this.camera);
  }

  dispose() {
    this._disposed = true;
    cancelAnimationFrame(this._animFrame);
    window.removeEventListener("resize", this._onResize);
    if (this.renderer?.domElement) {
      const dom = this.renderer.domElement;
      dom.removeEventListener("pointerdown", this._onPointerDown);
      dom.removeEventListener("pointermove", this._onPointerMove);
      dom.removeEventListener("pointerup", this._onPointerUp);
    }
    this.controls?.dispose();
    this.renderer?.dispose();
  }
}
