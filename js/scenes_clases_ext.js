(function () {
  "use strict";

  const EM = window.EMSim || (window.EMSim = { modules: {} });
  if (!EM.modules) EM.modules = {};
  const H = EM.H;

  const K_E = 8.98755e9;
  const EPS0 = 8.8541878e-12;
  const MU0 = 4e-7 * Math.PI;

  // Shared 2D plot helper powered by H.drawPlotAxes with consistent numeric ticks
  function setupPlot(canvas, xMin, xMax, yMin, yMax, opts = {}) {
    const res = H.drawPlotAxes(canvas, xMin, xMax, yMin, yMax, opts);
    res.ctx.textAlign = "left";
    res.ctx.textBaseline = "alphabetic";
    return res;
  }

  function safeArrow(group, orig, dirVec, len, color, shaftR = 0.032, headL = 0.16, headR = 0.075) {
    if (!dirVec || len < 0.09) return null;
    const l2 = dirVec.lengthSq();
    if (l2 < 1e-10) return null;
    const arr = H.makeArrow(orig, dirVec.clone().normalize(), len, color, shaftR, Math.min(headL, len * 0.48), headR);
    group.add(arr);
    return arr;
  }

  function makeCircleLoop(radius, color, axis = "y", opacity = 0.8) {
    const pts = [];
    const segs = 48;
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const c = Math.cos(a) * radius;
      const s = Math.sin(a) * radius;
      if (axis === "x") pts.push(new THREE.Vector3(0, c, s));
      else if (axis === "z") pts.push(new THREE.Vector3(c, s, 0));
      else pts.push(new THREE.Vector3(c, 0, s));
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity });
    return new THREE.Line(geo, mat);
  }

  function chargeColor(q) {
    if (q > 0.05) return 0xf87171;
    if (q < -0.05) return 0x38bdf8;
    return 0x94a3b8;
  }

  // =========================================================================
  // 1. CLASES I–III: Coulomb, Flujo Eléctrico, Gauss (Hilo/Plano), Puntas y ∇V
  // =========================================================================
  EM.modules.electrostatica_coulomb_gauss = {
    id: "electrostatica_coulomb_gauss",
    groupName: "Parcial 1",
    title: "Coulomb, Flujo, Gauss (Hilo/Plano) y ∇V",
    subtitle: "Superposición 3D · Flujo EA·cosθ · Simetrías cilíndrica/plana · Efecto puntas · E = −∇V",
    camera: [5.4, 4.3, 6.2],
    state: {
      mode: "coulomb", // coulomb | flujo | hilo | plano | puntas | gradiente
      coulombPreset: "tres_cargas", // tres_cargas | cuadrupolo | anillo | hilo_finito
      subConductor: "esferas_puntas", // esferas_puntas | induccion | jaula
      fluxSource: "puntual", // puntual | uniforme
      fluxFilter: "solo_plano", // solo_plano | todo
      q1: 3.0,
      q2: -2.0,
      q3: 2.5,
      angleDeg: 25,
      planePhi: 0,
      planeDist: 1.4,
      distParam: 1.8
    },
    controls: [
      {
        type: "select",
        key: "mode",
        label: "Fenómeno (Clases I–III)",
        options: [
          { value: "coulomb", text: "Clase I: Ley de Coulomb y Superposición 3D (q₁, q₂, q₃)" },
          { value: "flujo", text: "Clase II: Flujo Eléctrico y Plano Direccional" },
          { value: "hilo", text: "Clase II: Gauss Hilo Infinito (Simetría Cilíndrica)" },
          { value: "plano", text: "Clase II: Gauss Plano (Infinito vs Finito)" },
          { value: "puntas", text: "Clase I/III: Conductores, Efecto Puntas y Jaula" },
          { value: "gradiente", text: "Clase III: Superficie V(x,z) y Gradiente E = −∇V" }
        ]
      },
      {
        type: "segmented",
        key: "coulombPreset",
        label: "Distribución de cargas",
        visibleWhen: (s) => s.mode === "coulomb",
        options: [
          { value: "tres_cargas", text: "3 Cargas" },
          { value: "cuadrupolo", text: "Cuadrupolo" },
          { value: "anillo", text: "Anillo" },
          { value: "hilo_finito", text: "Hilo finito" }
        ]
      },
      {
        type: "segmented",
        key: "fluxSource",
        label: "Fuente de campo (Flujo)",
        visibleWhen: (s) => s.mode === "flujo",
        options: [
          { value: "puntual", text: "Carga puntual +Q (1/r²)" },
          { value: "uniforme", text: "Campo uniforme E" }
        ]
      },
      {
        type: "segmented",
        key: "fluxFilter",
        label: "Visibilidad de vectores",
        visibleWhen: (s) => s.mode === "flujo" && s.fluxSource === "puntual",
        options: [
          { value: "solo_plano", text: "Solo atraviesan plano n̂" },
          { value: "todo", text: "Todo el campo 3D" }
        ]
      },
      {
        type: "segmented",
        key: "subConductor",
        label: "Sub-escena Conductores / Inducción",
        visibleWhen: (s) => s.mode === "puntas",
        options: [
          { value: "esferas_puntas", text: "2 Esferas + Punta" },
          { value: "induccion", text: "Inducción neutra" },
          { value: "jaula", text: "Jaula Faraday" }
        ]
      },
      {
        type: "range", key: "q1", label: "Carga q₁ (o Q total / λ / σ)", min: -5, max: 5, step: 0.5, unit: " μC",
        visibleWhen: (s) => s.mode === "coulomb" || s.mode === "hilo" || s.mode === "plano" || s.mode === "gradiente" || (s.mode === "flujo" && s.fluxSource === "puntual") || (s.mode === "puntas" && s.subConductor === "induccion")
      },
      {
        type: "range", key: "q2", label: "Carga q₂", min: -5, max: 5, step: 0.5, unit: " μC",
        visibleWhen: (s) => (s.mode === "coulomb" && s.coulombPreset === "tres_cargas") || s.mode === "gradiente"
      },
      {
        type: "range", key: "q3", label: "Carga q₃", min: -5, max: 5, step: 0.5, unit: " μC",
        visibleWhen: (s) => s.mode === "coulomb" && s.coulombPreset === "tres_cargas"
      },
      {
        type: "range", key: "angleDeg", label: "Inclinación θ del plano", min: 0, max: 90, step: 5, unit: "°",
        visibleWhen: (s) => s.mode === "flujo"
      },
      {
        type: "range", key: "planePhi", label: "Dirección azimutal φ del plano", min: 0, max: 345, step: 15, unit: "°",
        visibleWhen: (s) => s.mode === "flujo" && s.fluxSource === "puntual"
      },
      {
        type: "range", key: "planeDist", label: "Distancia plano d al origen", min: 0.8, max: 2.6, step: 0.2, unit: " m",
        visibleWhen: (s) => s.mode === "flujo" && s.fluxSource === "puntual"
      },
      {
        type: "range", key: "distParam", label: "Radio / Distancia r gaussiana", min: 0.6, max: 3.6, step: 0.2, unit: " m",
        visibleWhen: (s) => s.mode === "hilo" || s.mode === "plano"
      }
    ],
    formulaHtml:
      "<b>Coulomb:</b> F₁ = Σ k·q₁qᵢ/r² r̂ᵢ &nbsp;|&nbsp; <b>Campo puntual:</b> E(r) = k·q/r² r̂ (decae 1/r²)<br/>" +
      "<b>Flujo:</b> Φ<sub>E</sub> = ∬ E·n̂ dA &nbsp;(para carga puntual: Φ<sub>E</sub> = q·Ω / (4πε₀))<br/>" +
      "<b>Hilo infinito:</b> E(r) = λ/(2πε₀r) &nbsp;|&nbsp; " +
      "<b>Plano:</b> E = σ/(2ε₀) &nbsp;|&nbsp; " +
      "<b>Equilibrio:</b> V₁ = V₂ ⇒ σ₁/σ₂ = r₂/r₁ &nbsp;|&nbsp; " +
      "<b>Gradiente:</b> E = −∇V",
    biblioHtml:
      "<b>Cátedra FEM (UHI):</b> Clases I–III (Coulomb, Líneas de Campo, Flujo y Teorema de Gauss).<br/>" +
      "<b>Bibliografía:</b> Young &amp; Freedman (Sears-Zemansky), <i>Física Universitaria Vol. 2</i>, Caps. 21–23 · D. J. Griffiths, <i>Introduction to Electrodynamics</i>, Cap. 2.",
    examNote:
      "Parcial / Final: Las líneas de campo salen de +q, terminan en −q y se curvan al superponer cargas; su magnitud cae con 1/r². En dos esferas conductoras unidas están al mismo V (σ₁/σ₂ = r₂/r₁). En Gauss cilíndrico, las tapas no aportan flujo porque E ⊥ n̂.",

    _fluxBasis(s) {
      const th = (s.angleDeg * Math.PI) / 180;
      const ph = ((s.planePhi || 0) * Math.PI) / 180;
      // Normal vector of plane (tilted by theta from horizontal azimuth phi), plus plane center at distance d along radial ray phi
      const dirCenter = new THREE.Vector3(Math.cos(ph), 0, Math.sin(ph));
      const normal = new THREE.Vector3(Math.cos(th) * Math.cos(ph), Math.sin(th), Math.cos(th) * Math.sin(ph)).normalize();
      const upRef = Math.abs(normal.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
      const t1 = new THREE.Vector3().crossVectors(upRef, normal).normalize();
      const t2 = new THREE.Vector3().crossVectors(normal, t1).normalize();
      const center = dirCenter.multiplyScalar(s.planeDist || 1.4);
      return { center, normal, t1, t2, th, ph };
    },

    _evalPointFlux(s) {
      const qMicro = s.q1;
      const { center, normal, t1, t2 } = this._fluxBasis(s);
      const size = 2.0;
      const N = 14;
      const dA = (size * size) / (N * N);
      let flux = 0;
      const tmp = new THREE.Vector3();
      for (let i = 0; i < N; i++) {
        const u = -size * 0.5 + ((i + 0.5) / N) * size;
        for (let j = 0; j < N; j++) {
          const v = -size * 0.5 + ((j + 0.5) / N) * size;
          tmp.copy(center).addScaledVector(t1, u).addScaledVector(t2, v);
          const r = Math.max(0.25, tmp.length());
          const eDotN = (K_E * qMicro * 1e-6 * tmp.dot(normal)) / Math.pow(r, 3);
          flux += eDotN * dA;
        }
      }
      return { qMicro, flux };
    },

    _coulombData(s) {
      const preset = s.coulombPreset || "tres_cargas";
      if (preset === "cuadrupolo") {
        const qBase = s.q1;
        const off = 1.25;
        const charges = [
          { pos: new THREE.Vector3(-off, 0.2, off), q: qBase, name: "+Q₁" },
          { pos: new THREE.Vector3(off, 0.2, off), q: -qBase, name: "−Q₂" },
          { pos: new THREE.Vector3(off, 0.2, -off), q: qBase, name: "+Q₃" },
          { pos: new THREE.Vector3(-off, 0.2, -off), q: -qBase, name: "−Q₄" }
        ];
        return { preset, charges, qTotal: qBase };
      }
      if (preset === "anillo") {
        const qTot = s.q1;
        const N = 18;
        const R = 1.55;
        const charges = [];
        for (let i = 0; i < N; i++) {
          const a = (i / N) * Math.PI * 2;
          charges.push({ pos: new THREE.Vector3(R * Math.cos(a), 0.45, R * Math.sin(a)), q: qTot / N });
        }
        return { preset, charges, R, qTotal: qTot };
      }
      if (preset === "hilo_finito") {
        const qTot = s.q1;
        const N = 15;
        const halfL = 1.85;
        const charges = [];
        for (let i = 0; i < N; i++) {
          const x = -halfL + (2 * halfL * i) / (N - 1);
          charges.push({ pos: new THREE.Vector3(x, 0.35, 0), q: qTot / N });
        }
        return { preset, charges, halfL, qTotal: qTot };
      }

      const r1 = new THREE.Vector3(-1.55, 0.2, 0.85);
      const r2 = new THREE.Vector3(1.65, 0.2, 0.95);
      const r3 = new THREE.Vector3(0.05, 0.2, -1.65);

      const pairForce = (qa, ra, qb, rb) => {
        const diff = ra.clone().sub(rb);
        const d = Math.max(0.4, diff.length());
        const mag = (qa * qb) / (d * d);
        return diff.normalize().multiplyScalar(mag * 0.65); // visual scale
      };
      const pairForceSI = (qa, ra, qb, rb) => {
        const diff = ra.clone().sub(rb);
        const d = Math.max(0.4, diff.length());
        return (K_E * Math.abs(qa * qb) * 1e-12 / (d * d)) * 1e3; // mN
      };

      const F12 = pairForce(s.q1, r1, s.q2, r2);
      const F13 = pairForce(s.q1, r1, s.q3, r3);
      const Fnet = F12.clone().add(F13);
      const f12mN = pairForceSI(s.q1, r1, s.q2, r2);
      const f13mN = pairForceSI(s.q1, r1, s.q3, r3);
      const fNetmN = (Fnet.length() / 0.65) * K_E * 1e-9;
      const charges = [
        { pos: r1, q: s.q1, name: "q₁" },
        { pos: r2, q: s.q2, name: "q₂" },
        { pos: r3, q: s.q3, name: "q₃" }
      ];
      return { preset, r1, r2, r3, F12, F13, Fnet, f12mN, f13mN, fNetmN, charges };
    },

    build(group, s) {
      s._anim = null;
      const beadGeo = new THREE.SphereGeometry(0.028, 10, 8);
      const spawnPathBeads = (list, pts, colHex, perLine = 2) => {
        if (!pts || pts.length < 2) return;
        for (let b = 0; b < perLine; b++) {
          const mat = new THREE.MeshBasicMaterial({ color: colHex, transparent: true, opacity: 0.0 });
          const m = new THREE.Mesh(beadGeo, mat);
          m.position.copy(pts[0]);
          group.add(m);
          list.push({ mesh: m, pts, phase: (b / perLine + list.length * 0.13) % 1, speed: 0.28 });
        }
      };

      const renderStreamline = (pts, sign, beadList, lineHex = 0x38bdf8, fadeTail = false) => {
        if (pts.length <= 3) return;
        const curve = new THREE.CatmullRomCurve3(pts);
        const smoothPts = curve.getPoints(Math.min(54, Math.max(18, pts.length * 2)));
        const n = smoothPts.length;
        const positions = new Float32Array(n * 3);
        const colors = new Float32Array(n * 3);
        const cCore = new THREE.Color(lineHex);
        const cBg = new THREE.Color(document.documentElement.classList.contains("dark") ? 0x14171c : 0xdfe5ee);
        const tmp = new THREE.Color();
        const isOpen = fadeTail || smoothPts[n - 1].length() > 3.1;
        for (let i = 0; i < n; i++) {
          const p = smoothPts[i];
          positions[i * 3] = p.x;
          positions[i * 3 + 1] = p.y;
          positions[i * 3 + 2] = p.z;
          const u = i / Math.max(1, n - 1);
          const fade = isOpen ? Math.max(0, Math.min(1, (1 - u) / 0.34)) : 1.0;
          tmp.lerpColors(cBg, cCore, fade);
          colors[i * 3] = tmp.r;
          colors[i * 3 + 1] = tmp.g;
          colors[i * 3 + 2] = tmp.b;
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
        geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
        group.add(new THREE.Line(geo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.72 })));

        const midIdx = Math.min(n - 2, Math.max(1, Math.floor(n * 0.32)));
        const tan = smoothPts[midIdx + 1].clone().sub(smoothPts[midIdx]);
        if (tan.lengthSq() > 1e-6) {
          safeArrow(group, smoothPts[midIdx], sign > 0 ? tan : tan.negate(), 0.17, lineHex, 0.008, 0.072, 0.026);
        }
        if (beadList && beadList.length < 44) {
          const ordered = sign > 0 ? smoothPts : smoothPts.slice().reverse();
          spawnPathBeads(beadList, ordered, sign > 0 ? 0xfbbf24 : 0x7dd3fc, 2);
        }
      };

      if (s.mode === "coulomb") {
        const data = this._coulombData(s);
        const list = data.charges;
        const streamBeads = [];

        // Lowered frosted optical measurement stage so 3D field arches flow cleanly above base without slicing through it
        const stageY = -1.35;
        const stageMesh = new THREE.Mesh(
          new THREE.BoxGeometry(5.55, 0.07, 5.55),
          new THREE.MeshStandardMaterial({ color: 0x161922, transparent: true, opacity: 0.72, roughness: 0.3, metalness: 0.35, depthWrite: false })
        );
        stageMesh.position.y = stageY;
        H.addEdges(stageMesh, 0x475569, 0.68);
        group.add(stageMesh);
        const footMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.75, roughness: 0.28 });
        [[-2.5, -2.5], [2.5, -2.5], [-2.5, 2.5], [2.5, 2.5]].forEach(([fx, fz]) => {
          const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.24, 14), footMat);
          foot.position.set(fx, stageY - 0.15, fz);
          group.add(foot);
        });

        const addPinMount = (pos, colHex) => {
          const topOfStage = stageY + 0.04;
          const h = Math.max(0.15, pos.y - topOfStage);
          const pin = new THREE.Mesh(
            new THREE.CylinderGeometry(0.024, 0.036, h, 12),
            new THREE.MeshStandardMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.5, roughness: 0.15, metalness: 0.2 })
          );
          pin.position.set(pos.x, topOfStage + h * 0.5, pos.z);
          const pad = new THREE.Mesh(
            new THREE.CylinderGeometry(0.11, 0.13, 0.035, 16),
            new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.72, roughness: 0.3 })
          );
          pad.position.set(pos.x, topOfStage + 0.01, pos.z);
          const ring = H.makeWireRing(0.17, colHex, "y", 0.52);
          ring.position.set(pos.x, topOfStage + 0.02, pos.z);
          group.add(pin, pad, ring);
        };

        const evalE = (pos) => {
          const res = new THREE.Vector3();
          list.forEach((c) => {
            const d = pos.clone().sub(c.pos);
            const dist = Math.max(0.2, d.length());
            res.addScaledVector(d.normalize(), c.q / (dist * dist));
          });
          return res;
        };
        const evalV = (x, z) => {
          let v = 0;
          list.forEach((c) => {
            const dx = x - c.pos.x;
            const dy = stageY + 0.042 - c.pos.y;
            const dz = z - c.pos.z;
            v += c.q / Math.sqrt(dx * dx + dy * dy + dz * dz + 0.08);
          });
          return v;
        };

        if (data.preset === "tres_cargas") {
          const { r1, r2, r3, F12, F13, Fnet } = data;
          list.forEach((item) => {
            const rad = 0.21 + 0.03 * Math.abs(item.q);
            const col = chargeColor(item.q);
            const sph = H.makeSphere(rad, col, 0.98, 0.32);
            sph.position.copy(item.pos);
            const halo = H.makeSphere(rad * 1.48, col, 0.16, 0.35);
            halo.position.copy(item.pos);
            const eq = H.makeWireRing(rad * 1.32, col, "y", 0.65);
            eq.position.copy(item.pos);
            group.add(sph, halo, eq);
            addPinMount(item.pos, col);
            const signStr = item.q > 0 ? "+" : "";
            group.add(H.makeLabel(`${item.name} (${signStr}${item.q.toFixed(1)} μC)`, item.pos.clone().add(new THREE.Vector3(0, 0.64, 0)), {
              color: item.q >= 0 ? "#fca5a5" : "#7dd3fc",
              scale: 0.88
            }));
          });

          // Triangle guide lines connecting the 3 charges
          const triMat = new THREE.LineDashedMaterial({ color: 0x64748b, dashSize: 0.14, gapSize: 0.08 });
          const triLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints([r1, r2, r3, r1]), triMat);
          triLine.computeLineDistances();
          group.add(triLine);

          // Superposition force arrows on q1 (uniform scaling so parallelogram closes exactly)
          const maxF = Math.max(F12.length(), F13.length(), Fnet.length(), 1e-6);
          const fScale = maxF > 2.6 ? 2.6 / maxF : 1.0;
          const capLen = (v) => v.length() * fScale;
          if (F12.length() > 0.08) {
            safeArrow(group, r1, F12, capLen(F12), 0x34d399, 0.03, 0.18, 0.07);
            group.add(H.makeLabel("F₁₂", r1.clone().add(F12.clone().normalize().multiplyScalar(capLen(F12) + 0.25)), { color: "#6ee7b7", scale: 0.78 }));
          }
          if (F13.length() > 0.08) {
            safeArrow(group, r1, F13, capLen(F13), 0xfbbf24, 0.03, 0.18, 0.07);
            group.add(H.makeLabel("F₁₃", r1.clone().add(F13.clone().normalize().multiplyScalar(capLen(F13) + 0.25)), { color: "#fde68a", scale: 0.78 }));
          }
          if (Fnet.length() > 0.08) {
            const netL = capLen(Fnet);
            safeArrow(group, r1, Fnet, netL, 0xe879f9, 0.045, 0.22, 0.095);
            group.add(H.makeLabel("F₁ neta = F₁₂ + F₁₃", r1.clone().add(Fnet.clone().normalize().multiplyScalar(netL + 0.35)), { color: "#f0abfc", scale: 0.85 }));

            const p12 = r1.clone().add(F12.clone().normalize().multiplyScalar(capLen(F12)));
            const p13 = r1.clone().add(F13.clone().normalize().multiplyScalar(capLen(F13)));
            const pNet = r1.clone().add(Fnet.clone().normalize().multiplyScalar(netL));
            const paraMat = new THREE.LineDashedMaterial({ color: 0xc084fc, dashSize: 0.1, gapSize: 0.08 });
            [[p12, pNet], [p13, pNet]].forEach((seg) => {
              const ln = new THREE.Line(new THREE.BufferGeometry().setFromPoints(seg), paraMat);
              ln.computeLineDistances();
              group.add(ln);
            });
          }

          const stopFn = (pos) => list.some((c) => Math.abs(c.q) > 0.05 && pos.distanceTo(c.pos) < 0.26);
          const seedDirs = H.fibonacciSphereDirections(H.scaleCount(4, 10));
          list.forEach((item) => {
            if (Math.abs(item.q) < 0.08) return;
            const sign = item.q > 0 ? 1 : -1;
            seedDirs.forEach((d) => {
              const start = item.pos.clone().addScaledVector(d, 0.34);
              const pts = H.traceFieldLine(evalE, start, sign, 48, 0.11, 3.6, stopFn);
              renderStreamline(pts, sign, streamBeads, sign > 0 ? 0x38bdf8 : 0x67e8f9);
            });
          });
        } else if (data.preset === "cuadrupolo") {
          list.forEach((item) => {
            const col = chargeColor(item.q);
            const sph = H.makeSphere(0.26, col, 0.98, 0.34);
            sph.position.copy(item.pos);
            const halo = H.makeSphere(0.38, col, 0.16, 0.35);
            halo.position.copy(item.pos);
            group.add(sph, halo);
            addPinMount(item.pos, col);
            group.add(H.makeLabel(item.name, item.pos.clone().add(new THREE.Vector3(0, 0.54, 0)), {
              color: item.q >= 0 ? "#fca5a5" : "#7dd3fc",
              scale: 0.84
            }));
          });
          const sqPts = [list[0].pos, list[1].pos, list[2].pos, list[3].pos, list[0].pos];
          const sqMat = new THREE.LineDashedMaterial({ color: 0x64748b, dashSize: 0.12, gapSize: 0.08 });
          const sqLn = new THREE.Line(new THREE.BufferGeometry().setFromPoints(sqPts), sqMat);
          sqLn.computeLineDistances();
          group.add(sqLn);

          const stopFn = (pos) => list.some((c) => pos.distanceTo(c.pos) < 0.28);
          const seedDirs = H.fibonacciSphereDirections(H.scaleCount(5, 10));
          if (Math.abs(data.qTotal) > 0.05) {
            list.forEach((item) => {
              const sign = item.q > 0 ? 1 : -1;
              seedDirs.forEach((d) => {
                const start = item.pos.clone().addScaledVector(d, 0.33);
                const pts = H.traceFieldLine(evalE, start, sign, 52, 0.11, 3.6, stopFn);
                renderStreamline(pts, sign, streamBeads, 0x38bdf8);
              });
            });
          }
          group.add(H.makeLabel("Cuadrupolo eléctrico (E ∝ 1/r⁴ lejano)", new THREE.Vector3(0, 2.05, 0), { color: "#e2e8f0", scale: 0.92 }));
        } else if (data.preset === "anillo") {
          const ringCol = chargeColor(data.qTotal);
          const sign = data.qTotal >= 0 ? 1 : -1;
          const torus = new THREE.Mesh(
            new THREE.TorusGeometry(data.R, 0.095, 24, 64),
            new THREE.MeshStandardMaterial({ color: ringCol, emissive: ringCol, emissiveIntensity: 0.28, metalness: 0.52, roughness: 0.22 })
          );
          torus.rotation.x = Math.PI / 2;
          torus.position.y = 0.45;
          group.add(torus);
          [0.75 * Math.PI, -0.25 * Math.PI].forEach((a) => {
            addPinMount(new THREE.Vector3(data.R * Math.cos(a), 0.38, data.R * Math.sin(a)), ringCol);
          });
          const ringDots = 8;
          for (let i = 0; i < ringDots; i++) {
            const a = (i / ringDots) * Math.PI * 2;
            const node = H.makeSphere(0.115, ringCol, 0.98, 0.42, { segs: 14 });
            node.position.set(data.R * Math.cos(a), 0.45, data.R * Math.sin(a));
            group.add(node);
          }

          if (Math.abs(data.qTotal) > 0.05) {
            const azCount = H.scaleCount(5, 9);
            const stopFn = (pos) => Math.abs(Math.hypot(pos.x, pos.z) - data.R) < 0.14 && Math.abs(pos.y - 0.45) < 0.14;
            for (let i = 0; i < azCount; i++) {
              const az = (i / azCount) * Math.PI * 2;
              const radDir = new THREE.Vector3(Math.cos(az), 0, Math.sin(az));
              const corePt = radDir.clone().multiplyScalar(data.R).add(new THREE.Vector3(0, 0.45, 0));
              [0.45, -0.45, Math.PI * 0.5, -Math.PI * 0.5].forEach((pol) => {
                const offset = radDir.clone().multiplyScalar(Math.cos(pol) * 0.16).add(new THREE.Vector3(0, Math.sin(pol) * 0.16, 0));
                const pts = H.traceFieldLine(evalE, corePt.clone().add(offset), sign, 42, 0.11, 3.5, stopFn);
                renderStreamline(pts, sign, streamBeads, 0x38bdf8);
              });
            }
          }
          const cDot = H.makeSphere(0.085, 0xfacc15, 0.96, 0.4);
          cDot.position.set(0, 0.45, 0);
          group.add(cDot, H.makeWireRing(0.24, 0xfacc15, "y", 0.72).translateY(0.45));
          if (Math.abs(data.qTotal) > 0.05) {
            safeArrow(group, new THREE.Vector3(0, sign > 0 ? 0.62 : 1.47, 0), new THREE.Vector3(0, sign, 0), 0.85, 0x34d399, 0.035, 0.18, 0.075);
            safeArrow(group, new THREE.Vector3(0, sign > 0 ? 0.28 : -0.57, 0), new THREE.Vector3(0, -sign, 0), 0.85, 0x34d399, 0.035, 0.18, 0.075);
          }

          group.add(H.makeLabel(`Anillo Q = ${data.qTotal > 0 ? "+" : ""}${data.qTotal.toFixed(1)} μC (R = 1.55 m)`, new THREE.Vector3(0, 2.35, 0), { color: data.qTotal >= 0 ? "#fca5a5" : "#7dd3fc", scale: 0.9 }));
          group.add(H.makeLabel("Centro anillo: E = 0 (anulación axial)", new THREE.Vector3(1.65, 0.95, 0), { color: "#fde047", scale: 0.8 }));
        } else {
          const rodCol = chargeColor(data.qTotal);
          const sign = data.qTotal >= 0 ? 1 : -1;
          const rod = new THREE.Mesh(
            new THREE.CylinderGeometry(0.11, 0.11, data.halfL * 2, 24),
            new THREE.MeshStandardMaterial({ color: rodCol, emissive: rodCol, emissiveIntensity: 0.25, metalness: 0.48, roughness: 0.25 })
          );
          rod.rotation.z = Math.PI / 2;
          rod.position.y = 0.35;
          group.add(rod);
          [-data.halfL, data.halfL].forEach((ex) => {
            const cap = new THREE.Mesh(
              new THREE.SphereGeometry(0.125, 16, 12),
              new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.82, roughness: 0.22 })
            );
            cap.position.set(ex, 0.35, 0);
            group.add(cap);
            addPinMount(new THREE.Vector3(ex, 0.28, 0), rodCol);
          });

          const stopFn = (pos) => Math.abs(pos.x) <= data.halfL + 0.12 && Math.hypot(pos.y - 0.35, pos.z) < 0.16;
          if (Math.abs(data.qTotal) > 0.05) {
            const ringsX = H.scaleCount(4, 6);
            for (let ix = 0; ix < ringsX; ix++) {
              const rx = -data.halfL * 0.86 + (2 * data.halfL * 0.86 * ix) / Math.max(1, ringsX - 1);
              for (let k = 0; k < 5; k++) {
                const ang = (k / 5) * Math.PI * 2;
                const start = new THREE.Vector3(rx, 0.35 + 0.18 * Math.cos(ang), 0.18 * Math.sin(ang));
                const pts = H.traceFieldLine(evalE, start, sign, 40, 0.11, 3.5, stopFn);
                renderStreamline(pts, sign, streamBeads, 0x38bdf8);
              }
            }
            [-1, 1].forEach((exSign) => {
              [0.35, -0.35].forEach((dy) => {
                const start = new THREE.Vector3(exSign * (data.halfL + 0.16), 0.35 + dy * 0.3, 0);
                const pts = H.traceFieldLine(evalE, start, sign, 40, 0.11, 3.5, stopFn);
                renderStreamline(pts, sign, streamBeads, 0x38bdf8);
              });
            });
          }
          group.add(H.makeLabel(`Hilo finito L = 3.7 m · Q = ${data.qTotal > 0 ? "+" : ""}${data.qTotal.toFixed(1)} μC`, new THREE.Vector3(0, 2.05, 0), { color: data.qTotal >= 0 ? "#fca5a5" : "#7dd3fc", scale: 0.9 }));
          group.add(H.makeLabel("Extremos: efecto borde (curvatura E)", new THREE.Vector3(2.15, 0.95, 0), { color: "#fde047", scale: 0.78 }));
        }

        if (streamBeads.length) {
          s._anim = { tipo: "stream_beads", beads: streamBeads };
        }

        // Equipotential iso-contours laser-etched onto stage plane
        const cN = 26;
        const cSpan = 2.65;
        const vGrid = [];
        for (let ix = 0; ix <= cN; ix++) {
          vGrid[ix] = [];
          const gx = -cSpan + (2 * cSpan * ix) / cN;
          for (let iz = 0; iz <= cN; iz++) {
            const gz = -cSpan + (2 * cSpan * iz) / cN;
            vGrid[ix][iz] = evalV(gx, gz);
          }
        }
        const contourLevels = [
          { v: 0.95, col: 0xf87171, op: 0.45 },
          { v: 0.45, col: 0xfbbf24, op: 0.4 },
          { v: 0.0, col: 0x94a3b8, op: 0.3 },
          { v: -0.45, col: 0x38bdf8, op: 0.4 },
          { v: -0.95, col: 0x818cf8, op: 0.45 }
        ];
        contourLevels.forEach((lvl) => {
          const verts = [];
          for (let ix = 0; ix < cN; ix++) {
            const x0 = -cSpan + (2 * cSpan * ix) / cN;
            const x1 = -cSpan + (2 * cSpan * (ix + 1)) / cN;
            for (let iz = 0; iz < cN; iz++) {
              const z0 = -cSpan + (2 * cSpan * iz) / cN;
              const z1 = -cSpan + (2 * cSpan * (iz + 1)) / cN;
              const v00 = vGrid[ix][iz] - lvl.v;
              const v10 = vGrid[ix + 1][iz] - lvl.v;
              const v11 = vGrid[ix + 1][iz + 1] - lvl.v;
              const v01 = vGrid[ix][iz + 1] - lvl.v;
              const ptsEdge = [];
              if ((v00 > 0) !== (v10 > 0)) ptsEdge.push([x0 + (x1 - x0) * (v00 / (v00 - v10)), z0]);
              if ((v10 > 0) !== (v11 > 0)) ptsEdge.push([x1, z0 + (z1 - z0) * (v10 / (v10 - v11))]);
              if ((v11 > 0) !== (v01 > 0)) ptsEdge.push([x0 + (x1 - x0) * (v01 / (v01 - v11)), z1]);
              if ((v01 > 0) !== (v00 > 0)) ptsEdge.push([x0, z0 + (z1 - z0) * (v00 / (v00 - v01))]);
              if (ptsEdge.length === 2) {
                verts.push(ptsEdge[0][0], stageY + 0.042, ptsEdge[0][1], ptsEdge[1][0], stageY + 0.042, ptsEdge[1][1]);
              } else if (ptsEdge.length === 4) {
                verts.push(ptsEdge[0][0], stageY + 0.042, ptsEdge[0][1], ptsEdge[1][0], stageY + 0.042, ptsEdge[1][1]);
                verts.push(ptsEdge[2][0], stageY + 0.042, ptsEdge[2][1], ptsEdge[3][0], stageY + 0.042, ptsEdge[3][1]);
              }
            }
          }
          if (verts.length > 0) {
            const cGeo = new THREE.BufferGeometry();
            cGeo.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
            group.add(new THREE.LineSegments(cGeo, new THREE.LineBasicMaterial({ color: lvl.col, transparent: true, opacity: lvl.op })));
          }
        });

        const gridStep = H.scaleCount(3, 6);
        const span = 2.4;
        for (let ix = 0; ix < gridStep; ix++) {
          const gx = -span + (2 * span * ix) / Math.max(1, gridStep - 1);
          for (let iz = 0; iz < gridStep; iz++) {
            const gz = -span + (2 * span * iz) / Math.max(1, gridStep - 1);
            const pt = new THREE.Vector3(gx, stageY + 0.07, gz);
            const E = evalE(pt);
            const mag = E.length();
            if (mag > 0.05) {
              const norm = Math.min(1, mag / 3.8);
              const len = Math.min(0.85, Math.max(0.14, 0.14 + 0.7 * Math.pow(norm, 0.65)));
              safeArrow(group, pt, E, len, H.fieldColorByMag(norm), 0.016, Math.min(0.13, len * 0.4), 0.042);
            }
          }
        }
      } else if (s.mode === "flujo") {
        //YZ-plane bezel: top/bottom bars extend along Z (not X!) so corners meet cleanly
        const buildFrameBezel = (parentGrp, size = 2.05) => {
          const bezelMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.76, roughness: 0.26 });
          const half = size * 0.5;
          const barW = 0.075;
          [
            [0, half, 0, barW, barW, size + barW],
            [0, -half, 0, barW, barW, size + barW],
            [0, 0, half, barW, size - barW, barW],
            [0, 0, -half, barW, size - barW, barW]
          ].forEach(([x, y, z, w, h, d]) => {
            const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bezelMat);
            b.position.set(x, y, z);
            H.addEdges(b, 0x64748b, 0.55);
            parentGrp.add(b);
          });
        };

        const fluxBeads = [];
        if (s.fluxSource === "puntual") {
          group.add(H.makeBenchBase(5.2, 2.8, -1.75));
          const { center, normal, t1, t2 } = this._fluxBasis(s);
          const qVal = s.q1;
          const qSign = qVal >= 0 ? 1 : -1;
          const qCol = chargeColor(qVal);
          const qSph = H.makeSphere(0.24, qCol, 0.98, 0.45);
          const qHalo = H.makeSphere(0.38, qCol, 0.18, 0.35);
          const standQ = H.makeLabPedestal(0.36, -0.22, -1.75);
          group.add(qSph, qHalo, standQ);
          group.add(H.makeLabel(`${qVal > 0 ? "+" : ""}${qVal.toFixed(1)} μC (${Math.abs(qVal) > 0.05 ? "1/r²" : "E = 0"})`, new THREE.Vector3(0, 0.52, 0), { color: Math.abs(qVal) <= 0.05 ? "#cbd5e1" : qSign > 0 ? "#fca5a5" : "#7dd3fc", scale: 0.85 }));

          if (s.fluxFilter === "todo" && Math.abs(qVal) > 0.05) {
            const bgDirs = H.fibonacciSphereDirections(H.scaleCount(10, 26));
            bgDirs.forEach((d) => {
              [0.55, 1.45].forEach((r0) => {
                const mag = Math.abs(qVal) / (r0 * r0);
                const len = Math.min(0.82, Math.max(0.2, 0.18 + 0.22 * mag));
                const orig = qSign > 0 ? d.clone().multiplyScalar(r0) : d.clone().multiplyScalar(r0 + len);
                safeArrow(group, orig, d.clone().multiplyScalar(qSign), len, H.fieldColorByMag(Math.min(1, mag / 5)), 0.015, 0.1, 0.04);
              });
            });
          }

          const planeGrp = new THREE.Group();
          planeGrp.position.copy(center);
          planeGrp.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(normal, t1, t2));
          const planeMesh = new THREE.Mesh(
            new THREE.PlaneGeometry(2.0, 2.0),
            new THREE.MeshStandardMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.22, roughness: 0.18, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false })
          );
          planeMesh.rotation.y = Math.PI / 2;
          planeGrp.add(planeMesh);
          buildFrameBezel(planeGrp, 2.04);
          // Gimbal stem stopping cleanly below bottom bezel corner
          const pStand = H.makeLabPedestal(0.28, Math.min(-1.08, center.y - 1.15), -1.75);
          pStand.position.set(center.x, 0, center.z);
          group.add(pStand);
          safeArrow(planeGrp, new THREE.Vector3(0, 0, 0), new THREE.Vector3(1, 0, 0), 1.35, 0xfacc15, 0.032, 0.16, 0.075);
          group.add(planeGrp);
          group.add(H.makeLabel("n̂", center.clone().addScaledVector(normal, 1.52), { color: "#fde047", scale: 0.85 }));

          const nSide = H.scaleCount(3, 5);
          if (Math.abs(qVal) > 0.05) {
            for (let i = 0; i < nSide; i++) {
              const u = -0.78 + (1.56 * i) / Math.max(1, nSide - 1);
              for (let j = 0; j < nSide; j++) {
                const v = -0.78 + (1.56 * j) / Math.max(1, nSide - 1);
                const hit = center.clone().addScaledVector(t1, u).addScaledVector(t2, v);
                const rLen = Math.max(0.35, hit.length());
                const rDir = hit.clone().normalize();
                const rayLine = new THREE.Line(
                  new THREE.BufferGeometry().setFromPoints([rDir.clone().multiplyScalar(0.28), hit]),
                  new THREE.LineBasicMaterial({ color: qSign > 0 ? 0xfbbf24 : 0x38bdf8, transparent: true, opacity: 0.45 })
                );
                group.add(rayLine);
                const localMag = Math.abs(qVal) / (rLen * rLen);
                const normMag = Math.min(1, localMag / 4.0);
                const arrowL = Math.min(0.9, Math.max(0.22, 0.22 + 0.62 * normMag));
                const arrOrig = qSign > 0 ? hit : hit.clone().addScaledVector(rDir, arrowL);
                safeArrow(group, arrOrig, rDir.clone().multiplyScalar(qSign), arrowL, H.fieldColorByMag(normMag), 0.016, 0.11, 0.044);
                const farPt = hit.clone().addScaledVector(rDir, arrowL + 0.15);
                const path = qSign > 0 ? [rDir.clone().multiplyScalar(0.3), farPt] : [farPt, rDir.clone().multiplyScalar(0.3)];
                spawnPathBeads(fluxBeads, path, qSign > 0 ? 0xfbbf24 : 0x38bdf8, 1);
              }
            }
          }
          const { flux } = this._evalPointFlux(s);
          group.add(H.makeLabel(`Plano direccional (φ=${s.planePhi}°, θ=${s.angleDeg}°, d=${s.planeDist.toFixed(1)}m) · Φ = ${(flux / 1000).toFixed(1)} kN·m²/C`, new THREE.Vector3(0, 2.25, 0), { color: "#e2e8f0", scale: 0.84 }));
        } else {
          group.add(H.makeBenchBase(5.8, 2.6, -1.65));
          const steps = H.scaleCount(3, 5);
          for (let iy = 0; iy < steps; iy++) {
            const py = -1.1 + (2.2 * iy) / Math.max(1, steps - 1);
            for (let iz = 0; iz < steps; iz++) {
              const pz = -0.95 + (1.9 * iz) / Math.max(1, steps - 1);
              safeArrow(group, new THREE.Vector3(-2.75, py, pz), new THREE.Vector3(1, 0, 0), 5.5, 0x38bdf8, 0.02, 0.15, 0.055);
              if (iy % 2 === 0 || iz % 2 === 0) {
                spawnPathBeads(fluxBeads, [new THREE.Vector3(-2.7, py, pz), new THREE.Vector3(2.7, py, pz)], 0x7dd3fc, 1);
              }
            }
          }
          group.add(H.makeLabel("Campo uniforme E", new THREE.Vector3(-2.1, 1.65, 0), { color: "#7dd3fc" }));

          const theta = (s.angleDeg * Math.PI) / 180;
          const cosT = Math.cos(theta);
          const pivot = new THREE.Group();
          pivot.rotation.z = -theta;
          group.add(pivot);

          const planeMesh = new THREE.Mesh(
            new THREE.PlaneGeometry(2.1, 2.1),
            new THREE.MeshStandardMaterial({
              color: cosT > 0.15 ? 0x22d3ee : 0x64748b,
              transparent: true,
              opacity: 0.18 + 0.34 * Math.abs(cosT),
              roughness: 0.2,
              metalness: 0.12,
              side: THREE.DoubleSide,
              depthWrite: false
            })
          );
          planeMesh.rotation.y = Math.PI / 2;
          pivot.add(planeMesh);
          buildFrameBezel(pivot, 2.14);
          group.add(H.makeLabPedestal(0.36, -1.08, -1.65));

          safeArrow(pivot, new THREE.Vector3(0, 0, 0), new THREE.Vector3(1, 0, 0), 1.65, 0xfacc15, 0.035, 0.18, 0.085);
          pivot.add(H.makeLabel("n̂ (normal)", new THREE.Vector3(1.88, 0.18, 0), { color: "#fde047", scale: 0.88 }));

          if (s.angleDeg >= 4) {
            const arcPts = [];
            for (let k = 0; k <= 18; k++) {
              const ang = -(k / 18) * theta;
              arcPts.push(new THREE.Vector3(Math.cos(ang) * 0.95, Math.sin(ang) * 0.95, 0));
            }
            group.add(H.makeTube(arcPts, 0.016, 0xfbbf24, 0.9));
            group.add(H.makeLabel(`θ=${s.angleDeg}°`, new THREE.Vector3(Math.cos(-theta * 0.5) * 1.25, Math.sin(-theta * 0.5) * 1.25, 0.05), { color: "#fde047", scale: 0.78 }));
          }

          const refMat = new THREE.LineDashedMaterial({ color: 0x7dd3fc, dashSize: 0.1, gapSize: 0.08 });
          const refLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(1.8, 0, 0)]), refMat);
          refLine.computeLineDistances();
          group.add(refLine);
          group.add(H.makeLabel(`θ = ${s.angleDeg}°  ·  Φ = E·A·cos(${s.angleDeg}°) = ${(200 * cosT).toFixed(1)} N·m²/C`, new THREE.Vector3(0, 1.9, 0), { color: "#e2e8f0" }));
        }
        if (fluxBeads.length) {
          s._anim = { tipo: "stream_beads", beads: fluxBeads };
        }
      } else if (s.mode === "hilo") {
        const lam = s.q1;
        const sign = lam >= 0 ? 1 : -1;
        const rReal = s.distParam;
        const rG = 0.48 + 0.48 * rReal;
        const wireCol = chargeColor(lam);
        group.add(H.makeBenchBase(4.4, 4.4, -2.52));
        const wire = new THREE.Mesh(
          new THREE.CylinderGeometry(0.068, 0.068, 5.0, 18),
          new THREE.MeshStandardMaterial({ color: wireCol, emissive: wireCol, emissiveIntensity: 0.35, metalness: 0.48, roughness: 0.25 })
        );
        const topClamp = H.makeTerminalPost(new THREE.Vector3(0, 2.45, 0), wireCol, 0.09, 0.18);
        const botClamp = new THREE.Mesh(
          new THREE.CylinderGeometry(0.16, 0.2, 0.14, 18),
          new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.75, roughness: 0.28 })
        );
        botClamp.position.y = -2.45;
        group.add(wire, topClamp, botClamp);

        const gaussCyl = new THREE.Mesh(
          new THREE.CylinderGeometry(rG, rG, 3.0, 36, 1, true),
          new THREE.MeshStandardMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.14, roughness: 0.25, side: THREE.DoubleSide, depthWrite: false })
        );
        group.add(gaussCyl);
        [-1.5, 1.5].forEach((yp) => {
          const cap = new THREE.Mesh(
            new THREE.CircleGeometry(rG, 36),
            new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.06, side: THREE.DoubleSide, depthWrite: false })
          );
          cap.rotation.x = Math.PI / 2;
          cap.position.y = yp;
          const ring = H.makeWireRing(rG, 0x38bdf8, "y", 0.88);
          ring.position.y = yp;
          group.add(cap, ring);
        });

        safeArrow(group, new THREE.Vector3(rG * 0.55, 1.5, 0), new THREE.Vector3(0, 1, 0), 0.75, 0x94a3b8, 0.025, 0.14, 0.06);
        group.add(H.makeLabel("Tapas: E ⊥ n̂ ⇒ Φ = 0", new THREE.Vector3(0.4, 2.25, 0), { color: "#cbd5e1", scale: 0.85 }));

        const radialBeads = [];
        if (Math.abs(lam) > 0.1) {
          const eMag = Math.min(1.65, 0.4 + 0.65 * (Math.abs(lam) / Math.max(0.5, rReal)));
          const nAng = H.scaleCount(4, 10);
          [-1.0, 0.0, 1.0].forEach((yy, yi) => {
            for (let k = 0; k < nAng; k++) {
              const ang = (k / nAng) * Math.PI * 2;
              const dir = new THREE.Vector3(Math.cos(ang), 0, Math.sin(ang));
              const orig = sign > 0 ? dir.clone().multiplyScalar(0.18).add(new THREE.Vector3(0, yy, 0)) : dir.clone().multiplyScalar(0.2 + eMag).add(new THREE.Vector3(0, yy, 0));
              safeArrow(group, orig, dir.clone().multiplyScalar(sign), eMag, sign > 0 ? 0xf87171 : 0x38bdf8, 0.024, 0.13, 0.056);
              if (yi === 1 || k % 2 === 0) {
                const pA = dir.clone().multiplyScalar(0.16).add(new THREE.Vector3(0, yy, 0));
                const pB = dir.clone().multiplyScalar(0.24 + eMag).add(new THREE.Vector3(0, yy, 0));
                spawnPathBeads(radialBeads, sign > 0 ? [pA, pB] : [pB, pA], sign > 0 ? 0xfbbf24 : 0x38bdf8, 1);
              }
            }
          });
        }
        if (radialBeads.length) s._anim = { tipo: "stream_beads", beads: radialBeads };
        group.add(H.makeLabel(`Hilo infinito λ = ${lam.toFixed(1)} μC/m`, new THREE.Vector3(-2.15, -2.22, 0), { color: Math.abs(lam) <= 0.1 ? "#cbd5e1" : lam > 0 ? "#fca5a5" : "#7dd3fc" }));
        group.add(H.makeLabel(`Superficie Gaussiana r = ${rReal.toFixed(1)} m`, new THREE.Vector3(1.6, -2.1, 0), { color: "#7dd3fc" }));
      } else if (s.mode === "plano") {
        const sig = s.q1;
        const sign = sig >= 0 ? 1 : -1;
        const col = chargeColor(sig);
        group.add(H.makeBenchBase(4.4, 4.2, -2.22));
        [0.9, -0.9].forEach((pz) => {
          const st = H.makeLabPedestal(0.28, -1.65, -2.22);
          st.position.z = pz;
          group.add(st);
        });

        const sheetGroup = new THREE.Group();
        const sheet = new THREE.Mesh(
          new THREE.BoxGeometry(0.11, 3.25, 3.25),
          new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.18, metalness: 0.48, roughness: 0.28 })
        );
        sheetGroup.add(sheet);
        const frameMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.78, roughness: 0.25 });
        [-1.65, 1.65].forEach((offset) => {
          const hBar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 3.4), frameMat);
          hBar.position.y = offset;
          H.addEdges(hBar, 0x94a3b8, 0.5);
          const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.4, 0.09), frameMat);
          vBar.position.z = offset;
          H.addEdges(vBar, 0x94a3b8, 0.5);
          sheetGroup.add(hBar, vBar);
        });
        if (Math.abs(sig) > 0.08) {
          for (let iy = 0; iy < 4; iy++) {
            for (let iz = 0; iz < 4; iz++) {
              const py = -1.1 + (2.2 * iy) / 3;
              const pz = -1.1 + (2.2 * iz) / 3;
              [-0.072, 0.072].forEach((fx) => {
                const dot = H.makeSphere(0.038, col, 0.96, 0.45, { segs: 10 });
                dot.position.set(fx, py, pz);
                sheetGroup.add(dot);
              });
            }
          }
        }
        group.add(sheetGroup);

        // Gaussian pillbox cylinder straddling plane with BOTH normal vectors dA
        const pill = new THREE.Mesh(
          new THREE.CylinderGeometry(0.55, 0.55, 2.2, 28, 1, true),
          new THREE.MeshStandardMaterial({ color: 0xfacc15, transparent: true, opacity: 0.14, roughness: 0.25, side: THREE.DoubleSide, depthWrite: false })
        );
        pill.rotation.z = Math.PI / 2;
        group.add(pill);
        [-1.1, 1.1].forEach((px) => {
          const capDisc = new THREE.Mesh(
            new THREE.CircleGeometry(0.55, 28),
            new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false })
          );
          capDisc.rotation.y = Math.PI / 2;
          capDisc.position.x = px;
          const capRing = H.makeWireRing(0.55, 0xfde047, "x", 0.88);
          capRing.position.x = px;
          safeArrow(group, new THREE.Vector3(px, 0, 0), new THREE.Vector3(px > 0 ? 1 : -1, 0, 0), 0.48, 0xfacc15, 0.022, 0.13, 0.055);
          group.add(capDisc, capRing);
        });

        const probeX = Math.min(3.6, Math.max(0.6, s.distParam));
        const gridN = H.scaleCount(3, 4);
        const fluxBeads = [];
        if (Math.abs(sig) > 0.1) {
          for (let iy = 0; iy < gridN; iy++) {
            const py = -1.12 + (2.24 * iy) / Math.max(1, gridN - 1);
            for (let iz = 0; iz < gridN; iz++) {
              const pz = -1.12 + (2.24 * iz) / Math.max(1, gridN - 1);
              const rEdge = Math.hypot(py, pz);
              if (rEdge > 1.2 && probeX > 1.05) {
                const flareAmt = Math.min(0.75, 0.25 + 0.3 * (probeX - 1.0));
                const radOut = new THREE.Vector3(0, py, pz).normalize();
                [1, -1].forEach((sideSign) => {
                  const p0 = new THREE.Vector3(sideSign * 0.12, py, pz);
                  const p1 = new THREE.Vector3(sideSign * (0.5 + 0.35 * probeX), py, pz).addScaledVector(radOut, flareAmt * 0.45);
                  const p2 = new THREE.Vector3(sideSign * (0.95 + 0.48 * probeX), py, pz).addScaledVector(radOut, flareAmt);
                  const curve = new THREE.QuadraticBezierCurve3(p0, p1, p2);
                  const cPts = curve.getPoints(16);
                  group.add(H.makeTube(cPts, 0.0085, 0x38bdf8, 0.65));
                  const tan = curve.getTangent(0.95);
                  safeArrow(group, p2, sign > 0 ? tan : tan.negate(), 0.22, 0x38bdf8, 0.013, 0.1, 0.04);
                  spawnPathBeads(fluxBeads, sign > 0 ? cPts : cPts.slice().reverse(), 0x7dd3fc, 1);
                });
              } else if (Math.abs(sig) > 0.05) {
                const len = Math.min(1.35, 0.35 + 0.16 * Math.abs(sig));
                safeArrow(group, new THREE.Vector3(sign > 0 ? 0.14 : 0.14 + len, py, pz), new THREE.Vector3(sign, 0, 0), len, 0x34d399, 0.02, 0.13, 0.055);
                safeArrow(group, new THREE.Vector3(sign > 0 ? -0.14 : -0.14 - len, py, pz), new THREE.Vector3(-sign, 0, 0), len, 0x34d399, 0.02, 0.13, 0.055);
                const pR0 = new THREE.Vector3(0.14, py, pz), pR1 = new THREE.Vector3(0.2 + len, py, pz);
                const pL0 = new THREE.Vector3(-0.14, py, pz), pL1 = new THREE.Vector3(-0.2 - len, py, pz);
                spawnPathBeads(fluxBeads, sign > 0 ? [pR0, pR1] : [pR1, pR0], 0x6ee7b7, 1);
                spawnPathBeads(fluxBeads, sign > 0 ? [pL0, pL1] : [pL1, pL0], 0x6ee7b7, 1);
              }
            }
          }
        }
        if (fluxBeads.length) s._anim = { tipo: "stream_beads", beads: fluxBeads };

        const eqPx = 0.55 + 0.48 * probeX;
        [-eqPx, eqPx].forEach((px) => {
          const eq = new THREE.Mesh(
            new THREE.PlaneGeometry(2.4, 2.4),
            new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false })
          );
          eq.rotation.y = Math.PI / 2;
          eq.position.x = px;
          H.addEdges(eq, 0x38bdf8, 0.45);
          const stEq = H.makeLabPedestal(0.22, -1.21, -2.22);
          stEq.position.x = px;
          group.add(eq, stEq);
        });
        group.add(H.makeLabel("E = σ/(2ε₀) cte en zona central (Φ = 2EA)", new THREE.Vector3(0, 2.25, 0), { color: "#6ee7b7" }));
        group.add(H.makeLabel("Bordes: fringing 3D (transición hacia 1/r² lejano)", new THREE.Vector3(0, -2.55, 0), { color: "#7dd3fc", scale: 0.86 }));
      } else if (s.mode === "puntas") {
        if (s.subConductor === "esferas_puntas") {
          group.add(H.makeBenchBase(4.8, 1.5, -1.68));
          const s1 = new THREE.Mesh(
            new THREE.SphereGeometry(1.15, 36, 26),
            new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.18, metalness: 0.74, roughness: 0.2 })
          );
          s1.position.set(-1.7, 0.15, 0);
          const s2 = new THREE.Mesh(
            new THREE.SphereGeometry(0.5, 30, 22),
            new THREE.MeshStandardMaterial({ color: 0xf87171, emissive: 0xdc2626, emissiveIntensity: 0.3, metalness: 0.7, roughness: 0.2 })
          );
          s2.position.set(1.35, 0.15, 0);
          const st1 = H.makeLabPedestal(0.55, -0.95, -1.68);
          st1.position.x = -1.7;
          const st2 = H.makeLabPedestal(0.42, -0.32, -1.68);
          st2.position.x = 1.35;
          group.add(st1, st2);

          const ferrule = new THREE.Mesh(
            new THREE.CylinderGeometry(0.24, 0.26, 0.18, 24),
            new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.85, roughness: 0.2 })
          );
          ferrule.rotation.z = -Math.PI / 2;
          ferrule.position.set(1.8, 0.15, 0);
          const cone = new THREE.Mesh(
            new THREE.ConeGeometry(0.21, 0.88, 28),
            new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 0.48, metalness: 0.65, roughness: 0.18 })
          );
          cone.rotation.z = -Math.PI / 2;
          cone.position.set(2.26, 0.15, 0);
          const wire = new THREE.Mesh(
            new THREE.CylinderGeometry(0.034, 0.034, 2.05, 14),
            new THREE.MeshStandardMaterial({ color: 0xfde047, metalness: 0.85, roughness: 0.18 })
          );
          wire.rotation.z = Math.PI / 2;
          wire.position.set(-0.08, 0.15, 0);
          group.add(s1, s2, ferrule, cone, wire);

          // Visible surface charge contrast (σ2 / σ1 = R1 / R2)
          H.fibonacciSphereDirections(10).forEach((d) => {
            const c1 = H.makeSphere(0.044, 0xf87171, 0.96, 0.4, { segs: 10 });
            c1.position.copy(s1.position).addScaledVector(d, 1.17);
            group.add(c1);
          });
          H.fibonacciSphereDirections(18).forEach((d) => {
            const c2 = H.makeSphere(0.044, 0xfacc15, 0.96, 0.5, { segs: 10 });
            c2.position.copy(s2.position).addScaledVector(d, 0.52);
            group.add(c2);
          });

          [0.75, 2.35, 3.9, 5.45].forEach((ang) => {
            const d = new THREE.Vector3(Math.cos(ang), Math.sin(ang), 0);
            safeArrow(group, s1.position.clone().addScaledVector(d, 1.17), d, 0.62, 0x7dd3fc, 0.02, 0.13, 0.055);
          });
          const s2Count = H.scaleCount(6, 10);
          for (let k = 0; k < s2Count; k++) {
            const ang = (k / s2Count) * Math.PI * 2;
            const d = new THREE.Vector3(Math.cos(ang), Math.sin(ang), 0.18 * Math.cos(2 * ang));
            if (Math.abs(ang) > 0.25 && Math.abs(ang - Math.PI) > 0.25) {
              safeArrow(group, s2.position.clone().addScaledVector(d.clone().normalize(), 0.52), d, 1.05, 0xf87171, 0.022, 0.15, 0.065);
            }
          }
          safeArrow(group, new THREE.Vector3(2.72, 0.15, 0), new THREE.Vector3(1, 0, 0), 1.55, 0xfacc15, 0.038, 0.2, 0.088);
          safeArrow(group, new THREE.Vector3(2.62, 0.23, 0), new THREE.Vector3(1, 0.34, 0), 1.15, 0xfacc15, 0.028, 0.16, 0.068);
          safeArrow(group, new THREE.Vector3(2.62, 0.07, 0), new THREE.Vector3(1, -0.34, 0), 1.15, 0xfacc15, 0.028, 0.16, 0.068);

          const coronaIons = [];
          const ionGeo = new THREE.SphereGeometry(0.055, 10, 8);
          for (let i = 0; i < 16; i++) {
            const mat = new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xfde047 : 0x38bdf8, transparent: true, opacity: 0.9 });
            const ion = new THREE.Mesh(ionGeo, mat);
            const spreadA = (i / 16) * Math.PI * 2;
            const coneSpread = 0.26 * (0.4 + 0.6 * ((i * 7) % 5) / 4);
            group.add(ion);
            coronaIons.push({ mesh: ion, phase: i / 16, vy: Math.cos(spreadA) * coneSpread, vz: Math.sin(spreadA) * coneSpread });
          }
          s._anim = { tipo: "puntas_corona", coronaIons, origin: new THREE.Vector3(2.7, 0.15, 0) };

          group.add(H.makeLabel("Esfera grande R₁ (menor σ, E)", new THREE.Vector3(-1.7, 1.7, 0), { color: "#7dd3fc", scale: 0.85 }));
          group.add(H.makeLabel("Hilo: V₁ = V₂", new THREE.Vector3(-0.08, 0.6, 0), { color: "#fde047", scale: 0.8 }));
          group.add(H.makeLabel("Punta / R₂ menor: ¡Efecto Puntas (viento iónico)!", new THREE.Vector3(1.55, 1.75, 0), { color: "#fca5a5", scale: 0.85 }));
        } else if (s.subConductor === "induccion") {
          group.add(H.makeBenchBase(5.2, 2.2, -1.68));
          const qInd = s.q1;
          const rodCol = chargeColor(qInd);
          const rod = new THREE.Mesh(
            new THREE.CylinderGeometry(0.18, 0.18, 2.1, 20),
            new THREE.MeshStandardMaterial({ color: rodCol, emissive: rodCol, emissiveIntensity: Math.abs(qInd) > 0.08 ? 0.32 : 0.0, metalness: 0.45, roughness: 0.25 })
          );
          rod.rotation.z = Math.PI / 2;
          rod.position.set(-2.1, 0, 0);
          const rodCap = H.makeSphere(0.185, rodCol, 0.98, 0.35);
          rodCap.position.set(-1.05, 0, 0);
          const rodStand = H.makeLabPedestal(0.36, -0.18, -1.68);
          rodStand.position.x = -2.1;
          group.add(rod, rodCap, rodStand);

          const neut = new THREE.Mesh(
            new THREE.SphereGeometry(1.15, 36, 26),
            new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.72, roughness: 0.22 })
          );
          neut.position.set(1.0, 0, 0);
          const neutStand = H.makeLabPedestal(0.55, -1.12, -1.68);
          neutStand.position.x = 1.0;
          group.add(neut, neutStand);

          const indBeads = [];
          if (Math.abs(qInd) > 0.08) {
            const nearSign = qInd > 0 ? -1 : 1;
            for (let k = -2; k <= 2; k++) {
              const pNear = H.makeSphere(0.09, chargeColor(nearSign), 0.96, 0.48, { segs: 12 });
              pNear.position.set(-0.08 + 0.05 * Math.abs(k), k * 0.34, 0.32 * Math.cos(k));
              const pFar = H.makeSphere(0.09, chargeColor(-nearSign), 0.96, 0.48, { segs: 12 });
              pFar.position.set(2.08 - 0.05 * Math.abs(k), k * 0.34, 0.32 * Math.cos(k));
              group.add(pNear, pFar);
              const curve = new THREE.QuadraticBezierCurve3(
                new THREE.Vector3(-1.05, k * 0.08, 0),
                new THREE.Vector3(-0.55, k * 0.24, 0.16 * Math.cos(k)),
                pNear.position.clone()
              );
              const pts = curve.getPoints(14);
              group.add(H.makeTube(pts, 0.012, 0x38bdf8, 0.6));
              spawnPathBeads(indBeads, nearSign < 0 ? pts : pts.slice().reverse(), 0x7dd3fc, 1);
            }
            s._anim = { tipo: "stream_beads", beads: indBeads };
            safeArrow(group, new THREE.Vector3(-0.15, 0, 0), new THREE.Vector3(-1, 0, 0), 0.88, 0x34d399, 0.04, 0.2, 0.09);
            group.add(H.makeLabel(`Barra ${qInd >= 0 ? "+" : "−"} (${qInd.toFixed(1)} μC)`, new THREE.Vector3(-2.1, 0.72, 0), { color: qInd >= 0 ? "#fca5a5" : "#7dd3fc" }));
            group.add(H.makeLabel("Fuerza neta SIEMPRE atractiva", new THREE.Vector3(-0.55, -1.32, 0), { color: "#6ee7b7" }));
          } else {
            group.add(H.makeLabel("Barra neutra (0.0 μC)", new THREE.Vector3(-2.1, 0.72, 0), { color: "#cbd5e1" }));
            group.add(H.makeLabel("Sin carga inductora: F = 0", new THREE.Vector3(-0.55, -1.32, 0), { color: "#cbd5e1" }));
          }
          group.add(H.makeLabel("Esfera metálica neutra (inducida)", new THREE.Vector3(1.15, 1.58, 0), { color: "#e2e8f0" }));
        } else {
          // Jaula de Faraday / Cavity with machined cutaway wall thickness & animated inner/outer flux
          const shellCut = H.makeThickCutSphere(1.25, 2.1, 0x64748b, 0x94a3b8, 0.46, true, { metalness: 0.72, roughness: 0.24 });
          const qInner = H.makeSphere(0.28, 0x38bdf8, 0.98, 0.52);
          const qHalo = H.makeSphere(0.42, 0x38bdf8, 0.18, 0.35);
          const stand = H.makeLabPedestal(0.52, -2.08, -2.52);
          group.add(shellCut, qInner, qHalo, stand);

          // Induced +q on inner wall (r=1.2) and -q on outer wall (r=2.14) respecting cutaway mouth
          const sphGapPhi = Math.atan2(0.893, -0.45);
          const phiLenJ = Math.PI * 1.38;
          const phiStartJ = sphGapPhi + (Math.PI * 2 - phiLenJ) * 0.5;
          H.fibonacciSphereDirections(22).forEach((d) => {
            let phi = Math.atan2(d.z, -d.x);
            if (phi < 0) phi += Math.PI * 2;
            let rel = (phi - phiStartJ) % (Math.PI * 2);
            if (rel < 0) rel += Math.PI * 2;
            if (rel < 0.12 || rel > phiLenJ - 0.12) return;
            const cIn = H.makeSphere(0.052, 0xf87171, 0.96, 0.48, { segs: 10 });
            cIn.position.copy(d).multiplyScalar(1.2);
            const cOut = H.makeSphere(0.052, 0x38bdf8, 0.96, 0.48, { segs: 10 });
            cOut.position.copy(d).multiplyScalar(2.14);
            group.add(cIn, cOut);
          });

          const jaulaBeads = [];
          H.fibonacciSphereDirections(12).forEach((d, idx) => {
            safeArrow(group, d.clone().multiplyScalar(1.15), d.clone().negate(), 0.72, 0xf87171, 0.022, 0.13, 0.056);
            safeArrow(group, d.clone().multiplyScalar(2.95), d.clone().negate(), 0.65, 0x38bdf8, 0.022, 0.13, 0.056);
            if (idx % 2 === 0) {
              spawnPathBeads(jaulaBeads, [d.clone().multiplyScalar(1.16), d.clone().multiplyScalar(0.38)], 0xfbbf24, 1);
              spawnPathBeads(jaulaBeads, [d.clone().multiplyScalar(3.0), d.clone().multiplyScalar(2.2)], 0x7dd3fc, 1);
            }
          });
          s._anim = { tipo: "stream_beads", beads: jaulaBeads };
          group.add(H.makeLabel("Carga −q dentro de cavidad", new THREE.Vector3(0, 0.58, 0), { color: "#7dd3fc", scale: 0.82 }));
          group.add(H.makeLabel("En espesor metal (1.25 < r < 2.1): E = 0", new THREE.Vector3(0, 2.45, 0), { color: "#fde047", scale: 0.9 }));
          group.add(H.makeLabel("Pared int: +q inducida | Pared ext: −q", new THREE.Vector3(0, -2.55, 0), { color: "#fca5a5", scale: 0.85 }));
        }
      } else if (s.mode === "gradiente") {
        const x1 = -1.35;
        const x2 = 1.35;
        const q1 = s.q1;
        const q2 = s.q2;
        const evalV = (x, z) => {
          const r1 = Math.sqrt((x - x1) * (x - x1) + z * z + 0.56);
          const r2 = Math.sqrt((x - x2) * (x - x2) + z * z + 0.56);
          const raw = 0.48 * (q1 / r1 + q2 / r2);
          return 1.85 * Math.tanh(raw / 1.85);
        };

        const N = 52;
        const size = 5.4;
        const geo = new THREE.PlaneGeometry(size, size, N, N);
        geo.rotateX(-Math.PI / 2);
        const pos = geo.attributes.position;
        const cols = new Float32Array(pos.count * 3);
        const col = new THREE.Color();
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i);
          const z = pos.getZ(i);
          const v = evalV(x, z);
          pos.setY(i, v + 0.35);
          const t = (v + 1.85) / 3.7;
          col.setHSL(0.64 * (1 - t), 0.84, 0.52);
          cols[i * 3] = col.r;
          cols[i * 3 + 1] = col.g;
          cols[i * 3 + 2] = col.b;
        }
        geo.setAttribute("color", new THREE.BufferAttribute(cols, 3));
        geo.computeVertexNormals();
        group.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.36, metalness: 0.14, transparent: true, opacity: 0.82, side: THREE.DoubleSide })));

        // Floating source charge spheres clearly visible above BOTH peak and well with vertical plumb stems
        [{ x: x1, q: q1, n: "q₁" }, { x: x2, q: q2, n: "q₂" }].forEach((src) => {
          if (Math.abs(src.q) < 0.08) return;
          const vH = evalV(src.x, 0) + 0.35;
          const yOrb = src.q >= 0 ? vH + 0.34 : Math.max(vH + 0.45, -0.55);
          const sSph = H.makeSphere(0.17, chargeColor(src.q), 0.98, 0.48);
          sSph.position.set(src.x, yOrb, 0);
          const stemLn = new THREE.Line(
            new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(src.x, vH, 0), new THREE.Vector3(src.x, yOrb, 0)]),
            new THREE.LineDashedMaterial({ color: chargeColor(src.q), dashSize: 0.08, gapSize: 0.06 })
          );
          stemLn.computeLineDistances();
          group.add(sSph, stemLn);
          group.add(H.makeLabel(`${src.n} (${src.q > 0 ? "+" : ""}${src.q.toFixed(1)})`, new THREE.Vector3(src.x, yOrb + 0.34, 0), { color: src.q >= 0 ? "#fca5a5" : "#7dd3fc", scale: 0.78 }));
        });

        // Base glass measurement plate at y = -1.86 + corner guide posts
        const gBase = H.makeBenchBase(5.55, 5.55, -1.86);
        group.add(gBase);
        const hHalf = size * 0.5;
        [[-hHalf, -hHalf], [hHalf, -hHalf], [-hHalf, hHalf], [hHalf, hHalf]].forEach(([cx, cz]) => {
          const yTop = evalV(cx, cz) + 0.35;
          const pillar = new THREE.Mesh(
            new THREE.CylinderGeometry(0.025, 0.025, Math.max(0.2, yTop - (-1.86)), 10),
            new THREE.MeshStandardMaterial({ color: 0x64748b, transparent: true, opacity: 0.55 })
          );
          pillar.position.set(cx, -1.86 + (yTop + 1.86) * 0.5, cz);
          group.add(pillar);
        });

        for (let gx = -2.2; gx <= 2.21; gx += 0.74) {
          for (let gz = -2.2; gz <= 2.21; gz += 0.74) {
            const h = 0.05;
            const dVx = (evalV(gx + h, gz) - evalV(gx - h, gz)) / (2 * h);
            const dVz = (evalV(gx, gz + h) - evalV(gx, gz - h)) / (2 * h);
            const Edir = new THREE.Vector3(-dVx, 0, -dVz);
            const mag = Edir.length();
            if (mag > 0.05) {
              safeArrow(group, new THREE.Vector3(gx, -1.81, gz), Edir, Math.min(0.6, 0.18 + 0.28 * Math.log1p(mag)), 0xfacc15, 0.02, 0.11, 0.05);
            }
          }
        }

        // Downhill gradient probes rolling smoothly along -grad(V) with fade envelope
        const gradProbes = [];
        const probeGeo = new THREE.SphereGeometry(0.062, 12, 10);
        for (let i = 0; i < 10; i++) {
          const ang = (i / 10) * Math.PI * 2;
          const r0 = i % 2 === 0 ? 1.05 : 2.05;
          const sx = Math.max(-2.3, Math.min(2.3, (Math.abs(q1) >= Math.abs(q2) ? x1 : x2) + Math.cos(ang) * 0.6));
          const sz = Math.sin(ang) * r0;
          const pMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0 });
          const pMesh = new THREE.Mesh(probeGeo, pMat);
          pMesh.position.set(sx, evalV(sx, sz) + 0.415, sz);
          group.add(pMesh);
          gradProbes.push({ mesh: pMesh, sx, sz, x: sx, z: sz, age: (i * 0.24) % 2.1 });
        }
        s._anim = { tipo: "gradiente_probes", probes: gradProbes, evalV };
        group.add(H.makeLabel("Altura = Potencial V(x,z)", new THREE.Vector3(0.85, 2.75, 0), { color: "#7dd3fc" }));
        group.add(H.makeLabel("Plano base: E = −∇V (baja la pendiente ⊥ equipotenciales)", new THREE.Vector3(0, -2.35, 0), { color: "#fde047", scale: 0.86 }));
      }
    },

    drawPlot(canvas, s) {
      if (s.mode === "flujo") {
        if (s.fluxSource === "puntual") {
          const savedD = s.planeDist;
          const maxF = Math.max(1000, Math.abs(this._evalPointFlux({ ...s, planeDist: 0.8, angleDeg: 0 }).flux) * 1.15);
          const { ctx, T, toX, toY } = setupPlot(canvas, 0.8, 2.6, -maxF / 1000, maxF / 1000, {
            title: "Flujo Φ(d) en Plano Direccional (Carga Puntual 1/r²)",
            xLabel: "Distancia d [m]",
            yLabel: "Φ [kN·m²/C]"
          });
          ctx.strokeStyle = T.teal;
          ctx.lineWidth = 3;
          ctx.beginPath();
          for (let d = 0.8; d <= 2.61; d += 0.1) {
            const val = this._evalPointFlux({ ...s, planeDist: d }).flux / 1000;
            if (d === 0.8) ctx.moveTo(toX(d), toY(val));
            else ctx.lineTo(toX(d), toY(val));
          }
          ctx.stroke();
          s.planeDist = savedD;
          const curF = this._evalPointFlux(s).flux / 1000;
          ctx.strokeStyle = T.amber;
          ctx.lineWidth = 1.2;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.moveTo(toX(s.planeDist), toY(-maxF / 1000));
          ctx.lineTo(toX(s.planeDist), toY(maxF / 1000));
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = T.amber;
          ctx.beginPath();
          ctx.arc(toX(s.planeDist), toY(curF), 6, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const { ctx, T, toX, toY } = setupPlot(canvas, 0, 90, 0, 220, {
            title: "Flujo Eléctrico Φ(θ) = E·A·cos θ",
            xLabel: "θ [°]",
            yLabel: "Φ [N·m²/C]"
          });
          ctx.strokeStyle = T.teal;
          ctx.lineWidth = 3;
          ctx.beginPath();
          for (let d = 0; d <= 90; d += 2) {
            const val = 200 * Math.cos((d * Math.PI) / 180);
            if (d === 0) ctx.moveTo(toX(d), toY(val));
            else ctx.lineTo(toX(d), toY(val));
          }
          ctx.stroke();

          const phiNow = 200 * Math.cos((s.angleDeg * Math.PI) / 180);
          ctx.fillStyle = T.amber;
          ctx.beginPath();
          ctx.arc(toX(s.angleDeg), toY(phiNow), 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = T.text;
          ctx.fillText(`(${s.angleDeg}°, ${phiNow.toFixed(1)})`, toX(Math.min(64, s.angleDeg)) + 8, toY(phiNow) - 10);
        }
      } else if (s.mode === "hilo") {
        const { ctx, T, toX, toY } = setupPlot(canvas, 0.5, 4.0, 0, 4.2, {
          title: "Decaimiento Hilo (1/r) vs Carga Puntual (1/r²)",
          xLabel: "r [m]",
          yLabel: "|E| norm",
          ySteps: 4
        });
        const plotCurve = (fn, col, dash) => {
          ctx.strokeStyle = col;
          ctx.lineWidth = 2.6;
          ctx.setLineDash(dash);
          ctx.beginPath();
          for (let r = 0.5; r <= 4.001; r += 0.05) {
            const v = fn(r);
            if (r === 0.5) ctx.moveTo(toX(r), toY(v));
            else ctx.lineTo(toX(r), toY(v));
          }
          ctx.stroke();
          ctx.setLineDash([]);
        };
        plotCurve((r) => 1 / r, T.teal, []);
        plotCurve((r) => 1 / (r * r), T.rose, [6, 5]);
        ctx.fillStyle = T.teal;
        ctx.fillText("Hilo ∞: 1/r", toX(1.7), toY(2.5));
        ctx.fillStyle = T.rose;
        ctx.fillText("Esfera/Pto: 1/r²", toX(1.7), toY(1.85));
        const currR = s.distParam;
        ctx.fillStyle = T.amber;
        ctx.beginPath();
        ctx.arc(toX(currR), toY(1 / currR), 5.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const isCoulomb = s.mode === "coulomb";
        const isCuad = isCoulomb && s.coulombPreset === "cuadrupolo";
        const isJaula = s.mode === "puntas" && s.subConductor === "jaula";
        const isEsfPuntas = s.mode === "puntas" && s.subConductor === "esferas_puntas";
        const isInduccion = s.mode === "puntas" && s.subConductor === "induccion";
        const cList = isCoulomb ? this._coulombData(s).charges : [];
        const evalVx = (x) => {
          if (s.mode === "plano") {
            return -0.15 * s.q1 * Math.abs(x) + 0.22 * s.q1;
          }
          if (isCoulomb) {
            const zEval = isCuad ? 1.25 : 0.0;
            let v = 0;
            cList.forEach((c) => {
              const dist = Math.sqrt((x - c.pos.x) ** 2 + (zEval - c.pos.z) ** 2 + c.pos.y ** 2 + 0.2);
              v += (0.2 * c.q) / dist;
            });
            return v;
          }
          if (isJaula) {
            const ar = Math.abs(x);
            if (ar >= 2.1) return -0.42 * (2.1 / ar);
            if (ar >= 1.25) return -0.42;
            return -0.42 - 0.42 * (2.1 / 1.25) * (1.25 / Math.max(0.55, ar) - 1);
          }
          if (isEsfPuntas) {
            const vEq = 0.95;
            if (x >= -2.85 && x <= 1.85) return vEq;
            if (x < -2.85) return vEq * (1.15 / (-1.7 - x));
            return vEq * (0.5 / (x - 1.35));
          }
          if (isInduccion) {
            const qBar = s.q1;
            if (Math.abs(qBar) < 0.08) return 0;
            const x0 = -1.05, xc = 1.0, R = 1.15, d0 = xc - x0;
            const qS = qBar * 0.28;
            const qImg = -qS * (R / d0);
            const xImg = xc - (R * R) / d0;
            if (x >= xc - R && x <= xc + R) return qS / d0;
            return qS / Math.max(0.35, Math.abs(x - x0)) + qImg / Math.abs(x - xImg) - qImg / Math.abs(x - xc);
          }
          return 0.2 * (s.q1 / Math.sqrt((x + 1.4) ** 2 + 0.25) + s.q2 / Math.sqrt((x - 1.4) ** 2 + 0.25));
        };
        const samples = [];
        let maxAbsV = 0;
        for (let i = 0; i <= 140; i++) {
          const x = -3 + (6 * i) / 140;
          const v = evalVx(x);
          samples.push({ x, v });
          if (Math.abs(v) > maxAbsV) maxAbsV = Math.abs(v);
        }
        const yLim = Math.max(1.5, Math.ceil(maxAbsV * 1.15 * 2) / 2);
        const { ctx, T, toX, toY } = setupPlot(canvas, -3, 3, -yLim, yLim, {
          title: isCuad
            ? "Perfil de Potencial V(x, z=1.25 m) — Cuadrupolo"
            : isCoulomb
              ? "Perfil de Potencial V(x, z=0) — Superposición"
              : isJaula
                ? "Potencial V(x) Jaula Faraday (E=0 en pared metálica)"
                : isEsfPuntas
                  ? "Esferas Unidas V₁ = V₂ (Mayor E junto a R₂ = 0.5 m)"
                  : isInduccion
                    ? "Inducción en Esfera Neutra (Método de Imágenes)"
                    : "Perfil de Potencial V(x) a lo largo del eje X",
          xLabel: "x [m]",
          yLabel: "V(x) norm"
        });
        if (isJaula) {
          ctx.fillStyle = T.dark ? "rgba(148, 163, 184, 0.16)" : "rgba(100, 116, 139, 0.14)";
          ctx.fillRect(toX(-2.1), toY(yLim), toX(-1.25) - toX(-2.1), toY(-yLim) - toY(yLim));
          ctx.fillRect(toX(1.25), toY(yLim), toX(2.1) - toX(1.25), toY(-yLim) - toY(yLim));
          ctx.fillStyle = T.amber;
          ctx.font = "11.5px Inter, sans-serif";
          ctx.fillText("V=cte (E=0)", toX(1.3), toY(yLim * 0.78));
        }
        ctx.strokeStyle = T.teal;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        samples.forEach((pt, idx) => {
          if (idx === 0) ctx.moveTo(toX(pt.x), toY(pt.v));
          else ctx.lineTo(toX(pt.x), toY(pt.v));
        });
        ctx.stroke();
      }
    },

    update(dt, t, s) {
      if (!s._anim) return;
      if (s._anim.tipo === "puntas_corona") {
        const { coronaIons, origin } = s._anim;
        coronaIons.forEach((ion) => {
          const u = (ion.phase + t * 0.78) % 1;
          const travel = u * 1.9;
          ion.mesh.position.set(origin.x + travel, origin.y + ion.vy * travel * 1.35, origin.z + ion.vz * travel * 1.35);
          const env = Math.sin(u * Math.PI);
          const sc = 0.25 + 0.75 * env;
          ion.mesh.scale.setScalar(sc);
          ion.mesh.material.opacity = Math.max(0, 0.92 * env);
        });
      } else if (s._anim.tipo === "stream_beads") {
        s._anim.beads.forEach((b) => {
          const pts = b.pts;
          if (!pts || pts.length < 2) return;
          const u = (b.phase + t * b.speed) % 1;
          const fIdx = u * (pts.length - 1);
          const i0 = Math.floor(fIdx);
          const i1 = Math.min(pts.length - 1, i0 + 1);
          b.mesh.position.lerpVectors(pts[i0], pts[i1], fIdx - i0);
          const env = Math.sin(u * Math.PI);
          b.mesh.material.opacity = env * 0.9;
          b.mesh.scale.setScalar(0.28 + 0.84 * env);
        });
      } else if (s._anim.tipo === "gradiente_probes") {
        const { probes, evalV } = s._anim;
        const stepDt = Math.min(0.05, Math.max(0.005, dt || 0.016));
        probes.forEach((p) => {
          p.age += stepDt;
          const h = 0.05;
          const dVx = (evalV(p.x + h, p.z) - evalV(p.x - h, p.z)) / (2 * h);
          const dVz = (evalV(p.x, p.z + h) - evalV(p.x, p.z - h)) / (2 * h);
          const mag = Math.hypot(dVx, dVz);
          if (mag > 0.06 && Math.abs(p.x) < 2.5 && Math.abs(p.z) < 2.5 && p.age < 2.1) {
            const vStep = (Math.min(1.6, mag) * 0.72) * stepDt / mag;
            p.x -= dVx * vStep;
            p.z -= dVz * vStep;
          } else {
            p.x = p.sx;
            p.z = p.sz;
            p.age = 0;
          }
          const lifeFade = Math.min(Math.min(1, p.age / 0.25), Math.max(0, (2.1 - p.age) / 0.35));
          p.mesh.scale.setScalar(0.35 + 0.72 * lifeFade);
          p.mesh.material.opacity = lifeFade * 0.94;
          p.mesh.position.set(p.x, evalV(p.x, p.z) + 0.415, p.z);
        });
      }
    },

    getReadout(s) {
      if (s.mode === "coulomb") {
        const data = this._coulombData(s);
        if (data.preset === "cuadrupolo") {
          return [
            { k: "Distribución", v: "Cuadrupolo eléctrico (±Q)" },
            { k: "Carga por vértice", v: `±${Math.abs(data.qTotal).toFixed(1)} μC` },
            { k: "Decaimiento lejano", v: "E ∝ 1/r⁴ (multipolo de orden 2)" }
          ];
        }
        if (data.preset === "anillo") {
          const R = data.R;
          const yProbe = 1.0;
          const Ey = (K_E * data.qTotal * 1e-6 * yProbe) / Math.pow(R * R + yProbe * yProbe, 1.5);
          return [
            { k: "Anillo cargado Q", v: `${data.qTotal > 0 ? "+" : ""}${data.qTotal.toFixed(1)} μC (R = 1.55 m)` },
            { k: "Campo axial (y = 1.0 m)", v: `${(Ey / 1000).toFixed(2)} kV/m` },
            { k: "Simetría en centro", v: "E(0) = 0 · Equipotenciales XZ" }
          ];
        }
        if (data.preset === "hilo_finito") {
          const halfL = data.halfL;
          const rP = 1.0;
          const Er = (K_E * data.qTotal * 1e-6) / (rP * Math.sqrt(rP * rP + halfL * halfL));
          return [
            { k: "Hilo finito L = 3.7 m", v: `Q = ${data.qTotal > 0 ? "+" : ""}${data.qTotal.toFixed(1)} μC` },
            { k: "Campo medio (r = 1.0 m)", v: `${(Er / 1000).toFixed(2)} kV/m` },
            { k: "Efecto de bordes", v: "Radial en centro · Curvo en extremos" }
          ];
        }
        const { f12mN, f13mN, fNetmN } = data;
        return [
          { k: "|F₁₂| (Coulomb)", v: f12mN.toFixed(2) + " mN" },
          { k: "|F₁₃| (Coulomb)", v: f13mN.toFixed(2) + " mN" },
          { k: "|F₁ neta|", v: fNetmN.toFixed(2) + " mN" }
        ];
      }
      if (s.mode === "flujo") {
        if (s.fluxSource === "puntual") {
          const { qMicro, flux } = this._evalPointFlux(s);
          const phiTot = (qMicro * 1e-6) / EPS0;
          const pct = Math.abs(phiTot) > 1e-18 ? Math.min(100, Math.abs(flux / phiTot) * 100) : 0;
          return [
            { k: "Fuente puntual Q", v: `${qMicro > 0 ? "+" : ""}${qMicro.toFixed(1)} μC (E ∝ 1/r²)` },
            { k: "Orientación plano", v: `φ = ${s.planePhi}° · θ = ${s.angleDeg}° · d = ${s.planeDist.toFixed(1)} m` },
            { k: "Flujo que atraviesa plano", v: `${(flux / 1000).toFixed(2)} kN·m²/C (${pct.toFixed(1)}% total)` }
          ];
        }
        const phi = 100 * 2.0 * Math.cos((s.angleDeg * Math.PI) / 180);
        return [
          { k: "E uniforme · A", v: "100 N/C · 2.0 m²" },
          { k: "Ángulo θ (E, n̂)", v: s.angleDeg + "°" },
          { k: "Flujo Φ_E", v: phi.toFixed(1) + " N·m²/C" }
        ];
      }
      if (s.mode === "hilo") {
        const eVal = (Math.abs(s.q1) * 1e-6) / (2 * Math.PI * EPS0 * s.distParam);
        return [
          { k: "Ley de Gauss", v: "E(r) = λ / (2πε₀r)" },
          { k: "|E(r)| para λ=q₁", v: (eVal / 1000).toFixed(2) + " kV/m" },
          { k: "Flujo en tapas", v: "0 (E ⊥ n̂)" }
        ];
      }
      if (s.mode === "plano") {
        const ePlan = (Math.abs(s.q1) * 1e-6) / (2 * EPS0);
        const dV = ePlan * s.distParam;
        return [
          { k: `Plano σ = ${s.q1.toFixed(1)} μC/m²`, v: (ePlan / 1000).toFixed(2) + " kV/m (cte)" },
          { k: "Vista lejana finito", v: "Decae ∝ 1/r² (carga puntual)" },
          { k: `ΔV = E · d (${s.distParam.toFixed(1)} m)`, v: (dV / 1000).toFixed(2) + " kV" }
        ];
      }
      if (s.mode === "puntas") {
        return [
          { k: "Equilibrio conductor", v: "E_int = 0 · Carga en superficie" },
          { k: "Esferas unidas", v: "V₁ = V₂ ⇒ σ₂/σ₁ = R₁/R₂ = 2.3×" },
          { k: "Efecto Puntas", v: "Menor curvatura R ⇒ máx E y ruptura aire" }
        ];
      }
      return [
        { k: "Relación diferencial", v: "E = −∇V (baja la pendiente)" },
        { k: "Ortogonalidad", v: "Líneas E ⊥ Superficies equipotenciales" },
        { k: "Trabajo cerrado", v: "∮ E·dl = 0 (campo conservativo)" }
      ];
    }
  };

  // =========================================================================
  // 2. CLASE IV: Drude/Ohm Microscópico, Tierra V=0 y Relaciones de Frontera E
  // =========================================================================
  EM.modules.ohm_tierra_frontera = {
    id: "ohm_tierra_frontera",
    groupName: "Parcial 1",
    title: "Drude (Ley de Ohm), Tierra V=0 y Frontera E",
    subtitle: "Drude (v_d, τ ∝ 1/T, choques, R=ρL/A, P=I²R) · Tierra C=708 μF · Frontera E/D",
    camera: [5.3, 3.8, 5.9],
    state: {
      mode: "drude", // drude | frontera_diel | frontera_cond | tierra
      drudeMat: "cobre", // cobre | aluminio | nicrom
      drudePlot: "sawtooth", // sawtooth | ohm
      eField: 3.5,
      tempFactor: 1.0,
      wireLen: 1.0,
      wireRad: 1.0,
      showD: "ed", // solo_e | ed
      eps1: 1.0,
      eps2: 4.0,
      alpha1: 30,
      rhoSurf: 0.0,
      condFieldDir: "entrante", // entrante | saliente
      earthExp: "descarga", // descarga | induccion | global
      groundConn: "si", // si | no
      qSign: "pos", // pos | neg
      soilCond: 1.0
    },
    controls: [
      {
        type: "select",
        key: "mode",
        label: "Tema (Clase IV)",
        options: [
          { value: "drude", text: "Drude, Ley de Ohm (J = σE, R = ρL/A) y Calor Joule" },
          { value: "frontera_diel", text: "Frontera entre Dieléctricos (tanα₁/tanα₂ = εr₁/εr₂)" },
          { value: "frontera_cond", text: "Frontera Dieléctrico–Conductor (E siempre ⊥)" },
          { value: "tierra", text: "Tierra (V = 0, C ≈ 708 μF), Inducción y Circuito Global" }
        ]
      },
      {
        type: "segmented", key: "drudeMat", label: "Conductor metálico (n, τ₀)",
        visibleWhen: (s) => s.mode === "drude",
        options: [
          { value: "cobre", text: "Cobre" },
          { value: "aluminio", text: "Aluminio" },
          { value: "nicrom", text: "Nicromo" }
        ]
      },
      { type: "range", key: "eField", label: "Campo eléctrico E = ΔV / L", min: 0.5, max: 6.0, step: 0.5, unit: " V/m", visibleWhen: (s) => s.mode === "drude" || s.mode === "frontera_cond" },
      { type: "range", key: "tempFactor", label: "Temperatura T (τ ∝ 1/T)", min: 0.5, max: 2.5, step: 0.1, unit: "×T₀", visibleWhen: (s) => s.mode === "drude" },
      { type: "range", key: "wireLen", label: "Longitud conductor L (R ∝ L)", min: 0.6, max: 1.5, step: 0.1, unit: "×", visibleWhen: (s) => s.mode === "drude" },
      { type: "range", key: "wireRad", label: "Radio sección r (A = πr²)", min: 0.65, max: 1.45, step: 0.05, unit: "×", visibleWhen: (s) => s.mode === "drude" },
      {
        type: "segmented", key: "drudePlot", label: "Gráfica 2D (Drude / Ohm)",
        visibleWhen: (s) => s.mode === "drude",
        options: [
          { value: "sawtooth", text: "Sierra vx(t) Drude" },
          { value: "ohm", text: "Curva J(E) / Potencia P" }
        ]
      },
      { type: "button", key: "resetTrail", label: "Reiniciar traza zig-zag e⁻", visibleWhen: (s) => s.mode === "drude" },
      {
        type: "segmented", key: "showD", label: "Vectores mostrados",
        visibleWhen: (s) => s.mode === "frontera_diel",
        options: [
          { value: "solo_e", text: "Solo E" },
          { value: "ed", text: "E y D = εE" }
        ]
      },
      { type: "range", key: "eps1", label: "Permitividad εr₁ (Medio 1 sup.)", min: 1.0, max: 6.0, step: 0.5, unit: "", visibleWhen: (s) => s.mode === "frontera_diel" },
      { type: "range", key: "eps2", label: "Permitividad εr₂ (Medio 2 inf.)", min: 1.0, max: 12.0, step: 0.5, unit: "", visibleWhen: (s) => s.mode === "frontera_diel" },
      { type: "range", key: "alpha1", label: "Ángulo de entrada α₁ (respecto normal)", min: 5, max: 80, step: 5, unit: "°", visibleWhen: (s) => s.mode === "frontera_diel" },
      { type: "range", key: "rhoSurf", label: "Carga libre interfaz ρs (norm.)", min: -1.5, max: 1.5, step: 0.25, unit: "", visibleWhen: (s) => s.mode === "frontera_diel" },
      {
        type: "segmented", key: "condFieldDir", label: "Polaridad inducida en metal",
        visibleWhen: (s) => s.mode === "frontera_cond",
        options: [
          { value: "entrante", text: "E entrante (−σs)" },
          { value: "saliente", text: "E saliente (+σs)" }
        ]
      },
      {
        type: "segmented", key: "earthExp", label: "Experimento con Tierra",
        visibleWhen: (s) => s.mode === "tierra",
        options: [
          { value: "descarga", text: "Descarga" },
          { value: "induccion", text: "Inducción" },
          { value: "global", text: "Circuito Global" }
        ]
      },
      {
        type: "segmented", key: "groundConn", label: "Conexión a Tierra (C ≈ 708 μF)",
        visibleWhen: (s) => s.mode === "tierra" && s.earthExp !== "global",
        options: [
          { value: "si", text: "Conectada (V → 0)" },
          { value: "no", text: "Aislada" }
        ]
      },
      {
        type: "segmented", key: "qSign", label: "Carga inicial / inductora",
        visibleWhen: (s) => s.mode === "tierra" && s.earthExp !== "global",
        options: [
          { value: "pos", text: "+Q" },
          { value: "neg", text: "−Q" }
        ]
      },
      { type: "range", key: "soilCond", label: "Conductividad suelo (velocidad)", min: 0.3, max: 2.5, step: 0.1, unit: "×", visibleWhen: (s) => s.mode === "tierra" && s.earthExp === "descarga" },
      { type: "button", key: "rechargeSphere", label: "Recargar esfera / reiniciar pulso", visibleWhen: (s) => s.mode === "tierra" && s.earthExp === "descarga" }
    ],
    formulaHtml:
      "<b>Drude / Ohm:</b> J = n·q·v<sub>d</sub> = σ·E &nbsp;con&nbsp; σ = n·e²·τ / m<sub>e</sub> &nbsp;(τ ∝ 1/T)<br/>" +
      "<b>Macroscópica:</b> R = L / (σ·A) &nbsp;|&nbsp; ΔV = I·R &nbsp;|&nbsp; P = I²R = ΔV²/R<br/>" +
      "<b>Frontera Eléctrica:</b> E<sub>t1</sub> = E<sub>t2</sub> &nbsp;|&nbsp; D<sub>n1</sub> − D<sub>n2</sub> = ρ<sub>s</sub> &nbsp;(si ρ<sub>s</sub>=0: tan α₁/tan α₂ = ε<sub>r1</sub>/ε<sub>r2</sub>)",
    biblioHtml:
      "<b>Cátedra FEM (UHI):</b> Clase IV (Modelo de Drude, Ley de Ohm, Tierra V=0 y Condiciones de Frontera).<br/>" +
      "<b>Bibliografía:</b> Young &amp; Freedman (Sears-Zemansky), Cap. 25 · D. K. Cheng, <i>Fundamentos de Electromagnetismo</i>, Caps. 3 &amp; 5.",
    examNote:
      "Clase IV / Final: En el modelo de Drude los electrones chocan contra los iones de la red cada τ segundos, logrando velocidad media de deriva v_d = −(eτ/m)E opuesta a E (y a J). Al subir la temperatura T, aumentan las vibraciones de la red, baja τ y cae σ (sube R). La Tierra mantiene V≈0 porque C = 4πε₀R_T ≈ 708 μF es gigantesca respecto a un conductor de laboratorio (~pF).",

    onAction(key, s) {
      if (key === "resetTrail" && s._anim && s._anim.kind === "drude") {
        s._anim.trailPts = [];
        s._anim.vxHist = [];
        s._anim.collisionCount = 0;
        return false;
      }
      if (key === "rechargeSphere" && s._anim && s._anim.kind === "tierra") {
        s._anim.dischargeElapsed = 0;
        return false;
      }
      return true;
    },

    _drudePhysics(s) {
      const matTable = {
        cobre: { name: "Cobre", sigmaRel: 1.0, tauBase: 1.0, color: 0xd97706, ionColor: 0xf59e0b },
        aluminio: { name: "Aluminio", sigmaRel: 0.62, tauBase: 0.72, color: 0x94a3b8, ionColor: 0xcbd5e1 },
        nicrom: { name: "Nicromo", sigmaRel: 0.24, tauBase: 0.36, color: 0x64748b, ionColor: 0xfbbf24 }
      };
      const m = matTable[s.drudeMat] || matTable.cobre;
      const tauEff = m.tauBase / Math.max(0.4, s.tempFactor);
      const sigmaRel = m.sigmaRel / Math.max(0.4, s.tempFactor);
      const areaRel = s.wireRad * s.wireRad;
      const resRel = s.wireLen / (sigmaRel * areaRel);
      const deltaV = s.eField * s.wireLen;
      const jRel = sigmaRel * s.eField;
      const iRel = deltaV / resRel;
      const vd = 0.42 * s.eField * tauEff;
      const powerRel = deltaV * iRel;
      return { m, tauEff, sigmaRel, areaRel, resRel, deltaV, jRel, iRel, vd, powerRel };
    },

    _boundaryAngles(s) {
      const a1 = (s.alpha1 * Math.PI) / 180;
      const Et1 = Math.sin(a1);
      const En1 = Math.cos(a1);
      const Dn1 = s.eps1 * En1;
      const Dn2 = Dn1 + s.rhoSurf;
      const En2 = Dn2 / Math.max(0.1, s.eps2);
      const Et2 = Et1;
      const a2 = Math.atan2(Et2, En2);
      return { a1, a2, Et1, En1, En2, Dn1, Dn2 };
    },

    build(group, s) {
      s._anim = null;

      if (s.mode === "drude") {
        const dp = this._drudePhysics(s);
        const len = 4.2 * s.wireLen;
        const halfL = len / 2;
        const rad = 1.12 * s.wireRad;

        // Frosted glass laboratory conductor shell + machined brass end clamps
        const cyl = new THREE.Mesh(
          new THREE.CylinderGeometry(rad, rad, len, 36, 1, true),
          new THREE.MeshStandardMaterial({ color: dp.m.color, transparent: true, opacity: 0.14, roughness: 0.15, metalness: 0.15, side: THREE.DoubleSide, depthWrite: false })
        );
        cyl.rotation.z = Math.PI / 2;
        group.add(cyl, H.makeBenchBase(len + 1.2, 2.6, -(rad + 0.56)));
        [-halfL * 0.72, halfL * 0.72].forEach((px) => {
          const st = H.makeLabPedestal(0.3, -rad, -(rad + 0.56));
          st.position.x = px;
          group.add(st);
        });
        [-halfL, halfL].forEach((xp) => {
          const endDisc = new THREE.Mesh(
            new THREE.CircleGeometry(rad * 0.98, 32),
            new THREE.MeshBasicMaterial({ color: dp.m.color, transparent: true, opacity: 0.08, side: THREE.DoubleSide, depthWrite: false })
          );
          endDisc.rotation.y = Math.PI / 2;
          endDisc.position.x = xp;
          group.add(endDisc);
        });

        // Subtle outer thermal sheath aura (non-obscuring)
        const heatNorm = Math.min(1, dp.powerRel / 36);
        const heatCore = new THREE.Mesh(
          new THREE.CylinderGeometry(rad * 1.03, rad * 1.03, len * 0.96, 28, 1, true),
          new THREE.MeshBasicMaterial({
            color: 0xf97316,
            transparent: true,
            opacity: 0.015 + 0.12 * heatNorm,
            side: THREE.DoubleSide,
            depthWrite: false
          })
        );
        heatCore.rotation.z = Math.PI / 2;
        group.add(heatCore);

        const capMatL = new THREE.MeshStandardMaterial({ color: 0xef4444, metalness: 0.65, roughness: 0.25 });
        const capMatR = new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.65, roughness: 0.25 });
        const capL = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.055, 14, 40), capMatL);
        capL.rotation.y = Math.PI / 2;
        capL.position.x = -halfL;
        const capR = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.055, 14, 40), capMatR);
        capR.rotation.y = Math.PI / 2;
        capR.position.x = halfL;
        // Brass end terminal hubs
        const brassMat = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.85, roughness: 0.2 });
        [-halfL, halfL].forEach((xp) => {
          const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.14, 16), brassMat);
          hub.rotation.z = Math.PI / 2;
          hub.position.x = xp;
          group.add(hub);
        });
        group.add(capL, capR);

        group.add(H.makeTube([new THREE.Vector3(-halfL - 0.7, 0, 0), new THREE.Vector3(-halfL, 0, 0)], 0.04, 0xf87171, 0.95));
        group.add(H.makeTube([new THREE.Vector3(halfL, 0, 0), new THREE.Vector3(halfL + 0.7, 0, 0)], 0.04, 0x38bdf8, 0.95));
        group.add(H.makeLabel(`+V (ΔV=${dp.deltaV.toFixed(1)} V)`, new THREE.Vector3(-halfL - 0.95, 0.28, 0), { color: "#fca5a5", scale: 0.76 }));
        group.add(H.makeLabel("−", new THREE.Vector3(halfL + 0.85, 0.22, 0), { color: "#7dd3fc", scale: 0.85 }));

        const areaDisc = new THREE.Mesh(
          new THREE.CircleGeometry(rad * 0.98, 32),
          new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false })
        );
        areaDisc.rotation.y = Math.PI / 2;
        group.add(areaDisc);
        const areaRing = makeCircleLoop(rad * 1.01, 0x34d399, "x", 0.9);
        group.add(areaRing);
        group.add(H.makeLabel(`Sección A = ${dp.areaRel.toFixed(2)} A₀`, new THREE.Vector3(0.45, -rad * 0.25, rad + 0.65), { color: "#6ee7b7", scale: 0.72 }));

        // Positive ion crystal lattice + subtle crystalline bond struts
        const ionPos = [];
        const nx = Math.max(3, Math.round(4 * s.wireLen));
        for (let ix = -nx; ix <= nx; ix++) {
          const px = (ix / nx) * (halfL * 0.82);
          for (let iy = -1; iy <= 1; iy++) {
            for (let iz = -1; iz <= 1; iz++) {
              const py = iy * rad * 0.44;
              const pz = iz * rad * 0.44;
              if (Math.hypot(py, pz) > rad * 0.82) continue;
              const ion = H.makeSphere(0.095, dp.m.ionColor, 0.95, 0.22);
              ion.position.set(px, py, pz);
              group.add(ion);
              ionPos.push({ mesh: ion, base: new THREE.Vector3(px, py, pz), ph: px * 2.1 + py * 3.7 + pz * 5.3 });
            }
          }
        }
        const bondVerts = [];
        const maxBondD = Math.max(rad * 0.55, (halfL * 1.7) / nx) * 1.08;
        for (let a = 0; a < ionPos.length; a++) {
          for (let b = a + 1; b < ionPos.length; b++) {
            const pA = ionPos[a].base;
            const pB = ionPos[b].base;
            const dx = Math.abs(pA.x - pB.x);
            const dy = Math.abs(pA.y - pB.y);
            const dz = Math.abs(pA.z - pB.z);
            const axesChanged = (dx > 0.05 ? 1 : 0) + (dy > 0.05 ? 1 : 0) + (dz > 0.05 ? 1 : 0);
            if (axesChanged === 1 && pA.distanceTo(pB) <= maxBondD) {
              bondVerts.push(pA.x, pA.y, pA.z, pB.x, pB.y, pB.z);
            }
          }
        }
        if (bondVerts.length > 0) {
          const bGeo = new THREE.BufferGeometry();
          bGeo.setAttribute("position", new THREE.Float32BufferAttribute(bondVerts, 3));
          group.add(new THREE.LineSegments(bGeo, new THREE.LineBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.16 })));
        }

        const electrons = [];
        const innerR = rad * 0.84;
        for (let i = 0; i < 30; i++) {
          const el = H.makeSphere(0.056, 0x38bdf8, 0.96, 0.45);
          const ang = Math.random() * Math.PI * 2;
          const rr = Math.sqrt(Math.random()) * innerR * 0.9;
          const p = new THREE.Vector3((Math.random() * 2 - 1) * halfL * 0.95, Math.cos(ang) * rr, Math.sin(ang) * rr);
          el.position.copy(p);
          group.add(el);
          electrons.push({
            pos: p,
            mesh: el,
            vel: new THREE.Vector3((Math.random() - 0.5) * 2.4, (Math.random() - 0.5) * 2.4, (Math.random() - 0.5) * 2.4),
            timer: Math.random() * 0.3
          });
        }

        // Hero tracked electron with glowing halo aura + zig-zag trail
        const heroGrp = new THREE.Group();
        const heroMesh = H.makeSphere(0.095, 0xfef08a, 1.0, 0.85);
        const heroAura = H.makeSphere(0.175, 0xfacc15, 0.28, 0.45);
        heroGrp.add(heroMesh, heroAura);
        const heroPos = new THREE.Vector3(halfL * 0.72, 0.12, 0.08);
        heroGrp.position.copy(heroPos);
        group.add(heroGrp);

        const trailMax = 95;
        const trailPositions = new Float32Array(trailMax * 3);
        const trailGeo = new THREE.BufferGeometry();
        trailGeo.setAttribute("position", new THREE.BufferAttribute(trailPositions, 3));
        trailGeo.setDrawRange(0, 0);
        const trailLine = new THREE.Line(
          trailGeo,
          new THREE.LineBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.92 })
        );
        group.add(trailLine);

        const flashes = [];
        for (let k = 0; k < 8; k++) {
          const rMesh = new THREE.Mesh(
            new THREE.SphereGeometry(0.11, 12, 10),
            new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0, depthWrite: false })
          );
          rMesh.visible = false;
          group.add(rMesh);
          flashes.push({ mesh: rMesh, life: 0, maxLife: 0.28 });
        }

        const eArrowLen = 1.6 + 2.4 * (s.eField / 6);
        safeArrow(group, new THREE.Vector3(-eArrowLen / 2, rad + 0.55, 0), new THREE.Vector3(1, 0, 0), eArrowLen, 0xf87171, 0.032, 0.18, 0.08);
        group.add(H.makeLabel(`Campo E = ${s.eField.toFixed(1)} V/m (+X)  ·  J = σE`, new THREE.Vector3(0, rad + 0.95, 0), { color: "#fca5a5", scale: 0.88 }));

        const vdArrowLen = Math.min(3.8, Math.max(0.45, 0.9 * dp.vd));
        safeArrow(group, new THREE.Vector3(vdArrowLen / 2, -rad - 0.65, 0), new THREE.Vector3(-1, 0, 0), vdArrowLen, 0x38bdf8, 0.032, 0.18, 0.08);
        group.add(H.makeLabel(`Deriva e⁻: v_d (−X) con choques cada τ`, new THREE.Vector3(0, -rad - 1.02, 0), { color: "#7dd3fc", scale: 0.84 }));

        s._anim = {
          kind: "drude",
          halfL,
          innerR,
          heatCore,
          ions: ionPos,
          electrons,
          hero: { pos: heroPos, mesh: heroGrp, vel: new THREE.Vector3(-0.6, 0.9, -0.7), timer: 0 },
          trailLine,
          trailGeo,
          trailPts: [],
          trailMax,
          flashes,
          nextFlash: 0,
          vxHist: [],
          sampleAccum: 0,
          collisionCount: 0
        };
      } else if (s.mode === "frontera_diel") {
        const g1 = new THREE.BoxGeometry(5.2, 2.05, 2.7);
        const box1 = new THREE.Mesh(
          g1,
          new THREE.MeshStandardMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.12, roughness: 0.18, depthWrite: false, side: THREE.DoubleSide })
        );
        box1.position.y = 1.025;
        const e1 = new THREE.LineSegments(new THREE.EdgesGeometry(g1), new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.45 }));
        e1.position.y = 1.025;
        const g2 = new THREE.BoxGeometry(5.2, 2.05, 2.7);
        const box2 = new THREE.Mesh(
          g2,
          new THREE.MeshStandardMaterial({ color: 0xa855f7, transparent: true, opacity: 0.18, roughness: 0.18, depthWrite: false, side: THREE.DoubleSide })
        );
        box2.position.y = -1.025;
        const e2 = new THREE.LineSegments(new THREE.EdgesGeometry(g2), new THREE.LineBasicMaterial({ color: 0xc084fc, transparent: true, opacity: 0.48 }));
        e2.position.y = -1.025;
        group.add(H.makeBenchBase(5.5, 3.0, -2.06));
        const iface = new THREE.Mesh(
          new THREE.PlaneGeometry(5.2, 2.7),
          new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.22, side: THREE.DoubleSide })
        );
        iface.rotation.x = -Math.PI / 2;
        group.add(box1, e1, box2, e2, iface);

        const nMat = new THREE.LineDashedMaterial({ color: 0xcbd5e1, dashSize: 0.12, gapSize: 0.08 });
        const nLn = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 2.25, 0), new THREE.Vector3(0, -2.25, 0)]), nMat);
        nLn.computeLineDistances();
        group.add(nLn);

        const { a1, a2, Et1, En1, En2, Dn1, Dn2 } = this._boundaryAngles(s);
        const dir1 = new THREE.Vector3(Math.sin(a1), -Math.cos(a1), 0).normalize();
        const L1 = 2.05;
        const vec2 = new THREE.Vector3(Et1, -En2, 0);
        const L2 = Math.min(2.35, Math.max(0.4, 2.05 * vec2.length()));
        const dir2 = vec2.lengthSq() > 1e-8 ? vec2.clone().normalize() : new THREE.Vector3(1, 0, 0);

        // Angle arcs alpha1 & alpha2
        const addAngArc = (fromA, toA, rArc, col) => {
          const pts = [];
          for (let i = 0; i <= 16; i++) {
            const ang = fromA + ((toA - fromA) * i) / 16;
            pts.push(new THREE.Vector3(Math.sin(ang) * rArc, Math.cos(ang) * rArc, 0.03));
          }
          group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: col })));
        };
        if (a1 > 0.05) addAngArc(0, -a1, 0.72, 0xfacc15);
        if (a2 > 0.05) addAngArc(Math.PI, Math.PI - a2, 0.72, 0x34d399);

        const rayBeads = [];
        [-1.15, 0, 1.15].forEach((xOff, idx) => {
          const hit = new THREE.Vector3(xOff, 0, 0);
          const p0 = hit.clone().addScaledVector(dir1, -L1);
          const p2 = hit.clone().addScaledVector(dir2, L2);
          const isMain = idx === 1;
          safeArrow(group, p0, dir1, L1, 0xfacc15, isMain ? 0.036 : 0.02, isMain ? 0.19 : 0.12, isMain ? 0.085 : 0.055);
          safeArrow(group, hit, dir2, L2, 0x34d399, isMain ? 0.036 : 0.02, isMain ? 0.19 : 0.12, isMain ? 0.085 : 0.055);
          const orb = H.makeSphere(isMain ? 0.075 : 0.055, 0xfef08a, 0.98, 0.65);
          group.add(orb);
          rayBeads.push({ mesh: orb, p0, hit, p2, phase: idx * 0.33 });
        });

        const etScale = 1.65;
        const etDir = Et1 >= 0 ? 1 : -1;
        safeArrow(group, new THREE.Vector3(-Et1 * etScale, 0.16, 0.06), new THREE.Vector3(etDir, 0, 0), Math.max(0.18, Math.abs(Et1) * etScale), 0xf59e0b, 0.022, 0.12, 0.05);
        safeArrow(group, new THREE.Vector3(0, -0.16, 0.06), new THREE.Vector3(etDir, 0, 0), Math.max(0.18, Math.abs(Et1) * etScale), 0xf59e0b, 0.022, 0.12, 0.05);

        if (s.showD === "ed") {
          const d1Vec = new THREE.Vector3(s.eps1 * Et1, -Dn1, 0);
          const d2Vec = new THREE.Vector3(s.eps2 * Et1, -Dn2, 0);
          const dScale = 0.42;
          const d1Len = Math.min(2.2, Math.max(0.45, d1Vec.length() * dScale));
          const d2Len = Math.min(2.2, Math.max(0.45, d2Vec.length() * dScale));
          const d1Dir = d1Vec.clone().normalize();
          const d2Dir = d2Vec.lengthSq() > 1e-6 ? d2Vec.clone().normalize() : new THREE.Vector3(1, 0, 0);
          const hitD = new THREE.Vector3(0, 0, 0.52);
          safeArrow(group, hitD.clone().addScaledVector(d1Dir, -d1Len), d1Dir, d1Len, 0x38bdf8, 0.028, 0.16, 0.07);
          safeArrow(group, hitD, d2Dir, d2Len, 0xe879f9, 0.028, 0.16, 0.07);

          const pill = new THREE.Mesh(
            new THREE.CylinderGeometry(0.32, 0.32, 0.45, 24, 1, true),
            new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.25, side: THREE.DoubleSide })
          );
          pill.position.copy(hitD);
          group.add(pill);
          group.add(makeCircleLoop(0.32, 0x7dd3fc, "y", 0.85).translateX(hitD.x).translateY(0.225).translateZ(hitD.z));
          group.add(makeCircleLoop(0.32, 0x7dd3fc, "y", 0.85).translateX(hitD.x).translateY(-0.225).translateZ(hitD.z));
          group.add(H.makeLabel("D₁, D₂ (cajita Gauss)", new THREE.Vector3(0.45, 0.45, 0.85), { color: "#7dd3fc", scale: 0.72 }));
        }

        // Bound polarization dipoles aligned along downward E (- top, + bottom) + net bound charge sigma_b
        if (Math.abs(s.eps2 - s.eps1) > 0.2) {
          const polScale = Math.min(1.0, 0.35 + Math.abs(s.eps2 - s.eps1) * 0.08);
          const bondMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35 });
          for (let ix = -1.9; ix <= 1.91; ix += 0.64) {
            const bNeg = H.makeSphere(0.048 * (0.7 + 0.3 * polScale), 0x38bdf8, 0.92, 0.28);
            bNeg.position.set(ix, 0.11, -0.45);
            const bPos = H.makeSphere(0.048 * (0.7 + 0.3 * polScale), 0xf87171, 0.92, 0.28);
            bPos.position.set(ix, -0.11, -0.45);
            const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.22, 8), bondMat);
            stem.position.set(ix, 0, -0.45);
            group.add(bNeg, bPos, stem);
          }
        }

        if (Math.abs(s.rhoSurf) > 0.05) {
          const rCol = chargeColor(s.rhoSurf);
          for (let ix = -2.1; ix <= 2.11; ix += 0.48) {
            const b = H.makeSphere(0.082, rCol, 0.96, 0.4);
            b.position.set(ix, 0, 0.25);
            group.add(b);
          }
        }

        group.add(H.makeLabel(`Medio 1 (εr₁ = ${s.eps1.toFixed(1)}) · α₁ = ${s.alpha1}°`, new THREE.Vector3(-1.55, 1.85, 0), { color: "#7dd3fc", scale: 0.84 }));
        group.add(H.makeLabel(`Medio 2 (εr₂ = ${s.eps2.toFixed(1)}) · α₂ = ${((a2 * 180) / Math.PI).toFixed(1)}°`, new THREE.Vector3(1.45, -1.88, 0), { color: "#6ee7b7", scale: 0.84 }));
        group.add(H.makeLabel(`Et₁ = Et₂ = ${Et1.toFixed(2)} (continuo)`, new THREE.Vector3(1.85, 0.32, 0), { color: "#fde047", scale: 0.78 }));

        s._anim = { kind: "frontera_diel", rayBeads };
      } else if (s.mode === "frontera_cond") {
        const dg = new THREE.BoxGeometry(5.2, 2.2, 2.8);
        const dielBox = new THREE.Mesh(
          dg,
          new THREE.MeshStandardMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.1, roughness: 0.16, depthWrite: false, side: THREE.DoubleSide })
        );
        dielBox.position.y = 1.1;
        const dEdge = new THREE.LineSegments(new THREE.EdgesGeometry(dg), new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.4 }));
        dEdge.position.y = 1.1;
        group.add(dielBox, dEdge, H.makeBenchBase(5.5, 3.1, -1.86));

        const mg = new THREE.BoxGeometry(5.2, 1.85, 2.8);
        const metal = new THREE.Mesh(
          mg,
          new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.62, roughness: 0.28 })
        );
        metal.position.y = -0.925;
        const mEdge = new THREE.LineSegments(new THREE.EdgesGeometry(mg), new THREE.LineBasicMaterial({ color: 0xcbd5e1, transparent: true, opacity: 0.55 }));
        mEdge.position.y = -0.925;
        group.add(metal, mEdge);

        const isIn = s.condFieldDir !== "saliente";
        const signQ = isIn ? -1 : 1;
        const fScale = 0.65 + 0.35 * (s.eField / 6);
        const curveBeads = [];

        // 3D array of field lines & 2D array of induced charges sigma_s across surface
        [-0.65, 0, 0.65].forEach((izOff, zi) => {
          [-1.8, -0.9, 0, 0.9, 1.8].forEach((ix, idx) => {
            const xTop = ix + (idx - 2) * 0.32;
            const pTop = new THREE.Vector3(xTop, 2.2 * fScale + 0.25, izOff);
            const pCtrl = new THREE.Vector3(ix, 0.95 * fScale, izOff * 0.85);
            const pBot = new THREE.Vector3(ix, 0.06, izOff * 0.85);
            const curve = new THREE.QuadraticBezierCurve3(pTop, pCtrl, pBot);
            const pts18 = curve.getPoints(18);
            group.add(H.makeTube(pts18, zi === 1 ? 0.014 : 0.009, 0x38bdf8, zi === 1 ? 0.85 : 0.42));

            if (zi === 1) {
              const arrowDir = isIn ? new THREE.Vector3(0, -1, 0) : new THREE.Vector3(0, 1, 0);
              const arrowOrig = isIn ? new THREE.Vector3(ix, 0.55, 0) : new THREE.Vector3(ix, 0.08, 0);
              safeArrow(group, arrowOrig, arrowDir, 0.48, 0x38bdf8, 0.03, 0.16, 0.075);
              const orb = H.makeSphere(0.06, 0xfef08a, 0.98, 0.6);
              group.add(orb);
              curveBeads.push({ mesh: orb, curve, isIn, phase: idx * 0.2 });
            }

            const chgCol = signQ > 0 ? 0xf87171 : 0x38bdf8;
            const chg = H.makeSphere(0.06 + 0.035 * (s.eField / 6), chgCol, 0.96, 0.4);
            chg.position.set(ix, 0.02, izOff * 0.85);
            group.add(chg);
          });
        });

        // 90-degree perpendicular arrival marker at center
        const sqPts = [new THREE.Vector3(0, 0.22, 0.02), new THREE.Vector3(0.2, 0.22, 0.02), new THREE.Vector3(0.2, 0.02, 0.02)];
        group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(sqPts), new THREE.LineBasicMaterial({ color: 0xfacc15 })));

        const pill = new THREE.Mesh(
          new THREE.CylinderGeometry(0.32, 0.32, 0.65, 20, 1, true),
          new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.26, side: THREE.DoubleSide, depthWrite: false })
        );
        pill.position.set(2.15, 0, 0.85);
        group.add(pill);
        [-0.325, 0.325].forEach((py) => {
          const cap = new THREE.Mesh(new THREE.CircleGeometry(0.32, 20), new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }));
          cap.rotation.x = Math.PI / 2;
          cap.position.set(2.15, py, 0.85);
          group.add(cap, makeCircleLoop(0.32, 0x34d399, "y", 0.85).translateX(2.15).translateY(py).translateZ(0.85));
        });
        group.add(H.makeLabel("Cajita Gauss: Dn = σs", new THREE.Vector3(2.1, 0.65, 0.85), { color: "#6ee7b7", scale: 0.72 }));

        const stokesPts = [
          new THREE.Vector3(-2.3, 0.28, 0.85),
          new THREE.Vector3(-1.4, 0.28, 0.85),
          new THREE.Vector3(-1.4, -0.28, 0.85),
          new THREE.Vector3(-2.3, -0.28, 0.85),
          new THREE.Vector3(-2.3, 0.28, 0.85)
        ];
        group.add(H.makeTube(stokesPts, 0.015, 0xfacc15, 0.9));
        group.add(H.makeLabel("Lazo ∮E·dl=0 ⇒ Et=0", new THREE.Vector3(-1.85, 0.62, 0.85), { color: "#fde047", scale: 0.72 }));

        group.add(H.makeLabel(`Líneas curvas llegan SIEMPRE ⊥ al metal (α₁ = 0°) · E=${s.eField.toFixed(1)} V/m`, new THREE.Vector3(0, 2.55, 0), { color: "#7dd3fc", scale: 0.86 }));
        group.add(H.makeLabel("Interior Conductor: E_int = 0 · Et = 0 · σs inducida en superficie", new THREE.Vector3(0, -1.0, 1.55), { color: "#fde047", scale: 0.84 }));

        s._anim = { kind: "frontera_cond", curveBeads };
      } else {
        // TIERRA with procedural Earth CanvasTexture + lab pedestal stand + 3-bar ground symbol + storm cloud
        const exp = s.earthExp;
        const grounded = s.groundConn === "si";
        const isPos = s.qSign !== "neg";
        const earthPos = exp === "global" ? new THREE.Vector3(0, 0, 0) : new THREE.Vector3(1.5, -0.4, 0);
        const earthRad = exp === "global" ? 1.2 : 1.32;

        const earthTex = H.makeEarthTexture();
        const earthMat = new THREE.MeshStandardMaterial({ map: earthTex, roughness: 0.42, metalness: 0.12 });
        earthMat.userData = { disposeMap: true };
        const earth = new THREE.Mesh(new THREE.SphereGeometry(earthRad, 36, 26), earthMat);
        earth.position.copy(earthPos);
        const eStand = H.makeLabPedestal(0.5, earthPos.y - earthRad + 0.04, earthPos.y - earthRad - 0.36);
        eStand.position.x = earthPos.x;
        group.add(earth, eStand);

        const eqRing = makeCircleLoop(earthRad * 1.015, 0x38bdf8, "y", 0.52);
        eqRing.position.copy(earthPos);
        const merRing = makeCircleLoop(earthRad * 1.015, 0x34d399, "x", 0.3);
        merRing.position.copy(earthPos);
        group.add(eqRing, merRing);

        const atmo = H.makeSphere(exp === "global" ? 2.45 : earthRad * 1.24, exp === "global" ? 0xfbbf24 : 0x38bdf8, 0.11, 0.05);
        atmo.position.copy(earthPos);
        group.add(atmo);

        if (exp === "global") {
          const dirs = [
            new THREE.Vector3(1, 0, 0), new THREE.Vector3(-1, 0, 0),
            new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, -1, 0),
            new THREE.Vector3(0.7, 0.7, 0), new THREE.Vector3(-0.7, 0.7, 0),
            new THREE.Vector3(0, 0.7, 0.7), new THREE.Vector3(0, 0.7, -0.7)
          ];
          const rainBeads = [];
          dirs.forEach((d, idx) => {
            const dn = d.clone().normalize();
            const start = dn.clone().multiplyScalar(2.3);
            const inDir = dn.clone().negate();
            safeArrow(group, start, inDir, 0.92, 0xfacc15, 0.026, 0.14, 0.065);
            const drop = H.makeSphere(0.065, 0xf87171, 0.95, 0.45);
            group.add(drop);
            rainBeads.push({ mesh: drop, dir: dn, phase: idx * 0.125 });
          });

          // Stylized storm cloud + glowing volumetric tube lightning bolt
          const cloudMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.7, metalness: 0.1 });
          [[1.55, 1.72, 0.28, 0.28], [1.82, 1.75, 0.25, 0.22], [1.34, 1.68, 0.22, 0.22]].forEach(([cx, cy, cz, cr]) => {
            const puff = new THREE.Mesh(new THREE.SphereGeometry(cr, 16, 12), cloudMat);
            puff.position.set(cx, cy, cz);
            group.add(puff);
          });
          const bolt = H.makeTube(
            [
              new THREE.Vector3(1.55, 1.52, 0.28),
              new THREE.Vector3(1.2, 1.25, 0.2),
              new THREE.Vector3(1.35, 1.05, 0.22),
              new THREE.Vector3(0.92, 0.72, 0.15)
            ],
            0.036, 0xfef08a, 0.92, false, { emissiveIntensity: 0.9 }
          );
          group.add(bolt);

          group.add(H.makeLabel("Ionosfera (+300 kV)", new THREE.Vector3(0, 2.7, 0), { color: "#fde047", scale: 0.88 }));
          group.add(H.makeLabel("Campo buen tiempo E ≈ 100 V/m (hacia Tierra)", new THREE.Vector3(-2.3, 1.8, 0), { color: "#fca5a5", scale: 0.78 }));
          group.add(H.makeLabel("Tierra: V ≈ 0 V · C = 4πε₀R_T = 708 μF", new THREE.Vector3(0, -1.65, 1.15), { color: "#7dd3fc", scale: 0.88 }));

          s._anim = { kind: "tierra", exp: "global", rainBeads, bolt };
        } else {
          const labPos = new THREE.Vector3(-1.45, 0.9, 0);
          const initCol = isPos ? 0xf87171 : 0x38bdf8;
          const labMat = new THREE.MeshStandardMaterial({
            color: exp === "induccion" ? 0x64748b : initCol,
            metalness: 0.45,
            roughness: 0.26,
            emissive: exp === "induccion" ? 0x000000 : initCol,
            emissiveIntensity: exp === "induccion" ? 0.0 : 0.32
          });
          const labSph = new THREE.Mesh(new THREE.SphereGeometry(0.56, 30, 24), labMat);
          labSph.position.copy(labPos);
          const labStand = H.makeLabPedestal(0.45, labPos.y - 0.54, -1.35);
          labStand.position.x = labPos.x;
          group.add(labSph, labStand);

          const indBeadsNear = [];
          const indBeadsFar = [];
          const surfBeads = [];

          if (exp === "induccion") {
            const indPos = new THREE.Vector3(-3.35, 0.9, 0);
            const indSph = H.makeSphere(0.5, initCol, 0.95, 0.38);
            indSph.position.copy(indPos);
            const indStand = H.makeLabPedestal(0.42, indPos.y - 0.48, -1.35);
            indStand.position.x = indPos.x;
            group.add(indSph, indStand);
            group.add(H.makeLabel(`Inductora (${isPos ? "+Q" : "−Q"})`, new THREE.Vector3(-3.35, 0.08, 0), { color: isPos ? "#fca5a5" : "#7dd3fc", scale: 0.76 }));

            const nearCol = isPos ? 0x38bdf8 : 0xf87171;
            const farCol = isPos ? 0xf87171 : 0x38bdf8;
            [-0.28, 0, 0.28].forEach((dy) => {
              const nb = H.makeSphere(0.072, nearCol, 0.95, 0.35);
              nb.position.set(labPos.x - 0.56 * Math.cos(dy * 1.5), labPos.y + dy, 0.14);
              group.add(nb);
              indBeadsNear.push(nb);

              const fb = H.makeSphere(0.072, farCol, 0.95, 0.35);
              fb.position.set(labPos.x + 0.56 * Math.cos(dy * 1.5), labPos.y + dy, 0.14);
              group.add(fb);
              indBeadsFar.push(fb);
            });
          } else {
            for (let k = 0; k < 8; k++) {
              const ang = (k / 8) * Math.PI * 2;
              const b = H.makeSphere(0.072, initCol, 0.95, 0.4);
              b.position.set(labPos.x + 0.6 * Math.cos(ang), labPos.y + 0.6 * Math.sin(ang), 0.12);
              group.add(b);
              surfBeads.push(b);
            }
          }

          let flowBeads = [];
          const wireStart = new THREE.Vector3(labPos.x + 0.56, labPos.y, 0);
          const wireMid = new THREE.Vector3(0.0, 0.72, 0);
          const wireEnd = new THREE.Vector3(earthPos.x - 1.05, earthPos.y + 0.55, 0);
          if (grounded) {
            const groundWire = H.makeTube([wireStart, wireMid, wireEnd], 0.036, 0x34d399, 0.95);
            group.add(groundWire);
            // 3D Standard 3-bar Earth ground symbol next to ground contact
            [0.24, 0.15, 0.07].forEach((bw, bi) => {
              const gBar = new THREE.Mesh(
                new THREE.BoxGeometry(bw * 1.5, 0.035, 0.035),
                new THREE.MeshStandardMaterial({ color: 0x34d399, emissive: 0x10b981, emissiveIntensity: 0.4 })
              );
              gBar.position.set(wireEnd.x - 0.1, wireEnd.y + 0.25 - bi * 0.09, wireEnd.z + 0.18);
              group.add(gBar);
            });

            for (let j = 0; j < 4; j++) {
              const eBead = H.makeSphere(0.088, 0x38bdf8, 0.98, 0.55);
              group.add(eBead);
              flowBeads.push(eBead);
            }
            const flowMsg = isPos
              ? (exp === "induccion" ? "e⁻ suben de Tierra → neutralizan cara + (esfera queda −)" : "e⁻ suben de Tierra → neutralizan +Q")
              : (exp === "induccion" ? "e⁻ drenan hacia Tierra → esfera queda +" : "e⁻ drenan hacia Tierra → V_esfera → 0");
            group.add(H.makeLabel(flowMsg, new THREE.Vector3(-0.05, 1.35, 0), { color: "#6ee7b7", scale: 0.78 }));
          } else {
            group.add(H.makeLabel(exp === "induccion" ? "Esfera polarizada (aislada)" : `Esfera aislada (${isPos ? "+V alto" : "−V alto"})`, new THREE.Vector3(labPos.x, labPos.y + 1.02, 0), { color: "#fca5a5", scale: 0.8 }));
          }

          group.add(H.makeLabel("Esfera lab (C ≈ pF)", new THREE.Vector3(labPos.x, labPos.y - 0.92, 0), { color: "#cbd5e1", scale: 0.8 }));
          group.add(H.makeLabel("Tierra: V ≈ 0 V · C = 4πε₀R_T = 708 μF", new THREE.Vector3(earthPos.x, earthPos.y - 1.72, 0), { color: "#7dd3fc", scale: 0.84 }));

          const wireCurve = new THREE.QuadraticBezierCurve3(wireStart, wireMid, wireEnd);
          s._anim = {
            kind: "tierra",
            exp,
            grounded,
            isPos,
            labMat,
            grayColor: new THREE.Color(0x64748b),
            origColor: new THREE.Color(initCol),
            surfBeads,
            indBeadsFar,
            flowBeads,
            wireCurve,
            dischargeElapsed: 0
          };
        }
      }
    },

    update(dt, t, s) {
      const a = s._anim;
      if (!a) return;

      if (a.kind === "drude") {
        const dp = this._drudePhysics(s);
        const jitter = 0.025 + 0.052 * Math.sqrt(Math.max(0.3, s.tempFactor - 0.25));
        a.ions.forEach((item) => {
          item.mesh.position.set(
            item.base.x + jitter * Math.sin(t * (12 + 4 * s.tempFactor) + item.ph),
            item.base.y + jitter * Math.cos(t * (10 + 3 * s.tempFactor) + item.ph),
            item.base.z + jitter * 0.6 * Math.sin(t * 9 + item.ph * 1.3)
          );
        });

        const spawnFlash = (pos) => {
          const fl = a.flashes[a.nextFlash];
          a.nextFlash = (a.nextFlash + 1) % a.flashes.length;
          fl.mesh.position.copy(pos);
          fl.mesh.lookAt(pos.x + 1, pos.y + 0.5, pos.z + 1);
          fl.mesh.visible = true;
          fl.life = fl.maxLife;
        };

        // Update active flash halos
        a.flashes.forEach((fl) => {
          if (fl.life > 0) {
            fl.life -= dt;
            const prog = 1 - Math.max(0, fl.life / fl.maxLife);
            fl.mesh.scale.setScalar(0.35 + 1.45 * prog);
            fl.mesh.material.opacity = (1 - prog) * 0.85;
            if (fl.life <= 0) fl.mesh.visible = false;
          }
        });
        if (a.heatCore) {
          a.heatCore.material.opacity = 0.02 + Math.min(0.14, 0.015 + 0.1 * (dp.powerRel / 36) + 0.02 * Math.sin(t * 4.5));
        }

        const accelX = 3.5 * s.eField;
        const collPeriod = 0.24 * dp.tauEff;
        const thermAmp = 1.7 + 0.8 * Math.sqrt(s.tempFactor);

        // Background electrons with true acceleration + random collisions
        a.electrons.forEach((el) => {
          el.timer += dt;
          el.vel.x -= accelX * dt;
          if (el.timer >= collPeriod) {
            el.timer = 0;
            el.vel.set((Math.random() - 0.5) * thermAmp * 1.4, (Math.random() - 0.5) * thermAmp, (Math.random() - 0.5) * thermAmp);
          }
          el.pos.addScaledVector(el.vel, dt);
          if (el.pos.x < -a.halfL) el.pos.x = a.halfL;
          if (el.pos.x > a.halfL) el.pos.x = -a.halfL;
          const r = Math.hypot(el.pos.y, el.pos.z);
          if (r > a.innerR) {
            el.pos.y *= (a.innerR * 0.96) / r;
            el.pos.z *= (a.innerR * 0.96) / r;
            el.vel.y *= -0.85;
            el.vel.z *= -0.85;
          }
          el.mesh.position.copy(el.pos);
        });

        // Hero tracked electron: true sawtooth velocity + visible 3D trail + flash rings
        const h = a.hero;
        h.timer += dt;
        h.vel.x -= accelX * dt;
        if (h.timer >= collPeriod) {
          h.timer = 0;
          a.collisionCount++;
          spawnFlash(h.pos);
          h.vel.set((Math.random() - 0.5) * 0.65 * thermAmp, (Math.random() - 0.5) * 1.1 * thermAmp, (Math.random() - 0.5) * 1.1 * thermAmp);
        }
        h.pos.addScaledVector(h.vel, dt);
        let wrapped = false;
        if (h.pos.x < -a.halfL) {
          h.pos.x = a.halfL * 0.96;
          wrapped = true;
        } else if (h.pos.x > a.halfL) {
          h.pos.x = -a.halfL * 0.96;
          wrapped = true;
        }
        const hr = Math.hypot(h.pos.y, h.pos.z);
        if (hr > a.innerR * 0.88) {
          h.pos.y *= (a.innerR * 0.85) / hr;
          h.pos.z *= (a.innerR * 0.85) / hr;
          h.vel.y *= -0.9;
          h.vel.z *= -0.9;
        }
        h.mesh.position.copy(h.pos);

        if (wrapped) {
          a.trailPts = [h.pos.clone()];
        } else {
          a.trailPts.push(h.pos.clone());
          if (a.trailPts.length > a.trailMax) a.trailPts.shift();
        }
        const arr = a.trailGeo.attributes.position.array;
        for (let i = 0; i < a.trailPts.length; i++) {
          arr[i * 3] = a.trailPts[i].x;
          arr[i * 3 + 1] = a.trailPts[i].y;
          arr[i * 3 + 2] = a.trailPts[i].z;
        }
        a.trailGeo.attributes.position.needsUpdate = true;
        a.trailGeo.setDrawRange(0, a.trailPts.length);

        a.sampleAccum += dt;
        if (a.sampleAccum >= 0.025) {
          a.sampleAccum = 0;
          a.vxHist.push({ vx: h.vel.x, vdAvg: -0.5 * accelX * collPeriod });
          if (a.vxHist.length > 130) a.vxHist.shift();
        }
      } else if (a.kind === "frontera_diel") {
        a.rayBeads.forEach((rb) => {
          const u = (t * 0.45 + rb.phase) % 1;
          if (u < 0.5) {
            rb.mesh.position.lerpVectors(rb.p0, rb.hit, u * 2);
          } else {
            rb.mesh.position.lerpVectors(rb.hit, rb.p2, (u - 0.5) * 2);
          }
        });
      } else if (a.kind === "frontera_cond") {
        a.curveBeads.forEach((cb) => {
          const uRaw = (t * 0.5 + cb.phase) % 1;
          const u = cb.isIn ? uRaw : 1 - uRaw;
          cb.curve.getPoint(u, cb.mesh.position);
        });
      } else if (a.kind === "tierra") {
        if (a.exp === "global") {
          a.rainBeads.forEach((rb) => {
            const u = (t * 0.42 + rb.phase) % 1;
            const rr = 2.3 - u * 1.05;
            rb.mesh.position.copy(rb.dir).multiplyScalar(rr);
          });
          if (a.bolt) {
            const blink = Math.sin(t * 5.2);
            a.bolt.material.opacity = blink > 0.72 ? 0.95 : 0.14;
            a.bolt.material.emissiveIntensity = blink > 0.72 ? 1.2 : 0.1;
          }
        } else if (a.grounded) {
          a.dischargeElapsed += dt;
          const rate = 0.65 * (s.soilCond || 1.0);
          const chargeFrac = Math.exp(-a.dischargeElapsed * rate);

          if (a.exp === "descarga") {
            a.labMat.color.copy(a.grayColor).lerp(a.origColor, chargeFrac);
            a.labMat.emissiveIntensity = 0.35 * chargeFrac;
            a.surfBeads.forEach((b) => {
              const sc = Math.max(0.05, chargeFrac);
              b.scale.setScalar(sc);
              b.visible = chargeFrac > 0.06;
            });
          } else if (a.indBeadsFar) {
            a.indBeadsFar.forEach((b) => {
              const sc = Math.max(0.05, chargeFrac);
              b.scale.setScalar(sc);
              b.visible = chargeFrac > 0.06;
            });
          }

          // Animate electrons physically: if +Q sphere -> Earth to Sphere; if -Q sphere -> Sphere to Earth
          a.flowBeads.forEach((b, idx) => {
            const flowSpeed = 0.55 * (s.soilCond || 1.0);
            const rawU = (t * flowSpeed + idx / a.flowBeads.length) % 1;
            const u = a.isPos ? 1 - rawU : rawU;
            a.wireCurve.getPoint(u, b.position);
            b.visible = chargeFrac > 0.04;
          });
        }
      }
    },

    drawPlot(canvas, s, t) {
      if (s.mode === "frontera_cond") {
        const isIn = s.condFieldDir !== "saliente";
        const eSign = isIn ? -1 : 1;
        const eMag = s.eField;
        const vMax = Math.max(7.0, eMag * 1.2 + 1.0);
        const { ctx, T, toX, toY } = setupPlot(canvas, -2.0, 2.0, -vMax, vMax, {
          title: "Frontera Conductor Perfecto: Ey(y) y V(y) (E_int = 0)",
          xLabel: "y normal a interfaz [m]",
          yLabel: "Ey / V rel."
        });
        ctx.fillStyle = T.dark ? "rgba(100, 116, 139, 0.16)" : "rgba(100, 116, 139, 0.12)";
        ctx.fillRect(toX(-2.0), toY(vMax), toX(0) - toX(-2.0), toY(-vMax) - toY(vMax));
        ctx.strokeStyle = T.teal;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(toX(-2.0), toY(0));
        ctx.lineTo(toX(0), toY(0));
        ctx.moveTo(toX(0), toY(eSign * eMag));
        ctx.lineTo(toX(2.0), toY(eSign * eMag));
        ctx.stroke();

        ctx.strokeStyle = T.amber;
        ctx.lineWidth = 2.4;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(toX(-2.0), toY(0));
        ctx.lineTo(toX(0), toY(0));
        ctx.lineTo(toX(2.0), toY(-eSign * eMag * 0.9));
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.font = "600 11.5px Inter, sans-serif";
        ctx.fillStyle = T.muted;
        ctx.fillText("Metal (E_int = 0)", toX(-1.85), toY(vMax * 0.82));
        ctx.fillStyle = T.teal;
        ctx.fillText(`Ey = ${eSign > 0 ? "+" : "−"}${eMag.toFixed(1)} V/m`, toX(0.25), toY(vMax * 0.82));
        ctx.fillStyle = T.amber;
        ctx.fillText("V(y) (V₀=0)", toX(0.25), toY(-vMax * 0.82));
      } else if (s.mode === "frontera_diel") {
        let minDeg = 0, maxDeg = 90;
        const ptsD = [];
        for (let d = 1; d <= 89; d += 2) {
          const r1 = (d * Math.PI) / 180;
          const dn2 = s.eps1 * Math.cos(r1) + s.rhoSurf;
          const d2 = (Math.atan2(Math.sin(r1), dn2 / Math.max(0.1, s.eps2)) * 180) / Math.PI;
          ptsD.push({ d, d2 });
          if (d2 > maxDeg) maxDeg = 180;
        }
        const { ctx, T, toX, toY } = setupPlot(canvas, 0, 90, minDeg, maxDeg, {
          title: s.rhoSurf < -0.1 ? "Contorno con ρs (D₂n = D₁n + ρs · posible inversión)" : "Refracción Dieléctrica α₂(α₁) · tanα₁/tanα₂ = εr₁/εr₂",
          xLabel: "α₁ [°]",
          yLabel: "α₂ [°]"
        });
        ctx.setLineDash([5, 5]);
        ctx.strokeStyle = T.muted;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(toX(0), toY(0));
        ctx.lineTo(toX(90), toY(90));
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.strokeStyle = T.teal;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ptsD.forEach((p, idx) => {
          const yV = Math.max(minDeg, Math.min(maxDeg, p.d2));
          if (idx === 0) ctx.moveTo(toX(p.d), toY(yV));
          else ctx.lineTo(toX(p.d), toY(yV));
        });
        ctx.stroke();

        const { a2 } = this._boundaryAngles(s);
        const d2Now = Math.max(minDeg, Math.min(maxDeg, (a2 * 180) / Math.PI));
        ctx.fillStyle = T.amber;
        ctx.beginPath();
        ctx.arc(toX(s.alpha1), toY(d2Now), 5.8, 0, Math.PI * 2);
        ctx.fill();
      } else if (s.mode === "drude") {
        const dp = this._drudePhysics(s);
        if (s.drudePlot === "sawtooth") {
          const a = s._anim;
          const hist = a && a.vxHist && a.vxHist.length > 2 ? a.vxHist : [];
          const vMax = 6.5;
          const { ctx, T, pad, toX, toY } = setupPlot(canvas, 0, 129, -vMax, vMax, {
            title: "Modelo de Drude en vivo: velocidad v_x(t) con choques cada τ",
            xLabel: "tiempo",
            yLabel: "v_x"
          });
          // Drift mean line -vd
          const meanLineY = Math.max(-vMax + 0.5, -dp.vd);
          ctx.setLineDash([6, 4]);
          ctx.strokeStyle = T.amber;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(toX(0), toY(meanLineY));
          ctx.lineTo(toX(129), toY(meanLineY));
          ctx.stroke();
          ctx.setLineDash([]);

          if (hist.length > 1) {
            ctx.strokeStyle = T.teal;
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            hist.forEach((pt, idx) => {
              const vy = Math.max(-vMax + 0.2, Math.min(vMax - 0.2, pt.vx));
              if (idx === 0) ctx.moveTo(toX(idx), toY(vy));
              else ctx.lineTo(toX(idx), toY(vy));
            });
            ctx.stroke();
          }
          ctx.font = "600 14px Inter, system-ui, sans-serif";
          ctx.fillStyle = T.amber;
          ctx.textAlign = "right";
          ctx.fillText(`media v_d = −${dp.vd.toFixed(2)} mm/s (línea punteada)`, toX(126), pad.t + 16);
        } else {
          const jMax = 20;
          const { ctx, T, toX, toY } = setupPlot(canvas, 0, 6.5, 0, jMax, {
            title: "Ley de Ohm: J = σ(T)·E  y  Potencia Disipada P = ΔV·I",
            xLabel: "E [V/m]",
            yLabel: "J [A/m² rel.]"
          });
          // Cold T0 copper reference
          ctx.setLineDash([5, 5]);
          ctx.strokeStyle = T.muted;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(toX(0), toY(0));
          ctx.lineTo(toX(6.5), toY(Math.min(jMax - 0.5, 6.5 * dp.m.sigmaRel)));
          ctx.stroke();
          ctx.setLineDash([]);

          // Shaded Joule power box P = J * E
          const jNow = Math.min(jMax - 0.5, dp.jRel);
          ctx.fillStyle = "rgba(249, 115, 22, 0.16)";
          ctx.fillRect(toX(0), toY(jNow), toX(s.eField) - toX(0), toY(0) - toY(jNow));

          ctx.strokeStyle = T.teal;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(toX(0), toY(0));
          ctx.lineTo(toX(6.5), toY(Math.min(jMax - 0.5, 6.5 * dp.sigmaRel)));
          ctx.stroke();

          ctx.fillStyle = T.amber;
          ctx.beginPath();
          ctx.arc(toX(s.eField), toY(jNow), 6, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (s.earthExp === "global") {
        const { ctx, T, toX, toY } = setupPlot(canvas, 0, 50, 0, 320, {
          title: "Circuito Eléctrico Global: V(h) entre Tierra (0 V) e Ionosfera",
          xLabel: "Altura h [km]",
          yLabel: "V [kV]"
        });
        ctx.strokeStyle = T.amber;
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let h = 0; h <= 50; h += 2) {
          const v = 300 * (1 - Math.exp(-h / 12));
          if (h === 0) ctx.moveTo(toX(h), toY(v));
          else ctx.lineTo(toX(h), toY(v));
        }
        ctx.stroke();
        ctx.font = "600 14px Inter, system-ui, sans-serif";
        ctx.fillStyle = T.teal;
        ctx.fillText("Tierra h=0 → V = 0 V (C = 708 μF)", toX(6), toY(28));
      } else {
        const { ctx, T, toX, toY } = setupPlot(canvas, 0, 6, 0, 1.15, {
          title: "Descarga a Tierra V(t) · C_Tierra = 708 μF ≫ C_esfera (~pF)",
          xLabel: "Tiempo t [s]",
          yLabel: "V / V₀"
        });
        const rate = 0.65 * (s.soilCond || 1.0);
        ctx.strokeStyle = T.rose;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        for (let tt = 0; tt <= 6.0; tt += 0.15) {
          const vNorm = s.groundConn === "si" ? Math.exp(-tt * rate) : 1.0;
          if (tt === 0) ctx.moveTo(toX(tt), toY(vNorm));
          else ctx.lineTo(toX(tt), toY(vNorm));
        }
        ctx.stroke();

        ctx.strokeStyle = T.teal;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(toX(0), toY(0.02));
        ctx.lineTo(toX(6), toY(0.02));
        ctx.stroke();

        const elT = s._anim && typeof s._anim.dischargeElapsed === "number" ? Math.min(6, s._anim.dischargeElapsed) : ((t || 0) % 6);
        const curV = s.groundConn === "si" ? Math.exp(-elT * rate) : 1.0;
        ctx.fillStyle = T.amber;
        ctx.beginPath();
        ctx.arc(toX(elT), toY(curV), 5.8, 0, Math.PI * 2);
        ctx.fill();

        ctx.font = "600 14px Inter, system-ui, sans-serif";
        ctx.fillStyle = T.teal;
        ctx.fillText("Tierra V ≈ 0 constante", toX(2.4), toY(0.12));
      }
    },

    getReadout(s) {
      if (s.mode === "drude") {
        const dp = this._drudePhysics(s);
        return [
          { k: "Deriva v_d = −(eτ/m)E", v: dp.vd.toFixed(2) + " mm/s (−X)" },
          { k: "Conductividad σ (τ ∝ 1/T)", v: (dp.sigmaRel * 100).toFixed(0) + "% Cu₀" },
          { k: "Resistencia R = L / (σ·A)", v: dp.resRel.toFixed(2) + " R₀" },
          { k: "Corriente I = ΔV / R", v: dp.iRel.toFixed(2) + " A (rel.)" },
          { k: "Potencia Joule P = I²R", v: dp.powerRel.toFixed(1) + " W (rel.)" }
        ];
      }
      if (s.mode === "frontera_diel") {
        const { a2, Et1, Dn1, Dn2 } = this._boundaryAngles(s);
        return [
          { k: "Contorno Et", v: `Et₁ = Et₂ = ${Et1.toFixed(2)} (continuo)` },
          { k: "Contorno Dn", v: `Dn₁=${Dn1.toFixed(2)} → Dn₂=${Dn2.toFixed(2)}` },
          { k: "Ángulo refractado α₂", v: ((a2 * 180) / Math.PI).toFixed(1) + "°" }
        ];
      }
      if (s.mode === "frontera_cond") {
        return [
          { k: "Dentro del conductor", v: "E_int = 0 (equipotencial)" },
          { k: "Ángulo de llegada", v: "α₁ = 0° (SIEMPRE perpendicular)" },
          { k: "Densidad inducida σs", v: `${s.condFieldDir === "saliente" ? "+" : "−"}ε₀E = ${(s.condFieldDir === "saliente" ? 1 : -1) * (EPS0 * s.eField * 1e12).toFixed(1)} pC/m²` }
        ];
      }
      if (s.earthExp === "global") {
        return [
          { k: "Capacidad Tierra", v: "C = 4πε₀R_T ≈ 708 μF" },
          { k: "Potencial Ionosfera", v: "~+300 kV respecto a Tierra" },
          { k: "Campo buen tiempo", v: "E ≈ 100 V/m hacia Tierra" }
        ];
      }
      return [
        { k: "Capacidad Tierra vs Lab", v: "708 μF vs ~pF (razón 10⁸)" },
        { k: "Flujo de electrones", v: s.groundConn === "si" ? (s.qSign === "pos" ? "Tierra → Esfera (+Q)" : "Esfera (−Q) → Tierra") : "Aislada (sin flujo)" },
        { k: "Potencial Tierra", v: "V_Tierra ≈ 0 V (constante)" }
      ];
    }
  };

  // =========================================================================
  // 3. CLASE V: Fuerza de Lorentz, Cables Paralelos, Motor CC y Bobinas Helmholtz
  // =========================================================================
  EM.modules.lorentz_motores_biot = {
    id: "lorentz_motores_biot",
    groupName: "Parcial 1",
    title: "Lorentz, Cables Paralelos, Motor CC y Helmholtz",
    subtitle: "F = q(E + v×B) · Atracción/Repulsión I₁,I₂ · Motor CC / Galvanómetro · Biot-Savart y Helmholtz d=a",
    camera: [5.8, 4.1, 6.4],
    state: {
      mode: "helmholtz", // helmholtz | lorentz | paralelos | motor_cc | galvanometro
      current1: 4.0,
      current2: 4.0,
      helmRatio: 1.0,
      bField: 1.5,
      eFieldV: 0.0,
      lorentzRegime: "helice" // ciclotron | helice | selector
    },
    controls: [
      {
        type: "select",
        key: "mode",
        label: "Dispositivo / Ley (Clase V)",
        options: [
          { value: "helmholtz", text: "Biot-Savart y Bobinas de Helmholtz (d = a)" },
          { value: "lorentz", text: "Fuerza de Lorentz 3D: F = q(E + v×B)" },
          { value: "paralelos", text: "Fuerza entre 2 Conductores Paralelos (I₁, I₂)" },
          { value: "motor_cc", text: "Motor de Corriente Continua (Conmutador)" },
          { value: "galvanometro", text: "Galvanómetro de Resorte (τ = NIa²B senθ)" }
        ]
      },
      {
        type: "segmented",
        key: "lorentzRegime",
        label: "Régimen (Lorentz)",
        visibleWhen: (s) => s.mode === "lorentz",
        options: [
          { value: "helice", text: "Hélice 3D" },
          { value: "ciclotron", text: "Ciclotrón (⊥)" },
          { value: "selector", text: "Selector v=E/B" }
        ]
      },
      { type: "range", key: "helmRatio", label: "Separación Helmholtz d / a", min: 0.4, max: 2.0, step: 0.1, unit: "", visibleWhen: (s) => s.mode === "helmholtz" },
      { type: "range", key: "current1", label: "Corriente I₁ (o Motor)", min: -8, max: 8, step: 1, unit: " A", visibleWhen: (s) => s.mode !== "lorentz" },
      { type: "range", key: "current2", label: "Corriente I₂ (Bobina 2 / Cable 2)", min: -8, max: 8, step: 1, unit: " A", visibleWhen: (s) => s.mode === "helmholtz" || s.mode === "paralelos" },
      { type: "range", key: "bField", label: "Campo Magnético B", min: 0.5, max: 3.0, step: 0.25, unit: " T", visibleWhen: (s) => s.mode === "lorentz" || s.mode === "motor_cc" || s.mode === "galvanometro" },
      { type: "range", key: "eFieldV", label: "Campo Eléctrico E (Lorentz)", min: -3.0, max: 3.0, step: 0.5, unit: " kV/m", visibleWhen: (s) => s.mode === "lorentz" && s.lorentzRegime !== "ciclotron" }
    ],
    formulaHtml:
      "<b>Lorentz:</b> F = q(E + v×B) &nbsp;|&nbsp; " +
      "<b>2 Cables:</b> F/L = μ₀I₁I₂/(2πd) &nbsp;|&nbsp; " +
      "<b>Torque espira:</b> τ = N·I·A·B·sen θ<br/>" +
      "<b>Biot-Savart Espira:</b> B(z) = μ₀I·a² / [2(z²+a²)<sup>3/2</sup>] &nbsp;⇒&nbsp; " +
      "<b>Helmholtz (d = a):</b> d²B/dz² = 0 (campo uniforme)",
    biblioHtml:
      "<b>Cátedra FEM (UHI):</b> Clase V (Fuerza de Lorentz, Conductores Paralelos, Motor CC, Biot-Savart y Helmholtz).<br/>" +
      "<b>Bibliografía:</b> Young &amp; Freedman (Sears-Zemansky), Caps. 27–28 · D. J. Griffiths, Cap. 5.",
    examNote:
      "Clase V: Dos cables paralelos se ATRAEN si llevan corrientes en igual sentido y se REPELEN en sentido opuesto. En Bobinas de Helmholtz con d = a e igual corriente, la segunda derivada en z=0 se anula y se logra una zona central de B altamente uniforme.",

    _helmB(z, s) {
      const a = 1.4;
      const d = s.helmRatio * a;
      const b1 = s.current1 * Math.pow(a, 2) / Math.pow((z - d / 2) ** 2 + a * a, 1.5);
      const b2 = s.current2 * Math.pow(a, 2) / Math.pow((z + d / 2) ** 2 + a * a, 1.5);
      return { total: (b1 + b2) * 0.25, c1: b1 * 0.25, c2: b2 * 0.25, d, a };
    },

    build(group, s) {
      s._anim = null;

      if (s.mode === "helmholtz") {
        const a = 1.4;
        const d = s.helmRatio * a;
        const col1 = Math.abs(s.current1) < 0.1 ? 0x64748b : 0xf59e0b;
        const col2 = Math.abs(s.current2) < 0.1 ? 0x64748b : s.current1 * s.current2 >= 0 ? 0xf59e0b : 0x38bdf8;

        const coil1 = new THREE.Mesh(
          new THREE.TorusGeometry(a, 0.088, 20, 52),
          new THREE.MeshStandardMaterial({ color: col1, metalness: 0.72, roughness: 0.24 })
        );
        coil1.position.z = d / 2;
        const coil2 = new THREE.Mesh(
          new THREE.TorusGeometry(a, 0.088, 20, 52),
          new THREE.MeshStandardMaterial({ color: col2, metalness: 0.72, roughness: 0.24 })
        );
        coil2.position.z = -d / 2;
        group.add(coil1, coil2);

        // Winding collar bands + optical rail & coil pedestals
        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(0.32, 0.12, Math.max(3.6, d + 0.9)),
          new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.32 })
        );
        rail.position.y = -1.78;
        group.add(rail);
        [d / 2, -d / 2].forEach((zp) => {
          const stand = H.makeLabPedestal(0.32, -a - 0.04, -1.72);
          stand.position.z = zp;
          group.add(stand);
        });

        const isHelm = Math.abs(s.helmRatio - 1.0) < 0.08 && s.current1 * s.current2 > 0 && Math.abs(s.current1 - s.current2) < 0.05;
        const zone = H.makeSphere(0.62, isHelm ? 0x34d399 : 0xfbbf24, isHelm ? 0.24 : 0.12, 0.2);
        group.add(zone);

        // Axial & meridian off-axis B curves
        for (let z = -2.2; z <= 2.21; z += 0.55) {
          const { total } = this._helmB(z, s);
          const sgn = total >= 0 ? 1 : -1;
          const len = Math.min(0.62, Math.abs(total) * 0.45);
          if (len > 0.08) {
            safeArrow(group, new THREE.Vector3(0, 0, z - sgn * len * 0.5), new THREE.Vector3(0, 0, sgn), len, 0x38bdf8, 0.025, 0.14, 0.06);
          }
        }
        [-0.55, 0.55].forEach((yOff) => {
          const isOpp = s.current1 * s.current2 < 0;
          const bulge = isOpp ? 0.42 : (s.helmRatio - 1.0) * 0.45;
          const curvePts = [];
          for (let i = 0; i <= 24; i++) {
            const z = -2.2 + (4.4 * i) / 24;
            const yEnv = yOff * (1 + bulge * Math.exp(-z * z * 1.4));
            curvePts.push(new THREE.Vector3(0, yEnv, z));
          }
          group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(curvePts), new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.48 })));
        });

        // Animated current beads orbiting both coils
        const coilBeads = [];
        [
          { z: d / 2, iVal: s.current1, col: 0xfde047 },
          { z: -d / 2, iVal: s.current2, col: s.current1 * s.current2 >= 0 ? 0xfde047 : 0x7dd3fc }
        ].forEach((cInfo) => {
          if (Math.abs(cInfo.iVal) < 0.05) return;
          for (let k = 0; k < 6; k++) {
            const b = H.makeSphere(0.06, cInfo.col, 0.96, 0.55);
            group.add(b);
            coilBeads.push({ mesh: b, z: cInfo.z, a, curr: cInfo.iVal, phase: k / 6 });
          }
        });
        s._anim = { kind: "helmholtz", coilBeads };

        group.add(H.makeLabel(`d / a = ${s.helmRatio.toFixed(1)}  (${isHelm ? "Helmholtz óptimo: campo uniforme" : s.current1 * s.current2 < 0 ? "Anti-Helmholtz (gradiente)" : "No óptimo"})`, new THREE.Vector3(0, 2.2, 0), {
          color: isHelm ? "#6ee7b7" : "#fde68a"
        }));
      } else if (s.mode === "lorentz") {
        // Uniform B field grid (+Y)
        for (let ix = -2.0; ix <= 2.01; ix += 2.0) {
          for (let iz = -2.0; iz <= 2.01; iz += 2.0) {
            safeArrow(group, new THREE.Vector3(ix, -1.8, iz), new THREE.Vector3(0, 1, 0), 3.6, 0x38bdf8, 0.018, 0.14, 0.055);
          }
        }
        group.add(H.makeLabel(`B = ${s.bField.toFixed(2)} T (+Y) · q > 0`, new THREE.Vector3(-2.1, 2.15, 0), { color: "#7dd3fc" }));

        if (s.lorentzRegime === "selector") {
          const hasE = Math.abs(s.eFieldV) > 0.08;
          const eSgn = s.eFieldV >= 0 ? 1 : -1;
          if (hasE) {
            // Positive eFieldV: + plate at +Z, - plate at -Z => E points toward -Z so qE opposes q(vxB) (+Z)
            safeArrow(group, new THREE.Vector3(-2.2, 0.2, eSgn * 1.4), new THREE.Vector3(0, 0, -eSgn), 1.4, 0xf87171, 0.028, 0.16, 0.07);
          }
          group.add(H.makeLabel(hasE ? `E cruzado (${eSgn > 0 ? "−Z" : "+Z"})` : "E = 0 (placas neutras)", new THREE.Vector3(2.0, 1.75, 0), { color: hasE ? "#fca5a5" : "#cbd5e1", scale: 0.85 }));
          [-1.75, 1.75].forEach((pz) => {
            const plateCol = !hasE ? 0x64748b : pz * eSgn > 0 ? 0xef4444 : 0x38bdf8;
            const plate = new THREE.Mesh(
              new THREE.BoxGeometry(4.6, 0.9, 0.08),
              new THREE.MeshStandardMaterial({ color: plateCol, transparent: true, opacity: hasE ? 0.3 : 0.18, roughness: 0.25, metalness: 0.55, depthWrite: false })
            );
            plate.position.set(0, 0, pz);
            H.addEdges(plate, !hasE ? 0x94a3b8 : pz * eSgn > 0 ? 0xf87171 : 0x7dd3fc, 0.72);
            group.add(plate);
          });
        } else if (Math.abs(s.eFieldV) > 0.08) {
          const eSgn = s.eFieldV >= 0 ? 1 : -1;
          safeArrow(group, new THREE.Vector3(-2.2, -eSgn * 0.5, -1.5), new THREE.Vector3(0, eSgn, 0), 1.4, 0xf87171, 0.028, 0.16, 0.07);
          group.add(H.makeLabel(`E paralelo (${eSgn > 0 ? "+Y" : "−Y"})`, new THREE.Vector3(2.0, 1.75, 0), { color: "#fca5a5", scale: 0.85 }));
        }
        group.add(H.makeBenchBase(5.2, 4.4, -1.85));

        const pts = [];
        const steps = 160;
        const omega = s.bField * 1.65;
        const R = Math.max(0.55, Math.min(1.8, 1.45 / Math.max(0.5, s.bField)));
        for (let i = 0; i <= steps; i++) {
          const frac = i / steps;
          const u = frac * Math.PI * (2.2 + 1.5 * s.bField);
          if (s.lorentzRegime === "ciclotron") {
            pts.push(new THREE.Vector3(R * Math.cos(u), 0, R * Math.sin(u)));
          } else if (s.lorentzRegime === "helice") {
            const yRaw = -1.35 + frac * 2.2 + 0.55 * s.eFieldV * frac * frac;
            pts.push(new THREE.Vector3(R * Math.cos(u), Math.max(-1.78, Math.min(2.2, yRaw)), R * Math.sin(u)));
          } else {
            const x = -2.4 + frac * 4.8;
            const netZ = (s.bField - s.eFieldV) * 0.24;
            const z = netZ * (frac * 2.2) ** 2;
            pts.push(new THREE.Vector3(x, 0, Math.max(-1.62, Math.min(1.62, z))));
          }
        }
        group.add(H.makeTube(pts, 0.032, 0x34d399, 0.78));

        const part = H.makeSphere(0.16, 0xfacc15, 0.98, 0.55);
        group.add(part);
        const fArrow = H.makeArrow(new THREE.Vector3(), new THREE.Vector3(1, 0, 0), 0.9, 0xe879f9, 0.032, 0.16, 0.075);
        const vArrow = H.makeArrow(new THREE.Vector3(), new THREE.Vector3(1, 0, 0), 0.85, 0xfde047, 0.026, 0.14, 0.065);
        group.add(fArrow, vArrow);

        s._anim = { kind: "lorentz", pts, part, fArrow, vArrow, omega, isSelector: s.lorentzRegime === "selector", netZ: s.bField - s.eFieldV };
      } else if (s.mode === "paralelos") {
        const i1 = s.current1;
        const i2 = s.current2;
        const hasBoth = Math.abs(i1) > 0.05 && Math.abs(i2) > 0.05;
        const same = i1 * i2 >= 0;
        const dSep = 2.6;

        group.add(H.makeBenchBase(4.4, 2.2, -2.28));
        const wMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.78, roughness: 0.22 });
        const w1 = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, 4.4, 18), wMat);
        w1.position.x = -dSep / 2;
        const w2 = w1.clone();
        w2.position.x = dSep / 2;
        [-dSep / 2, dSep / 2].forEach((wx) => {
          const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.14, 20), new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.35 }));
          foot.position.set(wx, -2.21, 0);
          group.add(foot);
        });
        group.add(w1, w2);

        const s1 = i1 >= 0 ? 1 : -1;
        const s2 = i2 >= 0 ? 1 : -1;
        if (Math.abs(i1) > 0.05) {
          safeArrow(group, new THREE.Vector3(-dSep / 2, -0.8 * s1, 0.35), new THREE.Vector3(0, s1, 0), 1.6, 0xfacc15, 0.038, 0.2, 0.09);
        }
        if (Math.abs(i2) > 0.05) {
          safeArrow(group, new THREE.Vector3(dSep / 2, -0.8 * s2, 0.35), new THREE.Vector3(0, s2, 0), 1.6, 0xfacc15, 0.038, 0.2, 0.09);
        }

        if (hasBoth) {
          const fDir = same ? 1 : -1;
          const fLen = Math.min(1.45, Math.max(0.32, 0.35 + Math.abs(i1 * i2) * 0.025));
          safeArrow(group, new THREE.Vector3(-dSep / 2, 0, 0), new THREE.Vector3(fDir, 0, 0), fLen, 0x34d399, 0.045, 0.22, 0.1);
          safeArrow(group, new THREE.Vector3(dSep / 2, 0, 0), new THREE.Vector3(-fDir, 0, 0), fLen, 0x34d399, 0.045, 0.22, 0.1);
        }

        const bOrbitBeads = [];
        if (Math.abs(i1) > 0.05) {
          [0.7, 1.35, 2.5].forEach((rad, ri) => {
            const ring = makeCircleLoop(rad, 0x38bdf8, "y", 0.75);
            ring.position.set(-dSep / 2, -0.6, 0);
            group.add(ring);
            [0, Math.PI].forEach((ang) => {
              const pA = new THREE.Vector3(-dSep / 2 + Math.cos(ang) * rad, -0.6, Math.sin(ang) * rad);
              const tA = new THREE.Vector3(Math.sin(ang) * s1, 0, -Math.cos(ang) * s1);
              safeArrow(group, pA, tA, 0.34, 0x38bdf8, 0.02, 0.12, 0.048);
            });
            if (ri < 2) {
              const ob = H.makeSphere(0.055, 0x7dd3fc, 0.95, 0.6, { segs: 10 });
              group.add(ob);
              bOrbitBeads.push({ mesh: ob, rad, phase: ri * 0.45, sense: s1, cx: -dSep / 2 });
            }
          });
        }

        const wireBeads = [];
        for (let k = 0; k < 5; k++) {
          if (Math.abs(i1) > 0.05) {
            const b1 = H.makeSphere(0.072, 0xfef08a, 0.96, 0.55);
            group.add(b1);
            wireBeads.push({ mesh: b1, x: -dSep / 2, curr: i1, phase: k / 5 });
          }
          if (Math.abs(i2) > 0.05) {
            const b2 = H.makeSphere(0.072, 0xfef08a, 0.96, 0.55);
            group.add(b2);
            wireBeads.push({ mesh: b2, x: dSep / 2, curr: i2, phase: k / 5 });
          }
        }
        s._anim = { kind: "paralelos", wireBeads, bOrbitBeads };

        group.add(H.makeLabel(`I₁ = ${i1.toFixed(0)} A`, new THREE.Vector3(-dSep / 2, 2.5, 0), { color: "#fde047" }));
        group.add(H.makeLabel(`I₂ = ${i2.toFixed(0)} A`, new THREE.Vector3(dSep / 2, 2.5, 0), { color: "#fde047" }));
        group.add(H.makeLabel(!hasBoth ? "UNA CORRIENTE NULA ⇒ F = 0" : same ? "MISMO SENTIDO ⇒ SE ATRAEN" : "SENTIDO OPUESTO ⇒ SE REPELEN", new THREE.Vector3(0, -2.55, 0), {
          color: !hasBoth ? "#cbd5e1" : same ? "#6ee7b7" : "#fca5a5"
        }));
      } else {
        // Motor CC or Galvanometro with concave pole shoes + central shaft + brushes/dial scale
        const nMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.32, metalness: 0.35 });
        const sMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.32, metalness: 0.35 });
        const poleN = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.8, 2.0), nMat);
        poleN.position.x = -2.45;
        const shoeN = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 2.0, 20, 1, false, -Math.PI * 0.45, Math.PI * 0.9), nMat);
        shoeN.rotation.x = Math.PI / 2;
        shoeN.position.x = -2.05;
        const poleS = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.8, 2.0), sMat);
        poleS.position.x = 2.45;
        const shoeS = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 2.0, 20, 1, false, Math.PI * 0.55, Math.PI * 0.9), sMat);
        shoeS.rotation.x = Math.PI / 2;
        shoeS.position.x = 2.05;
        group.add(poleN, shoeN, poleS, shoeS);
        group.add(H.makeLabel("N", new THREE.Vector3(-2.45, 1.35, 0), { color: "#fca5a5" }));
        group.add(H.makeLabel("S", new THREE.Vector3(2.45, 1.35, 0), { color: "#93c5fd" }));

        for (let iy = -0.5; iy <= 0.51; iy += 0.5) {
          safeArrow(group, new THREE.Vector3(-1.65, iy, -0.65), new THREE.Vector3(1, 0, 0), 3.3, 0x38bdf8, 0.018, 0.14, 0.055);
        }

        const rotor = new THREE.Group();
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.7, 14), new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.2 }));
        shaft.rotation.x = Math.PI / 2;
        shaft.position.z = 0.2;
        rotor.add(shaft);
        const coilPts = [
          new THREE.Vector3(-0.95, 0, 0.85),
          new THREE.Vector3(0.95, 0, 0.85),
          new THREE.Vector3(0.95, 0, -0.85),
          new THREE.Vector3(-0.95, 0, -0.85)
        ];
        rotor.add(H.makeTube(coilPts, 0.06, 0xf59e0b, 0.96, true));
        const hasCoilI = Math.abs(s.current1) > 0.05;
        const iSgn = s.current1 >= 0 ? 1 : -1;
        const muArrow = H.makeArrow(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, iSgn, 0), 1.35, 0xe879f9, 0.036, 0.18, 0.085);
        muArrow.visible = hasCoilI;
        const muLbl = H.makeLabel("μ espira", new THREE.Vector3(0, 1.55 * iSgn, 0), { color: "#f0abfc", scale: 0.78 });
        muLbl.visible = hasCoilI;
        rotor.add(muArrow, muLbl);

        const armatureBeads = [];
        for (let k = 0; k < 6; k++) {
          const ab = H.makeSphere(0.068, 0x34d399, 0.96, 0.55);
          ab.visible = hasCoilI;
          rotor.add(ab);
          armatureBeads.push({ mesh: ab, phase: k / 6 });
        }
        group.add(rotor);

        // Bench base under motor/galvo
        group.add(H.makeBenchBase(6.0, 2.8, -1.78));
        if (s.mode === "motor_cc") {
          const ringA = new THREE.Mesh(
            new THREE.CylinderGeometry(0.28, 0.28, 0.28, 18, 1, false, 0.12, Math.PI * 0.85),
            new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.78, roughness: 0.2 })
          );
          ringA.rotation.x = Math.PI / 2;
          ringA.position.z = 1.15;
          rotor.add(ringA);
          const ringB = new THREE.Mesh(
            new THREE.CylinderGeometry(0.28, 0.28, 0.28, 18, 1, false, Math.PI + 0.12, Math.PI * 0.85),
            new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.78, roughness: 0.2 })
          );
          ringB.rotation.x = Math.PI / 2;
          ringB.position.z = 1.15;
          rotor.add(ringB);
          // Fixed stationary carbon brushes contacting split commutator
          const brushMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.35 });
          [-0.36, 0.36].forEach((bx, bi) => {
            const br = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.22), brushMat);
            br.position.set(bx, 0, 1.15);
            const lead = H.makeTube([new THREE.Vector3(bx, 0, 1.15), new THREE.Vector3(bx * 1.6, -1.25, 1.15)], 0.028, bi === 0 ? 0xf87171 : 0x38bdf8);
            group.add(br, lead);
          });
          group.add(H.makeLabel("Escobillas + Conmutador (invierte I cada 180° ⇒ τ continuo)", new THREE.Vector3(0, -2.15, 0), { color: "#6ee7b7", scale: 0.84 }));
        } else {
          // Graduated semicircular CanvasTexture meter face + spiral restoring spring
          const dCanv = document.createElement("canvas");
          dCanv.width = 256;
          dCanv.height = 144;
          const dctx = dCanv.getContext("2d");
          dctx.fillStyle = "#111827";
          dctx.fillRect(0, 0, 256, 144);
          dctx.strokeStyle = "#fde047";
          dctx.lineWidth = 3;
          dctx.beginPath();
          dctx.arc(128, 128, 100, Math.PI * 1.12, Math.PI * 1.88);
          dctx.stroke();
          for (let ti = -4; ti <= 4; ti++) {
            const ang = Math.PI * 1.5 + ti * 0.22;
            dctx.beginPath();
            dctx.moveTo(128 + Math.cos(ang) * 84, 128 + Math.sin(ang) * 84);
            dctx.lineTo(128 + Math.cos(ang) * 102, 128 + Math.sin(ang) * 102);
            dctx.stroke();
          }
          dctx.fillStyle = "#94a3b8";
          dctx.font = "bold 18px Inter, sans-serif";
          dctx.textAlign = "center";
          dctx.fillText("−I      0      +I", 128, 72);
          const dTex = new THREE.CanvasTexture(dCanv);
          const dialFace = new THREE.Mesh(
            new THREE.PlaneGeometry(2.1, 1.18),
            new THREE.MeshBasicMaterial({ map: dTex, transparent: true, opacity: 0.9, side: THREE.DoubleSide })
          );
          dialFace.material.userData = { disposeMap: true };
          dialFace.position.set(0, 1.85, 0.98);
          const dialRim = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(2.1, 1.18)), new THREE.LineBasicMaterial({ color: 0xfde047 }));
          dialRim.position.copy(dialFace.position);
          group.add(dialFace, dialRim);

          // 3D helical restoring spring + soft iron core inside rotor
          const spPts = [];
          for (let i = 0; i <= 40; i++) {
            const ang = (i / 40) * Math.PI * 6;
            const rS = 0.08 + (i / 40) * 0.26;
            spPts.push(new THREE.Vector3(Math.cos(ang) * rS, Math.sin(ang) * rS, 1.25));
          }
          group.add(H.makeTube(spPts, 0.015, 0x94a3b8, 0.9, false));
          const ironCore = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.85, 20), new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.65, roughness: 0.35 }));
          ironCore.rotation.x = Math.PI / 2;
          group.add(ironCore);

          const defl = Math.max(-1.15, Math.min(1.15, ((s.current1 * (s.bField / 1.5)) / 8) * 1.1));
          const needle = new THREE.Group();
          needle.position.set(0, 1.39, 1.02);
          needle.rotation.z = -defl;
          safeArrow(needle, new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 1, 0), 0.92, 0xf87171, 0.024, 0.14, 0.06);
          group.add(needle);
          rotor.rotation.z = -defl;
          group.add(H.makeLabel(`Galvanómetro: θ ∝ I·B (${(defl * 180 / Math.PI).toFixed(1)}°)`, new THREE.Vector3(0, -2.15, 0), { color: "#7dd3fc" }));
        }

        s._anim = { kind: s.mode, rotor, armatureBeads, coilPts, muArrow, muLbl };
      }
    },

    update(dt, t, s) {
      const a = s._anim;
      if (!a) return;
      if (a.kind === "helmholtz" && a.coilBeads) {
        a.coilBeads.forEach((b) => {
          b.phase = (b.phase + dt * 0.35 * (b.curr >= 0 ? 1 : -1) * Math.min(2, 0.4 + Math.abs(b.curr) * 0.35) + 1) % 1;
          const ang = b.phase * Math.PI * 2;
          b.mesh.position.set(Math.cos(ang) * b.a, Math.sin(ang) * b.a, b.z);
        });
      } else if (a.kind === "paralelos" && a.wireBeads) {
        a.wireBeads.forEach((b) => {
          b.phase = (b.phase + dt * 0.35 * (b.curr >= 0 ? 1 : -1) * Math.min(2.2, 0.4 + Math.abs(b.curr) * 0.25) + 1) % 1;
          b.mesh.position.set(b.x, -2.15 + b.phase * 4.3, 0);
        });
        if (a.bOrbitBeads) {
          a.bOrbitBeads.forEach((ob) => {
            const ang = (ob.phase - t * 0.35 * ob.sense) * Math.PI * 2;
            ob.mesh.position.set(ob.cx + Math.cos(ang) * ob.rad, -0.6, Math.sin(ang) * ob.rad);
          });
        }
      } else if (a.kind === "lorentz") {
        const idx = ((t * 0.22) % 1) * (a.pts.length - 2);
        const i0 = Math.floor(idx);
        const f = idx - i0;
        const p = new THREE.Vector3().lerpVectors(a.pts[i0], a.pts[i0 + 1], f);
        a.part.position.copy(p);
        const tan = a.pts[i0 + 1].clone().sub(a.pts[i0]).normalize();
        if (a.vArrow) {
          a.vArrow.position.copy(p);
          a.vArrow.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tan);
        }
        const fVec = new THREE.Vector3().crossVectors(tan, new THREE.Vector3(0, 1, 0));
        if (a.isSelector) {
          const showF = Math.abs(a.netZ) > 0.12;
          a.fArrow.visible = showF;
          if (showF) {
            a.fArrow.position.copy(p);
            a.fArrow.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, a.netZ >= 0 ? 1 : -1));
            a.fArrow.scale.setScalar(Math.min(1.3, 0.4 + Math.abs(a.netZ) * 0.22));
          }
        } else if (fVec.lengthSq() > 1e-4) {
          fVec.normalize();
          a.fArrow.position.copy(p);
          a.fArrow.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), fVec);
          a.fArrow.visible = true;
        } else {
          a.fArrow.visible = false;
        }
      } else if (a.kind === "motor_cc") {
        const spd = 0.55 * s.current1 * (s.bField / 1.5);
        a.rotor.rotation.z = -t * spd;
        const rev = Math.cos(a.rotor.rotation.z) >= 0 ? 1 : -1;
        const effSgn = (s.current1 >= 0 ? 1 : -1) * rev;
        if (a.muArrow) {
          a.muArrow.visible = Math.abs(s.current1) > 0.05;
          a.muArrow.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, effSgn, 0));
        }
        if (a.muLbl) {
          a.muLbl.visible = Math.abs(s.current1) > 0.05;
          a.muLbl.position.y = 1.55 * effSgn;
        }
        if (a.armatureBeads && Math.abs(s.current1) > 0.05) {
          a.armatureBeads.forEach((ab) => {
            ab.phase = (ab.phase + dt * 0.65 * effSgn + 1) % 1;
            const u = ab.phase * 4;
            const seg = Math.min(3, Math.floor(u));
            ab.mesh.position.lerpVectors(a.coilPts[seg], a.coilPts[(seg + 1) % 4], u - seg);
          });
        }
      } else if (a.kind === "galvanometro" && a.armatureBeads && Math.abs(s.current1) > 0.05) {
        a.armatureBeads.forEach((ab) => {
          ab.phase = (ab.phase + dt * 0.5 * (s.current1 >= 0 ? 1 : -1) + 1) % 1;
          const u = ab.phase * 4;
          const seg = Math.min(3, Math.floor(u));
          ab.mesh.position.lerpVectors(a.coilPts[seg], a.coilPts[(seg + 1) % 4], u - seg);
        });
      }
    },

    drawPlot(canvas, s, t) {
      if (s.mode === "helmholtz") {
        let yMin = -0.3, yMax = 0.5;
        const xs = [];
        for (let i = 0; i <= 120; i++) {
          const z = -3.2 + (6.4 * i) / 120;
          const h = this._helmB(z, s);
          xs.push({ z, ...h });
          yMin = Math.min(yMin, h.c1, h.c2, h.total);
          yMax = Math.max(yMax, h.c1, h.c2, h.total);
        }
        yMin = Math.floor(yMin * 1.15 * 2) / 2;
        yMax = Math.ceil(yMax * 1.15 * 2) / 2;
        const { ctx, T, toX, toY } = setupPlot(canvas, -3.2, 3.2, yMin, yMax, {
          title: `Perfil Axial B(z) — d/a = ${s.helmRatio.toFixed(1)}`,
          xLabel: "z [m]",
          yLabel: "B(z) norm"
        });
        const drawCurve = (pick, col, dash) => {
          ctx.strokeStyle = col;
          ctx.lineWidth = dash.length ? 1.8 : 3;
          ctx.setLineDash(dash);
          ctx.beginPath();
          xs.forEach((pt, idx) => {
            const v = pick(pt);
            if (idx === 0) ctx.moveTo(toX(pt.z), toY(v));
            else ctx.lineTo(toX(pt.z), toY(v));
          });
          ctx.stroke();
          ctx.setLineDash([]);
        };
        drawCurve((p) => p.c1, T.amber, [5, 4]);
        drawCurve((p) => p.c2, T.blue, [5, 4]);
        drawCurve((p) => p.total, T.teal, []);
        ctx.font = "600 11.5px Inter, sans-serif";
        ctx.fillStyle = T.teal;
        ctx.fillText("B_tot", toX(-3.0), toY(yMax * 0.85));
        ctx.fillStyle = T.amber;
        ctx.fillText("B₁", toX(-2.1), toY(yMax * 0.85));
        ctx.fillStyle = T.blue;
        ctx.fillText("B₂", toX(-1.6), toY(yMax * 0.85));
      } else if (s.mode === "motor_cc") {
        const { ctx, T, toX, toY } = setupPlot(canvas, 0, 360, -1.1, 1.1, {
          title: "Torque Motor CC (Rectificado por Conmutador)",
          xLabel: "θ [°] (0° = plano XZ)",
          yLabel: "τ norm"
        });
        ctx.strokeStyle = T.teal;
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let d = 0; d <= 360; d += 4) {
          const v = Math.abs(Math.cos((d * Math.PI) / 180));
          if (d === 0) ctx.moveTo(toX(d), toY(v));
          else ctx.lineTo(toX(d), toY(v));
        }
        ctx.stroke();
        const thDeg = ((((t || 0) * 0.55 * s.current1 * (s.bField / 1.5)) * 180 / Math.PI) % 360 + 360) % 360;
        const tauV = Math.abs(Math.cos((thDeg * Math.PI) / 180));
        ctx.fillStyle = T.amber;
        ctx.beginPath();
        ctx.arc(toX(thDeg), toY(tauV), 5.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (s.mode === "galvanometro") {
        const { ctx, T, toX, toY } = setupPlot(canvas, -8, 8, -72, 72, {
          title: "Galvanómetro D'Arsonval: Deflexión Lineal θ = (NAB/κ)·I",
          xLabel: "Corriente I [A]",
          yLabel: "θ [°]"
        });
        const kB = s.bField / 1.5;
        ctx.strokeStyle = T.teal;
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let iVal = -8; iVal <= 8; iVal += 0.4) {
          const deg = Math.max(-66, Math.min(66, ((iVal * kB) / 8) * 1.1 * (180 / Math.PI)));
          if (iVal === -8) ctx.moveTo(toX(iVal), toY(deg));
          else ctx.lineTo(toX(iVal), toY(deg));
        }
        ctx.stroke();
        const curDeg = Math.max(-66, Math.min(66, ((s.current1 * kB) / 8) * 1.1 * (180 / Math.PI)));
        ctx.fillStyle = T.amber;
        ctx.beginPath();
        ctx.arc(toX(s.current1), toY(curDeg), 5.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (s.mode === "lorentz" && s.lorentzRegime === "selector") {
        const netZ = s.bField - s.eFieldV;
        const zEnd = (eVal) => (s.bField - eVal) * 0.24 * 4.84;
        const yBnd = Math.max(2.0, Math.ceil(Math.max(Math.abs(zEnd(-3)), Math.abs(zEnd(3))) * 1.15));
        const { ctx, T, toX, toY } = setupPlot(canvas, -3.0, 3.0, -yBnd, yBnd, {
          title: `Selector Velocidades (Cruce z = 0 en E = B = ${s.bField.toFixed(2)})`,
          xLabel: "E [kV/m]",
          yLabel: "Desvío z [m]"
        });
        ctx.strokeStyle = T.teal;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(toX(-3), toY(zEnd(-3)));
        ctx.lineTo(toX(3), toY(zEnd(3)));
        ctx.stroke();
        ctx.fillStyle = T.amber;
        ctx.beginPath();
        ctx.arc(toX(s.eFieldV), toY(netZ * 0.24 * 4.84), 5.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const isPar = s.mode === "paralelos";
        const kScale = isPar ? Math.abs(s.current1 * s.current2) * 0.08 : 0.85;
        const yMaxP = isPar ? Math.max(2.2, Math.ceil((kScale / 0.4) * 1.15)) : 2.4;
        const { ctx, T, toX, toY } = setupPlot(canvas, 0.4, 3.0, 0, yMaxP, {
          title: isPar ? "Fuerza entre Cables F/L ∝ I₁·I₂/d" : "Radio Ciclotrón R = mv / (qB)",
          xLabel: isPar ? "d [m]" : "B [T]",
          yLabel: isPar ? "F/L norm" : "R norm"
        });
        ctx.strokeStyle = T.teal;
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let x = 0.4; x <= 3.001; x += 0.04) {
          const y = kScale / x;
          if (x === 0.4) ctx.moveTo(toX(x), toY(y));
          else ctx.lineTo(toX(x), toY(y));
        }
        ctx.stroke();
        const curX = isPar ? 2.6 : Math.max(0.4, Math.min(3.0, s.bField));
        ctx.fillStyle = T.amber;
        ctx.beginPath();
        ctx.arc(toX(curX), toY(kScale / curX), 5.5, 0, Math.PI * 2);
        ctx.fill();
      }
    },

    getReadout(s) {
      if (s.mode === "helmholtz") {
        const b0 = this._helmB(0, s).total;
        return [
          { k: "Relación d / a", v: s.helmRatio.toFixed(1) + (Math.abs(s.helmRatio - 1) < 0.08 ? " (Óptimo Helmholtz)" : "") },
          { k: "B(0) en centro", v: b0.toFixed(2) + " u" },
          { k: "Condición Helmholtz", v: "d = a ⇒ d²B/dz²|₀ = 0" }
        ];
      }
      if (s.mode === "lorentz") {
        return [
          { k: "Fuerza de Lorentz", v: "F = q(E + v × B)" },
          { k: "Fuerza magnética", v: "Trabajo W_B = 0 (⊥ v)" },
          { k: "Selector velocidades", v: "Rectilíneo si v = E / B" }
        ];
      }
      if (s.mode === "paralelos") {
        const hasBoth = Math.abs(s.current1) > 0.05 && Math.abs(s.current2) > 0.05;
        const same = s.current1 * s.current2 >= 0;
        return [
          { k: "Régimen", v: !hasBoth ? "Sin fuerza (corriente nula)" : same ? "Atracción (igual sentido)" : "Repulsión (sentido opuesto)" },
          { k: "Fuerza por metro", v: "F/L = μ₀I₁I₂ / (2πd)" },
          { k: "Interacción", v: "Cables crean B₁ sobre I₂ y viceversa" }
        ];
      }
      return [
        { k: "Torque magnético", v: "τ = N·I·A·B·sen θ" },
        { k: "Motor CC vs Galv.", v: s.mode === "motor_cc" ? "Conmutador invierte I cada 180°" : "Resorte equilibra κθ = NIAB senθ" },
        { k: "Momento dipolar", v: "μ = N·I·A" }
      ];
    }
  };

  // =========================================================================
  // 4. CLASES VI–VIII: Rowland, Frontera B/H, Foucault Disco, RL, Imán y ∂D/∂t
  // =========================================================================
  EM.modules.circuitos_mag_foucault = {
    id: "circuitos_mag_foucault",
    groupName: "Parcial 1 / Parcial 2",
    title: "Rowland, Frontera B/H, Foucault Disco, RL y ∂D/∂t",
    subtitle: "Entrehierro (B vs H) · tanα₁/tanα₂ = μr₁/μr₂ · Frenado Foucault · Imán/Bobina · Paradoja Ampere-Maxwell",
    camera: [5.8, 4.2, 6.2],
    state: {
      mode: "rowland", // rowland | frontera_b | foucault_disco | iman_bobina | inductancia_rl | desplazamiento
      excSource: "bobina", // bobina | iman
      discType: "solido", // solido | ranurado
      muRel: 500,
      gapMm: 5,
      currAmp: 4.0,
      alphaDeg: 80,
      ampSurf: "P2" // P1 | P2
    },
    controls: [
      {
        type: "select",
        key: "mode",
        label: "Fenómeno (Clases VI–VIII)",
        options: [
          { value: "rowland", text: "Clase VII: Anillo de Rowland y Entrehierro h" },
          { value: "frontera_b", text: "Clase VII: Frontera Magnética B/H (μr₁ vs μr₂)" },
          { value: "foucault_disco", text: "Clase VI: Frenado Magnético (Foucault en Disco)" },
          { value: "iman_bobina", text: "Clase VI: Imán Móvil + FEM No Conservativa" },
          { value: "inductancia_rl", text: "Clase VIII: Inductancia Mutua M y Circuito RL" },
          { value: "desplazamiento", text: "Clase VIII: Corriente Desplazamiento (P₁ vs P₂)" }
        ]
      },
      {
        type: "segmented",
        key: "excSource",
        label: "Fuente (Anillo de Rowland)",
        visibleWhen: (s) => s.mode === "rowland",
        options: [
          { value: "bobina", text: "Bobina N·I" },
          { value: "iman", text: "Imán Permanente" }
        ]
      },
      {
        type: "segmented",
        key: "discType",
        label: "Estructura del disco metálico",
        visibleWhen: (s) => s.mode === "foucault_disco",
        options: [
          { value: "solido", text: "Sólido (frena por Foucault)" },
          { value: "ranurado", text: "Ranurado (corta lazos)" }
        ]
      },
      {
        type: "segmented",
        key: "ampSurf",
        label: "Superficie Amperiana",
        visibleWhen: (s) => s.mode === "desplazamiento",
        options: [
          { value: "P2", text: "Bolsa P₂ (entre placas)" },
          { value: "P1", text: "Plana P₁ (en cable)" }
        ]
      },
      { type: "range", key: "gapMm", label: "Ancho entrehierro h (Rowland)", min: 0, max: 15, step: 1, unit: " mm", visibleWhen: (s) => s.mode === "rowland" },
      { type: "range", key: "muRel", label: "Permeabilidad relativa μr", min: 25, max: 1500, step: 25, unit: "", visibleWhen: (s) => s.mode === "rowland" || s.mode === "frontera_b" },
      { type: "range", key: "currAmp", label: "Corriente I / Velocidad rotación", min: 1, max: 8, step: 0.5, unit: "", visibleWhen: (s) => s.mode !== "frontera_b" && !(s.mode === "rowland" && s.excSource === "iman") },
      { type: "range", key: "alphaDeg", label: "Ángulo en hierro α₂ (Frontera B/H)", min: 2, max: 86, step: 2, unit: "°", visibleWhen: (s) => s.mode === "frontera_b" }
    ],
    formulaHtml:
      "<b>Circuito Magnético:</b> N·I = ∮ H·dl = Φ·(R<sub>fe</sub> + R<sub>aire</sub>) &nbsp;|&nbsp; " +
      "<b>Imán + entrehierro:</b> H<sub>int</sub> opuesto a B<br/>" +
      "<b>Frontera:</b> B<sub>n1</sub>=B<sub>n2</sub>, H<sub>t1</sub>=H<sub>t2</sub> ⇒ <b>tanα₁/tanα₂ = μ<sub>r1</sub>/μ<sub>r2</sub></b> &nbsp;|&nbsp; " +
      "<b>Ampere-Maxwell:</b> ∮ B·dl = μ₀(I<sub>c</sub> + dΦ<sub>D</sub>/dt)",
    biblioHtml:
      "<b>Cátedra FEM (UHI):</b> Clases VI–VIII (Foucault, Circuitos Magnéticos de Rowland, Inductancia y Corriente de Desplazamiento).<br/>" +
      "<b>Bibliografía:</b> Young &amp; Freedman (Sears-Zemansky), Caps. 29–30 · D. K. Cheng, Caps. 6–7.",
    examNote:
      "Clases VII–VIII: En un imán permanente con entrehierro (∮ H·dl = 0), H adentro del imán apunta en sentido CONTRARIO a M y B. En el capacitor cargándose, la superficie bolsa P₂ no corta corriente I_c pero sí flujo D creciente (I_desplazamiento).",

    build(group, s) {
      s._anim = null;

      if (s.mode === "rowland") {
        const R = 1.9;
        const tubeR = 0.44;
        const gapAngle = s.gapMm > 0 ? Math.max(0.22, (s.gapMm / 15) * 0.62) : 0;
        const arcLen = Math.PI * 2 - gapAngle;

        // Shared optical/magnetic bench & 3 flush support cradles (topY matches bottom tangent of core)
        group.add(H.makeBenchBase(5.2, 5.2, -1.45));
        for (let k = 0; k < 3; k++) {
          const ang = Math.PI * 0.42 + (k / 3) * Math.PI * 1.48;
          const ped = H.makeLabPedestal(0.24, -tubeR - 0.01, -1.45);
          ped.position.set(Math.cos(ang) * R, 0, Math.sin(ang) * R);
          group.add(ped);
        }

        // Solid machined laminated ferromagnetic core (or two-pole permanent magnet: N at -gapAngle/2 -> S at +gapAngle/2 so B crosses gap CW)
        if (s.excSource === "iman") {
          const halfArc = arcLen * 0.5;
          const sHalf = new THREE.Mesh(
            new THREE.TorusGeometry(R, tubeR, 26, 36, halfArc),
            new THREE.MeshStandardMaterial({ color: 0x2563eb, metalness: 0.48, roughness: 0.28 })
          );
          sHalf.rotation.x = Math.PI / 2;
          sHalf.rotation.z = gapAngle / 2;
          const nHalf = new THREE.Mesh(
            new THREE.TorusGeometry(R, tubeR, 26, 36, halfArc),
            new THREE.MeshStandardMaterial({ color: 0xdc2626, metalness: 0.48, roughness: 0.28 })
          );
          nHalf.rotation.x = Math.PI / 2;
          nHalf.rotation.z = gapAngle / 2 + halfArc;
          group.add(nHalf, sHalf);
        } else {
          const core = new THREE.Mesh(
            new THREE.TorusGeometry(R, tubeR, 26, 64, arcLen),
            new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.74, roughness: 0.28 })
          );
          core.rotation.x = Math.PI / 2;
          core.rotation.z = gapAngle / 2;
          group.add(core);
        }

        // Exact flush end-cap seals + beveled collar trim on both cut faces (+Math.sin sign matches TorusGeometry!)
        if (gapAngle > 0.01) {
          [-gapAngle / 2, gapAngle / 2].forEach((aEnd, idx) => {
            const capMat = new THREE.MeshStandardMaterial({
              color: s.excSource === "iman" ? (idx === 0 ? 0xdc2626 : 0x2563eb) : 0x94a3b8,
              metalness: 0.65,
              roughness: 0.26,
              side: THREE.DoubleSide
            });
            const cx = Math.cos(aEnd) * R;
            const cz = Math.sin(aEnd) * R;
            const cap = new THREE.Mesh(new THREE.CircleGeometry(tubeR, 28), capMat);
            cap.position.set(cx, 0, cz);
            cap.rotation.y = -aEnd;
            const rim = new THREE.Mesh(
              new THREE.TorusGeometry(tubeR, 0.022, 10, 28),
              new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.85, roughness: 0.2 })
            );
            rim.position.set(cx, 0, cz);
            rim.rotation.y = -aEnd;
            group.add(cap, rim);
          });
          if (s.excSource === "iman") {
            group.add(H.makeLabel("N", new THREE.Vector3(Math.cos(-gapAngle / 2) * (R + 0.56), 0.35, Math.sin(-gapAngle / 2) * (R + 0.56)), { color: "#fca5a5", scale: 0.76 }));
            group.add(H.makeLabel("S", new THREE.Vector3(Math.cos(gapAngle / 2) * (R + 0.56), 0.35, Math.sin(gapAngle / 2) * (R + 0.56)), { color: "#93c5fd", scale: 0.76 }));
          }
        }

        // Real continuous copper helical winding + terminal leads to brass deck posts
        let helixPts = [];
        if (s.excSource === "bobina") {
          const turns = 13;
          const uStart = Math.PI * 0.64;
          const uEnd = Math.PI * 1.36;
          const nPts = 260;
          const wireR = tubeR + 0.055;
          for (let i = 0; i <= nPts; i++) {
            const frac = i / nPts;
            const u = uStart + (uEnd - uStart) * frac;
            const phi = turns * Math.PI * 2 * frac;
            const rRad = R + wireR * Math.cos(phi);
            helixPts.push(new THREE.Vector3(rRad * Math.cos(u), wireR * Math.sin(phi), rRad * Math.sin(u)));
          }
          group.add(H.makeTube(helixPts, 0.028, 0xf59e0b, 0.98, false, { metalness: 0.82, roughness: 0.2 }));
          [helixPts[0], helixPts[helixPts.length - 1]].forEach((endPt) => {
            const postPos = new THREE.Vector3(endPt.x * 1.06, -1.41, endPt.z * 1.06);
            group.add(
              H.makeTube([endPt, new THREE.Vector3(endPt.x * 1.06, endPt.y, endPt.z * 1.06), postPos], 0.024, 0xf59e0b),
              H.makeTerminalPost(postPos, 0xfbbf24, 0.05, 0.14)
            );
          });
          group.add(H.makeLabel("Bobina N·I (fmm)", new THREE.Vector3(-2.15, 1.15, -0.3), { color: "#fde047" }));
        } else {
          group.add(H.makeLabel("Imán Permanente (M horaria)", new THREE.Vector3(-2.05, 1.15, -0.3), { color: "#fca5a5" }));
        }

        // Sleek external top flux streamline ring + tangent B arrows riding cleanly on top ridge (y = +0.62)
        const excAmp = s.excSource === "iman" ? 4.0 : s.currAmp;
        const bHeightY = tubeR + 0.18;
        const bRing = makeCircleLoop(R, 0x38bdf8, "y", 0.55);
        bRing.position.y = bHeightY;
        group.add(bRing);
        const bLen = 0.36 + 0.065 * excAmp;
        for (let i = 0; i < 6; i++) {
          const ang = Math.PI * 0.22 + (i / 6) * Math.PI * 2;
          const pos = new THREE.Vector3(Math.cos(ang) * R, bHeightY, Math.sin(ang) * R);
          const tan = new THREE.Vector3(-Math.sin(ang), 0, Math.cos(ang));
          safeArrow(group, pos, tan, bLen, 0x38bdf8, 0.026, 0.15, 0.065);
        }

        // Bright emerald H vectors spanning straight across the open air gap + clean top callout
        let hGapArrow = null;
        if (s.gapMm > 0) {
          const p0 = new THREE.Vector3(Math.cos(-gapAngle * 0.42) * R, 0, Math.sin(-gapAngle * 0.42) * R);
          const p1 = new THREE.Vector3(Math.cos(gapAngle * 0.42) * R, 0, Math.sin(gapAngle * 0.42) * R);
          const gapVec = p1.clone().sub(p0);
          hGapArrow = safeArrow(group, p0, gapVec, Math.max(0.25, gapVec.length()), 0x34d399, 0.036, 0.17, 0.078);
          [0.24, 0.48].forEach((dy) => {
            safeArrow(group, p0.clone().add(new THREE.Vector3(0, dy, 0)), gapVec, Math.max(0.25, gapVec.length()), 0x34d399, 0.024, 0.13, 0.056);
          });
          group.add(H.makeLabel(`Entrehierro h=${s.gapMm} mm: H salta`, new THREE.Vector3(R + 0.72, 1.05, 0.55), { color: "#6ee7b7", scale: 0.84 }));
        }

        // At z = +R (ang = +pi/2), B goes toward (-1, 0, 0). In bobina H || B (-1,0,0); in iman H_int opposes B (+1,0,0), and vanishes at gapMm=0.
        const showHCore = !(s.excSource === "iman" && s.gapMm === 0);
        const hCoreDir = s.excSource === "iman" ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(-1, 0, 0);
        const hCoreLen = s.excSource === "iman" ? 0.85 : 0.42;
        const hCoreOrigX = s.excSource === "iman" ? -0.42 : 0.42;
        const hCoreArrow = showHCore ? safeArrow(group, new THREE.Vector3(hCoreOrigX, 0.2, R + tubeR + 0.14), hCoreDir, hCoreLen, 0xf472b6, 0.032, 0.16, 0.07) : null;
        group.add(
          H.makeLabel(
            s.excSource === "iman"
              ? (s.gapMm === 0 ? "h = 0 ⇒ H_int = 0 (anillo cerrado)" : "H_int OPUESTO a B y M")
              : "H_hierro = B/(μ₀μr) pequeño (∥ B)",
            new THREE.Vector3(0.1, -0.95, R + 0.5),
            { color: "#f472b6", scale: 0.82 }
          )
        );

        const fluxBeads = [];
        for (let i = 0; i < 12; i++) {
          const fb = H.makeSphere(0.058, 0x38bdf8, 0.96, 0.65);
          group.add(fb);
          fluxBeads.push({ mesh: fb, phase: i / 12 });
        }

        const coilBeads = [];
        if (s.excSource === "bobina" && helixPts.length > 2) {
          for (let i = 0; i < 10; i++) {
            const cb = H.makeSphere(0.055, 0xfacc15, 0.96, 0.65);
            group.add(cb);
            coilBeads.push({ mesh: cb, phase: i / 10 });
          }
        }
        s._anim = { kind: "rowland", R, tubeR, bHeightY, helixPts, fluxBeads, coilBeads, hGapArrow, hCoreArrow };
      } else if (s.mode === "frontera_b") {
        // Flush interface at y=0 (air [0,2], iron [-2,0]) seated on machined base
        const gA = new THREE.BoxGeometry(5.0, 2.0, 2.5);
        const air = new THREE.Mesh(
          gA,
          new THREE.MeshStandardMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.09, roughness: 0.18, depthWrite: false })
        );
        air.position.y = 1.0;
        H.addEdges(air, 0x38bdf8, 0.45);
        const gI = new THREE.BoxGeometry(5.0, 2.0, 2.5);
        const iron = new THREE.Mesh(
          gI,
          new THREE.MeshStandardMaterial({ color: 0x64748b, transparent: true, opacity: 0.34, metalness: 0.55, roughness: 0.28, depthWrite: false })
        );
        iron.position.y = -1.0;
        H.addEdges(iron, 0xcbd5e1, 0.55);
        const iface = new THREE.Mesh(
          new THREE.PlaneGeometry(5.0, 2.5),
          new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false })
        );
        iface.rotation.x = -Math.PI / 2;
        group.add(H.makeBenchBase(5.6, 3.1, -2.04), air, iron, iface);

        const nLn = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, -2.05, 0), new THREE.Vector3(0, 2.05, 0)]),
          new THREE.LineDashedMaterial({ color: 0xcbd5e1, dashSize: 0.12, gapSize: 0.08 })
        );
        nLn.computeLineDistances();
        group.add(nLn);

        const a2 = (s.alphaDeg * Math.PI) / 180;
        const a1 = Math.atan((1 / s.muRel) * Math.tan(a2));
        const dir2 = new THREE.Vector3(Math.sin(a2), Math.cos(a2), 0).normalize();
        const dir1 = new THREE.Vector3(Math.sin(a1), Math.cos(a1), 0).normalize();

        // Angle arcs alpha1 & alpha2
        const addAng = (toA, upSide, col) => {
          const pts = [];
          for (let i = 0; i <= 14; i++) {
            const ang = (toA * i) / 14;
            pts.push(new THREE.Vector3(upSide ? Math.sin(ang) * 0.72 : -Math.sin(ang) * 0.72, upSide ? Math.cos(ang) * 0.72 : -Math.cos(ang) * 0.72, 0.03));
          }
          group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: col })));
        };
        if (a1 > 0.02) addAng(a1, true, 0x34d399);
        if (a2 > 0.05) addAng(a2, false, 0xfacc15);

        const tracers = [];
        [-1.1, 0, 1.1].forEach((xOff, idx) => {
          const hit = new THREE.Vector3(xOff, 0, 0);
          const start2 = hit.clone().addScaledVector(dir2, -1.95);
          const end1 = hit.clone().addScaledVector(dir1, 1.95);
          safeArrow(group, start2, dir2, 1.95, 0xfacc15, 0.032, 0.18, 0.08);
          safeArrow(group, hit, dir1, 1.95, 0x34d399, 0.032, 0.18, 0.08);
          // Interface junction glow ring
          const ring = new THREE.Mesh(
            new THREE.RingGeometry(0.06, 0.11, 20),
            new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.75, side: THREE.DoubleSide })
          );
          ring.rotation.x = -Math.PI / 2;
          ring.position.set(xOff, 0.015, 0);
          group.add(ring);
          for (let k = 0; k < 2; k++) {
            const tb = H.makeSphere(0.085, 0x38bdf8, 0.96, 0.5);
            group.add(tb);
            tracers.push({ mesh: tb, start2, hit, end1, phase: (k * 0.5 + idx * 0.18) % 1 });
          }
        });

        // Distinct B_n and H_t continuity vectors right on center border
        safeArrow(group, new THREE.Vector3(-2.15, 0.05, 0.55), new THREE.Vector3(0, 1, 0), 0.75, 0x38bdf8, 0.026, 0.14, 0.065);
        safeArrow(group, new THREE.Vector3(-2.15, -0.78, 0.55), new THREE.Vector3(0, 1, 0), 0.75, 0x38bdf8, 0.026, 0.14, 0.065);
        group.add(H.makeLabel("B₁⊥ = B₂⊥", new THREE.Vector3(-2.15, 0.98, 0.55), { color: "#7dd3fc", scale: 0.74 }));

        group.add(H.makeLabel(`Aire (μr₁ = 1) · α₁ = ${((a1 * 180) / Math.PI).toFixed(2)}° (casi ⊥)`, new THREE.Vector3(0.4, 2.25, 0), { color: "#6ee7b7" }));
        group.add(H.makeLabel(`Hierro (μr₂ = ${s.muRel}) · α₂ = ${s.alphaDeg}°`, new THREE.Vector3(-1.35, -1.78, 0), { color: "#fde047" }));
        s._anim = { kind: "frontera_b", tracers };
      } else if (s.mode === "foucault_disco") {
        // Real slotted copper sectors with genuine open air slots when discType === "ranurado" + bench + axle + C-yoke
        group.add(H.makeBenchBase(6.2, 3.6, -1.42));
        const discGrp = new THREE.Group();
        const isSlotted = s.discType === "ranurado";
        const cuMat = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.78, roughness: 0.22 });
        if (!isSlotted) {
          discGrp.add(new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 0.12, 48), cuMat));
          for (let k = 0; k < 8; k++) {
            const ang = (k / 8) * Math.PI * 2;
            const spoke = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.13, 0.03), new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.42 }));
            spoke.position.set(Math.cos(ang) * 1.12, 0, Math.sin(ang) * 1.12);
            spoke.rotation.y = -ang;
            discGrp.add(spoke);
          }
        } else {
          // Inner brass hub + 8 physically separated copper sectors leaving real radial slots!
          discGrp.add(new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.14, 24), cuMat));
          const secAngle = (Math.PI * 2) / 8;
          for (let k = 0; k < 8; k++) {
            const seg = new THREE.Mesh(
              new THREE.CylinderGeometry(2.1, 2.1, 0.12, 10, 1, false, k * secAngle + 0.06, secAngle - 0.12),
              cuMat
            );
            discGrp.add(seg);
          }
        }
        group.add(discGrp);

        // Central axle, bearing collar & pedestal connected down to bench + yoke column
        const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1.4, 16), new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.2 }));
        axle.position.y = -0.65;
        const base = H.makeLabPedestal(0.58, -1.24, -1.42);
        const yokeCol = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.88, 0.72), new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.3 }));
        yokeCol.position.set(2.38, -0.98, 0);
        group.add(axle, base, yokeCol);

        // N-S poles joined by side steel C-yoke with CAD edge highlights
        const poleN = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.42, 1.05), new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.32, metalness: 0.35 }));
        poleN.position.set(1.4, 0.48, 0);
        const poleS = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.42, 1.05), new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.32, metalness: 0.35 }));
        poleS.position.set(1.4, -0.48, 0);
        const yokeMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.72, roughness: 0.3 });
        const yokeBack = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.38, 0.75), yokeMat);
        yokeBack.position.set(2.42, 0, 0);
        const yokeT = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.25, 0.75), yokeMat);
        yokeT.position.set(2.15, 0.56, 0);
        const yokeB = yokeT.clone();
        yokeB.position.y = -0.56;
        H.addEdges(poleN, 0xfca5a5, 0.45);
        H.addEdges(poleS, 0x93c5fd, 0.45);
        group.add(poleN, poleS, yokeBack, yokeT, yokeB);

        // Volumetric glowing eddy-current tubes
        const eddyMat = new THREE.MeshStandardMaterial({
          color: isSlotted ? 0x64748b : 0x34d399,
          emissive: isSlotted ? 0x000000 : 0x10b981,
          emissiveIntensity: isSlotted ? 0 : 0.45,
          transparent: true,
          opacity: isSlotted ? 0.3 : 0.92,
          roughness: 0.25
        });
        const eddy1 = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.03, 10, 32), eddyMat);
        eddy1.rotation.x = Math.PI / 2;
        eddy1.position.set(1.25, 0.11, -0.55);
        const eddy2 = eddy1.clone();
        eddy2.position.set(1.25, 0.11, 0.55);
        group.add(eddy1, eddy2);

        const eddyBeads = [];
        if (!isSlotted) {
          for (let k = 0; k < 4; k++) {
            const b1 = H.makeSphere(0.062, 0x34d399, 0.96, 0.45);
            const b2 = H.makeSphere(0.062, 0x34d399, 0.96, 0.45);
            group.add(b1, b2);
            eddyBeads.push({ mesh: b1, cx: 1.25, cz: -0.55, r: 0.45, sense: 1, phase: k / 4 });
            eddyBeads.push({ mesh: b2, cx: 1.25, cz: 0.55, r: 0.45, sense: -1, phase: k / 4 });
          }
        }

        safeArrow(group, new THREE.Vector3(-1.4, 0.25, 1.0), new THREE.Vector3(1.0, 0, 1.4), 1.1, 0x38bdf8, 0.032, 0.16, 0.075);
        let brakeArrow = null;
        if (!isSlotted) {
          brakeArrow = safeArrow(group, new THREE.Vector3(1.4, 0.22, -0.45), new THREE.Vector3(0, 0, 1), 0.95, 0xf87171, 0.036, 0.18, 0.085);
        }

        group.add(H.makeLabel(isSlotted ? "Disco ranurado (gira libre)" : "Disco sólido girando ω", new THREE.Vector3(-1.55, 1.25, 0), { color: "#7dd3fc" }));
        group.add(H.makeLabel(isSlotted ? "Ranuras cortan Foucault (τ ≈ 0)" : "Polos N–S + Remolinos Foucault", new THREE.Vector3(1.35, 1.25, 0), { color: isSlotted ? "#fde68a" : "#6ee7b7" }));
        if (!isSlotted) group.add(H.makeLabel("τ_freno opuesto al giro (Lenz)", new THREE.Vector3(1.3, -1.2, 0), { color: "#fca5a5" }));
        s._anim = { kind: "disco", discGrp, eddy1, eddy2, eddyBeads, brakeArrow, isSlotted };
      } else if (s.mode === "iman_bobina") {
        group.add(H.makeBenchBase(6.2, 2.8, -1.82));
        const coil = H.makeCoil(1.05, 1.9, 9, 0.06, 0xf59e0b, "x");
        coil.position.x = 0.85;
        // Translucent acrylic guide sleeve + stanchions + socketed indicator lamp
        const sleeve = new THREE.Mesh(
          new THREE.CylinderGeometry(0.96, 0.96, 2.0, 28, 1, true),
          new THREE.MeshStandardMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.12, roughness: 0.16, side: THREE.DoubleSide, depthWrite: false })
        );
        sleeve.rotation.z = Math.PI / 2;
        sleeve.position.x = 0.85;
        [-0.08, 1.78].forEach((sx) => {
          const st = H.makeLabPedestal(0.18, -0.96, -1.82);
          st.position.x = sx;
          group.add(st);
        });
        const femLampMat = new THREE.MeshStandardMaterial({ color: 0x34d399, emissive: 0x10b981, emissiveIntensity: 0.35, roughness: 0.2 });
        const femLamp = new THREE.Mesh(new THREE.SphereGeometry(0.18, 18, 14), femLampMat);
        femLamp.position.set(0.85, -1.48, 0);
        const lampBase = H.makeLabPedestal(0.24, -1.62, -1.82);
        lampBase.position.x = 0.85;
        const tpL = H.makeTerminalPost(new THREE.Vector3(0.66, -1.55, 0), 0xf59e0b, 0.045, 0.11);
        const tpR = H.makeTerminalPost(new THREE.Vector3(1.04, -1.55, 0), 0xf59e0b, 0.045, 0.11);
        group.add(
          coil, sleeve, femLamp, lampBase, tpL, tpR,
          H.makeTube([new THREE.Vector3(-0.10, 1.05, 0), new THREE.Vector3(-0.10, -1.2, 0.55), new THREE.Vector3(0.66, -1.52, 0)], 0.028, 0xf59e0b),
          H.makeTube([new THREE.Vector3(1.80, 1.05, 0), new THREE.Vector3(1.80, -1.2, 0.55), new THREE.Vector3(1.04, -1.52, 0)], 0.028, 0xf59e0b)
        );

        const magGrp = new THREE.Group();
        const north = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.52, 0.52), new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.3, metalness: 0.35 }));
        north.position.x = 0.55;
        const south = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.52, 0.52), new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.3, metalness: 0.35 }));
        south.position.x = -0.55;
        H.addEdges(north, 0xfca5a5, 0.45);
        H.addEdges(south, 0x93c5fd, 0.45);
        magGrp.add(north, south);
        magGrp.add(H.makeLabel("N", new THREE.Vector3(0.55, 0.55, 0), { color: "#fca5a5", scale: 0.75 }));
        magGrp.add(H.makeLabel("S", new THREE.Vector3(-0.55, 0.55, 0), { color: "#93c5fd", scale: 0.75 }));
        // Full 3D dipole flux loops with directional cones N -> S
        [-0.78, 0.78].forEach((yy) => {
          const pts = [];
          for (let k = 0; k <= 28; k++) {
            const ang = (k / 28) * Math.PI * 2;
            pts.push(new THREE.Vector3(1.55 * Math.cos(ang), Math.abs(Math.sin(ang)) * yy + (yy > 0 ? 0.12 : -0.12), 0));
          }
          magGrp.add(H.makeTube(pts, 0.02, 0x38bdf8, 0.45, true));
          safeArrow(magGrp, new THREE.Vector3(0.18, yy + (yy > 0 ? 0.12 : -0.12), 0), new THREE.Vector3(-1, 0, 0), 0.36, 0x38bdf8, 0.018, 0.13, 0.055);
        });
        group.add(magGrp);

        const indRing = makeCircleLoop(1.22, 0x34d399, "x", 0.9);
        indRing.position.x = 0.1;
        group.add(indRing);

        const coilBeads = [];
        for (let i = 0; i < 10; i++) {
          const cb = H.makeSphere(0.08, 0x34d399, 0.98, 0.5);
          group.add(cb);
          coilBeads.push({ mesh: cb, phase: i / 10 });
        }
        const bIndArrow = safeArrow(group, new THREE.Vector3(1.35, 0, 0), new THREE.Vector3(-1, 0, 0), 1.05, 0x34d399, 0.036, 0.18, 0.08);

        group.add(H.makeLabel("Imán móvil v(t)", new THREE.Vector3(-2.1, 1.5, 0), { color: "#fca5a5" }));
        group.add(H.makeLabel("FEM = −dΦ/dt (∮ E_nc·dl ≠ 0)", new THREE.Vector3(0.6, -2.02, 0), { color: "#6ee7b7" }));
        s._anim = { kind: "iman_bobina", magGrp, indRing, coilBeads, bIndArrow, femLampMat };
      } else if (s.mode === "inductancia_rl") {
        // Two coaxial coupled coils mounted on lab chassis + wired to primary source and ceramic resistor load R
        group.add(H.makeBenchBase(5.6, 2.8, -1.68));
        const pCoil = H.makeCoil(0.9, 1.5, 8, 0.055, 0xf59e0b, "x");
        pCoil.position.x = -1.25;
        const sCoil = H.makeCoil(0.75, 1.3, 6, 0.05, 0x38bdf8, "x");
        sCoil.position.x = 1.05;
        const res = H.makeResistor(0.78, 0.12, "x");
        res.position.set(1.05, -1.28, 0);
        const resMat = res.children[res.children.length - 1].material;
        const srcBox = new THREE.Mesh(
          new THREE.BoxGeometry(0.55, 0.52, 0.45),
          new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.55, roughness: 0.35 })
        );
        srcBox.position.set(-1.25, -1.28, 0);
        const srcBase = H.makeLabPedestal(0.28, -1.52, -1.68);
        srcBase.position.x = -1.25;
        const resBase = H.makeLabPedestal(0.26, -1.38, -1.68);
        resBase.position.x = 1.05;
        H.addEdges(srcBox, 0x64748b, 0.5);
        group.add(
          pCoil, sCoil, res, srcBox, srcBase, resBase,
          H.makeTerminalPost(new THREE.Vector3(-1.52, -1.28, 0), 0xf59e0b, 0.04, 0.1),
          H.makeTerminalPost(new THREE.Vector3(-0.98, -1.28, 0), 0xf59e0b, 0.04, 0.1),
          H.makeTerminalPost(new THREE.Vector3(0.66, -1.28, 0), 0x38bdf8, 0.04, 0.1),
          H.makeTerminalPost(new THREE.Vector3(1.44, -1.28, 0), 0x38bdf8, 0.04, 0.1),
          H.makeTube([new THREE.Vector3(-2.0, 0.9, 0), new THREE.Vector3(-2.0, -1.28, 0), new THREE.Vector3(-1.52, -1.28, 0)], 0.028, 0xf59e0b),
          H.makeTube([new THREE.Vector3(-0.5, 0.9, 0), new THREE.Vector3(-0.5, -1.28, 0), new THREE.Vector3(-0.98, -1.28, 0)], 0.028, 0xf59e0b),
          H.makeTube([new THREE.Vector3(0.4, 0.75, 0), new THREE.Vector3(0.4, -1.28, 0), new THREE.Vector3(0.66, -1.28, 0)], 0.028, 0x38bdf8),
          H.makeTube([new THREE.Vector3(1.7, 0.75, 0), new THREE.Vector3(1.7, -1.28, 0), new THREE.Vector3(1.44, -1.28, 0)], 0.028, 0x38bdf8)
        );

        const fluxLines = [];
        [-0.35, 0, 0.35].forEach((yy) => {
          const arr = safeArrow(group, new THREE.Vector3(-2.1, yy, 0), new THREE.Vector3(1, 0, 0), 4.0, 0x34d399, 0.024, 0.16, 0.07);
          if (arr) fluxLines.push(arr);
        });

        const pBeads = [], sBeads = [];
        for (let i = 0; i < 6; i++) {
          const pb = H.makeSphere(0.075, 0xfacc15, 0.98, 0.5);
          const sb = H.makeSphere(0.07, 0x38bdf8, 0.98, 0.5);
          group.add(pb, sb);
          pBeads.push({ mesh: pb, phase: i / 6 });
          sBeads.push({ mesh: sb, phase: i / 6 });
        }
        group.add(H.makeLabel("Bobina Primaria I₁", new THREE.Vector3(-1.3, 1.55, 0), { color: "#fde047" }));
        group.add(H.makeLabel("Secundaria + R (τ = L/R)", new THREE.Vector3(1.3, 1.55, 0), { color: "#7dd3fc" }));
        group.add(H.makeLabel("Flujo mutuo Φ₁₂ = M·I₁", new THREE.Vector3(0, -1.85, 0), { color: "#6ee7b7" }));
        s._anim = { kind: "rl", fluxLines, pBeads, sBeads, resMat };
      } else {
        group.add(H.makeBenchBase(6.4, 3.4, -2.36));
        const pLMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.65, roughness: 0.25 });
        const pRMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.65, roughness: 0.25 });
        const pL = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 0.08, 36), pLMat);
        pL.rotation.z = Math.PI / 2;
        pL.position.x = -0.65;
        const pR = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 0.08, 36), pRMat);
        pR.rotation.z = Math.PI / 2;
        pR.position.x = 0.65;
        [-0.65, 0.65].forEach((px) => {
          const st = H.makeLabPedestal(0.22, -1.28, -2.36);
          st.position.x = px;
          group.add(st);
        });
        const wL = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.2, 16), new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.78, roughness: 0.22 }));
        wL.rotation.z = Math.PI / 2;
        wL.position.x = -1.75;
        const wR = wL.clone();
        wR.position.x = 1.75;
        // External AC return wire closing loop underneath
        const extLoop = H.makeTube([new THREE.Vector3(-2.85, 0, 0), new THREE.Vector3(-2.85, -2.1, 0), new THREE.Vector3(2.85, -2.1, 0), new THREE.Vector3(2.85, 0, 0)], 0.032, 0xd97706);
        const acGen = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.28, 20), new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x1d4ed8, emissiveIntensity: 0.45 }));
        acGen.rotation.x = Math.PI / 2;
        acGen.position.set(0, -2.1, 0);
        const genBase = H.makeLabPedestal(0.28, -2.26, -2.36);
        H.addEdges(pL, 0xcbd5e1, 0.4);
        H.addEdges(pR, 0xcbd5e1, 0.4);
        group.add(pL, pR, wL, wR, extLoop, acGen, genBase);

        const ampGrp = new THREE.Group();
        ampGrp.position.x = -1.35;
        ampGrp.add(makeCircleLoop(1.65, 0xfacc15, "x", 0.95));
        for (let k = 0; k < 4; k++) {
          const ang = (k / 4) * Math.PI * 2;
          const pos = new THREE.Vector3(0, Math.cos(ang) * 1.65, Math.sin(ang) * 1.65);
          const tan = new THREE.Vector3(0, -Math.sin(ang), Math.cos(ang));
          safeArrow(ampGrp, pos, tan, 0.65, 0x38bdf8, 0.032, 0.16, 0.075);
        }
        group.add(ampGrp);

        if (s.ampSurf === "P1") {
          const discP1 = new THREE.Mesh(
            new THREE.CircleGeometry(1.62, 36),
            new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false })
          );
          discP1.rotation.y = Math.PI / 2;
          discP1.position.x = -1.35;
          group.add(discP1);
          group.add(H.makeLabel("Superficie P₁: corta I_conducción ≠ 0", new THREE.Vector3(-1.35, 2.0, 0), { color: "#7dd3fc" }));
        } else {
          const domeGeo = new THREE.SphereGeometry(1.62, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2);
          const dome = new THREE.Mesh(
            domeGeo,
            new THREE.MeshStandardMaterial({ color: 0x34d399, transparent: true, opacity: 0.22, roughness: 0.2, side: THREE.DoubleSide, depthWrite: false })
          );
          const domeWire = new THREE.Mesh(
            domeGeo,
            new THREE.MeshBasicMaterial({ color: 0x6ee7b7, transparent: true, opacity: 0.28, wireframe: true })
          );
          dome.rotation.z = -Math.PI / 2;
          dome.scale.set(1, 0.85, 1);
          dome.position.x = -1.35;
          domeWire.rotation.copy(dome.rotation);
          domeWire.scale.copy(dome.scale);
          domeWire.position.copy(dome.position);
          const gapRing = new THREE.Mesh(
            new THREE.TorusGeometry(1.3, 0.03, 10, 42),
            new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.82 })
          );
          gapRing.rotation.y = Math.PI / 2;
          gapRing.position.x = 0;
          group.add(dome, domeWire, gapRing);
          group.add(H.makeLabel("Bolsa P₂ (entre placas): I_c = 0, ∂D/∂t ≠ 0", new THREE.Vector3(0.4, 2.05, 0), { color: "#6ee7b7" }));
        }

        const wireBeads = [];
        for (let i = 0; i < 8; i++) {
          const wb = H.makeSphere(0.085, 0xfacc15, 0.98, 0.5);
          group.add(wb);
          wireBeads.push({ mesh: wb, phase: i / 8, side: i < 4 ? "L" : "R" });
        }
        const dispArrows = [];
        [-0.55, 0, 0.55].forEach((yy) => {
          const arr = safeArrow(group, new THREE.Vector3(-0.52, yy, 0), new THREE.Vector3(1, 0, 0), 1.04, 0x34d399, 0.026, 0.14, 0.065);
          if (arr) dispArrows.push(arr);
        });
        group.add(H.makeLabel("Corriente de Desplazamiento (∂D/∂t)", new THREE.Vector3(0.55, -1.65, 0), { color: "#6ee7b7", scale: 0.82 }));
        s._anim = { kind: "desplazamiento", ampGrp, wireBeads, dispArrows, pLMat, pRMat, colBlue: new THREE.Color(0x38bdf8), colRed: new THREE.Color(0xf87171) };
      }
    },

    update(dt, t, s) {
      const a = s._anim;
      if (!a) return;
      if (a.kind === "rowland") {
        const excAmp = s.excSource === "iman" ? 4.0 : s.currAmp;
        const phiRel = 1 / (1 + (s.gapMm * s.muRel) / 400);
        const spd = (0.14 + 0.18 * (excAmp / 4)) * (0.35 + 0.65 * phiRel);
        a.fluxBeads.forEach((b) => {
          b.phase = (b.phase + dt * spd) % 1;
          const ang = b.phase * Math.PI * 2;
          b.mesh.position.set(Math.cos(ang) * a.R, a.bHeightY, Math.sin(ang) * a.R);
          b.mesh.scale.setScalar(0.65 + 0.45 * phiRel);
        });
        if (a.helixPts && a.helixPts.length > 2) {
          const segs = a.helixPts.length - 1;
          a.coilBeads.forEach((cb) => {
            cb.phase = (cb.phase + dt * 0.28 * (s.currAmp / 4)) % 1;
            const fIdx = cb.phase * segs;
            const i0 = Math.floor(fIdx);
            const i1 = Math.min(segs, i0 + 1);
            cb.mesh.position.lerpVectors(a.helixPts[i0], a.helixPts[i1], fIdx - i0);
          });
        }
        const pulse = 0.92 + 0.1 * Math.sin(t * 4);
        if (a.hGapArrow) a.hGapArrow.scale.set(1, pulse, 1);
        if (a.hCoreArrow) a.hCoreArrow.scale.set(1, pulse, 1);
      } else if (a.kind === "frontera_b") {
        a.tracers.forEach((tb) => {
          tb.phase = (tb.phase + dt * 0.55) % 1;
          if (tb.phase < 0.5) {
            tb.mesh.position.lerpVectors(tb.start2, tb.hit, tb.phase * 2);
            tb.mesh.material.color.setHex(0xfacc15);
          } else {
            tb.mesh.position.lerpVectors(tb.hit, tb.end1, (tb.phase - 0.5) * 2);
            tb.mesh.material.color.setHex(0x34d399);
          }
        });
      } else if (a.kind === "disco") {
        const omega = s.currAmp * (a.isSlotted ? 1.25 : 0.55);
        a.discGrp.rotation.y += dt * omega;
        if (!a.isSlotted) {
          a.eddy1.scale.setScalar(0.92 + 0.08 * Math.sin(t * 7));
          a.eddy2.scale.setScalar(0.92 + 0.08 * Math.cos(t * 7));
          a.eddyBeads.forEach((eb) => {
            eb.phase = (eb.phase + dt * 0.75 * (s.currAmp / 4)) % 1;
            const ang = eb.phase * Math.PI * 2 * eb.sense;
            eb.mesh.position.set(eb.cx + Math.cos(ang) * eb.r, 0.11, eb.cz + Math.sin(ang) * eb.r);
          });
          if (a.brakeArrow) a.brakeArrow.scale.set(1, 0.8 + 0.25 * Math.abs(Math.sin(t * 5)), 1);
        }
      } else if (a.kind === "iman_bobina") {
        const w = 1.15 * (s.currAmp / 4);
        const x = -1.6 + 1.15 * Math.sin(t * w);
        const vel = Math.cos(t * w);
        a.magGrp.position.x = x;
        const speed = Math.abs(vel);
        a.indRing.material.opacity = 0.2 + 0.78 * speed;
        if (a.femLampMat) a.femLampMat.emissiveIntensity = 0.12 + 1.35 * speed;
        a.coilBeads.forEach((cb) => {
          cb.phase = (cb.phase - dt * 0.55 * vel * (s.currAmp / 4) + 1) % 1;
          const xCoil = 0.85 + (cb.phase - 0.5) * 1.9;
          const ang = cb.phase * 9 * Math.PI * 2;
          cb.mesh.position.set(xCoil, Math.cos(ang) * 1.06, Math.sin(ang) * 1.06);
          cb.mesh.scale.setScalar(0.55 + 0.65 * speed);
        });
        if (a.bIndArrow) {
          a.bIndArrow.visible = speed > 0.08;
          a.bIndArrow.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(vel >= 0 ? -1 : 1, 0, 0));
          a.bIndArrow.scale.set(1, 0.35 + 0.85 * speed, 1);
        }
      } else if (a.kind === "rl") {
        const uCycle = (t * 0.9) % 5;
        const iNorm = 1 - Math.exp(-uCycle);
        const ampScale = (0.3 + 0.7 * iNorm) * (s.currAmp / 4);
        const syFlux = Math.max(0.15, iNorm * (s.currAmp / 4));
        a.fluxLines.forEach((arr) => {
          arr.position.x = -0.1 - 2.0 * syFlux;
          arr.scale.set(1, syFlux, 1);
        });
        a.pBeads.forEach((pb) => {
          pb.phase = (pb.phase + dt * (0.25 + 0.55 * ampScale)) % 1;
          const ang = pb.phase * 8 * Math.PI * 2;
          pb.mesh.position.set(-1.25 + (pb.phase - 0.5) * 1.5, Math.cos(ang) * 0.9, Math.sin(ang) * 0.9);
        });
        const diDt = Math.exp(-uCycle);
        a.sBeads.forEach((sb) => {
          sb.phase = (sb.phase - dt * (0.15 + 0.7 * diDt) + 1) % 1;
          const ang = sb.phase * 6 * Math.PI * 2;
          sb.mesh.position.set(1.05 + (sb.phase - 0.5) * 1.3, Math.cos(ang) * 0.75, Math.sin(ang) * 0.75);
          sb.mesh.scale.setScalar(0.55 + 0.65 * diDt);
        });
        a.resMat.emissive.setHex(0xf97316);
        a.resMat.emissiveIntensity = 0.08 + 0.72 * diDt;
      } else if (a.kind === "desplazamiento") {
        const w = 1.6 * (s.currAmp / 4);
        const curAC = Math.cos(t * w);
        const qCharge = Math.sin(t * w);
        const mag = Math.abs(curAC);
        const sgn = curAC >= 0 ? 1 : -1;
        a.ampGrp.rotation.x += dt * 1.4 * curAC * (s.currAmp / 4);
        a.ampGrp.scale.setScalar(0.92 + 0.08 * mag);
        a.wireBeads.forEach((wb) => {
          wb.phase = (wb.phase + dt * 0.55 * curAC * (s.currAmp / 4) + 1) % 1;
          const x = wb.side === "L" ? -2.85 + wb.phase * 2.13 : 0.72 + wb.phase * 2.13;
          wb.mesh.position.set(x, 0, 0);
          wb.mesh.scale.setScalar(0.6 + 0.55 * mag);
        });
        const dispSY = 0.25 + 0.9 * mag * (s.currAmp / 6);
        a.dispArrows.forEach((arr) => {
          arr.visible = mag > 0.08;
          arr.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(sgn, 0, 0));
          arr.position.x = -0.52 * sgn * dispSY;
          arr.scale.set(1, dispSY, 1);
        });
        // Smooth continuous lerpColors on capacitor plates matching Q(t) = sin(wt)
        const uQ = 0.5 + 0.5 * qCharge;
        a.pLMat.color.lerpColors(a.colBlue, a.colRed, uQ);
        a.pRMat.color.lerpColors(a.colRed, a.colBlue, uQ);
      }
    },

    drawPlot(canvas, s, t) {
      if (s.mode === "inductancia_rl") {
        const { ctx, T, toX, toY } = setupPlot(canvas, 0, 5, 0, 1.15, {
          title: "Circuito RL: Carga I₁(t) [azul] vs FEM secundaria [rojo]",
          xLabel: "t / τ",
          yLabel: "Norm."
        });
        // t = tau marker (63.2%)
        ctx.save();
        ctx.strokeStyle = T.muted;
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(toX(1), toY(0));
        ctx.lineTo(toX(1), toY(1.15));
        ctx.stroke();
        ctx.restore();
        ctx.fillStyle = T.muted;
        ctx.fillText("τ (63%)", toX(1.05), toY(1.06));

        ctx.strokeStyle = T.teal;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        for (let u = 0; u <= 5; u += 0.08) {
          const val = 1 - Math.exp(-u);
          if (u === 0) ctx.moveTo(toX(u), toY(val));
          else ctx.lineTo(toX(u), toY(val));
        }
        ctx.stroke();

        ctx.strokeStyle = T.rose;
        ctx.lineWidth = 2.4;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        for (let u = 0; u <= 5; u += 0.08) {
          const val = Math.exp(-u);
          if (u === 0) ctx.moveTo(toX(u), toY(val));
          else ctx.lineTo(toX(u), toY(val));
        }
        ctx.stroke();
        ctx.setLineDash([]);

        const uDot = (t * 0.9) % 5;
        ctx.fillStyle = T.amber;
        ctx.beginPath();
        ctx.arc(toX(uDot), toY(1 - Math.exp(-uDot)), 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = T.teal;
        ctx.fillText("— I₁(t) = 1−e^(−t/τ)", toX(2.4), toY(0.84));
        ctx.fillStyle = T.rose;
        ctx.fillText("-- |FEM₂| ∝ e^(−t/τ)", toX(2.4), toY(0.68));
      } else if (s.mode === "iman_bobina") {
        const w = 1.15 * (s.currAmp / 4);
        const { ctx, T, toX, toY } = setupPlot(canvas, 0, 4, -1.25, 1.25, {
          title: "Imán móvil: Flujo Φ(t) [naranja] y FEM = −dΦ/dt [azul]",
          xLabel: "t [s]",
          yLabel: "Norm."
        });
        ctx.strokeStyle = T.amber;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        for (let i = 0; i <= 100; i++) {
          const u = (4 * i) / 100;
          const phi = 0.85 * Math.sin((t + u) * w);
          if (i === 0) ctx.moveTo(toX(u), toY(phi));
          else ctx.lineTo(toX(u), toY(phi));
        }
        ctx.stroke();

        ctx.strokeStyle = T.teal;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        for (let i = 0; i <= 100; i++) {
          const u = (4 * i) / 100;
          const fem = -Math.cos((t + u) * w);
          if (i === 0) ctx.moveTo(toX(u), toY(fem));
          else ctx.lineTo(toX(u), toY(fem));
        }
        ctx.stroke();
        ctx.fillStyle = T.amber;
        ctx.fillText("Φ(t)", toX(0.18), toY(1.08));
        ctx.fillStyle = T.teal;
        ctx.fillText("FEM = −dΦ/dt", toX(0.85), toY(1.08));
      } else if (s.mode === "foucault_disco") {
        const isSlotted = s.discType === "ranurado";
        const { ctx, T, toX, toY } = setupPlot(canvas, 0, 5, 0, 1.15, {
          title: isSlotted ? "Disco Ranurado (sin freno Foucault) vs Sólido" : "Frenado Exponencial ω(t) por Corrientes de Foucault",
          xLabel: "t [s]",
          yLabel: "ω / ω₀"
        });
        ctx.strokeStyle = T.rose;
        ctx.lineWidth = isSlotted ? 2.0 : 2.8;
        ctx.setLineDash(isSlotted ? [5, 4] : []);
        ctx.beginPath();
        for (let u = 0; u <= 5; u += 0.1) {
          const wS = Math.exp(-0.55 * u);
          if (u === 0) ctx.moveTo(toX(u), toY(wS));
          else ctx.lineTo(toX(u), toY(wS));
        }
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.strokeStyle = T.green;
        ctx.lineWidth = isSlotted ? 2.8 : 2.0;
        ctx.beginPath();
        for (let u = 0; u <= 5; u += 0.1) {
          const wR = Math.exp(-0.08 * u);
          if (u === 0) ctx.moveTo(toX(u), toY(wR));
          else ctx.lineTo(toX(u), toY(wR));
        }
        ctx.stroke();

        const uDot = (t * 0.9) % 5;
        ctx.fillStyle = T.amber;
        ctx.beginPath();
        ctx.arc(toX(uDot), toY(Math.exp(-(isSlotted ? 0.08 : 0.55) * uDot)), 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = T.green;
        ctx.fillText("Ranurado", toX(2.9), toY(0.95));
        ctx.fillStyle = T.rose;
        ctx.fillText("Sólido (freno Lenz)", toX(2.6), toY(0.32));
      } else if (s.mode === "desplazamiento") {
        const w = 1.6 * (s.currAmp / 4);
        const modI = Math.max(0.15, Math.abs(Math.cos(t * w))) * (s.currAmp / 4);
        const yBMax = Math.max(1.85, Math.ceil(modI * 1.15 * 4) / 4);
        const { ctx, T, toX, toY } = setupPlot(canvas, 0, 2.5, 0, yBMax, {
          title: "Campo instantáneo |B(r)| generado por I_c y ∂D/∂t",
          xLabel: "r / R",
          yLabel: "B(r) norm"
        });
        ctx.save();
        ctx.strokeStyle = T.muted;
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(toX(1), toY(0));
        ctx.lineTo(toX(1), toY(yBMax));
        ctx.stroke();
        ctx.restore();
        ctx.strokeStyle = T.teal;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        for (let r = 0; r <= 2.5; r += 0.04) {
          const v = (r <= 1.0 ? r : 1 / r) * modI;
          if (r === 0) ctx.moveTo(toX(r), toY(v));
          else ctx.lineTo(toX(r), toY(v));
        }
        ctx.stroke();
        ctx.fillStyle = T.amber;
        ctx.beginPath();
        ctx.arc(toX(1), toY(modI), 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = T.text;
        ctx.fillText("r ≤ R: B ∝ r", toX(0.22), toY(yBMax * 0.84));
        ctx.fillText("r > R: B ∝ 1/r", toX(1.32), toY(yBMax * 0.78));
      } else if (s.mode === "frontera_b") {
        const a1AtMax = (Math.atan((1 / s.muRel) * Math.tan((86 * Math.PI) / 180)) * 180) / Math.PI;
        const yMaxB = Math.max(10, Math.ceil(a1AtMax * 1.15));
        const { ctx, T, toX, toY } = setupPlot(canvas, 2, 86, 0, yMaxB, {
          title: "Ángulo de salida al aire α₁(α₂) para μr₂ = " + s.muRel,
          xLabel: "α₂ hierro [°]",
          yLabel: "α₁ aire [°]"
        });
        ctx.strokeStyle = T.teal;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        for (let d = 2; d <= 86; d += 1.5) {
          const a1 = (Math.atan((1 / s.muRel) * Math.tan((d * Math.PI) / 180)) * 180) / Math.PI;
          if (d === 2) ctx.moveTo(toX(d), toY(a1));
          else ctx.lineTo(toX(d), toY(a1));
        }
        ctx.stroke();
        const currA1 = (Math.atan((1 / s.muRel) * Math.tan((s.alphaDeg * Math.PI) / 180)) * 180) / Math.PI;
        ctx.fillStyle = T.amber;
        ctx.beginPath();
        ctx.arc(toX(s.alphaDeg), toY(currA1), 5.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const { ctx, T, toX, toY } = setupPlot(canvas, 0, 15, 0, 1.15, {
          title: "Flujo Magnético Φ vs Entrehierro h (Reluctancia en serie)",
          xLabel: "h [mm]",
          yLabel: "Φ / Φ₀"
        });
        ctx.strokeStyle = T.teal;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        for (let h = 0; h <= 15; h += 0.4) {
          const ratio = 1 / (1 + (h * s.muRel) / 400);
          if (h === 0) ctx.moveTo(toX(h), toY(ratio));
          else ctx.lineTo(toX(h), toY(ratio));
        }
        ctx.stroke();
        const currPhi = 1 / (1 + (s.gapMm * s.muRel) / 400);
        ctx.fillStyle = T.amber;
        ctx.beginPath();
        ctx.arc(toX(s.gapMm), toY(currPhi), 5.5, 0, Math.PI * 2);
        ctx.fill();
      }
    },

    getReadout(s) {
      if (s.mode === "rowland") {
        return [
          { k: "Entrehierro h", v: s.gapMm === 0 ? "0 mm (anillo cerrado · H_aire = 0)" : s.gapMm + " mm (salta H = B/μ₀)" },
          { k: "Fuente activa", v: s.excSource === "iman" ? (s.gapMm === 0 ? "Imán cerrado: B = μ₀M, H_int = 0" : "Imán: H_int opuesto a M y B") : "Bobina: Φ = NI / (R_fe + R_h)" },
          { k: "Continuidad B", v: "B_hierro ≈ B_entrehierro" }
        ];
      }
      if (s.mode === "frontera_b") {
        const a1 = (Math.atan((1 / s.muRel) * Math.tan((s.alphaDeg * Math.PI) / 180)) * 180) / Math.PI;
        return [
          { k: "Ángulo en aire α₁", v: a1.toFixed(2) + "° (sale casi ⊥)" },
          { k: "Ley de refracción", v: "tan α₁ / tan α₂ = μr₁ / μr₂" },
          { k: "Permeabilidad núcleo", v: "μr = " + s.muRel }
        ];
      }
      if (s.mode === "desplazamiento") {
        return [
          { k: "Superficie P₁ (cable)", v: "I_c = I ; ∂Φ_D/∂t = 0" },
          { k: "Superficie P₂ (placas)", v: "I_c = 0 ; I_des = dΦ_D/dt = I" },
          { k: "Campo entre placas", v: "B(r≤R) = μ₀rI/(2πR²)" }
        ];
      }
      return [
        { k: "Ley de Lenz / Faraday", v: "FEM = −dΦ_B/dt (se opone al cambio)" },
        { k: "Foucault / Laminado", v: "Laminar el núcleo corta los lazos de J" },
        { k: "Constante de tiempo RL", v: "τ = L / R  ·  U_B = ½·L·I²" }
      ];
    }
  };

  // =========================================================================
  // 5. CLASES IX–XI: Cuerda Estacionaria, Frentes de Onda, Malus y Adaptador λ/4
  // =========================================================================
  EM.modules.ondas_cuerda_malus_rlcg = {
    id: "ondas_cuerda_malus_rlcg",
    groupName: "Parcial 2",
    title: "Cuerda, Frentes, Malus y Adaptador λ/4",
    subtitle: "Armónicos n = 1..5 · Longitudinal vs Transversal · Plana/Cilíndrica/Esférica · Ley de Malus · Transitorio RLCG y λ/4",
    camera: [5.6, 3.8, 6.2],
    state: {
      mode: "estacionaria", // estacionaria | long_trans | frentes | malus | cuarto_onda | transitorio_rlcg
      harmonic: 3,
      polAngle: 45,
      zlVal: 200,
      alphaLoss: 0.2,
      waveSpeed: 1.0
    },
    controls: [
      {
        type: "select",
        key: "mode",
        label: "Fenómeno Ondulatorio (Clases IX–XI)",
        options: [
          { value: "estacionaria", text: "Clase IX: Ondas Estacionarias en Cuerda (Nodos)" },
          { value: "long_trans", text: "Clase IX: Onda Transversal vs Longitudinal" },
          { value: "frentes", text: "Clase IX: Frentes: Plano vs Cilíndrico vs Esférico" },
          { value: "malus", text: "Clase X: Polarizadores en Cascada (Ley de Malus)" },
          { value: "cuarto_onda", text: "Clase XI: Adaptador de Cuarto de Onda λ/4" },
          { value: "transitorio_rlcg", text: "Clase XI: Pulso Transitorio y Pérdidas RLCG (α)" }
        ]
      },
      { type: "range", key: "harmonic", label: "Armónico n (Cuerda estacionaria)", min: 1, max: 5, step: 1, unit: "", visibleWhen: (s) => s.mode === "estacionaria" },
      { type: "range", key: "polAngle", label: "Ángulo Analizador θ (Malus)", min: 0, max: 90, step: 5, unit: "°", visibleWhen: (s) => s.mode === "malus" },
      { type: "range", key: "zlVal", label: "Carga ZL (Adaptador λ/4, Z₀=50 Ω)", min: 12.5, max: 300, step: 12.5, unit: " Ω", visibleWhen: (s) => s.mode === "cuarto_onda" },
      { type: "range", key: "alphaLoss", label: "Atenuación α (Línea con pérdidas)", min: 0.0, max: 0.6, step: 0.05, unit: " Np/m", visibleWhen: (s) => s.mode === "transitorio_rlcg" },
      { type: "range", key: "waveSpeed", label: "Velocidad / Frecuencia de onda", min: 0.4, max: 2.2, step: 0.2, unit: "×", visibleWhen: (s) => s.mode !== "cuarto_onda" }
    ],
    formulaHtml:
      "<b>Cuerda fija:</b> f<sub>n</sub> = n·v / (2L) &nbsp;|&nbsp; " +
      "<b>Decaimiento frentes:</b> Plana (cte) · Cilíndrica (1/√ρ) · Esférica (1/r)<br/>" +
      "<b>Ley de Malus:</b> I = I₁·cos²θ &nbsp;|&nbsp; " +
      "<b>Transformador λ/4:</b> Z<sub>a</sub> = √(Z₀·Z<sub>L</sub>) &nbsp;|&nbsp; " +
      "<b>Atenuación:</b> α[dB/m] = 8.686·α[Np/m]",
    biblioHtml:
      "<b>Cátedra FEM (UHI):</b> Clases IX–XI (Ondas Mecánicas/EM, Ley de Malus y Adaptadores λ/4).<br/>" +
      "<b>Bibliografía:</b> Young &amp; Freedman (Sears-Zemansky), Caps. 15 &amp; 33 · D. K. Cheng, Caps. 8–9.",
    examNote:
      "Clases IX–XI: En una onda estacionaria, la energía queda atrapada entre nodos sin propagarse. Dos polarizadores cruzados (θ = 90°) extinguen la onda (cos²90° = 0). Un tramo λ/4 de impedancia Za = √(Z₀·ZL) elimina reflexiones hacia la línea principal.",

    build(group, s) {
      s._anim = null;

      if (s.mode === "estacionaria") {
        const L = 6.0;
        group.add(H.makeBenchBase(6.8, 1.8, -1.42));
        const postMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.75, roughness: 0.26 });
        [-L / 2, L / 2].forEach((px) => {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 2.2, 16), postMat);
          post.position.set(px, 0, 0);
          const clamp = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.22, 16), new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.85, roughness: 0.2 }));
          clamp.position.set(px, 0, 0);
          const base = H.makeLabPedestal(0.32, -1.08, -1.42);
          base.position.x = px;
          group.add(post, clamp, base);
        });

        // Dashed standing-wave ±envelope guides
        const envTop = [], envBot = [];
        for (let i = 0; i <= 96; i++) {
          const u = i / 96;
          const x = -L / 2 + u * L;
          const yE = 1.05 * Math.sin(s.harmonic * Math.PI * u);
          envTop.push(new THREE.Vector3(x, Math.abs(yE), 0));
          envBot.push(new THREE.Vector3(x, -Math.abs(yE), 0));
        }
        const envMat = new THREE.LineDashedMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.45, dashSize: 0.14, gapSize: 0.1 });
        [envTop, envBot].forEach((pts) => {
          const ln = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), envMat);
          ln.computeLineDistances();
          group.add(ln);
        });

        for (let k = 0; k <= s.harmonic; k++) {
          const x = -L / 2 + (k / s.harmonic) * L;
          const pin = H.makeSphere(0.11, 0xf87171, 0.96, 0.35);
          pin.position.set(x, 0, 0);
          group.add(pin);
        }

        // Volumetric string ribbon + translucent standing curtain between string & axis y=0
        const N = 96;
        const ribGeo = new THREE.PlaneGeometry(L, 0.078, N, 1);
        const ribMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.58, roughness: 0.25, side: THREE.DoubleSide });
        const curtain = H.makeWaveRibbon(N + 1, 0x38bdf8, 0.2, 0.25);
        group.add(new THREE.Mesh(ribGeo, ribMat), curtain);

        const beads = [];
        for (let i = 0; i <= 32; i++) {
          const x = -L / 2 + (i / 32) * L;
          const b = H.makeSphere(0.062, 0x38bdf8, 0.96, 0.48);
          b.position.x = x;
          group.add(b);
          beads.push({ mesh: b, x });
        }
        group.add(H.makeLabel(`Armónico n = ${s.harmonic}  (${s.harmonic + 1} nodos · ${s.harmonic} vientres)`, new THREE.Vector3(0, 1.85, 0), { color: "#7dd3fc" }));
        s._anim = { kind: "estacionaria", ribGeo, curtainGeo: curtain.geometry, beads, L, n: s.harmonic };
      } else if (s.mode === "long_trans") {
        group.add(H.makeBenchBase(6.4, 2.2, -1.78));
        // Equilibrium axes & elastic cord / spring lines connecting particles
        const axMat = new THREE.LineDashedMaterial({ color: 0x64748b, dashSize: 0.14, gapSize: 0.1 });
        [1.05, -1.05].forEach((yy) => {
          const ln = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-2.9, yy, 0), new THREE.Vector3(2.9, yy, 0)]), axMat);
          ln.computeLineDistances();
          group.add(ln);
        });
        const Np = 28;
        const transLineGeo = new THREE.BufferGeometry();
        transLineGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(Np * 3), 3));
        const longLineGeo = new THREE.BufferGeometry();
        longLineGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(Np * 3), 3));
        group.add(
          new THREE.Line(transLineGeo, new THREE.LineBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.8 })),
          new THREE.Line(longLineGeo, new THREE.LineBasicMaterial({ color: 0xfde68a, transparent: true, opacity: 0.72 }))
        );
        const transBeads = [];
        const longBeads = [];
        const longRings = [];
        for (let i = 0; i < Np; i++) {
          const x0 = -2.7 + (i / (Np - 1)) * 5.4;
          const bt = H.makeSphere(0.085, 0x38bdf8, 0.95, 0.35);
          bt.position.set(x0, 1.05, 0);
          group.add(bt);
          transBeads.push({ mesh: bt, x0 });

          const bl = H.makeSphere(0.085, 0xfbbf24, 0.95, 0.35);
          bl.position.set(x0, -1.05, 0);
          group.add(bl);
          longBeads.push({ mesh: bl, x0 });

          if (i % 2 === 0) {
            const lr = makeCircleLoop(0.28, 0xfbbf24, "x", 0.38);
            lr.position.set(x0, -1.05, 0);
            group.add(lr);
            longRings.push({ mesh: lr, x0 });
          }
        }
        group.add(H.makeLabel("Onda TRANSVERSAL (oscilación ⊥ propagación)", new THREE.Vector3(0, 2.05, 0), { color: "#7dd3fc" }));
        group.add(H.makeLabel("Onda LONGITUDINAL (compresiones ∥ propagación)", new THREE.Vector3(0, -1.65, 0), { color: "#fde68a" }));
        s._anim = { kind: "long_trans", transBeads, longBeads, longRings, transLineGeo, longLineGeo };
      } else if (s.mode === "frentes") {
        group.add(H.makeBenchBase(6.8, 2.8, -1.68));
        // Plane emitter plate + propagation k vector on -2.5 side
        const emPlate = new THREE.Mesh(
          new THREE.BoxGeometry(1.22, 1.22, 0.08),
          new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.72, roughness: 0.3 })
        );
        emPlate.position.set(-2.5, 0, -1.32);
        const emPed = H.makeLabPedestal(0.26, -0.6, -1.68);
        emPed.position.set(-2.5, 0, -1.32);
        H.addEdges(emPlate, 0x38bdf8, 0.55);
        group.add(emPlate, emPed);
        safeArrow(group, new THREE.Vector3(-2.5, -0.78, -0.75), new THREE.Vector3(0, 0, 1), 1.5, 0x38bdf8, 0.028, 0.16, 0.07);

        const planes = [];
        for (let k = 0; k < 4; k++) {
          const pg = new THREE.PlaneGeometry(1.15, 1.15);
          const pl = new THREE.Mesh(pg, new THREE.MeshStandardMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.25, roughness: 0.18, side: THREE.DoubleSide, depthWrite: false }));
          pl.add(new THREE.LineSegments(new THREE.EdgesGeometry(pg), new THREE.LineBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.6 })));
          pl.position.set(-2.5, 0, 0);
          group.add(pl);
          planes.push(pl);
        }
        const lineSrc = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.85, 14), new THREE.MeshStandardMaterial({ color: 0x34d399, emissive: 0x059669, emissiveIntensity: 0.55 }));
        const linePed = H.makeLabPedestal(0.26, -0.92, -1.68);
        group.add(lineSrc, linePed);
        const cyls = [];
        for (let k = 0; k < 4; k++) {
          const cg = new THREE.CylinderGeometry(1, 1, 1.5, 28, 1, true);
          const c = new THREE.Mesh(cg, new THREE.MeshStandardMaterial({ color: 0x34d399, transparent: true, opacity: 0.24, roughness: 0.2, side: THREE.DoubleSide, depthWrite: false }));
          c.add(makeCircleLoop(1.0, 0x6ee7b7, "y", 0.55).translateY(0.75));
          c.add(makeCircleLoop(1.0, 0x6ee7b7, "y", 0.55).translateY(-0.75));
          group.add(c);
          cyls.push(c);
        }
        const ptSrc = H.makeSphere(0.14, 0xf87171, 0.98, 0.65);
        ptSrc.position.set(2.5, 0, 0);
        const ptMast = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.04, 1.65, 12), new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.72, roughness: 0.3 }));
        ptMast.position.set(2.5, -0.84, 0);
        const ptPed = H.makeLabPedestal(0.24, -1.56, -1.68);
        ptPed.position.set(2.5, 0, 0);
        group.add(ptSrc, ptMast, ptPed);
        const sphs = [];
        for (let k = 0; k < 4; k++) {
          const sp = new THREE.Mesh(
            new THREE.SphereGeometry(1, 28, 20),
            new THREE.MeshStandardMaterial({ color: 0xf87171, transparent: true, opacity: 0.2, roughness: 0.18, depthWrite: false })
          );
          sp.add(makeCircleLoop(1.0, 0xfca5a5, "y", 0.5));
          sp.add(makeCircleLoop(1.0, 0xfca5a5, "z", 0.32));
          sp.position.set(2.5, 0, 0);
          group.add(sp);
          sphs.push(sp);
        }
        group.add(H.makeLabel("Plana (cte)", new THREE.Vector3(-2.5, 1.75, 0), { color: "#7dd3fc", scale: 0.85 }));
        group.add(H.makeLabel("Cilíndrica (1/√ρ)", new THREE.Vector3(0, 1.75, 0), { color: "#6ee7b7", scale: 0.85 }));
        group.add(H.makeLabel("Esférica (1/r)", new THREE.Vector3(2.5, 1.75, 0), { color: "#fca5a5", scale: 0.85 }));
        s._anim = { kind: "frentes", planes, cyls, sphs };
      } else if (s.mode === "malus") {
        // Optical rail along Z supporting lamp, polarizer, analyzer & detector
        group.add(H.makeBenchBase(2.6, 6.2, -1.92));
        const mkPol = (z, rotZ, col) => {
          const g = new THREE.Group();
          g.position.z = z;
          const rim = new THREE.Mesh(
            new THREE.TorusGeometry(1.26, 0.055, 14, 48),
            new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.78, roughness: 0.24 })
          );
          const ped = H.makeLabPedestal(0.36, -1.28, -1.92);
          g.add(rim, ped);
          const inner = new THREE.Group();
          inner.rotation.z = rotZ;
          inner.add(makeCircleLoop(1.2, col, "z", 0.92));
          for (let bx = -0.9; bx <= 0.91; bx += 0.3) {
            const bar = new THREE.Mesh(new THREE.BoxGeometry(0.045, 2.2, 0.045), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.6 }));
            bar.position.x = bx;
            inner.add(bar);
          }
          g.add(inner);
          group.add(g);
        };
        mkPol(-1.2, 0, 0x38bdf8);
        mkPol(0.6, (s.polAngle * Math.PI) / 180, 0xfacc15);

        // Source lamp at -2.75 & photodetector sensor at +2.75 on machined pedestals
        const lamp = H.makeSphere(0.18, 0xfef08a, 1.0, 0.85);
        lamp.position.set(0, 0, -2.75);
        const lampMast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.82, 12), new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.72, roughness: 0.3 }));
        lampMast.position.set(0, -0.95, -2.75);
        const lampPed = H.makeLabPedestal(0.28, -1.78, -1.92);
        lampPed.position.z = -2.75;
        const malusInt = Math.cos((s.polAngle * Math.PI) / 180) ** 2;
        const detBox = new THREE.Mesh(
          new THREE.CylinderGeometry(0.32, 0.36, 0.25, 20),
          new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.3 })
        );
        detBox.rotation.x = Math.PI / 2;
        detBox.position.set(0, 0, 2.75);
        const detMast = lampMast.clone();
        detMast.position.set(0, -1.05, 2.75);
        const detPed = H.makeLabPedestal(0.3, -1.78, -1.92);
        detPed.position.z = 2.75;
        const detGlow = H.makeSphere(0.18, 0x34d399, 1.0, 0.05 + 0.95 * malusInt);
        detGlow.position.set(0, 0, 2.62);
        group.add(lamp, lampMast, lampPed, detBox, detMast, detPed, detGlow);

        const N = 120;
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 3), 3));
        const waveLine = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0x34d399 }));
        // Propagation axis guide & pooled E-vector shafts showing polarization angle cleanly
        const axisLn = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, -2.6), new THREE.Vector3(0, 0, 2.6)]),
          new THREE.LineDashedMaterial({ color: 0x64748b, dashSize: 0.12, gapSize: 0.08 })
        );
        axisLn.computeLineDistances();
        const eShafts = [];
        const shaftGeo = new THREE.CylinderGeometry(0.022, 0.022, 1, 8);
        for (let k = 0; k < 22; k++) {
          const sm = new THREE.Mesh(shaftGeo, new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.85 }));
          group.add(sm);
          eShafts.push(sm);
        }
        group.add(waveLine, axisLn);

        group.add(H.makeLabel("Polarizador 1 (vertical 0°)", new THREE.Vector3(-0.3, 1.7, -1.2), { color: "#7dd3fc", scale: 0.82 }));
        group.add(H.makeLabel(`Analizador θ = ${s.polAngle}°`, new THREE.Vector3(0.4, 1.7, 0.6), { color: "#fde047", scale: 0.82 }));
        group.add(H.makeLabel(`I_salida / I₁ = cos²(${s.polAngle}°) = ${(malusInt * 100).toFixed(1)}%`, new THREE.Vector3(0, -1.75, 1.4), {
          color: s.polAngle === 90 ? "#fca5a5" : "#6ee7b7"
        }));
        s._anim = { kind: "malus", geo, N, eShafts };
      } else {
        // Stepped coaxial waveguides mounted on flanged bench stands + elevated translucent wave ribbon (above coax)
        group.add(H.makeBenchBase(6.8, 2.2, -1.35));
        const lineMain = new THREE.Mesh(
          new THREE.CylinderGeometry(0.24, 0.24, 2.5, 24, 1, true),
          new THREE.MeshStandardMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.36, roughness: 0.2, metalness: 0.25, side: THREE.DoubleSide, depthWrite: false })
        );
        lineMain.rotation.z = Math.PI / 2;
        lineMain.position.x = -2.0;
        const coreLen = s.mode === "cuarto_onda" ? 5.2 : 6.1;
        const coreMidX = s.mode === "cuarto_onda" ? -0.65 : -0.25;
        const centerCore = new THREE.Mesh(
          new THREE.CylinderGeometry(0.04, 0.04, coreLen, 12),
          new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.82, roughness: 0.2 })
        );
        centerCore.rotation.z = Math.PI / 2;
        centerCore.position.x = coreMidX;
        // Left RF generator housing + flanged stand
        const rfBox = new THREE.Mesh(
          new THREE.BoxGeometry(0.42, 0.64, 0.56),
          new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.32 })
        );
        rfBox.position.set(-3.3, 0, 0);
        const rfPed = H.makeLabPedestal(0.3, -0.32, -1.35);
        rfPed.position.x = -3.3;
        [-2.8, -0.75].forEach((fx) => {
          const st = H.makeLabPedestal(0.22, -0.24, -1.35);
          st.position.x = fx;
          group.add(st);
        });
        H.addEdges(rfBox, 0x38bdf8, 0.55);
        group.add(lineMain, centerCore, rfBox, rfPed, makeCircleLoop(0.25, 0x38bdf8, "x", 0.8).translateX(-3.24));

        if (s.mode === "cuarto_onda") {
          const za = Math.sqrt(50 * s.zlVal);
          const qtr = new THREE.Mesh(
            new THREE.CylinderGeometry(0.32, 0.32, 1.8, 24, 1, true),
            new THREE.MeshStandardMaterial({ color: 0xfacc15, transparent: true, opacity: 0.4, roughness: 0.2, metalness: 0.3, side: THREE.DoubleSide, depthWrite: false })
          );
          qtr.rotation.z = Math.PI / 2;
          qtr.position.x = 0.15;
          [-0.75, 1.05].forEach((fx) => {
            group.add(makeCircleLoop(0.34, 0xfde047, "x", 0.88).translateX(fx));
          });
          const loadBox = new THREE.Mesh(
            new THREE.BoxGeometry(0.75, 0.75, 0.75),
            new THREE.MeshStandardMaterial({ color: 0xef4444, metalness: 0.45, roughness: 0.32 })
          );
          loadBox.position.x = 1.65;
          const loadPed = H.makeLabPedestal(0.34, -0.38, -1.35);
          loadPed.position.x = 1.65;
          H.addEdges(loadBox, 0xfca5a5, 0.8);
          group.add(qtr, loadBox, loadPed);

          group.add(H.makeLabel("Línea Z₀ = 50 Ω (sin reflexión)", new THREE.Vector3(-2.1, -0.82, 0.35), { color: "#7dd3fc", scale: 0.82 }));
          group.add(H.makeLabel(`Tramo λ/4: Za = √(Z₀·ZL) = ${za.toFixed(1)} Ω`, new THREE.Vector3(0.15, 2.05, 0), { color: "#fde047", scale: 0.84 }));
          group.add(H.makeLabel(`Carga ZL = ${s.zlVal} Ω`, new THREE.Vector3(1.9, -0.85, 0), { color: "#fca5a5", scale: 0.84 }));
        } else {
          const longLine = new THREE.Mesh(
            new THREE.CylinderGeometry(0.24, 0.24, 3.55, 24, 1, true),
            new THREE.MeshStandardMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.28, roughness: 0.22, metalness: 0.3, side: THREE.DoubleSide, depthWrite: false })
          );
          longLine.rotation.z = Math.PI / 2;
          longLine.position.x = 1.025;
          const endSt = H.makeLabPedestal(0.22, -0.24, -1.35);
          endSt.position.x = 2.8;
          // Lumped RLCG collar rings showing distributed line parameters
          [-1.2, 0.1, 1.4, 2.78].forEach((cx) => {
            group.add(makeCircleLoop(0.27, 0xfbbf24, "x", 0.65).translateX(cx));
          });
          group.add(longLine, endSt);
          group.add(H.makeLabel("Parámetros distribuidos R, L, C, G", new THREE.Vector3(-0.8, -0.85, 0), { color: "#fde68a", scale: 0.84 }));
          group.add(H.makeLabel(`Atenuación α = ${s.alphaLoss.toFixed(2)} Np/m (${(8.686 * s.alphaLoss).toFixed(2)} dB/m)`, new THREE.Vector3(0.4, 2.15, 0), { color: "#fca5a5" }));
        }

        // Elevated voltage wave above coax (yBase = 1.05) so geometry never clips coaxial wall
        const yBase = 1.05;
        const N = 110;
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 3), 3));
        const wv = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0x34d399 }));
        const rib = H.makeWaveRibbon(N, 0x34d399, 0.24, 0.28);
        const datumLn = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-3.0, yBase, 0), new THREE.Vector3(3.0, yBase, 0)]),
          new THREE.LineDashedMaterial({ color: 0x64748b, dashSize: 0.12, gapSize: 0.08 })
        );
        datumLn.computeLineDistances();
        const pulseDot = H.makeSphere(0.1, 0x34d399, 0.98, 0.75);
        group.add(wv, rib, datumLn, pulseDot);
        s._anim = { kind: s.mode, geo, ribGeo: rib.geometry, N, pulseDot, yBase };
      }
    },

    update(dt, t, s) {
      const a = s._anim;
      if (!a) return;
      const spd = s.waveSpeed || 1.0;
      const tw = t * spd;
      if (a.kind === "estacionaria") {
        const posAttr = a.ribGeo.attributes.position;
        const cAttr = a.curtainGeo.attributes.position;
        const cols = Math.floor(posAttr.count / 2);
        const segs = Math.max(1, cols - 1);
        const osc = Math.cos(tw * 4.5);
        for (let i = 0; i < cols; i++) {
          const u = i / segs;
          const x = -a.L / 2 + u * a.L;
          const y = 1.05 * Math.sin(a.n * Math.PI * u) * osc;
          posAttr.setXYZ(i, x, y + 0.039, 0);
          posAttr.setXYZ(cols + i, x, y - 0.039, 0);
          cAttr.setXYZ(i * 2, x, y, 0);
          cAttr.setXYZ(i * 2 + 1, x, 0, 0);
        }
        posAttr.needsUpdate = true;
        a.ribGeo.computeVertexNormals();
        cAttr.needsUpdate = true;
        a.curtainGeo.computeVertexNormals();
        a.beads.forEach((b) => {
          const u = (b.x + a.L / 2) / a.L;
          b.mesh.position.y = 1.05 * Math.sin(a.n * Math.PI * u) * osc;
        });
      } else if (a.kind === "long_trans") {
        const tArr = a.transLineGeo.attributes.position.array;
        const lArr = a.longLineGeo.attributes.position.array;
        a.transBeads.forEach((b, idx) => {
          const yy = 1.05 + 0.48 * Math.sin(2.4 * b.x0 - tw * 4.5);
          b.mesh.position.y = yy;
          tArr[idx * 3] = b.x0;
          tArr[idx * 3 + 1] = yy;
          tArr[idx * 3 + 2] = 0;
        });
        a.longBeads.forEach((b, idx) => {
          const xx = b.x0 + 0.24 * Math.sin(2.6 * b.x0 - tw * 4.5);
          b.mesh.position.x = xx;
          lArr[idx * 3] = xx;
          lArr[idx * 3 + 1] = -1.05;
          lArr[idx * 3 + 2] = 0;
        });
        a.transLineGeo.attributes.position.needsUpdate = true;
        a.longLineGeo.attributes.position.needsUpdate = true;
        if (a.longRings) {
          a.longRings.forEach((lr) => {
            lr.mesh.position.x = lr.x0 + 0.24 * Math.sin(2.6 * lr.x0 - tw * 4.5);
          });
        }
      } else if (a.kind === "frentes") {
        a.planes.forEach((pl, k) => {
          const phase = ((tw * 0.45 + k * 0.25) % 1);
          pl.position.z = -1.2 + phase * 2.4;
        });
        a.cyls.forEach((c, k) => {
          const r = 0.2 + ((tw * 0.45 + k * 0.25) % 1) * 1.1;
          c.scale.set(r, 1, r);
          c.material.opacity = 0.42 / Math.sqrt(r + 0.25);
        });
        a.sphs.forEach((sp, k) => {
          const r = 0.2 + ((tw * 0.45 + k * 0.25) % 1) * 1.15;
          sp.scale.setScalar(r);
          sp.material.opacity = 0.34 / (r + 0.2);
        });
      } else if (a.kind === "malus") {
        const arr = a.geo.attributes.position.array;
        const rad = (s.polAngle * Math.PI) / 180;
        const ampOut = Math.cos(rad);
        for (let i = 0; i < a.N; i++) {
          const z = -2.6 + (i / (a.N - 1)) * 5.2;
          const phase = 5.0 * z - tw * 6.0;
          let x = 0;
          let y = 0;
          if (z < -1.2) {
            y = 0.75 * Math.sin(phase);
            x = 0.55 * Math.cos(phase * 1.3);
          } else if (z < 0.6) {
            y = 0.8 * Math.sin(phase);
          } else {
            const mag = 0.8 * ampOut * Math.sin(phase);
            x = -mag * Math.sin(rad);
            y = mag * Math.cos(rad);
          }
          arr[i * 3] = x;
          arr[i * 3 + 1] = y;
          arr[i * 3 + 2] = z;
        }
        a.geo.attributes.position.needsUpdate = true;
        if (a.eShafts) {
          const nS = a.eShafts.length;
          for (let k = 0; k < nS; k++) {
            const idx = Math.min(a.N - 1, Math.round((k / (nS - 1)) * (a.N - 1)));
            const x = arr[idx * 3], y = arr[idx * 3 + 1], z = arr[idx * 3 + 2];
            const len = Math.hypot(x, y);
            const sm = a.eShafts[k];
            sm.visible = len > 0.03;
            if (sm.visible) {
              sm.position.set(x * 0.5, y * 0.5, z);
              sm.scale.set(1, len, 1);
              sm.rotation.z = Math.atan2(-x, y);
              sm.material.color.setHex(z < -1.2 ? 0xfef08a : z < 0.6 ? 0x38bdf8 : 0x34d399);
            }
          }
        }
      } else if (a.kind === "cuarto_onda" || a.kind === "transitorio_rlcg") {
        const arr = a.geo.attributes.position.array;
        const rPos = a.ribGeo.attributes.position;
        const yB = a.yBase || 1.05;
        const frontX = -3.0 + ((tw * 1.45) % 6.2);
        const z0 = 50, zL = s.zlVal;
        const za = Math.sqrt(z0 * zL);
        const v0 = 0.55;
        const vL = Math.min(1.18, v0 * Math.sqrt(zL / z0));
        const evalQuarterY = (x) => {
          const omegaT = tw * 5.5;
          if (x < -0.75) {
            return v0 * Math.sin(-4.2 * (x + 0.75) - omegaT - Math.PI * 0.5);
          }
          if (x <= 1.05) {
            const th = ((1.05 - x) / 1.8) * (Math.PI * 0.5);
            return vL * (Math.cos(th) * Math.sin(-omegaT) - (za / zL) * Math.sin(th) * Math.cos(-omegaT));
          }
          return vL * Math.sin(-4.2 * (x - 1.05) - omegaT);
        };
        for (let i = 0; i < a.N; i++) {
          const x = -3.0 + (i / (a.N - 1)) * 6.0;
          let y = 0;
          if (a.kind === "cuarto_onda") {
            y = evalQuarterY(x);
          } else {
            const dist = Math.max(0, x + 3.0);
            const env = x <= frontX ? Math.exp(-s.alphaLoss * dist) : 0;
            y = 0.9 * env;
          }
          arr[i * 3] = x;
          arr[i * 3 + 1] = yB + y;
          arr[i * 3 + 2] = 0;
          rPos.setXYZ(i * 2, x, yB + y, 0);
          rPos.setXYZ(i * 2 + 1, x, yB, 0);
        }
        a.geo.attributes.position.needsUpdate = true;
        rPos.needsUpdate = true;
        a.ribGeo.computeVertexNormals();
        if (a.pulseDot) {
          if (a.kind === "cuarto_onda") {
            const px = -3.0 + ((tw * 1.65) % 5.6);
            a.pulseDot.position.set(px, yB + evalQuarterY(px), 0);
          } else {
            const dist = Math.max(0, frontX + 3.0);
            a.pulseDot.position.set(Math.min(3.0, frontX), yB + 0.9 * Math.exp(-s.alphaLoss * dist), 0);
          }
        }
      }
    },

    drawPlot(canvas, s, t) {
      if (s.mode === "malus") {
        const { ctx, T, toX, toY } = setupPlot(canvas, 0, 90, 0, 1.08, {
          title: "Ley de Malus: I(θ) = I₁ · cos²θ",
          xLabel: "θ [°]",
          yLabel: "I / I₁"
        });
        ctx.strokeStyle = T.teal;
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let d = 0; d <= 90; d += 2) {
          const val = Math.cos((d * Math.PI) / 180) ** 2;
          if (d === 0) ctx.moveTo(toX(d), toY(val));
          else ctx.lineTo(toX(d), toY(val));
        }
        ctx.stroke();
        const curr = Math.cos((s.polAngle * Math.PI) / 180) ** 2;
        ctx.save();
        ctx.strokeStyle = T.muted;
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(toX(s.polAngle), toY(0));
        ctx.lineTo(toX(s.polAngle), toY(curr));
        ctx.lineTo(toX(0), toY(curr));
        ctx.stroke();
        ctx.restore();
        ctx.fillStyle = T.amber;
        ctx.beginPath();
        ctx.arc(toX(s.polAngle), toY(curr), 5.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (s.mode === "long_trans") {
        const tw = (t || 0) * (s.waveSpeed || 1.0);
        const { ctx, T, toX, toY } = setupPlot(canvas, -3, 3, -1.25, 1.25, {
          title: "Desplazamiento instantáneo: Transversal Δy vs Longitudinal Δx",
          xLabel: "Posición x₀ [m]",
          yLabel: "Desplaz. norm"
        });
        ctx.strokeStyle = T.blue;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        for (let i = 0; i <= 120; i++) {
          const x = -3 + (6 * i) / 120;
          const v = Math.sin(2.4 * x - tw * 4.5);
          if (i === 0) ctx.moveTo(toX(x), toY(v));
          else ctx.lineTo(toX(x), toY(v));
        }
        ctx.stroke();
        ctx.strokeStyle = T.amber;
        ctx.lineWidth = 2.4;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        for (let i = 0; i <= 120; i++) {
          const x = -3 + (6 * i) / 120;
          const v = 0.72 * Math.sin(2.6 * x - tw * 4.5);
          if (i === 0) ctx.moveTo(toX(x), toY(v));
          else ctx.lineTo(toX(x), toY(v));
        }
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = T.blue;
        ctx.fillText("— Δy Transversal (⊥ k)", toX(-2.85), toY(1.06));
        ctx.fillStyle = T.amber;
        ctx.fillText("-- Δx Longitudinal (∥ k)", toX(0.45), toY(1.06));
      } else if (s.mode === "frentes") {
        const { ctx, T, toX, toY } = setupPlot(canvas, 0.4, 4.0, 0, 2.4, {
          title: "Amplitud de Onda vs Distancia",
          xLabel: "r [m]",
          yLabel: "E norm",
          ySteps: 4
        });
        const drawC = (fn, col) => {
          ctx.strokeStyle = col;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          for (let r = 0.4; r <= 4.001; r += 0.05) {
            const v = fn(r);
            if (r === 0.4) ctx.moveTo(toX(r), toY(v));
            else ctx.lineTo(toX(r), toY(v));
          }
          ctx.stroke();
        };
        drawC(() => 0.9, T.blue);
        drawC((r) => 0.9 / Math.sqrt(r), T.green);
        drawC((r) => 0.9 / r, T.rose);
        ctx.fillStyle = T.blue;
        ctx.fillText("Plana (cte)", toX(2.4), toY(1.12));
        ctx.fillStyle = T.green;
        ctx.fillText("Cilíndrica 1/√ρ", toX(2.4), toY(0.75));
        ctx.fillStyle = T.rose;
        ctx.fillText("Esférica 1/r", toX(2.4), toY(0.38));
      } else if (s.mode === "cuarto_onda") {
        const { ctx, T, toX, toY } = setupPlot(canvas, 0.5, 1.5, 0, 1.0, {
          title: "Reflexión exacta |Γ_in| del Adaptador λ/4 según f / f₀",
          xLabel: "f / f₀",
          yLabel: "|Γ_in|"
        });
        const z0 = 50, zl = s.zlVal;
        ctx.save();
        ctx.strokeStyle = T.muted;
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(toX(1.0), toY(0));
        ctx.lineTo(toX(1.0), toY(1.0));
        ctx.stroke();
        ctx.restore();
        ctx.strokeStyle = T.teal;
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let r = 0.5; r <= 1.501; r += 0.015) {
          const th = (Math.PI / 2) * r;
          const num = Math.abs(zl - z0) * Math.abs(Math.cos(th));
          const den = Math.sqrt(num * num + 4 * z0 * zl * Math.sin(th) * Math.sin(th));
          const gam = num / Math.max(1e-9, den);
          if (r === 0.5) ctx.moveTo(toX(r), toY(gam));
          else ctx.lineTo(toX(r), toY(gam));
        }
        ctx.stroke();
        ctx.fillStyle = T.amber;
        ctx.beginPath();
        ctx.arc(toX(1.0), toY(0), 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = T.text;
        ctx.fillText("f = f₀ (L = λ/4) ⇒ Γ_in = 0", toX(0.72), toY(0.14));
      } else {
        const { ctx, T, toX, toY } = setupPlot(canvas, 0, 6.0, 0, 1.15, {
          title: s.mode === "transitorio_rlcg" ? "Decaimiento Exponencial V(x) = V₀ e^(−αx)" : `Envolvente Estacionaria |sen(${s.harmonic}πx/L)|`,
          xLabel: "x [m]",
          yLabel: "Amplitud"
        });
        if (s.mode === "transitorio_rlcg") {
          ctx.save();
          ctx.strokeStyle = T.muted;
          ctx.lineWidth = 1;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.moveTo(toX(0), toY(0.368));
          ctx.lineTo(toX(6.0), toY(0.368));
          if (s.alphaLoss > 0.17) {
            const x1e = 1 / s.alphaLoss;
            ctx.moveTo(toX(x1e), toY(0));
            ctx.lineTo(toX(x1e), toY(0.368));
          }
          ctx.stroke();
          ctx.restore();
          ctx.fillStyle = T.muted;
          ctx.fillText("1/e ≈ 0.368", toX(0.25), toY(0.41));
        }
        ctx.strokeStyle = T.teal;
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let x = 0; x <= 6.0; x += 0.08) {
          const y = s.mode === "transitorio_rlcg" ? Math.exp(-s.alphaLoss * x) : Math.abs(Math.sin((s.harmonic * Math.PI * x) / 6.0));
          if (x === 0) ctx.moveTo(toX(x), toY(y));
          else ctx.lineTo(toX(x), toY(y));
        }
        ctx.stroke();
        if (s.mode !== "transitorio_rlcg") {
          ctx.fillStyle = T.rose;
          for (let k = 0; k <= s.harmonic; k++) {
            const xN = (k / s.harmonic) * 6.0;
            ctx.beginPath();
            ctx.arc(toX(xN), toY(0), 4, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    },

    getReadout(s) {
      if (s.mode === "estacionaria") {
        return [
          { k: "Armónico n", v: "n = " + s.harmonic + " (" + (s.harmonic + 1) + " nodos)" },
          { k: "Frecuencia propia", v: "f_n = n · v / (2L)" },
          { k: "Propagación de energía", v: "Cero neta (atrapada entre nodos)" }
        ];
      }
      if (s.mode === "long_trans") {
        return [
          { k: "Onda Transversal", v: "Oscilación ⊥ propagación (cuerda, EM)" },
          { k: "Onda Longitudinal", v: "Compresión ∥ propagación (sonido)" },
          { k: "Velocidad relativa", v: `${(s.waveSpeed || 1).toFixed(1)}×` }
        ];
      }
      if (s.mode === "frentes") {
        return [
          { k: "Onda Plana", v: "E = cte (sin dispersión geométrica)" },
          { k: "Onda Cilíndrica", v: "E ∝ 1/√ρ · I ∝ 1/ρ (hilo infinito)" },
          { k: "Onda Esférica", v: "E ∝ 1/r · I ∝ 1/r² (fuente puntual)" }
        ];
      }
      if (s.mode === "malus") {
        const ratio = Math.cos((s.polAngle * Math.PI) / 180) ** 2;
        return [
          { k: "Intensidad transmitida", v: (ratio * 100).toFixed(1) + "% de I₁" },
          { k: "Polarizadores cruzados", v: s.polAngle === 90 ? "Extinción total (0%)" : "Gire a 90° para extinguir" },
          { k: "Ley de Malus", v: "I = I₁ · cos²θ" }
        ];
      }
      if (s.mode === "cuarto_onda") {
        const za = Math.sqrt(50 * s.zlVal);
        return [
          { k: "Impedancia λ/4", v: "Za = √(Z₀·ZL) = " + za.toFixed(1) + " Ω" },
          { k: "ROE en línea principal", v: "1.00 (adaptada a f₀)" },
          { k: "Sin adaptador ROE sería", v: Math.max(50 / s.zlVal, s.zlVal / 50).toFixed(2) }
        ];
      }
      return [
        { k: "Atenuación α", v: s.alphaLoss.toFixed(2) + " Np/m (" + (8.686 * s.alphaLoss).toFixed(2) + " dB/m)" },
        { k: "Sin distorsión (Heaviside)", v: "R / L = G / C" },
        { k: "Velocidad del frente", v: "v_p = 1 / √(L·C)" }
      ];
    }
  };

  // =========================================================================
  // 11. CLASES V–VIII: Toroide Ideal, Ley de Ampère, Inductancia L y Solenoide
  // =========================================================================
  EM.modules.toroide_solenoide = {
    id: "toroide_solenoide",
    groupName: "Parcial 1 / Parcial 2",
    title: "Toroide y Solenoide (Ley de Ampère e Inductancia L)",
    subtitle: "B(r) = μ₀μrNI/(2πr) en a < r < b · B = 0 para r < a y r > b · L rectangular/circular y Solenoide",
    camera: [5.4, 4.1, 6.2],
    state: {
      mode: "toroide_ampere", // toroide_ampere | toroide_inductancia | solenoide
      section: "rectangular", // rectangular | circular
      turnsN: 18,
      rAmper: 1.65,
      currI: 4.0,
      muRel: 1
    },
    controls: [
      {
        type: "select",
        key: "mode",
        label: "Dispositivo y análisis",
        options: [
          { value: "toroide_ampere", text: "Toroide Ideal: Ley de Ampère (3 zonas r)" },
          { value: "toroide_inductancia", text: "Toroide con Núcleo: Inductancia L, Φ y U_B" },
          { value: "solenoide", text: "Solenoide Largo: B = μ₀nI y efecto borde" }
        ]
      },
      {
        type: "segmented",
        key: "section",
        label: "Sección transversal del toroide",
        visibleWhen: (s) => s.mode !== "solenoide",
        options: [
          { value: "rectangular", text: "Rectangular h×(b−a)" },
          { value: "circular", text: "Circular (radio r₀)" }
        ]
      },
      { type: "range", key: "rAmper", label: "Radio curva Amperiana r (a=1.15, b=2.25)", min: 0.45, max: 3.05, step: 0.05, unit: " m", visibleWhen: (s) => s.mode === "toroide_ampere" },
      { type: "range", key: "turnsN", label: "Número de espiras N", min: 8, max: 32, step: 2, unit: "" },
      { type: "range", key: "currI", label: "Corriente I", min: 0.5, max: 8.0, step: 0.5, unit: " A" },
      { type: "range", key: "muRel", label: "Permeabilidad relativa núcleo μr", min: 1, max: 200, step: 1, unit: "" }
    ],
    formulaHtml:
      "• <b>Toroide (Ampère ∮B·dl = μ₀I_enc):</b> Para <b>r &lt; a</b> ⇒ I_enc=0 (<b>B=0</b>); para <b>a &lt; r &lt; b</b> ⇒ <b>B(r) = μ₀μr·N·I / (2πr)</b> (no uniforme, ∝ 1/r); para <b>r &gt; b</b> ⇒ I_neta = +NI − NI = 0 (<b>B=0</b>).<br/>" +
      "• <b>Autoinductancia L:</b> Rectangular (altura h): <b>L = (μ₀μr·N²·h / 2π)·ln(b/a)</b>. Circular: <b>L = μ₀μr·N²·(R_m − √(R_m² − r₀²))</b>.<br/>" +
      "• <b>Solenoide largo:</b> Campo interno casi uniforme <b>B = μ₀μr·(N/L_s)·I</b>; en los extremos cae a <b>B/2</b>.",
    biblioHtml:
      "<b>Cátedra FEM (UHI):</b> Clases V–VIII (Ley de Ampère en Simetría Toroidal/Solenoidal e Inductancia).<br/>" +
      "<b>Bibliografía:</b> Sears-Zemansky, Caps. 28 y 30 · D. K. Cheng, Cap. 6.",
    examNote:
      "Pregunta clásica de parcial: En un toroide ideal el campo B queda totalmente confinado entre r = a y r = b (B = 0 tanto en el agujero central como afuera) y NO es uniforme: vale máximo en r = a y mínimo en r = b (B ∝ 1/r). Si R_m ≫ r₀, se aproxima al solenoide recto.",

    _toroidMetrics(s) {
      const a = 1.15;
      const b = 2.25;
      const Rm = 0.5 * (a + b);
      const r0 = 0.5 * (b - a);
      const h = 0.64;
      const isRect = s.section !== "circular";
      const inCore = s.rAmper >= a && s.rAmper <= b;
      const bAtR = inCore ? (MU0 * s.muRel * s.turnsN * s.currI) / (2 * Math.PI * s.rAmper) : 0;
      const bMax = (MU0 * s.muRel * s.turnsN * s.currI) / (2 * Math.PI * a);
      const bMin = (MU0 * s.muRel * s.turnsN * s.currI) / (2 * Math.PI * b);
      const L = isRect
        ? ((MU0 * s.muRel * s.turnsN * s.turnsN * h) / (2 * Math.PI)) * Math.log(b / a)
        : MU0 * s.muRel * s.turnsN * s.turnsN * (Rm - Math.sqrt(Rm * Rm - r0 * r0));
      const phi = (L * s.currI) / s.turnsN;
      const uMag = 0.5 * L * s.currI * s.currI;
      return { a, b, Rm, r0, h, isRect, inCore, bAtR, bMax, bMin, L, phi, uMag };
    },

    build(group, s) {
      s._anim = null;
      const m = this._toroidMetrics(s);

      if (s.mode === "solenoide") {
        const Lsol = 4.6;
        const Rsol = 0.88;
        group.add(H.makeBenchBase(6.2, 2.8, -1.45));
        [-1.6, 1.6].forEach((px) => {
          const ped = H.makeLabPedestal(0.32, -Rsol - 0.04, -1.45);
          ped.position.x = px;
          group.add(ped);
        });

        const coreCol = s.muRel > 1 ? 0x64748b : 0x38bdf8;
        const coreOp = s.muRel > 1 ? 0.28 : 0.12;
        const liner = new THREE.Mesh(
          new THREE.CylinderGeometry(Rsol - 0.04, Rsol - 0.04, Lsol, 32, 1, true),
          new THREE.MeshStandardMaterial({ color: coreCol, transparent: true, opacity: coreOp, roughness: 0.25, metalness: s.muRel > 1 ? 0.65 : 0.1, side: THREE.DoubleSide, depthWrite: false })
        );
        liner.rotation.z = Math.PI / 2;
        group.add(liner, makeCircleLoop(Rsol - 0.04, coreCol, "x", 0.45).translateX(-Lsol * 0.5), makeCircleLoop(Rsol - 0.04, coreCol, "x", 0.45).translateX(Lsol * 0.5));

        const turns = s.turnsN;
        const nPts = turns * 18;
        const helixPts = [];
        for (let i = 0; i <= nPts; i++) {
          const u = i / nPts;
          const x = -Lsol * 0.5 + u * Lsol;
          const phi = turns * Math.PI * 2 * u;
          helixPts.push(new THREE.Vector3(x, Math.cos(phi) * Rsol, Math.sin(phi) * Rsol));
        }
        group.add(H.makeTube(helixPts, 0.032, 0xf59e0b, 0.98, false, { metalness: 0.84, roughness: 0.2 }));
        [helixPts[0], helixPts[helixPts.length - 1]].forEach((endPt) => {
          const post = new THREE.Vector3(endPt.x, -1.41, endPt.z);
          group.add(H.makeTube([endPt, post], 0.026, 0xf59e0b), H.makeTerminalPost(post, 0xfbbf24, 0.055, 0.14));
        });

        // Coaxial B field inside + weak curving return loops outside
        [-0.36, 0, 0.36].forEach((yy) => {
          safeArrow(group, new THREE.Vector3(-2.15, yy, 0), new THREE.Vector3(1, 0, 0), 4.3, 0x38bdf8, 0.028, 0.18, 0.075);
        });
        [-1.35, 1.35].forEach((yOut) => {
          const pts = [
            new THREE.Vector3(2.35, yOut * 0.22, 0),
            new THREE.Vector3(2.9, yOut * 0.65, 0),
            new THREE.Vector3(2.2, yOut, 0),
            new THREE.Vector3(0, yOut * 1.12, 0),
            new THREE.Vector3(-2.2, yOut, 0),
            new THREE.Vector3(-2.9, yOut * 0.65, 0),
            new THREE.Vector3(-2.35, yOut * 0.22, 0)
          ];
          group.add(H.makeTube(pts, 0.014, 0x38bdf8, 0.42));
        });

        // Rectangular Amperian loop straddling top wall
        const ampPts = [
          new THREE.Vector3(-0.95, 0.1, 0),
          new THREE.Vector3(0.95, 0.1, 0),
          new THREE.Vector3(0.95, 1.48, 0),
          new THREE.Vector3(-0.95, 1.48, 0),
          new THREE.Vector3(-0.95, 0.1, 0)
        ];
        group.add(H.makeTube(ampPts, 0.024, 0x34d399, 0.92));

        const solBeads = [];
        for (let k = 0; k < 12; k++) {
          const sb = H.makeSphere(0.056, 0x38bdf8, 0.96, 0.65);
          group.add(sb);
          solBeads.push({ mesh: sb, y: (k % 3 - 1) * 0.34, z: ((Math.floor(k / 3) % 2) - 0.5) * 0.32, phase: k / 12 });
        }
        const coilBeads = [];
        for (let k = 0; k < 12; k++) {
          const cb = H.makeSphere(0.052, 0xfacc15, 0.96, 0.65);
          group.add(cb);
          coilBeads.push({ mesh: cb, phase: k / 12 });
        }
        group.add(H.makeLabel(`Solenoide (N=${s.turnsN}, I=${s.currI.toFixed(1)}A)`, new THREE.Vector3(-1.4, 2.05, 0), { color: "#fde047" }));
        group.add(H.makeLabel("Lazo Amperiano (∮ B·dl = B·L_c)", new THREE.Vector3(1.15, 1.85, 0), { color: "#6ee7b7", scale: 0.84 }));
        group.add(H.makeLabel(s.muRel > 1 ? `B ≈ 0 afuera · B = μ₀μr nI (μr=${s.muRel})` : "B ≈ 0 afuera · B = μ₀nI uniforme adentro", new THREE.Vector3(0, -1.78, 0), { color: "#7dd3fc", scale: 0.85 }));
        s._anim = { kind: "solenoide", helixPts, solBeads, coilBeads, Lsol };
        return;
      }

      // TOROIDAL SCENE (toroide_ampere | toroide_inductancia)
      const isCutView = s.mode === "toroide_inductancia";
      group.add(H.makeBenchBase(6.4, 6.4, -1.45));
      const pedTopY = m.isRect ? -m.h * 0.5 - 0.04 : -m.r0 - 0.03;
      [0.35 * Math.PI, 0.85 * Math.PI, 1.35 * Math.PI, 1.85 * Math.PI].forEach((ang) => {
        const ped = H.makeLabPedestal(0.24, pedTopY, -1.45);
        ped.position.set(Math.cos(ang) * m.Rm, 0, Math.sin(ang) * m.Rm);
        group.add(ped);
      });

      const coreMat = new THREE.MeshStandardMaterial({
        color: s.muRel > 1 ? 0x64748b : 0x38bdf8,
        metalness: s.muRel > 1 ? 0.68 : 0.14,
        roughness: 0.24,
        transparent: true,
        opacity: s.muRel > 1 ? (isCutView ? 0.56 : 0.24) : 0.14,
        side: THREE.DoubleSide,
        depthWrite: false
      });

      const openGap = isCutView ? 0.68 : 0;
      const arcSpan = Math.PI * 2 - openGap;

      if (m.isRect) {
        const hh = m.h * 0.5;
        const lathePts = [
          new THREE.Vector2(m.a, -hh),
          new THREE.Vector2(m.b, -hh),
          new THREE.Vector2(m.b, hh),
          new THREE.Vector2(m.a, hh),
          new THREE.Vector2(m.a, -hh)
        ];
        // Note: LatheGeometry puts (r*sin(phi), y, r*cos(phi)); phiStart puts cutaway toward +X/+Z front-right
        const latheGeo = new THREE.LatheGeometry(lathePts, 64, Math.PI * 0.5 + openGap * 0.5, arcSpan);
        group.add(new THREE.Mesh(latheGeo, coreMat));
        [-hh, hh].forEach((yy) => {
          group.add(makeCircleLoop(m.a, s.muRel > 1 ? 0x94a3b8 : 0x38bdf8, "y", 0.55).translateY(yy));
          group.add(makeCircleLoop(m.b, s.muRel > 1 ? 0x94a3b8 : 0x38bdf8, "y", 0.55).translateY(yy));
        });
        if (isCutView) {
          [Math.PI * 0.5 + openGap * 0.5, Math.PI * 0.5 + openGap * 0.5 + arcSpan].forEach((phi) => {
            const sP = Math.sin(phi), cP = Math.cos(phi);
            const capGeo = new THREE.BufferGeometry();
            capGeo.setAttribute("position", new THREE.Float32BufferAttribute([
              m.a * sP, -hh, m.a * cP,
              m.b * sP, -hh, m.b * cP,
              m.b * sP, hh, m.b * cP,
              m.a * sP, hh, m.a * cP
            ], 3));
            capGeo.setIndex([0, 1, 2, 0, 2, 3]);
            capGeo.computeVertexNormals();
            group.add(new THREE.Mesh(capGeo, new THREE.MeshStandardMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.42, side: THREE.DoubleSide, roughness: 0.25 })));
            const border = new THREE.LineLoop(
              new THREE.BufferGeometry().setFromPoints([
                new THREE.Vector3(m.a * sP, -hh, m.a * cP),
                new THREE.Vector3(m.b * sP, -hh, m.b * cP),
                new THREE.Vector3(m.b * sP, hh, m.b * cP),
                new THREE.Vector3(m.a * sP, hh, m.a * cP)
              ]),
              new THREE.LineBasicMaterial({ color: 0xfde047 })
            );
            group.add(border);
          });
        }
      } else {
        const torusGeo = new THREE.TorusGeometry(m.Rm, m.r0, 26, 64, arcSpan);
        const torusMesh = new THREE.Mesh(torusGeo, coreMat);
        torusMesh.rotation.x = Math.PI / 2;
        torusMesh.rotation.z = openGap * 0.5;
        group.add(torusMesh);
        group.add(makeCircleLoop(m.a, s.muRel > 1 ? 0x94a3b8 : 0x38bdf8, "y", 0.5));
        group.add(makeCircleLoop(m.b, s.muRel > 1 ? 0x94a3b8 : 0x38bdf8, "y", 0.5));
        if (isCutView) {
          [-openGap * 0.5, openGap * 0.5].forEach((aEnd) => {
            const cx = Math.cos(aEnd) * m.Rm;
            const cz = Math.sin(aEnd) * m.Rm;
            const cap = new THREE.Mesh(
              new THREE.CircleGeometry(m.r0, 28),
              new THREE.MeshStandardMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.42, side: THREE.DoubleSide, roughness: 0.25 })
            );
            cap.position.set(cx, 0, cz);
            cap.rotation.y = -aEnd;
            const rim = new THREE.Mesh(new THREE.TorusGeometry(m.r0, 0.02, 10, 28), new THREE.MeshBasicMaterial({ color: 0xfde047 }));
            rim.position.set(cx, 0, cz);
            rim.rotation.y = -aEnd;
            group.add(cap, rim);
          });
        }
      }

      // Continuous copper toroidal winding hugging core (rounded rectangle or circular), leaving open front window when cutaway
      const sgnPow = (val, e) => (val >= 0 ? 1 : -1) * Math.pow(Math.abs(val), e);
      const turns = s.turnsN;
      const uMin = isCutView ? openGap * 0.55 : 0;
      const uMax = isCutView ? Math.PI * 2 - openGap * 0.55 : Math.PI * 2;
      const coilPts = [];
      const nCoilPts = turns * 18;
      const wrR = m.isRect ? 0.59 : m.r0 + 0.04;
      const wrY = m.isRect ? m.h * 0.5 + 0.045 : m.r0 + 0.04;
      for (let i = 0; i <= nCoilPts; i++) {
        const frac = i / nCoilPts;
        const u = uMin + (uMax - uMin) * frac;
        const phi = -turns * Math.PI * 2 * frac;
        const localR = m.isRect ? wrR * sgnPow(Math.cos(phi), 0.42) : wrR * Math.cos(phi);
        const localY = m.isRect ? -wrY * sgnPow(Math.sin(phi), 0.42) : -wrY * Math.sin(phi);
        const rTot = m.Rm + localR;
        coilPts.push(new THREE.Vector3(rTot * Math.cos(u), localY, rTot * Math.sin(u)));
      }
      group.add(H.makeTube(coilPts, 0.024, 0xf59e0b, 0.98, false, { metalness: 0.84, roughness: 0.2 }));

      // Terminal leads to brass deck block
      const termPosA = new THREE.Vector3(coilPts[0].x * 1.04, -1.41, coilPts[0].z * 1.04);
      const termPosB = new THREE.Vector3(coilPts[coilPts.length - 1].x * 1.04, -1.41, coilPts[coilPts.length - 1].z * 1.04);
      group.add(
        H.makeTube([coilPts[0], termPosA], 0.022, 0xf59e0b),
        H.makeTube([coilPts[coilPts.length - 1], termPosB], 0.022, 0xf59e0b),
        H.makeTerminalPost(termPosA, 0xfbbf24, 0.05, 0.14),
        H.makeTerminalPost(termPosB, 0xfbbf24, 0.05, 0.14)
      );

      // Midplane y=0 dot/cross current legs (-Y inner bore at r=a, +Y outer rim at r=b matching RHR for CW B)
      const nMark = Math.min(12, turns);
      for (let i = 0; i < nMark; i++) {
        const ang = openGap * 0.5 + 0.2 + (i / nMark) * (Math.PI * 2 - openGap - 0.2);
        const iDot = H.makeSphere(0.052, 0xf87171, 0.96, 0.55, { segs: 10 });
        iDot.position.set(Math.cos(ang) * (m.a - 0.03), 0, Math.sin(ang) * (m.a - 0.03));
        const oDot = H.makeSphere(0.052, 0x38bdf8, 0.96, 0.55, { segs: 10 });
        oDot.position.set(Math.cos(ang) * (m.b + 0.03), 0, Math.sin(ang) * (m.b + 0.03));
        group.add(iDot, oDot);
      }

      // Confined magnetic B streamlines inside core: stronger near r=a (r1=1.38), weaker near r=b (r2=2.02)
      const rInnerB = 1.38;
      const rOuterB = 2.02;
      group.add(makeCircleLoop(rInnerB, 0x38bdf8, "y", 0.72), makeCircleLoop(rOuterB, 0x7dd3fc, "y", 0.52));
      for (let i = 0; i < 6; i++) {
        const ang = Math.PI * 0.25 + (i / 6) * Math.PI * 2;
        const tan = new THREE.Vector3(-Math.sin(ang), 0, Math.cos(ang));
        safeArrow(group, new THREE.Vector3(Math.cos(ang) * rInnerB, 0, Math.sin(ang) * rInnerB), tan, 0.52, 0x38bdf8, 0.026, 0.15, 0.065);
        safeArrow(group, new THREE.Vector3(Math.cos(ang) * rOuterB, 0, Math.sin(ang) * rOuterB), tan, 0.34, 0x7dd3fc, 0.02, 0.12, 0.05);
      }

      // Sliding Amperian contour C(r) in y=0 when analyzing 3 radial zones
      if (s.mode === "toroide_ampere") {
        const zone = s.rAmper < m.a ? "inside_hole" : s.rAmper <= m.b ? "in_core" : "outside";
        const ampCol = zone === "in_core" ? 0x34d399 : zone === "outside" ? 0xf59e0b : 0xf43f5e;
        const ampRing = new THREE.Mesh(
          new THREE.TorusGeometry(s.rAmper, 0.036, 12, 64),
          new THREE.MeshBasicMaterial({ color: ampCol })
        );
        ampRing.rotation.x = Math.PI / 2;
        const ampDisc = new THREE.Mesh(
          new THREE.CircleGeometry(s.rAmper, 64),
          new THREE.MeshBasicMaterial({ color: ampCol, transparent: true, opacity: zone === "in_core" ? 0.2 : 0.1, side: THREE.DoubleSide, depthWrite: false })
        );
        ampDisc.rotation.x = Math.PI / 2;
        group.add(ampRing, ampDisc);

        for (let k = 0; k < 4; k++) {
          const ang = (k / 4) * Math.PI * 2;
          safeArrow(
            group,
            new THREE.Vector3(Math.cos(ang) * s.rAmper, 0.04, Math.sin(ang) * s.rAmper),
            new THREE.Vector3(-Math.sin(ang), 0, Math.cos(ang)),
            0.36, ampCol, 0.024, 0.13, 0.055
          );
        }

        const zoneText = zone === "inside_hole"
          ? `Curva r = ${s.rAmper.toFixed(2)} m < a: I_enc = 0 ⇒ B = 0`
          : zone === "in_core"
            ? `Curva r = ${s.rAmper.toFixed(2)} m (en núcleo): I_enc = +NI ⇒ B ≠ 0`
            : `Curva r = ${s.rAmper.toFixed(2)} m > b: I_neta = +NI − NI = 0 ⇒ B = 0`;
        group.add(H.makeLabel(zoneText, new THREE.Vector3(0, 1.55, 0), { color: zone === "in_core" ? "#6ee7b7" : zone === "outside" ? "#fde047" : "#fda4af" }));
        group.add(H.makeLabel(`Rojo: −I (−y en r=a) · Celeste: +I (+y en r=b)`, new THREE.Vector3(0, -1.78, 0), { color: "#cbd5e1", scale: 0.84 }));
      } else {
        group.add(H.makeLabel(`Sección ${m.isRect ? "Rectangular" : "Circular"} · L = ${(m.L * 1e6).toFixed(1)} μH`, new THREE.Vector3(0, 1.55, 0), { color: "#fde047" }));
        group.add(H.makeLabel(`Corte: área efectiva de flujo Φ_B (μr = ${s.muRel})`, new THREE.Vector3(1.9, -1.15, 1.8), { color: "#7dd3fc", scale: 0.84 }));
      }

      const fluxBeads = [];
      [rInnerB, rOuterB].forEach((rf, ringIdx) => {
        const cnt = ringIdx === 0 ? 8 : 6;
        for (let i = 0; i < cnt; i++) {
          const fb = H.makeSphere(ringIdx === 0 ? 0.058 : 0.046, ringIdx === 0 ? 0x38bdf8 : 0x7dd3fc, 0.96, 0.65);
          group.add(fb);
          fluxBeads.push({ mesh: fb, r: rf, phase: i / cnt, speedScale: m.a / rf });
        }
      });
      const coilBeads = [];
      for (let i = 0; i < 14; i++) {
        const cb = H.makeSphere(0.052, 0xfacc15, 0.96, 0.65);
        group.add(cb);
        coilBeads.push({ mesh: cb, phase: i / 14 });
      }
      s._anim = { kind: "toroide", coilPts, fluxBeads, coilBeads };
    },

    update(dt, t, s) {
      const a = s._anim;
      if (!a) return;
      const spd = 0.25 * (s.currI / 4);
      if (a.kind === "solenoide") {
        const segs = a.helixPts.length - 1;
        a.coilBeads.forEach((cb) => {
          cb.phase = (cb.phase + dt * spd * 0.8) % 1;
          const fIdx = cb.phase * segs;
          const i0 = Math.floor(fIdx);
          cb.mesh.position.lerpVectors(a.helixPts[i0], a.helixPts[Math.min(segs, i0 + 1)], fIdx - i0);
        });
        a.solBeads.forEach((sb) => {
          sb.phase = (sb.phase + dt * spd * 1.6) % 1;
          sb.mesh.position.set(-a.Lsol * 0.5 + sb.phase * a.Lsol, sb.y, sb.z);
        });
      } else {
        a.fluxBeads.forEach((fb) => {
          fb.phase = (fb.phase + dt * spd * fb.speedScale) % 1;
          const ang = fb.phase * Math.PI * 2;
          fb.mesh.position.set(Math.cos(ang) * fb.r, 0, Math.sin(ang) * fb.r);
        });
        const segs = a.coilPts.length - 1;
        a.coilBeads.forEach((cb) => {
          cb.phase = (cb.phase + dt * spd * 0.75) % 1;
          const fIdx = cb.phase * segs;
          const i0 = Math.floor(fIdx);
          cb.mesh.position.lerpVectors(a.coilPts[i0], a.coilPts[Math.min(segs, i0 + 1)], fIdx - i0);
        });
      }
    },

    drawPlot(canvas, s) {
      if (s.mode === "solenoide") {
        const { ctx, T, toX, toY } = setupPlot(canvas, -3.5, 3.5, 0, 1.15, {
          title: "Solenoide: Perfil Axial B(x) / B₀ (Efecto Borde)",
          xLabel: "x [m]",
          yLabel: "B / B₀"
        });
        ctx.save();
        ctx.fillStyle = T.dark ? "rgba(56, 189, 248, 0.1)" : "rgba(29, 78, 216, 0.08)";
        ctx.fillRect(toX(-2.3), toY(1.15), toX(2.3) - toX(-2.3), toY(0) - toY(1.15));
        ctx.strokeStyle = T.muted;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(toX(-3.5), toY(1.0));
        ctx.lineTo(toX(3.5), toY(1.0));
        ctx.stroke();
        ctx.restore();

        const halfL = 2.3;
        const Rsol = 0.88;
        ctx.strokeStyle = T.teal;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        for (let i = 0; i <= 100; i++) {
          const x = -3.5 + (7.0 * i) / 100;
          const c1 = (x + halfL) / Math.sqrt((x + halfL) ** 2 + Rsol * Rsol);
          const c2 = (x - halfL) / Math.sqrt((x - halfL) ** 2 + Rsol * Rsol);
          const bNorm = 0.5 * (c1 - c2);
          if (i === 0) ctx.moveTo(toX(x), toY(bNorm));
          else ctx.lineTo(toX(x), toY(bNorm));
        }
        ctx.stroke();

        ctx.fillStyle = T.amber;
        [[-halfL, 0.5], [halfL, 0.5]].forEach(([xb, yb]) => {
          ctx.beginPath();
          ctx.arc(toX(xb), toY(yb), 5, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.fillStyle = T.text;
        ctx.fillText("Extremos: B = ½ B₀", toX(0.45), toY(0.56));
        return;
      }

      const m = this._toroidMetrics(s);
      const bMaxDisplay = m.bMax * 1e6;
      const yCeil = Math.max(10, bMaxDisplay * 1.18);
      const scaleUnit = yCeil >= 2000 ? 1e-3 : 1;
      const unitStr = scaleUnit < 1 ? "mT" : "μT";
      const yMax = yCeil * scaleUnit;

      const { ctx, T, toX, toY } = setupPlot(canvas, 0, 3.2, 0, yMax, {
        title: "Perfil Radial B(r) del Toroide (B = 0 en r < a y r > b)",
        xLabel: "r [m]",
        yLabel: `B [${unitStr}]`
      });

      ctx.save();
      ctx.fillStyle = T.dark ? "rgba(52, 211, 153, 0.1)" : "rgba(5, 150, 105, 0.08)";
      ctx.fillRect(toX(m.a), toY(yMax), toX(m.b) - toX(m.a), toY(0) - toY(yMax));
      ctx.strokeStyle = T.muted;
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      [m.a, m.b].forEach((rv) => {
        ctx.beginPath();
        ctx.moveTo(toX(rv), toY(0));
        ctx.lineTo(toX(rv), toY(yMax));
        ctx.stroke();
      });
      ctx.restore();

      ctx.strokeStyle = T.teal;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      const bTorAt = (r) => ((MU0 * s.muRel * s.turnsN * s.currI) / (2 * Math.PI * r)) * 1e6 * scaleUnit;
      const torPts = [[0, 0], [m.a - 1e-4, 0], [m.a + 1e-4, bTorAt(m.a)]];
      for (let i = 1; i < 60; i++) {
        const r = m.a + ((m.b - m.a) * i) / 60;
        torPts.push([r, bTorAt(r)]);
      }
      torPts.push([m.b - 1e-4, bTorAt(m.b)], [m.b + 1e-4, 0], [3.2, 0]);
      torPts.forEach(([r, val], idx) => {
        if (idx === 0) ctx.moveTo(toX(r), toY(val));
        else ctx.lineTo(toX(r), toY(val));
      });
      ctx.stroke();

      if (s.mode === "toroide_ampere") {
        const bCur = m.bAtR * 1e6 * scaleUnit;
        ctx.fillStyle = T.amber;
        ctx.beginPath();
        ctx.arc(toX(s.rAmper), toY(bCur), 5.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = T.text;
      ctx.fillText("a = 1.15 m", toX(m.a) + 4, toY(yMax * 0.92));
      ctx.fillText("b = 2.25 m", toX(m.b) + 4, toY(yMax * 0.92));
      ctx.fillStyle = T.green;
      ctx.fillText(`B ∝ 1/r (${unitStr})`, toX(1.38), toY(yMax * 0.82));
    },

    getReadout(s) {
      if (s.mode === "solenoide") {
        const Lsol = 4.6;
        const bCenter = MU0 * s.muRel * (s.turnsN / Lsol) * s.currI;
        const bStr = bCenter >= 1e-3 ? (bCenter * 1e3).toFixed(2) + " mT" : (bCenter * 1e6).toFixed(2) + " μT";
        return [
          { k: "Campo en centro B₀ = μ₀μr n I", v: bStr + ` (n = ${(s.turnsN / Lsol).toFixed(1)} esp/m)` },
          { k: "Campo en los extremos", v: "½ B₀ (efecto borde finito)" },
          { k: "Exterior medio", v: "≈ 0 (líneas muy dispersas)" }
        ];
      }
      const m = this._toroidMetrics(s);
      const fmtB = (valT) => (valT >= 1e-3 ? (valT * 1e3).toFixed(3) + " mT" : (valT * 1e6).toFixed(2) + " μT");
      const fmtL = (valH) => (valH >= 1e-3 ? (valH * 1e3).toFixed(2) + " mH" : (valH * 1e6).toFixed(1) + " μH");
      return [
        {
          k: s.mode === "toroide_ampere" ? `Campo en r = ${s.rAmper.toFixed(2)} m` : "Campo B_máx(a) / B_mín(b)",
          v: s.mode === "toroide_ampere" ? (m.inCore ? fmtB(m.bAtR) : "0.00 (I_neta enc = 0)") : `${fmtB(m.bMax)} / ${fmtB(m.bMin)}`
        },
        { k: `Autoinductancia L (${m.isRect ? "rect." : "circ."})`, v: fmtL(m.L) },
        { k: "Energía magnética U_B = ½LI²", v: (m.uMag * 1e3 >= 1 ? (m.uMag * 1e3).toFixed(2) + " mJ" : (m.uMag * 1e6).toFixed(1) + " μJ") }
      ];
    }
  };
})();
