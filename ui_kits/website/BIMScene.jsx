/* global React */
// BIMScene — Sequential BIM Lifecycle Timeline
// 11 stages emerging one-by-one around a central cube along a futuristic orbital path.
// Aqua wireframes, navy background. Each stage is a miniature building + label sprite.

const { useEffect, useRef, useState } = React;

// Stage definitions in order — BIM lifecycle per reference "Life cycle of the construction"
const STAGES = [
  { id: 'programming',  label: 'Programming' },
  { id: 'conceptual',   label: 'Conceptual Design' },
  { id: 'detailed',     label: 'Detailed Project' },
  { id: 'analysis',     label: 'Analysis' },
  { id: 'documentation',label: 'Documentation' },
  { id: 'fabrication',  label: 'Fabrication' },
  { id: 'time_cost',    label: '4D Time / 5D Cost' },
  { id: 'construction', label: 'Construction Logic' },
  { id: 'operation',    label: 'Operation & Maintenance' },
  { id: 'renovation',   label: 'Renovation' },
  { id: 'demolition',   label: 'Demolition' },
];

function makeLabelSprite(THREE, text, active) {
  const canvas = document.createElement('canvas');
  const w = 512, h = 128;
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0,0,w,h);
  ctx.font = '500 40px Outfit, system-ui, sans-serif';
  ctx.fillStyle = active ? '#ffffff' : 'rgba(230, 244, 255, 0.7)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // No shadow / glow — keep typography clean and transparent.
  ctx.fillText(text, w/2, h/2);
  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 4;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(6, 1.5, 1);
  sprite._canvas = canvas;
  sprite._tex = tex;
  return sprite;
}

// ── Embossed wedge label ──
// Produces a thin raised plate sitting on a pie-slice top face with the stage
// name rendered as raised (embossed) lettering. Uses dual canvas: a color map
// (soft aqua/white shading) + a bump map so real lights react to the letter
// relief. Reads as professionally engraved / raised metal type.
function buildEmbossedLabel(THREE, text, stageIndex, options = {}) {
  const {
    planeWidth = 3.4,
    planeHeight = 0.95,
    raise = 0.02,            // physical lift above wedge top
    bumpScale = 0.35,        // strength of the "raised" relief
  } = options;

  const W = 1024, H = 256;

  // ── Color / albedo canvas (aqua metallic lettering) ──
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = W; colorCanvas.height = H;
  const cctx = colorCanvas.getContext('2d');
  // Transparent bg so the wedge color shows through around the lettering.
  cctx.clearRect(0, 0, W, H);
  const fontStack = '700 120px Outfit, "SF Pro Display", system-ui, sans-serif';
  cctx.font = fontStack;
  cctx.textAlign = 'center';
  cctx.textBaseline = 'middle';
  // Bottom shadow (depth cue)
  cctx.fillStyle = 'rgba(0, 14, 28, 0.85)';
  cctx.fillText(text, W/2 + 3, H/2 + 4);
  // Main aqua-tinted fill — vertical gradient from bright top to deeper mid
  const grad = cctx.createLinearGradient(0, H/2 - 60, 0, H/2 + 60);
  grad.addColorStop(0.0, '#e8f9ff');
  grad.addColorStop(0.5, '#4FC8F4');
  grad.addColorStop(1.0, '#1d6a90');
  cctx.fillStyle = grad;
  cctx.fillText(text, W/2, H/2);
  // Top highlight sliver for crisp top edge of each letter
  cctx.save();
  cctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  cctx.fillText(text, W/2, H/2 - 1.5);
  cctx.globalCompositeOperation = 'destination-in';
  // Keep only the top ~25% of each letter for the highlight
  const hiGrad = cctx.createLinearGradient(0, H/2 - 50, 0, H/2 + 10);
  hiGrad.addColorStop(0, 'rgba(0,0,0,1)');
  hiGrad.addColorStop(1, 'rgba(0,0,0,0)');
  cctx.fillStyle = hiGrad;
  cctx.fillRect(0, 0, W, H);
  cctx.restore();

  // ── Bump map canvas (pure luminance: white letters on black = raised) ──
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = W; bumpCanvas.height = H;
  const bctx = bumpCanvas.getContext('2d');
  bctx.fillStyle = '#000';
  bctx.fillRect(0, 0, W, H);
  bctx.font = fontStack;
  bctx.textAlign = 'center';
  bctx.textBaseline = 'middle';
  bctx.fillStyle = '#ffffff';
  bctx.fillText(text, W/2, H/2);
  // Slight blur via shadow pass for softer relief — draw again with shadow
  bctx.shadowColor = 'rgba(255,255,255,0.6)';
  bctx.shadowBlur = 6;
  bctx.fillText(text, W/2, H/2);

  const colorTex = new THREE.CanvasTexture(colorCanvas);
  colorTex.anisotropy = 8;
  colorTex.colorSpace = THREE.SRGBColorSpace || 3001;
  const bumpTex = new THREE.CanvasTexture(bumpCanvas);
  bumpTex.anisotropy = 8;

  const geo = new THREE.PlaneGeometry(planeWidth, planeHeight, 1, 1);
  geo.rotateX(-Math.PI / 2);   // lay flat, face up

  const mat = new THREE.MeshStandardMaterial({
    map: colorTex,
    bumpMap: bumpTex,
    bumpScale: bumpScale,
    transparent: true,
    metalness: 0.65,
    roughness: 0.35,
    // Fully opaque letters, transparent gaps — depth-test friendly
    alphaTest: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = raise;
  mesh._colorTex = colorTex;
  mesh._bumpTex = bumpTex;
  return mesh;
}

// ── Per-stage 3D icons that rise from the wedge when active ──
// Each stage has its own distinct model. Starts sunken under the wedge; animates
// up into view only when its stage is the active one (handled in the render loop).
function buildStageIcon(THREE, stageIndex) {
  const AQUA = 0x4FC8F4;
  const AQUA_SOFT = 0x7fdcff;
  const WHITE = 0xffffff;
  const WARM = 0xffe8b3;

  const wireMat = (op = 0.95, col = AQUA) =>
    new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: op });
  const fillMat = (op = 0.22, col = AQUA_SOFT) =>
    new THREE.MeshStandardMaterial({ color: col, transparent: true, opacity: op, metalness: 0.15, roughness: 0.5, emissive: col, emissiveIntensity: 0.15 });
  const edgeOf = (geo, op = 1, col = AQUA) =>
    new THREE.LineSegments(new THREE.EdgesGeometry(geo), wireMat(op, col));

  const g = new THREE.Group();

  // Stage 0 — Programming: 3D sketch/briefing sheet with table rows + header
  if (stageIndex === 0) {
    // Main sheet
    const sheetW = 1.5, sheetD = 1.1, sheetH = 0.05;
    const sheetGeo = new THREE.BoxGeometry(sheetW, sheetH, sheetD);
    const sheetMat = new THREE.MeshStandardMaterial({
      color: 0xf4f8fb,
      metalness: 0.0,
      roughness: 0.8,
      emissive: 0x223a52,
      emissiveIntensity: 0.08,
    });
    const sheet = new THREE.Mesh(sheetGeo, sheetMat);
    sheet.position.y = sheetH / 2;
    g.add(sheet);
    // Subtle edge
    g.add(edgeOf(sheetGeo, 0.55, 0x4FC8F4)).position.y = sheetH / 2;

    // Title bar (top of sheet, dark aqua)
    const titleGeo = new THREE.BoxGeometry(sheetW * 0.92, 0.012, 0.16);
    const titleMat = new THREE.MeshStandardMaterial({
      color: 0x2B3D4F, emissive: 0x4FC8F4, emissiveIntensity: 0.5, roughness: 0.4, metalness: 0.2,
    });
    const titleBar = new THREE.Mesh(titleGeo, titleMat);
    titleBar.position.set(0, sheetH + 0.008, -sheetD / 2 + 0.13);
    g.add(titleBar);

    // Table header divider
    const hdrMat = new THREE.LineBasicMaterial({ color: 0x2B3D4F, transparent: true, opacity: 0.9 });
    g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-sheetW/2 + 0.08, sheetH + 0.002, -sheetD/2 + 0.32),
      new THREE.Vector3( sheetW/2 - 0.08, sheetH + 0.002, -sheetD/2 + 0.32),
    ]), hdrMat));

    // Vertical column dividers (3 columns)
    [-sheetW/2 + 0.55, 0.1].forEach(x => {
      g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(x, sheetH + 0.002, -sheetD/2 + 0.22),
        new THREE.Vector3(x, sheetH + 0.002,  sheetD/2 - 0.08),
      ]), hdrMat));
    });

    // Row lines + cell "text" as small aqua bars
    const rowCount = 5;
    const rowStart = -sheetD/2 + 0.42;
    const rowEnd   =  sheetD/2 - 0.08;
    const rowStep  = (rowEnd - rowStart) / rowCount;
    const lineMat = new THREE.LineBasicMaterial({ color: 0xB6CFDE, transparent: true, opacity: 0.85 });
    for (let r = 0; r < rowCount; r++) {
      const zr = rowStart + r * rowStep;
      // row underline
      g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-sheetW/2 + 0.08, sheetH + 0.002, zr + rowStep),
        new THREE.Vector3( sheetW/2 - 0.08, sheetH + 0.002, zr + rowStep),
      ]), lineMat));
      // cells — small raised colored bars like filled content
      const cellCols = [
        { x: -sheetW/2 + 0.32, w: 0.36, col: 0x4FC8F4 },
        { x: -sheetW/2 + 0.82, w: 0.50, col: 0x7fdcff },
        { x:  sheetW/2 - 0.33, w: 0.38, col: 0xCBEAFB },
      ];
      cellCols.forEach((c, ci) => {
        // vary fill — skip occasional cells so it reads like a partially-filled brief
        if ((r + ci) % 4 === 3) return;
        const bw = c.w * (0.6 + 0.35 * ((r * 7 + ci * 3) % 5) / 5);
        const bGeo = new THREE.BoxGeometry(bw, 0.008, 0.05);
        const bMat = new THREE.MeshStandardMaterial({
          color: c.col, emissive: c.col, emissiveIntensity: 0.4, roughness: 0.4, metalness: 0.15,
        });
        const bar = new THREE.Mesh(bGeo, bMat);
        bar.position.set(c.x - (c.w - bw) / 2, sheetH + 0.007, zr + rowStep / 2);
        g.add(bar);
      });
    }

    // Floating pencil above the sheet (slightly angled)
    const pencilLen = 0.9;
    const pencilGeo = new THREE.CylinderGeometry(0.025, 0.025, pencilLen, 8);
    const pencilMat = new THREE.MeshStandardMaterial({
      color: 0xf4c542, roughness: 0.5, metalness: 0.1,
      emissive: 0xb27a00, emissiveIntensity: 0.2,
    });
    const pencil = new THREE.Mesh(pencilGeo, pencilMat);
    pencil.position.set(sheetW / 2 - 0.05, 0.28, sheetD / 2 - 0.15);
    pencil.rotation.set(0, Math.PI / 5, Math.PI / 2 - 0.35);
    g.add(pencil);
    // Pencil tip
    const tipGeo = new THREE.ConeGeometry(0.025, 0.1, 8);
    const tipMat = new THREE.MeshStandardMaterial({ color: 0x222, roughness: 0.6 });
    const tip = new THREE.Mesh(tipGeo, tipMat);
    tip.position.copy(pencil.position);
    tip.translateX(-0.45 * Math.cos(pencil.rotation.z));
    tip.translateY(-0.45 * Math.sin(pencil.rotation.z));
    tip.rotation.copy(pencil.rotation);
    g.add(tip);

    g.rotation.y = Math.PI;  // face the outside (readable from camera side)
    g.scale.setScalar(0.9);
    return g;
  }

  // Fallback for other stages: use existing iconic builders (still rise on activation).
  const builders = window.ICONIC_STAGE_BUILDERS;
  if (builders && builders[stageIndex]) {
    const legacy = builders[stageIndex](THREE);
    legacy.scale.setScalar(0.55);
    return legacy;
  }
  return g;
}

