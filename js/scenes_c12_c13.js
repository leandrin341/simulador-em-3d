(function () {
  "use strict";
  const EM = (window.EMSim = window.EMSim || {});
  EM.modules = EM.modules || {};
  const H = EM.H;

  // =========================================================================
  // 9. RESONANCIA RLC SERIE / PARALELO Y TANQUE LC (CLASE XII)
  // =========================================================================
  EM.modules.resonancia_rlc = {
    id: "resonancia_rlc",
    groupName: "Clase XII",
    title: "Resonancia RLC Serie, Paralelo y Tanque LC",
    subtitle: "X_L = X_C en f₀ · Factor de calidad Q = f₀/Δf · Puntos de media potencia (0,707) · Oscilación E ↔ B",
    camera: [5.4, 4.2, 6.2],
    state: {
      topology: "serie",
      freqRatio: 1.0,
      qFactor: 8,
      _animObj: null
    },
    controls: [
      {
        type: "select",
        key: "topology",
        label: "Circuito resonante",
        options: [
          { value: "serie", text: "RLC Serie (Z_mín = R, I_máx en f₀)" },
          { value: "paralelo", text: "RLC Paralelo / Antiresonancia (Z_máx = R en f₀)" },
          { value: "tanque", text: "Circuito Tanque LC ideal (energía E ↔ B)" }
        ]
      },
      { type: "range", key: "freqRatio", label: "Frecuencia normalizada f / f₀", min: 0.4, max: 1.8, step: 0.02, unit: "", visibleWhen: (s) => s.topology !== "tanque" },
      { type: "range", key: "qFactor", label: "Factor de calidad Q = f₀ / Δf", min: 2, max: 20, step: 1, unit: "", visibleWhen: (s) => s.topology !== "tanque" },
      { type: "button", key: "btnTuneRes", label: "Sintonizar exactamente en f = f₀", visibleWhen: (s) => s.topology !== "tanque" }
    ],
    formulaHtml:
      "• <b>Frecuencia de resonancia:</b> <b>ω₀L = 1/(ω₀C) ⇒ f₀ = 1 / (2π√(LC))</b><br/>" +
      "• <b>Factor de calidad y ancho de banda:</b> <b>Q = f₀ / Δf</b> (Δf entre los puntos donde la respuesta cae a <b>0,707 = 1/√2</b>, es decir −3 dB).<br/>" +
      "• En <b>RLC serie</b> con f = f₀: Z = R (mínima) e I es máxima; además V<sub>L</sub> = V<sub>C</sub> = Q·V<sub>in</sub>.",
    biblioHtml:
      "<b>Cátedra FEM (UHI):</b> Clase XII (Resonancia Serie, Paralelo y Factor Q).<br/>" +
      "<b>Bibliografía:</b> Young &amp; Freedman (Sears-Zemansky), Cap. 31 (Resonancia CA) · Sadiku, <i>Fundamentos de Circuitos Eléctricos</i>, Cap. 14.",
    examNote:
      "Clase XII y Finales: En resonancia (f = f0) las reactancias inductiva y capacitiva se cancelan en magnitud (XL = XC). A mayor Q, más angosto es el ancho de banda Δf y más selectivo es el filtro.",
    onAction: function (key, s) {
      if (key === "btnTuneRes") {
        s.freqRatio = 1.0;
        return true;
      }
      return false;
    },
    _evalResponse: function (s) {
      const u = s.freqRatio;
      const Q = s.topology === "tanque" ? 25 : s.qFactor;
      const detune = Q * (u - 1 / u);
      const normMag = 1 / Math.sqrt(1 + detune * detune); // I/Imax (series) or |Z|/Zmax (parallel)
      const phase = -Math.atan(detune);
      return { normMag, detune, phase, Q };
    },
    build: function (group, s) {
      // Dark insulated circuit lab board with brass binding posts at corners & corner standoffs
      const boardGeo = new THREE.BoxGeometry(6.1, 0.08, 3.85);
      const board = new THREE.Mesh(
        boardGeo,
        new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.22, roughness: 0.65 })
      );
      board.position.y = -0.18;
      H.addEdges(board, 0x475569, 0.65);
      group.add(board);
      [[-2.8, -1.7], [2.8, -1.7], [2.8, 1.7], [-2.8, 1.7]].forEach(function ([sx, sz]) {
        const foot = H.makeLabPedestal(0.16, -0.22, -0.42);
        foot.position.set(sx, 0, sz);
        group.add(foot);
      });

      const loopMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.78, roughness: 0.24 });
      const addSeg = function (p1, p2, r) {
        const dir = new THREE.Vector3().subVectors(p2, p1);
        const len = dir.length();
        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(r || 0.045, r || 0.045, len, 12), loopMat);
        cyl.position.copy(p1).add(p2).multiplyScalar(0.5);
        cyl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
        group.add(cyl);
      };

      const pts = [
        new THREE.Vector3(-2.6, 0, -1.5),
        new THREE.Vector3(2.6, 0, -1.5),
        new THREE.Vector3(2.6, 0, 1.5),
        new THREE.Vector3(-2.6, 0, 1.5)
      ];
      addSeg(pts[0], pts[1]);
      addSeg(pts[1], pts[2]);
      addSeg(pts[2], pts[3]);
      addSeg(pts[3], pts[0]);
      pts.forEach(function (cp) {
        const post = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 0.08, 0.16, 16),
          new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.85, roughness: 0.2 })
        );
        post.position.copy(cp);
        group.add(post);
      });

      if (s.topology === "paralelo") {
        addSeg(new THREE.Vector3(-0.7, 0, -1.5), new THREE.Vector3(-0.7, 0, 1.5));
        addSeg(new THREE.Vector3(0.9, 0, -1.5), new THREE.Vector3(0.9, 0, 1.5));
        [-0.7, 0.9].forEach(function (bx) {
          [-1.5, 1.5].forEach(function (bz) {
            const node = H.makeSphere(0.085, 0xfbbf24, 1.0, 0.25);
            node.position.set(bx, 0, bz);
            group.add(node);
          });
        });
      }

      if (s.topology !== "tanque") {
        const src = new THREE.Mesh(
          new THREE.CylinderGeometry(0.32, 0.34, 0.34, 24),
          new THREE.MeshStandardMaterial({ color: 0x2563eb, emissive: 0x1d4ed8, emissiveIntensity: 0.35, metalness: 0.45, roughness: 0.3 })
        );
        src.position.set(-2.6, 0.14, 0);
        const srcRing = H.makeWireRing(0.32, 0x93c5fd, "y", 0.85);
        srcRing.position.set(-2.6, 0.315, 0);
        group.add(src, srcRing);
        group.add(H.makeLabel(s.topology === "paralelo" ? "Fuente CA I_s(f)" : "Fuente CA V_s(f)", new THREE.Vector3(-2.6, 0.9, 0), { color: "#93c5fd" }));

        // Realistic ceramic resistor with color bands
        const resPos = s.topology === "serie" ? new THREE.Vector3(0, 0.05, -1.5) : new THREE.Vector3(-0.7, 0.05, 0);
        const res = H.makeResistor(0.92, 0.13, s.topology === "paralelo" ? "z" : "x");
        res.position.copy(resPos);
        group.add(res);
        group.add(H.makeLabel("R", resPos.clone().add(new THREE.Vector3(0, 0.52, 0)), { color: "#fca5a5" }));
      }

      // Inductor L (coil + dark ferrite core)
      const indPos = s.topology === "serie" ? new THREE.Vector3(2.6, 0.06, 0) : new THREE.Vector3(0.9, 0.06, 0);
      const coil = H.makeCoil(0.38, 1.4, 8, 0.055, 0xf59e0b, "z");
      coil.position.copy(indPos);
      const coreRod = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.18, 1.38, 18),
        new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.35, transparent: true, opacity: 0.55 })
      );
      coreRod.rotation.x = Math.PI / 2;
      coreRod.position.copy(indPos);
      group.add(coreRod, coil);
      group.add(H.makeLabel("Inductor L (B magnético)", indPos.clone().add(new THREE.Vector3(-0.35, 0.95, 0)), { color: "#fcd34d" }));

      // Capacitor C (brushed plates + translucent dielectric core + dynamic polarity tinting)
      const capPos = s.topology === "serie" ? new THREE.Vector3(0, 0, 1.5) : new THREE.Vector3(2.6, 0, 0);
      const plateGeo = new THREE.BoxGeometry(0.08, 0.88, 0.88);
      const pAMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.25, metalness: 0.65, roughness: 0.25 });
      const pBMat = new THREE.MeshStandardMaterial({ color: 0xf87171, emissive: 0xdc2626, emissiveIntensity: 0.25, metalness: 0.65, roughness: 0.25 });
      const pA = new THREE.Mesh(plateGeo, pAMat);
      const pB = new THREE.Mesh(plateGeo, pBMat);
      const dielPlate = new THREE.Mesh(
        new THREE.BoxGeometry(0.3, 0.82, 0.82),
        new THREE.MeshStandardMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.15, roughness: 0.15, depthWrite: false })
      );
      if (s.topology === "serie") {
        pA.position.copy(capPos).add(new THREE.Vector3(-0.22, 0.2, 0));
        pB.position.copy(capPos).add(new THREE.Vector3(0.22, 0.2, 0));
        dielPlate.position.copy(capPos).add(new THREE.Vector3(0, 0.2, 0));
      } else {
        pA.rotation.y = Math.PI / 2;
        pB.rotation.y = Math.PI / 2;
        dielPlate.rotation.y = Math.PI / 2;
        pA.position.copy(capPos).add(new THREE.Vector3(0, 0.2, -0.22));
        pB.position.copy(capPos).add(new THREE.Vector3(0, 0.2, 0.22));
        dielPlate.position.copy(capPos).add(new THREE.Vector3(0, 0.2, 0));
      }
      H.addEdges(pA, 0x7dd3fc, 0.55);
      H.addEdges(pB, 0xfca5a5, 0.55);
      group.add(dielPlate, pA, pB);
      group.add(H.makeLabel("Capacitor C (E eléctrico)", capPos.clone().add(new THREE.Vector3(0, 1.05, 0)), { color: "#7dd3fc" }));

      // Tank resonance energy halo (in lossless tank topology)
      if (s.topology === "tanque") {
        const aura = new THREE.Mesh(
          new THREE.TorusGeometry(1.15, 0.025, 10, 48),
          new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.35 })
        );
        aura.rotation.x = Math.PI / 2;
        aura.position.y = 0.02;
        group.add(aura);
      }

      const bArrows = [];
      [-0.1, 0, 0.1].forEach(function (off) {
        const arr = H.makeArrow(indPos.clone().add(new THREE.Vector3(off, 0, -0.8)), new THREE.Vector3(0, 0, 1), 1.6, 0xfacc15, 0.028, 0.18, 0.075);
        group.add(arr);
        bArrows.push({ arr, off });
      });

      const eArrows = [];
      [-0.22, 0.22].forEach(function (yOff) {
        const dir = s.topology === "serie" ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1);
        const orig = capPos.clone().add(s.topology === "serie" ? new THREE.Vector3(-0.18, 0.2 + yOff, 0) : new THREE.Vector3(0, 0.2 + yOff, -0.18));
        const arr = H.makeArrow(orig, dir, 0.36, 0x38bdf8, 0.025, 0.12, 0.055);
        group.add(arr);
        eArrows.push({ arr, capPos, yOff });
      });

      const beads = [];
      for (let i = 0; i < 12; i++) {
        const b = H.makeSphere(0.072, 0x34d399, 1.0, 0.45);
        group.add(b);
        beads.push(b);
      }
      const branchBeads = [];
      if (s.topology === "paralelo") {
        [-0.7, 0.9].forEach(function (bx) {
          for (let k = 0; k < 4; k++) {
            const bb = H.makeSphere(0.062, bx < 0 ? 0xf87171 : 0xfbbf24, 0.95, 0.45);
            group.add(bb);
            branchBeads.push({ mesh: bb, bx: bx, idx: k });
          }
        });
      }

      s._animObj = { bArrows, eArrows, beads, branchBeads, pAMat, pBMat, indPos, capPos };
    },
    update: function (dt, t, s) {
      const a = s._animObj;
      if (!a) return;
      const resp = this._evalResponse(s);
      const w = 3.2 * (s.topology === "tanque" ? 1.0 : s.freqRatio);
      const ampB = s.topology === "tanque" ? 1.0 : Math.max(0.15, resp.normMag);
      const oscI = ampB * Math.cos(w * t + resp.phase);
      const oscV = ampB * Math.sin(w * t + resp.phase);

      if (a.pAMat && a.pBMat) {
        const polSgn = s.topology === "serie" ? -1 : 1;
        const uV = 0.5 + 0.5 * polSgn * Math.max(-1, Math.min(1, oscV * 1.25));
        a.pAMat.color.lerpColors(new THREE.Color(0x38bdf8), new THREE.Color(0xf87171), uV);
        a.pBMat.color.lerpColors(new THREE.Color(0xf87171), new THREE.Color(0x38bdf8), uV);
      }

      const bValL = s.topology === "paralelo" ? -(ampB / Math.max(0.4, s.freqRatio)) * Math.cos(w * t + resp.phase) : oscI;
      a.bArrows.forEach(function (item) {
        const mag = Math.max(0.05, Math.min(1.5, Math.abs(bValL)));
        item.arr.visible = Math.abs(bValL) > 0.04;
        item.arr.scale.set(1, mag, 1);
        item.arr.rotation.x = bValL >= 0 ? Math.PI / 2 : -Math.PI / 2;
        item.arr.position.set(a.indPos.x + item.off, a.indPos.y, a.indPos.z + (bValL >= 0 ? -0.8 * mag : 0.8 * mag));
      });

      a.eArrows.forEach(function (item) {
        const mag = Math.max(0.06, Math.abs(oscV));
        item.arr.visible = Math.abs(oscV) > 0.04;
        item.arr.scale.set(1, mag, 1);
        if (s.topology === "serie") {
          item.arr.rotation.z = oscV >= 0 ? Math.PI / 2 : -Math.PI / 2;
          item.arr.position.set(item.capPos.x + (oscV >= 0 ? 0.18 * mag : -0.18 * mag), item.capPos.y + 0.2 + item.yOff, item.capPos.z);
        } else {
          item.arr.rotation.x = oscV >= 0 ? Math.PI / 2 : -Math.PI / 2;
          item.arr.position.set(item.capPos.x, item.capPos.y + 0.2 + item.yOff, item.capPos.z + (oscV >= 0 ? -0.18 * mag : 0.18 * mag));
        }
      });

      const disp = 0.45 * ampB * Math.sin(w * t + resp.phase);
      const perim = 2 * (5.2 + 3.0);
      const posOnRect = function (u) {
        let p = ((u % perim) + perim) % perim;
        if (p < 5.2) return new THREE.Vector3(-2.6 + p, 0, -1.5);
        p -= 5.2;
        if (p < 3.0) return new THREE.Vector3(2.6, 0, -1.5 + p);
        p -= 3.0;
        if (p < 5.2) return new THREE.Vector3(2.6 - p, 0, 1.5);
        p -= 5.2;
        return new THREE.Vector3(-2.6, 0, 1.5 - p);
      };
      if (s.topology === "paralelo") {
        const uRatio = Math.max(0.4, s.freqRatio);
        const halfN = Math.floor(a.beads.length / 2);
        const dispSrc = 0.36 * Math.sin(w * t);
        const dispCap = Math.min(0.85, 0.36 * uRatio * ampB) * Math.sin(w * t + resp.phase);
        a.beads.forEach(function (b, idx) {
          if (idx < halfN) {
            const frac = ((idx / halfN) + dispSrc + 4) % 1;
            b.position.set(-2.6, 0, 1.2 - frac * 2.4);
          } else {
            const frac = (((idx - halfN) / (a.beads.length - halfN)) + dispCap + 4) % 1;
            b.position.set(2.6, 0, -1.2 + frac * 2.4);
          }
        });
      } else {
        a.beads.forEach(function (b, idx) {
          const u = (idx / a.beads.length) * perim + disp * 2.2;
          b.position.copy(posOnRect(u));
        });
      }
      if (a.branchBeads && a.branchBeads.length > 0) {
        const uRatio = Math.max(0.4, s.freqRatio);
        a.branchBeads.forEach(function (bb) {
          // Parallel KCL: I_R ~ +sin(wt+phi) (disp ~ -cos), I_L ~ -(1/u)cos(wt+phi) (disp ~ -(1/u)sin)
          const brDisp = bb.bx < 0
            ? -0.34 * ampB * Math.cos(w * t + resp.phase)
            : -(0.34 * ampB / uRatio) * Math.sin(w * t + resp.phase);
          const zVal = -1.2 + (((bb.idx / 4) + brDisp + 4) % 1) * 2.4;
          bb.mesh.position.set(bb.bx, 0, zVal);
        });
      }
    },
    drawPlot: function (canvas, s, t) {
      if (s.topology === "tanque") {
        const w0 = 3.2;
        const { ctx, T, toX, toY } = H.drawPlotAxes(canvas, 0, 2.5, 0, 1.12, {
          title: "Tanque LC Ideal: Intercambio U_E(t) [cian] ↔ U_B(t) [ámbar] (U_tot = cte)",
          xLabel: "t [s]",
          yLabel: "U / U_tot"
        });
        const traceE = function (isMag, col) {
          ctx.strokeStyle = col;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          for (let i = 0; i <= 100; i++) {
            const u = (2.5 * i) / 100;
            const ph = w0 * ((t || 0) + u);
            const val = isMag ? Math.pow(Math.cos(ph), 2) : Math.pow(Math.sin(ph), 2);
            if (i === 0) ctx.moveTo(toX(u), toY(val));
            else ctx.lineTo(toX(u), toY(val));
          }
          ctx.stroke();
        };
        traceE(true, T.amber);
        traceE(false, T.teal);
        ctx.strokeStyle = T.green;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(toX(0), toY(1.0));
        ctx.lineTo(toX(2.5), toY(1.0));
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.font = "600 11px Inter, sans-serif";
        ctx.fillStyle = T.teal;
        ctx.fillText("U_E (capacitor)", toX(0.1), toY(1.05));
        ctx.fillStyle = T.amber;
        ctx.fillText("U_B (inductor)", toX(1.1), toY(1.05));
        return;
      }
      const Q = s.qFactor;
      const { ctx, T, toX, toY } = H.drawPlotAxes(canvas, 0.4, 1.8, 0, 1.08, {
        title: s.topology === "paralelo" ? "Selectividad |Z(f)|/Zmáx y Ancho de Banda Δf" : "Curva de Resonancia I(f)/Imáx y Ancho de Banda Δf",
        xLabel: "f / f₀",
        yLabel: s.topology === "paralelo" ? "|Z|/Zmáx" : "I/Imáx"
      });

      // Shaded -3 dB passband region
      ctx.fillStyle = T.dark ? "rgba(56, 189, 248, 0.12)" : "rgba(29, 78, 216, 0.09)";
      ctx.beginPath();
      let startedFill = false;
      for (let i = 0; i <= 80; i++) {
        const u = 0.4 + (1.4 * i) / 80;
        const det = Q * (u - 1 / u);
        const val = 1 / Math.sqrt(1 + det * det);
        if (val >= 0.707) {
          if (!startedFill) {
            ctx.moveTo(toX(u), toY(0.707));
            startedFill = true;
          }
          ctx.lineTo(toX(u), toY(val));
        } else if (startedFill) {
          ctx.lineTo(toX(u), toY(0.707));
          break;
        }
      }
      ctx.closePath();
      ctx.fill();

      const y707 = toY(0.707);
      ctx.strokeStyle = T.muted;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(toX(0.4), y707);
      ctx.lineTo(toX(1.8), y707);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = T.muted;
      ctx.font = "13px Inter, sans-serif";
      ctx.fillText("0,707 (-3 dB · Δf)", toX(0.42), y707 - 6);

      ctx.strokeStyle = T.teal;
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i <= 80; i++) {
        const u = 0.4 + (1.4 * i) / 80;
        const det = Q * (u - 1 / u);
        const val = 1 / Math.sqrt(1 + det * det);
        if (i === 0) ctx.moveTo(toX(u), toY(val));
        else ctx.lineTo(toX(u), toY(val));
      }
      ctx.stroke();

      const xRes = toX(1.0);
      ctx.strokeStyle = T.green;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(xRes, toY(1.08));
      ctx.lineTo(xRes, toY(0));
      ctx.stroke();
      ctx.setLineDash([]);

      // Bandwidth Δf bracket between f1 and f2
      const halfBW = 1 / (2 * Q);
      const u1 = Math.max(0.4, Math.sqrt(1 + halfBW * halfBW) - halfBW);
      const u2 = Math.min(1.8, Math.sqrt(1 + halfBW * halfBW) + halfBW);
      if (u2 - u1 > 0.04) {
        ctx.strokeStyle = T.teal;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(toX(u1), y707);
        ctx.lineTo(toX(u2), y707);
        ctx.moveTo(toX(u1), y707 - 5);
        ctx.lineTo(toX(u1), y707 + 5);
        ctx.moveTo(toX(u2), y707 - 5);
        ctx.lineTo(toX(u2), y707 + 5);
        ctx.stroke();
        ctx.fillStyle = T.teal;
        ctx.font = "600 12px Inter, sans-serif";
        ctx.fillText("Δf", (toX(u1) + toX(u2)) * 0.5 - 7, y707 - 7);
      }

      const cur = this._evalResponse(s).normMag;
      ctx.strokeStyle = T.muted;
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(toX(s.freqRatio), toY(0));
      ctx.lineTo(toX(s.freqRatio), toY(cur));
      ctx.lineTo(toX(0.4), toY(cur));
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = T.amber;
      ctx.beginPath();
      ctx.arc(toX(s.freqRatio), toY(cur), 6.5, 0, Math.PI * 2);
      ctx.fill();
    },
    getReadout: function (s) {
      if (s.topology === "tanque") {
        return [
          { k: "Frecuencia libre", v: "ω₀ = 1 / √(LC) (oscila sin fuente)" },
          { k: "Factor de calidad Q", v: "Ideal Q → ∞ (R = 0 · sin pérdidas)" },
          { k: "Balance energético", v: "U_E + U_B = ½CV² + ½LI² = cte" },
          { k: "Fase entre L y C", v: "I y V en cuadratura exacta (90°)" }
        ];
      }
      const resp = this._evalResponse(s);
      const u = s.freqRatio;
      const dom = Math.abs(u - 1.0) < 0.015 ? "RESONANCIA EXACTA (XL = XC)" : u > 1 ? "Inductiva (XL > XC)" : "Capacitiva (XC > XL)";
      const vL = u * resp.Q * resp.normMag;
      const vC = (resp.Q * resp.normMag) / Math.max(0.4, u);
      return [
        { k: "Frecuencia relativa f/f₀", v: u.toFixed(2) + " → " + dom },
        { k: s.topology === "paralelo" ? "Impedancia |Z|/R" : "Corriente I/Imáx", v: (resp.normMag * 100).toFixed(1) + "%" },
        { k: "Ancho de banda Δf / f₀", v: (1 / resp.Q).toFixed(3) + " (Q = " + resp.Q + ")" },
        {
          k: s.topology === "paralelo" ? "Corrientes ramas IL, IC / Is" : "Tensiones VL, VC / Vin",
          v: `VL/IL=${vL.toFixed(2)}× · VC/IC=${vC.toFixed(2)}×`
        }
      ];
    }
  };

  // =========================================================================
  // 10. GUÍAS DE ONDAS (TE / TM) Y ANTENAS / RADIACIÓN (CLASE XII)
  // =========================================================================
  EM.modules.guias_radiacion = {
    id: "guias_radiacion",
    groupName: "Clase XII",
    title: "Guías de Ondas (TE/TM) y Antena Dipolo λ/2",
    subtitle: "Frecuencia de corte fc · Reflexión oblicua θ · Modos TE vs TM · Diagrama toroidal S ∝ sen²θ / r²",
    camera: [5.8, 3.8, 6.4],
    state: {
      mode: "guia",
      waveMode: "TE",
      freqNorm: 1.45,
      obsTheta: 90,
      _animObj: null
    },
    controls: [
      {
        type: "segmented",
        key: "mode",
        label: "Sistema radiante / guiado",
        options: [
          { value: "guia", text: "Guía de ondas (TE/TM)" },
          { value: "antena", text: "Antena Dipolo λ/2" }
        ]
      },
      {
        type: "segmented",
        key: "waveMode",
        label: "Polarización en guía",
        visibleWhen: (s) => s.mode === "guia",
        options: [
          { value: "TE", text: "Modo TE (Ez = 0)" },
          { value: "TM", text: "Modo TM (Hz = 0)" }
        ]
      },
      { type: "range", key: "freqNorm", label: "Frecuencia f / fc (corte en 1,0)", min: 0.7, max: 2.2, step: 0.05, unit: "", visibleWhen: (s) => s.mode === "guia" },
      { type: "range", key: "obsTheta", label: "Ángulo de observación θ (respecto eje)", min: 5, max: 90, step: 5, unit: "°", visibleWhen: (s) => s.mode === "antena" }
    ],
    formulaHtml:
      "• <b>Guía de ondas:</b> Actúa como filtro pasa-altos. Propagación solo si <b>f &gt; f<sub>c</sub></b> (λ₀ &lt; λ<sub>0c</sub> = 2b/n).<br/>" +
      "• <b>Onda plana oblicua:</b> <b>sen θ = λ₀ / λ<sub>0c</sub> = f<sub>c</sub> / f</b> (θ respecto al eje z; TE: E<sub>z</sub>=0; TM: H<sub>z</sub>=0). Para f ≤ f<sub>c</sub> es evanescente.<br/>" +
      "• <b>Dipolo λ/2:</b> Patrón exacto <b>E(θ) ∝ cos((π/2)cos θ) / sen θ</b>, <b>S(θ) ∝ |E(θ)|²</b> (HPBW ≈ 78°, D = 1,64, R<sub>r</sub> ≈ 73 Ω).",
    biblioHtml:
      "<b>Cátedra FEM (UHI):</b> Clase XII (Guías de Ondas TE/TM y Antenas Dipolo).<br/>" +
      "<b>Bibliografía:</b> D. K. Cheng, <i>Fundamentos de Electromagnetismo</i>, Caps. 10–11 · C. A. Balanis, <i>Antenna Theory</i>, Cap. 4.",
    examNote:
      "Clase XII & Parcial 2 (3a): Una guía de ondas no soporta modo TEM (requiere al menos 2 conductores como el coaxil); solo propaga TE y TM por encima de su frecuencia de corte fc. Un dipolo λ/2 tiene Rr ≈ 73 Ω, adaptándose casi directo a cable coaxil de 75 Ω.",
    build: function (group, s) {
      if (s.mode === "guia") {
        // Metallic rectangular waveguide with translucent walls (depthWrite: false), flanges, cradle pedestals & SMA probe
        group.add(H.makeBenchBase(2.7, 7.8, -1.72, { color: 0x161f2e, edgeColor: 0x475569 }));
        [-2.5, 2.5].forEach(function (pz) {
          const ped = H.makeLabPedestal(0.32, -1.25, -1.72);
          ped.position.z = pz;
          group.add(ped);
        });
        const wallMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.75, roughness: 0.28, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false });
        const bHeight = 2.4;
        const lengthZ = 7.4;

        const topW = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.1, lengthZ), wallMat);
        topW.position.y = bHeight / 2;
        const botW = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.1, lengthZ), wallMat);
        botW.position.y = -bHeight / 2;
        const backW = new THREE.Mesh(new THREE.BoxGeometry(0.1, bHeight, lengthZ), wallMat);
        backW.position.x = -1.0;
        group.add(topW, botW, backW);

        // Waveguide flanges & hex bolts at both ends
        const flangeMat = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.84, roughness: 0.22 });
        const boltMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.88, roughness: 0.2 });
        [-lengthZ / 2, lengthZ / 2].forEach(function (fz) {
          const topF = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.18, 0.14), flangeMat);
          topF.position.set(0, bHeight / 2 + 0.08, fz);
          const botF = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.18, 0.14), flangeMat);
          botF.position.set(0, -bHeight / 2 - 0.08, fz);
          const backF = new THREE.Mesh(new THREE.BoxGeometry(0.18, bHeight + 0.34, 0.14), flangeMat);
          backF.position.set(-1.12, 0, fz);
          group.add(topF, botF, backF);
          [[-1.08, bHeight / 2 + 0.08], [1.08, bHeight / 2 + 0.08], [-1.08, -bHeight / 2 - 0.08], [1.08, -bHeight / 2 - 0.08]].forEach(function ([bx, by]) {
            const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.22, 6), boltMat);
            bolt.rotation.x = Math.PI / 2;
            bolt.position.set(bx, by, fz);
            group.add(bolt);
          });
        });

        // Coaxial SMA launch probe + top nut on wall near z = -3.15
        const probePin = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.85, 14), flangeMat);
        probePin.position.set(0, bHeight / 2 - 0.25, -3.15);
        const probeCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.22, 16), boltMat);
        probeCollar.position.set(0, bHeight / 2 + 0.14, -3.15);
        const probeCap = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.09, 6), flangeMat);
        probeCap.position.set(0, bHeight / 2 + 0.28, -3.15);
        group.add(probePin, probeCollar, probeCap);

        const edges = new THREE.LineSegments(
          new THREE.EdgesGeometry(new THREE.BoxGeometry(2.0, bHeight, lengthZ)),
          new THREE.LineBasicMaterial({ color: 0x94a3b8 })
        );
        group.add(edges);

        const cutoff = s.freqNorm <= 1.001;
        const rayBeads = [];
        let rayPts = [];
        if (!cutoff) {
          const sinT = Math.min(0.96, 1.0 / s.freqNorm);
          const cosT = Math.sqrt(1 - sinT * sinT);
          const slopeYperZ = sinT / Math.max(0.18, cosT);

          let z = -3.6;
          let y = -bHeight / 2 + 0.08;
          let dirY = 1;
          rayPts.push(new THREE.Vector3(0, y, z));
          const ySpan = bHeight - 0.16;
          for (let step = 0; step < 12 && z < 3.6; step++) {
            const dzToWall = ySpan / slopeYperZ;
            if (z + dzToWall >= 3.6) {
              const remZ = 3.6 - z;
              y += dirY * remZ * slopeYperZ;
              rayPts.push(new THREE.Vector3(0, y, 3.6));
              break;
            }
            z += dzToWall;
            y += dirY * ySpan;
            rayPts.push(new THREE.Vector3(0, y, z));
            const dot = H.makeSphere(0.075, 0xf472b6, 1.0, 0.45);
            dot.position.set(0, y, z);
            group.add(dot);
            dirY = -dirY;
          }
          group.add(H.makeTube(rayPts, 0.032, 0xfacc15, 0.92, false));
          for (let rb = 0; rb < 4; rb++) {
            const rMesh = H.makeSphere(0.085, 0xfef08a, 0.98, 0.7);
            group.add(rMesh);
            rayBeads.push({ mesh: rMesh, phase: rb / 4 });
          }
          group.add(H.makeLabel("Rayo reflejado (sen θ = fc / f)", new THREE.Vector3(0, 1.65, -1.2), { color: "#facc15" }));
        } else {
          // Procedural evanescent decay gradient texture exp(-alpha * z)
          const evC = document.createElement("canvas");
          evC.width = 128;
          evC.height = 16;
          const evCtx = evC.getContext("2d");
          const gr = evCtx.createLinearGradient(0, 0, 128, 0);
          gr.addColorStop(0.0, "rgba(239, 68, 68, 0.65)");
          gr.addColorStop(0.4, "rgba(239, 68, 68, 0.25)");
          gr.addColorStop(1.0, "rgba(239, 68, 68, 0.0)");
          evCtx.fillStyle = gr;
          evCtx.fillRect(0, 0, 128, 16);
          const evTex = new THREE.CanvasTexture(evC);
          const evBox = new THREE.Mesh(
            new THREE.BoxGeometry(1.7, 2.0, 3.6),
            new THREE.MeshBasicMaterial({ map: evTex, transparent: true, opacity: 0.72, depthWrite: false })
          );
          evBox.rotation.y = -Math.PI / 2;
          evBox.position.z = -1.9;
          group.add(evBox);
          group.add(H.makeLabel("CORTE (f ≤ fc): Onda evanescente exp(−αz)", new THREE.Vector3(0, 1.65, 0), { color: "#fca5a5" }));
        }

        const arrows = [];
        for (let iz = 0; iz < 10; iz++) {
          const z = -3.2 + iz * 0.7;
          const isE = s.waveMode === "TE";
          if (isE) {
            // TE01: Ex ~ cos(pi*y/b) cos(wt - bz), Hz ~ sin(pi*y/b) sin(wt - bz)
            [-0.42, 0, 0.42].forEach(function (yOff) {
              const profile = Math.cos((yOff / 1.15) * (Math.PI / 2));
              const len1 = 0.85 * Math.max(0.35, profile);
              const arr = H.makeArrow(new THREE.Vector3(-len1 * 0.5, yOff, z), new THREE.Vector3(1, 0, 0), len1, 0xfacc15, 0.028, 0.15, 0.065);
              group.add(arr);
              arrows.push({ arr, yOff, z, axis: "x", profile, len: len1, quad: false });
            });
            [-0.58, 0.58].forEach(function (yOff) {
              const profile = Math.abs(Math.sin((yOff / 1.15) * (Math.PI / 2)));
              const len2 = 0.65 * Math.max(0.35, profile);
              const arr2 = H.makeArrow(new THREE.Vector3(0, yOff, z - len2 * 0.5), new THREE.Vector3(0, 0, 1), len2, 0x38bdf8, 0.024, 0.13, 0.055);
              group.add(arr2);
              arrows.push({ arr: arr2, yOff, z, axis: "z", profile, len: len2, quad: true, signProf: yOff > 0 ? 1 : -1 });
            });
          } else {
            // TM11 profile slice: Ez ~ cos(pi*y/b) cos(wt - bz) [vanishes at PEC walls], Hx ~ sin(pi*y/b) sin(wt - bz)
            [-0.42, 0, 0.42].forEach(function (yOff) {
              const profile = Math.cos((yOff / 1.15) * (Math.PI / 2));
              const len1 = 0.82 * Math.max(0.35, profile);
              const arr = H.makeArrow(new THREE.Vector3(0, yOff, z - len1 * 0.5), new THREE.Vector3(0, 0, 1), len1, 0xfacc15, 0.028, 0.15, 0.065);
              group.add(arr);
              arrows.push({ arr, yOff, z, axis: "z", profile, len: len1, quad: false });
            });
            [-0.58, 0.58].forEach(function (yOff) {
              const profile = Math.abs(Math.sin((yOff / 1.15) * (Math.PI / 2)));
              const len2 = 0.68 * Math.max(0.35, profile);
              const arr2 = H.makeArrow(new THREE.Vector3(-len2 * 0.5, yOff, z), new THREE.Vector3(1, 0, 0), len2, 0x38bdf8, 0.024, 0.13, 0.055);
              group.add(arr2);
              arrows.push({ arr: arr2, yOff, z, axis: "x", profile, len: len2, quad: true, signProf: yOff > 0 ? 1 : -1 });
            });
          }
        }

        group.add(
          H.makeLabel(
            s.waveMode === "TE" ? "Modo TE: E transversal (amarillo), Hz ≠ 0 (celeste)" : "Modo TM: H transversal (celeste), Ez ≠ 0 (amarillo)",
            new THREE.Vector3(0, -1.95, 0),
            { color: "#e2e8f0" }
          )
        );
        s._animObj = { mode: "guia", arrows, cutoff, rayPts, rayBeads };
      } else {
        // Half-wave Dipole Antenna with ceramic central feed insulator + balun coaxial mast + grounded RF base
        group.add(H.makeBenchBase(2.6, 2.2, -2.35, { color: 0x161f2e, edgeColor: 0x475569 }));
        const armMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.82, roughness: 0.22 });
        const topArm = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 1.48, 18), armMat);
        topArm.position.y = 0.88;
        const botArm = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 1.48, 18), armMat);
        botArm.position.y = -0.88;
        const insul = new THREE.Mesh(
          new THREE.CylinderGeometry(0.14, 0.14, 0.28, 18),
          new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35, metalness: 0.1 })
        );
        const balunMast = new THREE.Mesh(
          new THREE.CylinderGeometry(0.045, 0.045, 1.65, 14),
          new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.75, roughness: 0.28 })
        );
        balunMast.rotation.z = Math.PI / 2;
        balunMast.position.x = -0.82;
        const vertMast = new THREE.Mesh(
          new THREE.CylinderGeometry(0.055, 0.065, 2.28, 14),
          new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.75, roughness: 0.28 })
        );
        vertMast.position.set(-1.62, -1.14, 0);
        const mastPed = H.makeLabPedestal(0.36, -2.25, -2.35);
        mastPed.position.x = -1.62;
        const feed = H.makeSphere(0.11, 0x38bdf8, 1.0, 0.55);
        group.add(topArm, botArm, insul, balunMast, vertMast, mastPed, feed);
        group.add(H.makeLabel("Dipolo λ/2 (Rr = 73 Ω)", new THREE.Vector3(0, 2.0, 0), { color: "#fcd34d" }));
        group.add(H.makeLabel("Nulo de radiación (θ = 0°)", new THREE.Vector3(0, 2.45, 0), { color: "#94a3b8" }));

        const segU = 36;
        const segV = 24;
        const rMax = 2.6;
        const positions = [];
        const indices = [];
        const halfWavePow = function (th) {
          const sTh = Math.sin(th);
          if (Math.abs(sTh) < 1e-4) return 0;
          const amp = Math.cos(Math.PI * 0.5 * Math.cos(th)) / sTh;
          return amp * amp;
        };
        for (let iv = 0; iv <= segV; iv++) {
          const theta = (Math.PI * iv) / segV;
          const rad = rMax * halfWavePow(theta);
          for (let iu = 0; iu <= segU; iu++) {
            const phi = (2 * Math.PI * iu) / segU;
            positions.push(rad * Math.sin(theta) * Math.cos(phi), rad * Math.cos(theta), rad * Math.sin(theta) * Math.sin(phi));
          }
        }
        for (let iv = 0; iv < segV; iv++) {
          for (let iu = 0; iu < segU; iu++) {
            const a = iv * (segU + 1) + iu;
            const b = a + segU + 1;
            indices.push(a, b, a + 1, b, b + 1, a + 1);
          }
        }
        const lobeGeo = new THREE.BufferGeometry();
        lobeGeo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
        lobeGeo.setIndex(indices);
        lobeGeo.computeVertexNormals();
        const lobeMesh = new THREE.Mesh(
          lobeGeo,
          new THREE.MeshStandardMaterial({ color: 0x34d399, transparent: true, opacity: 0.22, roughness: 0.2, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false })
        );
        const eqRing = H.makeWireRing(rMax, 0x34d399, "y", 0.55);
        // Meridian structural ribs outlining the exact lambda/2 donut lobe in 3D
        [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2].forEach(function (phi) {
          const mPts = [];
          for (let iv = 0; iv <= 40; iv++) {
            const th = (Math.PI * iv) / 40;
            const rd = rMax * halfWavePow(th);
            mPts.push(new THREE.Vector3(rd * Math.sin(th) * Math.cos(phi), rd * Math.cos(th), rd * Math.sin(th) * Math.sin(phi)));
          }
          group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(mPts), new THREE.LineBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.48 })));
        });
        group.add(lobeMesh, eqRing);
        group.add(H.makeLabel("Máximo S ∝ sen²θ/r² (θ = 90°)", new THREE.Vector3(-2.95, 0.35, 0), { color: "#34d399" }));

        // Volumetric expanding torus E-field wavefronts
        const waveRings = [];
        [0, 1, 2].forEach(function (i) {
          const ring = new THREE.Mesh(
            new THREE.TorusGeometry(1.0 + i * 0.9, 0.026, 10, 48),
            new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.72 })
          );
          ring.rotation.x = Math.PI / 2;
          group.add(ring);
          waveRings.push({ mesh: ring, baseR: 1.0 + i * 0.9 });
        });

        const curArrow = H.makeArrow(new THREE.Vector3(0.35, -0.7, 0), new THREE.Vector3(0, 1, 0), 1.4, 0xf472b6, 0.04, 0.22, 0.09);
        group.add(curArrow);
        group.add(H.makeLabel("I(t) oscilante", new THREE.Vector3(0.95, 0.9, 0), { color: "#f472b6" }));

        const obsRad = (s.obsTheta * Math.PI) / 180;
        const pRelObs = halfWavePow(obsRad);
        const beamDir = new THREE.Vector3(Math.sin(obsRad), Math.cos(obsRad), 0).normalize();
        const beamLen = 0.4 + 2.2 * pRelObs;
        group.add(H.makeArrow(new THREE.Vector3(0, 0, 0), beamDir, beamLen, 0xfbbf24, 0.04, 0.2, 0.085));
        group.add(H.makeLabel(`S(${s.obsTheta}°) = ${(pRelObs * 100).toFixed(0)}% máx`, beamDir.clone().multiplyScalar(beamLen + 0.35), { color: "#fde68a", scale: 0.85 }));

        s._animObj = { mode: "antena", waveRings, curArrow };
      }
    },
    update: function (dt, t, s) {
      const a = s._animObj;
      if (!a) return;
      if (a.mode === "guia") {
        const w = 3.4;
        const beta = a.cutoff ? 0 : 1.8 * Math.sqrt(s.freqNorm * s.freqNorm - 1);
        const alpha = s.freqNorm < 0.999 ? 1.4 * Math.sqrt(1 - s.freqNorm * s.freqNorm) : 0;
        const upVec = new THREE.Vector3(0, 1, 0);

        a.arrows.forEach(function (item) {
          const zFromStart = item.z + 3.2;
          const env = a.cutoff ? Math.exp(-alpha * zFromStart) : 1.0;
          const ph = w * t - beta * item.z;
          const raw = item.quad ? (item.signProf || 1) * Math.sin(ph) : Math.cos(ph);
          const val = env * raw;
          const mag = Math.max(0.05, Math.abs(val) * (item.profile || 1));
          item.arr.visible = env > 0.06 && Math.abs(val) > 0.05;
          item.arr.scale.set(1, mag, 1);
          const sgn = val >= 0 ? 1 : -1;
          if (item.axis === "x") {
            item.arr.quaternion.setFromUnitVectors(upVec, new THREE.Vector3(sgn, 0, 0));
            item.arr.position.set(-sgn * 0.5 * item.len * mag, item.yOff, item.z);
          } else {
            item.arr.quaternion.setFromUnitVectors(upVec, new THREE.Vector3(0, 0, sgn));
            item.arr.position.set(0, item.yOff, item.z - sgn * 0.5 * item.len * mag);
          }
        });

        if (!a.cutoff && a.rayBeads && a.rayPts && a.rayPts.length > 1) {
          const segCount = a.rayPts.length - 1;
          a.rayBeads.forEach(function (rb) {
            const u = ((rb.phase + t * 0.25) % 1) * segCount;
            const i = Math.min(segCount - 1, Math.floor(u));
            const frac = u - i;
            rb.mesh.position.lerpVectors(a.rayPts[i], a.rayPts[i + 1], frac);
          });
        }
      } else {
        a.waveRings.forEach(function (ring, idx) {
          const r = 0.65 + ((t * 0.85 + idx / 3) % 1) * 3.1;
          ring.mesh.scale.setScalar(r / ring.baseR);
          ring.mesh.material.opacity = Math.max(0.04, 0.82 * (1 - r / 3.85));
        });
        const iVal = Math.cos(3.5 * t);
        a.curArrow.visible = Math.abs(iVal) > 0.06;
        a.curArrow.scale.set(1, Math.abs(iVal), 1);
        a.curArrow.rotation.z = iVal >= 0 ? 0 : Math.PI;
        a.curArrow.position.y = iVal >= 0 ? -0.7 * Math.abs(iVal) : 0.7 * Math.abs(iVal);
      }
    },
    drawPlot: function (canvas, s) {
      if (s.mode === "guia") {
        const { ctx, T, toX, toY } = H.drawPlotAxes(canvas, 0.7, 2.2, 0, 1.05, {
          title: "Velocidad de grupo vg/c = √(1 − (fc/f)²)",
          xLabel: "f / fc",
          yLabel: "vg / c"
        });
        const xFc = toX(1.0);
        ctx.strokeStyle = T.rose;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(xFc, toY(1.05));
        ctx.lineTo(xFc, toY(0));
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.strokeStyle = T.teal;
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let i = 0; i <= 50; i++) {
          const fn = 1.0 + (1.2 * i) / 50;
          const vg = Math.sqrt(1 - 1 / (fn * fn));
          if (i === 0) ctx.moveTo(toX(fn), toY(vg));
          else ctx.lineTo(toX(fn), toY(vg));
        }
        ctx.stroke();

        const curVg = s.freqNorm > 1 ? Math.sqrt(1 - 1 / (s.freqNorm * s.freqNorm)) : 0;
        ctx.fillStyle = T.amber;
        ctx.beginPath();
        ctx.arc(toX(s.freqNorm), toY(curVg), 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = T.rose;
        ctx.font = "600 13px Inter, sans-serif";
        ctx.fillText("fc (corte)", xFc + 6, toY(0.92));
      } else {
        const ctx = canvas.getContext("2d");
        const hd = canvas._hdScale || 1;
        const w = canvas._logicalW || canvas.width;
        const h = canvas._logicalH || canvas.height;
        if (ctx.setTransform) ctx.setTransform(hd, 0, 0, hd, 0, 0);
        const th = H.getPlotTheme();
        ctx.clearRect(0, 0, w, h);
        ctx.fillStyle = th.bg;
        ctx.fillRect(0, 0, w, h);
        ctx.font = "17px Inter, sans-serif";

        const cx = w * 0.34;
        const cy = h * 0.54;
        const rad = h * 0.37;
        ctx.fillStyle = th.text;
        ctx.font = "600 17px Inter, system-ui, sans-serif";
        ctx.fillText("Patrón Polar de Potencia S(θ) ∝ sen²θ", 18, 24);
        ctx.font = "14px Inter, sans-serif";

        [0.5, 1.0].forEach(function (f) {
          ctx.strokeStyle = th.grid;
          ctx.setLineDash(f === 0.5 ? [4, 4] : []);
          ctx.beginPath();
          ctx.arc(cx, cy, rad * f, 0, Math.PI * 2);
          ctx.stroke();
        });
        ctx.setLineDash([]);
        ctx.strokeStyle = th.axis;
        ctx.beginPath();
        ctx.moveTo(cx - rad - 10, cy);
        ctx.lineTo(cx + rad + 10, cy);
        ctx.moveTo(cx, cy - rad - 8);
        ctx.lineTo(cx, cy + rad + 8);
        ctx.stroke();

        // Angular reference spokes 45 deg & labels 0 / 45 / 90
        ctx.strokeStyle = th.grid;
        ctx.beginPath();
        const d45 = rad * Math.SQRT1_2;
        ctx.moveTo(cx - d45, cy - d45);
        ctx.lineTo(cx + d45, cy + d45);
        ctx.moveTo(cx + d45, cy - d45);
        ctx.lineTo(cx - d45, cy + d45);
        ctx.stroke();
        ctx.fillStyle = th.muted;
        ctx.font = "12px Inter, sans-serif";
        ctx.fillText("0°", cx + 4, cy - rad - 4);
        ctx.fillText("45°", cx + d45 + 4, cy - d45 - 2);
        ctx.fillText("90°", cx + rad + 4, cy + 4);

        const halfWavePow = function (th) {
          const sTh = Math.sin(th);
          if (Math.abs(sTh) < 1e-4) return 0;
          const amp = Math.cos(Math.PI * 0.5 * Math.cos(th)) / sTh;
          return amp * amp;
        };
        ctx.strokeStyle = th.green;
        ctx.fillStyle = th.dark ? "rgba(52, 211, 153, 0.14)" : "rgba(5, 150, 105, 0.12)";
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        for (let i = 0; i <= 144; i++) {
          const ang = (2 * Math.PI * i) / 144;
          const r = rad * halfWavePow(ang);
          const x = cx + r * Math.sin(ang);
          const y = cy - r * Math.cos(ang);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.fill();
        ctx.stroke();

        // Active observation direction spoke + dot
        const obsRad = (s.obsTheta * Math.PI) / 180;
        const pObs = halfWavePow(obsRad);
        const rObs = rad * pObs;
        const xObs = cx + rObs * Math.sin(obsRad);
        const yObs = cy - rObs * Math.cos(obsRad);
        ctx.strokeStyle = th.amber;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(xObs, yObs);
        ctx.stroke();
        ctx.fillStyle = th.amber;
        ctx.beginPath();
        ctx.arc(xObs, yObs, 5.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.font = "15px Inter, sans-serif";
        ctx.fillStyle = th.text;
        ctx.fillText(`θ = ${s.obsTheta}° · S = ${(pObs * 100).toFixed(0)}%`, w * 0.57, 62);
        ctx.fillStyle = th.green;
        ctx.fillText("S(θ) ∝ [cos(π/2 cosθ)/senθ]²", w * 0.57, 94);
        ctx.fillStyle = th.amber;
        ctx.fillText("Ancho −3 dB ≈ 78°", w * 0.57, 126);
      }
    },
    getReadout: function (s) {
      if (s.mode === "guia") {
        const prop = s.freqNorm > 1.001;
        const thetaDeg = prop ? ((Math.asin(1 / s.freqNorm) * 180) / Math.PI).toFixed(1) + "°" : "Corte (evanescente)";
        const vg = prop ? Math.sqrt(1 - 1 / (s.freqNorm * s.freqNorm)).toFixed(3) + " c" : "0 (sin flujo neto)";
        return [
          { k: "Estado de propagación", v: prop ? "Propagante (f > fc)" : "ATENUADA (f ≤ fc)" },
          { k: "Modo seleccionado", v: s.waveMode === "TE" ? "TE₀₁ (Ez = 0)" : "TM₁₁ (Hz = 0)" },
          { k: "Ángulo oblicuo θ (eje z)", v: thetaDeg },
          { k: "Velocidad de grupo vg", v: vg }
        ];
      }
      const obsRad = (s.obsTheta * Math.PI) / 180;
      const sTh = Math.sin(obsRad);
      const ampRel = Math.abs(sTh) < 1e-4 ? 0 : Math.cos(Math.PI * 0.5 * Math.cos(obsRad)) / sTh;
      const sRel = ampRel * ampRel * 100;
      return [
        { k: "Radiación en θ = " + s.obsTheta + "°", v: sRel.toFixed(1) + "% del máximo" },
        { k: "Resistencia de radiación", v: "Rr ≈ 73 Ω (≈ coaxil 75 Ω)" },
        { k: "Directividad máxima", v: "1,64 (2,15 dBi) en θ = 90°" },
        { k: "Nulos / Ancho −3 dB", v: "θ = 0°, 180° · HPBW ≈ 78°" }
      ];
    }
  };

  // =========================================================================
  // 11. EFECTO PELICULAR (SKIN) Y CORRIENTES DE FOUCAULT (CLASE XIII)
  // =========================================================================
  EM.modules.efecto_skin = {
    id: "efecto_skin",
    groupName: "Clase XIII",
    title: "Efecto Pelicular (Skin) y Corrientes de Foucault",
    subtitle: "Concentración superficial de CA · Profundidad δ = √(2/ωμσ) · Corrientes parásitas inducidas por B(t)",
    camera: [5.0, 3.6, 5.4],
    state: {
      material: "cobre",
      regime: "ca",
      logFreq: 6.0, // 10^6 Hz = 1 MHz
      _animObj: null
    },
    controls: [
      {
        type: "select",
        key: "material",
        label: "Conductor / Medio",
        options: [
          { value: "cobre", text: "Cobre (σ = 5,8×10⁷ S/m, μr = 1)" },
          { value: "hierro", text: "Hierro (σ = 10⁷ S/m, μr = 1000)" },
          { value: "agua_mar", text: "Agua de mar (σ = 4 S/m, μr = 1)" }
        ]
      },
      {
        type: "select",
        key: "regime",
        label: "Régimen de corriente",
        options: [
          { value: "ca", text: "Corriente Alterna (CA · efecto skin)" },
          { value: "cc", text: "Corriente Continua (CC · 0 Hz, uniforme)" }
        ]
      },
      { type: "range", key: "logFreq", label: "Exponente frecuencia log₁₀(f)", min: 1.7, max: 9.0, step: 0.3, unit: "", visibleWhen: (s) => s.regime === "ca" }
    ],
    formulaHtml:
      "• <b>Profundidad pelicular (Skin):</b> <b>δ = √(2 / (ω μ σ)) = 1 / √(π f μ σ)</b><br/>" +
      "• Es la distancia desde la superficie hacia el interior donde la densidad de corriente <b>J</b> cae a <b>1/e ≈ 36,8%</b> de su valor superficial: J(d) = J₀ e<sup>−d/δ</sup>.<br/>" +
      "• <b>Causa física (Foucault):</b> la CA crea un B(t) circular interno que induce remolinos eléctricos que <b>se oponen</b> a J en el centro y la <b>refuerzan</b> en la periferia.",
    biblioHtml:
      "<b>Cátedra FEM (UHI):</b> Clase XIII (Efecto Pelicular / Skin y Pérdidas por Foucault).<br/>" +
      "<b>Bibliografía:</b> D. K. Cheng, <i>Fundamentos de Electromagnetismo</i>, Cap. 8 · D. J. Griffiths, Cap. 9 (Conductores).",
    examNote:
      "Clase XIII & Finales: En CC (f=0), δ → ∞ y la corriente se distribuye uniforme en toda la sección. Al aumentar f, μr o σ, δ disminuye, aumentando R efectiva y pérdidas (aprox. buen conductor ωε ≪ σ; en agua de mar a GHz importa ε).",
    _getDeltaMm: function (s) {
      if (s.regime === "cc") return Infinity;
      const mats = {
        cobre: { sigma: 5.8e7, ur: 1, er: 1 },
        hierro: { sigma: 1.0e7, ur: 1000, er: 1 },
        agua_mar: { sigma: 4.0, ur: 1, er: 80 }
      };
      const m = mats[s.material];
      const f = Math.pow(10, s.logFreq);
      const w = 2 * Math.PI * f;
      const mu = 4 * Math.PI * 1e-7 * m.ur;
      const eps = 8.854e-12 * m.er;
      const ratio = m.sigma / Math.max(1e-12, w * eps);
      const alpha = ratio > 100
        ? Math.sqrt(Math.PI * f * mu * m.sigma)
        : w * Math.sqrt((mu * eps * 0.5) * (Math.sqrt(1 + ratio * ratio) - 1));
      return (1 / Math.max(1e-12, alpha)) * 1000;
    },
    _getVisDelta: function (s) {
      if (s.regime === "cc") return 10.0;
      const dMm = this._getDeltaMm(s);
      // Conductor reference radius R = 5 mm visual -> R_vis = 1.4
      const ratio = dMm / 5.0;
      return Math.max(0.09, Math.min(8.0, ratio * 1.4));
    },
    build: function (group, s) {
      const R = 1.4;
      const L = 4.6;
      const deltaVis = this._getVisDelta(s);

      // Lab bench + V-block cradles supporting the cylindrical conductor cutaway
      group.add(H.makeBenchBase(5.6, 3.2, -1.85, { color: 0x161f2e, edgeColor: 0x475569 }));
      [-1.55, 1.55].forEach(function (vx) {
        const ped = H.makeLabPedestal(0.32, -1.38, -1.85);
        ped.position.x = vx;
        group.add(ped);
      });

      // Outer PBR brushed shell (3/4 cutaway along azimuth, depthWrite: false)
      const shellGeo = new THREE.CylinderGeometry(R, R, L, 40, 1, true, Math.PI * 0.45, Math.PI * 1.55);
      const shellMat = new THREE.MeshStandardMaterial({
        color: s.material === "cobre" ? 0xd97706 : s.material === "hierro" ? 0x64748b : 0x0284c7,
        metalness: s.material === "cobre" ? 0.72 : s.material === "hierro" ? 0.62 : 0.15,
        roughness: s.material === "agua_mar" ? 0.18 : 0.28,
        transparent: true,
        opacity: 0.36,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      const shell = new THREE.Mesh(shellGeo, shellMat);
      shell.rotation.z = Math.PI / 2;
      group.add(shell);

      // Two longitudinal cutaway radial profile faces with 1D exp(-(R-r)/delta) heatmap
      const radCanvas = document.createElement("canvas");
      radCanvas.width = 16;
      radCanvas.height = 128;
      const rctx = radCanvas.getContext("2d");
      const rGrad = rctx.createLinearGradient(0, 128, 0, 0); // v=0 (bottom/center) -> v=1 (top/surface)
      for (let st = 0; st <= 10; st++) {
        const rf = st / 10;
        const depth = R * (1 - rf);
        const inten = s.regime === "cc" ? 1.0 : Math.exp(-depth / deltaVis);
        const c = new THREE.Color().lerpColors(new THREE.Color(0x0f172a), new THREE.Color(0xfacc15), inten);
        rGrad.addColorStop(rf, `rgb(${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)})`);
      }
      rctx.fillStyle = rGrad;
      rctx.fillRect(0, 0, 16, 128);
      const radTex = new THREE.CanvasTexture(radCanvas);
      const radMat = new THREE.MeshBasicMaterial({ map: radTex, transparent: true, opacity: 0.78, side: THREE.DoubleSide });
      radMat.userData = { disposeMap: true };
      [0, Math.PI * 0.45].forEach(function (thCut) {
        const sy = R * Math.sin(thCut);
        const sz = R * Math.cos(thCut);
        const cGeo = new THREE.BufferGeometry();
        cGeo.setAttribute("position", new THREE.Float32BufferAttribute([
          -L / 2, 0, 0,
          L / 2, 0, 0,
          L / 2, sy, sz,
          -L / 2, sy, sz
        ], 3));
        cGeo.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
        cGeo.setIndex([0, 1, 2, 0, 2, 3]);
        cGeo.computeVertexNormals();
        group.add(new THREE.Mesh(cGeo, radMat));
      });

      // Smooth continuous CanvasTexture exponential heatmap J(r) on cross-section disc (+L/2 and -L/2)
      const hmCanvas = document.createElement("canvas");
      hmCanvas.width = 256;
      hmCanvas.height = 256;
      const hctx = hmCanvas.getContext("2d");
      const grad = hctx.createRadialGradient(128, 128, 0, 128, 128, 128);
      for (let st = 0; st <= 10; st++) {
        const rf = st / 10;
        const depth = R * (1 - rf);
        const inten = s.regime === "cc" ? 1.0 : Math.exp(-depth / deltaVis);
        const c = new THREE.Color().lerpColors(new THREE.Color(0x0f172a), new THREE.Color(0xfacc15), inten);
        grad.addColorStop(rf, `rgb(${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)})`);
      }
      hctx.fillStyle = grad;
      hctx.fillRect(0, 0, 256, 256);
      const hmTex = new THREE.CanvasTexture(hmCanvas);
      const capMat = new THREE.MeshBasicMaterial({ map: hmTex, side: THREE.DoubleSide });
      capMat.userData = { disposeMap: true };

      const frontCap = new THREE.Mesh(new THREE.CircleGeometry(R, 44), capMat);
      frontCap.rotation.y = Math.PI / 2;
      frontCap.position.x = L / 2 + 0.01;
      const backCap = new THREE.Mesh(new THREE.CircleGeometry(R, 44), capMat);
      backCap.rotation.y = -Math.PI / 2;
      backCap.position.x = -L / 2 - 0.01;
      group.add(frontCap, backCap);

      // Machined terminal rings at both ends + inner cutaway skin-layer glow ribbon
      [-L / 2, L / 2].forEach(function (xp) {
        group.add(H.makeWireRing(R + 0.01, 0xfbbf24, "x", 0.75).translateX(xp));
      });

      if (s.regime === "ca" && deltaVis < R) {
        const rSkin = Math.max(0.05, R - deltaVis);
        const skinRing = H.makeWireRing(rSkin, 0xf472b6, "x", 0.95);
        skinRing.position.x = L / 2 + 0.03;
        group.add(skinRing);
        group.add(H.makeLabel("Profundidad δ (J = 36,8%)", new THREE.Vector3(L / 2 + 0.4, R + 0.35, 0.3), { color: "#f472b6" }));
      }

      const carriers = [];
      let tries = 0;
      const skinThin = s.regime === "ca" && deltaVis < R * 0.75;
      while (carriers.length < 52 && tries < 400) {
        tries++;
        // Importance-sample carriers near outer skin depth when delta is thin so MHz regimes stay lively
        const r = skinThin
          ? Math.max(0.05, R - deltaVis * 2.4 * Math.pow(Math.random(), 1.35))
          : R * Math.sqrt(Math.random());
        const ang = Math.random() * Math.PI * 2;
        const depth = R - r;
        const jRel = s.regime === "cc" ? 1.0 : Math.exp(-depth / deltaVis);
        if (!skinThin && Math.random() > 0.14 + 0.86 * jRel) continue;
        const bead = H.makeSphere(0.045 + 0.025 * jRel, jRel > 0.42 ? 0xfacc15 : 0x64748b, 0.95, 0.45);
        const x0 = (Math.random() - 0.5) * L;
        bead.position.set(x0, r * Math.cos(ang), r * Math.sin(ang));
        group.add(bead);
        carriers.push({ bead, jRel, y: r * Math.cos(ang), z: r * Math.sin(ang) });
      }

      // Animated B(t) ring + orbiting directional arrowheads
      const bRingGrp = new THREE.Group();
      bRingGrp.position.x = -0.6;
      bRingGrp.add(H.makeWireRing(R + 0.38, 0x38bdf8, "x", 0.82));
      const bArrowTips = [];
      for (let k = 0; k < 4; k++) {
        const ang = (k / 4) * Math.PI * 2;
        const rB = R + 0.38;
        const pPos = new THREE.Vector3(0, Math.cos(ang) * rB, Math.sin(ang) * rB);
        const tan = new THREE.Vector3(0, -Math.sin(ang), Math.cos(ang));
        const tip = H.makeArrow(pPos.clone(), tan, 0.35, 0x38bdf8, 0.024, 0.14, 0.055);
        bRingGrp.add(tip);
        bArrowTips.push({ tip, posFwd: pPos, posBwd: pPos.clone().addScaledVector(tan, 0.35), tanFwd: tan, tanBwd: tan.clone().negate() });
      }
      group.add(bRingGrp);
      group.add(H.makeLabel("B(t) circular", new THREE.Vector3(-0.6, R + 0.65, 0), { color: "#38bdf8" }));

      // Longitudinal meridian eddy-current loops (radial-axial meridian plane enclosing azimuthal B(t))
      const eddyGroups = [];
      if (s.regime === "ca") {
        [-0.95, 0.95].forEach(function (xPos) {
          const eg = new THREE.Group();
          eg.position.set(xPos, 0.48, 0.48);
          eg.rotation.x = Math.PI / 4;
          eg.add(new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.026, 10, 28), new THREE.MeshBasicMaterial({ color: 0x34d399 })));
          const eb = H.makeSphere(0.062, 0x6ee7b7, 1.0, 0.65);
          eb.position.set(0.42, 0, 0);
          eg.add(eb);
          group.add(eg);
          eddyGroups.push(eg);
        });
        group.add(H.makeLabel("Corrientes de Foucault (lazo axial)", new THREE.Vector3(0, -R - 0.55, 0.6), { color: "#34d399" }));
      } else {
        group.add(H.makeLabel("CC: Densidad J uniforme", new THREE.Vector3(L / 2 + 0.3, R + 0.35, 0), { color: "#fde047" }));
      }

      s._animObj = { carriers, L, bRingGrp, bArrowTips, eddyGroups };
    },
    update: function (dt, t, s) {
      const a = s._animObj;
      if (!a) return;
      const acCos = Math.cos(t * 2.4);
      const dirSign = s.regime === "cc" ? 1 : acCos >= 0 ? 1 : -1;
      const speed = s.regime === "cc" ? 1.3 : 1.8 * Math.abs(acCos);
      a.carriers.forEach(function (c) {
        c.bead.position.x += dirSign * dt * (0.4 + 1.4 * c.jRel) * speed;
        if (c.bead.position.x > a.L / 2) c.bead.position.x -= a.L;
        if (c.bead.position.x < -a.L / 2) c.bead.position.x += a.L;
      });
      if (a.bRingGrp) {
        a.bRingGrp.rotation.x += dt * dirSign * (s.regime === "cc" ? 0.9 : 1.35 * Math.abs(acCos));
        if (a.bArrowTips) {
          const upV = new THREE.Vector3(0, 1, 0);
          const scM = s.regime === "cc" ? 1 : Math.max(0.18, Math.abs(acCos));
          a.bArrowTips.forEach(function (bt) {
            bt.tip.visible = s.regime === "cc" || Math.abs(acCos) > 0.05;
            bt.tip.scale.set(1, scM, 1);
            bt.tip.quaternion.setFromUnitVectors(upV, dirSign > 0 ? bt.tanFwd : bt.tanBwd);
            bt.tip.position.copy(dirSign > 0 ? bt.posFwd : bt.posBwd);
          });
        }
      }
      if (a.eddyGroups) {
        const sSin = Math.sin(t * 2.4);
        a.eddyGroups.forEach(function (eg) {
          eg.rotation.z += dt * 2.4 * sSin;
        });
      }
    },
    drawPlot: function (canvas, s) {
      const deltaNorm = s.regime === "cc" ? 10.0 : this._getDeltaMm(s) / 5.0;
      const { ctx, T, toX, toY } = H.drawPlotAxes(canvas, 0, 1.0, 0, 1.08, {
        title: "Perfil Radial J(r) / J₀ (R = 5 mm · Centro 0 → Superficie 1)",
        xLabel: "r / R",
        yLabel: "J/J₀"
      });

      if (s.regime === "ca" && deltaNorm < 1.0) {
        const rSkinNorm = Math.max(0, 1 - deltaNorm);
        ctx.fillStyle = T.dark ? "rgba(244, 114, 182, 0.14)" : "rgba(219, 39, 119, 0.1)";
        ctx.fillRect(toX(rSkinNorm), toY(1.08), toX(1.0) - toX(rSkinNorm), toY(0) - toY(1.08));
      }

      const yE = toY(0.368);
      ctx.strokeStyle = T.muted;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(toX(0), yE);
      ctx.lineTo(toX(1), yE);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.strokeStyle = T.amber;
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i <= 120; i++) {
        const rNorm = i / 120;
        const j = s.regime === "cc" ? 1.0 : Math.exp(-(1 - rNorm) / Math.max(1e-5, deltaNorm));
        if (i === 0) ctx.moveTo(toX(rNorm), toY(j));
        else ctx.lineTo(toX(rNorm), toY(j));
      }
      ctx.stroke();

      ctx.fillStyle = T.rose;
      ctx.font = "600 13px Inter, sans-serif";
      ctx.fillText("36,8% (δ)", toX(0.03), yE - 6);
      if (s.regime === "ca" && deltaNorm < 1.0) {
        const rSkin = Math.max(0, 1 - deltaNorm);
        ctx.save();
        ctx.strokeStyle = T.amber;
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(toX(rSkin), toY(0));
        ctx.lineTo(toX(rSkin), yE);
        ctx.stroke();
        ctx.restore();
        ctx.fillStyle = T.amber;
        ctx.beginPath();
        ctx.arc(toX(rSkin), yE, 5.5, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    getReadout: function (s) {
      if (s.regime === "cc") {
        return [
          { k: "Frecuencia f", v: "0 Hz (Corriente Continua)" },
          { k: "Profundidad pelicular δ", v: "∞ (penetración total)" },
          { k: "Corriente de Foucault", v: "Nula (dB/dt = 0)" },
          { k: "Distribución J(r)", v: "Uniforme en toda la sección" }
        ];
      }
      const f = Math.pow(10, s.logFreq);
      const dMm = this._getDeltaMm(s);
      const dStr = dMm >= 1000 ? (dMm / 1000).toFixed(2) + " m" : dMm >= 1 ? dMm.toFixed(2) + " mm" : (dMm * 1000).toFixed(1) + " μm";
      const fStr = f >= 1e6 ? (f / 1e6).toFixed(1) + " MHz" : f >= 1e3 ? (f / 1e3).toFixed(1) + " kHz" : f.toFixed(0) + " Hz";
      return [
        { k: "Frecuencia f", v: fStr },
        { k: "Profundidad skin δ", v: dStr + " (cae al 36,8%)" },
        { k: "Comportamiento en conductor", v: dMm < 1 ? "Fuerte efecto superficial" : "Penetración apreciable" },
        { k: "Resistencia efectiva en CA", v: dMm < 2.5 ? "Aumenta (área útil reducida)" : "Cercana a R_cc" }
      ];
    }
  };

  // =========================================================================
  // 12. LEY DE SNELL, REFLEXIÓN TOTAL, FIBRA ÓPTICA Y DISPERSIÓN (CLASE XIII)
  // =========================================================================
  EM.modules.snell_dispersion = {
    id: "snell_dispersion",
    groupName: "Clase XIII",
    title: "Ley de Snell, Reflexión Total, Fibra Óptica y Dispersión",
    subtitle: "n₁ sen θ₁ = n₂ sen θ₂ · Ángulo crítico θcr · Fibra óptica 3D · Prisma vs Lámina paralela",
    camera: [5.4, 3.4, 6.4],
    state: {
      mode: "snell",
      n1: 1.45,
      n2: 1.42, // Parcial 2 ej 4: 1.45 * sin(78°) ≈ 1.418
      theta1: 37,
      optElem: "prisma",
      _animObj: null
    },
    controls: [
      {
        type: "select",
        key: "mode",
        label: "Fenómeno óptico",
        options: [
          { value: "snell", text: "Ley de Snell y Reflexión Total Interna" },
          { value: "fibra", text: "Fibra Óptica 3D (confinamiento por θcr)" },
          { value: "dispersion", text: "Dispersión cromática (Prisma vs Lámina)" }
        ]
      },
      { type: "range", key: "n1", label: "Índice Medio 1 / Núcleo (n₁)", min: 1.0, max: 1.8, step: 0.01, unit: "", visibleWhen: (s) => s.mode === "snell" || s.mode === "fibra" },
      { type: "range", key: "n2", label: "Índice Medio 2 / Cladding (n₂)", min: 1.0, max: 1.8, step: 0.01, unit: "", visibleWhen: (s) => s.mode === "snell" || s.mode === "fibra" },
      { type: "range", key: "theta1", label: "Ángulo de incidencia θ₁", min: 5, max: 85, step: 1, unit: "°", visibleWhen: (s) => s.mode === "snell" || s.mode === "fibra" },
      {
        type: "segmented",
        key: "optElem",
        label: "Elemento dispersivo",
        visibleWhen: (s) => s.mode === "dispersion",
        options: [
          { value: "prisma", text: "Prisma triangular" },
          { value: "lamina", text: "Lámina paralela" }
        ]
      }
    ],
    formulaHtml:
      "• <b>Ley de Snell:</b> <b>n₁ sen θ₁ = n₂ sen θ₂</b> (con n = c/v = √(ε<sub>r</sub>μ<sub>r</sub>)). Al pasar a un medio más denso, v<sub>luz</sub> disminuye (Huygens/Maxwell).<br/>" +
      "• <b>Ángulo crítico (solo si n₁ &gt; n₂):</b> <b>sen θ<sub>cr</sub> = n₂ / n₁</b>. Si θ₁ ≥ θ<sub>cr</sub> hay <b>Reflexión Total Interna</b> (fibra óptica).<br/>" +
      "• <b>Dispersión:</b> n(ω) depende de la frecuencia (agua: n<sub>azul</sub>=1,343 &gt; n<sub>rojo</sub>=1,331), por eso el prisma separa el espectro.",
    biblioHtml:
      "<b>Cátedra FEM (UHI):</b> Clase XIII (Óptica Geométrica: Snell, Reflexión Total y Dispersión).<br/>" +
      "<b>Bibliografía:</b> Young &amp; Freedman (Sears-Zemansky), Cap. 33 · E. Hecht, <i>Óptica</i>, Cap. 4.",
    examNote:
      "Parcial 2 (ej. 4) & Clase XIII: Con n1=1,45 y θcr=78°, n2 = 1,45·sen(78°) ≈ 1,418, y para θ1=37°, θ2 ≈ 38,0°. En lámina de caras paralelas los colores salen paralelos (sin dispersión angular), mientras en el prisma divergen.",
    build: function (group, s) {
      if (s.mode === "snell") {
        group.add(H.makeBenchBase(6.4, 3.0, -2.28, { color: 0x161f2e, edgeColor: 0x475569 }));
        const g1 = new THREE.BoxGeometry(6.0, 2.2, 2.6);
        const med1 = new THREE.Mesh(
          g1,
          new THREE.MeshStandardMaterial({ color: 0x10b981, transparent: true, opacity: 0.14, roughness: 0.16, metalness: 0.08, depthWrite: false })
        );
        med1.position.y = 1.1;
        const g2 = new THREE.BoxGeometry(6.0, 2.2, 2.6);
        const med2 = new THREE.Mesh(
          g2,
          new THREE.MeshStandardMaterial({ color: 0xa855f7, transparent: true, opacity: 0.2, roughness: 0.16, metalness: 0.08, depthWrite: false })
        );
        med2.position.y = -1.1;
        const e1 = new THREE.LineSegments(new THREE.EdgesGeometry(g1), new THREE.LineBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.45 }));
        e1.position.y = 1.1;
        const e2 = new THREE.LineSegments(new THREE.EdgesGeometry(g2), new THREE.LineBasicMaterial({ color: 0xc084fc, transparent: true, opacity: 0.5 }));
        e2.position.y = -1.1;
        group.add(med1, med2, e1, e2);

        const iface = new THREE.Mesh(
          new THREE.PlaneGeometry(6.0, 2.6),
          new THREE.MeshBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false })
        );
        iface.rotation.x = Math.PI / 2;
        const spotRing = new THREE.Mesh(
          new THREE.RingGeometry(0.08, 0.16, 24),
          new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
        );
        spotRing.rotation.x = Math.PI / 2;
        spotRing.position.y = 0.015;
        group.add(iface, spotRing);

        const normPts = [new THREE.Vector3(0, -2.4, 0), new THREE.Vector3(0, 2.4, 0)];
        const normLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(normPts), new THREE.LineDashedMaterial({ color: 0xe2e8f0, dashSize: 0.15, gapSize: 0.1 }));
        normLine.computeLineDistances();
        group.add(normLine);

        group.add(H.makeLabel("Medio 1 (n₁ = " + s.n1.toFixed(2) + ")", new THREE.Vector3(-2.15, 0.55, 0.95), { color: "#6ee7b7" }));
        group.add(H.makeLabel("Medio 2 (n₂ = " + s.n2.toFixed(2) + ")", new THREE.Vector3(-2.15, -1.75, 0.95), { color: "#d8b4fe" }));
        group.add(H.makeLabel("Normal", new THREE.Vector3(0.38, 2.28, 0), { color: "#cbd5e1" }));

        const t1 = (s.theta1 * Math.PI) / 180;
        const dirIn = new THREE.Vector3(Math.sin(t1), -Math.cos(t1), 0).normalize();
        const startIn = new THREE.Vector3(-2.4 * Math.sin(t1), 2.4 * Math.cos(t1), 0);
        group.add(H.makeArrow(startIn, dirIn, 2.4, 0xfacc15, 0.045, 0.24, 0.09));
        group.add(H.makeLabel("Incidente θ₁=" + s.theta1 + "°", startIn.clone().add(new THREE.Vector3(-0.2, 0.36, 0)), { color: "#facc15" }));

        // Angle arc for theta1
        const addArc = function (fromAng, toAng, rad, col) {
          const pts = [];
          for (let i = 0; i <= 20; i++) {
            const a = fromAng + ((toAng - fromAng) * i) / 20;
            pts.push(new THREE.Vector3(Math.sin(a) * rad, Math.cos(a) * rad, 0.02));
          }
          group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: col })));
        };
        if (t1 > 0.05) addArc(0, -t1, 0.85, 0xfacc15);

        const sinT2 = (s.n1 / s.n2) * Math.sin(t1);
        const tir = sinT2 >= 1.0;

        const dirRef = new THREE.Vector3(Math.sin(t1), Math.cos(t1), 0).normalize();
        group.add(H.makeArrow(new THREE.Vector3(0, 0, 0), dirRef, 2.4, tir ? 0xf43f5e : 0xf472b6, tir ? 0.05 : 0.025, 0.22, 0.08));
        group.add(
          H.makeLabel(
            tir ? "REFLEXIÓN TOTAL INTERNA (100%)" : "Rayo reflejado",
            dirRef.clone().multiplyScalar(2.45).add(new THREE.Vector3(0.4, 0.2, 0)),
            { color: tir ? "#fb7185" : "#f472b6" }
          )
        );

        let dirTr = null;
        if (!tir) {
          const t2 = Math.asin(sinT2);
          dirTr = new THREE.Vector3(Math.sin(t2), -Math.cos(t2), 0).normalize();
          group.add(H.makeArrow(new THREE.Vector3(0, 0, 0), dirTr, 2.4, 0x38bdf8, 0.045, 0.24, 0.09));
          group.add(H.makeLabel("Refractado θ₂=" + ((t2 * 180) / Math.PI).toFixed(1) + "°", dirTr.clone().multiplyScalar(2.3).add(new THREE.Vector3(0.4, -0.25, 0)), { color: "#38bdf8" }));
          if (t2 > 0.05) addArc(Math.PI, Math.PI - t2, 0.85, 0x38bdf8);
        }

        const photons = [];
        for (let i = 0; i < 3; i++) {
          const ph = H.makeSphere(0.1, 0xfef08a, 1.0, 0.72);
          group.add(ph);
          photons.push({ mesh: ph, offset: i / 3 });
        }
        s._animObj = { mode: "snell", photons, startIn, dirOut: tir ? dirRef : dirTr, n1: s.n1, nOut: tir ? s.n1 : s.n2 };
      } else if (s.mode === "fibra") {
        group.add(H.makeBenchBase(8.0, 3.0, -1.85, { color: 0x161f2e, edgeColor: 0x475569 }));
        [-2.8, 2.8].forEach(function (px) {
          const p = H.makeLabPedestal(0.3, -1.35, -1.85);
          p.position.x = px;
          group.add(p);
        });
        const core = new THREE.Mesh(
          new THREE.CylinderGeometry(0.85, 0.85, 7.4, 32, 1, true),
          new THREE.MeshStandardMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.2, roughness: 0.14, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false })
        );
        core.rotation.z = Math.PI / 2;
        const clad = new THREE.Mesh(
          new THREE.CylinderGeometry(1.35, 1.35, 7.4, 32, 1, true),
          new THREE.MeshStandardMaterial({ color: 0x6366f1, transparent: true, opacity: 0.14, roughness: 0.2, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false })
        );
        clad.rotation.z = Math.PI / 2;
        // Open-ended SMA brass connector ferrule + protective right jacket collar (beam entry visible)
        const ferrule = new THREE.Mesh(
          new THREE.CylinderGeometry(1.42, 1.42, 0.42, 28, 1, true),
          new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.85, roughness: 0.2, side: THREE.DoubleSide })
        );
        ferrule.rotation.z = Math.PI / 2;
        ferrule.position.x = -3.85;
        const jacketR = new THREE.Mesh(
          new THREE.CylinderGeometry(1.42, 1.42, 0.35, 28, 1, true),
          new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.55, roughness: 0.35, side: THREE.DoubleSide })
        );
        jacketR.rotation.z = Math.PI / 2;
        jacketR.position.x = 3.85;
        group.add(core, clad, ferrule, jacketR);
        group.add(H.makeWireRing(0.85, 0x38bdf8, "x", 0.55).translateX(3.7));
        group.add(H.makeWireRing(1.35, 0x818cf8, "x", 0.5).translateX(3.7));

        const tNormal = (s.theta1 * Math.PI) / 180;
        const confined = s.n1 > s.n2 && Math.sin(tNormal) >= s.n2 / s.n1;
        const tanSlope = 1 / Math.max(0.12, Math.tan(tNormal));
        const rayPts = [];
        let x = -3.7;
        let y = 0;
        let dy = 1;
        rayPts.push(new THREE.Vector3(x, y, 0));
        if (confined) {
          for (let step = 0; step < 26 && x < 3.7; step++) {
            const targetY = dy > 0 ? 0.82 : -0.82;
            const dx = Math.abs(targetY - y) / Math.max(0.12, tanSlope);
            if (x + dx >= 3.7) {
              y += dy * (3.7 - x) * tanSlope;
              rayPts.push(new THREE.Vector3(3.7, y, 0));
              break;
            }
            x += dx;
            y = targetY;
            rayPts.push(new THREE.Vector3(x, y, 0));
            const bDot = H.makeSphere(0.068, 0x34d399, 0.96, 0.65);
            bDot.position.set(x, y, 0);
            group.add(bDot);
            dy = -dy;
          }
          group.add(H.makeTube(rayPts, 0.04, 0xfacc15, 0.95, false));
          group.add(H.makeLabel("Guiado por reflexión total (θ > θcr)", new THREE.Vector3(0, 1.85, 0), { color: "#34d399" }));
        } else {
          const escX = Math.min(3.4, -3.7 + 0.82 / Math.max(0.12, tanSlope));
          rayPts.push(new THREE.Vector3(escX, 0.82, 0));
          const sinT2 = (s.n1 / s.n2) * Math.sin(tNormal);
          if (sinT2 >= 1.0) {
            // Equal/grazing clamp safety
            rayPts.push(new THREE.Vector3(Math.min(3.7, escX + 1.8), 1.35, 0));
          } else {
            const t2 = Math.asin(sinT2);
            const slope2 = 1 / Math.max(0.12, Math.tan(t2));
            const dxClad = (1.35 - 0.82) / slope2;
            const xClad = Math.min(3.65, escX + dxClad);
            const yClad = 0.82 + (xClad - escX) * slope2;
            rayPts.push(new THREE.Vector3(xClad, yClad, 0));
            const sinT3 = Math.min(0.985, s.n2 * Math.sin(t2));
            const t3 = Math.asin(sinT3);
            const slope3 = 1 / Math.max(0.12, Math.tan(t3));
            const dxAir = (2.35 - yClad) / slope3;
            rayPts.push(new THREE.Vector3(Math.min(3.85, xClad + dxAir), yClad + Math.min(3.85 - xClad, dxAir) * slope3, 0));
          }
          group.add(H.makeTube(rayPts, 0.04, 0xef4444, 0.9, false));
          group.add(H.makeLabel("FUGA AL REVESTIMIENTO (n₁ ≤ n₂ o θ < θcr)", new THREE.Vector3(0, 1.85, 0), { color: "#fca5a5" }));
        }
        const pulses = [];
        for (let k = 0; k < 3; k++) {
          const pm = H.makeSphere(0.1, 0xfef08a, 1.0, 0.8);
          group.add(pm);
          pulses.push({ mesh: pm, phase: k / 3 });
        }
        group.add(H.makeLabel("Núcleo n₁=" + s.n1.toFixed(2), new THREE.Vector3(-2.6, -1.68, 0), { color: "#7dd3fc" }));
        group.add(H.makeLabel("Revestimiento n₂=" + s.n2.toFixed(2), new THREE.Vector3(2.4, -1.68, 0), { color: "#a5b4fc" }));
        s._animObj = { mode: "fibra", rayPts, pulses };
      } else {
        // Optical rail + collimator emitter housing + element stand + spectrum projection screen
        group.add(H.makeBenchBase(8.4, 2.8, -1.85, { color: 0x161f2e, edgeColor: 0x475569 }));
        const colSrc = new THREE.Mesh(
          new THREE.BoxGeometry(0.65, 0.55, 0.55),
          new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.35 })
        );
        const colY = s.optElem === "prisma" ? 0.35 : 1.25;
        colSrc.position.set(-3.75, colY, 0);
        const colPole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, Math.max(0.2, (colY - 0.27) - (-1.75)), 12), new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.7, roughness: 0.3 }));
        colPole.position.set(-3.75, 0.5 * ((colY - 0.27) + (-1.75)), 0);
        const colPed = H.makeLabPedestal(0.28, -1.72, -1.85);
        colPed.position.x = -3.75;
        const stand = H.makeLabPedestal(0.55, s.optElem === "prisma" ? -1.12 : -1.42, -1.85);
        H.addEdges(colSrc, 0x94a3b8, 0.6);
        group.add(colSrc, colPole, colPed, stand);

        const dispPaths = [];
        if (s.optElem === "prisma") {
          const shape = new THREE.Shape();
          shape.moveTo(-1.3, -1.1);
          shape.lineTo(1.3, -1.1);
          shape.lineTo(0, 1.35);
          shape.closePath();
          const extrude = new THREE.ExtrudeGeometry(shape, { depth: 1.5, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 3 });
          extrude.translate(0, 0, -0.75);
          const prism = new THREE.Mesh(
            extrude,
            new THREE.MeshStandardMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.28, roughness: 0.1, metalness: 0.08, depthWrite: false })
          );
          const edges = new THREE.LineSegments(new THREE.EdgesGeometry(extrude, 22), new THREE.LineBasicMaterial({ color: 0x7dd3fc }));
          group.add(prism, edges);

          const faceSlope = 2.45 / 1.3;
          const xEntry = -1.3 + (colY + 1.1) / faceSlope;
          const pEntry = new THREE.Vector3(xEntry, colY, 0);
          group.add(H.makeTube([new THREE.Vector3(-3.45, colY, 0), pEntry], 0.05, 0xffffff, 0.96, false, { emissiveIntensity: 0.45 }));

          const refract2D = function (d, nOutVec, eta) {
            const c = -(d.x * nOutVec.x + d.y * nOutVec.y);
            const k = 1 - eta * eta * (1 - c * c);
            if (k < 0) return null;
            const s = eta * c - Math.sqrt(k);
            return new THREE.Vector2(eta * d.x + s * nOutVec.x, eta * d.y + s * nOutVec.y).normalize();
          };
          const nLeftOut = new THREE.Vector2(-2.45, 1.3).normalize();
          const nRightOut = new THREE.Vector2(2.45, 1.3).normalize();
          const dIn = new THREE.Vector2(1, 0);

          const colors = [
            { col: 0xef4444, nEff: 1.36 },
            { col: 0xf97316, nEff: 1.42 },
            { col: 0xfacc15, nEff: 1.48 },
            { col: 0x22c55e, nEff: 1.54 },
            { col: 0x06b6d4, nEff: 1.60 },
            { col: 0x6366f1, nEff: 1.66 }
          ];
          const yScreenHits = [];
          colors.forEach(function (c) {
            const dMid = refract2D(dIn, nLeftOut, 1.0 / c.nEff);
            if (!dMid) return;
            const tHit = (1.35 - colY - faceSlope * xEntry) / (faceSlope * dMid.x + dMid.y);
            const xR = xEntry + tHit * dMid.x;
            const yR = colY + tHit * dMid.y;
            const dOut = refract2D(dMid, new THREE.Vector2(-nRightOut.x, -nRightOut.y), c.nEff);
            if (!dOut) return;
            const yOut = yR + ((3.55 - xR) / Math.max(0.1, dOut.x)) * dOut.y;
            yScreenHits.push(yOut);
            const pArr = [pEntry.clone(), new THREE.Vector3(xR, yR, 0), new THREE.Vector3(3.55, yOut, 0)];
            group.add(H.makeTube(pArr, 0.032, c.col, 0.95, false, { emissiveIntensity: 0.35 }));
            dispPaths.push({ pts: [new THREE.Vector3(-3.45, colY, 0), ...pArr], col: c.col });
          });

          const yTopS = Math.max(-0.2, (yScreenHits[0] || -0.6) + 0.18);
          const yBotS = Math.min(-1.75, (yScreenHits[yScreenHits.length - 1] || -1.6) - 0.14);
          const scCenterY = 0.5 * (yTopS + yBotS);
          const scH = Math.max(1.3, yTopS - yBotS + 0.2);

          // Optical projection screen at x = +3.6 textured with continuous rainbow spectrum gradient
          const spC = document.createElement("canvas");
          spC.width = 16;
          spC.height = 128;
          const spCtx = spC.getContext("2d");
          const sGr = spCtx.createLinearGradient(0, 0, 0, 128);
          sGr.addColorStop(0.0, "#111827");
          sGr.addColorStop(0.18, "#ef4444");
          sGr.addColorStop(0.32, "#f97316");
          sGr.addColorStop(0.46, "#facc15");
          sGr.addColorStop(0.6, "#22c55e");
          sGr.addColorStop(0.75, "#06b6d4");
          sGr.addColorStop(0.88, "#6366f1");
          sGr.addColorStop(1.0, "#111827");
          spCtx.fillStyle = sGr;
          spCtx.fillRect(0, 0, 16, 128);
          const spTex = new THREE.CanvasTexture(spC);
          const spMat = new THREE.MeshBasicMaterial({ map: spTex, side: THREE.DoubleSide });
          spMat.userData = { disposeMap: true };

          const scGeo = new THREE.BoxGeometry(0.08, scH, 1.4);
          const scMesh = new THREE.Mesh(scGeo, new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.8 }));
          scMesh.position.set(3.64, scCenterY, 0);
          const scStrip = new THREE.Mesh(new THREE.PlaneGeometry(0.34, scH * 0.94), spMat);
          scStrip.rotation.y = -Math.PI / 2;
          scStrip.position.set(3.59, scCenterY, 0);
          H.addEdges(scMesh, 0x64748b, 0.7);
          group.add(scMesh, scStrip);

          group.add(H.makeLabel("Luz blanca incidente", new THREE.Vector3(-2.4, colY + 0.45, 0), { color: "#ffffff" }));
          group.add(H.makeLabel("Rojo (menor n)", new THREE.Vector3(2.8, yTopS + 0.15, 0), { color: "#fca5a5" }));
          group.add(H.makeLabel("Violeta (mayor n, mayor δ)", new THREE.Vector3(2.8, yBotS - 0.2, 0), { color: "#a5b4fc" }));
        } else {
          const slabGeo = new THREE.BoxGeometry(2.2, 2.8, 1.8);
          const slab = new THREE.Mesh(
            slabGeo,
            new THREE.MeshStandardMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.25, roughness: 0.1, metalness: 0.08, depthWrite: false })
          );
          const edges = new THREE.LineSegments(new THREE.EdgesGeometry(slabGeo), new THREE.LineBasicMaterial({ color: 0x7dd3fc }));
          group.add(slab, edges);

          group.add(H.makeTube([new THREE.Vector3(-3.45, 1.25, 0), new THREE.Vector3(-1.1, 0.3, 0)], 0.05, 0xffffff, 0.96, false, { emissiveIntensity: 0.45 }));
          const mIn = -0.95 / 2.35;
          const sinT1Slab = Math.sin(Math.atan(-mIn));
          // Blue has higher n -> bends closer to horizontal normal (higher yExit); Red has lower n (lower yExit)
          [
            { col: 0xef4444, nVal: 1.40 },
            { col: 0xf97316, nVal: 1.48 },
            { col: 0xfacc15, nVal: 1.56 },
            { col: 0x22c55e, nVal: 1.65 },
            { col: 0x3b82f6, nVal: 1.76 }
          ].forEach(function (c) {
            const t2 = Math.asin(sinT1Slab / c.nVal);
            const yExit = 0.3 - 2.2 * Math.tan(t2);
            const yFar = yExit + 2.5 * mIn;
            const pArr = [new THREE.Vector3(-1.1, 0.3, 0), new THREE.Vector3(1.1, yExit, 0), new THREE.Vector3(3.6, yFar, 0)];
            group.add(H.makeTube(pArr, 0.028, c.col, 0.95, false));
            dispPaths.push({ pts: [new THREE.Vector3(-3.45, 1.25, 0), ...pArr], col: c.col });
          });
          group.add(H.makeLabel("Lámina de caras paralelas", new THREE.Vector3(0, 1.75, 0), { color: "#7dd3fc" }));
          group.add(H.makeLabel("Los colores emergen PARALELOS", new THREE.Vector3(2.3, -0.45, 0), { color: "#34d399" }));
        }
        const dispPulses = dispPaths.map(function (dp, i) {
          const pm = H.makeSphere(0.065, dp.col, 1.0, 0.8);
          group.add(pm);
          return { mesh: pm, pts: dp.pts, phase: i / Math.max(1, dispPaths.length) };
        });
        s._animObj = { mode: "dispersion", dispPulses };
      }
    },
    update: function (dt, t, s) {
      const a = s._animObj;
      if (!a) return;
      if (a.mode === "snell" && a.photons) {
        const tFrac = (a.n1 || 1) / ((a.n1 || 1) + (a.nOut || 1));
        a.photons.forEach(function (ph) {
          const u = (t * 0.55 + ph.offset) % 1.0;
          if (u < tFrac) {
            ph.mesh.position.copy(a.startIn).lerp(new THREE.Vector3(0, 0, 0), u / tFrac);
          } else {
            ph.mesh.position.copy(a.dirOut).multiplyScalar(2.4 * ((u - tFrac) / Math.max(0.05, 1 - tFrac)));
          }
        });
      } else if (a.mode === "fibra" && a.pulses && a.rayPts && a.rayPts.length > 1) {
        const segs = a.rayPts.length - 1;
        a.pulses.forEach(function (pl) {
          const u = ((pl.phase + t * 0.28) % 1) * segs;
          const idx = Math.min(segs - 1, Math.floor(u));
          pl.mesh.position.lerpVectors(a.rayPts[idx], a.rayPts[idx + 1], u - idx);
        });
      } else if (a.mode === "dispersion" && a.dispPulses) {
        a.dispPulses.forEach(function (dp) {
          const segs = dp.pts.length - 1;
          const u = ((t * 0.45 + dp.phase * 0.15) % 1) * segs;
          const idx = Math.min(segs - 1, Math.floor(u));
          dp.mesh.position.lerpVectors(dp.pts[idx], dp.pts[idx + 1], u - idx);
        });
      }
    },
    drawPlot: function (canvas, s) {
      if (s.mode === "dispersion") {
        const { ctx, T, toX, toY } = H.drawPlotAxes(canvas, 400, 700, 1.50, 1.54, {
          title: "Curva de Dispersión n(λ) (Vidrio Crown · Cauchy)",
          xLabel: "λ [nm]",
          yLabel: "Índice n"
        });
        ctx.strokeStyle = T.teal;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        for (let i = 0; i <= 50; i++) {
          const lam = 400 + (300 * i) / 50;
          const nVal = 1.504 + 4200 / (lam * lam);
          if (i === 0) ctx.moveTo(toX(lam), toY(nVal));
          else ctx.lineTo(toX(lam), toY(nVal));
        }
        ctx.stroke();
        [
          { lam: 430, col: "#6366f1", txt: "430" },
          { lam: 520, col: "#22c55e", txt: "520" },
          { lam: 580, col: "#eab308", txt: "580" },
          { lam: 660, col: "#ef4444", txt: "660 nm" }
        ].forEach(function (d) {
          const nVal = 1.504 + 4200 / (d.lam * d.lam);
          ctx.fillStyle = d.col;
          ctx.beginPath();
          ctx.arc(toX(d.lam), toY(nVal), 5.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.font = "12px Inter, sans-serif";
          ctx.fillText(d.txt, toX(d.lam) + 6, toY(nVal) - 6);
        });
        return;
      }

      const { ctx, T, toX, toY } = H.drawPlotAxes(canvas, 0, 90, 0, 90, {
        title: "Ángulo Refractado θ₂(θ₁) — Snell y Ángulo Crítico",
        xLabel: "θ₁ [°]",
        yLabel: "θ₂ [°]"
      });
      ctx.fillStyle = T.muted;
      ctx.font = "11.5px Inter, sans-serif";
      ctx.textAlign = "left";
      ctx.fillText("90° (Reflexión Total)", toX(4), toY(84));
      const crDeg = s.n1 > s.n2 ? (Math.asin(s.n2 / s.n1) * 180) / Math.PI : null;
      if (crDeg !== null) {
        ctx.fillStyle = T.dark ? "rgba(244, 63, 94, 0.14)" : "rgba(225, 29, 72, 0.1)";
        ctx.fillRect(toX(crDeg), toY(90), toX(90) - toX(crDeg), toY(0) - toY(90));
        ctx.strokeStyle = T.rose;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(toX(crDeg), toY(90));
        ctx.lineTo(toX(crDeg), toY(0));
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = T.rose;
        ctx.font = "600 13px Inter, sans-serif";
        ctx.fillText("θcr = " + crDeg.toFixed(1) + "°", Math.min(toX(crDeg) + 4, toX(68)), toY(18));
      }

      ctx.strokeStyle = T.teal;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      let started = false;
      for (let d = 0; d <= 90; d += 1) {
        const s2 = (s.n1 / s.n2) * Math.sin((d * Math.PI) / 180);
        if (s2 <= 1.0) {
          const t2 = (Math.asin(s2) * 180) / Math.PI;
          if (!started) {
            ctx.moveTo(toX(d), toY(t2));
            started = true;
          } else {
            ctx.lineTo(toX(d), toY(t2));
          }
        }
      }
      ctx.stroke();

      const sinCur = (s.n1 / s.n2) * Math.sin((s.theta1 * Math.PI) / 180);
      const yCur = sinCur >= 1.0 ? 90 : (Math.asin(sinCur) * 180) / Math.PI;
      ctx.fillStyle = T.amber;
      ctx.beginPath();
      ctx.arc(toX(s.theta1), toY(yCur), 6, 0, Math.PI * 2);
      ctx.fill();
    },
    getReadout: function (s) {
      if (s.mode === "dispersion") {
        return [
          { k: "Elemento óptico", v: s.optElem === "prisma" ? "Prisma triangular" : "Lámina de caras paralelas" },
          { k: "Causa física", v: "n(ω) crece con f (Azul n ≈ 1,343 > Rojo n ≈ 1,331)" },
          { k: "Resultado angular", v: s.optElem === "prisma" ? "Espectro divergente (arcoíris)" : "Haces paralelos desplazados" },
          { k: "Velocidad en el medio", v: "v = c / n(ω)" }
        ];
      }
      const sinCr = s.n1 > s.n2 ? s.n2 / s.n1 : null;
      const tCrDeg = sinCr ? ((Math.asin(sinCr) * 180) / Math.PI).toFixed(1) + "°" : "No existe (n₁ ≤ n₂)";
      const sinT2 = (s.n1 / s.n2) * Math.sin((s.theta1 * Math.PI) / 180);
      const tir = sinT2 >= 1.0;
      const t2Str = tir ? "Reflexión Total Interna" : ((Math.asin(sinT2) * 180) / Math.PI).toFixed(1) + "°";
      return [
        { k: "Ángulo crítico θcr", v: tCrDeg },
        { k: "Ángulo refractado θ₂", v: t2Str },
        { k: "Velocidad v₁ / v₂", v: (1 / s.n1).toFixed(2) + "c  /  " + (1 / s.n2).toFixed(2) + "c" },
        { k: "Ley aplicada", v: "n₁ sen θ₁ = n₂ sen θ₂" }
      ];
    }
  };

  // =========================================================================
  // 13. DIFRACCIÓN, PRINCIPIO DE HUYGENS E INTERFERENCIA (CLASE XIII)
  // =========================================================================
  EM.modules.difraccion_interferencia = {
    id: "difraccion_interferencia",
    groupName: "Clase XIII",
    title: "Difracción, Principio de Huygens e Interferencia",
    subtitle: "Ranura angosta vs ancha · Doble ranura (Young) · Borde conductor (Óptica Física) · Loma FM vs Microondas",
    camera: [5.8, 5.2, 7.0],
    state: {
      mode: "doble_ranura",
      slitRatio: 1.2, // a / lambda
      slitSep: 3.4, // d / lambda
      _animObj: null
    },
    controls: [
      {
        type: "select",
        key: "mode",
        label: "Escenario ondulatorio",
        options: [
          { value: "doble_ranura", text: "Interferencia: Doble ranura de Young" },
          { value: "ranura_angosta", text: "Difracción: Ranura simple ANGOSTA (a ≈ λ)" },
          { value: "ranura_ancha", text: "Difracción: Ranura simple ANCHA (a ≫ λ)" },
          { value: "borde", text: "Borde conductor (Óptica Física vs Geométrica)" },
          { value: "loma_fm", text: "Loma topográfica: Ondas FM (λ ≈ 3 m, difracta)" },
          { value: "loma_mw", text: "Loma topográfica: Microondas (λ ≪ loma, sombra)" }
        ]
      },
      { type: "range", key: "slitRatio", label: "Ancho relativo a / λ", min: 0.6, max: 4.5, step: 0.2, unit: "", visibleWhen: (s) => s.mode === "doble_ranura" || s.mode === "ranura_angosta" || s.mode === "ranura_ancha" },
      { type: "range", key: "slitSep", label: "Separación doble ranura d / λ", min: 2.0, max: 5.5, step: 0.2, unit: "", visibleWhen: (s) => s.mode === "doble_ranura" }
    ],
    formulaHtml:
      "• <b>Principio de Huygens:</b> Cada punto de un frente de onda actúa como fuente puntual de ondas secundarias esféricas.<br/>" +
      "• <b>Difracción:</b> Ocurre cuando el tamaño de la abertura/obstáculo es comparable con λ. Ranura angosta (a ~ λ) → frente cilíndrico ancho.<br/>" +
      "• <b>Interferencia (Doble ranura):</b> Máximos constructivos si <b>d sen θ = m λ</b>; mínimos destructivos si <b>d sen θ = (m + ½) λ</b>.",
    biblioHtml:
      "<b>Cátedra FEM (UHI):</b> Clase XIII (Principio de Huygens, Interferencia y Difracción).<br/>" +
      "<b>Bibliografía:</b> Young &amp; Freedman (Sears-Zemansky), Caps. 35–36 · E. Hecht, <i>Óptica</i>, Caps. 9–10.",
    examNote:
      "Clase XIII: Por qué recibimos FM detrás de una loma pero no Microondas: la longitud de onda de FM (λ ≈ 3 m) se difracta al rodear obstáculos, mientras que las microondas (cm/mm) se propagan casi en línea recta dejando sombra geométrica.",
    _evalProfileZ: function (x, s) {
      // Normalized screen intensity I(x) at screen z = +3.45 from barrier z = -0.6 (L = 4.05 m)
      const sinT = x / Math.sqrt(x * x + 4.05 * 4.05);
      const aEff = s.mode === "doble_ranura" ? Math.min(s.slitSep * 0.72, Math.max(0.25, s.slitRatio)) : Math.max(0.25, s.slitRatio);
      if (s.mode === "doble_ranura") {
        const beta = Math.PI * aEff * 0.65 * sinT;
        const env = Math.abs(beta) < 1e-4 ? 1 : Math.pow(Math.sin(beta) / beta, 2);
        const delta = Math.PI * s.slitSep * sinT;
        return env * Math.pow(Math.cos(delta), 2);
      }
      if (s.mode === "ranura_angosta") {
        const beta = Math.PI * (s.slitRatio * 0.55) * sinT;
        return Math.abs(beta) < 1e-4 ? 1 : Math.pow(Math.sin(beta) / beta, 2);
      }
      if (s.mode === "ranura_ancha") {
        const beta = Math.PI * Math.max(2.2, s.slitRatio * 1.6) * sinT;
        return Math.abs(beta) < 1e-4 ? 1 : Math.pow(Math.sin(beta) / beta, 2);
      }
      if (s.mode === "borde") {
        // Continuous Fresnel straight-edge integral via rational approximation (illuminated x < 0 -> shadow x > 0)
        const v = -x * 1.45;
        const av = Math.abs(v);
        const f = (1 + 0.926 * av) / (2 + 1.792 * av + 3.104 * av * av);
        const g = 1 / (2 + 4.142 * av + 3.492 * av * av + 6.670 * av * av * av);
        const p = (Math.PI / 2) * av * av;
        const sgn = v >= 0 ? 1 : -1;
        const C = sgn * (0.5 + f * Math.sin(p) - g * Math.cos(p));
        const S = sgn * (0.5 - f * Math.cos(p) - g * Math.sin(p));
        const inten = 0.5 * ((0.5 + C) * (0.5 + C) + (0.5 + S) * (0.5 + S));
        return Math.min(1.05, inten / 1.37);
      }
      if (s.mode === "loma_fm") {
        // Diffracted signal behind hill (~0.68) stays continuous and <= free flanks (~0.95)
        return 0.95 - 0.27 * Math.exp(-x * x * 0.45);
      }
      // loma_mw: symmetric geometric shadow centered behind hill |x| < 1.35
      const u = Math.max(0, Math.min(1, (Math.abs(x) - 1.1) / 0.5));
      const sm = u * u * (3 - 2 * u);
      return 0.04 + 0.84 * sm;
    },
    build: function (group, s) {
      // Animated 3D wave height mesh on XZ plane: x in [-3.4, 3.4], z in [-3.4, 3.4]
      const nx = 68;
      const nz = 68;
      const geo = new THREE.PlaneGeometry(6.8, 6.8, nx, nz);
      geo.rotateX(-Math.PI / 2);

      const count = geo.attributes.position.count;
      const colors = new Float32Array(count * 3);
      geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));

      const waveMat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        side: THREE.DoubleSide,
        roughness: 0.32,
        metalness: 0.14
      });
      const waveMesh = new THREE.Mesh(geo, waveMat);
      group.add(waveMesh);

      // Ripple-tank containment rim around XZ surface + incident plane-wave emitter bar
      const rimMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.72, roughness: 0.3 });
      const rimL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.36, 7.05), rimMat);
      rimL.position.set(-3.47, -0.05, 0);
      const rimR = rimL.clone();
      rimR.position.x = 3.47;
      const rimB = new THREE.Mesh(new THREE.BoxGeometry(7.08, 0.36, 0.14), rimMat);
      rimB.position.set(0, -0.05, -3.48);
      H.addEdges(rimL, 0x64748b, 0.5);
      H.addEdges(rimR, 0x64748b, 0.5);
      group.add(rimL, rimR, rimB);

      const emitterBar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.055, 6.8, 16),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.55 })
      );
      emitterBar.rotation.z = Math.PI / 2;
      emitterBar.position.set(0, 0.08, -3.4);
      group.add(emitterBar);

      // Build beveled metallic slit barrier / sculpted terrain obstacle around z = -0.6
      const barMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.65, roughness: 0.32 });
      const addWall = function (x1, x2) {
        const w = Math.abs(x2 - x1);
        if (w < 0.05) return;
        const bGeo = new THREE.BoxGeometry(w, 0.95, 0.26);
        const m = new THREE.Mesh(bGeo, barMat);
        m.position.set(0.5 * (x1 + x2), 0.35, -0.6);
        const ed = new THREE.LineSegments(new THREE.EdgesGeometry(bGeo), new THREE.LineBasicMaterial({ color: 0x94a3b8 }));
        ed.position.copy(m.position);
        group.add(m, ed);
      };

      let sources = [];
      let kWave = 5.0;
      if (s.mode === "doble_ranura") {
        const dVis = Math.min(2.6, 0.52 * s.slitSep);
        const halfD = dVis / 2;
        const gap = Math.min(halfD * 0.68, Math.max(0.14, 0.14 * s.slitRatio));
        addWall(-3.4, -halfD - gap);
        addWall(-halfD + gap, halfD - gap);
        addWall(halfD + gap, 3.4);
        sources = [-halfD, halfD];
        sources.forEach(function (sx) {
          const hs = H.makeSphere(0.085, 0x38bdf8, 0.95, 0.75);
          hs.position.set(sx, 0.16, -0.6);
          group.add(hs);
        });
        group.add(H.makeLabel("Rendija 1 y 2 (Huygens)", new THREE.Vector3(0, 1.35, -0.6), { color: "#7dd3fc" }));
      } else if (s.mode === "ranura_angosta" || s.mode === "ranura_ancha") {
        const halfA = s.mode === "ranura_angosta" ? Math.min(0.95, 0.18 + 0.16 * s.slitRatio) : Math.min(2.0, 0.45 * s.slitRatio);
        addWall(-3.4, -halfA);
        addWall(halfA, 3.4);
        const nSrc = s.mode === "ranura_angosta" ? 3 : 11;
        for (let i = 0; i < nSrc; i++) {
          sources.push(-halfA * 0.9 + (1.8 * halfA * i) / (nSrc - 1));
        }
        sources.forEach(function (sx, idx) {
          if (nSrc <= 5 || idx % 2 === 0) {
            const hs = H.makeSphere(0.068, 0xfacc15, 0.95, 0.7);
            hs.position.set(sx, 0.14, -0.6);
            group.add(hs);
          }
        });
        group.add(H.makeLabel(s.mode === "ranura_angosta" ? "Ranura angosta a ≈ λ" : "Ranura ancha a ≫ λ", new THREE.Vector3(0, 1.35, -0.6), { color: "#facc15" }));
      } else if (s.mode === "borde") {
        addWall(0, 3.4);
        for (let i = 0; i < 12; i++) sources.push(-3.3 + (3.25 * i) / 11);
        const gLine = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0.45, -0.6), new THREE.Vector3(0, 0.45, 3.4)]),
          new THREE.LineDashedMaterial({ color: 0xf43f5e, dashSize: 0.2, gapSize: 0.12 })
        );
        gLine.computeLineDistances();
        group.add(gLine);
        group.add(H.makeLabel("Sombra Óptica Geométrica", new THREE.Vector3(1.5, 1.1, 1.4), { color: "#fb7185" }));
      } else {
        // Sculpted smooth topographic hill ridge + RF transmitter mast (Yagi FM vs Parabolic MW dish) + receiver
        const hillGeo = new THREE.PlaneGeometry(4.2, 2.0, 28, 16);
        hillGeo.rotateX(-Math.PI / 2);
        const hPos = hillGeo.attributes.position;
        const hCols = new Float32Array(hPos.count * 3);
        const cLow = new THREE.Color(0x1e3a1e);
        const cPeak = new THREE.Color(0x65a30d);
        const tmpC = new THREE.Color();
        for (let i = 0; i < hPos.count; i++) {
          const hx = hPos.getX(i);
          const hz = hPos.getZ(i);
          const elev = 1.55 * Math.exp(-(hx * hx) / 1.45 - (hz * hz) / 0.48);
          hPos.setY(i, elev - 0.15);
          tmpC.lerpColors(cLow, cPeak, Math.min(1, elev / 1.55));
          hCols[i * 3] = tmpC.r;
          hCols[i * 3 + 1] = tmpC.g;
          hCols[i * 3 + 2] = tmpC.b;
        }
        hillGeo.setAttribute("color", new THREE.BufferAttribute(hCols, 3));
        hillGeo.computeVertexNormals();
        const hill = new THREE.Mesh(hillGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0.05 }));
        hill.position.set(0, 0, -0.6);
        group.add(hill);

        const mastMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.78, roughness: 0.25 });
        const txPole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.07, 1.45, 10), mastMat);
        txPole.position.set(0, 0.7, -2.8);
        const txBeacon = H.makeSphere(0.1, s.mode === "loma_fm" ? 0x34d399 : 0x38bdf8, 1.0, 0.85);
        txBeacon.position.set(0, 1.45, -2.8);
        if (s.mode === "loma_fm") {
          const yagiBar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.75, 10), new THREE.MeshStandardMaterial({ color: 0x34d399, metalness: 0.7, roughness: 0.25 }));
          yagiBar.rotation.z = Math.PI / 2;
          yagiBar.position.set(0, 1.45, -2.8);
          group.add(yagiBar);
        } else {
          const dish = new THREE.Mesh(
            new THREE.SphereGeometry(0.28, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.45),
            new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.8, roughness: 0.2, side: THREE.DoubleSide })
          );
          dish.rotation.x = -Math.PI / 2;
          dish.position.set(0, 1.45, -2.85);
          group.add(dish);
        }
        const rxPole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.95, 10), mastMat);
        rxPole.position.set(0, 0.45, 2.2);
        const rxTip = H.makeSphere(0.08, s.mode === "loma_fm" ? 0x34d399 : 0xef4444, 1.0, s.mode === "loma_fm" ? 0.75 : 0.2);
        rxTip.position.set(0, 0.96, 2.2);
        group.add(txPole, txBeacon, rxPole, rxTip);

        kWave = s.mode === "loma_fm" ? 3.2 : 9.0;
        sources = [-2.8, -2.1, 2.1, 2.8];
        if (s.mode === "loma_fm") sources.push(-1.3, 1.3);
        group.add(H.makeLabel(s.mode === "loma_fm" ? "Loma (FM λ ≈ 3 m rodea la loma)" : "Loma (Microondas λ cm bloqueadas)", new THREE.Vector3(0, 1.8, -0.6), { color: s.mode === "loma_fm" ? "#34d399" : "#fca5a5" }));
      }

      // Smooth continuous CanvasTexture intensity screen at z = +3.5 with aluminum frame
      const intCanvas = document.createElement("canvas");
      intCanvas.width = 256;
      intCanvas.height = 16;
      const ictx = intCanvas.getContext("2d");
      const scCol = new THREE.Color();
      for (let px = 0; px < 256; px++) {
        const xVal = -3.4 + (6.8 * px) / 255;
        const inten = this._evalProfileZ(xVal, s);
        scCol.setHSL(0.55 - 0.42 * inten, 0.92, 0.1 + 0.56 * inten);
        ictx.fillStyle = `rgb(${Math.round(scCol.r * 255)},${Math.round(scCol.g * 255)},${Math.round(scCol.b * 255)})`;
        ictx.fillRect(px, 0, 1, 16);
      }
      const scTex = new THREE.CanvasTexture(intCanvas);
      const scMat = new THREE.MeshBasicMaterial({ map: scTex, side: THREE.DoubleSide });
      scMat.userData = { disposeMap: true };

      const screenBack = new THREE.Mesh(
        new THREE.BoxGeometry(6.88, 1.08, 0.12),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.65, roughness: 0.35 })
      );
      screenBack.position.set(0, 0.42, 3.52);
      const screenFace = new THREE.Mesh(new THREE.PlaneGeometry(6.72, 0.92), scMat);
      screenFace.position.set(0, 0.42, 3.45);
      const scEdge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(6.88, 1.08, 0.12)), new THREE.LineBasicMaterial({ color: 0x64748b }));
      scEdge.position.copy(screenBack.position);
      group.add(screenBack, screenFace, scEdge);
      group.add(H.makeLabel("Pantalla de Intensidad I(x)", new THREE.Vector3(1.95, 1.28, 3.45), { color: "#e2e8f0" }));

      s._animObj = { geo, sources, kWave };
    },
    update: function (dt, t, s) {
      const a = s._animObj;
      if (!a) return;
      const pos = a.geo.attributes.position;
      const col = a.geo.attributes.color;
      const w = 4.2;
      const k = a.kWave;

      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const z = pos.getZ(i);
        let amp = 0;
        if (z < -0.65) {
          amp = 0.35 * Math.cos(w * t - k * (z + 3.4));
        } else {
          const dz = z + 0.6;
          if (s.mode === "loma_fm" || s.mode === "loma_mw") {
            const distFromEdge = Math.abs(x) - 1.4;
            const diffAtten = s.mode === "loma_fm" ? Math.exp(-Math.max(0, 1.4 - Math.abs(x)) * 0.55) : x > -1.35 && x < 1.35 ? 0.05 : 1.0;
            let sum = 0;
            for (let j = 0; j < a.sources.length; j++) {
              const r = Math.hypot(x - a.sources[j], dz);
              sum += Math.cos(w * t - k * (r + 2.8)) / Math.sqrt(0.4 + r);
            }
            const hillAmp = 0.25 * (diffAtten * Math.cos(w * t - k * (dz + 2.8)) + (s.mode === "loma_fm" ? 0.45 * sum : 0.05 * sum));
            const freeAmp = 0.35 * Math.cos(w * t - k * (z + 3.4));
            const tEdge = Math.max(0, Math.min(1, distFromEdge / 0.55));
            const sm = tEdge * tEdge * (3 - 2 * tEdge);
            amp = hillAmp * (1 - sm) + freeAmp * sm;
          } else {
            let sum = 0;
            for (let j = 0; j < a.sources.length; j++) {
              const r = Math.hypot(x - a.sources[j], dz);
              sum += Math.cos(w * t - k * (r + 2.8)) / Math.sqrt(0.45 + r);
            }
            amp = (0.55 * sum) / Math.sqrt(a.sources.length);
          }
        }
        pos.setY(i, amp);
        const u = Math.max(0, Math.min(1, 0.5 + amp * 1.45));
        // Deeper trough navy contrast up to luminous gold-cyan crests
        col.setXYZ(i, 0.05 + 0.9 * u * u * u, 0.14 + 0.72 * u * u, 0.32 + 0.58 * Math.sin(u * Math.PI * 0.75));
      }
      pos.needsUpdate = true;
      col.needsUpdate = true;
      a.geo.computeVertexNormals();
    },
    drawPlot: function (canvas, s) {
      const { ctx, T, toX, toY } = H.drawPlotAxes(canvas, -3.4, 3.4, 0, 1.08, {
        title: "Perfil de Intensidad I(x) en Pantalla",
        xLabel: "x [m]",
        yLabel: "I / Imáx"
      });

      if (s.mode === "borde") {
        ctx.fillStyle = T.dark ? "rgba(244, 63, 94, 0.1)" : "rgba(225, 29, 72, 0.08)";
        ctx.fillRect(toX(0), toY(1.08), toX(3.4) - toX(0), toY(0) - toY(1.08));
        ctx.fillStyle = T.rose;
        ctx.font = "12px Inter, sans-serif";
        ctx.fillText("Zona de sombra", toX(0.3), toY(0.95));
      } else if (s.mode === "loma_mw") {
        ctx.fillStyle = T.dark ? "rgba(244, 63, 94, 0.1)" : "rgba(225, 29, 72, 0.08)";
        ctx.fillRect(toX(-1.35), toY(1.08), toX(1.35) - toX(-1.35), toY(0) - toY(1.08));
        ctx.fillStyle = T.rose;
        ctx.font = "12px Inter, sans-serif";
        ctx.fillText("Sombra loma", toX(-0.7), toY(0.95));
      }
      ctx.fillStyle = T.dark ? "rgba(56, 189, 248, 0.14)" : "rgba(29, 78, 216, 0.1)";
      ctx.beginPath();
      ctx.moveTo(toX(-3.4), toY(0));
      for (let i = 0; i <= 140; i++) {
        const xVal = -3.4 + (6.8 * i) / 140;
        ctx.lineTo(toX(xVal), toY(this._evalProfileZ(xVal, s)));
      }
      ctx.lineTo(toX(3.4), toY(0));
      ctx.closePath();
      ctx.fill();

      if (s.mode === "doble_ranura") {
        const aEff = Math.min(s.slitSep * 0.72, Math.max(0.25, s.slitRatio));
        ctx.save();
        ctx.strokeStyle = T.amber;
        ctx.lineWidth = 1.6;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        for (let i = 0; i <= 140; i++) {
          const xVal = -3.4 + (6.8 * i) / 140;
          const sinT = xVal / Math.sqrt(xVal * xVal + 4.05 * 4.05);
          const beta = Math.PI * aEff * 0.65 * sinT;
          const env = Math.abs(beta) < 1e-4 ? 1 : Math.pow(Math.sin(beta) / beta, 2);
          if (i === 0) ctx.moveTo(toX(xVal), toY(env));
          else ctx.lineTo(toX(xVal), toY(env));
        }
        ctx.stroke();
        ctx.restore();
      }

      ctx.strokeStyle = T.teal;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      for (let i = 0; i <= 80; i++) {
        const xVal = -3.4 + (6.8 * i) / 80;
        const inten = this._evalProfileZ(xVal, s);
        if (i === 0) ctx.moveTo(toX(xVal), toY(inten));
        else ctx.lineTo(toX(xVal), toY(inten));
      }
      ctx.stroke();
    },
    getReadout: function (s) {
      const descriptions = {
        doble_ranura: ["Doble ranura (Young)", "Franjas claras d senθ = mλ · oscuras (m+½)λ", "Superposición coherente (Huygens)", "Frentes cilíndricos en fase"],
        ranura_angosta: ["Ranura simple angosta (a ~ λ)", "Fuerte ensanchamiento angular", "Difracción pronunciada", "Onda casi cilíndrica tras la rendija"],
        ranura_ancha: ["Ranura simple ancha (a ≫ λ)", "Haz casi colimado (sombra nítida)", "Baja difracción", "Pequeño desfleque solo en los bordes"],
        borde: ["Borde conductor semi-infinito", "Penetra en zona de sombra con oscilaciones", "Óptica Física vs Geométrica", "La óptica geométrica falla en el borde"],
        loma_fm: ["FM detrás de una loma (λ ≈ 3 m)", "Buena recepción en zona de sombra", "λ comparable con el relieve", "Difracción rodea el obstáculo"],
        loma_mw: ["Microondas detrás de una loma (λ cm)", "Sombra profunda sin señal", "λ ≪ obstáculo", "Requiere línea de vista (torre repetidora)"]
      };
      const row = descriptions[s.mode];
      return [
        { k: "Fenómeno", v: row[0] },
        { k: "Patrón observado", v: row[1] },
        { k: "Condición física", v: row[2] },
        { k: "Interpretación Huygens", v: row[3] }
      ];
    }
  };

  // =========================================================================
  // 14. ECUACIONES DE MAXWELL DIFERENCIALES, HELMHOLTZ Y RÉGIMEN ESTÁTICO (CLASE XIII)
  // =========================================================================
  EM.modules.maxwell_diferencial = {
    id: "maxwell_diferencial",
    groupName: "Clase XIII",
    title: "Ecuaciones de Maxwell (Forma Diferencial) y Helmholtz",
    subtitle: "∇·D = ρ · ∇·B = 0 · ∇×E = −∂B/∂t · ∇×H = J + ∂D/∂t · Acoplamiento dinámico vs estático (∂/∂t = 0)",
    camera: [5.4, 3.8, 6.2],
    state: {
      eqMode: "todas",
      regime: "dinamico",
      _animObj: null
    },
    controls: [
      {
        type: "select",
        key: "eqMode",
        label: "Ecuación / Teorema a visualizar",
        options: [
          { value: "todas", text: "Acoplamiento Dinámico vs Estático (∂/∂t = 0)" },
          { value: "gauss_e", text: "1) ∇·D = ρ (Teorema de Gauss eléctrico)" },
          { value: "gauss_b", text: "2) ∇·B = 0 (Sin monopolos magnéticos)" },
          { value: "faraday", text: "3) ∇×E = −∂B/∂t (Stokes · Faraday-Lenz)" },
          { value: "ampere_maxwell", text: "4) ∇×H = J + ∂D/∂t (Stokes · Corriente desplazamiento)" }
        ]
      },
      {
        type: "segmented",
        key: "regime",
        label: "Régimen temporal",
        visibleWhen: (s) => s.eqMode === "todas" || s.eqMode === "faraday" || s.eqMode === "ampere_maxwell",
        options: [
          { value: "dinamico", text: "Dinámico (∂/∂t ≠ 0)" },
          { value: "estatico", text: "Estático (∂/∂t = 0)" }
        ]
      }
    ],
    formulaHtml:
      "• <b>1) ∇·D = ρ</b> (Gauss: cargas ρ son fuentes escalares de D). <b>2) ∇·B = 0</b> (sin monopolos, líneas cerradas).<br/>" +
      "• <b>3) ∇×E = −∂B/∂t</b> (Stokes/Faraday: B variable induce E rotacional). <b>4) ∇×H = J + ∂D/∂t</b> (Stokes/Ampere-Maxwell).<br/>" +
      "• <b>Teorema de Helmholtz:</b> un campo queda determinado por su <b>divergencia</b> (fuente escalar) + su <b>rotor</b> (fuente vectorial). Si <b>∂/∂t = 0</b>, E y B se desacoplan.",
    biblioHtml:
      "<b>Cátedra FEM (UHI):</b> Clase XIII (Ecuaciones de Maxwell Diferenciales y Teorema de Helmholtz).<br/>" +
      "<b>Bibliografía:</b> D. J. Griffiths, <i>Introduction to Electrodynamics</i>, Cap. 7 · D. K. Cheng, Cap. 7.",
    examNote:
      "Clase XIII: Gauss relaciona flujo en superficie cerrada con ∇· (divergencia); Stokes relaciona circulación en contorno cerrado con ∇× (rotor). En el régimen estático (∂/∂t = 0) desaparece ∇×E = 0 y ∂D/∂t = 0, por lo que electrostática y magnetostática quedan totalmente separadas.",
    build: function (group, s) {
      s._animObj = { mode: s.eqMode, items: [] };
      if (s.eqMode === "gauss_e") {
        group.add(H.makeBenchBase(4.4, 4.4, -2.25, { color: 0x161f2e, edgeColor: 0x475569 }));
        group.add(H.makeLabPedestal(0.45, -1.85, -2.25));
        const q = H.makeSphere(0.32, 0xef4444, 1.0, 0.58);
        group.add(q);
        const surf = H.makeCutSphere(1.85, 0x38bdf8, 0.24, false, Math.atan2(0.893, -0.45) - Math.PI * 0.25);
        group.add(surf, H.makeWireRing(1.85, 0x38bdf8, "y", 0.55));
        const dirs = H.fibonacciSphereDirections(18);
        const fluxBeads = [];
        dirs.forEach(function (d, i) {
          group.add(H.makeArrow(d.clone().multiplyScalar(0.38), d, 2.2, 0xfacc15, 0.03, 0.2, 0.08));
          if (i % 2 === 0) {
            const b = H.makeSphere(0.06, 0xfef08a, 0.95, 0.6);
            group.add(b);
            fluxBeads.push({ mesh: b, dir: d, phase: i / dirs.length });
          }
        });
        s._animObj.fluxBeads = fluxBeads;
        group.add(H.makeLabel("Carga +ρ (fuente escalar)", new THREE.Vector3(0, 0.65, 0), { color: "#fca5a5" }));
        group.add(H.makeLabel("Superficie gaussiana (∇·D = ρ > 0)", new THREE.Vector3(0, 2.25, 0), { color: "#7dd3fc" }));
      } else if (s.eqMode === "gauss_b") {
        group.add(H.makeBenchBase(5.8, 4.4, -2.25, { color: 0x161f2e, edgeColor: 0x475569 }));
        const gPed = H.makeLabPedestal(0.45, -1.9, -2.25);
        gPed.position.x = 0.9;
        group.add(gPed);
        const nPole = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.54, 0.54), new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.3, metalness: 0.35 }));
        nPole.position.x = 0.48;
        const sPole = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.54, 0.54), new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.3, metalness: 0.35 }));
        sPole.position.x = -0.48;
        const collar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.58, 0.58), new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.2 }));
        H.addEdges(nPole, 0xfca5a5, 0.45);
        H.addEdges(sPole, 0x93c5fd, 0.45);
        group.add(nPole, sPole, collar);
        group.add(H.makeLabel("N", new THREE.Vector3(0.5, 0.48, 0.35), { color: "#fca5a5", scale: 0.78 }));
        group.add(H.makeLabel("S", new THREE.Vector3(-0.5, 0.48, 0.35), { color: "#93c5fd", scale: 0.78 }));

        const gSphere = H.makeCutSphere(1.15, 0x34d399, 0.22, false, Math.atan2(0.893, -0.45) - Math.PI * 0.25);
        gSphere.position.x = 0.85;
        group.add(gSphere, H.makeWireRing(1.15, 0x34d399, "y", 0.52).translateX(0.85));

        const bLoops = [];
        [-1, 1].forEach(function (sgnY) {
          const pts = [];
          for (let k = 0; k < 44; k++) {
            const th = (2 * Math.PI * k) / 44;
            if (th <= Math.PI) {
              // Outside magnet: N (+0.94) -> S (-0.94) arching outward
              const f = th / Math.PI;
              const xx = 0.94 * Math.cos(f * Math.PI) * 1.65;
              const yy = sgnY * (0.14 + 1.32 * Math.sin(f * Math.PI));
              pts.push(new THREE.Vector3(xx, yy, sgnY * 0.28 * Math.sin(f * Math.PI)));
            } else {
              // Interior return through magnet core: S (-0.94) -> N (+0.94)
              const f = (th - Math.PI) / Math.PI;
              const xx = (-1.65 + 3.3 * f) * 0.94;
              const yy = sgnY * 0.14 * (1 - 0.45 * Math.sin(f * Math.PI));
              pts.push(new THREE.Vector3(xx, yy, 0));
            }
          }
          group.add(H.makeTube(pts, 0.035, 0x38bdf8, 0.9, true));
          bLoops.push(pts);
        });
        const bTracers = [];
        bLoops.forEach(function (pts, li) {
          for (let k = 0; k < 3; k++) {
            const tb = H.makeSphere(0.075, 0x7dd3fc, 1.0, 0.7);
            group.add(tb);
            bTracers.push({ mesh: tb, pts, phase: k / 3 + li * 0.15 });
          }
        });
        s._animObj.bTracers = bTracers;
        group.add(H.makeLabel("Líneas B cerradas: lo que entra = lo que sale", new THREE.Vector3(0, 2.25, 0), { color: "#38bdf8" }));
        group.add(H.makeLabel("Φ_B cerrado = 0 ⇒ ∇·B = 0", new THREE.Vector3(0.9, -2.02, 0), { color: "#34d399" }));
      } else if (s.eqMode === "faraday") {
        group.add(H.makeBenchBase(4.6, 4.6, -1.92, { color: 0x161f2e, edgeColor: 0x475569 }));
        group.add(H.makeLabPedestal(0.4, -1.62, -1.92));
        const bArrow = H.makeArrow(new THREE.Vector3(0, -1.6, 0), new THREE.Vector3(0, 1, 0), 3.2, 0x38bdf8, 0.075, 0.34, 0.14);
        const fluxDisc = new THREE.Mesh(
          new THREE.CircleGeometry(1.72, 36),
          new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false })
        );
        fluxDisc.rotation.x = Math.PI / 2;
        const loop = new THREE.Mesh(
          new THREE.TorusGeometry(1.75, 0.058, 16, 48),
          new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0x713f12, emissiveIntensity: 0.32, metalness: 0.72, roughness: 0.25 })
        );
        loop.rotation.x = Math.PI / 2;
        group.add(bArrow, fluxDisc, loop);

        const eCurls = [];
        for (let k = 0; k < 8; k++) {
          const ang = (2 * Math.PI * k) / 8;
          const pos = new THREE.Vector3(1.75 * Math.cos(ang), 0, 1.75 * Math.sin(ang));
          const tan = new THREE.Vector3(-Math.sin(ang), 0, Math.cos(ang));
          const arr = H.makeArrow(pos, tan, 0.75, 0xf472b6, 0.035, 0.2, 0.08);
          group.add(arr);
          eCurls.push({ arr, ang });
        }
        group.add(H.makeLabel("Contorno de Stokes C", new THREE.Vector3(2.2, 0.45, 0), { color: "#facc15" }));
        group.add(H.makeLabel("B(t) [celeste] ⇒ ∇×E = −∂B/∂t [rosa]", new THREE.Vector3(0, 2.1, 0), { color: "#e2e8f0" }));
        s._animObj.bArrow = bArrow;
        s._animObj.fluxDisc = fluxDisc;
        s._animObj.eCurls = eCurls;
      } else if (s.eqMode === "ampere_maxwell") {
        group.add(H.makeBenchBase(6.2, 3.2, -2.05, { color: 0x161f2e, edgeColor: 0x475569 }));
        const wireL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.2, 16), new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.78, roughness: 0.24 }));
        wireL.rotation.z = Math.PI / 2;
        wireL.position.x = -1.7;
        const wireR = wireL.clone();
        wireR.position.x = 1.7;
        const retLoop = H.makeTube([new THREE.Vector3(-2.8, 0, 0), new THREE.Vector3(-2.8, -1.78, 0), new THREE.Vector3(2.8, -1.78, 0), new THREE.Vector3(2.8, 0, 0)], 0.036, 0xb45309);
        const srcPed = H.makeLabPedestal(0.3, -1.9, -2.05);
        const srcBadge = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.24, 18), new THREE.MeshStandardMaterial({ color: s.regime === "dinamico" ? 0x3b82f6 : 0xf59e0b, emissive: 0x1d4ed8, emissiveIntensity: 0.35 }));
        srcBadge.rotation.x = Math.PI / 2;
        srcBadge.position.set(0, -1.78, 0);
        const p1Mat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.65, roughness: 0.28 });
        const p2Mat = p1Mat.clone();
        const p1 = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.1, 32), p1Mat);
        p1.rotation.z = Math.PI / 2;
        p1.position.x = -0.55;
        const p2 = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.1, 32), p2Mat);
        p2.rotation.z = Math.PI / 2;
        p2.position.x = 0.55;
        H.addEdges(p1, 0xcbd5e1, 0.45);
        H.addEdges(p2, 0xcbd5e1, 0.45);
        group.add(wireL, wireR, retLoop, srcPed, srcBadge, p1, p2);

        const dArrows = [];
        [-0.45, 0, 0.45].forEach(function (yOff) {
          const arr = H.makeArrow(new THREE.Vector3(-0.48, yOff, 0), new THREE.Vector3(1, 0, 0), 0.96, 0xfacc15, 0.03, 0.16, 0.07);
          group.add(arr);
          dArrows.push({ arr, yOff });
        });

        // Two Amperian rotor H loops WITH orientable directional arrowheads
        const hLoops = [];
        [-1.7, 0].forEach(function (xPos) {
          const hg = new THREE.Group();
          hg.position.x = xPos;
          hg.add(H.makeWireRing(1.45, 0x38bdf8, "x", 0.9));
          const tips = [];
          for (let k = 0; k < 4; k++) {
            const ang = (k / 4) * Math.PI * 2;
            const pPos = new THREE.Vector3(0, 1.45 * Math.cos(ang), 1.45 * Math.sin(ang));
            const tan = new THREE.Vector3(0, -Math.sin(ang), Math.cos(ang));
            const arr = H.makeArrow(pPos.clone(), tan, 0.38, 0x38bdf8, 0.024, 0.14, 0.055);
            hg.add(arr);
            tips.push({ arr, posFwd: pPos, posBwd: pPos.clone().addScaledVector(tan, 0.38), tanFwd: tan, tanBwd: tan.clone().negate() });
          }
          group.add(hg);
          hLoops.push({ ring: hg, tips });
        });

        // Conduction current beads J moving along wires
        const jBeads = [];
        for (let k = 0; k < 6; k++) {
          const jb = H.makeSphere(0.07, 0xfbbf24, 1.0, 0.6);
          group.add(jb);
          jBeads.push({ mesh: jb, isLeft: k < 3, phase: (k % 3) / 3 });
        }

        group.add(H.makeLabel("Corriente conducción J", new THREE.Vector3(-1.7, 1.8, 0), { color: "#fcd34d" }));
        group.add(H.makeLabel("Corriente desplazamiento ∂D/∂t", new THREE.Vector3(0, -1.48, 0), { color: "#34d399" }));
        group.add(H.makeLabel("Ambos generan mismo rotor ∇×H", new THREE.Vector3(0.4, 1.9, 0), { color: "#38bdf8" }));
        s._animObj.dArrows = dArrows;
        s._animObj.hLoops = hLoops;
        s._animObj.jBeads = jBeads;
        s._animObj.p1Mat = p1Mat;
        s._animObj.p2Mat = p2Mat;
      } else {
        group.add(H.makeBenchBase(6.4, 3.0, -1.85, { color: 0x161f2e, edgeColor: 0x475569 }));
        [-2.0, 2.0].forEach(function (px) {
          const p = H.makeLabPedestal(0.36, -1.06, -1.85);
          p.position.x = px;
          group.add(p);
        });
        const eNode = H.makeCutSphere(1.05, 0xfacc15, 0.34, false, Math.atan2(0.893, -0.45) - Math.PI * 0.25);
        eNode.position.set(-2.0, 0, 0);
        const bNode = H.makeCutSphere(1.05, 0x38bdf8, 0.34, false, Math.atan2(0.893, -0.45) - Math.PI * 0.25);
        bNode.position.set(2.0, 0, 0);
        group.add(eNode, bNode);
        group.add(H.makeSphere(0.18, 0xef4444, 1.0, 0.6).translateX(-2.0));
        group.add(H.makeWireRing(0.7, 0x7dd3fc, "y", 0.75).translateX(2.0));
        // Solenoidal B arrowheads on bNode loop
        [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2].forEach(function (a) {
          group.add(H.makeArrow(
            new THREE.Vector3(2.0 + 0.7 * Math.cos(a), 0, 0.7 * Math.sin(a)),
            new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)),
            0.35, 0x7dd3fc, 0.02, 0.13, 0.05
          ));
        });
        [0, 1.57, 3.14, 4.71].forEach(function (a) {
          const d = new THREE.Vector3(Math.cos(a), Math.sin(a), 0);
          group.add(H.makeArrow(new THREE.Vector3(-2.0, 0, 0).addScaledVector(d, 0.25), d, 0.65, 0xfde047, 0.022, 0.14, 0.055));
        });

        group.add(H.makeLabel("CAMPO ELÉCTRICO E, D", new THREE.Vector3(-2.0, 1.45, 0), { color: "#facc15" }));
        group.add(H.makeLabel("∇·D = ρ (Gauss)", new THREE.Vector3(-2.0, -1.45, 0), { color: "#fca5a5" }));
        group.add(H.makeLabel("CAMPO MAGNÉTICO B, H", new THREE.Vector3(2.0, 1.45, 0), { color: "#38bdf8" }));
        group.add(H.makeLabel("∇·B = 0 · ∇×H = J", new THREE.Vector3(2.0, -1.45, 0), { color: "#93c5fd" }));

        if (s.regime === "dinamico") {
          const topArc = H.makeTube([new THREE.Vector3(1.2, 0.75, 0), new THREE.Vector3(0, 1.35, 0), new THREE.Vector3(-1.2, 0.75, 0)], 0.055, 0xf472b6, 0.95, false);
          const botArc = H.makeTube([new THREE.Vector3(-1.2, -0.75, 0), new THREE.Vector3(0, -1.35, 0), new THREE.Vector3(1.2, -0.75, 0)], 0.055, 0x34d399, 0.95, false);
          group.add(topArc, botArc);
          // Directional cones matching mutual coupling arrows: top B->E (-∂B/∂t), bottom E->B (+∂D/∂t)
          group.add(H.makeArrow(new THREE.Vector3(-0.7, 1.0, 0), new THREE.Vector3(-0.86, -0.5, 0).normalize(), 0.4, 0xf472b6, 0.032, 0.2, 0.09));
          group.add(H.makeArrow(new THREE.Vector3(0.7, -1.0, 0), new THREE.Vector3(0.86, 0.5, 0).normalize(), 0.4, 0x34d399, 0.032, 0.2, 0.09));
          group.add(H.makeLabel("B → E: ∇×E = −∂B/∂t", new THREE.Vector3(0, 1.75, 0), { color: "#f472b6" }));
          group.add(H.makeLabel("E → B: +∂D/∂t (desplazamiento)", new THREE.Vector3(0, -1.68, 0), { color: "#34d399" }));
          const p1 = H.makeSphere(0.14, 0xf472b6, 1.0, 0.65);
          const p2 = H.makeSphere(0.14, 0x34d399, 1.0, 0.65);
          group.add(p1, p2);
          s._animObj.p1 = p1;
          s._animObj.p2 = p2;
        } else {
          const wall = new THREE.Mesh(
            new THREE.BoxGeometry(0.14, 2.8, 2.4),
            new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.25, depthWrite: false })
          );
          H.addEdges(wall, 0xfca5a5, 0.75);
          group.add(wall);
          group.add(H.makeLabel("∂/∂t = 0: DESACOPLADOS (Electrostática | Magnetostática)", new THREE.Vector3(0, 1.75, 0), { color: "#fca5a5" }));
        }
      }
    },
    update: function (dt, t, s) {
      const a = s._animObj;
      if (!a) return;
      const isDyn = s.regime === "dinamico";
      if (a.mode === "gauss_e" && a.fluxBeads) {
        a.fluxBeads.forEach(function (fb) {
          const u = (t * 0.45 + fb.phase) % 1;
          fb.mesh.position.copy(fb.dir).multiplyScalar(0.38 + u * 2.15);
          fb.mesh.material.opacity = Math.max(0.1, 1 - u);
        });
      } else if (a.mode === "gauss_b" && a.bTracers) {
        a.bTracers.forEach(function (bt) {
          const segs = bt.pts.length - 1;
          const u = ((bt.phase + t * 0.24) % 1) * segs;
          const idx = Math.min(segs - 1, Math.floor(u));
          bt.mesh.position.lerpVectors(bt.pts[idx], bt.pts[idx + 1], u - idx);
        });
      } else if (a.mode === "faraday" && a.bArrow) {
        const bVal = isDyn ? Math.sin(t * 2.2) : 0.85;
        const dbdt = isDyn ? Math.cos(t * 2.2) : 0;
        const magB = Math.max(0.06, Math.abs(bVal));
        a.bArrow.visible = Math.abs(bVal) > 0.04;
        a.bArrow.scale.set(1, magB, 1);
        a.bArrow.rotation.z = bVal >= 0 ? 0 : Math.PI;
        a.bArrow.position.y = bVal >= 0 ? -1.6 * magB : 1.6 * magB;
        if (a.fluxDisc) a.fluxDisc.material.opacity = 0.06 + 0.16 * magB;

        a.eCurls.forEach(function (c) {
          c.arr.visible = Math.abs(dbdt) > 0.05;
          c.arr.scale.set(1, Math.max(0.1, Math.abs(dbdt)), 1);
          const rotDir = dbdt >= 0 ? 1 : -1;
          const tan = new THREE.Vector3(-rotDir * Math.sin(c.ang), 0, rotDir * Math.cos(c.ang));
          c.arr.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tan);
        });
      } else if (a.mode === "ampere_maxwell" && a.dArrows) {
        const dVal = isDyn ? Math.sin(t * 2.4) : 0.85;
        const jVal = isDyn ? Math.cos(t * 2.4) : 0;
        a.dArrows.forEach(function (d) {
          d.arr.visible = Math.abs(dVal) > 0.04;
          d.arr.scale.set(1, Math.max(0.1, Math.abs(dVal)), 1);
          d.arr.rotation.z = dVal >= 0 ? -Math.PI / 2 : Math.PI / 2;
          d.arr.position.set(dVal >= 0 ? -0.48 * Math.abs(dVal) : 0.48 * Math.abs(dVal), d.yOff, 0);
        });
        if (a.p1Mat && a.p2Mat) {
          const uQ = isDyn ? 0.5 + 0.5 * dVal : 0.92;
          a.p1Mat.color.lerpColors(new THREE.Color(0x38bdf8), new THREE.Color(0xf87171), uQ);
          a.p2Mat.color.lerpColors(new THREE.Color(0xf87171), new THREE.Color(0x38bdf8), uQ);
        }
        if (a.jBeads) {
          a.jBeads.forEach(function (jb) {
            jb.mesh.visible = isDyn;
            if (!isDyn) return;
            jb.phase = (jb.phase + dt * jVal * 0.48 + 1) % 1;
            const x = jb.isLeft ? -2.8 + jb.phase * 2.15 : 0.65 + jb.phase * 2.15;
            jb.mesh.position.set(x, 0, 0);
          });
        }
        const upH = new THREE.Vector3(0, 1, 0);
        const hDir = jVal >= 0 ? 1 : -1;
        const hSc = Math.max(0.15, Math.abs(jVal));
        a.hLoops.forEach(function (hl) {
          hl.ring.visible = isDyn && Math.abs(jVal) > 0.04;
          if (!hl.ring.visible) return;
          hl.ring.rotation.x += dt * hDir * 1.5;
          hl.tips.forEach(function (tp) {
            tp.arr.scale.set(1, hSc, 1);
            tp.arr.quaternion.setFromUnitVectors(upH, hDir > 0 ? tp.tanFwd : tp.tanBwd);
            tp.arr.position.copy(hDir > 0 ? tp.posFwd : tp.posBwd);
          });
        });
      } else if (a.mode === "todas" && isDyn && a.p1 && a.p2) {
        const u = (t * 0.7) % 1;
        a.p1.position.set(1.2 - 2.4 * u, 0.75 + 0.6 * Math.sin(Math.PI * u), 0);
        a.p2.position.set(-1.2 + 2.4 * u, -0.75 - 0.6 * Math.sin(Math.PI * u), 0);
      }
    },
    drawPlot: function (canvas, s, t) {
      const isDyn = s.regime === "dinamico";
      if (s.eqMode === "gauss_e") {
        const { ctx, T, toX, toY } = H.drawPlotAxes(canvas, 0, 3.0, 0, 1.15, {
          title: "Teorema de Gauss: Campo D(r) de Esfera Cargada (∇·D = ρ)",
          xLabel: "r / R",
          yLabel: "D / Dmáx"
        });
        ctx.save();
        ctx.strokeStyle = T.muted;
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(toX(1), toY(0));
        ctx.lineTo(toX(1), toY(1.15));
        ctx.stroke();
        ctx.restore();
        ctx.strokeStyle = T.amber;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        for (let i = 0; i <= 80; i++) {
          const r = (3.0 * i) / 80;
          const dVal = r <= 1.0 ? r : 1 / (r * r);
          if (i === 0) ctx.moveTo(toX(r), toY(dVal));
          else ctx.lineTo(toX(r), toY(dVal));
        }
        ctx.stroke();
        ctx.fillStyle = T.rose;
        ctx.font = "12px Inter, sans-serif";
        ctx.fillText("r ≤ R: D ∝ r (ρ>0)", toX(0.15), toY(1.02));
        ctx.fillStyle = T.teal;
        ctx.fillText("r > R: D ∝ 1/r² (ρ=0)", toX(1.35), toY(0.85));
        return;
      }
      if (s.eqMode === "gauss_b") {
        const { ctx, T, toX, toY } = H.drawPlotAxes(canvas, 0, 3.14, -1.15, 1.15, {
          title: "Balance de Flujo Magnético (∇·B = 0 ⇒ Φ_neto = 0)",
          xLabel: "θ [rad] (0 → π)",
          yLabel: "dΦ_B/dθ"
        });
        ctx.strokeStyle = T.teal;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        for (let i = 0; i <= 80; i++) {
          const x = (Math.PI * i) / 80;
          const y = Math.sin(2 * x);
          if (i === 0) ctx.moveTo(toX(x), toY(y));
          else ctx.lineTo(toX(x), toY(y));
        }
        ctx.stroke();
        ctx.strokeStyle = T.amber;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(toX(0), toY(0));
        ctx.lineTo(toX(3.14), toY(0));
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = T.teal;
        ctx.font = "12px Inter, sans-serif";
        ctx.fillText("Φ saliente (+)", toX(0.35), toY(1.0));
        ctx.fillStyle = T.rose;
        ctx.fillText("Φ entrante (−)", toX(1.75), toY(-1.0));
        ctx.fillStyle = T.amber;
        ctx.fillText("∮ B·dS = 0", toX(2.35), toY(0.14));
        return;
      }
      if (s.eqMode === "faraday") {
        const { ctx, T, toX, toY } = H.drawPlotAxes(canvas, 0, 6.28, -1.15, 1.15, {
          title: isDyn ? "Stokes / Faraday: B(t) [cian] induce ∇×E = −∂B/∂t [rosa]" : "Régimen Estático: ∂B/∂t = 0 ⇒ ∇×E = 0",
          xLabel: "ωt [rad]",
          yLabel: "Norm."
        });
        ctx.strokeStyle = T.teal;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        for (let i = 0; i <= 90; i++) {
          const x = (2 * Math.PI * i) / 90;
          const y = isDyn ? Math.sin(x + (t || 0) * 2.2) : 0.85;
          if (i === 0) ctx.moveTo(toX(x), toY(y));
          else ctx.lineTo(toX(x), toY(y));
        }
        ctx.stroke();
        ctx.strokeStyle = T.rose;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        for (let i = 0; i <= 90; i++) {
          const x = (2 * Math.PI * i) / 90;
          const y = isDyn ? -Math.cos(x + (t || 0) * 2.2) : 0;
          if (i === 0) ctx.moveTo(toX(x), toY(y));
          else ctx.lineTo(toX(x), toY(y));
        }
        ctx.stroke();
        ctx.font = "12px Inter, sans-serif";
        ctx.fillStyle = T.teal;
        ctx.fillText("B(t)", toX(0.2), toY(1.02));
        ctx.fillStyle = T.rose;
        ctx.fillText("∇×E = −∂B/∂t", toX(1.2), toY(1.02));
        return;
      }
      if (s.eqMode === "ampere_maxwell") {
        const { ctx, T, toX, toY } = H.drawPlotAxes(canvas, 0, 6.28, -1.2, 1.32, {
          title: isDyn ? "Ampere-Maxwell: J_cond [ámbar] en fase con ∂D/∂t [verde]" : "CC Capacitor Abierto: D = cte · J = 0 · ∂D/∂t = 0",
          xLabel: "ωt [rad]",
          yLabel: "Norm."
        });
        ctx.strokeStyle = T.amber;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        for (let i = 0; i <= 90; i++) {
          const x = (2 * Math.PI * i) / 90;
          const y = isDyn ? Math.cos(x - (t || 0) * 2.4) : 0;
          if (i === 0) ctx.moveTo(toX(x), toY(y));
          else ctx.lineTo(toX(x), toY(y));
        }
        ctx.stroke();
        ctx.strokeStyle = T.green;
        ctx.lineWidth = 2.4;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        for (let i = 0; i <= 90; i++) {
          const x = (2 * Math.PI * i) / 90;
          const y = isDyn ? 0.94 * Math.cos(x - (t || 0) * 2.4) : 0;
          if (i === 0) ctx.moveTo(toX(x), toY(y));
          else ctx.lineTo(toX(x), toY(y));
        }
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.font = "600 11px Inter, sans-serif";
        ctx.textAlign = "left";
        ctx.fillStyle = T.amber;
        ctx.fillText("— J_cond", toX(0.35), toY(1.14));
        ctx.fillStyle = T.green;
        ctx.fillText("-- ∂D/∂t (en fase)", toX(2.4), toY(1.14));
        return;
      }
      const { ctx, T, toX, toY } = H.drawPlotAxes(canvas, 0, 6.28, -1.2, 1.32, {
        title: isDyn ? "Onda EM en Vacío: E(t) [ámbar] y B(t) [cian] en fase" : "Régimen Estático (∂/∂t = 0): Campos Desacoplados",
        xLabel: "ωt [rad]",
        yLabel: "Norm."
      });
      ctx.strokeStyle = T.amber;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      for (let i = 0; i <= 90; i++) {
        const x = (2 * Math.PI * i) / 90;
        const y = isDyn ? Math.sin(x - (t || 0) * 2.0) : 0.75;
        if (i === 0) ctx.moveTo(toX(x), toY(y));
        else ctx.lineTo(toX(x), toY(y));
      }
      ctx.stroke();

      ctx.strokeStyle = T.teal;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (let i = 0; i <= 90; i++) {
        const x = (2 * Math.PI * i) / 90;
        const y = isDyn ? 0.85 * Math.sin(x - (t || 0) * 2.0) : -0.55;
        if (i === 0) ctx.moveTo(toX(x), toY(y));
        else ctx.lineTo(toX(x), toY(y));
      }
      ctx.stroke();
      ctx.font = "600 11px Inter, sans-serif";
      ctx.textAlign = "left";
      ctx.fillStyle = T.amber;
      ctx.fillText("— E(t)", toX(0.35), toY(1.14));
      ctx.fillStyle = T.teal;
      ctx.fillText("— B(t) (en fase)", toX(1.85), toY(1.14));
    },
    getReadout: function (s) {
      const reg = s.regime === "dinamico" ? "Dinámico (∂/∂t ≠ 0)" : "Estático (∂/∂t = 0)";
      const eqInfo = {
        todas: [reg, s.regime === "dinamico" ? "E ↔ B acoplados (ondas EM)" : "Electrostática y Magnetostática independientes", "Helmholtz: ∇· + ∇× definen el campo", "∇×E = −∂B/∂t , ∇×H = J + ∂D/∂t"],
        gauss_e: [reg, "∇·D = ρ (fuente escalar: cargas)", "∮ D·dS = Q_enc", "Si ρ = 0 ⇒ ∇·D = 0"],
        gauss_b: [reg, "∇·B = 0 (sin monopolos)", "∮ B·dS = 0 siempre", "Líneas de campo siempre cerradas"],
        faraday: [reg, s.regime === "dinamico" ? "∇×E = −∂B/∂t ≠ 0" : "∇×E = 0 (campo conservativo)", "∮ E·dl = −dΦB/dt (Stokes)", "E inducido no tiene origen en cargas"],
        ampere_maxwell: [reg, s.regime === "dinamico" ? "∇×H = J + ∂D/∂t" : "∇×H = J (Ampere clásico)", "∂D/∂t salva continuidad en capacitores", "Permite propagación de ondas en el vacío"]
      };
      const row = eqInfo[s.eqMode];
      return [
        { k: "Régimen", v: row[0] },
        { k: "Ecuación diferencial", v: row[1] },
        { k: "Forma integral / Stokes-Gauss", v: row[2] },
        { k: "Consecuencia física", v: row[3] }
      ];
    }
  };
})();
