// Utilidades 3D compartidas para todos los módulos de Electromagnetismo
window.EMSim = window.EMSim || {};

window.EMSim.H = (function () {
  function clearGroup(group) {
    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
      disposeObj(child);
    }
  }

  function disposeObj(obj) {
    if (obj.children) {
      for (let i = obj.children.length - 1; i >= 0; i--) {
        disposeObj(obj.children[i]);
      }
    }
    if (obj.geometry && !obj.userData.sharedGeo) {
      obj.geometry.dispose();
    }
    if (obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach(m => {
        if (m.map && m.userData && m.userData.disposeMap) m.map.dispose();
        m.dispose();
      });
    }
  }

  function makeLabel(text, pos, opts = {}) {
    const dark = typeof document === "undefined" || document.documentElement.classList.contains("dark");
    const {
      color = "#f1f5f9",
      bg = null,
      border = null,
      fontSize = 19,
      scale = 1.0
    } = opts;
    const effBg = bg || (dark ? null : "rgba(15, 23, 42, 0.86)");
    const effBorder = border || (dark ? null : "rgba(148, 163, 184, 0.36)");

    const hi = 2.6;
    const fpx = Math.round(fontSize * hi);
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    const fontStr = `600 ${fpx}px Inter, system-ui, -apple-system, BlinkMacSystemFont, sans-serif`;
    ctx.font = fontStr;
    const metrics = ctx.measureText(text);
    const padX = Math.round(9 * hi);
    const padY = Math.round(5 * hi);
    canvas.width = Math.max(8, Math.ceil(metrics.width + padX * 2));
    canvas.height = Math.max(8, Math.ceil(fpx * 1.32 + padY * 2));

    ctx.font = fontStr;
    if (effBg) {
      ctx.fillStyle = effBg;
      roundRect(ctx, 2, 2, canvas.width - 4, canvas.height - 4, Math.round(4 * hi));
      ctx.fill();
    }
    if (effBorder) {
      ctx.strokeStyle = effBorder;
      ctx.lineWidth = hi;
      roundRect(ctx, 2, 2, canvas.width - 4, canvas.height - 4, Math.round(4 * hi));
      ctx.stroke();
    }
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "rgba(10, 12, 16, 0.96)";
    ctx.lineWidth = 3.6 * hi;
    ctx.strokeText(text, canvas.width / 2, canvas.height / 2 + hi * 0.5);
    ctx.fillStyle = color;
    ctx.fillText(text, canvas.width / 2, canvas.height / 2 + hi * 0.5);

    const tex = new THREE.CanvasTexture(canvas);
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    mat.userData = { disposeMap: true };
    const sprite = new THREE.Sprite(mat);
    const aspect = canvas.width / canvas.height;
    const h = 0.24 * scale;
    sprite.scale.set(h * aspect, h, 1);
    sprite.position.copy(pos);
    sprite.renderOrder = 20;
    sprite.userData.isLabel = true;
    return sprite;
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function makeArrow(origin, dir, len, color, shaftR = 0.032, headLen = 0.22, headR = 0.085) {
    const grp = new THREE.Group();
    const d = dir.clone().normalize();
    const safeLen = Math.max(0.05, len);
    const hLen = Math.min(headLen, safeLen * 0.45);
    const sLen = Math.max(0.01, safeLen - hLen);

    const mat = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.24,
      roughness: 0.28,
      metalness: 0.22
    });
    const shaftGeo = new THREE.CylinderGeometry(shaftR, shaftR, sLen, 12);
    const shaft = new THREE.Mesh(shaftGeo, mat);
    shaft.position.y = sLen / 2;
    grp.add(shaft);

    const headGeo = new THREE.ConeGeometry(headR, hLen, 14);
    const head = new THREE.Mesh(headGeo, mat);
    head.position.y = sLen + hLen / 2;
    grp.add(head);

    grp.position.copy(origin);
    grp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
    return grp;
  }

  function makeTube(points, radius, color, opacity = 0.9, closed = false, opts = null) {
    const curve = new THREE.CatmullRomCurve3(points, closed);
    const segs = Math.max(24, points.length * 4);
    const geo = new THREE.TubeGeometry(curve, segs, radius, 10, closed);
    const mat = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: opts && typeof opts.emissiveIntensity === "number" ? opts.emissiveIntensity : 0.18,
      transparent: opacity < 1,
      opacity,
      roughness: opts && typeof opts.roughness === "number" ? opts.roughness : 0.26,
      metalness: opts && typeof opts.metalness === "number" ? opts.metalness : 0.28
    });
    return new THREE.Mesh(geo, mat);
  }

  function makeCoil(radius, length, turns, tubeR, color, axis = "x") {
    const pts = [];
    const total = Math.max(60, turns * 22);
    for (let i = 0; i <= total; i++) {
      const t = i / total;
      const ang = t * turns * Math.PI * 2;
      const l = (t - 0.5) * length;
      const c = Math.cos(ang) * radius;
      const s = Math.sin(ang) * radius;
      if (axis === "x") pts.push(new THREE.Vector3(l, c, s));
      else if (axis === "y") pts.push(new THREE.Vector3(c, l, s));
      else pts.push(new THREE.Vector3(c, s, l));
    }
    return makeTube(pts, tubeR, color, 1.0, false, { roughness: 0.22, metalness: 0.62, emissiveIntensity: 0.14 });
  }

  function makeCutSphere(radius, color, opacity = 0.45, cutaway = true) {
    let phiStart = 0;
    let phiLen = Math.PI * 2;
    const sphGapPhi = Math.atan2(0.893, -0.45);
    if (typeof cutaway === "number") {
      phiLen = Math.min(Math.PI * 2, Math.max(0.35, cutaway));
      phiStart = phiLen >= Math.PI * 1.99 ? 0 : sphGapPhi + (Math.PI * 2 - phiLen) * 0.5;
    } else if (cutaway) {
      phiLen = Math.PI * 1.38;
      phiStart = sphGapPhi + (Math.PI * 2 - phiLen) * 0.5;
    }
    const geo = new THREE.SphereGeometry(radius, 40, 26, phiStart, phiLen);
    const mat = new THREE.MeshStandardMaterial({
      color,
      transparent: opacity < 1,
      opacity,
      side: THREE.DoubleSide,
      roughness: 0.24,
      metalness: 0.24,
      depthWrite: opacity >= 0.92
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.userData.phiStart = phiStart;
    mesh.userData.phiLen = phiLen;
    return mesh;
  }

  function makeSphere(radius, color, opacity = 1.0, emissive = 0.15, opts = null) {
    const segs = opts && opts.segs ? opts.segs : 26;
    const geo = new THREE.SphereGeometry(radius, segs, Math.max(14, Math.round(segs * 0.75)));
    const mat = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: emissive,
      transparent: opacity < 1,
      opacity,
      depthWrite: opts && typeof opts.depthWrite === "boolean" ? opts.depthWrite : opacity >= 0.92,
      roughness: opts && typeof opts.roughness === "number" ? opts.roughness : 0.25,
      metalness: opts && typeof opts.metalness === "number" ? opts.metalness : 0.22
    });
    return new THREE.Mesh(geo, mat);
  }

  function makeWireRing(radius, color, axis = "y", opacity = 0.7) {
    const pts = [];
    for (let i = 0; i <= 64; i++) {
      const a = (i / 64) * Math.PI * 2;
      if (axis === "y") pts.push(new THREE.Vector3(Math.cos(a) * radius, 0, Math.sin(a) * radius));
      else if (axis === "z") pts.push(new THREE.Vector3(Math.cos(a) * radius, Math.sin(a) * radius, 0));
      else pts.push(new THREE.Vector3(0, Math.cos(a) * radius, Math.sin(a) * radius));
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity });
    return new THREE.Line(geo, mat);
  }

  function fibonacciSphereDirections(count) {
    const dirs = [];
    const golden = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < count; i++) {
      const y = 1 - (i / (count - 1)) * 2;
      const r = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = golden * i;
      dirs.push(new THREE.Vector3(Math.cos(theta) * r, y, Math.sin(theta) * r));
    }
    return dirs;
  }

  function makePlotCanvas(width = 300, height = 130) {
    const c = document.createElement("canvas");
    c.width = width * 2;
    c.height = height * 2;
    c.style.width = "100%";
    c.style.height = height + "px";
    return c;
  }

  function getPlotTheme() {
    const dark = typeof document !== "undefined" && document.documentElement.classList.contains("dark");
    if (dark) {
      return {
        dark: true,
        bg: "#17191c",
        grid: "#25282f",
        axis: "#525763",
        text: "#e2e5ea",
        muted: "#8a909c",
        teal: "#78a2cc",
        blue: "#8cb4dc",
        amber: "#d99b52",
        green: "#67b38e",
        rose: "#c96f6f"
      };
    }
    return {
      dark: false,
      bg: "#ffffff",
      grid: "#ebedf2",
      axis: "#64748b",
      text: "#111827",
      muted: "#6b7280",
      teal: "#1d4ed8",
      blue: "#0369a1",
      amber: "#c2410c",
      green: "#047857",
      rose: "#b91c1c"
    };
  }

  function getDensity() {
    const d = Number(window.EMSim && window.EMSim.fieldDensity);
    return isFinite(d) && d > 0 ? Math.max(0.2, Math.min(1.0, d)) : 0.75;
  }

  function scaleCount(minCount, maxCount) {
    const d = getDensity();
    return Math.max(1, Math.round(minCount + (maxCount - minCount) * ((d - 0.25) / 0.75)));
  }

  // Color & length helpers reflecting local field magnitude (1/r^2, 1/r^3)
  function fieldColorByMag(normMag) {
    const dark = typeof document === "undefined" || document.documentElement.classList.contains("dark");
    const m = Math.max(0, Math.min(1, normMag));
    if (m > 0.65) return dark ? 0xf87171 : 0xdc2626;
    if (m > 0.35) return dark ? 0xfacc15 : 0xd97706;
    if (m > 0.14) return dark ? 0x38bdf8 : 0x0284c7;
    return dark ? 0x64748b : 0x475569;
  }

  // RK2 3D field line integrator for curved electric/magnetic streamlines
  function traceFieldLine(evalFn, startPos, sign, maxSteps = 60, stepLen = 0.11, boundR = 4.2, stopTest = null) {
    const pts = [startPos.clone()];
    const cur = startPos.clone();
    for (let i = 0; i < maxSteps; i++) {
      const f1 = evalFn(cur);
      const m1 = f1.length();
      if (m1 < 1e-4) break;
      const d1 = f1.divideScalar(m1).multiplyScalar(sign);
      const mid = cur.clone().addScaledVector(d1, stepLen * 0.5);
      const f2 = evalFn(mid);
      const m2 = f2.length();
      if (m2 < 1e-4) break;
      const d2 = f2.divideScalar(m2).multiplyScalar(sign);
      cur.addScaledVector(d2, stepLen);
      pts.push(cur.clone());
      if (cur.length() > boundR) break;
      if (stopTest && stopTest(cur)) break;
    }
    return pts;
  }

  function makeLabPedestal(rBase = 0.44, topY = -0.35, floorY = -1.55) {
    const grp = new THREE.Group();
    const h = Math.max(0.15, topY - floorY);
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(rBase * 0.16, rBase * 0.2, h, 18),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.56, roughness: 0.12, metalness: 0.18 })
    );
    stem.position.y = floorY + h * 0.5;
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(rBase * 0.32, rBase * 0.36, 0.08, 20),
      new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.72, roughness: 0.26 })
    );
    collar.position.y = topY - 0.04;
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(rBase * 0.84, rBase, 0.12, 24),
      new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.34 })
    );
    base.position.y = floorY - 0.06;
    grp.add(stem, collar, base);
    return grp;
  }

  function makeResistor(len = 0.78, rad = 0.11, axis = "x") {
    const grp = new THREE.Group();
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 64;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#e7d3b0";
    ctx.fillRect(0, 0, 256, 64);
    const stripes = [
      { x: 46, w: 20, col: "#991b1b" },
      { x: 84, w: 20, col: "#7c2d12" },
      { x: 122, w: 20, col: "#dc2626" },
      { x: 186, w: 18, col: "#ca8a04" }
    ];
    stripes.forEach((st) => {
      ctx.fillStyle = st.col;
      ctx.fillRect(st.x, 0, st.w, 64);
    });
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    const bodyMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.42, metalness: 0.08 });
    bodyMat.userData = { disposeMap: true };
    const body = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, len, 20), bodyMat);
    const capMat = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.85, roughness: 0.2 });
    [-len * 0.48, len * 0.48].forEach((yy) => {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(rad * 1.12, rad * 1.12, 0.09, 20), capMat);
      cap.position.y = yy;
      grp.add(cap);
    });
    grp.add(body);
    if (axis === "x") grp.rotation.z = -Math.PI / 2;
    else if (axis === "z") grp.rotation.x = Math.PI / 2;
    return grp;
  }

  function makeEarthTexture() {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 256;
    const ctx = c.getContext("2d");
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, "#1d4ed8");
    grad.addColorStop(0.5, "#0369a1");
    grad.addColorStop(1, "#1e3a8a");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);

    // Stylized continents
    ctx.fillStyle = "#15803d";
    const blobs = [
      [115, 82, 42, 34, -0.3], [148, 152, 28, 44, 0.2],
      [272, 74, 52, 30, 0.1], [295, 134, 34, 42, -0.1],
      [365, 88, 62, 36, 0.15], [405, 168, 28, 20, -0.2]
    ];
    blobs.forEach(([x, y, rx, ry, rot]) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
    // Subtle lat/lon graticule
    ctx.strokeStyle = "rgba(186, 230, 253, 0.24)";
    ctx.lineWidth = 1;
    for (let x = 32; x < 512; x += 42.6) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 256);
      ctx.stroke();
    }
    for (let y = 32; y < 256; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }
    return new THREE.CanvasTexture(c);
  }

  function drawPlotAxes(canvas, xMin, xMax, yMin, yMax, opts = {}) {
    const ctx = canvas.getContext("2d");
    const hd = canvas._hdScale || 1;
    const W = canvas._logicalW || canvas.width;
    const Hc = canvas._logicalH || canvas.height;
    if (ctx.setTransform) ctx.setTransform(hd, 0, 0, hd, 0, 0);
    if ("imageSmoothingEnabled" in ctx) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
    }
    const T = getPlotTheme();
    ctx.clearRect(0, 0, W, Hc);
    ctx.fillStyle = T.bg;
    ctx.fillRect(0, 0, W, Hc);

    const pad = { l: opts.padL || 66, r: opts.padR || 20, t: opts.padT || 30, b: opts.padB || 36 };
    const pw = W - pad.l - pad.r;
    const ph = Hc - pad.t - pad.b;
    const toX = (x) => pad.l + ((x - xMin) / (xMax - xMin || 1)) * pw;
    const toY = (y) => pad.t + (1 - (y - yMin) / (yMax - yMin || 1)) * ph;

    const nx = opts.xTicks || 4;
    const ny = opts.yTicks || 4;
    ctx.font = "500 13px Inter, system-ui, sans-serif";
    const fmt = (v) => (
      Math.abs(v) < 1e-9 ? "0" :
      Math.abs(v) >= 100 ? v.toFixed(0) :
      Math.abs(v) >= 10 ? v.toFixed(1) :
      Math.abs(v) >= 0.05 ? v.toFixed(2).replace(/\.00$/, "") :
      v.toExponential(1)
    );

    for (let i = 0; i <= ny; i++) {
      const yy = pad.t + (ph * i) / ny;
      ctx.strokeStyle = T.grid;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pad.l, yy);
      ctx.lineTo(W - pad.r, yy);
      ctx.stroke();
      const valY = yMax - ((yMax - yMin) * i) / ny;
      ctx.fillStyle = T.muted;
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      ctx.fillText(fmt(valY), pad.l - 6, yy);
    }

    for (let i = 0; i <= nx; i++) {
      const xx = pad.l + (pw * i) / nx;
      ctx.strokeStyle = T.grid;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(xx, pad.t);
      ctx.lineTo(xx, Hc - pad.b);
      ctx.stroke();
      const valX = xMin + ((xMax - xMin) * i) / nx;
      ctx.fillStyle = T.muted;
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText(fmt(valX), xx, Hc - pad.b + 5);
    }

    ctx.textBaseline = "alphabetic";
    ctx.strokeStyle = T.axis;
    ctx.lineWidth = 1.4;
    ctx.strokeRect(pad.l, pad.t, pw, ph);
    if (yMin < 0 && yMax > 0) {
      const y0 = toY(0);
      ctx.beginPath();
      ctx.moveTo(pad.l, y0);
      ctx.lineTo(W - pad.r, y0);
      ctx.stroke();
    }
    if (xMin < 0 && xMax > 0) {
      const x0 = toX(0);
      ctx.beginPath();
      ctx.moveTo(x0, pad.t);
      ctx.lineTo(x0, Hc - pad.b);
      ctx.stroke();
    }

    if (opts.title) {
      ctx.font = "600 17px Inter, system-ui, sans-serif";
      ctx.fillStyle = T.text;
      ctx.textAlign = "left";
      ctx.fillText(opts.title, pad.l, 20, Math.max(80, pw));
    }
    ctx.font = "500 13.5px Inter, system-ui, sans-serif";
    ctx.fillStyle = T.muted;
    if (opts.xLabel) {
      ctx.textAlign = "right";
      ctx.fillText(opts.xLabel, W - pad.r, Hc - 5);
    }
    if (opts.yLabel) {
      ctx.save();
      ctx.translate(13, pad.t + ph * 0.5);
      ctx.rotate(-Math.PI / 2);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(opts.yLabel, 0, 0);
      ctx.restore();
    }
    return { ctx, W, Hc, T, pad, pw, ph, toX, toY };
  }

  function addEdges(mesh, color = 0x64748b, opacity = 0.52, angle = 24) {
    if (!mesh || !mesh.geometry) return mesh;
    const eg = new THREE.EdgesGeometry(mesh.geometry, angle);
    const ln = new THREE.LineSegments(eg, new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity }));
    mesh.add(ln);
    return mesh;
  }

  function makeBenchBase(w = 4.2, d = 2.6, yTop = -1.65, opts = null) {
    const grp = new THREE.Group();
    const plateCol = (opts && opts.color) || 0x1e293b;
    const edgeCol = (opts && opts.edgeColor) || 0x475569;
    const plateH = 0.08;
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(w, plateH, d),
      new THREE.MeshStandardMaterial({ color: plateCol, metalness: 0.65, roughness: 0.36 })
    );
    deck.position.y = yTop - plateH * 0.5;
    addEdges(deck, edgeCol, 0.55);
    grp.add(deck);
    const footMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.72, roughness: 0.3 });
    const fx = Math.max(0.25, w * 0.5 - 0.28);
    const fz = Math.max(0.25, d * 0.5 - 0.24);
    [[-fx, -fz], [fx, -fz], [-fx, fz], [fx, fz]].forEach(([x, z]) => {
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.12, 0.14, 14), footMat);
      foot.position.set(x, yTop - plateH - 0.07, z);
      grp.add(foot);
    });
    return grp;
  }

  function makeTerminalPost(pos, color = 0xfbbf24, radius = 0.06, height = 0.14) {
    const grp = new THREE.Group();
    grp.position.copy(pos);
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 1.35, radius * 1.45, height * 0.45, 16),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.2 })
    );
    collar.position.y = height * 0.22;
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius, height, 16),
      new THREE.MeshStandardMaterial({ color, metalness: 0.8, roughness: 0.24 })
    );
    stem.position.y = height * 0.6;
    const cap = makeSphere(radius * 1.15, color, 1.0, 0.25, { segs: 12 });
    cap.position.y = height * 1.08;
    grp.add(collar, stem, cap);
    return grp;
  }

  function makeGroundSymbol(attachPos, yFloor = -1.7, label = "Tierra (V=0)", dirX = 1) {
    const grp = new THREE.Group();
    const lug = new THREE.Mesh(
      new THREE.CylinderGeometry(0.058, 0.058, 0.09, 14),
      new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.78, roughness: 0.28 })
    );
    lug.rotation.z = Math.PI / 2;
    lug.position.copy(attachPos);
    grp.add(lug);

    const elbowX = attachPos.x + dirX * 0.55;
    const gndY = Math.max(yFloor + 0.14, attachPos.y - 0.58);
    grp.add(makeTube([
      attachPos.clone(),
      new THREE.Vector3(elbowX, attachPos.y, attachPos.z),
      new THREE.Vector3(elbowX, gndY, attachPos.z)
    ], 0.025, 0x34d399, 0.95));

    [0.42, 0.27, 0.12].forEach((w, idx) => {
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(w, 0.034, 0.055),
        new THREE.MeshStandardMaterial({ color: 0x34d399, emissive: 0x10b981, emissiveIntensity: 0.35, metalness: 0.4, roughness: 0.35 })
      );
      bar.position.set(elbowX, gndY - idx * 0.085, attachPos.z);
      grp.add(bar);
    });
    if (label) {
      grp.add(makeLabel(label, new THREE.Vector3(elbowX, gndY - 0.36, attachPos.z + 0.1), { color: "#6ee7b7", scale: 0.78 }));
    }
    return grp;
  }

  function makeThickCutSphere(rIn, rOut, color, capColor, opacity = 0.5, cutaway = true, opts = null) {
    const grp = new THREE.Group();
    const metalness = opts && typeof opts.metalness === "number" ? opts.metalness : 0.65;
    const roughness = opts && typeof opts.roughness === "number" ? opts.roughness : 0.28;
    const outerMesh = makeCutSphere(rOut, color, opacity, cutaway);
    outerMesh.material.metalness = metalness;
    outerMesh.material.roughness = roughness;
    grp.add(outerMesh);
    const phiStart = outerMesh.userData.phiStart;
    const phiLen = outerMesh.userData.phiLen;
    const phiEnd = phiStart + phiLen;

    if (rIn > 0.05) {
      const innerMesh = new THREE.Mesh(
        new THREE.SphereGeometry(rIn, 38, 22, phiStart, phiLen),
        new THREE.MeshStandardMaterial({
          color,
          metalness: Math.max(0.15, metalness - 0.1),
          roughness: Math.min(0.6, roughness + 0.1),
          transparent: opacity < 1,
          opacity: Math.max(0.24, opacity * 0.88),
          side: THREE.DoubleSide,
          depthWrite: opacity >= 0.92
        })
      );
      grp.add(innerMesh);
    }

    const sphPt = (r, phi, th) => new THREE.Vector3(-r * Math.cos(phi) * Math.sin(th), r * Math.cos(th), r * Math.sin(phi) * Math.sin(th));
    if (phiLen < Math.PI * 1.99) {
      const segs = 26;
      const rSafe = Math.max(0.004, rIn);
      const capOp = rIn <= 0.05 ? Math.min(0.45, opacity) : Math.min(0.92, opacity + 0.35);
      [phiStart, phiEnd].forEach((phi) => {
        const pos = [];
        const idx = [];
        const bPts = [];
        for (let i = 0; i <= segs; i++) {
          const th = (i / segs) * Math.PI;
          const p0 = sphPt(rSafe, phi, th);
          const p1 = sphPt(rOut, phi, th);
          pos.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z);
          bPts.push(p1);
          if (i < segs) {
            const b = i * 2;
            idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
          }
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
        geo.setIndex(idx);
        geo.computeVertexNormals();
        grp.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
          color: capColor || color,
          metalness,
          roughness: roughness * 0.85,
          transparent: capOp < 1,
          opacity: capOp,
          side: THREE.DoubleSide,
          depthWrite: capOp >= 0.85,
          polygonOffset: true,
          polygonOffsetFactor: 1
        })));
        if (rIn > 0.02) {
          for (let i = segs; i >= 0; i--) bPts.push(sphPt(rSafe, phi, (i / segs) * Math.PI));
          bPts.push(sphPt(rOut, phi, 0));
        }
        const edgeDark = typeof document === "undefined" || document.documentElement.classList.contains("dark");
        grp.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(bPts), new THREE.LineBasicMaterial({ color: capColor || (edgeDark ? 0xe2e8f0 : 0x334155), transparent: true, opacity: 0.85 })));
      });
    }
    const eqDark = typeof document === "undefined" || document.documentElement.classList.contains("dark");
    const eqPts = [];
    for (let i = 0; i <= 40; i++) eqPts.push(sphPt(rOut + 0.004, phiStart + (i / 40) * phiLen, Math.PI * 0.5));
    grp.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(eqPts), new THREE.LineBasicMaterial({ color: capColor || (eqDark ? 0xe2e8f0 : 0x334155), transparent: true, opacity: 0.7 })));
    return grp;
  }

  function makeWaveRibbon(nPts, color = 0xfacc15, opacity = 0.24, emissiveIntensity = 0.25) {
    const pos = new Float32Array(nPts * 2 * 3);
    const idx = [];
    for (let i = 0; i < nPts - 1; i++) {
      const b = i * 2;
      idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setIndex(idx);
    const mat = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity,
      transparent: opacity < 1,
      opacity,
      side: THREE.DoubleSide,
      roughness: 0.35,
      metalness: 0.1,
      depthWrite: opacity >= 0.92,
      polygonOffset: true,
      polygonOffsetFactor: 1
    });
    return new THREE.Mesh(geo, mat);
  }

  function updateRibbonPair(mesh, topPts, botPts) {
    if (!mesh || !mesh.geometry) return;
    const pos = mesh.geometry.attributes.position;
    const count = Math.min(topPts.length, botPts.length, pos.count >> 1);
    for (let i = 0; i < count; i++) {
      const t = topPts[i];
      const b = botPts[i];
      pos.setXYZ(i * 2, t.x, t.y, t.z);
      pos.setXYZ(i * 2 + 1, b.x, b.y, b.z);
    }
    pos.needsUpdate = true;
    mesh.geometry.computeVertexNormals();
  }

  return {
    clearGroup,
    makeLabel,
    makeArrow,
    makeTube,
    makeCoil,
    makeCutSphere,
    makeThickCutSphere,
    makeSphere,
    makeWireRing,
    makeLabPedestal,
    makeBenchBase,
    makeTerminalPost,
    makeGroundSymbol,
    makeWaveRibbon,
    updateRibbonPair,
    addEdges,
    makeResistor,
    makeEarthTexture,
    drawPlotAxes,
    fibonacciSphereDirections,
    makePlotCanvas,
    getPlotTheme,
    getDensity,
    scaleCount,
    fieldColorByMag,
    traceFieldLine
  };
})();