// ── Stage-specific model factories ──
// Each builds a distinct 3D object that tells the story of that lifecycle stage.

const AQUA = 0x4FC8F4;
const AQUA_SOFT = 0x7fdcff;
const NAVY = 0x2B3D4F;

function wire(THREE, geo, opacity = 0.9, color = AQUA) {
  return new THREE.LineSegments(
    new THREE.EdgesGeometry(geo),
    new THREE.LineBasicMaterial({ color, transparent: true, opacity })
  );
}
function fillMesh(THREE, geo, opacity = 0.08, color = AQUA_SOFT) {
  return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity }));
}

// 01 Programming — clipboard with checklist lines
function stageProgramming(THREE) {
  const g = new THREE.Group();
  // Clipboard board (paper sheet, slightly tilted)
  const board = new THREE.Group();
  const paper = new THREE.BoxGeometry(1.6, 0.05, 2.1);
  board.add(wire(THREE, paper, 0.95));
  board.add(fillMesh(THREE, paper, 0.12));
  // Clip at top
  const clip = new THREE.BoxGeometry(0.6, 0.12, 0.2);
  const clipMesh = wire(THREE, clip, 1);
  clipMesh.position.set(0, 0.08, -0.95);
  board.add(clipMesh);
  // Checklist rows (short horizontal aqua lines as "text")
  const rowMat = new THREE.LineBasicMaterial({ color: AQUA, transparent: true, opacity: 0.9 });
  for (let i = 0; i < 6; i++) {
    const y = 0.06;
    const z = -0.65 + i * 0.25;
    // checkbox
    const boxGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(0.14, 0.01, 0.14));
    const box = new THREE.LineSegments(boxGeo, rowMat);
    box.position.set(-0.55, y, z);
    board.add(box);
    // line
    const len = 0.7 + (i % 3) * 0.15;
    const pts = [new THREE.Vector3(-0.3, y, z), new THREE.Vector3(-0.3 + len, y, z)];
    board.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), rowMat));
  }
  // Pencil floating above
  const pencil = new THREE.BoxGeometry(0.08, 0.08, 1.1);
  const pencilMesh = wire(THREE, pencil, 0.85);
  pencilMesh.position.set(0.6, 0.45, 0.2);
  pencilMesh.rotation.set(0.2, 0.35, 0.15);
  board.add(pencilMesh);
  board.rotation.x = -Math.PI / 8;
  board.position.y = 0.3;
  g.add(board);
  return g;
}

// 02 Conceptual Design — abstract massing blocks of varying heights
function stageConceptual(THREE) {
  const g = new THREE.Group();
  const blocks = [
    { x: -0.7, h: 1.2, w: 0.55, d: 0.55 },
    { x: 0,    h: 2.0, w: 0.6,  d: 0.6  },
    { x: 0.75, h: 1.6, w: 0.5,  d: 0.5  },
    { x: -0.1, h: 0.8, w: 0.9,  d: 0.35, z: 0.8 },
  ];
  blocks.forEach(b => {
    const geo = new THREE.BoxGeometry(b.w, b.h, b.d);
    const w = wire(THREE, geo, 0.95);
    const f = fillMesh(THREE, geo, 0.1);
    w.position.set(b.x, b.h / 2, b.z || 0);
    f.position.copy(w.position);
    g.add(w); g.add(f);
  });
  return g;
}

// 03 Architecture Design — detailed tower with window grid
function stageArchitecture(THREE) {
  const g = new THREE.Group();
  const floors = 8, w = 1.0, d = 1.0, h = 0.3;
  for (let i = 0; i < floors; i++) {
    const geo = new THREE.BoxGeometry(w, h, d);
    const mesh = wire(THREE, geo, 0.92);
    mesh.position.y = 0.2 + i * h;
    g.add(mesh);
    // Window stripes
    const stripeMat = new THREE.LineBasicMaterial({ color: AQUA, transparent: true, opacity: 0.55 });
    [-0.51, 0.51].forEach(xOff => {
      for (let wI = 0; wI < 3; wI++) {
        const zW = -0.35 + wI * 0.35;
        const pts = [new THREE.Vector3(xOff, 0.2 + i*h - h/2 + 0.06, zW), new THREE.Vector3(xOff, 0.2 + i*h + h/2 - 0.06, zW)];
        g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), stripeMat));
      }
    });
  }
  // Rooftop mast
  const mast = new THREE.BoxGeometry(0.08, 0.5, 0.08);
  const mastMesh = wire(THREE, mast, 1);
  mastMesh.position.y = 0.2 + floors * h + 0.25;
  g.add(mastMesh);
  return g;
}

