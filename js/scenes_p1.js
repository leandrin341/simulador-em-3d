// Módulos 3D — PARCIAL 1 (Electrostática, Capacitores, Dipolos, Magnetostática, Inducción y Transformador)
window.EMSim = window.EMSim || {};
window.EMSim.modules = window.EMSim.modules || {};

(function () {
  const H = window.EMSim.H;

  function drawScopeBase(canvas, xMin, xMax, yMin, yMax, opts = {}) {
    const res = H.drawPlotAxes(canvas, xMin, xMax, yMin, yMax, opts);
    res.ctx.textAlign = "left";
    res.ctx.textBaseline = "alphabetic";
    return res;
  }

  // ------------------------------------------------------------
  // 1. GEOMETRÍAS DE GAUSS (ESFÉRICA, CILÍNDRICA Y PLACAS PARALELAS)
  // ------------------------------------------------------------
  window.EMSim.modules.esferas_gauss = {
    id: "esferas_gauss",
    groupName: "Parcial 1",
    title: "Gauss: Esferas, Cilindros y Placas",
    subtitle: "3 geometrías (Esférica 1/r², Cilíndrica 1/r, Placas E cte) · Corte 3D · Vista explosiva · E(r) y V(r)",
    camera: [6.4, 4.1, 6.9],
    state: {
      gaussGeom: "esferica", // esferica | cilindrica | planar
      mode: "q_center", // q_center | v1_ground | v1_v2 | sigma | maciza
      layerView: "todas", // todas | interna | dielectrico | externa
      groundOuter: "tierra", // tierra | aislada
      bRatio: 2.2,
      er: 2.5,
      qVal: 2.0,
      v1: 12,
      v2: 4,
      sig1: 1.5,
      sig2: 0.5,
      rGauss: 1.65,
      cutAngle: 245,
      exploded: 0.0
    },
    controls: [
      {
        type: "segmented", key: "gaussGeom", label: "Geometría de Gauss", options: [
          { value: "esferica", text: "Esférica (1/r²)" },
          { value: "cilindrica", text: "Cilíndrica (1/r)" },
          { value: "planar", text: "Placas (E cte)" }
        ]
      },
      {
        type: "select", key: "mode", label: "Configuración física (tipo parcial)",
        visibleWhen: (s) => s.gaussGeom !== "planar",
        options: [
          { value: "q_center", text: "+Q/λ central + Conductor (a) + Conductor (b)" },
          { value: "v1_ground", text: "1 Fuente V₁ en (a), Externa (b) a tierra" },
          { value: "v1_v2", text: "2 Fuentes V₁ en (a) y V₂ en (b)" },
          { value: "sigma", text: "Cascarones cargados σ₁ (a) y σ₂ (b)" },
          { value: "maciza", text: "Núcleo macizo aislante ρ (a) + Externa (b)" }
        ]
      },
      {
        type: "segmented", key: "layerView", label: "Aislar capa visible",
        visibleWhen: (s) => s.gaussGeom !== "planar",
        options: [
          { value: "todas", text: "Todas" },
          { value: "interna", text: "Interna (a)" },
          { value: "dielectrico", text: "Dieléctrico" },
          { value: "externa", text: "Externa (b)" }
        ]
      },
      {
        type: "segmented",
        key: "groundOuter",
        label: "Condición externa (b)",
        visibleWhen: (s) => s.gaussGeom !== "planar" && (s.mode === "q_center" || s.mode === "maciza" || s.mode === "sigma"),
        options: [
          { value: "tierra", text: "A Tierra (V = 0)" },
          { value: "aislada", text: "Aislada" }
        ]
      },
      {
        type: "range", key: "rGauss", label: "Posición / Radio Sonda Gaussiana", min: 0.3, max: 4.0, step: 0.05, unit: " a"
      },
      {
        type: "range", key: "bRatio", label: "Relación b / a (o sep. placas)", min: 1.6, max: 3.2, step: 0.2, unit: "×"
      },
      { type: "range", key: "er", label: "Dieléctrico intermedio εr", min: 1.0, max: 6.0, step: 0.1, unit: "" },
      {
        type: "range", key: "qVal", label: "Carga Q / λ / σ", min: -5.0, max: 5.0, step: 0.5, unit: " u",
        visibleWhen: (s) => s.gaussGeom === "planar" || s.mode === "q_center" || s.mode === "maciza"
      },
      {
        type: "range", key: "v1", label: "Potencial V₁ (interno a)", min: -15, max: 15, step: 1, unit: " V",
        visibleWhen: (s) => s.gaussGeom !== "planar" && (s.mode === "v1_ground" || s.mode === "v1_v2")
      },
      {
        type: "range", key: "v2", label: "Potencial V₂ (externo b)", min: -15, max: 15, step: 1, unit: " V",
        visibleWhen: (s) => s.gaussGeom !== "planar" && s.mode === "v1_v2"
      },
      {
        type: "range", key: "sig1", label: "Densidad σ₁ (en a)", min: -4.0, max: 4.0, step: 0.5, unit: " μC/m²",
        visibleWhen: (s) => s.gaussGeom !== "planar" && s.mode === "sigma"
      },
      {
        type: "range", key: "sig2", label: "Densidad σ₂ (en b)", min: -4.0, max: 4.0, step: 0.5, unit: " μC/m²",
        visibleWhen: (s) => s.gaussGeom !== "planar" && s.mode === "sigma" && s.groundOuter === "aislada"
      },
      {
        type: "range", key: "cutAngle", label: "Corte 3D (apertura de cascarones)", min: 130, max: 360, step: 10, unit: "°",
        visibleWhen: (s) => s.gaussGeom !== "planar"
      },
      {
        type: "range", key: "exploded", label: "Separar capas en eje X (vista explosiva)", min: 0.0, max: 1.0, step: 0.05, unit: "",
        visibleWhen: (s) => s.gaussGeom !== "planar"
      }
    ],
    formulaHtml: `
      <div><b>Esférica:</b> E(r) = Q<sub>enc</sub>/(4πε₀ε<sub>r</sub>r²) &nbsp;|&nbsp; <b>Cilíndrica:</b> E(r) = λ<sub>enc</sub>/(2πε₀ε<sub>r</sub>r) &nbsp;|&nbsp; <b>Placas:</b> E = σ/(ε₀ε<sub>r</sub>) cte</div>
      <div><b>Potencial:</b> V(r) = −∫<sub>ref</sub><sup>r</sup> E·dr &nbsp;|&nbsp; <b>En conductor en equilibrio:</b> E<sub>int</sub> = 0, σ<sub>int</sub> compensa el flujo encerrado</div>
    `,
    biblioHtml:
      "<b>Cátedra FEM (UHI):</b> Clases II–III (Ley de Gauss en simetría esférica, cilíndrica y planar, con dieléctricos).<br/>" +
      "<b>Bibliografía:</b> Young &amp; Freedman (Sears-Zemansky), <i>Física Universitaria Vol. 2</i>, Caps. 22–24 · D. K. Cheng, <i>Fundamentos de Electromagnetismo para Ingeniería</i>, Cap. 3.",
    examNote: "Compará las 3 geometrías: en Esférica E cae como 1/r², en Cilíndrica como 1/r (tapas aportan Φ=0) y en Placas Paralelas E es uniforme entre placas (0 fuera). En núcleo macizo aislante (εr=1 interno) el dieléctrico intermedio (a < r < b) reduce E en factor εr.",

    _evalPhysics(r, s) {
      const b = s.bRatio;
      if (s.gaussGeom === "planar") {
        // r in [0.15, 4.0]: plates centered at x = +/- (b * 0.5) using coordinate u = r - 0.15 or radial x = r - 1.5
        // Map r in [0.2, 4.0] -> x in [-1.8, 2.0], with plates at x1 = 1.0 (left/neg or pos) and x2 = 1.0 + (b - 1)*0.8?
        // Simpler: use r as distance x from left plate at r = 1.0 to right plate at r = b!
        const q = s.qVal;
        const eGap = q / s.er;
        let E = 0, V = 0;
        if (r < 1.0) {
          E = 0;
          V = (q / s.er) * (b - 1.0);
        } else if (r <= b) {
          E = eGap;
          V = (q / s.er) * (b - r);
        } else {
          E = 0;
          V = 0;
        }
        return { E: E / 3, V: V / 4, q1Int: 0, q1Ext: q, q2Int: -q, q2Ext: 0 };
      }

      if (s.gaussGeom === "cilindrica") {
        const grounded = s.groundOuter === "tierra";
        let E = 0, V = 0;
        const q = s.qVal;
        if (s.mode === "q_center") {
          const vB = grounded ? 0 : -q * Math.log(b / 3.8);
          const vA = vB + (q / s.er) * Math.log(b);
          if (r < 1) {
            E = q / Math.max(0.18, r);
            V = vA - q * Math.log(Math.max(0.18, r));
          } else if (r < b) {
            E = q / (s.er * r);
            V = vB + (q / s.er) * Math.log(b / r);
          } else {
            E = grounded ? 0 : q / r;
            V = grounded ? 0 : q * Math.log(3.8 / r);
          }
          return { E: E / 3, V: V / 4, q1Int: -q, q1Ext: q, q2Int: -q, q2Ext: grounded ? 0 : q };
        }
        if (s.mode === "maciza") {
          const vB = grounded ? 0 : q * Math.log(3.8 / b);
          const vA = vB + (q / s.er) * Math.log(b);
          if (r < 1) {
            E = q * r;
            V = vA + (q / 2) * (1 - r * r);
          } else if (r < b) {
            E = q / (s.er * r);
            V = vB + (q / s.er) * Math.log(b / r);
          } else {
            E = grounded ? 0 : q / r;
            V = grounded ? 0 : q * Math.log(3.8 / r);
          }
          return { E: E / 3, V: V / 4, q1Int: 0, q1Ext: 0, q2Int: -q, q2Ext: grounded ? 0 : q };
        }
        if (s.mode === "v1_ground") {
          const lam = (s.v1 * s.er) / Math.log(b);
          if (r < 1) { E = 0; V = s.v1; }
          else if (r < b) { E = lam / (s.er * r); V = s.v1 * (Math.log(b / r) / Math.log(b)); }
          else { E = 0; V = 0; }
          return { E: E / 12, V: V / 15, q1Int: 0, q1Ext: lam / 12, q2Int: -lam / 12, q2Ext: 0 };
        }
        if (s.mode === "v1_v2") {
          const rRef = 6.0;
          const lam1 = ((s.v1 - s.v2) * s.er) / Math.log(b);
          const lamTot = s.v2 / Math.log(rRef / b);
          if (r < 1) { E = 0; V = s.v1; }
          else if (r < b) { E = lam1 / (s.er * r); V = s.v2 + (s.v1 - s.v2) * (Math.log(b / r) / Math.log(b)); }
          else { E = lamTot / r; V = s.v2 * (Math.log(rRef / r) / Math.log(rRef / b)); }
          return { E: E / 12, V: V / 15, q1Int: 0, q1Ext: lam1 / 12, q2Int: -lam1 / 12, q2Ext: lamTot / 12 };
        }
        // sigma cylindrical
        const lam1 = s.sig1 * 1.0;
        const lamTot = lam1 + s.sig2 * b;
        const vB = grounded ? 0 : lamTot * Math.log(3.8 / b);
        const vA = vB + (lam1 / s.er) * Math.log(b);
        if (r < 1) { E = 0; V = vA; }
        else if (r < b) { E = lam1 / (s.er * r); V = vB + (lam1 / s.er) * Math.log(b / r); }
        else { E = grounded ? 0 : lamTot / r; V = grounded ? 0 : lamTot * Math.log(3.8 / r); }
        return { E: E / 4, V: V / 4, q1Int: 0, q1Ext: lam1, q2Int: -lam1, q2Ext: grounded ? 0 : lamTot };
      }

      const grounded = s.groundOuter === "tierra";
      let E = 0, V = 0;

      if (s.mode === "q_center") {
        const q = s.qVal;
        const vAtB = grounded ? 0 : q / b;
        const vAtA = vAtB + (q / s.er) * (1 - 1 / b);
        if (r < 1) {
          const rSafe = Math.max(0.28, r);
          E = q / (rSafe * rSafe);
          V = vAtA + q * (1 / rSafe - 1);
        } else if (r < b) {
          E = q / (s.er * r * r);
          V = vAtB + (q / s.er) * (1 / r - 1 / b);
        } else {
          E = grounded ? 0 : q / (r * r);
          V = grounded ? 0 : q / r;
        }
      } else if (s.mode === "maciza") {
        const q = s.qVal;
        const vAtB = grounded ? 0 : q / b;
        const vAtA = vAtB + (q / s.er) * (1 - 1 / b);
        if (r < 1) {
          E = q * r;
          V = vAtA + (q / 2) * (1 - r * r);
        } else if (r < b) {
          E = q / (s.er * r * r);
          V = vAtB + (q / s.er) * (1 / r - 1 / b);
        } else {
          E = grounded ? 0 : q / (r * r);
          V = grounded ? 0 : q / r;
        }
      } else if (s.mode === "v1_ground") {
        const kQ = s.v1 / ((1 / s.er) * (1 - 1 / b));
        if (r < 1) {
          E = 0;
          V = s.v1;
        } else if (r < b) {
          E = kQ / (s.er * r * r);
          V = (kQ / s.er) * (1 / r - 1 / b);
        } else {
          E = 0;
          V = 0;
        }
        return { E: E / 12, V: V / 15, q1Int: 0, q1Ext: kQ / 12, q2Int: -kQ / 12, q2Ext: 0 };
      } else if (s.mode === "v1_v2") {
        const kQ1 = (s.v1 - s.v2) / ((1 / s.er) * (1 - 1 / b));
        const kQext = s.v2 * b;
        if (r < 1) {
          E = 0;
          V = s.v1;
        } else if (r < b) {
          E = kQ1 / (s.er * r * r);
          V = s.v2 + (kQ1 / s.er) * (1 / r - 1 / b);
        } else {
          E = kQext / (r * r);
          V = (s.v2 * b) / r;
        }
        return { E: E / 12, V: V / 15, q1Int: 0, q1Ext: kQ1 / 12, q2Int: -kQ1 / 12, q2Ext: kQext / 12 };
      } else {
        // sigma mode
        const q1 = s.sig1 * 1.0; // a=1 ref
        const q2Total = q1 + s.sig2 * b * b;
        const vAtB = grounded ? 0 : q2Total / b;
        const vAtA = vAtB + (q1 / s.er) * (1 - 1 / b);
        if (r < 1) {
          E = 0;
          V = vAtA;
        } else if (r < b) {
          E = q1 / (s.er * r * r);
          V = vAtB + (q1 / s.er) * (1 / r - 1 / b);
        } else {
          E = grounded ? 0 : q2Total / (r * r);
          V = grounded ? 0 : q2Total / r;
        }
        return { E: E / 4, V: V / 4, q1Int: 0, q1Ext: q1, q2Int: -q1, q2Ext: grounded ? 0 : q2Total };
      }

      if (s.mode === "q_center") {
        return { E: E / 3, V: V / 4, q1Int: -s.qVal, q1Ext: s.qVal, q2Int: -s.qVal, q2Ext: grounded ? 0 : s.qVal };
      }
      return { E: E / 3, V: V / 4, q1Int: 0, q1Ext: 0, q2Int: -s.qVal, q2Ext: grounded ? 0 : s.qVal };
    },

    build(sceneGroup, state) {
      H.clearGroup(sceneGroup);
      const a = 1.0;
      const b = a * state.bRatio;
      const cutRad = (state.cutAngle * Math.PI) / 180;
      const phiLen = cutRad >= Math.PI * 1.99 ? Math.PI * 2 : Math.min(Math.PI * 2, Math.max(0.35, cutRad));
      const isCutOpen = phiLen < Math.PI * 1.99;
      // Orient cutaway mouth toward camera (+0.45, +0.893) so both cross-section faces face the viewer
      const gapDirX = 0.45;
      const gapDirZ = 0.893;
      const sphGapPhi = Math.atan2(gapDirZ, -gapDirX);
      const cylGapTh = Math.atan2(gapDirX, gapDirZ);
      const phiStart = isCutOpen ? sphGapPhi + (Math.PI * 2 - phiLen) * 0.5 : 0;
      const phiEnd = phiStart + phiLen;
      const cylStart = isCutOpen ? cylGapTh + (Math.PI * 2 - phiLen) * 0.5 : 0;
      const cylEnd = cylStart + phiLen;
      const exp = state.exploded;
      const resProbe = this._evalPhysics(state.rGauss, state);

      const refs = { fluxBeads: [], gaussRings: [] };
      this._refs = refs;

      // Exact Three.js SphereGeometry azimuth parameterization:
      // (-r*cos(phi)*sin(th), r*cos(th), r*sin(phi)*sin(th))
      const sphPt = (r, phi, theta) =>
        new THREE.Vector3(-r * Math.cos(phi) * Math.sin(theta), r * Math.cos(theta), r * Math.sin(phi) * Math.sin(theta));

      const cylPt = (r, th, y) => new THREE.Vector3(Math.sin(th) * r, y, Math.cos(th) * r);

      const isPhiVisible = (phi) => {
        if (!isCutOpen) return true;
        let rel = (phi - phiStart) % (Math.PI * 2);
        if (rel < 0) rel += Math.PI * 2;
        return rel >= 0.1 && rel <= phiLen - 0.1;
      };

      const addEdgesOutline = (mesh, hex = 0x94a3b8, op = 0.45) => {
        const eg = new THREE.EdgesGeometry(mesh.geometry, 26);
        const ln = new THREE.LineSegments(eg, new THREE.LineBasicMaterial({ color: hex, transparent: op < 1, opacity: op }));
        mesh.add(ln);
      };

      // Semi-annular / semi-circular meridian cross-section cap matching SphereGeometry slice edge
      const addSphereMeridianWall = (cx, rIn, rOut, phi, col, op, metalness, roughness, borderCol, borderOp) => {
        const segs = 28;
        const pos = [];
        const idx = [];
        const rInnerSafe = Math.max(0.004, rIn);
        for (let i = 0; i <= segs; i++) {
          const th = (i / segs) * Math.PI;
          const p0 = sphPt(rInnerSafe, phi, th);
          const p1 = sphPt(rOut, phi, th);
          pos.push(cx + p0.x, p0.y, p0.z, cx + p1.x, p1.y, p1.z);
          if (i < segs) {
            const b0 = i * 2;
            idx.push(b0, b0 + 1, b0 + 2, b0 + 1, b0 + 3, b0 + 2);
          }
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
        geo.setIndex(idx);
        geo.computeVertexNormals();
        const mat = new THREE.MeshStandardMaterial({
          color: col,
          metalness,
          roughness,
          transparent: op < 1,
          opacity: op,
          side: THREE.DoubleSide,
          depthWrite: op >= 0.85,
          polygonOffset: true,
          polygonOffsetFactor: 1,
          polygonOffsetUnits: 1
        });
        sceneGroup.add(new THREE.Mesh(geo, mat));

        if (borderCol !== null) {
          const bPts = [];
          for (let i = 0; i <= segs; i++) {
            const p = sphPt(rOut, phi, (i / segs) * Math.PI);
            bPts.push(new THREE.Vector3(cx + p.x, p.y, p.z));
          }
          if (rIn > 0.02) {
            for (let i = segs; i >= 0; i--) {
              const p = sphPt(rInnerSafe, phi, (i / segs) * Math.PI);
              bPts.push(new THREE.Vector3(cx + p.x, p.y, p.z));
            }
            const pClose = sphPt(rOut, phi, 0);
            bPts.push(new THREE.Vector3(cx + pClose.x, pClose.y, pClose.z));
          }
          sceneGroup.add(
            new THREE.Line(
              new THREE.BufferGeometry().setFromPoints(bPts),
              new THREE.LineBasicMaterial({ color: borderCol, transparent: borderOp < 1, opacity: borderOp })
            )
          );
        }
      };

      const addSphereEquatorArc = (cx, rad, col, op) => {
        const pts = [];
        const segs = 44;
        for (let i = 0; i <= segs; i++) {
          const p = sphPt(rad, phiStart + (i / segs) * phiLen, Math.PI * 0.5);
          pts.push(new THREE.Vector3(cx + p.x, p.y, p.z));
        }
        sceneGroup.add(
          new THREE.Line(
            new THREE.BufferGeometry().setFromPoints(pts),
            new THREE.LineBasicMaterial({ color: col, transparent: op < 1, opacity: op })
          )
        );
      };

      const addThickCutSphere = ({ cx, rIn, rOut, shellCol, capCol, rimCol, opacity, metalness, roughness, solidCore }) => {
        const outerMesh = new THREE.Mesh(
          new THREE.SphereGeometry(rOut, 44, 28, phiStart, phiLen),
          new THREE.MeshStandardMaterial({
            color: shellCol,
            metalness,
            roughness,
            transparent: opacity < 1,
            opacity,
            side: THREE.DoubleSide,
            depthWrite: opacity >= 0.85
          })
        );
        outerMesh.position.x = cx;
        sceneGroup.add(outerMesh);

        if (!solidCore && rIn > 0.05) {
          const innerMesh = new THREE.Mesh(
            new THREE.SphereGeometry(rIn, 40, 24, phiStart, phiLen),
            new THREE.MeshStandardMaterial({
              color: shellCol,
              metalness: Math.max(0.15, metalness - 0.1),
              roughness: Math.min(0.6, roughness + 0.1),
              transparent: opacity < 1,
              opacity: Math.max(0.24, opacity * 0.88),
              side: THREE.DoubleSide,
              depthWrite: opacity >= 0.85
            })
          );
          innerMesh.position.x = cx;
          sceneGroup.add(innerMesh);
        }

        if (isCutOpen) {
          const capOp = solidCore ? 0.34 : Math.min(0.95, opacity + 0.32);
          addSphereMeridianWall(cx, rIn, rOut, phiStart, capCol, capOp, metalness, roughness * 0.85, rimCol, 0.88);
          addSphereMeridianWall(cx, rIn, rOut, phiEnd, capCol, capOp, metalness, roughness * 0.85, rimCol, 0.88);
        }
        addSphereEquatorArc(cx, rOut + 0.004, rimCol, 0.72);
      };

      const addCylAnnularCap = (cx, rIn, rOut, yPos, col, op, metalness, roughness, borderCol, borderOp) => {
        const segs = 36;
        const pos = [];
        const idx = [];
        const rInnerSafe = Math.max(0.004, rIn);
        for (let i = 0; i <= segs; i++) {
          const th = cylStart + (i / segs) * phiLen;
          const p0 = cylPt(rInnerSafe, th, yPos);
          const p1 = cylPt(rOut, th, yPos);
          pos.push(cx + p0.x, p0.y, p0.z, cx + p1.x, p1.y, p1.z);
          if (i < segs) {
            const b0 = i * 2;
            idx.push(b0, b0 + 1, b0 + 2, b0 + 1, b0 + 3, b0 + 2);
          }
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
        geo.setIndex(idx);
        geo.computeVertexNormals();
        const mat = new THREE.MeshStandardMaterial({
          color: col,
          metalness,
          roughness,
          transparent: op < 1,
          opacity: op,
          side: THREE.DoubleSide,
          depthWrite: op >= 0.85,
          polygonOffset: true,
          polygonOffsetFactor: 1
        });
        sceneGroup.add(new THREE.Mesh(geo, mat));

        if (borderCol !== null) {
          const ptsOut = [];
          const ptsIn = [];
          for (let i = 0; i <= segs; i++) {
            const th = cylStart + (i / segs) * phiLen;
            const pO = cylPt(rOut, th, yPos);
            ptsOut.push(new THREE.Vector3(cx + pO.x, pO.y, pO.z));
            if (rIn > 0.02) {
              const pI = cylPt(rInnerSafe, th, yPos);
              ptsIn.push(new THREE.Vector3(cx + pI.x, pI.y, pI.z));
            }
          }
          sceneGroup.add(
            new THREE.Line(
              new THREE.BufferGeometry().setFromPoints(ptsOut),
              new THREE.LineBasicMaterial({ color: borderCol, transparent: borderOp < 1, opacity: borderOp })
            )
          );
          if (ptsIn.length) {
            sceneGroup.add(
              new THREE.Line(
                new THREE.BufferGeometry().setFromPoints(ptsIn),
                new THREE.LineBasicMaterial({ color: borderCol, transparent: borderOp < 1, opacity: borderOp * 0.72 })
              )
            );
          }
        }
      };

      const addCylVerticalWall = (cx, rIn, rOut, h, ang, col, op, metalness, roughness, borderCol, borderOp) => {
        const rInnerSafe = Math.max(0.004, rIn);
        const s = Math.sin(ang), c = Math.cos(ang);
        const p0 = new THREE.Vector3(cx + s * rInnerSafe, -h * 0.5, c * rInnerSafe);
        const p1 = new THREE.Vector3(cx + s * rOut, -h * 0.5, c * rOut);
        const p2 = new THREE.Vector3(cx + s * rOut, h * 0.5, c * rOut);
        const p3 = new THREE.Vector3(cx + s * rInnerSafe, h * 0.5, c * rInnerSafe);
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.Float32BufferAttribute([
          p0.x, p0.y, p0.z, p1.x, p1.y, p1.z, p2.x, p2.y, p2.z, p3.x, p3.y, p3.z
        ], 3));
        geo.setIndex([0, 1, 2, 0, 2, 3]);
        geo.computeVertexNormals();
        sceneGroup.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
          color: col,
          metalness,
          roughness,
          transparent: op < 1,
          opacity: op,
          side: THREE.DoubleSide,
          depthWrite: op >= 0.85,
          polygonOffset: true,
          polygonOffsetFactor: 1
        })));
        if (borderCol !== null) {
          sceneGroup.add(new THREE.Line(
            new THREE.BufferGeometry().setFromPoints([p0, p1, p2, p3, p0]),
            new THREE.LineBasicMaterial({ color: borderCol, transparent: borderOp < 1, opacity: borderOp })
          ));
        }
      };

      const addPolarizationDipoles = (cx, rMid, eMidVal, isCyl) => {
        if (state.er <= 1.08 || Math.abs(eMidVal) < 0.035) return;
        const sign = eMidVal >= 0 ? 1 : -1;
        const halfLen = Math.min(0.16, 0.065 + (state.er - 1) * 0.02);
        const nDip = isCyl ? 6 : 8;
        for (let i = 0; i < nDip; i++) {
          let dirVec, pos;
          if (isCyl) {
            const ang = cylStart + (isCutOpen ? 0.25 + ((i + 0.5) / nDip) * Math.max(0.3, phiLen - 0.5) : (i / nDip) * Math.PI * 2);
            const yy = ((i % 2) === 0 ? 0.55 : -0.55);
            dirVec = new THREE.Vector3(Math.sin(ang), 0, Math.cos(ang));
            pos = new THREE.Vector3(cx + dirVec.x * rMid, yy, dirVec.z * rMid);
          } else {
            const phi = isCutOpen ? phiStart + 0.28 + ((i + 0.5) / nDip) * Math.max(0.35, phiLen - 0.56) : (i / nDip) * Math.PI * 2;
            const th = i % 2 === 0 ? Math.PI * 0.36 : Math.PI * 0.64;
            dirVec = sphPt(1, phi, th).normalize();
            pos = new THREE.Vector3(cx + dirVec.x * rMid, dirVec.y * rMid, dirVec.z * rMid);
          }
          const negEnd = pos.clone().addScaledVector(dirVec, -sign * halfLen);
          const posEnd = pos.clone().addScaledVector(dirVec, sign * halfLen);
          const bNeg = H.makeSphere(0.036, 0x38bdf8, 0.92, 0.35, { segs: 10 });
          bNeg.position.copy(negEnd);
          const bPos = H.makeSphere(0.036, 0xf87171, 0.92, 0.35, { segs: 10 });
          bPos.position.copy(posEnd);
          sceneGroup.add(bNeg, bPos, H.makeTube([negEnd, posEnd], 0.011, 0x94a3b8, 0.85));
        }
      };

      const addGroundAssembly = (attachPos, yFloor) => {
        const lug = new THREE.Mesh(
          new THREE.CylinderGeometry(0.06, 0.06, 0.09, 14),
          new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.78, roughness: 0.28 })
        );
        lug.rotation.z = Math.PI / 2;
        lug.position.copy(attachPos);
        sceneGroup.add(lug);

        const elbowX = Math.max(attachPos.x + 0.55, (xOuter || 0) + b + 0.58);
        const gndY = Math.max(yFloor + 0.14, attachPos.y - 0.58);
        sceneGroup.add(H.makeTube([
          attachPos.clone(),
          new THREE.Vector3(elbowX, attachPos.y, attachPos.z),
          new THREE.Vector3(elbowX, gndY, attachPos.z)
        ], 0.026, 0x34d399, 0.95));

        [0.42, 0.27, 0.12].forEach((w, idx) => {
          const bar = new THREE.Mesh(
            new THREE.BoxGeometry(w, 0.034, 0.06),
            new THREE.MeshStandardMaterial({ color: 0x34d399, emissive: 0x10b981, emissiveIntensity: 0.35, metalness: 0.4, roughness: 0.35 })
          );
          bar.position.set(elbowX, gndY - idx * 0.085, attachPos.z);
          sceneGroup.add(bar);
        });
        sceneGroup.add(H.makeLabel("Tierra (V=0)", new THREE.Vector3(elbowX, gndY - 0.36, attachPos.z + 0.1), { color: "#6ee7b7", scale: 0.78 }));
      };

      const addVoltageTerminal = (fromPos, toPos, vCol, hexStr, labelTxt, labelOffset) => {
        const bushing = new THREE.Mesh(
          new THREE.CylinderGeometry(0.055, 0.055, 0.09, 14),
          new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.3, roughness: 0.6 })
        );
        bushing.rotation.z = Math.PI / 2;
        bushing.position.copy(fromPos);
        const cap = H.makeSphere(0.065, vCol, 0.98, 0.4);
        cap.position.copy(toPos);
        sceneGroup.add(bushing, cap, H.makeTube([fromPos, toPos], 0.024, vCol, 0.95));
        sceneGroup.add(H.makeLabel(labelTxt, toPos.clone().add(labelOffset), { color: hexStr, scale: 0.82 }));
      };

      const spawnFluxBead = (ox, oy, oz, dir, r0, r1, zone, phase) => {
        const mesh = H.makeSphere(0.03, 0xfbbf24, 0.9, 0.65, { segs: 10 });
        mesh.material.transparent = true;
        mesh.position.set(ox + dir.x * r0, oy + dir.y * r0, oz + dir.z * r0);
        sceneGroup.add(mesh);
        refs.fluxBeads.push({ mesh, ox, oy, oz, dir, r0, r1, zone, phase });
      };

      // Helper for surface charge dots respecting cutaway angular opening
      const placeSurfaceDots = (cx, rad, strength, isCyl = false) => {
        if (Math.abs(strength) < 0.08) return;
        const col = strength > 0 ? 0xf87171 : 0x38bdf8;
        const count = Math.min(22, Math.max(8, Math.round(8 + Math.abs(strength) * 2.1)));
        if (isCyl) {
          const maxAng = isCutOpen ? Math.max(0.35, phiLen - 0.16) : Math.PI * 2;
          for (let i = 0; i < count; i++) {
            const ang = cylStart + (isCutOpen ? 0.1 : 0) + ((i + 0.5) / count) * maxAng;
            const yy = ((i % 3) - 1) * 0.85 + (i % 2 === 0 ? 0.1 : -0.1);
            const dot = H.makeSphere(0.042, col, 0.96, 0.45, { segs: 12 });
            dot.position.set(cx + Math.sin(ang) * rad, yy, Math.cos(ang) * rad);
            sceneGroup.add(dot);
          }
          return;
        }
        const rawCount = isCutOpen ? Math.round(count * (Math.PI * 2 / phiLen)) : count;
        H.fibonacciSphereDirections(Math.min(48, Math.max(10, rawCount))).forEach((d) => {
          if (isCutOpen) {
            if (Math.abs(d.y) > 0.94) return;
            let phi = Math.atan2(d.z, -d.x);
            if (phi < 0) phi += Math.PI * 2;
            if (!isPhiVisible(phi)) return;
          }
          const dot = H.makeSphere(0.042, col, 0.96, 0.45, { segs: 12 });
          dot.position.set(cx + d.x * rad, d.y * rad, d.z * rad);
          sceneGroup.add(dot);
        });
      };

      if (state.gaussGeom === "planar") {
        const span = Math.max(0.65, (b - a) * 1.15);
        const yBot = -span * 0.5;
        const yTop = span * 0.5;
        const plateW = 3.1;
        const plateD = 2.35;
        const hasQ = Math.abs(state.qVal) > 0.05;
        const posBot = state.qVal >= 0;

        // 4 ceramic bench feet under bottom plate + 4 insulated sapphire corner spacers between plates
        const footH = 0.24;
        [[-1.25, -0.92], [1.25, -0.92], [-1.25, 0.92], [1.25, 0.92]].forEach(([fx, fz]) => {
          const foot = new THREE.Mesh(
            new THREE.CylinderGeometry(0.11, 0.14, footH, 16),
            new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.45, roughness: 0.5 })
          );
          foot.position.set(fx, yBot - 0.08 - footH * 0.5, fz);
          const colPost = new THREE.Mesh(
            new THREE.CylinderGeometry(0.052, 0.052, span - 0.1, 14),
            new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.35 })
          );
          colPost.position.set(fx, 0, fz);
          sceneGroup.add(foot, colPost);
        });

        // Bottom electrode (solid machined plate)
        const botBase = new THREE.Mesh(
          new THREE.BoxGeometry(plateW + 0.14, 0.055, plateD + 0.14),
          new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.75, roughness: 0.32 })
        );
        botBase.position.y = yBot - 0.06;
        addEdgesOutline(botBase, 0x64748b, 0.6);

        const botPlate = new THREE.Mesh(
          new THREE.BoxGeometry(plateW, 0.09, plateD),
          new THREE.MeshStandardMaterial({
            color: !hasQ ? 0x475569 : (posBot ? 0xd97706 : 0x0284c7),
            metalness: 0.68,
            roughness: 0.25
          })
        );
        botPlate.position.y = yBot + 0.01;
        addEdgesOutline(botPlate, !hasQ ? 0x94a3b8 : (posBot ? 0xfbbf24 : 0x38bdf8), 0.65);
        sceneGroup.add(botBase, botPlate);

        // Top electrode: open anodized bezel + semi-transparent window so interior field stays 100% visible
        const frameMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.78, roughness: 0.28 });
        const rimT = 0.14;
        [
          { w: plateW + rimT * 2, d: rimT, x: 0, z: plateD * 0.5 + rimT * 0.5 },
          { w: plateW + rimT * 2, d: rimT, x: 0, z: -plateD * 0.5 - rimT * 0.5 },
          { w: rimT, d: plateD, x: plateW * 0.5 + rimT * 0.5, z: 0 },
          { w: rimT, d: plateD, x: -plateW * 0.5 - rimT * 0.5, z: 0 }
        ].forEach((bCfg) => {
          const bar = new THREE.Mesh(new THREE.BoxGeometry(bCfg.w, 0.1, bCfg.d), frameMat);
          bar.position.set(bCfg.x, yTop, bCfg.z);
          addEdgesOutline(bar, 0x94a3b8, 0.55);
          sceneGroup.add(bar);
        });

        const topPlate = new THREE.Mesh(
          new THREE.BoxGeometry(plateW, 0.075, plateD),
          new THREE.MeshStandardMaterial({
            color: !hasQ ? 0x64748b : (posBot ? 0x0284c7 : 0xd97706),
            transparent: true,
            opacity: 0.24,
            metalness: 0.65,
            roughness: 0.25,
            depthWrite: false
          })
        );
        topPlate.position.y = yTop;
        addEdgesOutline(topPlate, !hasQ ? 0x94a3b8 : (posBot ? 0x38bdf8 : 0xfbbf24), 0.7);
        sceneGroup.add(topPlate);

        if (Math.abs(state.qVal) > 0.06) {
          const cBot = posBot ? 0xf87171 : 0x38bdf8;
          const cTop = posBot ? 0x38bdf8 : 0xf87171;
          for (let ix = 0; ix < 4; ix++) {
            const xx = -1.02 + (2.04 * ix) / 3;
            for (let iz = 0; iz < 4; iz++) {
              const zz = -0.78 + (1.56 * iz) / 3;
              const dB = H.makeSphere(0.04, cBot, 0.96, 0.45, { segs: 12 });
              dB.position.set(xx, yBot + 0.068, zz);
              const dT = H.makeSphere(0.04, cTop, 0.96, 0.45, { segs: 12 });
              dT.position.set(xx, yTop - 0.055, zz);
              sceneGroup.add(dB, dT);
            }
          }
        }

        if (state.er > 1.05) {
          const diel = new THREE.Mesh(
            new THREE.BoxGeometry(plateW - 0.28, Math.max(0.22, span - 0.18), plateD - 0.28),
            new THREE.MeshStandardMaterial({
              color: 0x22d3ee,
              transparent: true,
              opacity: Math.min(0.22, 0.07 + (state.er - 1) * 0.03),
              roughness: 0.25,
              metalness: 0.05,
              depthWrite: false
            })
          );
          addEdgesOutline(diel, 0x38bdf8, 0.55);
          sceneGroup.add(diel);

          if (Math.abs(state.qVal) > 0.06) {
            const dSign = posBot ? 1 : -1;
            const hl = Math.min(0.16, 0.065 + (state.er - 1) * 0.02);
            [[-0.65, -0.5], [-0.65, 0.5], [0.65, -0.5], [0.65, 0.5]].forEach(([xx, zz]) => {
              const pN = new THREE.Vector3(xx, -dSign * hl, zz);
              const pP = new THREE.Vector3(xx, dSign * hl, zz);
              const bN = H.makeSphere(0.036, 0x38bdf8, 0.92, 0.35, { segs: 10 });
              bN.position.copy(pN);
              const bP = H.makeSphere(0.036, 0xf87171, 0.92, 0.35, { segs: 10 });
              bP.position.copy(pP);
              sceneGroup.add(bN, bP, H.makeTube([pN, pP], 0.011, 0x94a3b8, 0.85));
            });
          }
        }

        // Capped vertical Gaussian pillbox straddling bottom plate a + area normal dA
        const pillLen = Math.min(1.05, span * 0.85);
        const pillX = -0.62;
        const pillZ = 0.45;
        const pillY = yBot + pillLen * 0.28;
        const pill = new THREE.Mesh(
          new THREE.CylinderGeometry(0.38, 0.38, pillLen, 28, 1, true),
          new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.15, side: THREE.DoubleSide, depthWrite: false })
        );
        pill.position.set(pillX, pillY, pillZ);
        sceneGroup.add(pill);
        [-pillLen * 0.5, pillLen * 0.5].forEach((dy) => {
          const cap = new THREE.Mesh(
            new THREE.CircleGeometry(0.38, 28),
            new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false })
          );
          cap.rotation.x = Math.PI / 2;
          cap.position.set(pillX, pillY + dy, pillZ);
          const rim = H.makeWireRing(0.38, 0x34d399, "y", 0.85);
          rim.position.set(pillX, pillY + dy, pillZ);
          refs.gaussRings.push(rim);
          sceneGroup.add(cap, rim);
        });
        sceneGroup.add(H.makeArrow(
          new THREE.Vector3(pillX, pillY + pillLen * 0.5, pillZ),
          new THREE.Vector3(0, 1, 0),
          0.35,
          0x34d399,
          0.02,
          0.1,
          0.045
        ));

        // Probe plane mapped vertically from rGauss (can exit above/below plates where E=0)
        let yProbe;
        if (state.rGauss < 1.0) {
          yProbe = yBot - 0.16 - (1.0 - state.rGauss) * 0.55;
        } else if (state.rGauss > b) {
          yProbe = yTop + 0.16 + (state.rGauss - b) * 0.35;
        } else {
          const tProbe = 0.08 + 0.84 * ((state.rGauss - 1.0) / Math.max(0.2, b - 1.0));
          yProbe = yBot + tProbe * span;
        }
        const probePlane = new THREE.Mesh(
          new THREE.PlaneGeometry(plateW - 0.16, plateD - 0.16),
          new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.11, side: THREE.DoubleSide, depthWrite: false })
        );
        probePlane.rotation.x = Math.PI / 2;
        probePlane.position.y = yProbe;
        addEdgesOutline(probePlane, 0x34d399, 0.78);
        sceneGroup.add(probePlane);

        // Uniform vertical E arrows + live streaming flux beads
        const nRow = H.scaleCount(2, 4);
        if (Math.abs(state.qVal) > 0.05) {
          const sign = state.qVal >= 0 ? 1 : -1;
          const eMag = Math.min(span * 0.72, Math.max(0.32, (Math.abs(state.qVal) / (5 * state.er)) * span * 0.76));
          for (let ix = 0; ix < nRow; ix++) {
            const xx = -0.95 + (1.9 * ix) / Math.max(1, nRow - 1);
            for (let iz = 0; iz < nRow; iz++) {
              const zz = -0.68 + (1.36 * iz) / Math.max(1, nRow - 1);
              const startY = sign > 0 ? -eMag * 0.5 : eMag * 0.5;
              sceneGroup.add(H.makeArrow(new THREE.Vector3(xx, startY, zz), new THREE.Vector3(0, sign, 0), eMag, sign > 0 ? 0xfbbf24 : 0x38bdf8, 0.02, 0.12, 0.05));
              spawnFluxBead(xx, 0, zz, new THREE.Vector3(0, 1, 0), yBot + 0.09, yTop - 0.09, "planar", (ix * 0.27 + iz * 0.41) % 1);
            }
          }
        }
        sceneGroup.add(H.makeLabel(`Placa b (${!hasQ ? "σ = 0" : posBot ? "−σ" : "+σ"}) · εr=${state.er.toFixed(1)}`, new THREE.Vector3(0, yTop + 0.34, 0), { color: !hasQ ? "#cbd5e1" : posBot ? "#7dd3fc" : "#fde68a", scale: 0.84 }));
        sceneGroup.add(H.makeLabel(`Placa a (${!hasQ ? "σ = 0" : posBot ? "+σ" : "−σ"})`, new THREE.Vector3(1.15, yBot - 0.14, plateD * 0.5 + 0.22), { color: !hasQ ? "#cbd5e1" : posBot ? "#fde68a" : "#7dd3fc", scale: 0.84 }));
        sceneGroup.add(H.makeLabel("E = σ/(ε₀εr) uniforme entre placas", new THREE.Vector3(0, yBot - 0.52, 0), { color: "#6ee7b7", scale: 0.84 }));
        return;
      }

      // X offsets when exploded so student sees every piece individually
      const xCore = -2.2 * exp;
      const xInner = -0.75 * exp;
      const xDiel = 0.75 * exp;
      const xOuter = 2.35 * exp;

      const showInner = state.layerView === "todas" || state.layerView === "interna";
      const showDiel = (state.layerView === "todas" || state.layerView === "dielectrico") && state.er > 1.05;
      const showOuter = state.layerView === "todas" || state.layerView === "externa";

      const grounded =
        state.mode === "v1_ground" ||
        ((state.mode === "q_center" || state.mode === "maciza" || state.mode === "sigma") && state.groundOuter === "tierra");

      // Exploded bench rail OR compact ceramic pedestal beneath non-exploded sphere/cylinder
      const benchY = state.gaussGeom === "cilindrica" ? -1.96 : -(b + 0.36);
      if (exp > 0.04) {
        const railY = state.gaussGeom === "cilindrica" ? -1.98 : -(b + 0.38);
        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(6.4, 0.075, 0.3),
          new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.72, roughness: 0.34 })
        );
        rail.position.set(0.1, railY, 0);
        addEdgesOutline(rail, 0x475569, 0.45);
        sceneGroup.add(rail);
        const axisLn = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-2.6, 0, 0), new THREE.Vector3(2.8, 0, 0)]),
          new THREE.LineDashedMaterial({ color: 0x64748b, dashSize: 0.12, gapSize: 0.08 })
        );
        axisLn.computeLineDistances();
        sceneGroup.add(axisLn);
      } else {
        const topSupportY = state.gaussGeom === "cilindrica" ? -1.6 : -(showOuter ? b + 0.06 : a + 0.06);
        const stand = H.makeLabPedestal(0.48, topSupportY, topSupportY - 0.34);
        sceneGroup.add(stand);
      }

      if (state.gaussGeom === "cilindrica") {
        const cylH = 3.2;
        const makeCylArcRim = (radius, col, op) => {
          const pts = [];
          const segs = 48;
          for (let i = 0; i <= segs; i++) {
            const th = cylStart + (i / segs) * phiLen;
            pts.push(new THREE.Vector3(Math.sin(th) * radius, 0, Math.cos(th) * radius));
          }
          return new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: col, transparent: op < 1, opacity: op }));
        };

        if (showInner) {
          if (state.mode === "q_center" && Math.abs(state.qVal) > 0.05) {
            const cCol = state.qVal >= 0 ? 0xf87171 : 0x38bdf8;
            const wire = new THREE.Mesh(
              new THREE.CylinderGeometry(0.085, 0.085, cylH + 0.65, 18),
              new THREE.MeshStandardMaterial({ color: cCol, emissive: cCol, emissiveIntensity: 0.4, metalness: 0.4, roughness: 0.28 })
            );
            wire.position.x = xCore;
            sceneGroup.add(wire);
            sceneGroup.add(H.makeLabel(`λ=${state.qVal > 0 ? "+" : ""}${state.qVal.toFixed(1)} μC/m`, new THREE.Vector3(xCore, cylH * 0.5 + 0.54, 0), { color: "#fca5a5", scale: 0.82 }));
          }

          const isMac = state.mode === "maciza";
          const innerRIn = isMac ? 0.0 : a - 0.06;
          const cShell = isMac ? (state.qVal >= 0 ? 0xfb7185 : 0x38bdf8) : 0xd97706;
          const cRim = isMac ? (state.qVal >= 0 ? 0xfda4af : 0x7dd3fc) : 0xfbbf24;

          const innerCyl = new THREE.Mesh(
            new THREE.CylinderGeometry(a, a, cylH, 36, 1, true, cylStart, phiLen),
            new THREE.MeshStandardMaterial({ color: cShell, transparent: true, opacity: isMac ? 0.4 : 0.62, metalness: isMac ? 0.15 : 0.68, roughness: isMac ? 0.35 : 0.28, side: THREE.DoubleSide, depthWrite: !isMac })
          );
          innerCyl.position.x = xInner;
          sceneGroup.add(innerCyl);

          if (!isMac) {
            const innerCavity = new THREE.Mesh(
              new THREE.CylinderGeometry(innerRIn, innerRIn, cylH, 32, 1, true, cylStart, phiLen),
              new THREE.MeshStandardMaterial({ color: 0xb45309, transparent: true, opacity: 0.55, metalness: 0.6, roughness: 0.32, side: THREE.DoubleSide })
            );
            innerCavity.position.x = xInner;
            sceneGroup.add(innerCavity);
          } else if (Math.abs(state.qVal) > 0.05) {
            // Volumetric ρ charges inside solid insulating cylinder
            const volCol = state.qVal >= 0 ? 0xf87171 : 0x38bdf8;
            for (let k = 0; k < 20; k++) {
              const fracR = 0.25 + ((k * 0.618) % 1) * 0.6;
              const ang = cylStart + (isCutOpen ? 0.18 : 0) + ((k + 0.5) / 20) * (isCutOpen ? Math.max(0.35, phiLen - 0.36) : Math.PI * 2);
              const yy = ((k % 5) - 2) * 0.56;
              const vDot = H.makeSphere(0.04, volCol, 0.92, 0.45, { segs: 10 });
              vDot.position.set(xInner + Math.sin(ang) * a * fracR, yy, Math.cos(ang) * a * fracR);
              sceneGroup.add(vDot);
            }
          }

          [cylH * 0.5, -cylH * 0.5].forEach((yp) => {
            addCylAnnularCap(xInner, innerRIn, a, yp, cRim, isMac ? 0.34 : 0.88, isMac ? 0.15 : 0.65, 0.28, cRim, 0.85);
          });
          if (isCutOpen) {
            const wallOp = isMac ? 0.32 : 0.88;
            addCylVerticalWall(xInner, innerRIn, a, cylH, cylStart, cRim, wallOp, isMac ? 0.15 : 0.65, 0.28, cRim, 0.88);
            addCylVerticalWall(xInner, innerRIn, a, cylH, cylEnd, cRim, wallOp, isMac ? 0.15 : 0.65, 0.28, cRim, 0.88);
          }

          sceneGroup.add(makeCylArcRim(a, cRim, 0.72).translateX(xInner));
          sceneGroup.add(H.makeLabel(isMac ? "Núcleo ρ (a)" : "Cilindro (a)", new THREE.Vector3(xInner + a * 0.92, cylH * 0.34, 0), { color: isMac ? "#fca5a5" : "#fde68a", scale: 0.8 }));
          if (!isMac) {
            placeSurfaceDots(xInner, innerRIn - 0.03, resProbe.q1Int, true);
            placeSurfaceDots(xInner, a + 0.035, resProbe.q1Ext, true);
          }
        }

        if (showDiel) {
          const dOp = Math.min(0.24, 0.08 + (state.er - 1) * 0.03);
          const dielCyl = new THREE.Mesh(
            new THREE.CylinderGeometry(b - 0.02, b - 0.02, cylH - 0.04, 36, 1, true, cylStart, phiLen),
            new THREE.MeshStandardMaterial({ color: 0x22d3ee, transparent: true, opacity: dOp, roughness: 0.25, side: THREE.DoubleSide, depthWrite: false })
          );
          dielCyl.position.x = xDiel;
          sceneGroup.add(dielCyl);
          [cylH * 0.49, -cylH * 0.49].forEach((yp) => {
            addCylAnnularCap(xDiel, a + 0.015, b - 0.02, yp, 0x22d3ee, Math.min(0.28, dOp + 0.06), 0.1, 0.3, 0x38bdf8, 0.6);
          });
          if (isCutOpen) {
            addCylVerticalWall(xDiel, a + 0.015, b - 0.02, cylH - 0.04, cylStart, 0x22d3ee, Math.min(0.24, dOp + 0.05), 0.1, 0.3, 0x38bdf8, 0.65);
            addCylVerticalWall(xDiel, a + 0.015, b - 0.02, cylH - 0.04, cylEnd, 0x22d3ee, Math.min(0.24, dOp + 0.05), 0.1, 0.3, 0x38bdf8, 0.65);
          }
          addPolarizationDipoles(xDiel, (a + b) * 0.5, this._evalPhysics((a + b) * 0.5, state).E, true);
          sceneGroup.add(H.makeLabel(`Dieléctrico εr=${state.er.toFixed(1)}`, new THREE.Vector3(xDiel + (a + b) * 0.28, -cylH * 0.44, (a + b) * 0.44), { color: "#67e8f9", scale: 0.8 }));
        }

        if (showOuter) {
          const bOut = b + 0.06;
          const outCyl = new THREE.Mesh(
            new THREE.CylinderGeometry(bOut, bOut, cylH, 40, 1, true, cylStart, phiLen),
            new THREE.MeshStandardMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.42, metalness: 0.7, roughness: 0.28, side: THREE.DoubleSide, depthWrite: false })
          );
          const outIn = new THREE.Mesh(
            new THREE.CylinderGeometry(b, b, cylH, 36, 1, true, cylStart, phiLen),
            new THREE.MeshStandardMaterial({ color: 0x64748b, transparent: true, opacity: 0.38, metalness: 0.65, roughness: 0.32, side: THREE.DoubleSide, depthWrite: false })
          );
          outCyl.position.x = xOuter;
          outIn.position.x = xOuter;
          sceneGroup.add(outCyl, outIn);
          [cylH * 0.5, -cylH * 0.5].forEach((yp) => {
            addCylAnnularCap(xOuter, b, bOut, yp, 0xcbd5e1, 0.82, 0.72, 0.26, 0xe2e8f0, 0.75);
          });
          if (isCutOpen) {
            addCylVerticalWall(xOuter, b, bOut, cylH, cylStart, 0xcbd5e1, 0.82, 0.72, 0.26, 0xe2e8f0, 0.78);
            addCylVerticalWall(xOuter, b, bOut, cylH, cylEnd, 0xcbd5e1, 0.82, 0.72, 0.26, 0xe2e8f0, 0.78);
          }
          sceneGroup.add(makeCylArcRim(bOut, 0xcbd5e1, 0.65).translateX(xOuter));
          sceneGroup.add(H.makeLabel(`Malla b=${state.bRatio.toFixed(1)}a`, new THREE.Vector3(xOuter + b * 0.98, 0.0, 0), { color: "#e2e8f0", scale: 0.84 }));
          placeSurfaceDots(xOuter, b - 0.03, resProbe.q2Int, true);
          placeSurfaceDots(xOuter, bOut + 0.035, resProbe.q2Ext, true);

          if (grounded) {
            const gPt = cylPt(bOut, isCutOpen ? cylStart + 0.16 : Math.PI * 0.5, -0.35);
            addGroundAssembly(new THREE.Vector3(xOuter + gPt.x, gPt.y, gPt.z), benchY);
          }
        }

        if (state.mode === "v1_ground" || state.mode === "v1_v2") {
          const v1Pt = cylPt(a, isCutOpen ? cylEnd - 0.16 : -Math.PI * 0.5, 0.25);
          addVoltageTerminal(
            new THREE.Vector3(xInner + v1Pt.x, v1Pt.y, v1Pt.z),
            new THREE.Vector3(xInner - b - 0.65, 0.25, v1Pt.z * 0.25),
            0xfbbf24, "#fde68a", `V₁ = ${state.v1} V`, new THREE.Vector3(-0.35, 0.34, 0)
          );
        }
        if (state.mode === "v1_v2") {
          const v2Pt = cylPt(b + 0.06, isCutOpen ? cylStart + 0.16 : Math.PI * 0.5, 0.45);
          addVoltageTerminal(
            new THREE.Vector3(xOuter + v2Pt.x, v2Pt.y, v2Pt.z),
            new THREE.Vector3(xOuter + b + 0.72, 0.45, v2Pt.z * 0.25),
            0x38bdf8, "#7dd3fc", `V₂ = ${state.v2} V`, new THREE.Vector3(0.32, 0.34, 0)
          );
        }

        if (exp < 0.25) {
          const rG = state.rGauss * a;
          const gCyl = new THREE.Mesh(
            new THREE.CylinderGeometry(rG, rG, cylH * 0.78, 32, 1, true),
            new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false })
          );
          const ringTop = H.makeWireRing(rG, 0x34d399, "y", 0.85).translateY(cylH * 0.39);
          const ringBot = H.makeWireRing(rG, 0x34d399, "y", 0.85).translateY(-cylH * 0.39);
          refs.gaussRings.push(ringTop, ringBot);
          sceneGroup.add(gCyl, ringTop, ringBot);
          sceneGroup.add(H.makeLabel(`Sonda r=${state.rGauss.toFixed(2)}a`, new THREE.Vector3(0.22, cylH * 0.46, rG * 0.72), { color: "#6ee7b7", scale: 0.8 }));

          const nAng = H.scaleCount(4, 10);
          const addCylShell = (rS, rEnd, maxSpan, zoneName) => {
            const eVal = this._evalPhysics(rS, state).E;
            const mag = Math.abs(eVal);
            if (mag < 0.025 || maxSpan < 0.14) return;
            const sign = eVal >= 0 ? 1 : -1;
            const len = Math.min(maxSpan, Math.max(0.18, mag * 0.72));
            const col = sign > 0 ? (mag > 0.7 ? 0xf87171 : 0xfbbf24) : 0x38bdf8;
            [-0.82, 0, 0.82].forEach((yy, yi) => {
              for (let k = 0; k < nAng; k++) {
                const ang = (k / nAng) * Math.PI * 2;
                const d = new THREE.Vector3(Math.cos(ang), 0, Math.sin(ang));
                const orig = sign > 0 ? new THREE.Vector3(d.x * rS, yy, d.z * rS) : new THREE.Vector3(d.x * (rS + len), yy, d.z * (rS + len));
                sceneGroup.add(H.makeArrow(orig, d.clone().multiplyScalar(sign), len, col, 0.02, 0.11, 0.048));
                if (yi === 1 || k % 2 === 0) {
                  spawnFluxBead(0, yy, 0, d, rS, rEnd, zoneName, (k * 0.31 + yi * 0.23) % 1);
                }
              }
            });
          };
          if (showInner) addCylShell(0.25, a - 0.08, Math.max(0.18, a * 0.52), "inner");
          if (state.layerView === "todas" || state.layerView === "dielectrico") addCylShell(a + 0.12, b - 0.08, Math.min((b - a) * 0.65, 0.75), "mid");
          if (showOuter) addCylShell(b + 0.14, b + 1.15, 0.88, "outer");
        }
        return;
      }

      // 1) Central charge +Q or Insulating solid sphere / Conductor (a) [Spherical symmetry]
      if (showInner) {
        if (state.mode === "q_center" && Math.abs(state.qVal) > 0.05) {
          const qCol = state.qVal >= 0 ? 0xf87171 : 0x38bdf8;
          const cSphere = H.makeSphere(0.16 + 0.02 * Math.abs(state.qVal), qCol, 0.98, 0.55);
          cSphere.position.x = xCore;
          const glowHalo = H.makeSphere(0.24 + 0.024 * Math.abs(state.qVal), qCol, 0.22, 0.2);
          glowHalo.position.x = xCore;
          sceneGroup.add(cSphere, glowHalo);
          sceneGroup.add(H.makeLabel(`Q=${state.qVal > 0 ? "+" : ""}${state.qVal.toFixed(1)} μC`, new THREE.Vector3(xCore - 0.28, 0.54, 0.25), {
            color: state.qVal >= 0 ? "#fca5a5" : "#7dd3fc",
            scale: 0.84
          }));
        }

        if (state.mode === "maciza") {
          const macCol = state.qVal >= 0 ? 0xfb7185 : 0x38bdf8;
          const macRim = state.qVal >= 0 ? 0xfda4af : 0x7dd3fc;
          addThickCutSphere({
            cx: xInner, rIn: 0, rOut: a,
            shellCol: macCol, capCol: macCol, rimCol: macRim,
            opacity: 0.4, metalness: 0.15, roughness: 0.35, solidCore: true
          });
          if (Math.abs(state.qVal) > 0.05) {
            const volCol = state.qVal >= 0 ? 0xf87171 : 0x38bdf8;
            H.fibonacciSphereDirections(36).forEach((d, idx) => {
              if (isCutOpen) {
                let phi = Math.atan2(d.z, -d.x);
                if (phi < 0) phi += Math.PI * 2;
                if (!isPhiVisible(phi)) return;
              }
              const rVol = a * (0.28 + ((idx * 0.618) % 1) * 0.56);
              const vDot = H.makeSphere(0.04, volCol, 0.94, 0.45, { segs: 10 });
              vDot.position.set(xInner + d.x * rVol, d.y * rVol, d.z * rVol);
              sceneGroup.add(vDot);
            });
          }
          sceneGroup.add(H.makeLabel(`Maciza ρ (r≤a)`, new THREE.Vector3(xInner, a + 0.34, 0), { color: "#fca5a5", scale: 0.84 }));
        } else {
          const innerRIn = a - 0.06;
          addThickCutSphere({
            cx: xInner, rIn: innerRIn, rOut: a,
            shellCol: 0xd97706, capCol: 0xf59e0b, rimCol: 0xfbbf24,
            opacity: 0.62, metalness: 0.72, roughness: 0.24, solidCore: false
          });
          sceneGroup.add(H.makeLabel("Interna (a)", new THREE.Vector3(xInner, a + 0.34, 0), { color: "#fde68a", scale: 0.84 }));
          placeSurfaceDots(xInner, innerRIn - 0.032, resProbe.q1Int);
          placeSurfaceDots(xInner, a + 0.036, resProbe.q1Ext);
        }
      }

      // 2) Dielectric intermediate layer (a < r < b)
      if (showDiel) {
        const dielOp = Math.min(0.24, 0.08 + (state.er - 1) * 0.03);
        const dielOut = b - 0.02;
        const dielIn = a + 0.015;
        const dielMesh = new THREE.Mesh(
          new THREE.SphereGeometry(dielOut, 40, 26, phiStart, phiLen),
          new THREE.MeshStandardMaterial({ color: 0x22d3ee, transparent: true, opacity: dielOp, roughness: 0.25, side: THREE.DoubleSide, depthWrite: false })
        );
        dielMesh.position.x = xDiel;
        sceneGroup.add(dielMesh);
        if (isCutOpen) {
          addSphereMeridianWall(xDiel, dielIn, dielOut, phiStart, 0x22d3ee, Math.min(0.28, dielOp + 0.07), 0.1, 0.3, 0x38bdf8, 0.65);
          addSphereMeridianWall(xDiel, dielIn, dielOut, phiEnd, 0x22d3ee, Math.min(0.28, dielOp + 0.07), 0.1, 0.3, 0x38bdf8, 0.65);
        }
        addSphereEquatorArc(xDiel, dielOut, 0x38bdf8, 0.45);
        addPolarizationDipoles(xDiel, (a + b) * 0.5, this._evalPhysics((a + b) * 0.5, state).E, false);
        sceneGroup.add(H.makeLabel(`Dieléctrico εr = ${state.er.toFixed(1)}`, new THREE.Vector3(xDiel, -(a + b) * 0.46, 0.25), {
          color: "#67e8f9",
          scale: 0.84
        }));
      }

      // 3) Outer conducting shell (radius b..b+0.06)
      if (showOuter) {
        const bOut = b + 0.06;
        addThickCutSphere({
          cx: xOuter, rIn: b, rOut: bOut,
          shellCol: 0x94a3b8, capCol: 0xcbd5e1, rimCol: 0xe2e8f0,
          opacity: 0.42, metalness: 0.72, roughness: 0.26, solidCore: false
        });
        sceneGroup.add(H.makeLabel(`Externa b=${state.bRatio.toFixed(1)}a`, new THREE.Vector3(xOuter, b + 0.34, 0), { color: "#e2e8f0", scale: 0.86 }));
        placeSurfaceDots(xOuter, b - 0.034, resProbe.q2Int);
        placeSurfaceDots(xOuter, bOut + 0.036, resProbe.q2Ext);

        if (grounded) {
          const gPt = sphPt(bOut, isCutOpen ? phiStart + 0.16 : Math.PI, Math.PI * 0.5);
          addGroundAssembly(new THREE.Vector3(xOuter + gPt.x, gPt.y, gPt.z), benchY);
        }
      }

      // Voltage battery leads when mode uses V1 / V2
      if (state.mode === "v1_ground" || state.mode === "v1_v2") {
        const v1Pt = sphPt(a, isCutOpen ? phiEnd - 0.16 : 0, Math.PI * 0.5);
        addVoltageTerminal(
          new THREE.Vector3(xInner + v1Pt.x, v1Pt.y, v1Pt.z),
          new THREE.Vector3(xInner - b - 0.68, 0, v1Pt.z * 0.25),
          0xfbbf24, "#fde68a", `V₁ = ${state.v1} V`, new THREE.Vector3(-0.32, 0.34, 0)
        );
      }
      if (state.mode === "v1_v2") {
        const v2Pt = sphPt(b + 0.06, isCutOpen ? phiStart + 0.16 : Math.PI, Math.PI * 0.42);
        addVoltageTerminal(
          new THREE.Vector3(xOuter + v2Pt.x, v2Pt.y, v2Pt.z),
          new THREE.Vector3(xOuter + b + 0.72, 0.28, v2Pt.z * 0.25),
          0x38bdf8, "#7dd3fc", `V₂ = ${state.v2} V`, new THREE.Vector3(0.32, 0.34, 0)
        );
      }

      // Clean Gaussian probe surface (3 crisp orthogonal meridian rings + gentle translucent sphere)
      if (exp < 0.25) {
        const rG = state.rGauss * a;
        const gaussShell = H.makeSphere(rG, 0x34d399, 0.075, 0.05);
        gaussShell.material.depthWrite = false;
        const ry = H.makeWireRing(rG, 0x34d399, "y", 0.75);
        const rz = H.makeWireRing(rG, 0x34d399, "z", 0.55);
        const rx = H.makeWireRing(rG, 0x34d399, "x", 0.45);
        refs.gaussRings.push(ry, rz, rx);
        sceneGroup.add(gaussShell, ry, rz, rx);
        sceneGroup.add(H.makeLabel(`Sonda r = ${state.rGauss.toFixed(2)}a`, new THREE.Vector3(-rG * 0.7, rG * 0.78, 0), { color: "#6ee7b7", scale: 0.84 }));
      }

      // Radial Electric Field E arrows decaying 1/r^2 + live radial flux beads
      const dirCount = H.scaleCount(6, 18);
      const dirs = H.fibonacciSphereDirections(dirCount);
      const addShellVectors = (rSample, rEnd, maxSpan, zoneName, withBeads = true) => {
        const eVal = this._evalPhysics(rSample, state).E;
        const mag = Math.abs(eVal);
        if (mag < 0.025 || maxSpan < 0.14) return;
        const sign = eVal >= 0 ? 1 : -1;
        const len = Math.min(maxSpan, Math.max(0.18, mag * 0.72));
        const col = sign > 0 ? (mag > 0.7 ? 0xf87171 : mag > 0.28 ? 0xfbbf24 : 0xfca5a5) : (mag > 0.7 ? 0x38bdf8 : 0x7dd3fc);
        dirs.forEach((d, idx) => {
          const orig = sign > 0
            ? new THREE.Vector3(d.x * rSample, d.y * rSample, d.z * rSample)
            : new THREE.Vector3(d.x * (rSample + len), d.y * (rSample + len), d.z * (rSample + len));
          sceneGroup.add(H.makeArrow(orig, d.clone().multiplyScalar(sign), len, col, 0.02, 0.11, 0.048));
          if (withBeads && idx % 2 === 0) {
            spawnFluxBead(0, 0, 0, d, Math.max(0.24, rSample - 0.05), rEnd, zoneName, (idx * 0.37) % 1);
          }
        });
      };

      if (showInner && exp < 0.25) {
        addShellVectors(0.32, a - 0.08, Math.max(0.18, a * 0.52), "inner", true);
      }
      if ((state.layerView === "todas" || state.layerView === "dielectrico") && exp < 0.25) {
        const spanMid = (b - a) * 0.42;
        addShellVectors(a + 0.14, b - 0.06, Math.min(spanMid, 0.65), "mid", true);
        if (b - a > 0.9) addShellVectors(a + (b - a) * 0.56, b - 0.06, Math.min(spanMid, 0.55), "mid", false);
      }
      if (showOuter && exp < 0.25) {
        addShellVectors(b + 0.16, b + 1.35, 0.9, "outer", true);
        addShellVectors(b + 1.15, b + 1.85, 0.62, "outer", false);
      }
    },

    update(dt, t, state) {
      const refs = this._refs;
      if (!refs) return;
      if (refs.gaussRings && refs.gaussRings.length) {
        const pulse = 0.64 + 0.24 * Math.sin(t * 2.6);
        refs.gaussRings.forEach((r) => {
          if (r && r.material) r.material.opacity = pulse;
        });
      }
      if (!refs.fluxBeads || !refs.fluxBeads.length) return;
      const b = state.bRatio;
      const zoneE = {
        inner: this._evalPhysics(0.45, state).E,
        mid: this._evalPhysics(Math.min(b - 0.05, 1.0 + (b - 1.0) * 0.5), state).E,
        outer: this._evalPhysics(b + 0.45, state).E,
        planar: this._evalPhysics(Math.min(b - 0.05, 1.0 + (b - 1.0) * 0.5), state).E
      };
      refs.fluxBeads.forEach((item) => {
        const eVal = zoneE[item.zone] || 0;
        const mag = Math.abs(eVal);
        if (mag < 0.025) {
          item.mesh.visible = false;
          return;
        }
        item.mesh.visible = true;
        const sign = eVal >= 0 ? 1 : -1;
        const speed = Math.min(1.45, 0.24 + mag * 0.48);
        let u = (item.phase + sign * t * speed) % 1;
        if (u < 0) u += 1;
        const s = item.r0 + u * (item.r1 - item.r0);
        item.mesh.position.set(
          item.ox + item.dir.x * s,
          item.oy + item.dir.y * s,
          item.oz + item.dir.z * s
        );
        if (item.mesh.material) {
          const colHex = sign > 0 ? (mag > 0.65 ? 0xfca5a5 : 0xfbbf24) : 0x38bdf8;
          item.mesh.material.color.setHex(colHex);
          item.mesh.material.emissive.setHex(colHex);
          item.mesh.material.opacity = Math.sin(u * Math.PI) * 0.95;
        }
      });
    },

    drawPlot(canvas, s) {
      let maxVal = 1.6;
      for (let i = 0; i <= 80; i++) {
        const r = 0.2 + (3.85 * i) / 80;
        const p = this._evalPhysics(r, s);
        maxVal = Math.max(maxVal, Math.abs(p.E), Math.abs(p.V));
      }
      const yLim = Math.min(8.5, Math.max(1.8, Math.ceil(maxVal * 1.14 * 10) / 10));
      const isPlanar = s.gaussGeom === "planar";
      const { ctx, T, toX, toY } = drawScopeBase(canvas, 0.15, 4.1, -yLim, yLim, {
        title: isPlanar ? "Perfil Vertical E(y) [cian] y Potencial V(y) [ámbar]" : "Perfil Radial E(r) [cian] y Potencial V(r) [ámbar]",
        xLabel: isPlanar ? "y / a" : "r / a",
        yLabel: "Norm."
      });
      // Vertical reference lines at r = a (1) and r = b (bRatio)
      [1.0, s.bRatio].forEach((rx, idx) => {
        ctx.strokeStyle = T.muted;
        ctx.lineWidth = 1.2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(toX(rx), toY(-yLim));
        ctx.lineTo(toX(rx), toY(yLim));
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = T.muted;
        ctx.fillText(isPlanar ? (idx === 0 ? "Placa a" : "Placa b") : (idx === 0 ? "a" : "b"), toX(rx) + 4, toY(yLim * 0.88));
      });

      const segments = [
        [0.2, 0.996],
        [1.004, s.bRatio - 0.004],
        [s.bRatio + 0.004, 4.05]
      ];
      const drawTrace = (prop, col) => {
        ctx.strokeStyle = col;
        ctx.lineWidth = 2.6;
        segments.forEach(([r0, r1]) => {
          if (r1 <= r0) return;
          ctx.beginPath();
          const steps = 48;
          for (let i = 0; i <= steps; i++) {
            const r = r0 + ((r1 - r0) * i) / steps;
            const val = Math.max(-yLim * 0.98, Math.min(yLim * 0.98, this._evalPhysics(r, s)[prop]));
            if (i === 0) ctx.moveTo(toX(r), toY(val));
            else ctx.lineTo(toX(r), toY(val));
          }
          ctx.stroke();
        });
      };
      drawTrace("E", T.teal);
      drawTrace("V", T.amber);

      // Probe cursor at rGauss
      const pNow = this._evalPhysics(s.rGauss, s);
      ctx.strokeStyle = T.green;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(toX(s.rGauss), toY(-yLim));
      ctx.lineTo(toX(s.rGauss), toY(yLim));
      ctx.stroke();
      [
        { v: pNow.E, c: T.teal },
        { v: pNow.V, c: T.amber }
      ].forEach((pt) => {
        ctx.fillStyle = pt.c;
        ctx.beginPath();
        ctx.arc(toX(s.rGauss), toY(Math.max(-yLim * 0.98, Math.min(yLim * 0.98, pt.v))), 5, 0, Math.PI * 2);
        ctx.fill();
      });
    },

    getReadout(s) {
      const r = s.rGauss;
      const b = s.bRatio;
      const p = this._evalPhysics(r, s);
      const midMat = s.er > 1.05 ? "Dieléctrico" : "Vacío / Aire";
      let zone;
      if (s.gaussGeom === "planar") {
        zone = r < 1 ? "y < a (Exterior inf. · E=0)" : (r <= b ? `a ≤ y ≤ ${b.toFixed(1)}a (${midMat})` : `y > ${b.toFixed(1)}a (Exterior sup. · E=0)`);
      } else {
        zone = r < 1 ? "r < a (Interior)" : (r < b ? `a < r < ${b.toFixed(1)}a (${midMat})` : `r > ${b.toFixed(1)}a (Exterior)`);
      }
      const uField = s.gaussGeom === "esferica" ? "kQ/a²" : (s.gaussGeom === "cilindrica" ? "λ/(2πε₀a)" : "σ/ε₀");
      const sgn = (x) => (Math.abs(x) < 0.05 ? "0" : (x > 0 ? `+${x.toFixed(1)}` : x.toFixed(1)));
      return [
        { k: "Zona sonda", v: zone },
        { k: "Campo E(r) norm", v: `${p.E.toFixed(2)} u (${uField})` },
        { k: "Potencial V(r) norm", v: `${p.V.toFixed(2)} u` },
        { k: "Cargas rel. (a⁻, a⁺ | b⁻, b⁺)", v: `${sgn(p.q1Int)}, ${sgn(p.q1Ext)} | ${sgn(p.q2Int)}, ${sgn(p.q2Ext)}` }
      ];
    }
  };

  // ------------------------------------------------------------
  // 2. CAPACITORES (PLANO, CILÍNDRICO, ESFÉRICO), DIELÉCTRICOS Y LLAVE
  // ------------------------------------------------------------
  window.EMSim.modules.capacitores_dielectrico = {
    id: "capacitores_dielectrico",
    groupName: "Parcial 1",
    title: "Capacitores, Geometrías, Dieléctrico y Llave",
    subtitle: "Placas paralelas (con fringing e inserción), Cilíndrico/Coaxial, Esférico y Llave en paralelo",
    camera: [5.8, 3.6, 6.2],
    state: {
      submode: "dielectrico", // dielectrico | llave
      capGeom: "plano", // plano | cilindrico | esferico
      er: 3.5,
      insertPct: 100,
      dist: 2.0,
      vBat: 12,
      isolated: "true",
      ratioK: 3,
      switchClosed: false
    },
    controls: [
      {
        type: "segmented", key: "submode", label: "Experimento", options: [
          { value: "dielectrico", text: "Capacitor + Dieléctrico" },
          { value: "llave", text: "Llave en Paralelo (C₁, C₂)" }
        ]
      },
      {
        type: "segmented", key: "capGeom", label: "Geometría del capacitor",
        visibleWhen: (s) => s.submode === "dielectrico",
        options: [
          { value: "plano", text: "Placas Paralelas" },
          { value: "cilindrico", text: "Cilíndrico" },
          { value: "esferico", text: "Esférico" }
        ]
      },
      {
        type: "range", key: "er", label: "Permitividad εr del dieléctrico", min: 1.0, max: 6.0, step: 0.1, unit: "",
        visibleWhen: (s) => s.submode === "dielectrico"
      },
      {
        type: "range", key: "insertPct", label: "Inserción del dieléctrico", min: 0, max: 100, step: 10, unit: "%",
        visibleWhen: (s) => s.submode === "dielectrico" && s.capGeom === "plano"
      },
      {
        type: "range", key: "dist", label: "Separación d [mm] (d₀=2) o b/a", min: 1.2, max: 3.2, step: 0.1, unit: "",
        visibleWhen: (s) => s.submode === "dielectrico"
      },
      {
        type: "range", key: "vBat", label: "Tensión inicial / batería V₀", min: 4, max: 24, step: 2, unit: " V",
        visibleWhen: (s) => s.submode === "dielectrico"
      },
      {
        type: "segmented", key: "isolated", label: "Condición eléctrica",
        visibleWhen: (s) => s.submode === "dielectrico",
        options: [
          { value: "true", text: "Aislado (Q cte)" },
          { value: "false", text: "Batería (V cte)" }
        ]
      },
      {
        type: "range", key: "ratioK", label: "Relación C₂ / C₁", min: 1, max: 5, step: 1, unit: "×",
        visibleWhen: (s) => s.submode === "llave"
      },
      {
        type: "button", key: "toggleSwitch", label: "Cerrar / Abrir Llave en Paralelo",
        visibleWhen: (s) => s.submode === "llave"
      }
    ],
    formulaHtml: `
      <div><b>Plano:</b> C = ε₀ε<sub>r</sub>A/d (d₀=2 mm, parcial x: C<sub>eff</sub> = C₀[1 + x(ε<sub>r</sub>−1)]) &nbsp;|&nbsp; <b>Cilíndrico:</b> C/L = 2πε₀ε<sub>r</sub> / ln(b/a) &nbsp;|&nbsp; <b>Esférico:</b> C = 4πε₀ε<sub>r</sub>·ab/(b−a)</div>
      <div><b>Llave en paralelo:</b> Q<sub>T</sub> = Q₁ &nbsp;⇒&nbsp; C<sub>T</sub> = C₁ + C₂ &nbsp;⇒&nbsp; V<sub>f</sub> = V₁ / (1 + k) · <b>ΔU disipada = ½C₁V₁²·k/(1+k)</b></div>
    `,
    biblioHtml:
      "<b>Cátedra FEM (UHI):</b> Clases III–IV (Capacitores plano, cilíndrico/coaxial y esférico, dieléctricos y redistribución).<br/>" +
      "<b>Bibliografía:</b> Young &amp; Freedman (Sears-Zemansky), <i>Física Universitaria Vol. 2</i>, Cap. 24 · D. K. Cheng, <i>Fundamentos de Electromagnetismo</i>, Cap. 3.",
    examNote: "En todos los parciales: C solo depende de geometría y εr. Aislado (Q cte): al insertar dieléctrico sube C y bajan E, V y U. Con batería (V cte): sube C y entran Q y U. Al cerrar llave en paralelo, la carga redistribuye de C₁ a C₂ hasta V₁=V₂ (I→0) disipando energía en la resistencia.",
    onAction(key, state) {
      if (key === "toggleSwitch") {
        state.switchClosed = !state.switchClosed;
        return true;
      }
      return false;
    },
    _evalCap(state) {
      const eps0 = 8.854e-12;
      const isIso = state.isolated === true || state.isolated === "true";
      if (state.capGeom === "cilindrico") {
        const bOverA = Math.max(1.2, state.dist);
        const cVacPm = (2 * Math.PI * eps0) / Math.log(bOverA); // F/m
        const cEffPm = cVacPm * state.er;
        const vFinal = isIso ? state.vBat / state.er : state.vBat;
        return { cRel: state.er / (Math.log(bOverA) / Math.log(2)), vFinal, cAbsStr: `${(cEffPm * 1e12).toFixed(1)} pF/m`, erEff: state.er };
      }
      if (state.capGeom === "esferico") {
        const aM = 0.05; // 5 cm ref sphere
        const bOverA = Math.max(1.2, state.dist);
        const bM = aM * bOverA;
        const cVac = 4 * Math.PI * eps0 * ((aM * bM) / (bM - aM));
        const cEff = cVac * state.er;
        const vFinal = isIso ? state.vBat / state.er : state.vBat;
        const cRel = state.er * (bOverA / (2 * (bOverA - 1)));
        return { cRel, vFinal, cAbsStr: `${(cEff * 1e12).toFixed(1)} pF (a=5cm)`, erEff: state.er };
      }
      const x = Math.max(0, Math.min(1, (state.insertPct ?? 100) / 100));
      const erEff = 1 - x + state.er * x;
      const cRel = erEff / (state.dist / 2.0);
      const vFinal = isIso ? state.vBat / erEff : state.vBat;
      return { cRel, vFinal, cAbsStr: `${cRel.toFixed(2)}× C₀`, erEff };
    },
    build(sceneGroup, state) {
      H.clearGroup(sceneGroup);
      this._refs = {};

      if (state.submode === "dielectrico") {
        const isIso = state.isolated === true || state.isolated === "true";
        const info = this._evalCap(state);

        if (state.capGeom === "cilindrico") {
          const a = 0.52;
          const b = a * Math.max(1.2, state.dist);
          const len = 3.2;
          const cutRad = (235 * Math.PI) / 180;
          const cylGapTh = Math.atan2(0.45, 0.893);
          const cylStart = cylGapTh + (Math.PI * 2 - cutRad) * 0.5;

          sceneGroup.add(H.makeBenchBase(4.2, 2.2, -(b + 0.42)));
          const st = H.makeLabPedestal(0.4, -(b + 0.02), -(b + 0.42));
          sceneGroup.add(st);

          const core = new THREE.Mesh(
            new THREE.CylinderGeometry(a, a, len + 0.25, 28),
            new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.78, roughness: 0.24 })
          );
          core.rotation.z = Math.PI / 2;
          sceneGroup.add(core);

          if (state.er > 1.05) {
            const diel = new THREE.Mesh(
              new THREE.CylinderGeometry(b - 0.04, b - 0.04, len - 0.1, 32, 1, true, cylStart, cutRad),
              new THREE.MeshStandardMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.14 + (state.er - 1) * 0.032, roughness: 0.2, metalness: 0.08, side: THREE.DoubleSide, depthWrite: false })
            );
            diel.rotation.z = Math.PI / 2;
            sceneGroup.add(diel);
          }

          const outer = new THREE.Mesh(
            new THREE.CylinderGeometry(b, b, len, 36, 1, true, cylStart, cutRad),
            new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.72, roughness: 0.26, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false })
          );
          outer.rotation.z = Math.PI / 2;
          sceneGroup.add(outer);

          [-len / 2, len / 2].forEach((xp) => {
            const cap = new THREE.Mesh(
              new THREE.RingGeometry(a + 0.02, b, 32),
              new THREE.MeshStandardMaterial({ color: 0x64748b, transparent: true, opacity: 0.28, metalness: 0.6, roughness: 0.3, side: THREE.DoubleSide, depthWrite: false })
            );
            cap.rotation.y = Math.PI / 2;
            cap.position.x = xp;
            sceneGroup.add(cap, H.makeWireRing(b, 0x38bdf8, "x", 0.8).translateX(xp));
          });

          // Radial 1/r E arrows + animated flux beads clamped inside coaxial gap
          const nRays = H.scaleCount(4, 10);
          const rStart = a + 0.025;
          const rEnd = b - 0.025;
          const maxSpan = Math.max(0.05, rEnd - rStart - 0.015);
          const arrowL = Math.min(maxSpan, Math.max(0.04, (info.vFinal / 14) * maxSpan * 0.85));
          const headL = Math.min(0.11, arrowL * 0.45);
          const radBeads = [];
          [-0.85, 0, 0.85].forEach((xx, xi) => {
            for (let k = 0; k < nRays; k++) {
              const ang = (k / nRays) * Math.PI * 2;
              const d = new THREE.Vector3(0, Math.cos(ang), Math.sin(ang));
              const orig = new THREE.Vector3(xx, d.y * rStart, d.z * rStart);
              sceneGroup.add(H.makeArrow(orig, d, arrowL, 0xfbbf24, 0.018, headL, Math.min(0.044, headL * 0.42)));
              if (xi === 1 || k % 2 === 0) {
                const m = H.makeSphere(0.032, 0xfef08a, 0.94, 0.6, { segs: 10 });
                sceneGroup.add(m);
                radBeads.push({ mesh: m, ox: xx, dir: d, r0: rStart, r1: rEnd, phase: (k * 0.29 + xi * 0.31) % 1 });
              }
            }
          });
          this._refs.radBeads = radBeads;
          sceneGroup.add(H.makeLabel(`Coaxial: b/a = ${state.dist.toFixed(1)} · εr = ${state.er.toFixed(1)}`, new THREE.Vector3(0, b + 0.45, 0), { color: "#7dd3fc", scale: 0.86 }));
          sceneGroup.add(H.makeLabel(`C/L = ${info.cAbsStr}`, new THREE.Vector3(0, -b - 0.72, 0), { color: "#fde68a", scale: 0.86 }));
          return;
        }

        if (state.capGeom === "esferico") {
          const a = 0.70;
          const b = a * Math.max(1.2, state.dist);
          const cutRad = (235 * Math.PI) / 180;
          sceneGroup.add(H.makeLabPedestal(0.45, -(b + 0.05), -(b + 0.46)));
          const inner = new THREE.Mesh(
            new THREE.SphereGeometry(a, 28, 22),
            new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.78, roughness: 0.24 })
          );
          sceneGroup.add(inner);

          if (state.er > 1.05) {
            sceneGroup.add(H.makeThickCutSphere(a + 0.02, b - 0.04, 0x22d3ee, 0x38bdf8, 0.14 + (state.er - 1) * 0.03, cutRad, { metalness: 0.1, roughness: 0.25 }));
          }
          sceneGroup.add(H.makeThickCutSphere(b - 0.02, b + 0.04, 0x94a3b8, 0xe2e8f0, 0.44, cutRad, { metalness: 0.72, roughness: 0.24 }));

          const nRays = H.scaleCount(6, 16);
          const rStart = a + 0.03;
          const rEnd = b - 0.03;
          const maxSpan = Math.max(0.05, rEnd - rStart - 0.015);
          const arrowL = Math.min(maxSpan, Math.max(0.04, (info.vFinal / 14) * maxSpan * 0.85));
          const headL = Math.min(0.11, arrowL * 0.45);
          const radBeads = [];
          H.fibonacciSphereDirections(nRays).forEach((d, idx) => {
            sceneGroup.add(H.makeArrow(d.clone().multiplyScalar(rStart), d, arrowL, 0xfbbf24, 0.018, headL, Math.min(0.044, headL * 0.42)));
            if (idx % 2 === 0) {
              const m = H.makeSphere(0.032, 0xfef08a, 0.94, 0.6, { segs: 10 });
              sceneGroup.add(m);
              radBeads.push({ mesh: m, ox: 0, dir: d, r0: rStart, r1: rEnd, phase: (idx * 0.37) % 1 });
            }
          });
          this._refs.radBeads = radBeads;
          sceneGroup.add(H.makeLabel(`Esférico: b/a = ${state.dist.toFixed(1)} · εr = ${state.er.toFixed(1)}`, new THREE.Vector3(0, b + 0.44, 0), { color: "#7dd3fc", scale: 0.86 }));
          sceneGroup.add(H.makeLabel(`C = 4πε₀εr·ab/(b−a)`, new THREE.Vector3(0, -b - 0.68, 0), { color: "#fde68a", scale: 0.84 }));
          return;
        }

        // Parallel Plates Capacitor (machined plates + lab bench + battery terminals + sliding dielectric tab + animated fringing)
        const halfD = state.dist * 0.55;
        const pW = 3.4, pD = 2.4;
        sceneGroup.add(H.makeBenchBase(6.2, 2.9, -(halfD + 0.48)));
        [-0.95, 0.95].forEach((px) => {
          const foot = H.makeLabPedestal(0.3, -(halfD + 0.07), -(halfD + 0.48));
          foot.position.x = px;
          sceneGroup.add(foot);
        });

        const topPlate = new THREE.Mesh(
          new THREE.BoxGeometry(pW, 0.14, pD),
          new THREE.MeshStandardMaterial({ color: 0xb45309, metalness: 0.78, roughness: 0.24 })
        );
        const botPlate = new THREE.Mesh(
          new THREE.BoxGeometry(pW, 0.14, pD),
          new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.78, roughness: 0.24 })
        );
        topPlate.position.y = halfD;
        botPlate.position.y = -halfD;
        H.addEdges(topPlate, 0xf87171, 0.75);
        H.addEdges(botPlate, 0x38bdf8, 0.75);
        sceneGroup.add(topPlate, botPlate);

        [
          { y: halfD, col: 0xf87171, signY: 1 },
          { y: -halfD, col: 0x38bdf8, signY: -1 }
        ].forEach((pl) => {
          const post = H.makeTerminalPost(new THREE.Vector3(-pW / 2 + 0.25, pl.y + pl.signY * 0.07, 0), pl.col, 0.06, 0.18);
          if (pl.signY < 0) post.rotation.x = Math.PI;
          sceneGroup.add(post);
        });

        if (!isIso) {
          const wireTop = [new THREE.Vector3(-pW / 2 + 0.25, halfD + 0.24, 0), new THREE.Vector3(-2.6, halfD + 0.24, 0), new THREE.Vector3(-2.6, 0.38, 0)];
          const wireBot = [new THREE.Vector3(-pW / 2 + 0.25, -halfD - 0.24, 0), new THREE.Vector3(-2.6, -halfD - 0.24, 0), new THREE.Vector3(-2.6, -0.38, 0)];
          sceneGroup.add(H.makeTube(wireTop, 0.032, 0xf87171, 0.9), H.makeTube(wireBot, 0.032, 0x38bdf8, 0.9));
          const bat = new THREE.Mesh(
            new THREE.BoxGeometry(0.62, 0.78, 0.56),
            new THREE.MeshStandardMaterial({ color: 0x262b35, metalness: 0.62, roughness: 0.34 })
          );
          bat.position.set(-2.6, 0, 0);
          H.addEdges(bat, 0x64748b, 0.65);
          const batSt = H.makeLabPedestal(0.28, -0.39, -(halfD + 0.48));
          batSt.position.x = -2.6;
          sceneGroup.add(bat, batSt);
          sceneGroup.add(H.makeTerminalPost(new THREE.Vector3(-2.6, 0.39, 0), 0xf87171, 0.055, 0.1));
          sceneGroup.add(H.makeLabel(`Batería V₀=${state.vBat}V`, new THREE.Vector3(-2.6, 0.95, 0.25), { color: "#fde68a", scale: 0.76 }));
        } else {
          sceneGroup.add(H.makeLabel("Aislado (Q cte)", new THREE.Vector3(-2.55, 0.55, 0), { color: "#cbd5e1", scale: 0.76 }));
        }

        sceneGroup.add(H.makeLabel("+Q (Placa sup.)", new THREE.Vector3(0.4, halfD + 0.34, 0), { color: "#fca5a5", scale: 0.8 }));
        sceneGroup.add(H.makeLabel("−Q (Placa inf.)", new THREE.Vector3(0.4, -halfD - 0.32, 0.3), { color: "#7dd3fc", scale: 0.8 }));

        // Sliding dielectric slab with PBR transparency + ergonomic side pull-tab
        const xFrac = Math.max(0, Math.min(1, (state.insertPct ?? 100) / 100));
        const dielW = (pW - 0.2) * xFrac;
        const dielGroup = new THREE.Group();
        const dipoleGroups = [];
        if (state.er > 1.05 && dielW > 0.15) {
          const slabH = Math.max(0.35, halfD * 2 - 0.24);
          const xCenterSlab = pW / 2 - 0.1 - dielW / 2;
          const slab = new THREE.Mesh(
            new THREE.BoxGeometry(dielW, slabH, pD - 0.25),
            new THREE.MeshStandardMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.14 + (state.er - 1) * 0.032, roughness: 0.2, metalness: 0.06, depthWrite: false })
          );
          slab.position.x = xCenterSlab;
          H.addEdges(slab, 0x38bdf8, 0.55);
          const tab = new THREE.Mesh(
            new THREE.BoxGeometry(0.18, slabH * 0.42, 0.48),
            new THREE.MeshStandardMaterial({ color: 0x0284c7, metalness: 0.6, roughness: 0.3 })
          );
          tab.position.set(pW / 2 - 0.02, 0, 0);
          H.addEdges(tab, 0x7dd3fc, 0.65);
          dielGroup.add(slab, tab);

          const align = Math.min(1, ((state.er - 1) / 4.2) * (0.45 + 0.55 * (info.vFinal / 20)));
          const nDipX = Math.max(1, Math.round(3 * xFrac));
          for (let ix = 0; ix < nDipX; ix++) {
            const px = xCenterSlab - dielW * 0.36 + (nDipX > 1 ? (ix / (nDipX - 1)) * dielW * 0.72 : 0);
            for (let iz = -1; iz <= 1; iz++) {
              const dGrp = new THREE.Group();
              dGrp.position.set(px, 0, iz * 0.65);
              const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.26, 8), new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.4 }));
              const plusBall = H.makeSphere(0.072, 0xf87171, 0.98, 0.25);
              plusBall.position.y = -0.15;
              const minusBall = H.makeSphere(0.072, 0x38bdf8, 0.98, 0.25);
              minusBall.position.y = 0.15;
              dGrp.add(bar, plusBall, minusBall);
              const baseZ = (1 - align) * Math.sin(px * 3.1 + iz * 2.3) * 1.15;
              const baseX = (1 - align) * Math.cos(px * 2.1 + iz * 4.1) * 0.95;
              dGrp.rotation.set(baseX, 0, baseZ);
              dielGroup.add(dGrp);
              dipoleGroups.push({ grp: dGrp, baseX, baseZ, ph: px * 2.7 + iz * 3.9, jitter: 0.14 * (1 - align * 0.75) });
            }
          }
        }
        sceneGroup.add(dielGroup);

        // Internal E vectors strictly inside gap (z = +-0.58) + curved fringing Tube arcs + flux pulses
        const eStrength = (info.vFinal / 12) * (2.0 / state.dist);
        const arrowLen = Math.max(0.24, Math.min(halfD * 1.48, eStrength * halfD * 1.08));
        const nxArr = H.scaleCount(2, 4);
        const fluxCurves = [];
        for (let ix = 0; ix < nxArr; ix++) {
          const px = -1.15 + (2.3 * ix) / Math.max(1, nxArr - 1);
          [0.62, -0.62].forEach((pz) => {
            sceneGroup.add(H.makeArrow(new THREE.Vector3(px, arrowLen * 0.5, pz), new THREE.Vector3(0, -1, 0), arrowLen, 0xfbbf24, 0.026, 0.15, 0.062));
          });
          const pB = H.makeSphere(0.036, 0xfde047, 0.94, 0.65, { segs: 10 });
          sceneGroup.add(pB);
          fluxCurves.push({ mesh: pB, pts: [new THREE.Vector3(px, halfD - 0.09, 0.62), new THREE.Vector3(px, -halfD + 0.09, 0.62)], phase: (ix * 0.29) % 1 });
        }

        [-1, 1].forEach((side) => {
          [0.34, 0.7].forEach((bow, bi) => {
            const xEdge = side * (pW / 2 - 0.04);
            const curve = new THREE.QuadraticBezierCurve3(
              new THREE.Vector3(xEdge, halfD - 0.07, 0),
              new THREE.Vector3(xEdge + side * bow, 0, 0),
              new THREE.Vector3(xEdge, -halfD + 0.07, 0)
            );
            const pts = curve.getPoints(18);
            sceneGroup.add(H.makeTube(pts, 0.014, 0xfacc15, 0.62));
            if (bi === 1) {
              const pB = H.makeSphere(0.038, 0xfef08a, 0.94, 0.65, { segs: 10 });
              sceneGroup.add(pB);
              fluxCurves.push({ mesh: pB, pts, phase: side > 0 ? 0.15 : 0.65 });
            }
          });
        });
        sceneGroup.add(H.makeLabel("E neto + bordes (fringing)", new THREE.Vector3(2.45, 0.52, 0.9), { color: "#fde68a", scale: 0.76 }));
        this._refs = { dipoleGroups, fluxCurves };
      } else {
        const k = Number(state.ratioK);
        sceneGroup.add(H.makeBenchBase(6.2, 2.4, -1.78));
        const drawCap = (x, widthScale, title, qCount, colorHex) => {
          const w = 1.35 * widthScale;
          const pG = new THREE.BoxGeometry(w, 0.14, 1.45);
          const mTop = new THREE.Mesh(pG, new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.78, roughness: 0.24 }));
          const mBot = new THREE.Mesh(pG, new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.78, roughness: 0.24 }));
          mTop.position.set(x, 0.6, 0);
          mBot.position.set(x, -0.6, 0);
          H.addEdges(mTop, 0xfbbf24, 0.6);
          H.addEdges(mBot, 0x38bdf8, 0.6);
          const ped = H.makeLabPedestal(0.32, -0.68, -1.78);
          ped.position.x = x;
          sceneGroup.add(mTop, mBot, ped);
          sceneGroup.add(H.makeLabel(title, new THREE.Vector3(x, -1.25, 0.55), { color: colorHex, scale: 0.88 }));
          for (let i = 0; i < qCount; i++) {
            const col = i % 4;
            const row = Math.floor(i / 4);
            const px = x - w * 0.32 + (col / 3) * (w * 0.64);
            const pz = -0.36 + row * 0.36;
            const qp = H.makeSphere(0.065, 0xf87171, 1, 0.45, { segs: 12 });
            qp.position.set(px, 0.74, pz);
            const qm = H.makeSphere(0.065, 0x38bdf8, 1, 0.45, { segs: 12 });
            qm.position.set(px, -0.74, pz);
            sceneGroup.add(qp, qm);
          }
        };

        const qTotalDots = 12;
        const q1Dots = state.switchClosed ? Math.max(1, Math.round(qTotalDots / (1 + k))) : qTotalDots;
        const q2Dots = state.switchClosed ? qTotalDots - q1Dots : 0;

        drawCap(-2.0, 0.92, `C₁ (V=${state.switchClosed ? "V₁/" + (1 + k) : "V₁"})`, q1Dots, "#fde68a");
        drawCap(2.0, Math.min(1.55, 0.85 + 0.16 * k), `C₂ = ${k}C₁ (${state.switchClosed ? "V₁/" + (1 + k) : "descargado"})`, q2Dots, "#7dd3fc");

        const loopBotPts = [new THREE.Vector3(-2.0, -0.67, 0), new THREE.Vector3(-2.0, -1.65, 0), new THREE.Vector3(2.0, -1.65, 0), new THREE.Vector3(2.0, -0.67, 0)];
        sceneGroup.add(H.makeTube(loopBotPts, 0.04, 0x94a3b8));
        sceneGroup.add(H.makeTube([new THREE.Vector3(-2.0, 0.67, 0), new THREE.Vector3(-2.0, 1.65, 0), new THREE.Vector3(-0.55, 1.65, 0)], 0.04, 0x94a3b8));
        sceneGroup.add(H.makeTube([new THREE.Vector3(0.55, 1.65, 0), new THREE.Vector3(2.0, 1.65, 0), new THREE.Vector3(2.0, 0.67, 0)], 0.04, 0x94a3b8));
        [-0.55, 0.55].forEach((jx) => sceneGroup.add(H.makeTerminalPost(new THREE.Vector3(jx, 1.58, 0), 0xfbbf24, 0.06, 0.14)));

        const blade = new THREE.Mesh(
          new THREE.CylinderGeometry(0.048, 0.048, 1.12, 12),
          new THREE.MeshStandardMaterial({ color: state.switchClosed ? 0x34d399 : 0xfbbf24, metalness: 0.72, roughness: 0.24, emissive: state.switchClosed ? 0x10b981 : 0x000000, emissiveIntensity: 0.35 })
        );
        blade.position.set(-0.55, 1.65, 0);
        blade.rotation.z = state.switchClosed ? -Math.PI / 2 : -Math.PI / 4;
        blade.geometry.translate(0, 0.56, 0);
        sceneGroup.add(blade);
        sceneGroup.add(H.makeLabel(state.switchClosed ? "Llave CERRADA (Equilibrio V₁=V₂, I→0)" : "Llave ABIERTA", new THREE.Vector3(0, 2.35, 0), { color: state.switchClosed ? "#6ee7b7" : "#fde68a", scale: 0.85 }));

        if (state.switchClosed) {
          const circuitPts = [
            new THREE.Vector3(-2.0, 0.67, 0), new THREE.Vector3(-2.0, 1.65, 0),
            new THREE.Vector3(2.0, 1.65, 0), new THREE.Vector3(2.0, 0.67, 0)
          ];
          const circuitRet = [
            new THREE.Vector3(2.0, -0.67, 0), new THREE.Vector3(2.0, -1.65, 0),
            new THREE.Vector3(-2.0, -1.65, 0), new THREE.Vector3(-2.0, -0.67, 0)
          ];
          const beads = [];
          for (let i = 0; i < 4; i++) {
            const bTop = H.makeSphere(0.085, 0x34d399, 1, 0.65, { segs: 12 });
            const bBot = H.makeSphere(0.085, 0x38bdf8, 1, 0.65, { segs: 12 });
            sceneGroup.add(bTop, bBot);
            beads.push({ mesh: bTop, pts: circuitPts, phase: i / 4 });
            beads.push({ mesh: bBot, pts: circuitRet, phase: i / 4 });
          }
          this._refs.loopBeads = beads;
          this._refs.switchElapsed = 0;
        }
      }
    },
    update(dt, t, state) {
      if (state.submode === "llave" && state.switchClosed && this._refs && this._refs.loopBeads) {
        this._refs.switchElapsed = (this._refs.switchElapsed || 0) + dt;
        const decay = Math.exp(-this._refs.switchElapsed * 0.65);
        this._refs.loopBeads.forEach((b) => {
          b.phase = Math.min(1, b.phase + dt * 0.38 * decay);
          const u = b.phase;
          const fIdx = u * (b.pts.length - 1);
          const i0 = Math.floor(fIdx);
          b.mesh.position.lerpVectors(b.pts[i0], b.pts[Math.min(b.pts.length - 1, i0 + 1)], fIdx - i0);
          b.mesh.material.opacity = Math.max(0.08, decay * Math.sin(Math.min(1, u) * Math.PI));
        });
      } else if (state.submode === "dielectrico" && this._refs) {
        const info = this._evalCap(state);
        const speedMul = Math.max(0.25, Math.min(1.6, (info.vFinal / 10) / Math.max(0.4, state.dist / 2.0)));
        if (this._refs.dipoleGroups) {
          this._refs.dipoleGroups.forEach((d) => {
            d.grp.rotation.z = d.baseZ + d.jitter * Math.sin(t * 4.5 + d.ph);
            d.grp.rotation.x = d.baseX + d.jitter * 0.7 * Math.cos(t * 3.8 + d.ph);
          });
        }
        if (this._refs.fluxCurves) {
          this._refs.fluxCurves.forEach((fc) => {
            const u = (fc.phase + t * 0.48 * speedMul) % 1;
            const fIdx = u * (fc.pts.length - 1);
            const i0 = Math.floor(fIdx);
            fc.mesh.position.lerpVectors(fc.pts[i0], fc.pts[Math.min(fc.pts.length - 1, i0 + 1)], fIdx - i0);
            fc.mesh.material.opacity = Math.sin(u * Math.PI) * 0.95;
          });
        }
        if (this._refs.radBeads) {
          this._refs.radBeads.forEach((rb) => {
            const u = (rb.phase + t * 0.52 * speedMul) % 1;
            const r = rb.r0 + u * (rb.r1 - rb.r0);
            rb.mesh.position.set(rb.ox + rb.dir.x * r, rb.dir.y * r, rb.dir.z * r);
            rb.mesh.material.opacity = Math.sin(u * Math.PI) * 0.95;
          });
        }
      }
    },
    drawPlot(canvas, state) {
      if (state.submode === "dielectrico") {
        const isIso = state.isolated === true || state.isolated === "true";
        const geomName = state.capGeom === "cilindrico" ? "Cilíndrico" : state.capGeom === "esferico" ? "Esférico" : "Placas";
        const cMax = this._evalCap({ ...state, er: 6 }).cRel;
        const yMax = Math.max(4.5, Math.ceil(Math.max(cMax, 3.2) * 1.15));
        const { ctx, T, toX, toY } = drawScopeBase(canvas, 1, 6, 0, yMax, {
          title: `${geomName}: ${isIso ? "Aislado (Sube C, Baja V ∝ 1/εr)" : "Batería (Sube C y Q, V cte)"}`,
          xLabel: "εr",
          yLabel: "Factor"
        });
        ctx.strokeStyle = T.teal;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        for (let i = 0; i <= 50; i++) {
          const e = 1 + (5.0 * i) / 50;
          const sim = this._evalCap({ ...state, er: e });
          const y = Math.min(yMax * 0.98, sim.cRel);
          if (i === 0) ctx.moveTo(toX(e), toY(y));
          else ctx.lineTo(toX(e), toY(y));
        }
        ctx.stroke();

        ctx.strokeStyle = T.amber;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        for (let i = 0; i <= 50; i++) {
          const e = 1 + (5.0 * i) / 50;
          const sim = this._evalCap({ ...state, er: e });
          const y = (sim.vFinal / state.vBat) * 3.0;
          if (i === 0) ctx.moveTo(toX(e), toY(y));
          else ctx.lineTo(toX(e), toY(y));
        }
        ctx.stroke();

        const cur = this._evalCap(state);
        const vY = (cur.vFinal / state.vBat) * 3.0;
        ctx.strokeStyle = T.muted;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(toX(state.er), toY(0));
        ctx.lineTo(toX(state.er), toY(yMax));
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = T.teal;
        ctx.beginPath();
        ctx.arc(toX(state.er), toY(Math.min(yMax * 0.98, cur.cRel)), 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = T.amber;
        ctx.beginPath();
        ctx.arc(toX(state.er), toY(vY), 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = "600 11.5px Inter, sans-serif";
        ctx.fillStyle = T.teal;
        ctx.fillText("C / C₀", toX(1.15), toY(yMax * 0.9));
        ctx.fillStyle = T.amber;
        ctx.fillText("V/V₀ (×3)", toX(2.0), toY(yMax * 0.9));
      } else {
        const k = Number(state.ratioK);
        const { ctx, T, toX, toY } = drawScopeBase(canvas, 1, 5, 0, 1.1, {
          title: "Voltaje final V₂ / V₁ = 1 / (1 + k) según C₂ = k·C₁",
          xLabel: "k = C₂/C₁",
          yLabel: "V₂ / V₁"
        });
        ctx.strokeStyle = T.teal;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        for (let i = 0; i <= 40; i++) {
          const x = 1 + (4.0 * i) / 40;
          const y = 1 / (1 + x);
          if (i === 0) ctx.moveTo(toX(x), toY(y));
          else ctx.lineTo(toX(x), toY(y));
        }
        ctx.stroke();
        const vy = state.switchClosed ? 1 / (1 + k) : 0;
        ctx.fillStyle = T.amber;
        ctx.beginPath();
        ctx.arc(toX(k), toY(vy), 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = "600 11.5px Inter, sans-serif";
        ctx.fillStyle = T.text;
        ctx.fillText(`V₂/V₁ = ${vy.toFixed(2)}`, toX(k) + 8, Math.max(toY(1.0), toY(vy) - 8));
      }
    },
    getReadout(state) {
      if (state.submode === "dielectrico") {
        const info = this._evalCap(state);
        const qRel = info.cRel * (info.vFinal / state.vBat);
        const uRel = 0.5 * info.cRel * Math.pow(info.vFinal / state.vBat, 2);
        return [
          { k: "Capacidad", v: info.cAbsStr },
          { k: "Tensión en electrodos V", v: `${info.vFinal.toFixed(2)} V` },
          { k: "Carga Q y Energía U (rel.)", v: `Q=${qRel.toFixed(2)}·Q₀ · U=${uRel.toFixed(2)}·(2U₀)` },
          { k: "Permitividad efectiva εr", v: `${info.erEff.toFixed(2)}` }
        ];
      }
      const k = Number(state.ratioK);
      return [
        { k: "Capacidad equivalente", v: state.switchClosed ? `C_T = ${1 + k}·C₁` : "C₁ y C₂ aislados" },
        { k: "Potencial final V₂", v: state.switchClosed ? `V₁ / ${1 + k}` : "0 V (descargado)" },
        { k: "Cargas finales (I = 0)", v: state.switchClosed ? `Q₁/${1 + k} en C₁ · ${k}Q₁/${1 + k} en C₂` : "Q₁ en C₁ · 0 en C₂" },
        { k: "Energía ΔU disipada", v: state.switchClosed ? `${((k / (1 + k)) * 100).toFixed(1)}% de U₁ inicial` : "0% (llave abierta)" }
      ];
    }
  };

  // ------------------------------------------------------------
  // 3. DIPOLOS ELÉCTRICO, MAGNÉTICO Y OSCILANTE
  // ------------------------------------------------------------
  window.EMSim.modules.dipolos_3d = {
    id: "dipolos_3d",
    groupName: "Parcial 1 / Clase XII",
    title: "Dipolos Eléctrico, Magnético y Oscilante",
    subtitle: "Líneas de campo 3D con pulsos animados +q→−q, equipotenciales, dependencia 1/r³ y onda dipolar",
    camera: [5.6, 3.2, 5.8],
    state: {
      dipoleType: "electrico", // electrico | oscilante | magnetico
      thetaDeg: 60,
      rProbe: 2.3,
      currentDir: 1,
      freqOsc: 1.0
    },
    controls: [
      {
        type: "segmented", key: "dipoleType", label: "Tipo de Dipolo", options: [
          { value: "electrico", text: "Eléctrico" },
          { value: "oscilante", text: "Oscilante" },
          { value: "magnetico", text: "Magnético" }
        ]
      },
      {
        type: "range", key: "thetaDeg", label: "Ángulo sonda θ respecto al eje", min: 10, max: 170, step: 5, unit: "°",
        visibleWhen: (s) => s.dipoleType !== "oscilante"
      },
      {
        type: "range", key: "rProbe", label: "Distancia de sonda r", min: 1.4, max: 3.5, step: 0.1, unit: " m",
        visibleWhen: (s) => s.dipoleType !== "oscilante"
      },
      {
        type: "segmented", key: "currentDir", label: "Sentido de corriente (Dip. Mag.)",
        visibleWhen: (s) => s.dipoleType === "magnetico",
        options: [
          { value: 1, text: "Antihorario (N arriba)" },
          { value: -1, text: "Horario (N abajo)" }
        ]
      },
      {
        type: "range", key: "freqOsc", label: "Frecuencia f (ω = 2πf)", min: 0.25, max: 2.5, step: 0.25, unit: " Hz",
        visibleWhen: (s) => s.dipoleType === "oscilante"
      }
    ],
    formulaHtml: `
      <div><b>Dipolo Eléctrico:</b> V(r,θ) ∝ cosθ/r², E<sub>r</sub> ∝ 2cosθ/r³, E<sub>θ</sub> ∝ senθ/r³ (depende de <b>r</b> y <b>θ</b>)</div>
      <div><b>Dipolo Magnético:</b> espira con corriente I crea polos N/S con momento <b>m</b> = I·A·n̂</div>
    `,
    biblioHtml:
      "<b>Cátedra FEM (UHI):</b> Clases II, V y XII (Dipolos Eléctrico, Magnético y Radiación).<br/>" +
      "<b>Bibliografía:</b> Young &amp; Freedman (Sears-Zemansky), Caps. 21 &amp; 27 · D. J. Griffiths, <i>Introduction to Electrodynamics</i>, Caps. 3 &amp; 11.",
    examNote: "Clase XII: los campos de dipolo eléctrico y magnético dependen tanto de r (1/r³ estático) como del ángulo θ. Al vibrar una carga en un conductor, el dipolo invierte polos periódicamente irradiando ondas.",
    build(sceneGroup, state) {
      H.clearGroup(sceneGroup);
      this._refs = {};

      if (state.dipoleType === "electrico" || state.dipoleType === "oscilante") {
        const sep = 0.54;
        const pPos = new THREE.Vector3(0, sep, 0);
        const pNeg = new THREE.Vector3(0, -sep, 0);
        const qPos = H.makeSphere(0.19, 0xf87171, 1, 0.45);
        const qNeg = H.makeSphere(0.19, 0x38bdf8, 1, 0.45);
        qPos.position.copy(pPos);
        qNeg.position.copy(pNeg);
        const insRod = new THREE.Mesh(
          new THREE.CylinderGeometry(0.042, 0.042, sep * 2, 12),
          new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.65, roughness: 0.3 })
        );
        sceneGroup.add(insRod, qPos, qNeg);

        const lblPos = H.makeLabel("+q", new THREE.Vector3(0.45, sep, 0), { color: "#fca5a5", scale: 0.85 });
        const lblNeg = H.makeLabel("−q", new THREE.Vector3(0.45, -sep, 0), { color: "#7dd3fc", scale: 0.85 });
        sceneGroup.add(lblPos, lblNeg);

        const evalDipole = (pos) => {
          const d1 = pos.clone().sub(pPos);
          const d2 = pos.clone().sub(pNeg);
          const r1 = Math.max(0.16, d1.length());
          const r2 = Math.max(0.16, d2.length());
          return d1.normalize().divideScalar(r1 * r1).sub(d2.normalize().divideScalar(r2 * r2));
        };
        const stopFn = (pos) => pos.distanceTo(pNeg) < 0.25 || pos.distanceTo(pPos) < 0.2;

        const loopGroup = new THREE.Group();
        const azCount = H.scaleCount(4, 8);
        const flowPaths = [];
        for (let a = 0; a < azCount; a++) {
          const phi = (a / azCount) * Math.PI * 2;
          [0.55, 1.12].forEach((alphaDeg) => {
            const seed = new THREE.Vector3(
              Math.cos(phi) * Math.sin(alphaDeg) * 0.26,
              sep + Math.cos(alphaDeg) * 0.26,
              Math.sin(phi) * Math.sin(alphaDeg) * 0.26
            );
            const pts = H.traceFieldLine(evalDipole, seed, 1, 72, 0.095, 4.0, stopFn);
            if (pts.length > 4) {
              const slim = pts.filter((_, i) => i === 0 || i === pts.length - 1 || i % 2 === 0);
              loopGroup.add(H.makeTube(slim, 0.011, 0xfbbf24, 0.68));
              const mid = Math.floor(pts.length * 0.5);
              const tan = pts[Math.min(pts.length - 1, mid + 1)].clone().sub(pts[Math.max(0, mid - 1)]);
              if (tan.lengthSq() > 1e-6) {
                loopGroup.add(H.makeArrow(pts[mid], tan, 0.22, 0xfacc15, 0.015, 0.1, 0.04));
              }
              flowPaths.push(pts);
            }
          });
        }
        sceneGroup.add(loopGroup);

        // V=0 midplane translucent disc + rings
        const midDisc = new THREE.Mesh(
          new THREE.CircleGeometry(1.85, 36),
          new THREE.MeshBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.06, side: THREE.DoubleSide, depthWrite: false })
        );
        midDisc.rotation.x = Math.PI / 2;
        sceneGroup.add(midDisc, H.makeWireRing(1.85, 0x94a3b8, "y", 0.42));

        if (state.dipoleType === "electrico") {
          sceneGroup.add(H.makeLabPedestal(0.36, -sep - 0.18, -2.55));
          const pulseBeads = [];
          flowPaths.slice(0, Math.min(10, flowPaths.length)).forEach((pts, idx) => {
            const b = H.makeSphere(0.056, 0xfef08a, 0.96, 0.65, { segs: 10 });
            sceneGroup.add(b);
            pulseBeads.push({ mesh: b, pts, phase: (idx % 5) * 0.2 });
          });
          this._refs.pulseBeads = pulseBeads;

          const th = (state.thetaDeg * Math.PI) / 180;
          const r = state.rProbe;
          const rVis = Math.max(1.25, Math.min(2.75, r * 0.85));
          const p = new THREE.Vector3(rVis * Math.sin(th), rVis * Math.cos(th), 0);
          const er = p.clone().normalize();
          const eth = new THREE.Vector3(Math.cos(th), -Math.sin(th), 0);
          const eVec = er.multiplyScalar(2 * Math.cos(th)).add(eth.multiplyScalar(Math.sin(th))).normalize();
          const eMag = Math.sqrt(3 * Math.cos(th) ** 2 + 1) / Math.pow(r, 3);
          const arrowL = Math.min(1.45, Math.max(0.24, 3.2 * eMag));
          const rLine = new THREE.Line(
            new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), p]),
            new THREE.LineDashedMaterial({ color: 0x34d399, dashSize: 0.1, gapSize: 0.06 })
          );
          rLine.computeLineDistances();
          const probe = H.makeSphere(0.1, 0x34d399, 1, 0.6);
          probe.position.copy(p);
          sceneGroup.add(rLine, probe);
          sceneGroup.add(H.makeArrow(p, eVec, arrowL, H.fieldColorByMag(eMag * 2.4), 0.032, Math.min(0.2, arrowL * 0.42), 0.078));
          sceneGroup.add(H.makeLabel("E(r,θ)", p.clone().add(eVec.clone().multiplyScalar(arrowL + 0.22)), { color: "#6ee7b7", scale: 0.85 }));
        } else {
          const feedCol = new THREE.Mesh(
            new THREE.CylinderGeometry(0.065, 0.065, 0.18, 16),
            new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.8, roughness: 0.22 })
          );
          sceneGroup.add(feedCol, H.makeLabPedestal(0.4, -0.75, -2.55));
          const waveRings = [];
          for (let k = 0; k < 4; k++) {
            const wr = H.makeWireRing(1.0, 0x38bdf8, "y", 0.62);
            const ws = new THREE.Mesh(
              new THREE.TorusGeometry(1.0, 0.22, 16, 40),
              new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.25, transparent: true, opacity: 0.12, roughness: 0.25, depthWrite: false })
            );
            ws.rotation.x = Math.PI / 2;
            sceneGroup.add(wr, ws);
            waveRings.push({ ring: wr, shell: ws, phase: k / 4 });
          }
          this._refs = { qPos, qNeg, lblPos, lblNeg, loopGroup, sep, waveRings };
        }
      } else {
        const dir = Number(state.currentDir);
        const R = 0.95;
        const pts = [];
        for (let i = 0; i <= 64; i++) {
          const ang = (i / 64) * Math.PI * 2;
          pts.push(new THREE.Vector3(Math.cos(ang) * R, 0, Math.sin(ang) * R));
        }
        sceneGroup.add(H.makeTube(pts, 0.085, 0xd97706, 1.0, true), H.makeBenchBase(4.4, 4.4, -2.55));

        const beads = [];
        for (let i = 0; i < 6; i++) {
          const b = H.makeSphere(0.11, 0xfef08a, 1, 0.55);
          sceneGroup.add(b);
          beads.push({ mesh: b, phase: i / 6 });
        }
        this._refs.beads = beads;
        this._refs.dir = dir;
        this._refs.R = R;

        const azCountMag = H.scaleCount(3, 8);
        const magFluxBeads = [];
        for (let a = 0; a < azCountMag; a++) {
          const phi = (a / azCountMag) * Math.PI * 2;
          const loopPts = [];
          for (let i = 0; i <= 40; i++) {
            const ang = (i / 40) * Math.PI * 2;
            const cx = 0.92 + 0.62 * Math.cos(ang);
            const cy = -0.95 * Math.sin(ang) * dir;
            loopPts.push(new THREE.Vector3(Math.cos(phi) * cx, cy, Math.sin(phi) * cx));
          }
          sceneGroup.add(H.makeTube(loopPts, 0.02, 0x38bdf8, 0.72, true));
          if (a % 2 === 0) {
            const fb = H.makeSphere(0.05, 0x7dd3fc, 0.95, 0.65, { segs: 10 });
            sceneGroup.add(fb);
            magFluxBeads.push({ mesh: fb, pts: loopPts, phase: (a * 0.23) % 1 });
          }
        }
        this._refs.magFluxBeads = magFluxBeads;
        sceneGroup.add(H.makeArrow(new THREE.Vector3(0, -1.6 * dir, 0), new THREE.Vector3(0, dir, 0), 3.1, 0x38bdf8, 0.04, 0.26, 0.1));
        sceneGroup.add(H.makeLabel("N (Norte)", new THREE.Vector3(0.45, 2.05 * dir, 0), { color: "#fca5a5", scale: 0.9 }));
        sceneGroup.add(H.makeLabel("S (Sur)", new THREE.Vector3(0.45, -2.05 * dir, 0), { color: "#7dd3fc", scale: 0.9 }));

        const th = (state.thetaDeg * Math.PI) / 180;
        const r = state.rProbe;
        const rVis = Math.max(1.25, Math.min(2.75, r * 0.85));
        const p = new THREE.Vector3(rVis * Math.sin(th), rVis * Math.cos(th), 0);
        const er = p.clone().normalize();
        const eth = new THREE.Vector3(Math.cos(th), -Math.sin(th), 0);
        const bVec = er.multiplyScalar(2 * Math.cos(th) * dir).add(eth.multiplyScalar(Math.sin(th) * dir)).normalize();
        const bMag = Math.sqrt(3 * Math.cos(th) ** 2 + 1) / Math.pow(r, 3);
        const arrowL = Math.min(1.45, Math.max(0.24, 3.2 * bMag));
        const rLine = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), p]),
          new THREE.LineDashedMaterial({ color: 0x34d399, dashSize: 0.1, gapSize: 0.06 })
        );
        rLine.computeLineDistances();
        const probe = H.makeSphere(0.1, 0x34d399, 1, 0.6);
        probe.position.copy(p);
        sceneGroup.add(rLine, probe);
        sceneGroup.add(H.makeArrow(p, bVec, arrowL, H.fieldColorByMag(bMag * 2.4), 0.032, Math.min(0.2, arrowL * 0.42), 0.078));
        sceneGroup.add(H.makeLabel("B(r,θ)", p.clone().add(bVec.clone().multiplyScalar(arrowL + 0.22)), { color: "#6ee7b7", scale: 0.85 }));
      }
    },
    update(dt, t, state) {
      if (state.dipoleType === "electrico" && this._refs && this._refs.pulseBeads) {
        this._refs.pulseBeads.forEach((pb) => {
          const u = (t * 0.36 + pb.phase) % 1;
          const fIdx = u * (pb.pts.length - 1);
          const i0 = Math.floor(fIdx);
          pb.mesh.position.lerpVectors(pb.pts[i0], pb.pts[Math.min(pb.pts.length - 1, i0 + 1)], fIdx - i0);
          pb.mesh.material.opacity = Math.sin(u * Math.PI) * 0.96;
        });
      } else if (state.dipoleType === "oscilante" && this._refs && this._refs.qPos) {
        const wOsc = 2 * Math.PI * state.freqOsc;
        const s = Math.sin(t * wOsc);
        this._refs.qPos.position.y = this._refs.sep * s;
        this._refs.qNeg.position.y = -this._refs.sep * s;
        this._refs.lblPos.position.y = this._refs.sep * s;
        this._refs.lblNeg.position.y = -this._refs.sep * s;
        this._refs.loopGroup.rotation.z = s < 0 ? Math.PI : 0;
        const magScale = Math.max(0.02, Math.abs(s));
        this._refs.loopGroup.scale.setScalar(magScale);
        if (this._refs.waveRings) {
          this._refs.waveRings.forEach((wr) => {
            const u = (t * state.freqOsc * 0.55 + wr.phase) % 1;
            const sc = 0.7 + u * 3.1;
            wr.ring.scale.setScalar(sc);
            wr.ring.material.opacity = (1 - u) * 0.65;
            if (wr.shell) {
              wr.shell.scale.setScalar(sc);
              wr.shell.material.opacity = (1 - u) * 0.14;
            }
          });
        }
      } else if (state.dipoleType === "magnetico" && this._refs && this._refs.beads) {
        const dir = this._refs.dir;
        const R = this._refs.R;
        this._refs.beads.forEach((b) => {
          const ang = (b.phase + t * 0.35 * dir) * Math.PI * 2;
          b.mesh.position.set(Math.cos(ang) * R, 0, Math.sin(-ang) * R);
        });
        if (this._refs.magFluxBeads) {
          this._refs.magFluxBeads.forEach((fb) => {
            const u = (t * 0.32 + fb.phase) % 1;
            const fIdx = u * (fb.pts.length - 1);
            const i0 = Math.floor(fIdx);
            fb.mesh.position.lerpVectors(fb.pts[i0], fb.pts[Math.min(fb.pts.length - 1, i0 + 1)], fIdx - i0);
          });
        }
      }
    },
    drawPlot(canvas, state, t) {
      if (state.dipoleType === "oscilante") {
        const wOsc = 2 * Math.PI * state.freqOsc;
        const { ctx, T, toX, toY } = drawScopeBase(canvas, 0, 2, -1.1, 1.1, {
          title: `Momento Dipolar Oscilante p(t) · f = ${state.freqOsc.toFixed(2)} Hz (ω = ${wOsc.toFixed(1)} rad/s)`,
          xLabel: "t [s]",
          yLabel: "p / p₀"
        });
        ctx.strokeStyle = T.teal;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        for (let i = 0; i <= 120; i++) {
          const x = (2 * i) / 120;
          const y = Math.sin(wOsc * ((t || 0) + x));
          if (i === 0) ctx.moveTo(toX(x), toY(y));
          else ctx.lineTo(toX(x), toY(y));
        }
        ctx.stroke();
        const pNow = Math.sin((t || 0) * wOsc);
        ctx.fillStyle = T.amber;
        ctx.beginPath();
        ctx.arc(toX(0), toY(pNow), 5.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const scaleR = Math.pow(1.5 / state.rProbe, 3);
        const yMax = Math.max(2.2, Math.ceil(2.15 * scaleR * 10) / 10);
        const { ctx, T, toX, toY } = drawScopeBase(canvas, 0, 180, 0, yMax, {
          title: `Intensidad (1/r³)·√(3cos²θ+1) en r = ${state.rProbe.toFixed(1)} m`,
          xLabel: "θ [°]",
          yLabel: "|Campo| norm"
        });
        ctx.strokeStyle = T.teal;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        for (let d = 0; d <= 180; d += 3) {
          const rad = (d * Math.PI) / 180;
          const y = scaleR * Math.sqrt(3 * Math.cos(rad) ** 2 + 1);
          if (d === 0) ctx.moveTo(toX(d), toY(y));
          else ctx.lineTo(toX(d), toY(y));
        }
        ctx.stroke();
        const thR = (state.thetaDeg * Math.PI) / 180;
        const yNow = scaleR * Math.sqrt(3 * Math.cos(thR) ** 2 + 1);
        ctx.strokeStyle = T.muted;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(toX(state.thetaDeg), toY(0));
        ctx.lineTo(toX(state.thetaDeg), toY(yNow));
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = T.amber;
        ctx.beginPath();
        ctx.arc(toX(state.thetaDeg), toY(yNow), 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = "600 11.5px Inter, sans-serif";
        ctx.fillStyle = T.text;
        ctx.fillText(`${yNow.toFixed(2)}`, toX(state.thetaDeg) + 6, Math.max(toY(yMax * 0.94), toY(yNow) - 8));
      }
    },
    getReadout(state) {
      if (state.dipoleType === "oscilante") {
        return [
          { k: "Frecuencia osc.", v: `${state.freqOsc.toFixed(2)} Hz` },
          { k: "Radiación", v: "Líneas se desprenden como onda EM" }
        ];
      }
      const th = (state.thetaDeg * Math.PI) / 180;
      const mag = Math.sqrt(3 * Math.cos(th) ** 2 + 1) / Math.pow(state.rProbe, 3);
      return [
        { k: "Dependencia espacial", v: "1/r³ · √(3cos²θ + 1)" },
        { k: "Magnitud en sonda", v: `${mag.toFixed(3)} u.a.` }
      ];
    }
  };

  // ------------------------------------------------------------
  // 4. CABLE COAXIAL Y LEY DE AMPERE (2 Y 3 CAPAS)
  // ------------------------------------------------------------
  window.EMSim.modules.coaxial_ampere = {
    id: "coaxial_ampere",
    groupName: "Parcial 1",
    title: "Cable Coaxial y Ley de Ampere (2 y 3 Capas)",
    subtitle: "Conductor macizo vs. hueco, corrientes I₁/I₂/I₃ y sentido horario/antihorario de B(r)",
    camera: [5.4, 3.8, 6.2],
    state: {
      layers: "3",
      coreType: "macizo",
      rAmp: 1.7,
      i1: 2,
      i2: -5,
      i3: 3
    },
    controls: [
      {
        type: "segmented", key: "layers", label: "Capas conductoras", options: [
          { value: "2", text: "2 capas (a y b)" },
          { value: "3", text: "3 capas (a, b y c)" }
        ]
      },
      {
        type: "segmented", key: "coreType", label: "Conductor central (radio a)", options: [
          { value: "macizo", text: "Macizo (J unif.)" },
          { value: "hueco", text: "Hueco (sup.)" }
        ]
      },
      { type: "range", key: "rAmp", label: "Radio trayectoria Amperiana r", min: 0.25, max: 3.3, step: 0.05, unit: " a" },
      { type: "range", key: "i1", label: "Corriente I₁ (+ saliente / − entrante)", min: -5, max: 5, step: 1, unit: " A" },
      { type: "range", key: "i2", label: "Corriente I₂ en radio b", min: -8, max: 8, step: 1, unit: " A" },
      {
        type: "range", key: "i3", label: "Corriente I₃ en radio c", min: -8, max: 8, step: 1, unit: " A",
        visibleWhen: (s) => s.layers === "3"
      }
    ],
    formulaHtml: `
      <div><b>Ley de Ampere:</b> ∮ <b>B</b>·d<b>l</b> = μ₀ I<sub>enc</sub> &nbsp;⇒&nbsp; B(r) = μ₀ I<sub>enc</sub> / (2πr)</div>
      <div><b>Ojo:</b> si el centro es macizo y r &lt; a, I<sub>enc</sub> = I₁(r²/a²). Si es hueco, I<sub>enc</sub> = 0 para r &lt; a.</div>
    `,
    biblioHtml:
      "<b>Cátedra FEM (UHI):</b> Clases V–VI (Ley de Ampere y Cable Coaxial).<br/>" +
      "<b>Bibliografía:</b> Young &amp; Freedman (Sears-Zemansky), <i>Física Universitaria Vol. 2</i>, Cap. 28 · D. K. Cheng, <i>Fundamentos de Electromagnetismo</i>, Cap. 6.",
    examNote: "Error típico en parciales: olvidar que en conductor macizo B(r < a) crece linealmente con r, o equivocar el sentido horario/antihorario según el signo de I_neta.",
    _evalIenc(r, s) {
      const bRatio = 1.85 / 0.9;
      const cRatio = 2.65 / 0.9;
      if (r < 1) return s.coreType === "macizo" ? s.i1 * r * r : 0;
      if (r < bRatio) return s.i1;
      if (s.layers === "2" || r < cRatio) return s.i1 + s.i2;
      return s.i1 + s.i2 + s.i3;
    },
    build(sceneGroup, state) {
      H.clearGroup(sceneGroup);
      this._refs = {};
      const a = 0.9, b = 1.85, c = 2.65;
      const lenCore = 3.5, lenB = 2.9, lenC = 2.25;
      const topR = state.layers === "3" ? c : b;

      sceneGroup.add(H.makeBenchBase(topR * 2.2, 4.2, -(topR + 0.36)));
      const cradle = H.makeLabPedestal(0.48, -topR, -(topR + 0.36));
      sceneGroup.add(cradle);

      const isSolid = state.coreType === "macizo";
      const cuMat = new THREE.MeshStandardMaterial({
        color: 0xd97706, roughness: 0.24, metalness: 0.72,
        transparent: true, opacity: isSolid ? 0.56 : 0.78, side: THREE.DoubleSide, depthWrite: false
      });
      const coreOuter = new THREE.Mesh(new THREE.CylinderGeometry(a, a, lenCore, 32, 1, true), cuMat);
      coreOuter.rotation.x = Math.PI / 2;
      sceneGroup.add(coreOuter);
      if (isSolid) {
        [-lenCore / 2, lenCore / 2].forEach((zp) => {
          const cap = new THREE.Mesh(new THREE.CircleGeometry(a, 32), new THREE.MeshStandardMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.38, roughness: 0.28, metalness: 0.65, side: THREE.DoubleSide, depthWrite: false }));
          cap.position.z = zp;
          sceneGroup.add(cap);
        });
      } else {
        const aIn = a * 0.92;
        const bore = new THREE.Mesh(new THREE.CylinderGeometry(aIn, aIn, lenCore, 28, 1, true), new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.45, metalness: 0.55, side: THREE.DoubleSide }));
        bore.rotation.x = Math.PI / 2;
        sceneGroup.add(bore);
        [-lenCore / 2, lenCore / 2].forEach((zp) => {
          const wall = new THREE.Mesh(new THREE.RingGeometry(aIn, a, 32), new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.26, metalness: 0.72, side: THREE.DoubleSide }));
          wall.position.z = zp;
          sceneGroup.add(wall);
        });
      }
      sceneGroup.add(H.makeWireRing(a, 0xfbbf24, "z", 0.9).translateZ(lenCore / 2));
      sceneGroup.add(H.makeLabel(`a (I₁=${state.i1}A · ${isSolid ? "Macizo" : "Hueco"})`, new THREE.Vector3(0, a + 0.22, lenCore / 2 + 0.05), { color: "#fde68a", scale: 0.75 }));

      const dielB = new THREE.Mesh(
        new THREE.CylinderGeometry(b - 0.05, b - 0.05, lenB - 0.08, 32, 1, true),
        new THREE.MeshStandardMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.12, roughness: 0.14, metalness: 0.08, side: THREE.DoubleSide, depthWrite: false })
      );
      dielB.rotation.x = Math.PI / 2;
      dielB.position.z = (lenB - lenCore) * 0.25;
      const cylB = new THREE.Mesh(
        new THREE.CylinderGeometry(b, b, lenB, 36, 1, true),
        new THREE.MeshStandardMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.28, roughness: 0.3, metalness: 0.68, side: THREE.DoubleSide, depthWrite: false })
      );
      cylB.rotation.x = Math.PI / 2;
      cylB.position.z = dielB.position.z;
      const zFrontB = dielB.position.z + lenB / 2;
      sceneGroup.add(dielB, cylB);
      const bCap = new THREE.Mesh(new THREE.RingGeometry(b - 0.04, b + 0.02, 32), new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.28, metalness: 0.72, side: THREE.DoubleSide }));
      bCap.position.z = zFrontB;
      sceneGroup.add(bCap, H.makeWireRing(b, 0xcbd5e1, "z", 0.85).translateZ(zFrontB));
      sceneGroup.add(H.makeWireRing(b, 0x64748b, "z", 0.45).translateZ(dielB.position.z - lenB / 2));
      sceneGroup.add(H.makeLabel(`b (I₂=${state.i2}A)`, new THREE.Vector3(b * 0.82, b * 0.78, zFrontB), { color: "#e2e8f0", scale: 0.75 }));

      if (state.layers === "3") {
        const zCenterC = -0.5;
        const cylC = new THREE.Mesh(
          new THREE.CylinderGeometry(c, c, lenC, 40, 1, true),
          new THREE.MeshStandardMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.18, roughness: 0.26, metalness: 0.55, side: THREE.DoubleSide, depthWrite: false })
        );
        cylC.rotation.x = Math.PI / 2;
        cylC.position.z = zCenterC;
        const zFrontC = zCenterC + lenC / 2;
        const cCap = new THREE.Mesh(new THREE.RingGeometry(c - 0.04, c + 0.02, 36), new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.28, metalness: 0.65, side: THREE.DoubleSide }));
        cCap.position.z = zFrontC;
        sceneGroup.add(cylC, cCap);
        sceneGroup.add(H.makeWireRing(c, 0x38bdf8, "z", 0.85).translateZ(zFrontC));
        sceneGroup.add(H.makeWireRing(c, 0x0284c7, "z", 0.45).translateZ(zCenterC - lenC / 2));
        sceneGroup.add(H.makeLabel(`c (I₃=${state.i3}A)`, new THREE.Vector3(-c * 0.82, c * 0.78, zFrontC), { color: "#7dd3fc", scale: 0.75 }));
      }

      const wireBeads = [];
      const beadGeo = new THREE.SphereGeometry(0.06, 12, 10);
      const spawnBeads = (rad, curr, col, zLen, isVol = false) => {
        if (curr === 0) return;
        const dirZ = curr > 0 ? 1 : -1;
        const speed = 0.35 + 0.14 * Math.min(8, Math.abs(curr));
        if (isVol) {
          sceneGroup.add(H.makeArrow(new THREE.Vector3(0, 0, -dirZ * 1.15), new THREE.Vector3(0, 0, dirZ), 2.3, col, 0.032, 0.2, 0.08));
          [0.24, 0.52, 0.78].forEach((rf, ri) => {
            for (let k = 0; k < 4; k++) {
              const ang = (k / 4) * Math.PI * 2 + ri * 0.5;
              const m = new THREE.Mesh(beadGeo, new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.5 }));
              sceneGroup.add(m);
              wireBeads.push({ mesh: m, x: Math.cos(ang) * a * rf, y: Math.sin(ang) * a * rf, zLen, zOff: 0, dirZ, speed, phase: (k + ri * 0.3) / 4 });
            }
          });
        } else {
          const zShift = rad === b ? -0.15 : (rad === c ? -0.5 : 0);
          [-rad, rad].forEach((rx) => sceneGroup.add(H.makeArrow(new THREE.Vector3(rx, 0, zShift - dirZ * 0.85), new THREE.Vector3(0, 0, dirZ), 1.7, col, 0.03, 0.18, 0.075)));
          const n = 6;
          for (let k = 0; k < n; k++) {
            const ang = (k / n) * Math.PI * 2;
            const m = new THREE.Mesh(beadGeo, new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.5 }));
            sceneGroup.add(m);
            wireBeads.push({ mesh: m, x: Math.cos(ang) * rad, y: Math.sin(ang) * rad, zLen, zOff: zShift, dirZ, speed, phase: k / n });
          }
        }
      };
      spawnBeads(a * 0.86, state.i1, 0xfbbf24, lenCore, isSolid);
      spawnBeads(b, state.i2, 0xe2e8f0, lenB, false);
      if (state.layers === "3") spawnBeads(c, state.i3, 0x38bdf8, lenC, false);

      // Glowing Amperian torus + enclosed disc + radius callout r
      const zAmp = lenCore / 2 + 0.34;
      const rVal = state.rAmp * a;
      const iEnc = this._evalIenc(state.rAmp, state);
      sceneGroup.add(H.makeWireRing(a, 0xfbbf24, "z", 0.24).translateZ(zAmp));
      sceneGroup.add(H.makeWireRing(b, 0x94a3b8, "z", 0.24).translateZ(zAmp));
      if (state.layers === "3") sceneGroup.add(H.makeWireRing(c, 0x38bdf8, "z", 0.24).translateZ(zAmp));

      const ampGroup = new THREE.Group();
      ampGroup.position.z = zAmp;
      const ampTorus = new THREE.Mesh(
        new THREE.TorusGeometry(rVal, 0.025, 12, 48),
        new THREE.MeshStandardMaterial({ color: 0x34d399, emissive: 0x10b981, emissiveIntensity: 0.45 })
      );
      const ampDisc = new THREE.Mesh(
        new THREE.CircleGeometry(rVal, 36),
        new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.08, side: THREE.DoubleSide, depthWrite: false })
      );
      ampGroup.add(ampTorus, ampDisc, H.makeArrow(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.7, -0.7, 0), rVal, 0x6ee7b7, 0.015, 0.1, 0.04));
      ampGroup.add(H.makeLabel(`r=${state.rAmp.toFixed(1)}a`, new THREE.Vector3(rVal * 0.72, -rVal * 0.72, 0.12), { color: "#6ee7b7", scale: 0.74 }));
      const ampSpin = new THREE.Group();
      ampGroup.add(ampSpin);

      if (Math.abs(iEnc) > 0.02) {
        const sense = iEnc > 0 ? 1 : -1;
        const bCount = H.scaleCount(4, 9);
        const bLen = Math.min(0.95, Math.max(0.22, rVal * 1.15), Math.max(0.24, 0.34 + 0.13 * (Math.abs(iEnc) / state.rAmp)));
        for (let k = 0; k < bCount; k++) {
          const ang = (k / bCount) * Math.PI * 2;
          const pos = new THREE.Vector3(Math.cos(ang) * rVal, Math.sin(ang) * rVal, 0);
          const tan = new THREE.Vector3(-Math.sin(ang) * sense, Math.cos(ang) * sense, 0);
          ampSpin.add(H.makeArrow(pos, tan, bLen, 0x38bdf8, 0.03, 0.17, 0.075));
        }
        this._refs = { ampSpin, sense, bMag: Math.abs(iEnc) / rVal, wireBeads };
      } else {
        this._refs = { wireBeads };
      }
      sceneGroup.add(ampGroup);
    },
    update(dt) {
      if (this._refs && this._refs.wireBeads) {
        this._refs.wireBeads.forEach((b) => {
          b.phase = (b.phase + dt * b.speed * 0.4) % 1;
          const z = b.zOff + ((b.dirZ > 0 ? b.phase : 1 - b.phase) - 0.5) * b.zLen;
          b.mesh.position.set(b.x, b.y, z);
        });
      }
      if (this._refs && this._refs.ampSpin && this._refs.sense) {
        this._refs.ampSpin.rotation.z += dt * 1.15 * this._refs.sense * Math.min(2.2, 0.5 + this._refs.bMag * 0.25);
      }
    },
    drawPlot(canvas, state) {
      const bRatio = 1.85 / 0.9;
      const cRatio = 2.65 / 0.9;
      let peakB = Math.max(5.0, Math.abs(state.i1), Math.abs(state.i1 + state.i2) / bRatio);
      if (state.layers === "3") peakB = Math.max(peakB, Math.abs(state.i1 + state.i2 + state.i3) / cRatio);
      const yMax = Math.ceil(peakB * 1.15);
      const { ctx, T, toX, toY } = drawScopeBase(canvas, 0.1, 3.5, 0, yMax, {
        title: "Magnitud B(r) = μ₀|I_enc|/(2πr) a lo largo de r/a",
        xLabel: "r / a",
        yLabel: "|B| norm"
      });
      [
        { r: 1.0, lbl: "a" },
        { r: bRatio, lbl: "b" },
        ...(state.layers === "3" ? [{ r: cRatio, lbl: "c" }] : [])
      ].forEach((m) => {
        ctx.strokeStyle = T.muted;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(toX(m.r), toY(0));
        ctx.lineTo(toX(m.r), toY(yMax));
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = T.muted;
        ctx.font = "600 11px Inter, sans-serif";
        ctx.fillText(m.lbl, toX(m.r) + 4, toY(yMax * 0.94));
      });

      const rSegs = [
        [0.1, 0.996],
        [1.004, bRatio - 0.004],
        ...(state.layers === "3" ? [[bRatio + 0.004, cRatio - 0.004], [cRatio + 0.004, 3.45]] : [[bRatio + 0.004, 3.45]])
      ];
      ctx.strokeStyle = T.teal;
      ctx.lineWidth = 2.8;
      rSegs.forEach(([r0, r1]) => {
        ctx.beginPath();
        for (let i = 0; i <= 40; i++) {
          const r = r0 + ((r1 - r0) * i) / 40;
          const b = Math.min(yMax * 0.98, Math.abs(this._evalIenc(r, state)) / r);
          if (i === 0) ctx.moveTo(toX(r), toY(b));
          else ctx.lineTo(toX(r), toY(b));
        }
        ctx.stroke();
      });

      const bNow = Math.min(yMax * 0.98, Math.abs(this._evalIenc(state.rAmp, state)) / state.rAmp);
      ctx.fillStyle = T.amber;
      ctx.beginPath();
      ctx.arc(toX(state.rAmp), toY(bNow), 5.5, 0, Math.PI * 2);
      ctx.fill();
    },
    getReadout(state) {
      const r = state.rAmp;
      const bRatio = 1.85 / 0.9;
      const cRatio = 2.65 / 0.9;
      const zone = r < 1 ? "r < a" : (r < bRatio ? "a < r < b" : (state.layers === "2" || r < cRatio ? (state.layers === "2" ? "r > b" : "b < r < c") : "r > c"));
      const iEnc = this._evalIenc(r, state);
      const senseTxt = Math.abs(iEnc) < 0.02 ? "B = 0 (sin sentido)" : (iEnc > 0 ? "Antihorario (I_enc ⊙)" : "Horario (I_enc ⊗)");
      const bVal = (20 * Math.abs(iEnc) / r).toFixed(1);
      return [
        { k: "Región Amperiana", v: zone },
        { k: "Corriente encerrada I_enc", v: `${iEnc.toFixed(2)} A` },
        { k: "Sentido de B", v: senseTxt },
        { k: "Campo B(r) (ref. a=1 cm)", v: `${bVal} μT` }
      ];
    }
  };

  // ------------------------------------------------------------
  // 5. INDUCCIÓN FARADAY-LENZ Y TRANSFORMADOR
  // ------------------------------------------------------------
  window.EMSim.modules.faraday_lenz_tx = {
    id: "faraday_lenz_tx",
    groupName: "Parcial 1 / Parcial 2",
    title: "Inducción Faraday-Lenz y Transformador",
    subtitle: "Barra móvil (flujo Φ creciente/decreciente y formación de FEM = B·L·v) · Bobina CA · Transformador",
    camera: [5.5, 4.4, 6.2],
    state: {
      mode: "barra",
      barMotion: "auto", // auto | ciclo | manual
      bDir: 1, // +1 saliente (parcial ej 4) | -1 entrante
      vDir: 1,
      barPos: 2.4,
      bMag: 2.0,
      barLen: 0.8,
      barVel: 20,
      barRes: 3.0,
      freq: 1.0,
      txWave: "ca",
      nRatio: 2.5
    },
    controls: [
      {
        type: "segmented", key: "mode", label: "Dispositivo", options: [
          { value: "barra", text: "Barra móvil" },
          { value: "bobina", text: "Bobina CA" },
          { value: "trafo", text: "Transformador" }
        ]
      },
      {
        type: "segmented", key: "barMotion", label: "Movimiento de la barra",
        visibleWhen: (s) => s.mode === "barra",
        options: [
          { value: "auto", text: "Avance v cte" },
          { value: "ciclo", text: "Vaivén (↑↓ Φ)" },
          { value: "manual", text: "Manual x" }
        ]
      },
      {
        type: "segmented", key: "bDir", label: "Sentido campo magnético B",
        visibleWhen: (s) => s.mode === "barra",
        options: [
          { value: 1, text: "Saliente (⊙)" },
          { value: -1, text: "Entrante (⊗)" }
        ]
      },
      {
        type: "segmented", key: "vDir", label: "Sentido velocidad v",
        visibleWhen: (s) => s.mode === "barra" && s.barMotion === "auto",
        options: [
          { value: 1, text: "Derecha (↑ área)" },
          { value: -1, text: "Izquierda (↓ área)" }
        ]
      },
      {
        type: "range", key: "barPos", label: "Posición manual x de la barra", min: 0.3, max: 4.5, step: 0.1, unit: " m",
        visibleWhen: (s) => s.mode === "barra" && s.barMotion === "manual"
      },
      {
        type: "range", key: "bMag", label: "Intensidad Campo B", min: 0.5, max: 4.0, step: 0.25, unit: " T",
        visibleWhen: (s) => s.mode === "barra" || s.mode === "bobina"
      },
      {
        type: "range", key: "barLen", label: "Longitud barra L", min: 0.4, max: 1.4, step: 0.1, unit: " m",
        visibleWhen: (s) => s.mode === "barra"
      },
      {
        type: "range", key: "barVel", label: "Velocidad barra v", min: 2, max: 30, step: 2, unit: " m/s",
        visibleWhen: (s) => s.mode === "barra" && s.barMotion !== "manual"
      },
      {
        type: "range", key: "barRes", label: "Resistencia circuito R", min: 1.0, max: 10.0, step: 0.5, unit: " Ω",
        visibleWhen: (s) => s.mode === "barra"
      },
      {
        type: "range", key: "freq", label: "Frecuencia f (ω = 2πf)", min: 0.25, max: 2.5, step: 0.25, unit: " Hz",
        visibleWhen: (s) => s.mode === "bobina" || (s.mode === "trafo" && s.txWave === "ca")
      },
      {
        type: "segmented", key: "txWave", label: "Alimentación primaria",
        visibleWhen: (s) => s.mode === "trafo",
        options: [
          { value: "ca", text: "Alterna CA" },
          { value: "cc", text: "Continua CC (10V)" }
        ]
      },
      {
        type: "range", key: "nRatio", label: "Relación N₂ / N₁", min: 0.5, max: 4.0, step: 0.5, unit: "×",
        visibleWhen: (s) => s.mode === "trafo"
      }
    ],
    formulaHtml: `
      <div><b>Formación de la FEM en barra:</b> F<sub>mag</sub> = q(<b>v</b> × <b>B</b>) separa cargas (+ / −) en los extremos ⇒ <b>|FEM| = B·L·v</b></div>
      <div><b>Ley de Faraday-Lenz:</b> FEM = −dΦ<sub>B</sub>/dt = −B·L·(dx/dt) &nbsp;|&nbsp; <b>Corriente:</b> I = |FEM| / R</div>
      <div><b>Transformador:</b> V<sub>out</sub> = V<sub>in</sub>·(N₂/N₁) solo si dΦ/dt ≠ 0 (en CC → V<sub>out</sub> = 0 V)</div>
    `,
    biblioHtml:
      "<b>Cátedra FEM (UHI):</b> Clases VI y VIII (Ley de Faraday-Lenz, FEM de movimiento y Transformadores).<br/>" +
      "<b>Bibliografía:</b> Young &amp; Freedman (Sears-Zemansky), <i>Física Universitaria Vol. 2</i>, Caps. 29–30 · D. K. Cheng, Cap. 7.",
    examNote: "Parcial 1 (ej. barra): L = 0,8 m, v = 20 m/s, B = 2 T saliente, R = 3 Ω → FEM = 32 V e I = 10,67 A. Al crecer el área hacia la derecha aumenta el flujo saliente, por Lenz B_inducido entra al plano ⇒ corriente horaria.",
    build(sceneGroup, state) {
      H.clearGroup(sceneGroup);
      this._refs = {};

      if (state.mode === "barra") {
        const halfW = Math.max(0.7, Math.min(1.65, 1.35 * state.barLen));
        sceneGroup.add(H.makeBenchBase(5.8, halfW * 2.5, -0.58));
        const railMat = new THREE.MeshStandardMaterial({ color: 0xb0bac6, metalness: 0.78, roughness: 0.24 });
        const topRail = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 5.2, 16), railMat);
        topRail.rotation.z = Math.PI / 2;
        topRail.position.set(0, 0, -halfW);
        const botRail = topRail.clone();
        botRail.position.set(0, 0, halfW);
        const leftWire = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, halfW * 2, 14), railMat);
        leftWire.rotation.x = Math.PI / 2;
        leftWire.position.set(-2.55, 0, 0);

        [[-2.45, -halfW], [2.45, -halfW], [-2.45, halfW], [2.45, halfW]].forEach(([sx, sz]) => {
          const st = H.makeLabPedestal(0.24, -0.04, -0.58);
          st.position.set(sx, 0, sz);
          sceneGroup.add(st);
          if (sx > 0) {
            const stop = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, 0.22), new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6 }));
            stop.position.set(2.58, 0, sz);
            sceneGroup.add(stop);
          }
        });

        const leftR = H.makeResistor(0.72, 0.11, "z");
        leftR.position.set(-2.55, 0, -halfW * 0.22);
        const bulbSocket = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.12, 16), new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.78 }));
        bulbSocket.position.set(-2.55, 0.05, halfW * 0.45);
        const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xf59e0b, emissiveIntensity: 0.25, roughness: 0.18, metalness: 0.1 });
        const femBulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 18, 14), bulbMat);
        femBulb.position.set(-2.55, 0.2, halfW * 0.45);
        sceneGroup.add(topRail, botRail, leftWire, leftR, bulbSocket, femBulb);
        sceneGroup.add(H.makeLabel(`R = ${state.barRes.toFixed(1)} Ω`, new THREE.Vector3(-3.08, 0.42, -halfW * 0.22), { color: "#fde68a", scale: 0.84 }));

        const barGrp = new THREE.Group();
        const barMesh = new THREE.Mesh(
          new THREE.CylinderGeometry(0.082, 0.082, halfW * 2 + 0.36, 20),
          new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.82, roughness: 0.18 })
        );
        barMesh.rotation.x = Math.PI / 2;
        barGrp.add(barMesh);
        [-halfW, halfW].forEach((cz) => {
          const shoe = new THREE.Mesh(
            new THREE.BoxGeometry(0.22, 0.16, 0.22),
            new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.78, roughness: 0.22 })
          );
          shoe.position.set(0, 0, cz);
          barGrp.add(shoe);
        });

        const poleTop = H.makeSphere(0.13, 0xf87171, 0.96, 0.42);
        poleTop.position.set(0, 0.16, -halfW);
        const poleBot = H.makeSphere(0.13, 0x38bdf8, 0.96, 0.42);
        poleBot.position.set(0, 0.16, halfW);
        barGrp.add(poleTop, poleBot);

        const lblTopSign = H.makeLabel("+", new THREE.Vector3(0.26, 0.36, -halfW), { color: "#fca5a5", scale: 0.9 });
        const lblBotSign = H.makeLabel("−", new THREE.Vector3(0.26, 0.36, halfW), { color: "#7dd3fc", scale: 0.9 });
        barGrp.add(lblTopSign, lblBotSign);

        // Offset vArrow and fLenzArrow in Z so they never overlap along X!
        const vArrow = H.makeArrow(new THREE.Vector3(0, 0.3, -0.35), new THREE.Vector3(1, 0, 0), 0.9, 0x34d399, 0.036, 0.2, 0.08);
        const fLenzArrow = H.makeArrow(new THREE.Vector3(0, 0.3, 0.35), new THREE.Vector3(-1, 0, 0), 0.75, 0xf87171, 0.034, 0.18, 0.075);
        barGrp.add(vArrow, fLenzArrow);
        barGrp.add(H.makeLabel("v", new THREE.Vector3(0, 0.58, -0.35), { color: "#6ee7b7", scale: 0.72 }));
        barGrp.add(H.makeLabel("F_Lenz", new THREE.Vector3(0, 0.58, 0.38), { color: "#fca5a5", scale: 0.72 }));
        barGrp.add(H.makeLabel(`L = ${state.barLen.toFixed(1)} m`, new THREE.Vector3(0.45, 0.1, halfW + 0.48), { color: "#e5e7eb", scale: 0.8 }));
        sceneGroup.add(barGrp);

        const fluxPlane = new THREE.Mesh(
          new THREE.PlaneGeometry(1, halfW * 2),
          new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false })
        );
        fluxPlane.rotation.x = -Math.PI / 2;
        const borderPts = [
          new THREE.Vector3(-0.5, 0.01, -halfW),
          new THREE.Vector3(0.5, 0.01, -halfW),
          new THREE.Vector3(0.5, 0.01, halfW),
          new THREE.Vector3(-0.5, 0.01, halfW)
        ];
        const fluxBorder = new THREE.LineLoop(
          new THREE.BufferGeometry().setFromPoints(borderPts),
          new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.7 })
        );
        sceneGroup.add(fluxPlane, fluxBorder);

        const bD = Number(state.bDir);
        const bLen = 0.85 + 0.28 * state.bMag;
        for (let ix = -2.1; ix <= 2.11; ix += 1.05) {
          for (let iz = -halfW * 0.62; iz <= halfW * 0.62 + 0.01; iz += Math.max(0.5, halfW * 0.62)) {
            sceneGroup.add(H.makeArrow(new THREE.Vector3(ix, -bD * bLen * 0.5, iz), new THREE.Vector3(0, bD, 0), bLen, 0x60a5fa, 0.022, 0.15, 0.06));
          }
        }
        sceneGroup.add(H.makeLabel(bD > 0 ? `B = ${state.bMag.toFixed(1)} T saliente (⊙)` : `B = ${state.bMag.toFixed(1)} T entrante (⊗)`, new THREE.Vector3(0, 1.42, -halfW - 0.35), { color: "#93c5fd", scale: 0.85 }));

        const bIndArrow = H.makeArrow(new THREE.Vector3(-0.9, -0.5, 0), new THREE.Vector3(0, 1, 0), 1.05, 0x34d399, 0.04, 0.22, 0.09);
        sceneGroup.add(bIndArrow);
        const lblBind = H.makeLabel("B_ind (Lenz)", new THREE.Vector3(-0.9, 1.05, 0), { color: "#6ee7b7", scale: 0.8 });
        sceneGroup.add(lblBind);

        const currBeads = [];
        for (let i = 0; i < 8; i++) {
          const cb = H.makeSphere(0.075, 0xfbbf24, 0.96, 0.45);
          sceneGroup.add(cb);
          currBeads.push({ mesh: cb, phase: i / 8 });
        }

        const initX = state.barMotion === "manual" ? -2.55 + state.barPos : (state.vDir > 0 ? -1.4 : 1.8);
        this._refs = {
          barGrp, vArrow, fLenzArrow, poleTop, poleBot, lblTopSign, lblBotSign,
          fluxPlane, fluxBorder, femBulb, bIndArrow, lblBind, currBeads, halfW,
          xPos: initX, prevX: initX, instVelSign: state.barMotion === "auto" ? Number(state.vDir) : 0
        };
      } else if (state.mode === "bobina") {
        // Stator bench base + properly facing N/S beveled stator poles + bearing pedestals
        sceneGroup.add(H.makeBenchBase(6.6, 4.8, -1.88));
        const pNMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.3, metalness: 0.45 });
        const pSMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.3, metalness: 0.45 });
        [-1, 1].forEach((sSign) => {
          const isN = sSign < 0;
          const pole = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.9, 2.0), isN ? pNMat : pSMat);
          pole.position.set(sSign * 2.75, 0, 0);
          H.addEdges(pole, isN ? 0xf87171 : 0x60a5fa, 0.55);
          // Machined beveled top/bottom pole lips framing the rotor gap
          [-0.78, 0.78].forEach((ly) => {
            const lip = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 2.0), isN ? pNMat : pSMat);
            lip.position.set(sSign * 2.24, ly, 0);
            sceneGroup.add(lip);
          });
          const pPed = H.makeLabPedestal(0.36, -0.95, -1.88);
          pPed.position.x = sSign * 2.75;
          sceneGroup.add(pole, pPed);
        });
        sceneGroup.add(H.makeLabel("N", new THREE.Vector3(-2.75, 1.32, 0), { color: "#fca5a5", scale: 0.9 }));
        sceneGroup.add(H.makeLabel("S", new THREE.Vector3(2.75, 1.32, 0), { color: "#93c5fd", scale: 0.9 }));

        const bCount = Math.max(2, Math.round(state.bMag * 1.5));
        for (let i = 0; i < bCount; i++) {
          const iy = -0.65 + (i / Math.max(1, bCount - 1)) * 1.3;
          sceneGroup.add(H.makeArrow(new THREE.Vector3(-2.05, iy, -0.35), new THREE.Vector3(1, 0, 0), 4.1, 0x38bdf8, 0.018, 0.16, 0.055));
        }

        // Front & rear bearing stands supporting rotor Z shaft
        [-1.3, 1.1].forEach((bz) => {
          const brk = H.makeLabPedestal(0.24, -0.1, -1.88);
          brk.position.z = bz;
          sceneGroup.add(brk);
        });

        const coilGrp = new THREE.Group();
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 3.2, 16), new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.2 }));
        shaft.rotation.x = Math.PI / 2;
        shaft.position.z = 0.25;
        coilGrp.add(shaft);
        const loopPts = [
          new THREE.Vector3(0, -1.05, -0.95),
          new THREE.Vector3(0, 1.05, -0.95),
          new THREE.Vector3(0, 1.05, 0.95),
          new THREE.Vector3(0, -1.05, 0.95),
          new THREE.Vector3(0, -1.05, -0.95)
        ];
        coilGrp.add(H.makeTube(loopPts, 0.055, 0xfbbf24, 1.0, false, { metalness: 0.72, roughness: 0.22 }));
        coilGrp.add(H.makeTube(loopPts.map((p) => new THREE.Vector3(p.x + 0.07, p.y * 0.93, p.z * 0.93)), 0.045, 0xd97706, 1.0, false, { metalness: 0.72, roughness: 0.22 }));
        coilGrp.add(H.makeArrow(new THREE.Vector3(0, 0, 0), new THREE.Vector3(1, 0, 0), 1.35, 0x34d399, 0.032, 0.2, 0.08));
        coilGrp.add(H.makeLabel("n̂", new THREE.Vector3(1.52, 0, 0), { color: "#6ee7b7", scale: 0.85 }));

        const ringMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.86, roughness: 0.18 });
        [1.35, 1.62].forEach((rz) => {
          const sr = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.045, 12, 28), ringMat);
          sr.position.z = rz;
          coilGrp.add(sr);
        });
        const bobBeads = [];
        for (let k = 0; k < 8; k++) {
          const m = H.makeSphere(0.065, 0x34d399, 0.95, 0.5);
          coilGrp.add(m);
          bobBeads.push({ mesh: m, phase: k / 8 });
        }
        sceneGroup.add(coilGrp);

        const brushMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.4, roughness: 0.5 });
        [1.35, 1.62].forEach((bz, bi) => {
          const br = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.12), brushMat);
          br.position.set(bi === 0 ? -0.22 : 0.22, -0.02, bz);
          const lead = H.makeTube(
            [new THREE.Vector3(br.position.x, -0.02, bz), new THREE.Vector3(br.position.x, -1.52, bz), new THREE.Vector3(bi === 0 ? -0.35 : 0.35, -1.52, 2.2)],
            0.03, 0xd97706, 1.0, false
          );
          sceneGroup.add(br, lead);
        });
        const extRes = H.makeResistor(0.55, 0.08, "x");
        extRes.position.set(0, -1.52, 2.2);
        const bSock = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.12, 16), new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.78 }));
        bSock.position.set(0, -1.5, 2.48);
        const extBulbMat = new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xf59e0b, emissiveIntensity: 0.2, roughness: 0.18 });
        const extBulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 18, 14), extBulbMat);
        extBulb.position.set(0, -1.34, 2.48);
        sceneGroup.add(extRes, bSock, extBulb);
        sceneGroup.add(H.makeLabel("Anillos rozantes + carga FEM(t)", new THREE.Vector3(0, -1.98, 2.15), { color: "#fde68a", scale: 0.78 }));

        this._refs = { coilGrp, bobBeads, extBulb, loopPts };
      } else {
        sceneGroup.add(H.makeBenchBase(7.0, 2.2, -1.78));
        const slabMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.76, roughness: 0.28 });
        for (let sl = -2; sl <= 2; sl++) {
          const zOff = sl * 0.11;
          const slabL = new THREE.Mesh(new THREE.BoxGeometry(0.55, 2.6, 0.095), slabMat);
          slabL.position.set(-1.35, 0, zOff);
          const slabR = slabL.clone();
          slabR.position.x = 1.35;
          const slabT = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.5, 0.095), slabMat);
          slabT.position.set(0, 1.05, zOff);
          const slabB = slabT.clone();
          slabB.position.y = -1.05;
          sceneGroup.add(slabL, slabR, slabT, slabB);
        }
        [-1.35, 1.35].forEach((px) => {
          const clamp = H.makeLabPedestal(0.32, -1.3, -1.78);
          clamp.position.x = px;
          sceneGroup.add(clamp);
        });
        const bobMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.2 });
        [-1.35, 1.35].forEach((bx) => {
          [0.78, -0.78].forEach((by) => {
            const flange = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.06, 0.95), bobMat);
            flange.position.set(bx, by, 0);
            sceneGroup.add(flange);
          });
        });

        const prim = H.makeCoil(0.52, 1.5, 8, 0.042, 0xfbbf24, "y");
        prim.position.x = -1.35;
        const secTurns = Math.max(4, Math.round(8 * state.nRatio));
        const sec = H.makeCoil(0.52, 1.5, secTurns, 0.042, 0x34d399, "y");
        sec.position.x = 1.35;
        sceneGroup.add(prim, sec);

        const srcBox = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 0.55), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.45 }));
        srcBox.position.set(-2.9, 0, 0);
        H.addEdges(srcBox, 0x64748b, 0.65);
        const srcPed = H.makeLabPedestal(0.28, -0.35, -1.78);
        srcPed.position.x = -2.9;
        const srcLed = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 12), new THREE.MeshStandardMaterial({ color: state.txWave === "ca" ? 0x38bdf8 : 0xfbbf24, emissive: state.txWave === "ca" ? 0x0284c7 : 0xd97706, emissiveIntensity: 0.8 }));
        srcLed.position.set(-2.9, 0.36, 0.16);
        const pPts1 = [new THREE.Vector3(-1.85, 0.72, 0), new THREE.Vector3(-2.9, 0.72, 0), new THREE.Vector3(-2.9, 0.34, 0)];
        const pPts2 = [new THREE.Vector3(-2.9, -0.34, 0), new THREE.Vector3(-2.9, -0.72, 0), new THREE.Vector3(-1.85, -0.72, 0)];
        const wP1 = H.makeTube(pPts1, 0.032, 0xfbbf24);
        const wP2 = H.makeTube(pPts2, 0.032, 0xfbbf24);

        const loadSock = H.makeLabPedestal(0.26, -0.22, -1.78);
        loadSock.position.x = 2.95;
        const loadBulbMat = new THREE.MeshStandardMaterial({ color: state.txWave === "ca" ? 0xfef08a : 0x475569, emissive: 0xf59e0b, emissiveIntensity: state.txWave === "ca" ? 0.6 : 0.0, roughness: 0.2 });
        const loadBulb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 20, 16), loadBulbMat);
        loadBulb.position.set(2.95, 0, 0);
        const sPts1 = [new THREE.Vector3(1.85, 0.72, 0), new THREE.Vector3(2.95, 0.72, 0), new THREE.Vector3(2.95, 0.24, 0)];
        const sPts2 = [new THREE.Vector3(2.95, -0.24, 0), new THREE.Vector3(2.95, -0.72, 0), new THREE.Vector3(1.85, -0.72, 0)];
        const wS1 = H.makeTube(sPts1, 0.032, 0x34d399);
        const wS2 = H.makeTube(sPts2, 0.032, 0x34d399);
        sceneGroup.add(srcBox, srcPed, srcLed, wP1, wP2, loadSock, loadBulb, wS1, wS2);

        sceneGroup.add(H.makeLabel(state.txWave === "ca" ? "Fuente CA" : "Batería CC", new THREE.Vector3(-2.9, -0.95, 0.25), { color: "#fde68a", scale: 0.76 }));
        sceneGroup.add(H.makeLabel("N₁ (Primario)", new THREE.Vector3(-1.35, -1.52, 0.35), { color: "#fde68a", scale: 0.8 }));
        sceneGroup.add(H.makeLabel(`N₂ = ${state.nRatio.toFixed(1)}·N₁`, new THREE.Vector3(1.35, -1.52, 0.35), { color: "#6ee7b7", scale: 0.8 }));

        const fluxArrows = [
          H.makeArrow(new THREE.Vector3(-0.6, 1.05, 0.36), new THREE.Vector3(1, 0, 0), 1.2, 0x38bdf8, 0.035, 0.2, 0.08),
          H.makeArrow(new THREE.Vector3(0.6, -1.05, 0.36), new THREE.Vector3(-1, 0, 0), 1.2, 0x38bdf8, 0.035, 0.2, 0.08)
        ];
        fluxArrows.forEach((a) => sceneGroup.add(a));

        const coreBeads = [];
        for (let k = 0; k < 10; k++) {
          const mb = H.makeSphere(0.065, 0x38bdf8, 0.92, 0.55);
          sceneGroup.add(mb);
          coreBeads.push({ mesh: mb, phase: k / 10 });
        }
        const leadBeads = [];
        [0, 0.5].forEach((ph) => {
          const bp = H.makeSphere(0.058, 0xfbbf24, 0.96, 0.6, { segs: 10 });
          const bs = H.makeSphere(0.058, 0x34d399, 0.96, 0.6, { segs: 10 });
          sceneGroup.add(bp, bs);
          leadBeads.push({ mesh: bp, pts: pPts1, kind: "prim", phase: ph });
          leadBeads.push({ mesh: bs, pts: sPts1, kind: "sec", phase: ph });
        });
        sceneGroup.add(H.makeLabel(state.txWave === "ca" ? `V_out = ${(state.nRatio * 10).toFixed(0)}·sen(ωt)` : "V_out = 0 V (dΦ/dt = 0)", new THREE.Vector3(2.2, 1.7, 0), { color: state.txWave === "ca" ? "#6ee7b7" : "#fca5a5", scale: 0.88 }));
        this._refs = { fluxArrows, coreBeads, leadBeads, loadBulb };
      }
    },
    update(dt, t, state) {
      if (state.mode === "barra" && this._refs.barGrp) {
        const r = this._refs;
        let x = r.xPos;
        let vCur = 0;

        if (state.barMotion === "auto") {
          const vD = Number(state.vDir);
          const speedVis = (state.barVel / 14) * 1.1;
          x += vD * speedVis * dt;
          if (vD > 0 && x > 2.25) x = -1.7;
          if (vD < 0 && x < -1.8) x = 2.25;
          r.xPos = x;
          vCur = vD * state.barVel;
        } else if (state.barMotion === "ciclo") {
          const w = 0.8 + (state.barVel / 20) * 0.9;
          x = 0.2 + 1.85 * Math.sin(t * w);
          r.xPos = x;
          vCur = state.barVel * Math.cos(t * w);
        } else {
          x = -2.55 + state.barPos;
          r.xPos = x;
          vCur = 0;
        }

        r.instVel = vCur;
        r.barGrp.position.x = x;
        const wBox = Math.max(0.25, x - -2.55);
        r.fluxPlane.scale.x = wBox;
        r.fluxPlane.position.x = -2.55 + wBox / 2;
        r.fluxPlane.material.opacity = state.barMotion === "manual"
          ? (0.1 + 0.14 * (wBox / 4.8) + 0.03 * Math.sin(t * 3.0))
          : (0.08 + 0.18 * (wBox / 4.8));
        if (r.fluxBorder) {
          r.fluxBorder.scale.x = wBox;
          r.fluxBorder.position.x = -2.55 + wBox / 2;
        }

        const bD = Number(state.bDir);
        const vSgn = Math.abs(vCur) > 0.4 ? (vCur > 0 ? 1 : -1) : 0;
        const lenzDir = bD * (-vSgn);

        if (r.femBulb) {
          const femRatio = Math.min(1.5, Math.abs(vCur * state.bMag * state.barLen) / 35);
          r.femBulb.material.emissiveIntensity = vSgn !== 0 ? 0.25 + femRatio * 1.2 : 0.04;
        }

        if (vSgn !== 0) {
          r.vArrow.visible = true;
          r.vArrow.rotation.z = vSgn > 0 ? -Math.PI / 2 : Math.PI / 2;
          r.vArrow.position.x = -0.45 * vSgn;
          r.fLenzArrow.visible = true;
          r.fLenzArrow.rotation.z = vSgn > 0 ? Math.PI / 2 : -Math.PI / 2;
          r.fLenzArrow.position.x = 0.38 * vSgn;
          r.bIndArrow.visible = true;
          r.bIndArrow.rotation.z = lenzDir > 0 ? 0 : Math.PI;
          r.bIndArrow.position.set((-2.55 + x) * 0.5, -lenzDir * 0.5, 0);
          r.lblBind.visible = true;
          r.lblBind.position.set((-2.55 + x) * 0.5, lenzDir * 1.05, 0);

          const polTopIsPlus = (vSgn * bD) < 0;
          r.poleTop.material.color.setHex(polTopIsPlus ? 0xf87171 : 0x38bdf8);
          r.poleBot.material.color.setHex(polTopIsPlus ? 0x38bdf8 : 0xf87171);
          r.poleTop.visible = r.poleBot.visible = true;
          r.lblTopSign.visible = r.lblBotSign.visible = true;
          r.lblTopSign.position.z = polTopIsPlus ? -r.halfW : r.halfW;
          r.lblBotSign.position.z = polTopIsPlus ? r.halfW : -r.halfW;
        } else {
          r.vArrow.visible = false;
          r.fLenzArrow.visible = false;
          r.bIndArrow.visible = false;
          r.lblBind.visible = false;
          r.poleTop.visible = r.poleBot.visible = false;
          r.lblTopSign.visible = r.lblBotSign.visible = false;
        }

        const iRate = vSgn !== 0 ? Math.min(1.6, 0.25 + (Math.abs(vCur) * state.bMag * state.barLen) / (state.barRes * 25)) : 0;
        r.currBeads.forEach((b) => {
          b.mesh.visible = iRate > 0.01;
          if (!b.mesh.visible) return;
          b.phase = (b.phase + dt * 0.45 * iRate) % 1;
          const u = lenzDir > 0 ? b.phase : 1 - b.phase;
          const xL = -2.55, xR = x, zT = -r.halfW, zB = r.halfW;
          let bx, bz;
          if (u < 0.25) {
            const f = u / 0.25; bx = xL + f * (xR - xL); bz = zB;
          } else if (u < 0.5) {
            const f = (u - 0.25) / 0.25; bx = xR; bz = zB - f * (zB - zT);
          } else if (u < 0.75) {
            const f = (u - 0.5) / 0.25; bx = xR - f * (xR - xL); bz = zT;
          } else {
            const f = (u - 0.75) / 0.25; bx = xL; bz = zT + f * (zB - zT);
          }
          b.mesh.position.set(bx, 0, bz);
        });
      } else if (state.mode === "bobina" && this._refs.coilGrp) {
        const w = 2 * Math.PI * state.freq;
        const ang = t * w;
        this._refs.coilGrp.rotation.z = ang;
        const femSin = Math.sin(ang);
        if (this._refs.extBulb) {
          this._refs.extBulb.material.emissiveIntensity = 0.08 + Math.pow(femSin, 2) * 1.45;
        }
        if (this._refs.bobBeads) {
          this._refs.bobBeads.forEach((b) => {
            b.phase = (b.phase + dt * femSin * 0.65 + 1) % 1;
            const u = b.phase * 4;
            const idx = Math.min(3, Math.floor(u));
            const frac = u - idx;
            const pts = this._refs.loopPts;
            b.mesh.position.lerpVectors(pts[idx], pts[idx + 1], frac);
            b.mesh.material.opacity = Math.min(1, 0.25 + Math.abs(femSin) * 0.85);
          });
        }
      } else if (state.mode === "trafo" && this._refs.fluxArrows) {
        const isAC = state.txWave === "ca";
        const w = 2 * Math.PI * state.freq;
        const sFlux = isAC ? -Math.cos(t * w) : 1;
        const sVolt = isAC ? Math.sin(t * w) : 0;
        this._refs.fluxArrows.forEach((a, i) => {
          const scA = isAC ? 0.28 + 0.72 * Math.abs(sFlux) : 0.85;
          a.scale.setScalar(scA);
          const dir = sFlux >= 0 ? 1 : -1;
          a.rotation.z = (dir > 0 ? 0 : Math.PI) + (i === 0 ? -Math.PI / 2 : Math.PI / 2);
          a.position.x = i === 0 ? -dir * 0.6 * scA : dir * 0.6 * scA;
        });
        if (this._refs.loadBulb) {
          this._refs.loadBulb.material.emissiveIntensity = isAC ? 0.1 + sVolt * sVolt * Math.min(1.5, 0.45 * state.nRatio) : 0;
        }
        if (this._refs.coreBeads) {
          this._refs.coreBeads.forEach((b) => {
            if (isAC) b.phase = (b.phase + dt * sFlux * 0.38 + 1) % 1;
            const u = b.phase;
            let px, py;
            if (u < 0.25) {
              const f = u / 0.25; px = -1.35 + f * 2.7; py = 1.05;
            } else if (u < 0.5) {
              const f = (u - 0.25) / 0.25; px = 1.35; py = 1.05 - f * 2.1;
            } else if (u < 0.75) {
              const f = (u - 0.5) / 0.25; px = 1.35 - f * 2.7; py = -1.05;
            } else {
              const f = (u - 0.75) / 0.25; px = -1.35; py = -1.05 + f * 2.1;
            }
            b.mesh.position.set(px, py, 0.32);
          });
        }
        if (this._refs.leadBeads) {
          this._refs.leadBeads.forEach((lb) => {
            if (lb.kind === "sec" && !isAC) { lb.mesh.visible = false; return; }
            lb.mesh.visible = true;
            const flowSign = isAC ? sVolt : 0.8;
            lb.phase = (lb.phase + dt * flowSign * 0.65 + 1) % 1;
            const fIdx = lb.phase * (lb.pts.length - 1);
            const i0 = Math.floor(fIdx);
            lb.mesh.position.lerpVectors(lb.pts[i0], lb.pts[Math.min(lb.pts.length - 1, i0 + 1)], fIdx - i0);
          });
        }
      }
    },
    drawPlot(canvas, state, t) {
      if (state.mode === "barra") {
        const isManual = state.barMotion === "manual";
        const femMax = state.bMag * state.barLen * state.barVel;
        const phiMax = state.bMag * state.barLen * 4.5;
        const yMax = isManual
          ? Math.max(4, Math.ceil(phiMax * 1.2))
          : Math.max(12, Math.ceil((Math.max(femMax, phiMax) * 1.25) / 10) * 10);
        const { ctx, T, toX, toY } = drawScopeBase(canvas, 0, isManual ? 4.6 : 4, -yMax, yMax, {
          title: state.barMotion === "ciclo"
            ? "Flujo Φ(t) [ámbar, Wb] y FEM = −dΦ/dt [cian, V]"
            : (isManual ? "Flujo Φ(x) = B·L·x [ámbar, Wb] · Barra quieta ⇒ FEM = 0 V" : "Flujo Φ(t) [ámbar, Wb] y FEM = B·L·v [cian, V]"),
          xLabel: isManual ? "x [m]" : "t [s]",
          yLabel: isManual ? "Φ [Wb]" : "FEM [V] / Φ [Wb]"
        });
        const w = 0.8 + (state.barVel / 20) * 0.9;
        ctx.strokeStyle = T.amber;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        const xSpanPlot = isManual ? 4.6 : 4.0;
        for (let i = 0; i <= 100; i++) {
          const u = (xSpanPlot * i) / 100;
          let phiNorm;
          if (state.barMotion === "ciclo") phiNorm = state.bMag * state.barLen * (2.75 + 1.85 * Math.sin(((t || 0) + u) * w)) * state.bDir;
          else if (isManual) phiNorm = Math.max(-yMax * 0.95, Math.min(yMax * 0.95, state.bMag * state.barLen * u * state.bDir));
          else {
            const x0 = this._refs && typeof this._refs.xPos === "number" ? (this._refs.xPos + 2.55) / 4.8 : 0.5;
            const speedFrac = (state.barVel / 14) * (1.1 / 4.8);
            const ramp = (((x0 + state.vDir * speedFrac * u) % 1) + 1) % 1;
            phiNorm = state.bMag * state.barLen * (ramp * 4.8) * state.bDir;
          }
          if (i === 0) ctx.moveTo(toX(u), toY(phiNorm));
          else ctx.lineTo(toX(u), toY(phiNorm));
        }
        ctx.stroke();

        ctx.strokeStyle = T.teal;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        for (let i = 0; i <= 100; i++) {
          const u = (xSpanPlot * i) / 100;
          let fem = 0;
          if (state.barMotion === "ciclo") fem = -state.bDir * femMax * Math.cos(((t || 0) + u) * w);
          else if (state.barMotion === "auto") fem = -state.bDir * state.vDir * femMax;
          if (i === 0) ctx.moveTo(toX(u), toY(fem));
          else ctx.lineTo(toX(u), toY(fem));
        }
        ctx.stroke();
        if (isManual) {
          const phiCur = Math.max(-yMax * 0.95, Math.min(yMax * 0.95, state.bMag * state.barLen * state.barPos * state.bDir));
          ctx.fillStyle = T.green;
          ctx.beginPath();
          ctx.arc(toX(state.barPos), toY(phiCur), 5.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.font = "600 11px Inter, sans-serif";
        ctx.fillStyle = T.amber;
        ctx.fillText("Φ [Wb]", toX(0.15), toY(yMax * 0.86));
        ctx.fillStyle = T.teal;
        ctx.fillText("FEM [V]", toX(0.95), toY(yMax * 0.86));
      } else if (state.mode === "bobina") {
        const w = 2 * Math.PI * state.freq;
        const amp = state.bMag * w * (20 * 0.01);
        const yLim = Math.max(16, Math.ceil((amp * 1.2) / 4) * 4);
        const { ctx, T, toX, toY } = drawScopeBase(canvas, 0, 2, -yLim, yLim, {
          title: `FEM alterna en bobina = N·B·A·(2πf)·sen(2πft) · f=${state.freq.toFixed(2)} Hz`,
          xLabel: "t [s]",
          yLabel: "FEM [V]"
        });
        ctx.strokeStyle = T.teal;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        for (let i = 0; i <= 120; i++) {
          const x = (2 * i) / 120;
          const y = amp * Math.sin(w * ((t || 0) + x));
          if (i === 0) ctx.moveTo(toX(x), toY(y));
          else ctx.lineTo(toX(x), toY(y));
        }
        ctx.stroke();
        ctx.fillStyle = T.amber;
        ctx.beginPath();
        ctx.arc(toX(0), toY(amp * Math.sin(w * (t || 0))), 5.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const w = 2 * Math.PI * state.freq;
        const yMax = Math.max(42, Math.ceil((state.nRatio * 10 * 1.2) / 10) * 10);
        const { ctx, T, toX, toY } = drawScopeBase(canvas, 0, 2, -yMax, yMax, {
          title: state.txWave === "ca" ? `Transformador CA (10V pico): V_out [verde] vs V_in [ámbar]` : "Transformador CC (10V): dΦ/dt = 0 ⇒ V_out = 0 V",
          xLabel: "t [s]",
          yLabel: "Tensión [V]"
        });
        ctx.strokeStyle = T.amber;
        ctx.lineWidth = 1.8;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        for (let i = 0; i <= 120; i++) {
          const x = (2 * i) / 120;
          const yIn = state.txWave === "ca" ? 10 * Math.sin(w * ((t || 0) + x)) : 10;
          if (i === 0) ctx.moveTo(toX(x), toY(yIn));
          else ctx.lineTo(toX(x), toY(yIn));
        }
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.strokeStyle = state.txWave === "ca" ? T.green : T.rose;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        for (let i = 0; i <= 120; i++) {
          const x = (2 * i) / 120;
          const y = state.txWave === "ca" ? state.nRatio * 10 * Math.sin(w * ((t || 0) + x)) : 0;
          if (i === 0) ctx.moveTo(toX(x), toY(y));
          else ctx.lineTo(toX(x), toY(y));
        }
        ctx.stroke();
      }
    },
    getReadout(state) {
      if (state.mode === "barra") {
        const vEff = state.barMotion === "manual" ? 0 : (state.barMotion === "auto" ? state.vDir * state.barVel : state.barVel);
        const fem = state.bMag * state.barLen * Math.abs(vEff);
        const curr = fem / state.barRes;
        const xSpan = state.barMotion === "manual"
          ? state.barPos
          : (this._refs && typeof this._refs.xPos === "number" ? Math.max(0.25, this._refs.xPos + 2.55) : 2.5);
        const phiVal = state.bMag * state.barLen * xSpan;
        let flowTxt = "Estático (ΔΦ = 0)";
        let sense = "I = 0 A";
        if (state.barMotion === "ciclo") {
          flowTxt = "Oscila (↑ área ↔ ↓ área)";
          sense = "Alterna Horario ↔ Antihorario";
        } else if (state.barMotion === "auto") {
          const lenzDir = state.bDir * (-state.vDir);
          flowTxt = state.vDir > 0 ? "Aumenta área (crece Φ)" : "Disminuye área (cae Φ)";
          sense = lenzDir > 0 ? "Antihorario (B_ind ⊙)" : "Horario (B_ind ⊗)";
        }
        return [
          { k: "Variación de flujo Φ_B", v: `${flowTxt} · ${phiVal.toFixed(2)} Wb` },
          { k: state.barMotion === "ciclo" ? "|FEM|_pico = B · L · v_máx" : "|FEM| = B · L · v", v: `${fem.toFixed(2)} V` },
          { k: "Corriente I = FEM / R", v: `${curr.toFixed(2)} A` },
          { k: "Sentido I (Lenz)", v: sense }
        ];
      }
      if (state.mode === "bobina") {
        const amp = state.bMag * state.freq * (20 * 0.01 * 2 * Math.PI);
        return [
          { k: "Flujo instantáneo", v: "Φ(t) = N · B · A · cos(2πft)" },
          { k: "Amplitud pico (N=20, A=0,01 m²)", v: `${amp.toFixed(2)} V (= N·B·A·2πf)` }
        ];
      }
      return [
        { k: "Régimen", v: state.txWave === "ca" ? "Alterna (dΦ/dt ≠ 0)" : "Continua (dΦ/dt = 0)" },
        { k: "Tensión de salida V_out", v: state.txWave === "ca" ? `${state.nRatio.toFixed(1)} · V_in` : "0 V (sin inducción)" }
      ];
    }
  };
})();
