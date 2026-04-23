/* global THREE */
// Iconic, silhouette-first stage models.
// Each one reads at small scale: bold primary form + one accent detail, no visual clutter.
// Exposes window.ICONIC_STAGE_BUILDERS for BIMScene to consume.

(function () {
  const AQUA = 0x4FC8F4;
  const AQUA_SOFT = 0x7fdcff;
  const WHITE = 0xffffff;

  function wire(T, geo, op = 0.95, col = AQUA) {
    return new T.LineSegments(
      new T.EdgesGeometry(geo),
      new T.LineBasicMaterial({ color: col, transparent: true, opacity: op })
    );
  }
  function fill(T, geo, op = 0.15, col = AQUA_SOFT) {
    return new T.Mesh(geo, new T.MeshBasicMaterial({ color: col, transparent: true, opacity: op }));
  }
  function line(T, pts, op = 0.9, col = AQUA) {
    return new T.Line(
      new T.BufferGeometry().setFromPoints(pts),
      new T.LineBasicMaterial({ color: col, transparent: true, opacity: op })
    );
  }
  // Glowing dot accent
  function dot(T, x, y, z, size = 0.12, col = WHITE) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array([x, y, z]), 3));
    return new T.Points(g, new T.PointsMaterial({ color: col, size, sizeAttenuation: true, transparent: true, opacity: 0.95 }));
  }

  // 01 Programming — single folded paper + glowing bullet dots
  function stageProgramming(T) {
    const g = new T.Group();
    const paper = new T.BoxGeometry(1.6, 0.08, 2.0);
    g.add(wire(T, paper, 1));
    g.add(fill(T, paper, 0.18));
    // Fold corner
    g.add(line(T, [
      new T.Vector3(0.8, 0.04, -1.0),
      new T.Vector3(0.45, 0.04, -0.65),
      new T.Vector3(0.8, 0.04, -0.65),
    ], 1));
    // 3 glowing bullet dots (the "checklist" — clean, not 6 rows)
    [-0.4, 0, 0.4].forEach(z => g.add(dot(T, -0.5, 0.1, z, 0.18)));
    g.position.y = 0.5;
    g.rotation.x = -Math.PI / 7;
    return g;
  }

  // 02 Conceptual — stepped podium + dominant off-axis tower w/ setback + cap
  // Modeled after a physical 3D-printed massing study: wide low podium, one
  // primary tower rising off-center, a stepped cornice, and a small chimney.
  // Shaded with horizontal floor bands + gradient-tinted fills for depth.
  function stageConceptual(T) {
    const g = new T.Group();

    // Solid fill matte — soft slate-white so the form reads as a physical
    // model under the scene's blue light, not a translucent wireframe.
    function solidMat(op = 0.9, tint = 0xE6F1F8) {
      return new T.MeshLambertMaterial({
        color: tint,
        transparent: true,
        opacity: op,
        emissive: 0x0a1a2a,
        emissiveIntensity: 0.15,
      });
    }

    // Add a box with (a) solid Lambert fill, (b) edge wireframe, and (c) a
    // stack of inset horizontal floor-band lines on the front face for depth.
    function addBlock(x, bottomY, z, w, h, d, {
      bandCount = 0,          // how many horizontal floor lines to add on front face
      bandInset = 0.02,        // gap at top/bottom
      fillOpacity = 0.85,
      tint = 0xE6F1F8,
    } = {}) {
      const geo = new T.BoxGeometry(w, h, d);
      const cy = bottomY + h / 2;
      // Solid fill
      const mesh = new T.Mesh(geo, solidMat(fillOpacity, tint));
      mesh.position.set(x, cy, z);
      g.add(mesh);
      // Edge wire (keeps the aqua schematic feel)
      const wm = wire(T, geo, 0.9);
      wm.position.copy(mesh.position);
      g.add(wm);
      // Horizontal "floor" lines across the front face (+Z side)
      if (bandCount > 0) {
        const frontZ = z + d / 2 + 0.002;
        const backZ = z - d / 2 - 0.002;
        const yStart = bottomY + bandInset;
        const yEnd = bottomY + h - bandInset;
        const step = (yEnd - yStart) / (bandCount + 1);
        for (let k = 1; k <= bandCount; k++) {
          const by = yStart + step * k;
          // Front band
          g.add(line(T, [
            new T.Vector3(x - w / 2 + 0.01, by, frontZ),
            new T.Vector3(x + w / 2 - 0.01, by, frontZ),
          ], 0.55));
          // Back band (subtler — read through on the backside)
          g.add(line(T, [
            new T.Vector3(x - w / 2 + 0.01, by, backZ),
            new T.Vector3(x + w / 2 - 0.01, by, backZ),
          ], 0.25));
          // Side bands (left/right faces)
          g.add(line(T, [
            new T.Vector3(x - w / 2 - 0.002, by, z - d / 2 + 0.01),
            new T.Vector3(x - w / 2 - 0.002, by, z + d / 2 - 0.01),
          ], 0.35));
          g.add(line(T, [
            new T.Vector3(x + w / 2 + 0.002, by, z - d / 2 + 0.01),
            new T.Vector3(x + w / 2 + 0.002, by, z + d / 2 - 0.01),
          ], 0.35));
        }
      }
    }

    // Podium — wide low base + two narrow side wings (tower centered on x=0)
    addBlock(0.18, 0, 0,   2.2, 0.35, 1.1, { bandCount: 1, fillOpacity: 0.92, tint: 0xD8E6F0 });
    addBlock(-0.92, 0, 0,  0.45, 0.55, 0.9, { bandCount: 1, fillOpacity: 0.92, tint: 0xD8E6F0 });
    addBlock(1.18, 0, 0,   0.55, 0.5,  0.9, { bandCount: 1, fillOpacity: 0.92, tint: 0xD8E6F0 });

    // Tower — dominant shaft, centered, with 8 visible floor bands
    addBlock(0, 0.55, 0,   1.15, 1.85, 0.8, { bandCount: 8, fillOpacity: 0.88, tint: 0xEAF2F8 });

    // Setback — narrower block stacked on top, 2 bands
    addBlock(0, 2.40, -0.05,  0.85, 0.35, 0.65, { bandCount: 2, fillOpacity: 0.9, tint: 0xE0ECF4 });

    // Chimney / beacon cap — small offset block, solid
    addBlock(-0.17, 2.75, 0.05,  0.3, 0.38, 0.3, { bandCount: 0, fillOpacity: 0.95, tint: 0xF0F6FA });

    return g;
  }

  // 03 Architecture — stage-2 massing dressed with windows, curtain walls, trees.
  // Reuses the podium + dominant tower + setback + cap, then adds facade detail:
  //   · Regular window grid (vertical mullions + horizontal transoms) on tower
  //   · Curtain-wall glass stripes on the setback block
  //   · A few low-poly trees on the site around the podium
  function stageArchitecture(T) {
    const g = new T.Group();

    function solidMat(op = 0.9, tint = 0xE6F1F8) {
      return new T.MeshLambertMaterial({
        color: tint, transparent: true, opacity: op,
        emissive: 0x0a1a2a, emissiveIntensity: 0.15,
      });
    }

    // Add a box (solid fill + wireframe edges), optional floor bands on all faces.
    function addBlock(x, bottomY, z, w, h, d, {
      bandCount = 0, bandInset = 0.02, fillOpacity = 0.9, tint = 0xE6F1F8,
    } = {}) {
      const geo = new T.BoxGeometry(w, h, d);
      const cy = bottomY + h / 2;
      const mesh = new T.Mesh(geo, solidMat(fillOpacity, tint));
      mesh.position.set(x, cy, z);
      g.add(mesh);
      const wm = wire(T, geo, 0.9);
      wm.position.copy(mesh.position);
      g.add(wm);
      if (bandCount > 0) {
        const yStart = bottomY + bandInset;
        const yEnd = bottomY + h - bandInset;
        const step = (yEnd - yStart) / (bandCount + 1);
        for (let k = 1; k <= bandCount; k++) {
          const by = yStart + step * k;
          g.add(line(T, [
            new T.Vector3(x - w/2 + 0.01, by, z + d/2 + 0.002),
            new T.Vector3(x + w/2 - 0.01, by, z + d/2 + 0.002),
          ], 0.55));
          g.add(line(T, [
            new T.Vector3(x - w/2 + 0.01, by, z - d/2 - 0.002),
            new T.Vector3(x + w/2 - 0.01, by, z - d/2 - 0.002),
          ], 0.25));
          g.add(line(T, [
            new T.Vector3(x - w/2 - 0.002, by, z - d/2 + 0.01),
            new T.Vector3(x - w/2 - 0.002, by, z + d/2 - 0.01),
          ], 0.35));
          g.add(line(T, [
            new T.Vector3(x + w/2 + 0.002, by, z - d/2 + 0.01),
            new T.Vector3(x + w/2 + 0.002, by, z + d/2 - 0.01),
          ], 0.35));
        }
      }
    }

    // Paint a regular window grid (cols × rows) onto the +Z and −Z faces of a block.
    // Windows = small glowing panes (subtle aqua emissive inset rectangles drawn as tiny planes).
    function addWindowGrid(x, bottomY, z, w, h, d, cols, rows, {
      inset = 0.08, paneEmissive = 0x88d9ff, paneOpacity = 0.55,
    } = {}) {
      const wAvail = w - inset * 2;
      const hAvail = h - inset * 2;
      const stepX = wAvail / cols;
      const stepY = hAvail / rows;
      const paneW = stepX * 0.55;
      const paneH = stepY * 0.55;
      const paneGeo = new T.PlaneGeometry(paneW, paneH);
      const paneMat = new T.MeshBasicMaterial({
        color: paneEmissive, transparent: true, opacity: paneOpacity,
      });

      // Vertical mullions + horizontal transoms (subtle lines across front/back)
      for (let f = 0; f < 2; f++) {
        const faceZ = (f === 0) ? z + d/2 + 0.003 : z - d/2 - 0.003;
        const faceOp = (f === 0) ? 0.5 : 0.28;
        // vertical mullions (cols+1 lines)
        for (let c = 0; c <= cols; c++) {
          const mx = x - w/2 + inset + stepX * c;
          g.add(line(T, [
            new T.Vector3(mx, bottomY + inset, faceZ),
            new T.Vector3(mx, bottomY + h - inset, faceZ),
          ], faceOp));
        }
        // horizontal transoms
        for (let r = 0; r <= rows; r++) {
          const my = bottomY + inset + stepY * r;
          g.add(line(T, [
            new T.Vector3(x - w/2 + inset, my, faceZ),
            new T.Vector3(x + w/2 - inset, my, faceZ),
          ], faceOp));
        }
        // Glowing panes inside each grid cell
        for (let c = 0; c < cols; c++) {
          for (let r = 0; r < rows; r++) {
            const px = x - w/2 + inset + stepX * (c + 0.5);
            const py = bottomY + inset + stepY * (r + 0.5);
            const pane = new T.Mesh(paneGeo, paneMat);
            pane.position.set(px, py, faceZ);
            if (f === 1) pane.rotation.y = Math.PI;   // face outward on -Z
            g.add(pane);
          }
        }
      }

      // Side faces (±X) — just mullions, no panes (visual restraint)
      for (let f = 0; f < 2; f++) {
        const faceX = (f === 0) ? x + w/2 + 0.003 : x - w/2 - 0.003;
        for (let r = 0; r <= rows; r++) {
          const my = bottomY + inset + stepY * r;
          g.add(line(T, [
            new T.Vector3(faceX, my, z - d/2 + inset),
            new T.Vector3(faceX, my, z + d/2 - inset),
          ], 0.32));
        }
      }
    }

    // Curtain wall — continuous glazing stripe, one tall emissive plane
    function addCurtainWall(x, bottomY, z, w, h, d) {
      const paneGeo = new T.PlaneGeometry(w * 0.88, h * 0.75);
      const paneMat = new T.MeshBasicMaterial({
        color: 0x9fe5ff, transparent: true, opacity: 0.5,
      });
      // Front & back
      [1, -1].forEach(s => {
        const p = new T.Mesh(paneGeo, paneMat);
        p.position.set(x, bottomY + h/2, z + s * (d/2 + 0.004));
        if (s === -1) p.rotation.y = Math.PI;
        g.add(p);
      });
      // 3 vertical fins framing the glass
      [-w*0.3, 0, w*0.3].forEach(dx => {
        g.add(line(T, [
          new T.Vector3(x + dx, bottomY + 0.03, z + d/2 + 0.006),
          new T.Vector3(x + dx, bottomY + h - 0.03, z + d/2 + 0.006),
        ], 0.8));
      });
    }

    // Tree — two-part block (trunk + canopy) in soft greens
    function addTree(x, z, { scale = 1 } = {}) {
      const trunkGeo = new T.BoxGeometry(0.08 * scale, 0.25 * scale, 0.08 * scale);
      const trunkMat = solidMat(0.95, 0x6b4a2a);
      const trunk = new T.Mesh(trunkGeo, trunkMat);
      trunk.position.set(x, 0.35 + 0.125 * scale, z);
      g.add(trunk);
      const canopyGeo = new T.BoxGeometry(0.26 * scale, 0.28 * scale, 0.26 * scale);
      const canopyMat = solidMat(0.95, 0x6fc08a);
      const canopy = new T.Mesh(canopyGeo, canopyMat);
      canopy.position.set(x, 0.35 + 0.25 * scale + 0.14 * scale, z);
      g.add(canopy);
      g.add(wire(T, canopyGeo, 0.5, 0x4a9e6b)).position.copy(canopy.position);
    }

    // ── Podium (same massing as stage 2) — shifted so the tower centers on x=0
    addBlock(0.18, 0, 0,   2.2, 0.35, 1.1, { bandCount: 1, fillOpacity: 0.92, tint: 0xD8E6F0 });
    addBlock(-0.92, 0, 0,  0.45, 0.55, 0.9, { bandCount: 1, fillOpacity: 0.92, tint: 0xD8E6F0 });
    addBlock(1.18, 0, 0,   0.55, 0.5,  0.9, { bandCount: 1, fillOpacity: 0.92, tint: 0xD8E6F0 });

    // ── Tower with full window grid (centered on x=0) ──
    addBlock(0, 0.55, 0, 1.15, 1.85, 0.8, { bandCount: 0, fillOpacity: 0.88, tint: 0xEAF2F8 });
    addWindowGrid(0, 0.55, 0, 1.15, 1.85, 0.8, 5, 8);

    // ── Setback — curtain-wall treatment ──
    addBlock(0, 2.40, -0.05, 0.85, 0.35, 0.65, { bandCount: 0, fillOpacity: 0.6, tint: 0xE0ECF4 });
    addCurtainWall(0, 2.40, -0.05, 0.85, 0.35, 0.65);

    // ── Chimney cap ──
    addBlock(-0.17, 2.75, 0.05, 0.3, 0.38, 0.3, { bandCount: 0, fillOpacity: 0.95, tint: 0xF0F6FA });

    // ── Trees around the site (shifted with the podium) ──
    addTree(-1.27, 0.55, { scale: 0.9 });
    addTree(-1.27, -0.4, { scale: 0.75 });
    addTree(1.63, 0.5,  { scale: 0.85 });
    addTree(1.63, -0.45, { scale: 0.9 });
    addTree(0.78, 0.7,   { scale: 0.6 });
    addTree(-0.42, -0.7, { scale: 0.65 });

    return g;
  }

  // 04 Structure — 4 columns + top plate, nothing else
  function stageStructure(T) {
    const g = new T.Group();
    const h = 2.4;
    const s = 0.6;
    [[-s,-s],[s,-s],[s,s],[-s,s]].forEach(([x,z]) => {
      const geo = new T.BoxGeometry(0.14, h, 0.14);
      const w = wire(T, geo, 1);
      w.position.set(x, h/2, z);
      g.add(w);
    });
    // Top cap plate
    const capGeo = new T.BoxGeometry(1.5, 0.12, 1.5);
    g.add(wire(T, capGeo, 1)).position.y = h + 0.06;
    g.add(fill(T, capGeo, 0.2)).position.y = h + 0.06;
    // Ground beam outline
    const ringPts = [
      new T.Vector3(-s, 0.05, -s), new T.Vector3(s, 0.05, -s),
      new T.Vector3(s, 0.05, s), new T.Vector3(-s, 0.05, s), new T.Vector3(-s, 0.05, -s),
    ];
    g.add(line(T, ringPts, 0.9));
    return g;
  }

  // 05 Analysis — single tower with vertical heat-gradient stripe + deflection arrow
  function stageAnalysis(T) {
    const g = new T.Group();
    const geo = new T.BoxGeometry(1.1, 2.2, 1.1);
    g.add(wire(T, geo, 1)).position.y = 1.1;
    // Vertical heat stripe on front face — row of dots, size grows with height
    for (let i = 0; i < 6; i++) {
      const y = 0.3 + i * 0.35;
      const size = 0.14 + i * 0.04;
      const col = new T.Color().lerpColors(new T.Color(0x4FC8F4), new T.Color(0xffffff), i / 5).getHex();
      g.add(dot(T, 0, y, 0.56, size, col));
    }
    return g;
  }

  // 06 Connection — one glowing joint with 3 converging beams (trimmed from 4)
  function stageConnection(T) {
    const g = new T.Group();
    const plate = new T.BoxGeometry(0.6, 0.6, 0.18);
    g.add(wire(T, plate, 1));
    g.add(fill(T, plate, 0.3));
    // 3 beams radiating outward
    [0, Math.PI * 2 / 3, Math.PI * 4 / 3].forEach(a => {
      const len = 1.2;
      const pts = [
        new T.Vector3(0, 0, 0),
        new T.Vector3(Math.cos(a) * len, Math.sin(a) * len, 0),
      ];
      g.add(line(T, pts, 1));
    });
    // Central glowing node
    g.add(dot(T, 0, 0, 0.12, 0.35));
    g.position.y = 1.2;
    return g;
  }

  // 07 Drawings — a single hovering blueprint sheet with crosshair
  function stageDrawings(T) {
    const g = new T.Group();
    const sheet = new T.BoxGeometry(1.8, 0.04, 1.3);
    g.add(wire(T, sheet, 1));
    g.add(fill(T, sheet, 0.2));
    // Crosshair alignment marks at corners
    const marks = [
      [-0.85, -0.6], [0.85, -0.6], [0.85, 0.6], [-0.85, 0.6],
    ];
    marks.forEach(([x,z]) => {
      g.add(line(T, [new T.Vector3(x-0.1, 0.03, z), new T.Vector3(x+0.1, 0.03, z)], 1));
      g.add(line(T, [new T.Vector3(x, 0.03, z-0.1), new T.Vector3(x, 0.03, z+0.1)], 1));
    });
    // Plan outline inside
    const inner = [
      new T.Vector3(-0.5, 0.03, -0.3), new T.Vector3(0.5, 0.03, -0.3),
      new T.Vector3(0.5, 0.03, 0.3), new T.Vector3(-0.5, 0.03, 0.3), new T.Vector3(-0.5, 0.03, -0.3),
    ];
    g.add(line(T, inner, 0.9));
    g.position.y = 1;
    g.rotation.x = -0.35;
    return g;
  }

  // 08 Quantities — one dominant bar + glowing count dot
  function stageQuantities(T) {
    const g = new T.Group();
    const bars = [
      { x: -0.6, h: 0.9, op: 0.3 },
      { x: 0,    h: 2.0, op: 0.5 },   // hero bar
      { x: 0.6,  h: 1.3, op: 0.3 },
    ];
    bars.forEach(b => {
      const geo = new T.BoxGeometry(0.5, b.h, 0.5);
      const f = new T.Mesh(geo, new T.MeshBasicMaterial({ color: AQUA, transparent: true, opacity: b.op }));
      const w = wire(T, geo, 1);
      f.position.set(b.x, b.h/2, 0);
      w.position.copy(f.position);
      g.add(f); g.add(w);
    });
    // Glowing value dot at top of hero bar
    g.add(dot(T, 0, 2.3, 0, 0.3));
    return g;
  }

  // 09 Documentation — 2 sheets (not 3), with a single fold + seal
  function stageDocumentation(T) {
    const g = new T.Group();
    for (let i = 0; i < 2; i++) {
      const geo = new T.BoxGeometry(1.4, 0.06, 1.0);
      const w = wire(T, geo, 0.95);
      const f = fill(T, geo, 0.2);
      const off = (i === 1) ? 0.2 : 0;
      w.position.set(off, 0.25 + i * 0.22, -i * 0.1);
      w.rotation.z = i * 0.05;
      f.position.copy(w.position);
      f.rotation.copy(w.rotation);
      g.add(w); g.add(f);
    }
    // Seal/stamp as a glowing ring
    const sealPts = [];
    for (let k = 0; k <= 32; k++) {
      const t = (k / 32) * Math.PI * 2;
      sealPts.push(new T.Vector3(0.4 + Math.cos(t) * 0.18, 0.5, 0.15 + Math.sin(t) * 0.18));
    }
    g.add(line(T, sealPts, 1, WHITE));
    g.add(dot(T, 0.4, 0.5, 0.15, 0.1, WHITE));
    return g;
  }

  // 10 Renovation — existing tower (dimmed) + scaffolding silhouette on one side only
  function stageRenovation(T) {
    const g = new T.Group();
    const core = new T.BoxGeometry(1.1, 2.2, 1.1);
    g.add(wire(T, core, 0.4)).position.y = 1.1;  // faded base
    g.add(fill(T, core, 0.1)).position.y = 1.1;
    // Scaffolding only on front face — 2 poles + 3 rails, reads as "in progress"
    const sOff = 0.8;
    const h = 2.2;
    [-sOff, sOff].forEach(x => {
      g.add(line(T, [new T.Vector3(x, 0, sOff), new T.Vector3(x, h, sOff)], 1));
    });
    [0.6, 1.3, 2.0].forEach(y => {
      g.add(line(T, [new T.Vector3(-sOff, y, sOff), new T.Vector3(sOff, y, sOff)], 1));
    });
    // Diagonal brace
    g.add(line(T, [new T.Vector3(-sOff, 0, sOff), new T.Vector3(sOff, h, sOff)], 1));
    return g;
  }

  // 11 Urban — 3 towers of staggered height on a platform, much simpler than original 5
  function stageUrban(T) {
    const g = new T.Group();
    // Base platform
    const base = new T.BoxGeometry(2.6, 0.08, 1.4);
    g.add(wire(T, base, 0.8));
    g.add(fill(T, base, 0.15));
    // 3 towers
    [
      { x: -0.85, h: 1.0, w: 0.55 },
      { x: 0, h: 2.2, w: 0.7 },
      { x: 0.85, h: 1.4, w: 0.55 },
    ].forEach(t => {
      const geo = new T.BoxGeometry(t.w, t.h, t.w);
      const w = wire(T, geo, 1);
      const f = fill(T, geo, 0.18);
      w.position.set(t.x, 0.04 + t.h / 2, 0);
      f.position.copy(w.position);
      g.add(w); g.add(f);
    });
    // Glowing beacon on tallest
    g.add(dot(T, 0, 2.5, 0, 0.22));
    return g;
  }

  window.ICONIC_STAGE_BUILDERS = [
    stageProgramming,
    stageConceptual,
    stageArchitecture,
    stageStructure,
    stageAnalysis,
    stageConnection,
    stageDrawings,
    stageQuantities,
    stageDocumentation,
    stageRenovation,
    stageUrban,
  ];
})();