// 04 Reinforced Concrete / Steel — exposed structural frame (columns + beams)
function stageStructure(THREE) {
  const g = new THREE.Group();
  const cols = [-0.6, 0.6];
  const rows = [-0.6, 0.6];
  const colH = 2.4;
  const colMat = new THREE.LineBasicMaterial({ color: AQUA, transparent: true, opacity: 0.95 });
  // Vertical columns
  cols.forEach(cx => rows.forEach(cz => {
    const pts = [new THREE.Vector3(cx, 0, cz), new THREE.Vector3(cx, colH, cz)];
    g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), colMat));
  }));
  // Horizontal beams at 3 levels
  [0.8, 1.6, 2.4].forEach(y => {
    const beamMat = new THREE.LineBasicMaterial({ color: AQUA, transparent: true, opacity: 0.8 });
    // perimeter
    const corners = [
      new THREE.Vector3(-0.6, y, -0.6),
      new THREE.Vector3(0.6, y, -0.6),
      new THREE.Vector3(0.6, y, 0.6),
      new THREE.Vector3(-0.6, y, 0.6),
      new THREE.Vector3(-0.6, y, -0.6),
    ];
    g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(corners), beamMat));
    // X-brace on front face
    g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-0.6, y - 0.8, 0.6), new THREE.Vector3(0.6, y, 0.6)
    ]), beamMat));
  });
  return g;
}

// 05 Analysis Design — stress-heatmap tower (gradient by height)
function stageAnalysis(THREE) {
  const g = new THREE.Group();
  const floors = 6;
  for (let i = 0; i < floors; i++) {
    const geo = new THREE.BoxGeometry(1.1, 0.4, 1.1);
    // color lerp from navy base to bright aqua top — simulates stress gradient
    const t = i / (floors - 1);
    const r = 0.17 + t * 0.14;
    const g_ = 0.24 + t * 0.54;
    const b = 0.31 + t * 0.65;
    const col = new THREE.Color(r, g_, b);
    const fill = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.35 }));
    const w = wire(THREE, geo, 0.9, col.getHex());
    fill.position.y = 0.25 + i * 0.42;
    w.position.copy(fill.position);
    g.add(fill); g.add(w);
  }
  // Deflection arrow
  const arrowMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 });
  g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0.9, 2.6, 0), new THREE.Vector3(1.5, 2.6, 0),
    new THREE.Vector3(1.3, 2.7, 0), new THREE.Vector3(1.5, 2.6, 0), new THREE.Vector3(1.3, 2.5, 0),
  ]), arrowMat));
  return g;
}

// 06 Connection Modelling — bolted steel node (cross-joint)
function stageConnection(THREE) {
  const g = new THREE.Group();
  // Central node plate
  const plate = new THREE.BoxGeometry(0.7, 0.7, 0.12);
  g.add(wire(THREE, plate, 1));
  g.add(fillMesh(THREE, plate, 0.2));
  // Four converging beams
  const beamLen = 1.1;
  [[beamLen,0],[-beamLen,0],[0,beamLen],[0,-beamLen]].forEach(([dx,dy]) => {
    const dir = new THREE.Vector3(dx, dy, 0).normalize();
    const beam = new THREE.BoxGeometry(0.22, 0.22, beamLen);
    const mesh = wire(THREE, beam, 0.92);
    const pos = new THREE.Vector3(dx/2, dy/2, 0);
    mesh.position.copy(pos);
    mesh.lookAt(pos.clone().add(dir));
    g.add(mesh);
  });
  // Bolts (small dots on plate corners)
  const boltMat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.14, sizeAttenuation: true });
  const boltPts = new Float32Array([
    -0.25,-0.25,0.08,  0.25,-0.25,0.08,  -0.25,0.25,0.08,  0.25,0.25,0.08,
  ]);
  const boltGeo = new THREE.BufferGeometry();
  boltGeo.setAttribute('position', new THREE.BufferAttribute(boltPts, 3));
  g.add(new THREE.Points(boltGeo, boltMat));
  g.position.y = 1.1;
  g.rotation.x = Math.PI / 6;
  return g;
}

// 07 Drawings & Manufacturing — floor plan grid floating in space
function stageDrawings(THREE) {
  const g = new THREE.Group();
  const mat = new THREE.LineBasicMaterial({ color: AQUA, transparent: true, opacity: 0.9 });
  const dim = new THREE.LineBasicMaterial({ color: AQUA, transparent: true, opacity: 0.45 });
  // Outer rectangle
  const outer = [
    new THREE.Vector3(-1, 0, -0.8), new THREE.Vector3(1, 0, -0.8),
    new THREE.Vector3(1, 0, 0.8), new THREE.Vector3(-1, 0, 0.8), new THREE.Vector3(-1, 0, -0.8),
  ];
  g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(outer), mat));
  // Inner walls
  [[new THREE.Vector3(0,0,-0.8), new THREE.Vector3(0,0,0.2)],
   [new THREE.Vector3(-1,0,0), new THREE.Vector3(0.4,0,0)],
   [new THREE.Vector3(0.4,0,0), new THREE.Vector3(0.4,0,0.8)]].forEach(pts => {
    g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), mat));
  });
  // Grid lines (dim)
  for (let i = -0.75; i <= 0.75; i += 0.25) {
    g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-1, 0, i), new THREE.Vector3(1, 0, i)]), dim));
  }
  // Second sheet hovering above
  const sheet2 = g.clone();
  sheet2.position.y = 0.8;
  g.add(sheet2);
  g.position.y = 0.4;
  g.rotation.x = -0.3;
  return g;
}

// 08 Quantities & Cost — stacked bar chart tower
function stageQuantities(THREE) {
  const g = new THREE.Group();
  const bars = [
    { h: 1.6, c: AQUA },
    { h: 1.1, c: 0x7fdcff },
    { h: 0.7, c: 0xCBEAFB },
  ];
  bars.forEach((b, i) => {
    const geo = new THREE.BoxGeometry(0.5, b.h, 0.5);
    const fill = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: b.c, transparent: true, opacity: 0.35 }));
    const w = wire(THREE, geo, 0.9, b.c);
    fill.position.set(-0.7 + i * 0.7, b.h / 2, 0);
    w.position.copy(fill.position);
    g.add(fill); g.add(w);
  });
  // Dollar-like "$" mark above — use a small crossed geometry
  const markMat = new THREE.LineBasicMaterial({ color: AQUA, transparent: true, opacity: 0.9 });
  const curve = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24 * Math.PI * 2;
    curve.push(new THREE.Vector3(Math.cos(t)*0.22 + 0, Math.sin(t)*0.22 + 2.0, 0));
  }
  g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve), markMat));
  g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 1.65, 0), new THREE.Vector3(0, 2.35, 0)]), markMat));
  return g;
}

// 09 Documentation & Reports — stacked document sheets
function stageDocumentation(THREE) {
  const g = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const geo = new THREE.BoxGeometry(1.4, 0.04, 1.0);
    const w = wire(THREE, geo, 0.9);
    const f = fillMesh(THREE, geo, 0.14);
    const yOff = i * 0.15;
    const xOff = (i - 1) * 0.15;
    w.position.set(xOff, yOff + 0.3, -i * 0.1);
    w.rotation.z = (i - 1) * 0.08;
    f.position.copy(w.position);
    f.rotation.copy(w.rotation);
    g.add(w); g.add(f);
    // Text lines on top sheet
    if (i === 2) {
      const lineMat = new THREE.LineBasicMaterial({ color: AQUA, transparent: true, opacity: 0.8 });
      for (let l = 0; l < 5; l++) {
        const zL = -0.35 + l * 0.16;
        const len = 0.8 + (l % 2) * 0.3;
        const pts = [
          new THREE.Vector3(xOff - 0.5, yOff + 0.33, zL),
          new THREE.Vector3(xOff - 0.5 + len, yOff + 0.33, zL),
        ];
        const ln = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), lineMat);
        ln.rotation.z = (i - 1) * 0.08;
        g.add(ln);
      }
    }
  }
  return g;
}

