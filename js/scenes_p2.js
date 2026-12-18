(function () {
  "use strict";
  const EM = (window.EMSim = window.EMSim || {});
  EM.modules = EM.modules || {};
  const H = EM.H;

  function evalFerroB(hNorm, branch, virgin) {
    // Smooth Preisach-inspired dimensionless M(H) in [-1, 1], with Hci = 0.36, Br ~ 0.90, Hc(B=0) ~ 0.335
    const hc = 0.36;
    const k = 3.6;
    if (virgin) {
      const m = Math.tanh(2.1 * hNorm) * (1 - 0.15 * Math.exp(-3 * Math.abs(hNorm)));
      return { m: m, b: 0.28 * hNorm + 1.05 * m };
    }
    const shift = branch > 0 ? -hc : hc; // branch > 0: upper (descending from +sat); branch < 0: lower (ascending from -sat)
    const m = Math.tanh(k * (hNorm - shift));
    return { m: m, b: 0.28 * hNorm + 1.05 * m };
  }

  // =========================================================================
  // 6. MATERIALES MAGNÉTICOS E HISTÉRESIS B–H
  // =========================================================================
  EM.modules.materiales_magneticos = {
    id: "materiales_magneticos",
    groupName: "Parcial 2",
    title: "Materiales Magnéticos e Histéresis B–H",
    subtitle: "Diamagnéticos, Paramagnéticos y Ferromagnéticos · Dominios de Weiss, Remanencia (Br) y Coercitividad (Hc)",
    camera: [5.6, 3.8, 6.2],
    state: {
      material: "ferro",
      hField: 0.0,
      autoCycle: "off",
      branch: 1,
      virgin: false,
      _prevH: 0.0,
      _dipoles: [],
      _hArrows: [],
      _fluxLines: []
    },
    controls: [
      {
        type: "select",
        key: "material",
        label: "Tipo de material",
        options: [
          { value: "ferro", text: "Ferromagnético (Fe, Ni, Co · μr ≫ 1)" },
          { value: "para", text: "Paramagnético (Al, Pt, O₂ · χm > 0 débil)" },
          { value: "dia", text: "Diamagnético (Cu, Bi, H₂O · χm < 0)" }
        ]
      },
      { type: "range", key: "hField", label: "Campo externo H / Hsat", min: -1.2, max: 1.2, step: 0.04, unit: "" },
      {
        type: "select",
        key: "autoCycle",
        label: "Modo de excitación H",
        options: [
          { value: "off", text: "Manual (deslizador H)" },
          { value: "on", text: "Ciclo automático H(t)" }
        ]
      },
      { type: "button", key: "btnFlipBranch", label: "Invertir rama (±Hsat)", visibleWhen: (s) => s.material === "ferro" },
      { type: "button", key: "btnDemag", label: "Desmagnetizar (ir a 0,0)", visibleWhen: (s) => s.material === "ferro" }
    ],
    formulaHtml:
      "<b>B = μ₀(H + M) = μ₀(1 + χ<sub>m</sub>)H = μ₀μ<sub>r</sub>H</b><br/>" +
      "• <b>Diamagnético:</b> χ<sub>m</sub> &lt; 0 (μ<sub>r</sub> &lt; 1), dipolos inducidos opuestos a H (Ley de Lenz atómica), expulsa levemente B.<br/>" +
      "• <b>Paramagnético:</b> χ<sub>m</sub> &gt; 0 pequeño (μ<sub>r</sub> &gt; 1), alineación parcial térmica con H, sin histéresis.<br/>" +
      "• <b>Ferromagnético:</b> Dominios de Weiss, curva B–H no lineal con saturación, <b>remanencia B<sub>r</sub></b> (B en H=0) y <b>coercitividad H<sub>c</sub></b> (H que anula B).",
    biblioHtml:
      "<b>Cátedra FEM (UHI):</b> Clases VII y XI (Propiedades Magnéticas e Histéresis B–H).<br/>" +
      "<b>Bibliografía:</b> Young &amp; Freedman (Sears-Zemansky), Cap. 28 (sec. 28.8) · D. K. Cheng, <i>Fundamentos de Electromagnetismo</i>, Cap. 6.",
    examNote:
      "Final 10-12-2025 (ej. 5): Identificá claramente en el gráfico B–H el punto de Remanencia B<sub>r</sub> (intersección con eje B en H=0) y Coercitividad H<sub>c</sub> (intersección con eje H en B=0). El área del lazo representa la energía disipada por unidad de volumen y por ciclo (∮ H dB).",
    onAction: function (key, s) {
      if (key === "btnDemag") {
        s.hField = 0;
        s._prevH = 0;
        s._prevDir = 0;
        s.virgin = true;
        s.branch = -1;
        s.autoCycle = "off";
        return true;
      }
      if (key === "btnFlipBranch") {
        s.virgin = false;
        s.branch = -s.branch;
        return true;
      }
      return false;
    },
    build: function (group, s) {
      s._dipoles = [];
      s._hArrows = [];
      s._fluxLines = [];
      s._coilBeads = [];
      s._domainWalls = [];

      // Continuous laboratory bench base + specimen cradle under coils & core
      group.add(H.makeBenchBase(6.2, 3.6, -2.35));
      group.add(H.makeLabPedestal(0.45, -1.12, -2.35));

      [-2.5, 2.5].forEach(function (xPos) {
        const mainCoil = new THREE.Mesh(
          new THREE.TorusGeometry(1.75, 0.09, 18, 52),
          new THREE.MeshStandardMaterial({ color: 0xb45309, metalness: 0.78, roughness: 0.24 })
        );
        mainCoil.rotation.y = Math.PI / 2;
        mainCoil.position.x = xPos;
        group.add(mainCoil);

        for (let w = 0; w < 8; w++) {
          const ang = (w / 8) * Math.PI * 2;
          const wrap = new THREE.Mesh(
            new THREE.TorusGeometry(0.11, 0.024, 8, 16),
            new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.85, roughness: 0.2 })
          );
          wrap.position.set(xPos, 1.75 * Math.cos(ang), 1.75 * Math.sin(ang));
          wrap.lookAt(xPos, 0, 0);
          group.add(wrap);
        }
        const mount = H.makeLabPedestal(0.36, -1.8, -2.35);
        mount.position.x = xPos;
        group.add(mount);

        for (let b = 0; b < 5; b++) {
          const bead = H.makeSphere(0.055, 0xfde047, 0.96, 0.55);
          group.add(bead);
          s._coilBeads.push({ mesh: bead, xPos: xPos, phase: b / 5 });
        }
      });
      group.add(H.makeLabel("Bobina excitadora H", new THREE.Vector3(-2.5, 2.15, 0), { color: "#fcd34d" }));

      const matColors = { ferro: 0x3b82f6, para: 0x10b981, dia: 0xa855f7 };
      const sampleGeo = new THREE.BoxGeometry(2.6, 2.2, 2.2);
      const sampleMat = new THREE.MeshStandardMaterial({
        color: matColors[s.material],
        transparent: true,
        opacity: 0.16,
        roughness: 0.18,
        metalness: 0.12,
        depthWrite: false
      });
      const sample = new THREE.Mesh(sampleGeo, sampleMat);
      H.addEdges(sample, matColors[s.material], 0.72);
      group.add(sample);

      if (s.material === "ferro") {
        const wMat1 = new THREE.MeshBasicMaterial({ color: 0x60a5fa, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false });
        const wallH = new THREE.Mesh(new THREE.PlaneGeometry(2.54, 2.14), wMat1);
        wallH.rotation.x = Math.PI / 2;
        const wMat2 = wMat1.clone();
        const wallV = new THREE.Mesh(new THREE.PlaneGeometry(2.54, 2.14), wMat2);
        group.add(wallH, wallV);
        s._domainWalls.push(wallH, wallV);
      }

      const matNames = { ferro: "Núcleo Ferromagnético (Dominios)", para: "Muestra Paramagnética", dia: "Muestra Diamagnética" };
      group.add(H.makeLabel(matNames[s.material], new THREE.Vector3(0, 1.55, 0), { color: "#e2e8f0" }));

      // 3x3x3 two-tone magnetic dipole needles inside specimen
      const coords = [-0.75, 0, 0.75];
      for (let ix = 0; ix < 3; ix++) {
        for (let iy = 0; iy < 3; iy++) {
          for (let iz = 0; iz < 3; iz++) {
            const pos = new THREE.Vector3(coords[ix], coords[iy], coords[iz]);
            const holder = new THREE.Group();
            holder.position.copy(pos);

            const tailS = new THREE.Mesh(
              new THREE.CylinderGeometry(0.032, 0.032, 0.17, 10),
              new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.35, metalness: 0.5 })
            );
            tailS.rotation.z = -Math.PI / 2;
            tailS.position.x = -0.085;
            holder.add(tailS);

            const shaft = new THREE.Mesh(
              new THREE.CylinderGeometry(0.034, 0.034, 0.17, 12),
              new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0x713f12, emissiveIntensity: 0.3, roughness: 0.28, metalness: 0.4 })
            );
            shaft.rotation.z = -Math.PI / 2;
            shaft.position.x = 0.085;
            holder.add(shaft);

            const tip = new THREE.Mesh(
              new THREE.ConeGeometry(0.075, 0.16, 14),
              new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xca8a04, emissiveIntensity: 0.4, roughness: 0.25, metalness: 0.35 })
            );
            tip.rotation.z = -Math.PI / 2;
            tip.position.x = 0.24;
            holder.add(tip);

            group.add(holder);
            const dyD = coords[iy] !== 0 ? (coords[iy] > 0 ? 0 : 1) : ((ix + iz) % 2);
            const dzD = coords[iz] !== 0 ? (coords[iz] > 0 ? 0 : 2) : (((ix + iy) % 2) * 2);
            const domainId = dyD + dzD;
            const randAxis = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
            s._dipoles.push({
              holder: holder,
              shaftMat: shaft.material,
              tipMat: tip.material,
              domainId: domainId,
              randTheta: Math.random() * Math.PI * 2,
              randPhi: Math.acos(2 * Math.random() - 1),
              jitterPhase: Math.random() * 10,
              randAxis: randAxis
            });
          }
        }
      }

      [-1.55, 1.55].forEach(function (yOff) {
        const arr = H.makeArrow(new THREE.Vector3(-1.4, yOff, -1.2), new THREE.Vector3(1, 0, 0), 2.8, 0x38bdf8, 0.035, 0.25, 0.09);
        group.add(arr);
        s._hArrows.push(arr);
      });
      group.add(H.makeLabel("H externo", new THREE.Vector3(0, -1.85, -1.2), { color: "#38bdf8" }));

      // Flux lines positioned cleanly between dipole rows + dual directional cones
      const rOffsets = [
        [0.36, 0.36], [0.36, -0.36], [-0.36, 0.36], [-0.36, -0.36], [0, 0.88], [0, -0.88]
      ];
      const coneGeo = new THREE.ConeGeometry(0.062, 0.17, 12);
      rOffsets.forEach(function (off, idx) {
        const pts = [];
        for (let k = 0; k <= 28; k++) {
          const x = -3.4 + (6.8 * k) / 28;
          pts.push(new THREE.Vector3(x, off[0], off[1]));
        }
        const geo = new THREE.BufferGeometry().setFromPoints(pts);
        const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.78 }));
        const dirCone = new THREE.Mesh(
          coneGeo,
          new THREE.MeshStandardMaterial({ color: 0x34d399, emissive: 0x10b981, emissiveIntensity: 0.48 })
        );
        group.add(line, dirCone);
        s._fluxLines.push({ line: line, dirCone: dirCone, baseY: off[0], baseZ: off[1], phase: idx / rOffsets.length });
      });
      group.add(H.makeLabel("Líneas de flujo B", new THREE.Vector3(1.55, 1.25, 0.75), { color: "#34d399" }));
    },
    update: function (dt, t, s) {
      if (s.autoCycle === "on") {
        const prev = s.hField;
        s.hField = 1.15 * Math.sin(t * 0.9);
        s.virgin = false;
        s.branch = s.hField < prev ? 1 : -1;
      } else {
        if (Math.abs(s.hField - s._prevH) > 1e-4) {
          const dir = Math.sign(s.hField - s._prevH);
          if (s._prevDir && dir !== s._prevDir && Math.abs(s._prevH) > 0.05) s.virgin = false;
          if (Math.abs(s.hField) > 0.9) s.virgin = false;
          s.branch = s.hField < s._prevH ? 1 : -1;
          s._prevDir = dir;
          s._prevH = s.hField;
        }
      }

      const h = s.hField;
      const mu0Slope = 0.55 / 1.2;
      let magNorm = 0;
      if (s.material === "ferro") {
        magNorm = evalFerroB(h, s.branch, s.virgin).m;
      } else if (s.material === "para") {
        // Scaled magnetization consistently matching B = (0.85)*H > mu0*H
        magNorm = (0.85 - mu0Slope) * h;
      } else {
        // Diamagnetic: weak opposing M => 0 < mu_r < 1 (B stays in same direction as H)
        magNorm = (0.25 - mu0Slope) * h;
      }

      // Scale external H arrows
      s._hArrows.forEach(function (arr) {
        const mag = Math.max(0.08, Math.abs(h));
        arr.visible = Math.abs(h) > 0.03;
        arr.position.x = h >= 0 ? -1.4 * mag : 1.4 * mag;
        arr.scale.set(1, mag, 1);
        arr.rotation.z = h >= 0 ? -Math.PI / 2 : Math.PI / 2;
      });

      // Domain resting directions for unmagnetized Weiss domains (4 domains canceling)
      const domainAngles = [
        new THREE.Vector3(1, 0.3, 0).normalize(),
        new THREE.Vector3(-1, -0.3, 0).normalize(),
        new THREE.Vector3(0, 1, 0.25).normalize(),
        new THREE.Vector3(0, -1, -0.25).normalize()
      ];

      const alignDir = new THREE.Vector3(magNorm >= 0 ? 1 : -1, 0, 0);
      const alignStrength = Math.min(1, Math.abs(magNorm));
      const xAxis = new THREE.Vector3(1, 0, 0);

      s._dipoles.forEach(function (d) {
        let dir = new THREE.Vector3();
        if (s.material === "ferro") {
          const domDir = domainAngles[d.domainId];
          dir.copy(domDir).lerp(alignDir, Math.pow(alignStrength, 0.7)).normalize();
          const col = magNorm >= 0 ? 0xfacc15 : 0xfb7185;
          d.shaftMat.color.setHex(alignStrength < 0.12 ? 0x94a3b8 : col);
          d.tipMat.color.setHex(alignStrength < 0.12 ? 0xcbd5e1 : 0xfef08a);
          d.holder.scale.setScalar(1.0);
        } else if (s.material === "para") {
          const wob = 0.55 * Math.sin(t * 4.2 + d.jitterPhase);
          const th = new THREE.Vector3(
            Math.cos(d.randTheta + wob),
            Math.sin(d.randTheta + wob) * Math.sin(d.randPhi),
            Math.cos(d.randPhi)
          ).normalize();
          dir.copy(th).lerp(alignDir, alignStrength * 0.85).normalize();
          d.shaftMat.color.setHex(0x34d399);
          d.tipMat.color.setHex(0xa7f3d0);
          d.holder.scale.setScalar(0.88);
        } else {
          // Diamagnetic: moment grows only when H != 0 and opposes H
          dir.set(h >= 0 ? -1 : 1, 0, 0);
          const amp = Math.min(1.0, Math.abs(h) / 0.8);
          d.holder.scale.setScalar(0.15 + 0.8 * amp);
          d.shaftMat.color.setHex(0xc084fc);
          d.tipMat.color.setHex(0xf3e8ff);
        }
        const q = new THREE.Quaternion().setFromUnitVectors(xAxis, dir);
        d.holder.quaternion.copy(q);
      });

      // Warp magnetic flux lines near x in [-1.3, 1.3]
      // Ferro pulls lines in strongly; Para pulls weakly; Dia pushes lines slightly out
      let pinch = 0;
      if (s.material === "ferro") pinch = -0.45;
      else if (s.material === "para") pinch = -0.14;
      else pinch = 0.28;

      const activity = s.material === "ferro"
        ? (s.virgin && Math.abs(h) < 0.03 ? 0 : Math.max(0.15, Math.abs(magNorm)))
        : Math.min(1, Math.abs(h) / 1.2);
      const pinchEff = pinch * activity;

      if (s._domainWalls) {
        s._domainWalls.forEach(function (w) {
          w.material.opacity = Math.max(0.015, 0.16 * (1 - alignStrength * 0.92));
        });
      }
      if (s._coilBeads) {
        const activeH = Math.abs(h) > 0.03;
        s._coilBeads.forEach(function (b) {
          b.mesh.visible = activeH;
          if (!activeH) return;
          b.phase = (b.phase + dt * (h >= 0 ? 1 : -1) * Math.max(0.2, Math.abs(h)) * 0.55 + 1) % 1;
          const ang = b.phase * Math.PI * 2;
          b.mesh.position.set(b.xPos, 1.75 * Math.cos(ang), 1.75 * Math.sin(ang));
        });
      }

      const bTotalEst = s.material === "ferro" ? evalFerroB(h, s.branch, s.virgin).b : (mu0Slope * h + magNorm);
      const bDir = bTotalEst >= 0 ? 1 : -1;
      const bSpeed = Math.min(1.1, Math.abs(bTotalEst) * 0.55);

      s._fluxLines.forEach(function (fl) {
        const posAttr = fl.line.geometry.attributes.position;
        for (let k = 0; k < posAttr.count; k++) {
          const x = posAttr.getX(k);
          const factor = 1 + pinchEff * Math.exp(-(x * x) / 1.4);
          posAttr.setY(k, fl.baseY * factor);
          posAttr.setZ(k, fl.baseZ * factor);
        }
        posAttr.needsUpdate = true;

        if (fl.dirCone) {
          fl.phase = (fl.phase + dt * bDir * Math.max(0.08, bSpeed) + 1) % 1;
          const cx = -3.2 + fl.phase * 6.4;
          const cFactor = 1 + pinchEff * Math.exp(-(cx * cx) / 1.4);
          fl.dirCone.visible = Math.abs(bTotalEst) > 0.03;
          fl.dirCone.position.set(cx, fl.baseY * cFactor, fl.baseZ * cFactor);
          fl.dirCone.rotation.z = bDir > 0 ? -Math.PI / 2 : Math.PI / 2;
        }
      });
    },
    drawPlot: function (canvas, s) {
      const title = s.material === "ferro"
        ? "Ciclo de Histéresis B(H) [azul/cian] y Curva Virgen"
        : (s.material === "para" ? "Paramagnético: χm > 0 (|B| > |μ₀H| · χm exagerada)" : "Diamagnético: χm < 0 (|B| < |μ₀H| · χm exagerada)");
      const { ctx, T, toX, toY } = H.drawPlotAxes(canvas, -1.25, 1.25, -1.45, 1.45, {
        title: title,
        xLabel: "H norm",
        yLabel: "B norm"
      });

      if (s.material === "ferro") {
        // Shaded hysteresis loop fill
        ctx.fillStyle = T.dark ? "rgba(56, 189, 248, 0.12)" : "rgba(29, 78, 216, 0.1)";
        ctx.beginPath();
        for (let i = 0; i <= 50; i++) {
          const hn = -1.2 + (2.4 * i) / 50;
          const b = evalFerroB(hn, 1, false).b;
          if (i === 0) ctx.moveTo(toX(hn), toY(b));
          else ctx.lineTo(toX(hn), toY(b));
        }
        for (let i = 50; i >= 0; i--) {
          const hn = -1.2 + (2.4 * i) / 50;
          const b = evalFerroB(hn, -1, false).b;
          ctx.lineTo(toX(hn), toY(b));
        }
        ctx.closePath();
        ctx.fill();

        // Virgin curve dashed
        ctx.strokeStyle = T.muted;
        ctx.setLineDash([5, 5]);
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let i = 0; i <= 30; i++) {
          const hn = (1.2 * i) / 30;
          const b = evalFerroB(hn, 1, true).b;
          if (i === 0) ctx.moveTo(toX(hn), toY(b));
          else ctx.lineTo(toX(hn), toY(b));
        }
        ctx.stroke();
        ctx.setLineDash([]);

        const drawBranch = function (br, color) {
          ctx.strokeStyle = color;
          ctx.lineWidth = 2.8;
          ctx.beginPath();
          for (let i = 0; i <= 60; i++) {
            const hn = -1.2 + (2.4 * i) / 60;
            const b = evalFerroB(hn, br, false).b;
            if (i === 0) ctx.moveTo(toX(hn), toY(b));
            else ctx.lineTo(toX(hn), toY(b));
          }
          ctx.stroke();
        };
        drawBranch(1, s.branch > 0 ? T.blue : (T.dark ? "#2c465c" : "#93c5fd"));
        drawBranch(-1, s.branch < 0 ? T.teal : (T.dark ? "#294246" : "#99f6e4"));

        const brVal = evalFerroB(0, 1, false).b;
        ctx.font = "600 11.5px Inter, sans-serif";
        ctx.textAlign = "left";
        ctx.fillStyle = T.rose;
        [brVal, -brVal].forEach(function (yv, i) {
          ctx.beginPath();
          ctx.arc(toX(0), toY(yv), 4.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillText(i === 0 ? "+Br" : "−Br", toX(0) + 6, toY(yv) + 4);
        });
        let loHc = -0.5, hiHc = 0.0;
        for (let k = 0; k < 24; k++) {
          const midHc = 0.5 * (loHc + hiHc);
          if (evalFerroB(midHc, 1, false).b > 0) hiHc = midHc;
          else loHc = midHc;
        }
        const hcB = Math.abs(0.5 * (loHc + hiHc));
        ctx.fillStyle = T.green;
        [-hcB, hcB].forEach(function (xv) {
          ctx.beginPath();
          ctx.arc(toX(xv), toY(0), 4.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillText(xv < 0 ? "−Hc" : "+Hc", toX(xv) - 10, toY(0) + 14);
        });

        const cur = evalFerroB(s.hField, s.branch, s.virgin).b;
        ctx.strokeStyle = T.amber;
        ctx.lineWidth = 1.2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(toX(s.hField), toY(0));
        ctx.lineTo(toX(s.hField), toY(cur));
        ctx.lineTo(toX(0), toY(cur));
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = T.amber;
        ctx.beginPath();
        ctx.arc(toX(s.hField), toY(cur), 6, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.strokeStyle = T.muted;
        ctx.setLineDash([6, 6]);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(toX(-1.2), toY(-0.55));
        ctx.lineTo(toX(1.2), toY(0.55));
        ctx.stroke();
        ctx.setLineDash([]);

        const slope = s.material === "para" ? 0.85 : 0.25;
        ctx.strokeStyle = s.material === "para" ? T.green : T.rose;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(toX(-1.2), toY(-1.2 * slope));
        ctx.lineTo(toX(1.2), toY(1.2 * slope));
        ctx.stroke();

        const hN = s.hField / 1.2;
        ctx.fillStyle = T.amber;
        ctx.beginPath();
        ctx.arc(toX(hN * 1.2), toY(hN * 1.2 * slope), 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = "600 11.5px Inter, sans-serif";
        ctx.fillStyle = T.muted;
        ctx.textAlign = "left";
        ctx.fillText("Vacío μ₀H", toX(0.52), toY(0.24) + 16);
      }
    },
    getReadout: function (s) {
      if (s.material === "ferro") {
        const res = evalFerroB(s.hField, s.branch, s.virgin);
        const brVal = evalFerroB(0, 1, false).b;
        return [
          { k: "Régimen", v: s.virgin ? "Curva virgen inicial" : s.branch > 0 ? "Rama superior (descendente)" : "Rama inferior (ascendente)" },
          { k: "Magnetización M/Msat", v: res.m.toFixed(2) },
          { k: "Inducción B (rel.)", v: res.b.toFixed(2) + " (Br ≈ " + brVal.toFixed(2) + ")" },
          { k: "Susceptibilidad χm", v: "Muy alta (no lineal · dominios)" }
        ];
      }
      if (s.material === "para") {
        return [
          { k: "Permeabilidad relativa μr", v: "≈ 1 + 10⁻⁴ (> 1)" },
          { k: "Magnetización M", v: (1e-4 * s.hField).toExponential(2) + " · Hsat (a favor de H)" },
          { k: "Histéresis / Remanencia", v: "Nula (Br = 0, Hc = 0)" },
          { k: "Efecto térmico", v: "Sigue Ley de Curie (χ ∝ 1/T)" }
        ];
      }
      return [
        { k: "Permeabilidad relativa μr", v: "≈ 1 − 10⁻⁵ (< 1)" },
        { k: "Magnetización M", v: (-1e-5 * s.hField).toExponential(2) + " · Hsat (opuesta a H)" },
        { k: "Histéresis / Remanencia", v: "Nula (solo existe con H ≠ 0)" },
        { k: "Comportamiento de flujo", v: "Expele levemente líneas B" }
      ];
    }
  };

  // =========================================================================
  // 7. ONDAS EM, POLARIZACIÓN, POYNTING E INCIDENCIA NORMAL
  // =========================================================================
  EM.modules.ondas_polarizacion = {
    id: "ondas_polarizacion",
    groupName: "Parcial 2",
    title: "Ondas EM, Polarización, Poynting e Incidencia",
    subtitle: "E(z,t) × H(z,t) = S · Lineal/Circular/Elíptica · Fuente isotrópica (1/r²) · Reflexión Γ y Transmisión τ",
    camera: [6.0, 4.0, 6.8],
    state: {
      mode: "pol",
      polPreset: "circ_izq",
      phaseDeg: 90,
      ampRatio: 1.0,
      distR: 2.0,
      powerW: 10,
      medium2: "diel4",
      _animObj: null
    },
    controls: [
      {
        type: "select",
        key: "mode",
        label: "Fenómeno ondulatorio",
        options: [
          { value: "pol", text: "Polarización E(z,t), H y Poynting S" },
          { value: "fuente", text: "Fuente puntual isotrópica (P / 4πr²)" },
          { value: "incidencia", text: "Incidencia normal: Reflexión Γ y Transmisión τ" }
        ]
      },
      {
        type: "select",
        key: "polPreset",
        label: "Preset polarización",
        visibleWhen: (s) => s.mode === "pol",
        options: [
          { value: "circ_izq", text: "Circular Izq. (IEEE): E₀e^(i(ωt−kz))x̂ + E₀e^(i(ωt−kz+90°))ŷ" },
          { value: "lin_x", text: "Lineal horizontal (solo x̂)" },
          { value: "lin_45", text: "Lineal diagonal 45° (Δφ = 0°)" },
          { value: "elip", text: "Elíptica libre (Ey/Ex y Δφ ajustables)" }
        ]
      },
      { type: "range", key: "phaseDeg", label: "Desfasaje Δφ (Elíptica)", min: -180, max: 180, step: 15, unit: "°", visibleWhen: (s) => s.mode === "pol" && s.polPreset === "elip" },
      { type: "range", key: "ampRatio", label: "Relación Ey / Ex", min: 0.0, max: 1.5, step: 0.1, unit: "", visibleWhen: (s) => s.mode === "pol" && s.polPreset === "elip" },
      { type: "range", key: "distR", label: "Distancia r (Fuente puntual)", min: 1.0, max: 4.0, step: 0.2, unit: "m", visibleWhen: (s) => s.mode === "fuente" },
      { type: "range", key: "powerW", label: "Potencia irradiada P", min: 5, max: 100, step: 5, unit: "W", visibleWhen: (s) => s.mode === "fuente" },
      {
        type: "select",
        key: "medium2",
        label: "Medio 2 (Incidencia normal)",
        visibleWhen: (s) => s.mode === "incidencia",
        options: [
          { value: "diel4", text: "Dieléctrico εr = 4 (Parcial 2: Γ = −1/3)" },
          { value: "diel9", text: "Dieléctrico εr = 9 (Γ = −1/2)" },
          { value: "pec", text: "Conductor perfecto (Γ = −1, τ = 0)" }
        ]
      }
    ],
    formulaHtml:
      "• <b>Polarización:</b> E(z,t) = E<sub>0x</sub> cos(ωt − kz) x̂ + E<sub>0y</sub> cos(ωt − kz + Δφ) ŷ<br/>" +
      "• <b>Vector de Poynting:</b> <b>S = E × H</b> [W/m²]; irradiancia media <b>S<sub>prom</sub> = P/(4πr²)</b>, con <b>E<sub>ef</sub> = E₀/√2 = √(η₀ S<sub>prom</sub>)</b> ∝ 1/r.<br/>" +
      "• <b>Incidencia normal:</b> <b>Γ = (η₂ − η₁)/(η₂ + η₁)</b>, <b>τ = 1 + Γ = 2η₂/(η₂ + η₁)</b>, con η = η₀/√ε<sub>r</sub>.",
    biblioHtml:
      "<b>Cátedra FEM (UHI):</b> Clases IX–X (Ondas EM Planas, Polarización, Vector de Poynting y Reflexión Normal).<br/>" +
      "<b>Bibliografía:</b> D. K. Cheng, <i>Fundamentos de Electromagnetismo para Ingeniería</i>, Cap. 8 · D. J. Griffiths, Cap. 9.",
    examNote:
      "Parcial 2 típico: 1) Lo único inalterable al cambiar de medio es la frecuencia f. 2) E₀e^(i(ωt−kz))x̂ + E₀e^(i(ωt−kz+90°))ŷ es polarización circular izquierda (convención IEEE). 3) En conductor perfecto Γ = −1, τ = 0; con εr = 4 desde aire, η₂ = η₀/2 → Γ = −1/3, τ = 2/3.",
    _getPolParams: function (s) {
      if (s.polPreset === "lin_x") return { ex: 1.25, ey: 0, nx: 1.0, ny: 0.0, phi: 0 };
      if (s.polPreset === "lin_45") return { ex: 1.15, ey: 1.15, nx: Math.SQRT1_2, ny: Math.SQRT1_2, phi: 0 };
      if (s.polPreset === "circ_izq") return { ex: 1.25, ey: 1.25, nx: 1.0, ny: 1.0, phi: Math.PI / 2 };
      return { ex: 1.25, ey: 1.25 * s.ampRatio, nx: 1.0, ny: s.ampRatio, phi: (s.phaseDeg * Math.PI) / 180 };
    },
    build: function (group, s) {
      s._animObj = {};
      if (s.mode === "pol") {
        const zAxis = new THREE.Mesh(
          new THREE.CylinderGeometry(0.028, 0.028, 8.4, 12),
          new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.7, roughness: 0.28 })
        );
        zAxis.rotation.x = Math.PI / 2;
        group.add(zAxis);
        group.add(H.makeLabel("+z (propagación k)", new THREE.Vector3(0, 0.35, 4.4), { color: "#94a3b8" }));

        const N = 34;
        const eShafts = [];
        const hShafts = [];
        const eArrowTips = [];
        const hArrowTips = [];
        const shaftGeo = new THREE.CylinderGeometry(0.015, 0.015, 1.0, 8);
        const eShaftMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.3 });
        const hShaftMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.3 });
        const tipConeGeoE = new THREE.ConeGeometry(0.056, 0.16, 10);
        const tipConeGeoH = new THREE.ConeGeometry(0.048, 0.14, 10);

        for (let i = 0; i < N; i++) {
          const z = -3.8 + (7.2 * i) / (N - 1);
          const sE = new THREE.Mesh(shaftGeo, eShaftMat);
          const sH = new THREE.Mesh(shaftGeo, hShaftMat);
          const tipE = new THREE.Mesh(tipConeGeoE, eShaftMat);
          const tipH = new THREE.Mesh(tipConeGeoH, hShaftMat);
          group.add(sE, sH, tipE, tipH);
          eShafts.push({ mesh: sE, z: z });
          hShafts.push({ mesh: sH, z: z });
          eArrowTips.push(tipE);
          hArrowTips.push(tipH);
        }

        const eEnvGeo = new THREE.BufferGeometry().setFromPoints(new Array(N).fill(0).map(function () { return new THREE.Vector3(); }));
        const eEnv = new THREE.Line(eEnvGeo, new THREE.LineBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.92 }));
        group.add(eEnv);

        const hEnvGeo = new THREE.BufferGeometry().setFromPoints(new Array(N).fill(0).map(function () { return new THREE.Vector3(); }));
        const hEnv = new THREE.Line(hEnvGeo, new THREE.LineBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.72 }));
        group.add(hEnv);

        // Framed optical analyzer screen on bench pedestal at z = +3.5
        const screen = new THREE.Mesh(
          new THREE.BoxGeometry(3.4, 3.4, 0.05),
          new THREE.MeshStandardMaterial({ color: 0x161922, transparent: true, opacity: 0.56, roughness: 0.2, metalness: 0.22, depthWrite: false })
        );
        screen.position.z = 3.5;
        H.addEdges(screen, 0x94a3b8, 0.72);
        const scrPed = H.makeLabPedestal(0.42, -1.72, -2.32);
        scrPed.position.z = 3.5;
        group.add(screen, scrPed);
        group.add(H.makeWireRing(1.38, 0x64748b, "z", 0.42).translateZ(3.53));
        const axGeo = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(-1.55, 0, 3.53), new THREE.Vector3(1.55, 0, 3.53),
          new THREE.Vector3(0, -1.55, 3.53), new THREE.Vector3(0, 1.55, 3.53)
        ]);
        group.add(new THREE.LineSegments(axGeo, new THREE.LineBasicMaterial({ color: 0x475569, transparent: true, opacity: 0.65 })));

        const p = this._getPolParams(s);
        const lissPts = [];
        for (let k = 0; k <= 72; k++) {
          const ang = (2 * Math.PI * k) / 72;
          lissPts.push(new THREE.Vector3(p.ex * Math.cos(ang), p.ey * Math.cos(ang + p.phi), 3.535));
        }
        group.add(H.makeTube(lissPts, 0.018, 0xf472b6, 0.92));

        const vecOnScreen = new THREE.Mesh(shaftGeo, eShaftMat);
        group.add(vecOnScreen);
        const dotOnScreen = H.makeSphere(0.085, 0xfef08a, 1.0, 0.6);
        group.add(dotOnScreen);

        const poyntingBeads = [];
        for (let k = 0; k < 5; k++) {
          const pb = H.makeSphere(0.06, 0x34d399, 0.96, 0.68, { segs: 10 });
          group.add(pb);
          poyntingBeads.push({ mesh: pb, phase: k / 5 });
        }
        const poyntingArrow = H.makeArrow(new THREE.Vector3(0, -1.95, -0.8), new THREE.Vector3(0, 0, 1), 1.8, 0x34d399, 0.055, 0.3, 0.12);
        group.add(poyntingArrow);
        group.add(H.makeLabel("S = E × H", new THREE.Vector3(0, -2.35, 0.1), { color: "#34d399" }));
        group.add(H.makeLabel("Campo E", new THREE.Vector3(s.polPreset === "lin_x" ? 1.35 : 0.45, s.polPreset === "lin_x" ? 0.35 : 1.45, -2.5), { color: "#facc15" }));
        group.add(H.makeLabel("Campo H", new THREE.Vector3(s.polPreset === "lin_x" ? -0.35 : -1.45, 1.35, -2.5), { color: "#38bdf8" }));
        group.add(H.makeLabel("Traza de polarización", new THREE.Vector3(0, 2.05, 3.5), { color: "#f472b6" }));

        s._animObj = { mode: "pol", eShafts, hShafts, eArrowTips, hArrowTips, eEnv, hEnv, vecOnScreen, dotOnScreen, poyntingArrow, poyntingBeads };
      } else if (s.mode === "fuente") {
        const src = H.makeSphere(0.28, 0xfbbf24, 1.0, 0.72);
        const srcPed = H.makeLabPedestal(0.38, -0.25, -2.55);
        group.add(src, srcPed);
        group.add(H.makeLabel("Fuente isotrópica P = " + s.powerW + " W", new THREE.Vector3(0, 0.62, 0), { color: "#fde047" }));

        // Scale rVis comfortably inside viewport & above floor grid y = -2.85 even at distR = 4.0
        const rVis = 0.65 + (s.distR - 1.0) * 0.56;
        const dirs = H.fibonacciSphereDirections(H.scaleCount(8, 18));
        dirs.forEach(function (d) {
          group.add(H.makeArrow(d.clone().multiplyScalar(0.32), d, rVis + 0.12, 0x34d399, 0.016, 0.14, 0.05));
        });

        const shells = [];
        [1, 2, 3].forEach(function (idx) {
          const rad = idx * 0.85;
          const sg = new THREE.Group();
          const sh = new THREE.Mesh(
            new THREE.SphereGeometry(rad, 32, 22),
            new THREE.MeshStandardMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.12, roughness: 0.16, metalness: 0.1, depthWrite: false })
          );
          const ringY = H.makeWireRing(rad, 0x38bdf8, "y", 0.35);
          const ringX = H.makeWireRing(rad, 0x38bdf8, "x", 0.25);
          sg.add(sh, ringY, ringX);
          group.add(sg);
          shells.push({ grp: sg, meshMat: sh.material, ringYMat: ringY.material, ringXMat: ringX.material, baseR: rad });
        });

        const obsSphere = new THREE.Mesh(
          new THREE.SphereGeometry(rVis, 36, 26),
          new THREE.MeshStandardMaterial({ color: 0xf472b6, transparent: true, opacity: 0.15, roughness: 0.18, metalness: 0.1, depthWrite: false })
        );
        group.add(obsSphere, H.makeWireRing(rVis, 0xf472b6, "y", 0.45));

        const patchAng = Math.min(0.45, 0.48 / s.distR);
        const patchGeo = new THREE.SphereGeometry(rVis + 0.018, 18, 18, Math.PI - patchAng, 2 * patchAng, Math.PI / 2 - patchAng, 2 * patchAng);
        const patch = new THREE.Mesh(patchGeo, new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.48, side: THREE.DoubleSide, depthWrite: false }));
        const patchEdges = new THREE.LineSegments(new THREE.EdgesGeometry(patchGeo, 15), new THREE.LineBasicMaterial({ color: 0xfde047 }));
        group.add(patch, patchEdges);
        group.add(H.makeLabel("Superficie 4πr² (r = " + s.distR.toFixed(1) + " m)", new THREE.Vector3(0, rVis + 0.38, 0), { color: "#f472b6" }));
        group.add(H.makeLabel("Ventana 1 m² (S = P / 4πr²)", new THREE.Vector3(rVis + 0.85, -0.45, 0.4), { color: "#fde047" }));

        s._animObj = { mode: "fuente", shells: shells, rVis: rVis };
      } else {
        const isPEC = s.medium2 === "pec";
        const er2 = s.medium2 === "diel4" ? 4 : s.medium2 === "diel9" ? 9 : 1;
        group.add(H.makeBenchBase(4.2, 8.6, -2.45));
        const box2Geo = new THREE.BoxGeometry(3.4, 3.0, 4.2);
        const box2 = new THREE.Mesh(
          box2Geo,
          new THREE.MeshStandardMaterial({
            color: isPEC ? 0xf59e0b : 0x3b82f6,
            transparent: !isPEC,
            opacity: isPEC ? 0.86 : 0.22,
            metalness: isPEC ? 0.78 : 0.1,
            roughness: isPEC ? 0.24 : 0.22,
            depthWrite: isPEC
          })
        );
        box2.position.z = 2.1;
        H.addEdges(box2, isPEC ? 0xfde047 : 0x60a5fa, 0.72);
        group.add(box2);

        const iface = new THREE.Mesh(
          new THREE.PlaneGeometry(3.4, 3.0),
          new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false })
        );
        const contRing = H.makeWireRing(0.18, 0x6ee7b7, "z", 0.88);
        contRing.position.set(0.95, 0, 0);
        group.add(iface, contRing);

        group.add(H.makeArrow(new THREE.Vector3(-0.95, 1.32, -3.5), new THREE.Vector3(0, 0, 1), 1.4, 0xfacc15, 0.025, 0.16, 0.06));
        group.add(H.makeArrow(new THREE.Vector3(-0.95, -2.28, -2.0), new THREE.Vector3(0, 0, -1), 1.4, 0xf472b6, 0.025, 0.16, 0.06));
        if (!isPEC) {
          group.add(H.makeArrow(new THREE.Vector3(0.95, 1.25, 0.8), new THREE.Vector3(0, 0, 1), 1.4, 0x38bdf8, 0.025, 0.16, 0.06));
        }

        group.add(H.makeLabel("Medio 1: Aire (εr=1)", new THREE.Vector3(0, 1.85, -2.2), { color: "#cbd5e1" }));
        group.add(
          H.makeLabel(
            isPEC ? "Medio 2: Conductor perfecto (Γ = −1, τ = 0)" : "Medio 2: Dieléctrico εr=" + er2 + " (λ₂ = λ₁/" + Math.sqrt(er2) + ")",
            new THREE.Vector3(0, 1.85, 2.1),
            { color: isPEC ? "#fcd34d" : "#93c5fd" }
          )
        );

        const nPts1 = 48, nPts2 = 64;
        const incRib = H.makeWaveRibbon(nPts1, 0xfacc15, 0.78, 0.35);
        const refRib = H.makeWaveRibbon(nPts1, 0xf472b6, 0.74, 0.35);
        const totRib = H.makeWaveRibbon(nPts1, 0x34d399, 0.78, 0.35);
        const trnRib = H.makeWaveRibbon(nPts2, 0x38bdf8, 0.78, 0.35);
        group.add(incRib, refRib, totRib, trnRib);

        const incCrests = [], trnCrests = [];
        for (let b = 0; b < 3; b++) {
          const ci = H.makeSphere(0.06, 0xfef08a, 0.96, 0.65, { segs: 10 });
          const cr = H.makeSphere(0.052, 0xf472b6, 0.92, 0.6, { segs: 10 });
          const ct = H.makeSphere(0.06, 0x7dd3fc, 0.96, 0.65, { segs: 10 });
          group.add(ci, cr, ct);
          incCrests.push({ meshI: ci, meshR: cr, phase: b / 3 });
          trnCrests.push({ mesh: ct, phase: b / 3 });
        }

        group.add(H.makeLabel("Onda incidente (Ei)", new THREE.Vector3(-2.1, 0.95, -2.8), { color: "#facc15" }));
        group.add(H.makeLabel("Onda reflejada (Er = Γ·Ei)", new THREE.Vector3(-2.1, -0.95, -2.8), { color: "#f472b6" }));
        group.add(H.makeLabel("Total (Ei + Er)", new THREE.Vector3(2.0, 0.95, -2.0), { color: "#34d399" }));
        if (!isPEC) {
          group.add(H.makeLabel("Transmitida (Et = τ·Ei)", new THREE.Vector3(0, -1.25, 2.3), { color: "#38bdf8" }));
        }
        s._animObj = { mode: "incidencia", incRib, refRib, totRib, trnRib, incCrests, trnCrests, contRing, isPEC, er2 };
      }
    },
    update: function (dt, t, s) {
      const a = s._animObj;
      if (!a) return;
      const w = 3.0;
      const k = 1.65;

      if (a.mode === "pol") {
        const p = this._getPolParams(s);
        const eEnvPos = a.eEnv.geometry.attributes.position;
        const hEnvPos = a.hEnv.geometry.attributes.position;
        const upY = new THREE.Vector3(0, 1, 0);
        const tmpD = new THREE.Vector3();

        for (let i = 0; i < a.eShafts.length; i++) {
          const z = a.eShafts[i].z;
          const phase = w * t - k * z;
          const ex = p.ex * Math.cos(phase);
          const ey = p.ey * Math.cos(phase + p.phi);
          const hx = -ey * 0.85;
          const hy = ex * 0.85;

          const emag = Math.hypot(ex, ey);
          const esM = a.eShafts[i].mesh;
          esM.visible = emag > 0.04;
          a.eArrowTips[i].visible = emag > 0.08;
          if (emag > 0.04) {
            tmpD.set(ex / emag, ey / emag, 0);
            esM.position.set(ex * 0.5, ey * 0.5, z);
            esM.scale.y = emag;
            esM.quaternion.setFromUnitVectors(upY, tmpD);
            a.eArrowTips[i].position.set(ex, ey, z);
            a.eArrowTips[i].quaternion.setFromUnitVectors(upY, tmpD);
          }
          eEnvPos.setXYZ(i, ex, ey, z);

          const hmag = Math.hypot(hx, hy);
          const hsM = a.hShafts[i].mesh;
          hsM.visible = hmag > 0.04;
          a.hArrowTips[i].visible = hmag > 0.08;
          if (hmag > 0.04) {
            tmpD.set(hx / hmag, hy / hmag, 0);
            hsM.position.set(hx * 0.5, hy * 0.5, z);
            hsM.scale.y = hmag;
            hsM.quaternion.setFromUnitVectors(upY, tmpD);
            a.hArrowTips[i].position.set(hx, hy, z);
            a.hArrowTips[i].quaternion.setFromUnitVectors(upY, tmpD);
          }
          hEnvPos.setXYZ(i, hx, hy, z);
        }
        eEnvPos.needsUpdate = true;
        hEnvPos.needsUpdate = true;

        const phS = w * t - k * 3.5;
        const sx = p.ex * Math.cos(phS);
        const sy = p.ey * Math.cos(phS + p.phi);
        const smag = Math.hypot(sx, sy);
        if (smag > 0.04) {
          a.vecOnScreen.visible = true;
          a.vecOnScreen.position.set(sx * 0.5, sy * 0.5, 3.535);
          a.vecOnScreen.scale.y = smag;
          a.vecOnScreen.quaternion.setFromUnitVectors(upY, new THREE.Vector3(sx / smag, sy / smag, 0));
        } else {
          a.vecOnScreen.visible = false;
        }
        a.dotOnScreen.position.set(sx, sy, 3.54);

        const sMag = 0.72 + 0.35 * (sx * sx + sy * sy) / (Math.max(0.2, p.ex * p.ex + p.ey * p.ey));
        a.poyntingArrow.scale.set(1, sMag, 1);
        if (a.poyntingBeads) {
          a.poyntingBeads.forEach(function (pb) {
            const u = (pb.phase + t * 0.38) % 1;
            pb.mesh.position.set(0, -1.95, -3.5 + u * 7.0);
          });
        }
      } else if (a.mode === "fuente") {
        const rMax = Math.max(2.6, a.rVis + 0.4);
        a.shells.forEach(function (sh, idx) {
          const rPhase = ((t * 0.72 + idx / 3) % 1) * rMax + 0.32;
          sh.grp.scale.setScalar(rPhase / sh.baseR);
          const op = Math.max(0.015, 0.22 * (1 - rPhase / (rMax + 0.4)));
          sh.meshMat.opacity = op;
          sh.ringYMat.opacity = Math.min(0.65, op * 2.2);
          sh.ringXMat.opacity = Math.min(0.45, op * 1.6);
        });
      } else {
        const gamma = a.isPEC ? -1.0 : (1 - Math.sqrt(a.er2)) / (1 + Math.sqrt(a.er2));
        const tau = 1 + gamma;
        const nPts1 = 48;
        const incT = [], incB = [], refT = [], refB = [], totT = [], totB = [];
        for (let i = 0; i < nPts1; i++) {
          const z = -4.2 + (4.2 * i) / (nPts1 - 1);
          const ei = 1.0 * Math.cos(w * t - k * z);
          const er = gamma * 1.0 * Math.cos(w * t + k * z);
          incT.push(new THREE.Vector3(-0.95, ei, z));
          incB.push(new THREE.Vector3(-0.95, 0, z));
          refT.push(new THREE.Vector3(-0.95, er - 1.25, z));
          refB.push(new THREE.Vector3(-0.95, -1.25, z));
          totT.push(new THREE.Vector3(0.95, ei + er, z));
          totB.push(new THREE.Vector3(0.95, 0, z));
        }
        H.updateRibbonPair(a.incRib, incT, incB);
        H.updateRibbonPair(a.refRib, refT, refB);
        H.updateRibbonPair(a.totRib, totT, totB);

        const nPts2 = 64;
        const k2 = k * Math.sqrt(a.er2);
        const trnT = [], trnB = [];
        for (let i = 0; i < nPts2; i++) {
          const z = (4.2 * i) / (nPts2 - 1);
          const et = a.isPEC ? 0 : tau * 1.0 * Math.cos(w * t - k2 * z);
          trnT.push(new THREE.Vector3(0.95, et, z));
          trnB.push(new THREE.Vector3(0.95, 0, z));
        }
        H.updateRibbonPair(a.trnRib, trnT, trnB);

        if (a.incCrests) {
          const spanZ1 = 4.2;
          const lam1 = (2 * Math.PI) / k;
          a.incCrests.forEach(function (c, idx) {
            const z0 = (w * t) / k;
            const zi = -spanZ1 + (((z0 + idx * lam1) % spanZ1) + spanZ1) % spanZ1;
            c.meshI.position.set(-0.95, 1.0 * Math.cos(w * t - k * zi), zi);
            const zr = -((((((w * t) / k) + idx * lam1) % spanZ1) + spanZ1) % spanZ1);
            c.meshR.visible = Math.abs(gamma) > 0.05;
            c.meshR.position.set(-0.95, gamma * Math.cos(w * t + k * zr) - 1.25, zr);
          });
          const lam2 = (2 * Math.PI) / k2;
          a.trnCrests.forEach(function (c, idx) {
            c.mesh.visible = !a.isPEC;
            if (a.isPEC) return;
            const zt = ((((w * t) / k2 + idx * lam2) % spanZ1) + spanZ1) % spanZ1;
            c.mesh.position.set(0.95, tau * Math.cos(w * t - k2 * zt), zt);
          });
        }
        if (a.contRing) {
          a.contRing.position.y = Math.cos(w * t) * tau;
        }
      }
    },
    drawPlot: function (canvas, s, t) {
      if (s.mode === "pol") {
        const ctx = canvas.getContext("2d");
        const hd = canvas._hdScale || 1;
        const w = canvas._logicalW || canvas.width;
        const h = canvas._logicalH || canvas.height;
        if (ctx.setTransform) ctx.setTransform(hd, 0, 0, hd, 0, 0);
        const th = H.getPlotTheme();
        ctx.clearRect(0, 0, w, h);
        ctx.fillStyle = th.bg;
        ctx.fillRect(0, 0, w, h);

        const cx = w * 0.3;
        const cy = h * 0.52;
        const rad = h * 0.36;
        const p = this._getPolParams(s);
        ctx.strokeStyle = th.grid;
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = th.axis;
        ctx.beginPath();
        ctx.moveTo(cx - rad - 14, cy);
        ctx.lineTo(cx + rad + 14, cy);
        ctx.moveTo(cx, cy - rad - 10);
        ctx.lineTo(cx, cy + rad + 10);
        ctx.stroke();
        ctx.font = "600 11px Inter, sans-serif";
        ctx.fillStyle = th.muted;
        ctx.textAlign = "left";
        ctx.fillText("+x", cx + rad + 5, cy - 4);
        ctx.fillText("+y", cx + 6, cy - rad - 3);

        ctx.strokeStyle = th.rose;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        const scale = rad / 1.45;
        for (let i = 0; i <= 72; i++) {
          const ang = (2 * Math.PI * i) / 72;
          const x = cx + p.ex * scale * Math.cos(ang);
          const y = cy - p.ey * scale * Math.cos(ang + p.phi);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        const curAng = 3.0 * (t || 0) - 1.65 * 3.5;
        const px = cx + p.ex * scale * Math.cos(curAng);
        const py = cy - p.ey * scale * Math.cos(curAng + p.phi);
        if (Math.abs(p.ey) > 0.05 && Math.abs(Math.sin(p.phi)) > 0.05) {
          const dAng = 0.28;
          const tx = cx + p.ex * scale * Math.cos(curAng + dAng);
          const ty = cy - p.ey * scale * Math.cos(curAng + dAng + p.phi);
          const ha = Math.atan2(ty - py, tx - px);
          ctx.fillStyle = th.rose;
          ctx.beginPath();
          ctx.moveTo(tx, ty);
          ctx.lineTo(tx - 8 * Math.cos(ha - 0.5), ty - 8 * Math.sin(ha - 0.5));
          ctx.lineTo(tx - 8 * Math.cos(ha + 0.5), ty - 8 * Math.sin(ha + 0.5));
          ctx.closePath();
          ctx.fill();
        }
        ctx.strokeStyle = th.amber;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(px, py);
        ctx.stroke();
        ctx.fillStyle = th.amber;
        ctx.beginPath();
        ctx.arc(px, py, 5, 0, Math.PI * 2);
        ctx.fill();

        ctx.font = "600 15px Inter, sans-serif";
        ctx.fillStyle = th.text;
        ctx.textAlign = "left";
        ctx.fillText("Plano XY (vista frente)", w * 0.56, 36);
        ctx.fillStyle = th.green;
        ctx.fillText("S = E × H hacia +z", w * 0.56, 68);
        ctx.fillStyle = th.rose;
        const isCircPol = s.polPreset === "circ_izq" || (Math.abs(p.ex - p.ey) < 0.05 && Math.abs(Math.abs(p.phi) - Math.PI / 2) < 0.1);
        const polSense = Math.sin(p.phi) > 0 ? "Izq. (LHCP)" : "Der. (RHCP)";
        const polName = isCircPol
          ? "Circular " + polSense
          : Math.abs(p.ey) < 0.05 || Math.abs(Math.sin(p.phi)) < 0.05
          ? "Lineal"
          : "Elíptica " + polSense;
        ctx.fillText("Tipo: " + polName, w * 0.56, 100);
      } else if (s.mode === "fuente") {
        const sMax = s.powerW / (4 * Math.PI * 1.0);
        const eMax = Math.sqrt(377 * sMax);
        const { ctx, T, pad, toX, toY } = H.drawPlotAxes(canvas, 1.0, 4.0, 0, 1.05, {
          title: "Decaimiento esférico: S ∝ 1/r² [verde] vs E, H ∝ 1/r [ámbar]",
          xLabel: "r [m]",
          yLabel: "Norm."
        });

        ctx.strokeStyle = T.green;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        for (let i = 0; i <= 40; i++) {
          const r = 1.0 + (3.0 * i) / 40;
          const sval = s.powerW / (4 * Math.PI * r * r);
          const x = toX(r);
          const y = toY(sval / sMax);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        ctx.strokeStyle = T.amber;
        ctx.beginPath();
        for (let i = 0; i <= 40; i++) {
          const r = 1.0 + (3.0 * i) / 40;
          const sval = s.powerW / (4 * Math.PI * r * r);
          const evalR = Math.sqrt(377 * sval);
          const x = toX(r);
          const y = toY(evalR / eMax);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        const cx = toX(s.distR);
        ctx.strokeStyle = T.rose;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(cx, pad.t);
        ctx.lineTo(cx, toY(0));
        ctx.stroke();
        ctx.setLineDash([]);
        const sNow = s.powerW / (4 * Math.PI * s.distR * s.distR);
        const eNow = Math.sqrt(377 * sNow);
        ctx.fillStyle = T.green;
        ctx.beginPath();
        ctx.arc(cx, toY(sNow / sMax), 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = T.amber;
        ctx.beginPath();
        ctx.arc(cx, toY(eNow / eMax), 5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const isPEC = s.medium2 === "pec";
        const er2 = s.medium2 === "diel4" ? 4 : s.medium2 === "diel9" ? 9 : 1;
        const gamma = isPEC ? -1.0 : (1 - Math.sqrt(er2)) / (1 + Math.sqrt(er2));
        const tau = 1 + gamma;
        const { ctx, T, pad, pw, ph, toX, toY } = H.drawPlotAxes(canvas, -1.0, 0.8, 0, 2.1, {
          title: "Envolvente |Etot| (z < 0) y Transmitida |Et| (z > 0)",
          xLabel: "z / L",
          yLabel: "|E|/Ei"
        });
        const midX = toX(0);
        ctx.fillStyle = T.dark ? "rgba(56, 189, 248, 0.08)" : "rgba(29, 78, 216, 0.06)";
        ctx.fillRect(midX, pad.t, toX(0.8) - midX, ph);
        ctx.strokeStyle = T.rose;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(midX, pad.t);
        ctx.lineTo(midX, toY(0));
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.strokeStyle = T.green;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        for (let i = 0; i <= 240; i++) {
          const zNorm = -1.0 + i / 240;
          const env = Math.sqrt(1 + gamma * gamma + 2 * gamma * Math.cos(13.86 * zNorm));
          const x = toX(zNorm);
          const y = toY(env);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        ctx.strokeStyle = T.teal;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(midX, toY(tau));
        ctx.lineTo(toX(0.8), toY(tau));
        ctx.stroke();

        ctx.fillStyle = T.teal;
        ctx.font = "600 12px Inter, sans-serif";
        ctx.textAlign = "left";
        ctx.fillText("|Et| = " + tau.toFixed(2) + " Ei", midX + 8, Math.min(toY(0) - 10, toY(tau) - 7));
      }
    },
    getReadout: function (s) {
      if (s.mode === "pol") {
        const p = this._getPolParams(s);
        let tipo = "Elíptica";
        if (p.ey < 0.01 || Math.abs(Math.sin(p.phi)) < 0.02) tipo = "Lineal";
        else if (Math.abs(p.ex - p.ey) < 0.05 && Math.abs(Math.abs(p.phi) - Math.PI / 2) < 0.08) {
          tipo = "Circular " + (Math.sin(p.phi) > 0 ? "Izq. (IEEE)" : "Der. (IEEE)");
        }
        return [
          { k: "Polarización", v: tipo },
          { k: "Amplitudes (Ex, Ey)", v: p.nx.toFixed(2) + "·E₀ , " + p.ny.toFixed(2) + "·E₀" },
          { k: "Desfasaje Δφ", v: Math.round((p.phi * 180) / Math.PI) + "°" },
          { k: "Dirección de Poynting S", v: "+ẑ (siempre perpendicular a E y H)" }
        ];
      }
      if (s.mode === "fuente") {
        const eta0 = 120 * Math.PI; // ~377 ohm
        const S = s.powerW / (4 * Math.PI * s.distR * s.distR);
        const Eef = Math.sqrt(eta0 * S);
        const Hef = Eef / eta0;
        return [
          { k: "Densidad de potencia S", v: S.toFixed(3) + " W/m² (∝ 1/r²)" },
          { k: "Campo eléctrico E<sub>ef</sub>", v: Eef.toFixed(2) + " V/m (∝ 1/r)" },
          { k: "Campo magnético H<sub>ef</sub>", v: (Hef * 1000).toFixed(2) + " mA/m" },
          { k: "Área de la esfera 4πr²", v: (4 * Math.PI * s.distR * s.distR).toFixed(2) + " m²" }
        ];
      }
      const isPEC = s.medium2 === "pec";
      const er2 = s.medium2 === "diel4" ? 4 : s.medium2 === "diel9" ? 9 : 1;
      const gamma = isPEC ? -1.0 : (1 - Math.sqrt(er2)) / (1 + Math.sqrt(er2));
      const tau = 1 + gamma;
      const roe = Math.abs(gamma) >= 0.999 ? "∞" : ((1 + Math.abs(gamma)) / (1 - Math.abs(gamma))).toFixed(2);
      return [
        { k: "Coef. de reflexión Γ", v: gamma.toFixed(3) + (isPEC ? " (inversión total)" : "") },
        { k: "Coef. de transmisión τ", v: tau.toFixed(3) },
        { k: "Potencia reflejada |Γ|²", v: (gamma * gamma * 100).toFixed(1) + "%" },
        { k: "Parámetro invariante", v: "Frecuencia f (cambia λ₂ = λ₁/n₂) · ROE = " + roe }
      ];
    }
  };

  // =========================================================================
  // 8. LÍNEAS DE TRANSMISIÓN, ROE Y ONDAS ESTACIONARIAS
  // =========================================================================
  EM.modules.lineas_transmision = {
    id: "lineas_transmision",
    groupName: "Parcial 2",
    title: "Líneas de Transmisión, ROE y Ondas Estacionarias",
    subtitle: "Cortocircuito (ZL=0), Circuito Abierto (ZL=∞), Adaptada (ZL=Z₀) y Carga Compleja · Vmáx, Imáx, Zmáx",
    camera: [5.4, 3.6, 6.4],
    state: {
      loadType: "compleja",
      z0: 50,
      rLoad: 100,
      xLoad: 28,
      v0Plus: 10,
      _animObj: null
    },
    controls: [
      {
        type: "select",
        key: "loadType",
        label: "Condición en el extremo (ZL)",
        options: [
          { value: "compleja", text: "Carga compleja (ZL = RL + jXL)" },
          { value: "adaptada", text: "Línea adaptada (ZL = Z₀ · ROE = 1)" },
          { value: "corto", text: "Cortocircuito (ZL = 0 · Γ = −1)" },
          { value: "abierto", text: "Circuito abierto (ZL = ∞ · Γ = +1)" }
        ]
      },
      { type: "range", key: "z0", label: "Impedancia característica Z₀", min: 25, max: 100, step: 5, unit: "Ω" },
      { type: "range", key: "rLoad", label: "Parte real RL", min: 0, max: 200, step: 5, unit: "Ω", visibleWhen: (s) => s.loadType === "compleja" },
      { type: "range", key: "xLoad", label: "Reactancia XL", min: -100, max: 100, step: 4, unit: "Ω", visibleWhen: (s) => s.loadType === "compleja" },
      { type: "range", key: "v0Plus", label: "Amplitud incidente V₀⁺", min: 5, max: 20, step: 1, unit: "V" }
    ],
    formulaHtml:
      "• <b>Γ<sub>L</sub> = (Z<sub>L</sub> − Z₀)/(Z<sub>L</sub> + Z₀) = |Γ<sub>L</sub>|e<sup>jθ</sup></b><br/>" +
      "• <b>Z(d) = Z₀ · (Z<sub>L</sub> + jZ₀ tan βd) / (Z₀ + jZ<sub>L</sub> tan βd)</b><br/>" +
      "• <b>ROE (SWR) = (1 + |Γ<sub>L</sub>|)/(1 − |Γ<sub>L</sub>|) = V<sub>máx</sub> / V<sub>mín</sub></b><br/>" +
      "• <b>V<sub>máx</sub> = V₀⁺(1 + |Γ<sub>L</sub>|)</b>, <b>V<sub>mín</sub> = V₀⁺(1 − |Γ<sub>L</sub>|)</b>, <b>I<sub>máx</sub> = V<sub>máx</sub>/Z₀</b>, <b>Z<sub>máx</sub> = ROE·Z₀</b>, <b>Z<sub>mín</sub> = Z₀/ROE</b>.",
    biblioHtml:
      "<b>Cátedra FEM (UHI):</b> Clases X–XI (Líneas de Transmisión, Coeficiente de Reflexión y ROE).<br/>" +
      "<b>Bibliografía:</b> D. K. Cheng, <i>Fundamentos de Electromagnetismo</i>, Cap. 9 · D. M. Pozar, <i>Microwave Engineering</i>, Cap. 2.",
    examNote:
      "Final 10-12-2025 (ej. 7a) y Parcial 2: en cortocircuito (ZL=0), V(extremo)=0 e I(extremo)=máx; en circuito abierto (ZL=∞), I(extremo)=0 y V(extremo)=2V₀⁺; si ZL=Z₀, no hay onda reflejada (ROE=1, onda viajera pura).",
    _calcGamma: function (s) {
      if (s.loadType === "adaptada") return { re: 0, im: 0, mag: 0, ang: 0, zlText: s.z0 + " Ω (ZL = Z₀)" };
      if (s.loadType === "corto") return { re: -1, im: 0, mag: 1, ang: Math.PI, zlText: "0 Ω (Cortocircuito)" };
      if (s.loadType === "abierto") return { re: 1, im: 0, mag: 1, ang: 0, zlText: "∞ Ω (Circuito abierto)" };

      const dr = s.rLoad - s.z0;
      const di = s.xLoad;
      const nr = s.rLoad + s.z0;
      const ni = s.xLoad;
      const den = Math.max(1e-6, nr * nr + ni * ni);
      const re = (dr * nr + di * ni) / den;
      const im = (di * nr - dr * ni) / den;
      const mag = Math.min(1, Math.hypot(re, im));
      const ang = Math.atan2(im, re);
      const signX = s.xLoad >= 0 ? " + j" : " − j";
      return { re, im, mag, ang, zlText: "(" + s.rLoad + signX + Math.abs(s.xLoad) + ") Ω" };
    },
    build: function (group, s) {
      const zMin = -4.0;
      const zMax = 4.0;
      const g = this._calcGamma(s);
      const beta = 2.2;
      const ampScale = 0.52 + Math.min(0.68, (s.v0Plus / 20) * 0.65);

      // Continuous RF optical laboratory bench beneath generator, twin line and load
      group.add(H.makeBenchBase(2.4, 9.1, -1.28));

      // Calibrated wavelength/position tick ruler along front edge of RF bench
      for (let kz = -4; kz <= 4; kz++) {
        const tick = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, 0.015, 0.03),
          new THREE.MeshStandardMaterial({ color: kz === 4 ? 0xf472b6 : 0x64748b })
        );
        tick.position.set(1.06, -1.27, kz);
        group.add(tick);
      }

      // Twin brushed copper transmission rails at x = +-0.46, y = -0.82
      const copperMat = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.84, roughness: 0.2 });
      const brassMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.85, roughness: 0.22 });
      [-0.46, 0.46].forEach(function (xPos) {
        const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.064, 8.05, 18), copperMat);
        rail.rotation.x = Math.PI / 2;
        rail.position.set(xPos, -0.82, 0);
        group.add(rail);
      });

      // Insulating dielectric spacer bridges + clamping posts
      [-2.7, -0.9, 0.9, 2.7].forEach(function (sz) {
        const spacer = new THREE.Mesh(
          new THREE.BoxGeometry(1.24, 0.14, 0.15),
          new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.42, metalness: 0.35 })
        );
        spacer.position.set(0, -0.94, sz);
        H.addEdges(spacer, 0x64748b, 0.5);
        const foot = H.makeLabPedestal(0.22, -1.0, -1.28);
        foot.position.set(0, 0, sz);
        group.add(spacer, foot);
      });

      // RF Signal Generator bench instrument at z = -4.32 with live oscilloscope faceplate + binding posts
      const gen = new THREE.Mesh(
        new THREE.BoxGeometry(1.64, 0.86, 0.54),
        new THREE.MeshStandardMaterial({ color: 0x262b35, metalness: 0.62, roughness: 0.34 })
      );
      gen.position.set(0, -0.82, -4.32);
      H.addEdges(gen, 0x64748b, 0.65);

      const gCan = document.createElement("canvas");
      gCan.width = 256;
      gCan.height = 128;
      const gCtx = gCan.getContext("2d");
      gCtx.fillStyle = "#0b1120";
      gCtx.fillRect(0, 0, 256, 128);
      gCtx.strokeStyle = "#1e293b";
      gCtx.lineWidth = 2;
      gCtx.strokeRect(4, 4, 248, 120);
      gCtx.strokeStyle = "#34d399";
      gCtx.lineWidth = 3;
      gCtx.beginPath();
      for (let i = 0; i <= 60; i++) {
        const px = 16 + (i / 60) * 145;
        const py = 64 - Math.sin((i / 60) * Math.PI * 4) * 32;
        if (i === 0) gCtx.moveTo(px, py);
        else gCtx.lineTo(px, py);
      }
      gCtx.stroke();
      gCtx.fillStyle = "#fde047";
      gCtx.font = "bold 20px Inter, sans-serif";
      gCtx.fillText("Z0=" + s.z0 + "Ω", 168, 50);
      gCtx.fillStyle = "#7dd3fc";
      gCtx.fillText("V0+=" + s.v0Plus + "V", 168, 86);
      const genScreenTex = new THREE.CanvasTexture(gCan);
      const genScreenMat = new THREE.MeshStandardMaterial({ map: genScreenTex, emissive: 0x10b981, emissiveIntensity: 0.2, roughness: 0.3 });
      genScreenMat.userData = { disposeMap: true };
      const genScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.48), genScreenMat);
      genScreen.position.set(-0.2, -0.78, -4.045);

      const genDial = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.08, 18), brassMat);
      genDial.rotation.x = Math.PI / 2;
      genDial.position.set(0.5, -0.72, -4.04);
      const genLed = H.makeSphere(0.048, 0x34d399, 1.0, 0.85, { segs: 10 });
      genLed.position.set(0.5, -0.96, -4.04);
      group.add(gen, genScreen, genDial, genLed);

      [-0.46, 0.46].forEach(function (xp) {
        const post = H.makeTerminalPost(new THREE.Vector3(xp, -0.82, -4.06), 0xfbbf24, 0.055, 0.12);
        post.rotation.x = Math.PI / 2;
        group.add(post);
      });
      group.add(H.makeLabel("Generador V₀⁺ = " + s.v0Plus + " V · Z₀ = " + s.z0 + " Ω", new THREE.Vector3(-0.3, 0.25, -4.45), { color: "#e2e8f0", scale: 0.84 }));

      // Termination / Load hardware at z = +4.05 with brass binding posts
      [-0.46, 0.46].forEach(function (xp) {
        const lug = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.16, 16), brassMat);
        lug.position.set(xp, -0.82, 4.02);
        group.add(lug);
      });

      if (s.loadType === "corto") {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.14, 0.16), copperMat);
        bar.position.set(0, -0.82, 4.04);
        H.addEdges(bar, 0xfbbf24, 0.7);
        const iHalo = H.makeWireRing(0.24, 0x38bdf8, "y", 0.9);
        iHalo.position.set(0, -0.82, 4.04);
        const vNode = H.makeSphere(0.085, 0xf472b6, 1.0, 0.75, { segs: 14 });
        vNode.position.set(-0.46, 0.72, 4.0);
        group.add(bar, iHalo, vNode);
        group.add(H.makeLabel("Cortocircuito ZL = 0 (V=0, I=máx)", new THREE.Vector3(1.15, -0.12, 4.35), { color: "#f472b6", scale: 0.84 }));
      } else if (s.loadType === "abierto") {
        [-0.46, 0.46].forEach(function (xPos) {
          const ceramic = new THREE.Mesh(
            new THREE.CylinderGeometry(0.11, 0.11, 0.16, 16),
            new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35 })
          );
          ceramic.rotation.x = Math.PI / 2;
          ceramic.position.set(xPos, -0.82, 4.06);
          const cap = H.makeSphere(0.095, 0xfacc15, 1.0, 0.6);
          cap.position.set(xPos, -0.82, 4.16);
          group.add(ceramic, cap);
        });
        const vAntinode = H.makeSphere(0.1, 0xfacc15, 0.95, 0.7, { segs: 14 });
        vAntinode.position.set(-0.46, 0.72 + 2 * ampScale, 4.0);
        group.add(vAntinode);
        group.add(H.makeLabel("Circuito Abierto ZL = ∞ (I=0, V=2V₀⁺)", new THREE.Vector3(1.15, -0.12, 4.35), { color: "#facc15", scale: 0.84 }));
      } else {
        const isMatched = s.loadType === "adaptada";
        const loadBox = new THREE.Mesh(
          new THREE.BoxGeometry(1.36, 0.68, 0.44),
          new THREE.MeshStandardMaterial({ color: isMatched ? 0x065f46 : 0x4c1d95, roughness: 0.32, metalness: 0.48 })
        );
        loadBox.position.set(0, -0.82, 4.2);
        H.addEdges(loadBox, isMatched ? 0x34d399 : 0xa78bfa, 0.7);
        group.add(loadBox);

        if (isMatched) {
          [-0.36, 0, 0.36].forEach(function (fx) {
            const fin = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.76, 0.48), new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.75, roughness: 0.3 }));
            fin.position.set(fx, -0.82, 4.2);
            group.add(fin);
          });
        } else {
          if (s.rLoad > 1) {
            const res = H.makeResistor(0.62, 0.09, "x");
            res.position.set(0, -0.4, 4.14);
            group.add(res);
          }
          if (s.xLoad > 2) {
            const lCoil = H.makeCoil(0.13, 0.46, 4, 0.028, 0xfbbf24, "x");
            lCoil.position.set(0, -0.14, 4.14);
            group.add(lCoil);
          } else if (s.xLoad < -2) {
            [-0.08, 0.08].forEach(function (dx) {
              const cPl = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.32, 0.28), new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.75, roughness: 0.22 }));
              cPl.position.set(dx, -0.14, 4.14);
              group.add(cPl);
            });
          }
        }
        group.add(
          H.makeLabel(
            isMatched ? "Carga adaptada ZL = Z₀ (ROE = 1)" : "Carga ZL = " + s.rLoad + (s.xLoad >= 0 ? "+j" : "−j") + Math.abs(s.xLoad) + " Ω",
            new THREE.Vector3(1.15, -0.05, 4.35),
            { color: isMatched ? "#6ee7b7" : "#c4b5fd", scale: 0.84 }
          )
        );
      }

      // Standing-wave V(z,t) over left conductor (x = -0.46, yBase = 0.72) & I(z,t)*Z0 horizontally from x = +0.58
      const N = 84;
      const xV = -0.46;
      const yV = 0.72;
      const yI = 0.28;
      const xI = 0.62;
      const envTopPts = [];
      const envBotPts = [];
      const iEnvR = [];
      const iEnvL = [];
      const vBasePts = [];
      const iBasePts = [];
      let minAmp = 999, zNodeMin = 0, maxAmp = -1, zAntiMax = 0;

      for (let i = 0; i < N; i++) {
        const z = zMin + ((zMax - zMin) * i) / (N - 1);
        const d = zMax - z;
        const ampV = Math.hypot(1 + g.mag * Math.cos(g.ang - 2 * beta * d), g.mag * Math.sin(g.ang - 2 * beta * d)) * ampScale;
        const ampI = Math.hypot(1 - g.mag * Math.cos(g.ang - 2 * beta * d), -g.mag * Math.sin(g.ang - 2 * beta * d)) * ampScale;
        envTopPts.push(new THREE.Vector3(xV, yV + ampV, z));
        envBotPts.push(new THREE.Vector3(xV, yV - ampV, z));
        vBasePts.push(new THREE.Vector3(xV, yV, z));

        iEnvR.push(new THREE.Vector3(xI + ampI, yI, z));
        iEnvL.push(new THREE.Vector3(xI - ampI, yI, z));
        iBasePts.push(new THREE.Vector3(xI, yI, z));

        if (ampV < minAmp && i > 6 && i < N - 6) { minAmp = ampV; zNodeMin = z; }
        if (ampV > maxAmp && i > 6 && i < N - 6) { maxAmp = ampV; zAntiMax = z; }
      }

      // Shaded translucent standing-wave envelope curtains + sleek Tube rails
      const vEnvCurtain = H.makeWaveRibbon(N, 0xfbbf24, 0.14, 0.12);
      H.updateRibbonPair(vEnvCurtain, envTopPts, envBotPts);
      const iEnvCurtain = H.makeWaveRibbon(N, 0x38bdf8, 0.13, 0.12);
      H.updateRibbonPair(iEnvCurtain, iEnvR, iEnvL);
      group.add(
        vEnvCurtain,
        iEnvCurtain,
        H.makeTube(envTopPts, 0.014, 0xfde047, 0.82),
        H.makeTube(envBotPts, 0.014, 0xfde047, 0.82),
        H.makeTube(iEnvR, 0.012, 0x38bdf8, 0.72),
        H.makeTube(iEnvL, 0.012, 0x38bdf8, 0.72),
        H.makeTube([new THREE.Vector3(xV, yV, zMin), new THREE.Vector3(xV, yV, zMax)], 0.008, 0x64748b, 0.55)
      );

      // Highlight Vmax antinode & Vmin node markers when ROE > 1.15
      if (g.mag > 0.08) {
        const rMax = H.makeWireRing(0.14, 0xfde047, "z", 0.92);
        rMax.position.set(xV, yV, zAntiMax);
        const rMin = H.makeWireRing(0.11, 0xf472b6, "z", 0.92);
        rMin.position.set(xV, yV, zNodeMin);
        group.add(rMax, rMin);
        group.add(H.makeLabel("Vmáx", new THREE.Vector3(xV - 0.35, yV + maxAmp + 0.24, zAntiMax), { color: "#fde047", scale: 0.74 }));
        group.add(H.makeLabel("Vmín", new THREE.Vector3(xV - 0.35, yV - minAmp - 0.24, zNodeMin), { color: "#f9a8d4", scale: 0.74 }));
      }

      // Dynamic shaded wave ribbons + vertical cylinder phasor combs (zero 1px hairlines!)
      const vWaveRibbon = H.makeWaveRibbon(N, 0xfacc15, 0.76, 0.42);
      const iWaveRibbon = H.makeWaveRibbon(N, 0x38bdf8, 0.72, 0.38);
      group.add(vWaveRibbon, iWaveRibbon);

      const combBars = [];
      const barGeo = new THREE.CylinderGeometry(0.014, 0.014, 1.0, 8);
      const barMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfbbf24, emissiveIntensity: 0.35, roughness: 0.3 });
      for (let k = 0; k < 21; k++) {
        const z = zMin + (8.0 * k) / 20;
        const m = new THREE.Mesh(barGeo, barMat);
        m.position.set(xV, yV, z);
        group.add(m);
        combBars.push({ mesh: m, z: z });
      }

      // Forward incident wave beads (green V+) and backward reflected wave beads (magenta V- scaled by |Gamma|)
      const dirBeads = [];
      for (let k = 0; k < 6; k++) {
        const fwd = H.makeSphere(0.052, 0x34d399, 0.96, 0.7, { segs: 10 });
        group.add(fwd);
        dirBeads.push({ mesh: fwd, dir: 1, phase: k / 6 });
        if (g.mag > 0.06) {
          const bwd = H.makeSphere(0.044 * (0.65 + 0.45 * g.mag), 0xf472b6, 0.92, 0.65, { segs: 10 });
          group.add(bwd);
          dirBeads.push({ mesh: bwd, dir: -1, phase: (k + 0.5) / 6 });
        }
      }

      // Current wave beads moving along the twin copper rails
      const railBeads = [];
      for (let r = 0; r < 10; r++) {
        const rb = H.makeSphere(0.056, 0x38bdf8, 0.96, 0.55, { segs: 12 });
        group.add(rb);
        railBeads.push({ mesh: rb, z: -3.6 + (r / 9) * 7.2, side: r % 2 === 0 ? -0.46 : 0.46 });
      }

      group.add(H.makeLabel("V(z,t) y envolvente ROE", new THREE.Vector3(xV - 0.55, 2.35, -0.4), { color: "#facc15", scale: 0.84 }));
      group.add(H.makeLabel("Corriente I(z,t)·Z₀", new THREE.Vector3(xI + 1.05, -0.05, 1.45), { color: "#38bdf8", scale: 0.82 }));
      group.add(H.makeLabel(g.mag < 0.06 ? "Onda viajera pura V⁺ → (sin reflejada)" : "V⁺ →  +  ← V⁻ reflejada (|Γ|=" + g.mag.toFixed(2) + ")", new THREE.Vector3(0, 2.65, 0), { color: "#6ee7b7", scale: 0.8 }));

      s._animObj = {
        vWaveRibbon, iWaveRibbon, vBasePts, iBasePts, combBars, dirBeads, railBeads,
        g, beta, N, ampScale, xV, yV, xI, yI, zMin, zMax
      };
    },
    update: function (dt, t, s) {
      const a = s._animObj;
      if (!a) return;
      const w = 3.2;
      const g = a.g;
      const sc = a.ampScale || 0.9;
      const vTop = [];
      const iSide = [];

      for (let k = 0; k < a.N; k++) {
        const z = a.zMin + ((a.zMax - a.zMin) * k) / (a.N - 1);
        const d = a.zMax - z;
        const vVal = sc * (Math.cos(w * t + a.beta * d) + g.mag * Math.cos(w * t + g.ang - a.beta * d));
        const iVal = sc * (Math.cos(w * t + a.beta * d) - g.mag * Math.cos(w * t + g.ang - a.beta * d));
        vTop.push(new THREE.Vector3(a.xV, a.yV + vVal, z));
        iSide.push(new THREE.Vector3(a.xI + iVal, a.yI, z));
      }
      H.updateRibbonPair(a.vWaveRibbon, vTop, a.vBasePts);
      H.updateRibbonPair(a.iWaveRibbon, iSide, a.iBasePts);

      a.combBars.forEach(function (b) {
        const d = a.zMax - b.z;
        const vVal = sc * (Math.cos(w * t + a.beta * d) + g.mag * Math.cos(w * t + g.ang - a.beta * d));
        const h = Math.max(0.01, Math.abs(vVal));
        b.mesh.scale.y = h;
        b.mesh.position.y = a.yV + vVal * 0.5;
      });
      if (a.dirBeads) {
        const normVel = w / (a.beta * 8.0);
        a.dirBeads.forEach(function (db) {
          const u = (db.phase + t * normVel) % 1;
          const zPos = db.dir > 0 ? a.zMin + u * 8.0 : a.zMax - u * 8.0;
          db.mesh.position.set(db.dir > 0 ? -0.14 : 0.14, -0.45, zPos);
          db.mesh.material.opacity = Math.sin(u * Math.PI) * 0.95;
        });
      }
      if (a.railBeads) {
        a.railBeads.forEach(function (rb) {
          const d = a.zMax - rb.z;
          const iVal = Math.cos(w * t + a.beta * d) - g.mag * Math.cos(w * t + g.ang - a.beta * d);
          const disp = Math.sin(w * t + a.beta * d) - g.mag * Math.sin(w * t + g.ang - a.beta * d);
          rb.mesh.position.set(rb.side, -0.71, rb.z + disp * 0.12 * (rb.side < 0 ? 1 : -1));
          const mag = Math.min(1, Math.abs(iVal));
          rb.mesh.scale.setScalar(0.45 + 0.78 * mag);
        });
      }
    },
    drawPlot: function (canvas, s) {
      const g = this._calcGamma(s);
      const beta = 2.2;
      // Split plot: Spatial envelopes on left 66%, Smith/Polar Gamma_L phasor on right 34%
      const { ctx, W, Hc, T, pad, pw, ph, toX, toY } = H.drawPlotAxes(canvas, -4.0, 4.0, 0, 2.2, {
        title: "|V(z)|/V₀⁺ [ámbar] y |I(z)|·Z₀/V₀⁺ [cian] · Plano ΓL",
        xLabel: "z [m] (ZL en +4)",
        yLabel: "Norm.",
        padR: Math.round((canvas._logicalW || canvas.width) * 0.34)
      });

      const plotEnv = function (sign, col) {
        ctx.strokeStyle = col;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        for (let i = 0; i <= 360; i++) {
          const z = -4.0 + (8.0 * i) / 360;
          const d = 4.0 - z;
          const re = 1 + sign * g.mag * Math.cos(g.ang - 2 * beta * d);
          const im = sign * g.mag * Math.sin(g.ang - 2 * beta * d);
          const amp = Math.hypot(re, im);
          const x = toX(z);
          const y = toY(amp);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      };

      // Shaded ROE corridor between Vmin and Vmax
      const vMaxNorm = 1 + g.mag;
      const vMinNorm = 1 - g.mag;
      ctx.fillStyle = T.dark ? "rgba(250, 204, 21, 0.08)" : "rgba(245, 158, 11, 0.1)";
      ctx.fillRect(toX(-4), toY(vMaxNorm), toX(4) - toX(-4), toY(vMinNorm) - toY(vMaxNorm));

      ctx.strokeStyle = T.muted;
      ctx.setLineDash([4, 4]);
      [vMaxNorm, vMinNorm].forEach(function (val) {
        ctx.beginPath();
        ctx.moveTo(toX(-4), toY(val));
        ctx.lineTo(toX(4), toY(val));
        ctx.stroke();
      });
      ctx.setLineDash([]);

      plotEnv(1, T.amber);
      plotEnv(-1, T.teal);

      ctx.font = "600 11px Inter, sans-serif";
      ctx.fillStyle = T.amber;
      ctx.textAlign = "left";
      ctx.fillText("Vmáx/V₀⁺=" + vMaxNorm.toFixed(2), toX(-3.9), Math.max(pad.t + 14, toY(vMaxNorm) - 5));
      ctx.fillStyle = T.rose;
      ctx.fillText("Vmín/V₀⁺=" + vMinNorm.toFixed(2), toX(-3.9), Math.min(Hc - pad.b - 6, toY(vMinNorm) + 12));

      // Compact Polar Gamma_L (Smith unit circle) on right panel
      const panelX = W - pad.r + 12;
      const panelW = pad.r - 22;
      const rad = Math.min(panelW * 0.38, ph * 0.38);
      const cx = panelX + panelW * 0.5;
      const cy = pad.t + ph * 0.56;

      ctx.strokeStyle = T.axis;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = T.grid;
      ctx.beginPath();
      ctx.moveTo(cx - rad - 6, cy);
      ctx.lineTo(cx + rad + 6, cy);
      ctx.moveTo(cx, cy - rad - 6);
      ctx.lineTo(cx, cy + rad + 6);
      ctx.stroke();

      ctx.font = "600 9.5px Inter, sans-serif";
      ctx.fillStyle = T.muted;
      ctx.textAlign = "left";
      ctx.fillText("+1", cx + rad + 3, cy + 3);
      ctx.textAlign = "right";
      ctx.fillText("−1", cx - rad - 3, cy + 3);
      ctx.fillText("+j Ind", cx - 4, cy - rad - 4);
      ctx.textAlign = "center";
      ctx.fillText("−j Cap", cx, cy + rad + 15);

      // Gamma phasor arrow
      const gx = cx + g.re * rad;
      const gy = cy - g.im * rad;
      ctx.strokeStyle = T.rose;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(gx, gy);
      ctx.stroke();
      ctx.fillStyle = T.amber;
      ctx.beginPath();
      ctx.arc(gx, gy, 5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = T.text;
      ctx.font = "600 11.5px Inter, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("|ΓL|=" + g.mag.toFixed(2) + " ∠" + Math.round((g.ang * 180) / Math.PI) + "°", cx, pad.t + 6);
      const roeTxt = g.mag >= 0.999 ? "ROE = ∞" : "ROE = " + ((1 + g.mag) / (1 - g.mag)).toFixed(2);
      ctx.fillStyle = T.teal;
      ctx.fillText(roeTxt, cx, Hc - 10);
    },
    getReadout: function (s) {
      const g = this._calcGamma(s);
      const isInfRoe = g.mag >= 0.999;
      const roeStr = isInfRoe ? "∞" : ((1 + g.mag) / (1 - g.mag)).toFixed(2);
      const vMax = s.v0Plus * (1 + g.mag);
      const vMin = s.v0Plus * (1 - g.mag);
      const iMax = vMax / s.z0;
      const zMax = isInfRoe ? "∞" : ((s.z0 * (1 + g.mag)) / (1 - g.mag)).toFixed(1) + " Ω";
      const zMin = isInfRoe ? "0 Ω" : ((s.z0 * (1 - g.mag)) / (1 + g.mag)).toFixed(1) + " Ω";
      return [
        { k: "Carga aplicada ZL", v: g.zlText },
        { k: "|ΓL| y ROE (SWR)", v: g.mag.toFixed(3) + " (∠ " + Math.round((g.ang * 180) / Math.PI) + "°) · ROE = " + roeStr },
        { k: "Vmáx / Vmín", v: vMax.toFixed(2) + " V / " + vMin.toFixed(2) + " V" },
        { k: "Imáx · Zmáx / Zmín", v: (iMax * 1000).toFixed(0) + " mA · " + zMax + " / " + zMin }
      ];
    }
  };
})();