// 10 Renovation — existing tower with scaffolding wireframe
function stageRenovation(THREE) {
  const g = new THREE.Group();
  // Core building
  const geo = new THREE.BoxGeometry(1.1, 2.2, 1.1);
  const core = wire(THREE, geo, 0.55);
  core.position.y = 1.1;
  g.add(core);
  g.add(fillMesh(THREE, geo, 0.1)).position?.set(0,1.1,0);
  // Scaffolding frame around (aqua, offset)
  const scaffMat = new THREE.LineBasicMaterial({ color: AQUA, transparent: true, opacity: 0.95 });
  const sOff = 0.75;
  const sH = 2.2;
  // 4 corner poles
  [[-sOff,-sOff],[sOff,-sOff],[sOff,sOff],[-sOff,sOff]].forEach(([x,z]) => {
    g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(x, 0, z), new THREE.Vector3(x, sH, z)]), scaffMat));
  });
  // Horizontal rails at 3 heights
  [0.6, 1.3, 2.0].forEach(y => {
    const pts = [
      new THREE.Vector3(-sOff, y, -sOff), new THREE.Vector3(sOff, y, -sOff),
      new THREE.Vector3(sOff, y, sOff), new THREE.Vector3(-sOff, y, sOff),
      new THREE.Vector3(-sOff, y, -sOff),
    ];
    g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), scaffMat));
  });
  // Diagonal brace (one face)
  g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(-sOff, 0, sOff), new THREE.Vector3(sOff, sH, sOff)]), scaffMat));
  return g;
}

// 11 Urban Transformation — 3-building city cluster with street
function stageUrban(THREE) {
  const g = new THREE.Group();
  const towers = [
    { x: -1.0, h: 1.6, w: 0.6, d: 0.6 },
    { x: 0,    h: 2.4, w: 0.7, d: 0.7 },
    { x: 1.0,  h: 1.2, w: 0.55, d: 0.55 },
    { x: -1.6, h: 0.9, w: 0.5, d: 0.5, z: 0.9 },
    { x: 0.9, h: 1.0, w: 0.5, d: 0.5, z: -0.9 },
  ];
  towers.forEach(t => {
    const geo = new THREE.BoxGeometry(t.w, t.h, t.d);
    const w = wire(THREE, geo, 0.9);
    const f = fillMesh(THREE, geo, 0.1);
    w.position.set(t.x, t.h / 2, t.z || 0);
    f.position.copy(w.position);
    g.add(w); g.add(f);
  });
  // Street grid ground
  const gridMat = new THREE.LineBasicMaterial({ color: AQUA, transparent: true, opacity: 0.5 });
  for (let i = -2; i <= 2; i++) {
    g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(i * 0.6, 0.01, -1.4), new THREE.Vector3(i * 0.6, 0.01, 1.4)]), gridMat));
    g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-2, 0.01, i * 0.6), new THREE.Vector3(2, 0.01, i * 0.6)]), gridMat));
  }
  return g;
}

const STAGE_BUILDERS = [
  stageProgramming,    // 01 Programming
  stageConceptual,     // 02 Conceptual Design
  stageArchitecture,   // 03 Detailed Project — reuse detailed tower
  stageAnalysis,       // 04 Analysis
  stageDocumentation,  // 05 Documentation
  stageConnection,     // 06 Fabrication — reuse bolted-node (manufacturing-ish)
  stageQuantities,     // 07 4D Time / 5D Cost
  stageStructure,      // 08 Construction Logic — reuse frame
  stageDrawings,       // 09 Operation & Maintenance — reuse blueprint sheets
  stageRenovation,     // 10 Renovation
  stageUrban,          // 11 Demolition — reuse cluster (placeholder; will swap if needed)
];

function makeStageBuilding(THREE, stageIndex) {
  const useIconic = window.__bimTweaks?.iconicStyle !== false;
  const builders = useIconic && window.ICONIC_STAGE_BUILDERS ? window.ICONIC_STAGE_BUILDERS : STAGE_BUILDERS;
  const builder = builders[stageIndex] || stageConceptual;
  const g = builder(THREE);
  // Uniform scale so all stages fit nicely on the ring
  g.scale.setScalar(0.65);
  return g;
}

function makeCentralCube(THREE) {
  const group = new THREE.Group();
  const AQUA = 0x4FC8F4;

  // Outer frame
  const outer = new THREE.BoxGeometry(2.4, 2.4, 2.4);
  const outerLine = new THREE.LineSegments(
    new THREE.EdgesGeometry(outer),
    new THREE.LineBasicMaterial({ color: AQUA, transparent: true, opacity: 0.95 })
  );
  group.add(outerLine);

  // Inner nested cube
  const inner = new THREE.BoxGeometry(1.3, 1.3, 1.3);
  const innerLine = new THREE.LineSegments(
    new THREE.EdgesGeometry(inner),
    new THREE.LineBasicMaterial({ color: AQUA, transparent: true, opacity: 0.75 })
  );
  group.add(innerLine);

  // Glowing fill
  const fill = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 2.4, 2.4),
    new THREE.MeshBasicMaterial({ color: AQUA, transparent: true, opacity: 0.06 })
  );
  group.add(fill);

  // Cross-axis lines
  const axisMat = new THREE.LineBasicMaterial({ color: AQUA, transparent: true, opacity: 0.4 });
  const axisPts = [
    [new THREE.Vector3(-1.2,0,0), new THREE.Vector3(1.2,0,0)],
    [new THREE.Vector3(0,-1.2,0), new THREE.Vector3(0,1.2,0)],
    [new THREE.Vector3(0,0,-1.2), new THREE.Vector3(0,0,1.2)],
  ];
  axisPts.forEach(([a,b]) => {
    const g = new THREE.BufferGeometry().setFromPoints([a,b]);
    group.add(new THREE.Line(g, axisMat));
  });

  return group;
}

function BIMScene({ activeStage = 0, onStageChange }) {
  const mountRef = useRef(null);
  const stateRef = useRef({});
  const reducedMotion = typeof window !== 'undefined'
    && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => {
    if (reducedMotion) return;
    const THREE = window.THREE;
    if (!THREE) { console.warn('THREE not loaded'); return; }

    const mount = mountRef.current;
    let width = Math.max(1, mount.clientWidth);
    let height = Math.max(1, mount.clientHeight);

    const scene = new THREE.Scene();
    const world = new THREE.Group();
    // Nudge the whole world to the right so Stage 01 enters from the far-right
    // of the hero area (where the user expects the "start point").
    world.position.x = (window.__bimTweaks?.offsetX) ?? 2.5;
    world.position.z = (window.__bimTweaks?.offsetZ) ?? 0;
    world.position.y = (window.__bimTweaks?.offsetY) ?? 0;
    const initialRingScale = (window.__bimTweaks?.ringScale) ?? 1.0;
    world.scale.setScalar(initialRingScale);
    scene.add(world);

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 200);
    camera.position.set(0, 8, 22);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    mount.appendChild(renderer.domElement);

    const resize = () => {
      const w = Math.max(1, mount.clientWidth);
      const h = Math.max(1, mount.clientHeight);
      if (w === width && h === height) return;
      width = w; height = h;
      camera.aspect = w/h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const ro = (typeof ResizeObserver !== 'undefined') ? new ResizeObserver(resize) : null;
    if (ro) ro.observe(mount);
    const t0 = setTimeout(resize, 50);

    // ─── Flat oval TRACK (ref-inspired) — annulus ring lying in XZ plane ───
    const ringA = 9.5;       // outer x-radius
    const ringB = 5.5;       // outer z-radius
    const trackWidth = 1.7;  // radial thickness of the walkway
    const innerRatio = (Math.max(0.5, ringA - trackWidth) / ringA);   // inner / outer
    // Build annulus as a ShapeGeometry (outer CCW, inner hole CW)
    const outerShape = new THREE.Shape();
    for (let i = 0; i <= 128; i++) {
      const t = (i / 128) * Math.PI * 2;
      const x = Math.cos(t) * ringA;
      const y = Math.sin(t) * ringB;
      if (i === 0) outerShape.moveTo(x, y); else outerShape.lineTo(x, y);
    }
    const holePath = new THREE.Path();
    for (let i = 0; i <= 128; i++) {
      const t = (i / 128) * Math.PI * 2;
      const x = Math.cos(-t) * ringA * innerRatio;   // reversed winding
      const y = Math.sin(-t) * ringB * innerRatio;
      if (i === 0) holePath.moveTo(x, y); else holePath.lineTo(x, y);
    }
    outerShape.holes.push(holePath);
    // Extrude to give the ring real 3D volume
    const trackHeight = (window.__bimTweaks?.trackHeight) ?? 0.55;
    const trackGeo = new THREE.ExtrudeGeometry(outerShape, {
      depth: trackHeight,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.04,
      bevelSegments: 2,
      curveSegments: 96,
    });
    // Rotate so extrusion points UP (track sits on ground, rises to +Y)
    trackGeo.rotateX(Math.PI / 2);
    trackGeo.computeVertexNormals();
    const trackMesh = new THREE.Mesh(
      trackGeo,
      new THREE.MeshStandardMaterial({
        color: 0x2a4560,
        metalness: 0.15,
        roughness: 0.55,
        transparent: true,
        opacity: 0.95,
        flatShading: false,
      })
    );
    trackMesh.position.y = 0;
    world.add(trackMesh);

    // Lights for shading the 3D ring
    const keyLight = new THREE.DirectionalLight(0xaad7ff, 1.2);
    keyLight.position.set(6, 10, 4);
    world.add(keyLight);
    const fillLight = new THREE.DirectionalLight(0x4fc8f4, 0.45);
    fillLight.position.set(-8, 4, -6);
    world.add(fillLight);
    const ambient = new THREE.AmbientLight(0x1a2a3a, 0.9);
    world.add(ambient);

    // ─── Hidden underglow — soft aqua point light UNDER the ring center ───
    // Gives a backlit rim effect; physical light so PBR materials respond.
    const underGlowIntensity = (window.__bimTweaks?.underGlowIntensity) ?? 2.8;
    const underGlow = new THREE.PointLight(0x4fc8f4, underGlowIntensity, 18, 1.6);
    underGlow.position.set(0, -1.2, 0);
    world.add(underGlow);

    // ─── Ground glow disc — soft aqua gradient on the floor plane ───
    // Radial gradient canvas texture, placed just below ring, reads as a light pool.
    const glowCanvas = document.createElement('canvas');
    glowCanvas.width = glowCanvas.height = 512;
    const gctx = glowCanvas.getContext('2d');
    const grad = gctx.createRadialGradient(256, 256, 0, 256, 256, 256);
    grad.addColorStop(0.0, 'rgba(79, 200, 244, 0.55)');
    grad.addColorStop(0.35, 'rgba(79, 200, 244, 0.22)');
    grad.addColorStop(0.7, 'rgba(79, 200, 244, 0.05)');
    grad.addColorStop(1.0, 'rgba(79, 200, 244, 0.0)');
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, 512, 512);
    const glowTex = new THREE.CanvasTexture(glowCanvas);
    const groundGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(ringA * 3.2, ringB * 3.2),
      new THREE.MeshBasicMaterial({
        map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        opacity: (window.__bimTweaks?.groundGlowOpacity) ?? 1.0,
      })
    );
    groundGlow.rotation.x = -Math.PI / 2;
    groundGlow.position.y = -0.01;
    world.add(groundGlow);

    // Segment separations — full 3D pie-slice WEDGES for each stage.
    // Each slice is extruded to the full track height, so the highlight color
    // covers top face + all side walls + bevel — making it feel volumetric.
    // Each tile gets its OWN material so we can animate color/emissive per-slice.
    // Base dark navy; lights up aqua as the active stage reaches it.
    // The main trackMesh below sits UNDERNEATH (invisible when tiles are opaque),
    // keeping the underlying extrusion for structural fallback.
    const TILE_GAP_RAD = 0.006;
    const tileMeshes = [];
    // Stage 01 should sit at the FRONT-RIGHT of the ring (toward camera).
    // After rotateX(π/2), world z = +sin(t)*ringB, so front = positive sin(t).
    // Place tile 0 centered around t = +π/4 (front-right quadrant).
    const STAGE_START_ANGLE = Math.PI / 4;

    // Hide the base track mesh since the per-tile wedges now occupy the full volume.
    trackMesh.visible = false;

    for (let i = 0; i < STAGES.length; i++) {
      // NOTE: Shape is built on XY and later rotateX(Math.PI/2) lays it flat.
      // Tile i is centered at ((i) / N) * 2π + STAGE_START_ANGLE on the shape plane.
      const baseStart = ((i - 0.5) / STAGES.length) * Math.PI * 2 + STAGE_START_ANGLE;
      const baseEnd = ((i + 0.5) / STAGES.length) * Math.PI * 2 + STAGE_START_ANGLE;
      const tStart = baseStart + TILE_GAP_RAD;
      const tEnd = baseEnd - TILE_GAP_RAD;
      const steps = 16;
      const shape = new THREE.Shape();
      // Outer arc (tStart → tEnd) on the XY plane
      for (let s = 0; s <= steps; s++) {
        const t = tStart + (tEnd - tStart) * (s / steps);
        const x = Math.cos(t) * ringA;
        const y = Math.sin(t) * ringB;
        if (s === 0) shape.moveTo(x, y); else shape.lineTo(x, y);
      }
      // Inner arc back (tEnd → tStart) — closes the wedge
      for (let s = steps; s >= 0; s--) {
        const t = tStart + (tEnd - tStart) * (s / steps);
        const x = Math.cos(t) * ringA * innerRatio;
        const y = Math.sin(t) * ringB * innerRatio;
        shape.lineTo(x, y);
      }
      // Extrude the wedge to the same height as the track — gives real volume
      const tileGeo = new THREE.ExtrudeGeometry(shape, {
        depth: trackHeight,
        bevelEnabled: true,
        bevelThickness: 0.03,
        bevelSize: 0.03,
        bevelSegments: 2,
        curveSegments: 12,
      });
      tileGeo.rotateX(Math.PI / 2);   // extrusion direction → +Y (up)
      tileGeo.computeVertexNormals();
      const tileMat = new THREE.MeshStandardMaterial({
        color: 0x1e3850,
        emissive: 0x000000,
        metalness: 0.18,
        roughness: 0.5,
        transparent: true,
        opacity: 1.0,
      });
      const tile = new THREE.Mesh(tileGeo, tileMat);
      tile.position.y = 0;
      world.add(tile);
      tileMeshes.push({ mesh: tile, material: tileMat, progress: 0 });
    }

    // Ring tube path — kept for progressive fill math, but now INVISIBLE (track replaces it)
    const ringSegments = 256;
    const ringPts = [];
    for (let i = 0; i <= ringSegments; i++) {
      const t = (i / ringSegments) * Math.PI * 2;
      ringPts.push(new THREE.Vector3(Math.cos(t) * ringA, 0, Math.sin(t) * ringB));
    }
    const ringCurve = new THREE.CatmullRomCurve3(ringPts, true);
    const initialRingThickness = (window.__bimTweaks?.ringThickness) ?? 0.04;
    let ringTube = new THREE.Mesh(
      new THREE.TubeGeometry(ringCurve, 256, initialRingThickness, 12, true),
      new THREE.MeshBasicMaterial({ color: 0x4FC8F4, transparent: true, opacity: 0.0 })   // hidden
    );
    world.add(ringTube);

    // Dotted tick marks on ring — 11 positions
    const tickMat = new THREE.PointsMaterial({
      color: 0x4FC8F4, size: (window.__bimTweaks?.tickSize) ?? 0.18, transparent: true, opacity: 0.9, sizeAttenuation: true,
    });
    // Tile "tread" markers — blue tick dots in the CENTER of each tile
    const trackCenterRatioA = (1 + innerRatio) / 2;
    const trackCenterRatioB = (1 + innerRatio) / 2;
    const aCtr = ringA * trackCenterRatioA;
    const bCtr = ringB * trackCenterRatioB;
    const tickPositions = new Float32Array(STAGES.length * 3);
    for (let i = 0; i < STAGES.length; i++) {
      const t = (i / STAGES.length) * Math.PI * 2 + STAGE_START_ANGLE;
      tickPositions[i*3+0] = Math.cos(t) * aCtr;
      tickPositions[i*3+1] = trackHeight + 0.06;
      tickPositions[i*3+2] = Math.sin(t) * bCtr;
    }
    const tickGeo = new THREE.BufferGeometry();
    tickGeo.setAttribute('position', new THREE.BufferAttribute(tickPositions, 3));
    world.add(new THREE.Points(tickGeo, tickMat));

    // ─── Central cube (removed per design) ───
    const center = new THREE.Group();
    world.add(center);

    // ─── Stages: buildings + labels + connector lines — placed on track center ───
    const stageGroups = [];   // {root, building, label, connector, angle, basePos}
    for (let i = 0; i < STAGES.length; i++) {
      // Match tile layout: shape-plane angle = (i/N)*2π + STAGE_START_ANGLE
      // After rotateX(π/2), world (x, z) = (cos(t)*ringA, +sin(t)*ringB).
      const t = (i / STAGES.length) * Math.PI * 2 + STAGE_START_ANGLE;
      const x = Math.cos(t) * aCtr;   // track center, not outer edge
      const z = Math.sin(t) * bCtr;

      const root = new THREE.Group();
      root.position.set(x, trackHeight, z);

      // 3D building icons removed per design direction — keep the stage clean with just labels on tiles.
      // Still create a dummy building group so the rest of the render loop doesn't break.
      const building = new THREE.Group();
      building.visible = false;
      root.add(building);

      // Labels removed — ring is clean; stage names live in the bottom timeline UI only.
      const label = makeLabelSprite(THREE, '', false);
      label.visible = false;
      label._baseScale = { x: 0, y: 0 };
      root.add(label);

      // Connector removed with icons — invisible placeholder so render loop references stay valid.
      const connGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, 0, 0),
      ]);
      const connMat = new THREE.LineBasicMaterial({ color: 0x4FC8F4, transparent: true, opacity: 0 });
      const connector = new THREE.Line(connGeo, connMat);
      connector.visible = false;
      root.add(connector);

      root.visible = false;
      world.add(root);
      stageGroups.push({ root, building, label, connector, angle: t, basePos: new THREE.Vector3(x, 0, z) });
    }

    // ─── Center-of-ring stage showcase (stages 0 and 1 only for now) ───
    // When programming is active: a connection line animates out of the wedge
    // toward the ring center, and a 3D sheet icon appears there. When the user
    // advances to conceptual design, that line+sheet fades out and a new line +
    // conceptual model fade in. From stage 2 onward, the center is empty again.
    const LINE_Y   = trackHeight + 0.05;   // scanner line runs along the ring-top plane
    const CENTER_Y_ICON = 0.02;            // icon rests on the ring's INTERIOR floor
    const CENTER_Y = CENTER_Y_ICON;        // use the floor-level Y for the icon holder
    const centerHolder = new THREE.Group();
    centerHolder.position.set(0, CENTER_Y, 0);
    world.add(centerHolder);

    // Build the center models for stages 0 and 1.
    const centerModels = [];   // one per stage (null for stages we don't decorate)
    for (let i = 0; i < STAGES.length; i++) {
      let model = null;
      if (i === 0 || i === 1 || i === 2) {
        // Reuse the existing buildStageIcon factory. It already returns a fully
        // composed 3D model per stage (Programming = sheet+table+pencil; others
        // fall back to the iconic builders, which is exactly what we want for
        // conceptual design + architecture).
        const built = (typeof buildStageIcon === 'function') ? buildStageIcon(THREE, i) : null;
        if (built) {
          // Scale — slightly smaller than calibrated, since we're tilting it
          // toward the camera (takes more vertical screen space when tilted).
          built.scale.setScalar(1.2);
          built.visible = false;
          // Orient so the icon faces the camera (camera at y=8, z=22, looking
          // at origin — so it's above and in front, looking "down" at ~20°).
          if (i === 0) {
            // Programming: currently looks like top-down view. Orbit the sheet
            // toward the camera so its face presents like an easel — tip the
            // far edge up, near edge down.
            built.rotation.x = Math.PI / 4;   // +45°: face now angles toward camera
            built.rotation.y = 0;
          } else if (i === 1 || i === 2) {
            // Conceptual / Architecture: massing — 3/4 angle from the front
            built.rotation.y = Math.PI / 6;
          }
          built.userData.__fixedOrient = true;
          // Store base opacities on every material once so we can fade the
          // whole hierarchy together.
          built.traverse(obj => {
            if (obj.material) {
              const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
              mats.forEach(m => {
                m.transparent = true;
                if (m.__centerBaseOpacity === undefined) m.__centerBaseOpacity = m.opacity ?? 1;
              });
            }
          });
          centerHolder.add(built);
          model = built;
        }
      }
      centerModels.push(model);
    }

    // Connection lines (one per decorated stage). Each is a thin dashed line
    // from the INNER EDGE of the wedge (centered on the slice) straight to
    // the ring center, rebuilt every frame for draw-in animation.
    const connectionLines = [];
    // Inner-radius along each axis (edge of slice facing interior)
    const innerA = ringA * innerRatio;
    const innerB = ringB * innerRatio;
    for (let i = 0; i < STAGES.length; i++) {
      if (i !== 0 && i !== 1 && i !== 2) { connectionLines.push(null); continue; }
      // Angular center of slice i — matches tile & stageGroup layout
      const t = (i / STAGES.length) * Math.PI * 2 + STAGE_START_ANGLE;
      // Interior middle-center of the pie slice: angular midpoint (t) at the
      // MIDDLE radius between inner and outer edges — i.e. the slice's centroid
      // projected onto the ring plane, not the inner edge.
      const midRatio = (innerRatio + 1) / 2;
      const midA = ringA * midRatio;
      const midB = ringB * midRatio;
      const startX = Math.cos(t) * midA;
      const startZ = Math.sin(t) * midB;
      const stageCenter = new THREE.Vector3(startX, LINE_Y, startZ);
      const centerPt = new THREE.Vector3(0, LINE_Y, 0);

      // ── Scanning line: a short bright segment that slides wedge → center ──
      // We draw a faint base track (solid line from wedge to center) plus a
      // small bright segment that travels along it on a loop. The bright
      // segment is a line with a per-vertex alpha gradient so its trail fades.
      const scan = new THREE.Group();
      scan.visible = false;

      // Faint baseline track — very subtle, always visible when the group is on
      const baseMat = new THREE.LineBasicMaterial({
        color: 0x4FC8F4,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const baseLine = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([stageCenter, centerPt]),
        baseMat,
      );
      baseLine.frustumCulled = false;
      scan.add(baseLine);

      // Moving bright segment — a mini line (8 vertices) with vertex colors so
      // the leading edge is bright and the tail fades. Rebuilt each frame.
      const SEG_VERTS = 16;
      const segPositions = new Float32Array(SEG_VERTS * 3);
      const segColors = new Float32Array(SEG_VERTS * 3);
      const segGeo = new THREE.BufferGeometry();
      segGeo.setAttribute('position', new THREE.BufferAttribute(segPositions, 3));
      segGeo.setAttribute('color', new THREE.BufferAttribute(segColors, 3));
      const segMat = new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        linewidth: 1,
      });
      const segLine = new THREE.Line(segGeo, segMat);
      segLine.frustumCulled = false;
      scan.add(segLine);

      // Bright head dot at the leading edge — keeps the scanner visible at
      // any linewidth (since WebGL forces linewidth=1).
      const headGeo = new THREE.BufferGeometry();
      headGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0]), 3));
      const headPoint = new THREE.Points(headGeo, new THREE.PointsMaterial({
        color: 0xffffff,
        size: 0.28,
        transparent: true,
        opacity: 0,
        sizeAttenuation: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }));
      headPoint.frustumCulled = false;
      scan.add(headPoint);

      scan.userData = {
        from: stageCenter,
        to: centerPt,
        baseLine,
        segLine, segGeo, segPositions, segColors,
        headPoint, headGeo,
        isScanner: true,
      };
      world.add(scan);
      connectionLines.push(scan);
    }

    // ─── Progressive ring fill — grows from step 1 to current stage ───
    // Start with a minimal geometry; rebuilt each frame as arcProgress advances.
    const arcTube = new THREE.Mesh(
      new THREE.BufferGeometry(),
      new THREE.MeshBasicMaterial({ color: 0x4FC8F4, transparent: true, opacity: 0.0, visible: false })
    );
    arcTube.frustumCulled = false;   // geometry is rebuilt every frame — skip cull
    world.add(arcTube);
    // Leading-edge glow dot at the tip of the progressive fill
    const tipGeo = new THREE.BufferGeometry();
    tipGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0]), 3));
    const tipDot = new THREE.Points(tipGeo, new THREE.PointsMaterial({
      color: 0xffffff, size: 0.55, transparent: true, opacity: 0.0, sizeAttenuation: true,
    }));
    tipDot.visible = false;
    world.add(tipDot);
    // Keep the old arc references so the rest of the code doesn't break
    const arcGeo = null;
    const arcLine = null;

    // ─── Floating particles ───
    const PC = 120;
    const pPos = new Float32Array(PC * 3);
    const pSpd = new Float32Array(PC);
    for (let i = 0; i < PC; i++) {
      pPos[i*3+0] = (Math.random() - 0.5) * 26;
      pPos[i*3+1] = Math.random() * 10 - 2;
      pPos[i*3+2] = (Math.random() - 0.5) * 16;
      pSpd[i] = 0.003 + Math.random() * 0.006;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    const points = new THREE.Points(pGeo, new THREE.PointsMaterial({
      color: 0x4FC8F4, size: 0.06, transparent: true, opacity: 0.5, sizeAttenuation: true,
    }));
    world.add(points);

    // ─── Mouse parallax ───
    let mx = 0, my = 0, tx = 0, ty = 0;
    const MAX_TILT = 5 * Math.PI / 180;
    const onMove = (e) => {
      const r = mount.getBoundingClientRect();
      mx = ((e.clientX - r.left) / r.width) * 2 - 1;
      my = ((e.clientY - r.top) / r.height) * 2 - 1;
      tx = -my * MAX_TILT * 0.5;
      ty = mx * MAX_TILT;
    };
    window.addEventListener('pointermove', onMove);

    stateRef.current = { scene, camera, renderer, world, stageGroups, arcTube, tipDot, ringA, ringB, ringCurve, ringTube, tickMat, trackMesh, trackHeight, underGlow, groundGlow, tileMeshes, THREE, activeStage: 0, lastActiveStage: -1, stageProgress: new Array(STAGES.length).fill(0), buildingScale: (window.__bimTweaks?.buildingScale) ?? 1.0, labelScale: (window.__bimTweaks?.labelScale) ?? 1.0, arcProgress: 0, centerModels, connectionLines, centerHolder, centerProgress: new Array(STAGES.length).fill(0) };
    // expose live hooks for Tweaks panel
    window.__bimSceneState = stateRef.current;
    // Seed live tweaks from saved defaults so first-frame render uses them
    // (index.html only writes st.buildingScale on slider CHANGE — we need
    // the initial value too).
    const savedTweaks = window.__bimTweaks || {};
    if (savedTweaks.buildingScale != null) stateRef.current.buildingScale = savedTweaks.buildingScale;
    if (savedTweaks.labelScale != null) stateRef.current.labelScale = savedTweaks.labelScale;

    const clock = new THREE.Clock();
    let raf;
    const tick = () => {
      if (document.hidden) { raf = requestAnimationFrame(tick); return; }
      const dt = Math.min(0.05, clock.getDelta());
      const st = stateRef.current;

      // Parallax
      world.rotation.y += (ty - world.rotation.y) * 0.06;
      world.rotation.x += (tx - world.rotation.x) * 0.06;

      // Slow auto rotation of whole world
      world.rotation.y += dt * 0.05;

      // ── Per-tile progress animation ──
      // Each tile lerps from dark base toward bright aqua as it becomes the current/past stage.
      const DARK_R = 0.117, DARK_G = 0.220, DARK_B = 0.314;    // #1e3850
      // Lit color from tweak (parsed once per frame as hex string like "#4FC8F4")
      const litHex = (window.__bimTweaks?.highlightColor) ?? '#4FC8F4';
      const LIT_R = parseInt(litHex.slice(1,3),16) / 255;
      const LIT_G = parseInt(litHex.slice(3,5),16) / 255;
      const LIT_B = parseInt(litHex.slice(5,7),16) / 255;
      const activeBrightness = (window.__bimTweaks?.highlightBrightness) ?? 0.9;
      const pastBrightness = (window.__bimTweaks?.pastBrightness) ?? 0.55;
      const pulseSpeed = (window.__bimTweaks?.pulseSpeed) ?? 2.8;
      for (let i = 0; i < st.tileMeshes.length; i++) {
        const tile = st.tileMeshes[i];
        const target = (i <= st.activeStage) ? 1 : 0;
        tile.progress += (target - tile.progress) * 0.10;
        const p = tile.progress;
        // Current-stage glow pulse
        const isCurrent = (i === st.activeStage);
        const pulse = isCurrent ? 0.5 + 0.5 * Math.sin(clock.elapsedTime * pulseSpeed) : 0;
        const glow = Math.max(p, pulse * p);
        // Color lerp
        tile.material.color.setRGB(
          DARK_R + (LIT_R - DARK_R) * p,
          DARK_G + (LIT_G - DARK_G) * p,
          DARK_B + (LIT_B - DARK_B) * p,
        );
        // Emissive — only lit tiles glow
        const emitStrength = glow * (isCurrent ? activeBrightness : pastBrightness);
        tile.material.emissive.setRGB(
          LIT_R * emitStrength,
          LIT_G * emitStrength,
          LIT_B * emitStrength,
        );
      }

      // Animate each stage toward its "revealed" target based on activeStage
      for (let i = 0; i < STAGES.length; i++) {
        const target = (i <= st.activeStage) ? 1 : 0;
        st.stageProgress[i] += (target - st.stageProgress[i]) * 0.08;
        const p = st.stageProgress[i];
        const g = stageGroups[i];
        g.root.visible = true;   // always show — label lives on the tile itself
        // Rise up from the ring
        g.building.position.y = 0.05 + (1 - p) * -2.5;
        g.building.scale.setScalar((0.6 + p * 0.4) * st.buildingScale);
        // Labels now live on each tile — always visible, brighter on the current stage
        const isCurrent = (i === st.activeStage);
        g.label.material.opacity = isCurrent ? 1.0 : 0.7;
        // Apply label scale tweak
        if (g.label._baseScale) {
          const ls = st.labelScale ?? 1;
          g.label.scale.set(g.label._baseScale.x * ls, g.label._baseScale.y * ls, 1);
        }
        g.connector.material.opacity = isCurrent ? p * 0.5 : p * 0.15;
        // Highlight currently-active stage: pulse
        const pulseT = clock.elapsedTime;
        const lift = isCurrent ? Math.sin(pulseT * 3) * 0.08 : 0;
        g.building.position.y += lift;
        g.building.rotation.y += dt * (isCurrent ? 0.6 : 0.15);
      }

      // ── Center-of-ring showcase (stages 0, 1, 2) ──
      // Each decorated stage has a centerProgress value that lerps 1 when it's
      // the active stage, 0 otherwise. We animate: a short bright scanner
      // segment slides wedge → center on a loop (Option 3 — scanning line).
      // Center model rises + fades in.
      for (let i = 0; i < STAGES.length; i++) {
        if (!st.centerModels[i] && !st.connectionLines[i]) continue;
        const targetC = (i === st.activeStage) ? 1 : 0;
        st.centerProgress[i] += (targetC - st.centerProgress[i]) * Math.min(1, dt * 2.2);
        const cp = st.centerProgress[i];

        // ── Animate the scanning line (Option 3) ──
        // A short bright segment slides wedge → center on a loop, leaving a
        // short fading tail. The full path is also visible as a very faint
        // baseline so the relationship remains legible when the scanner is
        // near either endpoint.
        const scan = st.connectionLines[i];
        if (scan && scan.userData?.isScanner) {
          const visThresh = 0.02;
          const ud = scan.userData;
          if (cp < visThresh) {
            scan.visible = false;
          } else {
            scan.visible = true;
            const from = ud.from;
            const to = ud.to;
            const alpha = Math.min(1, cp * 1.1);

            // Baseline opacity — subtle
            ud.baseLine.material.opacity = alpha * 0.2;

            // Scanner position — loops 0→1 every LOOP_DUR seconds, with a brief
            // gap so it reads as a repeating sweep.
            const LOOP_DUR = 1.8;
            const phase = (clock.elapsedTime % LOOP_DUR) / LOOP_DUR; // 0..1
            // Active window: 0..0.85 (last 15% is a rest/reset gap)
            const activeEnd = 0.85;
            let headT, visible;
            if (phase > activeEnd) {
              visible = false;
              headT = 0;
            } else {
              visible = true;
              // Ease-in-out inside the active window
              const u = phase / activeEnd;
              headT = u * u * (3 - 2 * u);
            }

            // Tail length (fraction of path) — short for a tight scanner look
            const TAIL = 0.22;
            const tailStartT = Math.max(0, headT - TAIL);

            // Fill the segment vertex positions from tailStart → head. If the
            // scanner is in the off-window (visible=false), fade out.
            const SEG_VERTS = 16;
            const positions = ud.segPositions;
            const colors = ud.segColors;
            for (let v = 0; v < SEG_VERTS; v++) {
              const fr = v / (SEG_VERTS - 1);
              const t = tailStartT + (headT - tailStartT) * fr;
              const px = from.x + (to.x - from.x) * t;
              const py = from.y + (to.y - from.y) * t;
              const pz = from.z + (to.z - from.z) * t;
              positions[v*3 + 0] = px;
              positions[v*3 + 1] = py;
              positions[v*3 + 2] = pz;
              // color gradient: tail (fr=0) is dim, head (fr=1) is bright white
              const intensity = fr * fr;
              colors[v*3 + 0] = 0.31 + (1.0 - 0.31) * intensity;   // R: aqua → white
              colors[v*3 + 1] = 0.78 + (1.0 - 0.78) * intensity;   // G
              colors[v*3 + 2] = 0.96 + (1.0 - 0.96) * intensity;   // B
            }
            ud.segGeo.attributes.position.needsUpdate = true;
            ud.segGeo.attributes.color.needsUpdate = true;

            const segAlpha = visible ? alpha : 0;
            ud.segLine.material.opacity = segAlpha;

            // Head point at scanner tip — brightest element
            if (ud.headGeo) {
              const hx = from.x + (to.x - from.x) * headT;
              const hy = from.y + (to.y - from.y) * headT;
              const hz = from.z + (to.z - from.z) * headT;
              const a = ud.headGeo.attributes.position.array;
              a[0] = hx; a[1] = hy; a[2] = hz;
              ud.headGeo.attributes.position.needsUpdate = true;
              ud.headPoint.material.opacity = segAlpha * 0.95;
            }
          }
        }

        // Center model — rise up, fade in, hold fixed orientation (camera-facing).
        const model = st.centerModels[i];
        if (model) {
          if (cp < 0.02) {
            model.visible = false;
          } else {
            model.visible = true;
            // Position offset: slightly above base, eased by cp
            model.position.y = -0.8 + cp * 0.8;
            // Scale growth — multiplied by buildingScale tweak so the slider
            // in the Tweaks panel ("Icon size (buildings)") controls it live.
            // Per-stage size correction so all icons fit proportionally inside
            // the ring interior. Stages 1/2 are tall buildings (~3 units high)
            // that need aggressive downscale vs. the flat stage-0 sheet.
            // The buildingScale slider multiplies uniformly across all stages.
            const stageMult = (i === 1) ? 0.45 : (i === 2) ? 0.40 : 1.0;
            const baseIconScale = 1.6 * (st.buildingScale ?? 1) * stageMult;
            const s = (0.3 + cp * 0.7) * baseIconScale;
            model.scale.setScalar(s);
            // Counter the world auto-rotation so the icon stays facing the camera.
            // st.world.rotation.y drifts over time — subtracting it keeps the
            // model visually locked to the viewer.
            if (model.userData.__fixedOrient) {
              // Re-apply the baseline rotation.y (set at build) minus world spin,
              // so the icon's front always points at the camera.
              // For stage 0 (sheet), baseline rotation.y was 0 (flat).
              // For stages 1 and 2 (massing models), baseline was PI/6.
              const baseY = (i === 1 || i === 2) ? Math.PI / 6 : 0;
              model.rotation.y = baseY - st.world.rotation.y;
            } else {
              model.rotation.y += dt * 0.25;
            }
            // Fade all materials in
            model.traverse(obj => {
              if (obj.material) {
                const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
                mats.forEach(m => {
                  if (m.__centerBaseOpacity !== undefined) {
                    m.opacity = m.__centerBaseOpacity * cp;
                  }
                });
              }
            });
          }
        }
      }

      // Progressive ring fill — smoothly grow to the current stage's end angle
      const targetProgress = (st.activeStage + 1) / STAGES.length;   // 0..1
      st.arcProgress += (targetProgress - st.arcProgress) * Math.min(1, dt * 2.8);
      const p = Math.max(0.002, Math.min(1, st.arcProgress));
      // Build a partial curve from 0..p along the ring — ride on CENTER of track, slightly above
      const trackCenterRatioA = (1 + ((Math.max(0.5, st.ringA - 1.7) / st.ringA))) / 2;
      const trackCenterRatioB = (1 + ((Math.max(0.5, st.ringB - 1.7) / st.ringB))) / 2;
      const aCenter = st.ringA * trackCenterRatioA;
      const bCenter = st.ringB * trackCenterRatioB;
      const segs = Math.max(8, Math.round(p * 220));
      const subPts = [];
      for (let s = 0; s <= segs; s++) {
        const tt = (s / segs) * p * Math.PI * 2;
        subPts.push(new THREE.Vector3(Math.cos(tt) * aCenter, (st.trackHeight ?? 0) + 0.08, Math.sin(tt) * bCenter));
      }
      const subCurve = new THREE.CatmullRomCurve3(subPts, false);
      const thick = (window.__bimTweaks?.ringThickness) ?? 0.04;
      // Dispose previous and rebuild
      if (st.arcTube.geometry) st.arcTube.geometry.dispose();
      st.arcTube.geometry = new THREE.TubeGeometry(subCurve, segs, thick * 1.25, 12, false);
      // Move the glowing tip dot to the current end of the fill
      const tipT = p * Math.PI * 2;
      const tipArr = st.tipDot.geometry.attributes.position.array;
      tipArr[0] = Math.cos(tipT) * aCenter;
      tipArr[1] = (st.trackHeight ?? 0) + 0.08;
      tipArr[2] = Math.sin(tipT) * bCenter;
      st.tipDot.geometry.attributes.position.needsUpdate = true;
      // Hide tip when fully around
      st.tipDot.material.opacity = p >= 0.99 ? 0 : 1;

      // Central cube slow spin
      center.rotation.y += dt * 0.25;
      center.rotation.x += dt * 0.08;

      // Particle float
      const arr = pGeo.attributes.position.array;
      for (let i = 0; i < PC; i++) {
        arr[i*3+1] += pSpd[i];
        if (arr[i*3+1] > 10) arr[i*3+1] = -2;
      }
      pGeo.attributes.position.needsUpdate = true;

      renderer.render(scene, camera);
      raf = requestAnimationFrame(tick);
    };
    tick();

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(t0);
      if (ro) ro.disconnect();
      window.removeEventListener('pointermove', onMove);
      renderer.dispose();
      scene.traverse(o => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          if (Array.isArray(o.material)) o.material.forEach(m => m.dispose());
          else o.material.dispose();
        }
        if (o._tex) o._tex.dispose();
      });
      if (renderer.domElement.parentNode) renderer.domElement.parentNode.removeChild(renderer.domElement);
    };
  }, [reducedMotion]);

  // Sync activeStage prop into scene state
  useEffect(() => {
    if (stateRef.current) stateRef.current.activeStage = activeStage;
  }, [activeStage]);

  return (
    <div
      ref={mountRef}
      className="dz-bim-scene"
      aria-hidden="true"
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
    />
  );
}

window.BIMScene = BIMScene;
window.BIM_STAGES = STAGES;
