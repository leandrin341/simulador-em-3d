(function () {
  "use strict";

  const EM = window.EMSim;
  if (!EM || !EM.modules) {
    console.error("EMSim modules not loaded");
    return;
  }

  const MODULE_ORDER = [
    "electrostatica_coulomb_gauss",
    "esferas_gauss",
    "capacitores_dielectrico",
    "dipolos_3d",
    "ohm_tierra_frontera",
    "lorentz_motores_biot",
    "coaxial_ampere",
    "faraday_lenz_tx",
    "materiales_magneticos",
    "circuitos_mag_foucault",
    "toroide_solenoide",
    "ondas_cuerda_malus_rlcg",
    "ondas_polarizacion",
    "lineas_transmision",
    "resonancia_rlc",
    "guias_radiacion",
    "efecto_skin",
    "snell_dispersion",
    "difraccion_interferencia",
    "maxwell_diferencial"
  ];

  const SIDEBAR_GROUPS = [
    "Clases I–IV · Electrostática",
    "Clases V–VIII · Magnetismo y FEM",
    "Clases IX–XI · Ondas y Líneas",
    "Clase XII · Resonancia y Guías",
    "Clase XIII · Óptica Física y Maxwell"
  ];

  const SIDEBAR_GROUP_BY_ID = {
    electrostatica_coulomb_gauss: "Clases I–IV · Electrostática",
    esferas_gauss: "Clases I–IV · Electrostática",
    capacitores_dielectrico: "Clases I–IV · Electrostática",
    dipolos_3d: "Clases I–IV · Electrostática",
    ohm_tierra_frontera: "Clases I–IV · Electrostática",
    lorentz_motores_biot: "Clases V–VIII · Magnetismo y FEM",
    coaxial_ampere: "Clases V–VIII · Magnetismo y FEM",
    faraday_lenz_tx: "Clases V–VIII · Magnetismo y FEM",
    materiales_magneticos: "Clases V–VIII · Magnetismo y FEM",
    circuitos_mag_foucault: "Clases V–VIII · Magnetismo y FEM",
    toroide_solenoide: "Clases V–VIII · Magnetismo y FEM",
    ondas_cuerda_malus_rlcg: "Clases IX–XI · Ondas y Líneas",
    ondas_polarizacion: "Clases IX–XI · Ondas y Líneas",
    lineas_transmision: "Clases IX–XI · Ondas y Líneas",
    resonancia_rlc: "Clase XII · Resonancia y Guías",
    guias_radiacion: "Clase XII · Resonancia y Guías",
    efecto_skin: "Clase XIII · Óptica Física y Maxwell",
    snell_dispersion: "Clase XIII · Óptica Física y Maxwell",
    difraccion_interferencia: "Clase XIII · Óptica Física y Maxwell",
    maxwell_diferencial: "Clase XIII · Óptica Física y Maxwell"
  };

  // Store pristine initial primitive state values so Reset restores controls & internal flags
  const initialStates = {};
  MODULE_ORDER.forEach(function (id) {
    const mod = EM.modules[id];
    if (!mod) return;
    const snap = {};
    Object.keys(mod.state).forEach(function (k) {
      const v = mod.state[k];
      if (typeof v !== "object" || v === null) snap[k] = v;
    });
    initialStates[id] = snap;
  });

  // DOM Elements
  const navList = document.getElementById("module-nav");
  const searchInput = document.getElementById("module-search");
  const canvasWrap = document.getElementById("canvas-wrap");
  const hdrGroup = document.getElementById("hdr-group");
  const hdrTitle = document.getElementById("hdr-title");
  const hdrSub = document.getElementById("hdr-subtitle");
  const controlsBox = document.getElementById("controls-container");
  const readoutBox = document.getElementById("readout-container");
  const formulaBox = document.getElementById("formula-container");
  const examNoteBox = document.getElementById("exam-note-container");
  const biblioBox = document.getElementById("biblio-container");
  const densitySeg = document.getElementById("density-seg");
  const plotWrap = document.getElementById("plot-wrap");
  const plotCanvas = document.getElementById("plot-canvas");
  const viewportPane = document.getElementById("viewport-pane");
  const expandedPlotPane = document.getElementById("expanded-plot-pane");
  const plotSlotMain = document.getElementById("plot-slot-main");
  const plotSlotSide = document.getElementById("plot-slot-side");
  const plotSideBody = document.getElementById("plot-side-body");
  const plotMovedNote = document.getElementById("plot-moved-note");
  const btnExpandPlot = document.getElementById("btn-expand-plot");
  const btnVpPlot = document.getElementById("btn-vp-plot");
  const btnVpZen = document.getElementById("btn-vp-zen");
  const btnPlotSolo = document.getElementById("btn-plot-solo");
  const btnPlotCollapse = document.getElementById("btn-plot-collapse");
  let plotLayoutMode = "side"; // "side" | "split" | "full"
  const btnPlay = document.getElementById("btn-play");
  const btnResetCam = document.getElementById("btn-reset-cam");
  const btnResetMod = document.getElementById("btn-reset-mod");
  const btnGrid = document.getElementById("btn-grid");
  const btnPrev = document.getElementById("btn-prev");
  const btnNext = document.getElementById("btn-next");
  const btnTheme = document.getElementById("btn-theme");
  const btnCatalog = document.getElementById("btn-catalog");
  const btnLabels = document.getElementById("btn-labels");
  const tabSim = document.getElementById("tab-sim");
  const tabTheory = document.getElementById("tab-theory");
  const paneSim = document.getElementById("pane-sim");
  const paneTheory = document.getElementById("pane-theory");
  const btnGotoTheory = document.getElementById("btn-goto-theory");
  const workbenchEl = document.getElementById("workbench");
  const gizmoCanvas = document.getElementById("gizmo-canvas");
  const gizmoCtx = gizmoCanvas ? gizmoCanvas.getContext("2d") : null;
  const overlayBadge = document.getElementById("viewport-badge");

  // Three.js Core Setup (Three.js r128-r134 UMD compatible)
  const isDarkTheme = function () {
    return document.documentElement.classList.contains("dark");
  };

  const scene = new THREE.Scene();
  const initialBg = isDarkTheme() ? 0x141619 : 0xdfe5ee;
  scene.background = new THREE.Color(initialBg);
  scene.fog = new THREE.FogExp2(initialBg, 0.02);

  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 120);
  camera.position.set(5.4, 3.8, 6.2);

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2.5));
  renderer.outputEncoding = THREE.sRGBEncoding;
  if (THREE.ACESFilmicToneMapping) {
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
  }
  canvasWrap.appendChild(renderer.domElement);

  // Procedural studio PMREM environment so metallic PBR conductors catch crisp highlights
  try {
    if (typeof THREE.PMREMGenerator === "function") {
      const envCanvas = document.createElement("canvas");
      envCanvas.width = 256;
      envCanvas.height = 128;
      const ectx = envCanvas.getContext("2d");
      const skyGrad = ectx.createLinearGradient(0, 0, 0, 128);
      skyGrad.addColorStop(0.0, "#dce7f7");
      skyGrad.addColorStop(0.28, "#7b8ca3");
      skyGrad.addColorStop(0.52, "#242933");
      skyGrad.addColorStop(1.0, "#121419");
      ectx.fillStyle = skyGrad;
      ectx.fillRect(0, 0, 256, 128);
      // Softbox highlights for realistic brushed copper/steel reflections
      ectx.fillStyle = "rgba(255, 255, 255, 0.92)";
      ectx.fillRect(28, 14, 52, 22);
      ectx.fillStyle = "rgba(186, 230, 253, 0.72)";
      ectx.fillRect(150, 18, 66, 20);
      ectx.fillStyle = "rgba(253, 230, 138, 0.42)";
      ectx.fillRect(96, 46, 48, 12);

      const envTex = new THREE.CanvasTexture(envCanvas);
      envTex.mapping = THREE.EquirectangularReflectionMapping;
      envTex.encoding = THREE.sRGBEncoding;
      const pmrem = new THREE.PMREMGenerator(renderer);
      pmrem.compileEquirectangularShader();
      const envRT = pmrem.fromEquirectangular(envTex);
      scene.environment = envRT.texture;
      envTex.dispose();
      pmrem.dispose();
    }
  } catch (envErr) {
    console.warn("Studio PMREM skipped:", envErr);
  }

  const controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.minDistance = 2.2;
  controls.maxDistance = 26;

  // Three-point studio lighting + rim accent
  scene.add(new THREE.AmbientLight(0xf1f5f9, 0.52));
  scene.add(new THREE.HemisphereLight(0xf8fafc, 0x16181d, 0.56));
  const dirLight1 = new THREE.DirectionalLight(0xffffff, 0.98);
  dirLight1.position.set(7, 10, 8);
  scene.add(dirLight1);
  const dirLight2 = new THREE.DirectionalLight(0xe2e8f0, 0.45);
  dirLight2.position.set(-7, -4, -6);
  scene.add(dirLight2);
  const dirLight3 = new THREE.DirectionalLight(0x93c5fd, 0.36);
  dirLight3.position.set(-5, 6, -8);
  scene.add(dirLight3);

  // Neutral architectural reference grid
  let gridHelper = new THREE.GridHelper(16, 16, 0x343944, 0x252931);
  gridHelper.position.y = -2.85;
  scene.add(gridHelper);

  const sceneGroup = new THREE.Group();
  scene.add(sceneGroup);

  let activeId = null;
  let playing = true;
  let labelsVisible = true;
  let simTime = 0;
  let lastFrameMs = performance.now();
  let controlBindings = [];

  const invQuat = new THREE.Quaternion();
  const gizmoAxes = [
    { vec: new THREE.Vector3(1, 0, 0), label: "X", color: "#ef4444" },
    { vec: new THREE.Vector3(0, 1, 0), label: "Y", color: "#22c55e" },
    { vec: new THREE.Vector3(0, 0, 1), label: "Z", color: isDarkTheme() ? "#60a5fa" : "#2563eb" }
  ];
  const tmpAxis = new THREE.Vector3();

  function drawGizmo() {
    if (!gizmoCtx || !gizmoCanvas) return;
    const W = gizmoCanvas.width;
    const H = gizmoCanvas.height;
    const cx = W / 2;
    const cy = H / 2;
    const r = 40;

    gizmoCtx.clearRect(0, 0, W, H);
    invQuat.copy(camera.quaternion).invert();
    const projected = gizmoAxes.map(function (ax) {
      tmpAxis.copy(ax.vec).applyQuaternion(invQuat);
      return {
        x: cx + tmpAxis.x * r,
        y: cy - tmpAxis.y * r,
        z: tmpAxis.z,
        label: ax.label,
        color: ax.color
      };
    });
    projected.sort(function (a, b) {
      return a.z - b.z;
    });

    gizmoCtx.font = "700 17px Inter, system-ui, sans-serif";
    gizmoCtx.textAlign = "center";
    gizmoCtx.textBaseline = "middle";
    projected.forEach(function (p) {
      gizmoCtx.strokeStyle = p.color;
      gizmoCtx.lineWidth = p.z >= 0 ? 3.0 : 1.8;
      gizmoCtx.globalAlpha = p.z >= 0 ? 0.96 : 0.48;
      gizmoCtx.beginPath();
      gizmoCtx.moveTo(cx, cy);
      gizmoCtx.lineTo(p.x, p.y);
      gizmoCtx.stroke();

      gizmoCtx.fillStyle = p.color;
      const lx = cx + (p.x - cx) * 1.26;
      const ly = cy + (p.y - cy) * 1.26;
      gizmoCtx.fillText(p.label, lx, ly);
    });
    gizmoCtx.globalAlpha = 1;
  }

  function applyLabelVisibility() {
    sceneGroup.traverse(function (obj) {
      if (obj.isSprite || (obj.userData && obj.userData.isLabel)) {
        obj.visible = labelsVisible;
      }
    });
  }

  function setCatalogOpen(open) {
    if (!workbenchEl || !btnCatalog) return;
    workbenchEl.classList.toggle("catalog-collapsed", !open);
    btnCatalog.classList.toggle("active-toggle", open);
    setTimeout(handleResize, 200);
  }

  if (workbenchEl && window.innerWidth < 1260) {
    setCatalogOpen(false);
  }

  function syncPlotBuffer(isExpanded) {
    const hd = Math.max(2.5, Math.min(3.5, (window.devicePixelRatio || 1) * 2.0));
    let logicalW = 600;
    let logicalH = 334;
    if (isExpanded && plotSlotMain) {
      const cssW = plotSlotMain.clientWidth;
      const cssH = plotSlotMain.clientHeight;
      if (cssW > 40 && cssH > 40) {
        logicalW = Math.min(920, Math.max(640, Math.round(cssW)));
        logicalH = Math.max(240, Math.round(logicalW * (cssH / cssW)));
      }
    } else {
      const sideW = Math.max(200, (plotSlotSide && plotSlotSide.clientWidth) || 332);
      const sideH = Math.max(150, (plotCanvas && plotCanvas.clientHeight) || 185);
      logicalW = Math.min(760, Math.max(580, Math.round(sideW * 1.45)));
      logicalH = Math.round(logicalW * (sideH / sideW));
    }
    const physW = Math.round(logicalW * hd);
    const physH = Math.round(logicalH * hd);
    plotCanvas._logicalW = logicalW;
    plotCanvas._logicalH = logicalH;
    plotCanvas._hdScale = hd;
    if (plotCanvas.width !== physW || plotCanvas.height !== physH) {
      plotCanvas.width = physW;
      plotCanvas.height = physH;
    }
  }

  function invokeDrawPlot(mod) {
    if (!mod || typeof mod.drawPlot !== "function") return;
    const ctx = plotCanvas.getContext("2d");
    if (ctx) {
      const hd = plotCanvas._hdScale || 1;
      ctx.setTransform(hd, 0, 0, hd, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
    }
    mod.drawPlot(plotCanvas, mod.state, simTime);
  }

  function applyPlotLayoutUI(mod) {
    const hasPlot = !!(mod && typeof mod.drawPlot === "function");
    const effectiveExpanded = hasPlot && plotLayoutMode !== "side";
    const effectiveSolo = effectiveExpanded && plotLayoutMode === "full";

    if (viewportPane) {
      viewportPane.classList.toggle("has-expanded-plot", effectiveExpanded);
      viewportPane.classList.toggle("plot-solo", effectiveSolo);
    }
    if (expandedPlotPane) {
      expandedPlotPane.hidden = !effectiveExpanded;
    }
    if (btnVpPlot) {
      btnVpPlot.hidden = !hasPlot;
      btnVpPlot.textContent = effectiveExpanded ? "Contraer gráfico" : "Ampliar gráfico";
      btnVpPlot.classList.toggle("active-toggle", effectiveExpanded);
    }
    if (btnPlotSolo) {
      btnPlotSolo.textContent = effectiveSolo ? "Ver con 3D" : "Solo Gráfico";
      btnPlotSolo.classList.toggle("active-toggle", effectiveSolo);
    }
    if (btnExpandPlot) {
      btnExpandPlot.textContent = effectiveExpanded ? "Contraer" : "Ampliar";
      btnExpandPlot.classList.toggle("active-toggle", effectiveExpanded);
    }
    if (plotSideBody) {
      plotSideBody.hidden = effectiveExpanded;
    }
    if (plotMovedNote) {
      plotMovedNote.hidden = !effectiveExpanded;
    }

    if (hasPlot && plotSlotMain && plotSlotSide) {
      const targetSlot = effectiveExpanded ? plotSlotMain : plotSlotSide;
      if (plotCanvas.parentElement !== targetSlot) {
        targetSlot.appendChild(plotCanvas);
      }
    }
    return effectiveExpanded;
  }

  function redrawCurrentPlot() {
    const mod = EM.modules[activeId];
    if (!mod || typeof mod.drawPlot !== "function") return;
    const effectiveExpanded = applyPlotLayoutUI(mod);
    syncPlotBuffer(effectiveExpanded);
    invokeDrawPlot(mod);
  }

  function setPlotLayoutMode(nextMode) {
    plotLayoutMode = nextMode;
    const mod = EM.modules[activeId];
    applyPlotLayoutUI(mod);
    requestAnimationFrame(function () {
      handleResize();
      redrawCurrentPlot();
    });
  }

  function handleResize() {
    if (canvasWrap.clientWidth > 0 && canvasWrap.clientHeight > 0) {
      const w = Math.max(1, canvasWrap.clientWidth);
      const h = Math.max(1, canvasWrap.clientHeight);
      const aspect = w / h;
      camera.aspect = aspect;
      // Widen vertical FOV slightly on narrower viewports so horizontal scenes never clip
      camera.fov = aspect < 1.05 ? Math.min(68, 45 * Math.pow(1.05 / Math.max(0.45, aspect), 0.45)) : 45;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    }
    redrawCurrentPlot();
  }

  if (typeof ResizeObserver !== "undefined") {
    const ro = new ResizeObserver(handleResize);
    ro.observe(canvasWrap);
    if (plotSlotMain) ro.observe(plotSlotMain);
  }
  window.addEventListener("resize", handleResize);
  handleResize();
  syncPlotBuffer(false);

  function renderSidebar(filterText) {
    navList.innerHTML = "";
    const q = (filterText || "").trim().toLowerCase();

    SIDEBAR_GROUPS.forEach(function (gName) {
      const modsInGroup = MODULE_ORDER.map(function (id, idx) {
        return { mod: EM.modules[id], num: idx + 1 };
      }).filter(function (item) {
        if (!item.mod) return false;
        const mappedGroup = SIDEBAR_GROUP_BY_ID[item.mod.id] || item.mod.groupName.split("/")[0].trim();
        if (mappedGroup !== gName) return false;
        if (!q) return true;
        return (
          item.mod.title.toLowerCase().includes(q) ||
          item.mod.subtitle.toLowerCase().includes(q) ||
          item.mod.groupName.toLowerCase().includes(q) ||
          mappedGroup.toLowerCase().includes(q)
        );
      });

      if (modsInGroup.length === 0) return;
      const gHeader = document.createElement("div");
      gHeader.className = "nav-group-title";
      gHeader.textContent = gName;
      navList.appendChild(gHeader);

      modsInGroup.forEach(function (item) {
        const m = item.mod;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "nav-item" + (m.id === activeId ? " active" : "");
        btn.dataset.id = m.id;
        btn.innerHTML =
          '<span class="nav-num">' +
          String(item.num).padStart(2, "0") +
          '</span><span class="nav-label">' +
          m.title +
          "</span>";
        btn.addEventListener("click", function () {
          selectModule(m.id);
          if (window.innerWidth < 1260) setCatalogOpen(false);
        });
        navList.appendChild(btn);
      });
    });
  }

  function rebuildActiveScene() {
    const mod = EM.modules[activeId];
    if (!mod) return;
    EM.H.clearGroup(sceneGroup);
    mod.build(sceneGroup, mod.state);
    if (typeof mod.update === "function") {
      mod.update(0, simTime, mod.state);
    }
    applyLabelVisibility();
    updateReadoutAndPlot();
  }

  function updateRangeProgress(inp, min, max, val) {
    const span = max - min || 1;
    const pct = Math.max(0, Math.min(100, ((Number(val) - min) / span) * 100));
    inp.style.setProperty("--pct", pct.toFixed(1) + "%");
  }

  function syncControlsVisibility(mod) {
    controlBindings.forEach(function (b) {
      if (typeof b.ctrl.visibleWhen === "function") {
        b.wrap.style.display = b.ctrl.visibleWhen(mod.state) ? "" : "none";
      } else {
        b.wrap.style.display = "";
      }
    });
  }

  function buildControlsUI(mod) {
    controlsBox.innerHTML = "";
    controlBindings = [];

    (mod.controls || []).forEach(function (ctrl) {
      const wrap = document.createElement("div");
      wrap.className = "ctrl-row";

      if (ctrl.type === "button") {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "ctrl-btn";
        btn.textContent = ctrl.label;
        btn.addEventListener("click", function () {
          if (typeof mod.onAction === "function") {
            const needRebuild = mod.onAction(ctrl.key, mod.state);
            syncControlsDOM(mod);
            syncControlsVisibility(mod);
            if (needRebuild) rebuildActiveScene();
            else updateReadoutAndPlot();
          }
        });
        wrap.appendChild(btn);
        controlBindings.push({ ctrl: ctrl, wrap: wrap, type: "button" });
      } else if (ctrl.type === "segmented") {
        const lbl = document.createElement("label");
        lbl.className = "ctrl-label";
        lbl.textContent = ctrl.label;
        const seg = document.createElement("div");
        seg.className = "ctrl-seg";
        const origType = typeof initialStates[mod.id][ctrl.key];
        const btns = [];

        (ctrl.options || []).forEach(function (opt) {
          const b = document.createElement("button");
          b.type = "button";
          b.className = "ctrl-seg-btn" + (String(mod.state[ctrl.key]) === String(opt.value) ? " active" : "");
          b.textContent = opt.text;
          b.dataset.val = String(opt.value);
          b.addEventListener("click", function () {
            if (origType === "number") mod.state[ctrl.key] = Number(opt.value);
            else if (origType === "boolean") mod.state[ctrl.key] = String(opt.value) === "true";
            else mod.state[ctrl.key] = opt.value;
            btns.forEach(function (x) {
              x.classList.toggle("active", x.dataset.val === String(mod.state[ctrl.key]));
            });
            syncControlsVisibility(mod);
            rebuildActiveScene();
          });
          seg.appendChild(b);
          btns.push(b);
        });

        wrap.appendChild(lbl);
        wrap.appendChild(seg);
        controlBindings.push({ ctrl: ctrl, wrap: wrap, btns: btns, type: "segmented" });
      } else if (ctrl.type === "select") {
        const lbl = document.createElement("label");
        lbl.className = "ctrl-label";
        lbl.textContent = ctrl.label;
        const selWrap = document.createElement("div");
        selWrap.className = "ctrl-select-wrap";
        const sel = document.createElement("select");
        sel.className = "ctrl-select";
        const origType = typeof initialStates[mod.id][ctrl.key];

        (ctrl.options || []).forEach(function (opt) {
          const o = document.createElement("option");
          o.value = String(opt.value);
          o.textContent = opt.text;
          sel.appendChild(o);
        });
        sel.value = String(mod.state[ctrl.key]);

        sel.addEventListener("change", function () {
          if (origType === "number") {
            mod.state[ctrl.key] = Number(sel.value);
          } else if (origType === "boolean") {
            mod.state[ctrl.key] = sel.value === "true";
          } else {
            mod.state[ctrl.key] = sel.value;
          }
          syncControlsVisibility(mod);
          rebuildActiveScene();
        });

        const caret = document.createElement("span");
        caret.className = "ctrl-select-arrow";
        caret.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="6 9 12 15 18 9"/></svg>';
        selWrap.appendChild(sel);
        selWrap.appendChild(caret);
        wrap.appendChild(lbl);
        wrap.appendChild(selWrap);
        controlBindings.push({ ctrl: ctrl, wrap: wrap, el: sel, type: "select" });
      } else if (ctrl.type === "range") {
        const header = document.createElement("div");
        header.className = "ctrl-range-head";
        const lbl = document.createElement("span");
        lbl.textContent = ctrl.label;
        const valSpan = document.createElement("span");
        valSpan.className = "ctrl-val";

        const formatVal = function (v) {
          const stepStr = String(ctrl.step || 1);
          const dec = stepStr.indexOf(".") >= 0 ? stepStr.split(".")[1].length : 0;
          const u = ctrl.unit ? String(ctrl.unit).trim() : "";
          const sep = !u || u === "°" || u === "×" || u.startsWith("°") || u.startsWith("/") ? "" : " ";
          return Number(v).toFixed(dec) + sep + u;
        };
        valSpan.textContent = formatVal(mod.state[ctrl.key]);
        header.appendChild(lbl);
        header.appendChild(valSpan);

        const inp = document.createElement("input");
        inp.type = "range";
        inp.className = "ctrl-range";
        inp.min = String(ctrl.min);
        inp.max = String(ctrl.max);
        inp.step = String(ctrl.step);
        inp.value = String(mod.state[ctrl.key]);
        updateRangeProgress(inp, ctrl.min, ctrl.max, mod.state[ctrl.key]);

        inp.addEventListener("input", function () {
          mod.state[ctrl.key] = Number(inp.value);
          valSpan.textContent = formatVal(mod.state[ctrl.key]);
          updateRangeProgress(inp, ctrl.min, ctrl.max, mod.state[ctrl.key]);
          syncControlsVisibility(mod);
          rebuildActiveScene();
        });

        wrap.appendChild(header);
        wrap.appendChild(inp);
        controlBindings.push({ ctrl: ctrl, wrap: wrap, el: inp, valSpan: valSpan, formatVal: formatVal, type: "range" });
      }

      controlsBox.appendChild(wrap);
    });

    syncControlsVisibility(mod);
  }

  function syncControlsDOM(mod) {
    controlBindings.forEach(function (b) {
      const val = mod.state[b.ctrl.key];
      if (b.type === "select") {
        b.el.value = String(val);
      } else if (b.type === "segmented") {
        b.btns.forEach(function (x) {
          x.classList.toggle("active", x.dataset.val === String(val));
        });
      } else if (b.type === "range") {
        b.el.value = String(val);
        b.valSpan.textContent = b.formatVal(val);
        updateRangeProgress(b.el, b.ctrl.min, b.ctrl.max, val);
      }
    });
    syncControlsVisibility(mod);
  }

  function updateReadoutAndPlot() {
    const mod = EM.modules[activeId];
    if (!mod) return;

    if (typeof mod.getReadout === "function") {
      const rows = mod.getReadout(mod.state) || [];
      readoutBox.innerHTML = rows
        .map(function (r) {
          return '<div class="ro-row"><span class="ro-k">' + r.k + '</span><span class="ro-v">' + r.v + "</span></div>";
        })
        .join("");
    } else {
      readoutBox.innerHTML = "";
    }

    if (typeof mod.drawPlot === "function") {
      plotWrap.style.display = "block";
      const effectiveExpanded = applyPlotLayoutUI(mod);
      syncPlotBuffer(effectiveExpanded);
      invokeDrawPlot(mod);
    } else {
      applyPlotLayoutUI(mod);
      plotWrap.style.display = "none";
    }
  }

  function selectModule(id) {
    const mod = EM.modules[id];
    if (!mod) return;
    activeId = id;
    simTime = 0;

    // Highlight sidebar
    const items = navList.querySelectorAll(".nav-item");
    items.forEach(function (el) {
      el.classList.toggle("active", el.dataset.id === id);
    });

    // Camera reset to module preset
    const cam = mod.camera || [5.6, 3.8, 6.2];
    camera.position.set(cam[0], cam[1], cam[2]);
    controls.target.set(0, 0, 0);
    controls.update();

    // Update header & docs
    const idx = MODULE_ORDER.indexOf(id) + 1;
    hdrGroup.textContent = String(idx).padStart(2, "0") + "/" + MODULE_ORDER.length + " · " + mod.groupName;
    hdrTitle.textContent = mod.title;
    hdrSub.textContent = mod.subtitle;
    formulaBox.innerHTML = mod.formulaHtml || "";
    examNoteBox.innerHTML = mod.examNote || "";
    if (biblioBox) {
      biblioBox.innerHTML =
        mod.biblioHtml ||
        "<b>Cátedra FEM (UHI):</b> Clases I–XIII (Dr. Ing. Leandro Vives).<br/>" +
        "<b>Textos verificados:</b> Young &amp; Freedman (Sears-Zemansky), <i>Física Universitaria Vol. 2</i> · D. K. Cheng, <i>Fundamentos de Electromagnetismo para Ingeniería</i> · D. J. Griffiths, <i>Introduction to Electrodynamics</i>.";
    }
    overlayBadge.textContent = "Rotar: clic izq. · Zoom: rueda · Desplazar: clic der.";

    buildControlsUI(mod);
    rebuildActiveScene();

    if (window.location.hash !== "#" + id) {
      try {
        history.replaceState(null, "", "#" + id);
      } catch (e) {
        // Ignore in sandboxed contexts
      }
    }
  }

  // Toolbar Actions
  function syncThemeUI() {
    const dark = isDarkTheme();
    btnTheme.textContent = dark ? "Modo Claro" : "Negro Mate";
    btnTheme.classList.toggle("active-toggle", !dark);
    const bgHex = dark ? 0x141619 : 0xdfe5ee;
    scene.background = new THREE.Color(bgHex);
    if (scene.fog) scene.fog.color.setHex(bgHex);
    gizmoAxes[2].color = dark ? "#60a5fa" : "#2563eb";
    if (gridHelper) {
      const wasVisible = gridHelper.visible;
      scene.remove(gridHelper);
      gridHelper.geometry.dispose();
      gridHelper.material.dispose();
      gridHelper = new THREE.GridHelper(
        16,
        16,
        dark ? 0x2c3038 : 0xb4bfd0,
        dark ? 0x1e2026 : 0xcad3e0
      );
      gridHelper.position.y = -2.85;
      gridHelper.visible = wasVisible;
      scene.add(gridHelper);
    }
    updateReadoutAndPlot();
  }

  if (btnCatalog) {
    btnCatalog.addEventListener("click", function () {
      const isOpen = !workbenchEl.classList.contains("catalog-collapsed");
      setCatalogOpen(!isOpen);
    });
  }

  if (btnLabels) {
    btnLabels.addEventListener("click", function () {
      labelsVisible = !labelsVisible;
      btnLabels.classList.toggle("active-toggle", labelsVisible);
      applyLabelVisibility();
    });
  }

  function setInspectorTab(tab) {
    const isSim = tab === "sim";
    if (tabSim) tabSim.classList.toggle("active", isSim);
    if (tabTheory) tabTheory.classList.toggle("active", !isSim);
    if (paneSim) paneSim.classList.toggle("active", isSim);
    if (paneTheory) paneTheory.classList.toggle("active", !isSim);
  }
  if (tabSim) tabSim.addEventListener("click", function () { setInspectorTab("sim"); });
  if (tabTheory) tabTheory.addEventListener("click", function () { setInspectorTab("theory"); });
  if (btnGotoTheory) btnGotoTheory.addEventListener("click", function () { setInspectorTab("theory"); });

  btnPlay.addEventListener("click", function () {
    playing = !playing;
    btnPlay.textContent = playing ? "Pausar" : "Reanudar";
    btnPlay.classList.toggle("paused", !playing);
  });

  if (btnTheme) {
    btnTheme.addEventListener("click", function () {
      const nextDark = !isDarkTheme();
      document.documentElement.classList.toggle("dark", nextDark);
      try {
        localStorage.setItem("fem_ui_v4", nextDark ? "dark" : "light");
      } catch (e) {}
      syncThemeUI();
      rebuildActiveScene();
    });
    syncThemeUI();
  }

  btnResetCam.addEventListener("click", function () {
    const mod = EM.modules[activeId];
    const cam = (mod && mod.camera) || [5.6, 3.8, 6.2];
    camera.position.set(cam[0], cam[1], cam[2]);
    controls.target.set(0, 0, 0);
    controls.update();
  });

  btnResetMod.addEventListener("click", function () {
    const mod = EM.modules[activeId];
    if (!mod || !initialStates[activeId]) return;
    Object.assign(mod.state, initialStates[activeId]);
    simTime = 0;
    syncControlsDOM(mod);
    rebuildActiveScene();
  });

  btnGrid.addEventListener("click", function () {
    gridHelper.visible = !gridHelper.visible;
    btnGrid.classList.toggle("active-toggle", gridHelper.visible);
  });

  btnPrev.addEventListener("click", function () {
    const idx = MODULE_ORDER.indexOf(activeId);
    const nextIdx = (idx - 1 + MODULE_ORDER.length) % MODULE_ORDER.length;
    selectModule(MODULE_ORDER[nextIdx]);
  });

  btnNext.addEventListener("click", function () {
    const idx = MODULE_ORDER.indexOf(activeId);
    const nextIdx = (idx + 1) % MODULE_ORDER.length;
    selectModule(MODULE_ORDER[nextIdx]);
  });

  if (btnExpandPlot) {
    btnExpandPlot.addEventListener("click", function () {
      setPlotLayoutMode(plotLayoutMode === "side" ? "split" : "side");
    });
  }
  if (btnVpPlot) {
    btnVpPlot.addEventListener("click", function () {
      setPlotLayoutMode(plotLayoutMode === "side" ? "split" : "side");
    });
  }
  if (btnVpZen && workbenchEl) {
    btnVpZen.addEventListener("click", function () {
      const zen = workbenchEl.classList.toggle("zen-3d");
      btnVpZen.classList.toggle("active-toggle", zen);
      btnVpZen.textContent = zen ? "Mostrar paneles" : "Solo 3D";
      requestAnimationFrame(function () {
        handleResize();
        redrawCurrentPlot();
      });
    });
  }
  if (canvasWrap) {
    canvasWrap.addEventListener("pointerdown", function () {
      if (window.innerWidth < 1260 && workbenchEl && !workbenchEl.classList.contains("catalog-collapsed")) {
        setCatalogOpen(false);
      }
    });
  }
  if (btnPlotSolo) {
    btnPlotSolo.addEventListener("click", function () {
      setPlotLayoutMode(plotLayoutMode === "full" ? "split" : "full");
    });
  }
  if (btnPlotCollapse) {
    btnPlotCollapse.addEventListener("click", function () {
      setPlotLayoutMode("side");
    });
  }
  if (plotCanvas) {
    plotCanvas.addEventListener("dblclick", function () {
      setPlotLayoutMode(plotLayoutMode === "side" ? "split" : "side");
    });
  }

  if (densitySeg) {
    EM.fieldDensity = 0.75;
    const densBtns = densitySeg.querySelectorAll("[data-dens]");
    densBtns.forEach(function (b) {
      b.addEventListener("click", function () {
        EM.fieldDensity = Number(b.dataset.dens) || 0.75;
        densBtns.forEach(function (x) {
          x.classList.toggle("active-toggle", x === b);
        });
        rebuildActiveScene();
      });
    });
  }

  searchInput.addEventListener("input", function () {
    renderSidebar(searchInput.value);
  });

  // Expose debug API for verification / keyboard shortcuts
  EM.selectModule = selectModule;
  EM.setPlotLayoutMode = setPlotLayoutMode;
  EM.moduleOrder = MODULE_ORDER;

  // Animation Loop
  let uiSyncCounter = 0;
  function animate(nowMs) {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastFrameMs) / 1000));
    lastFrameMs = nowMs;

    const mod = EM.modules[activeId];
    if (playing && mod) {
      simTime += dt;
      if (typeof mod.update === "function") {
        mod.update(dt, simTime, mod.state);
      }
      uiSyncCounter++;
      if (uiSyncCounter % 3 === 0) {
        // Keep autoCycle sliders and dynamic 2D plots synced smoothly
        if (activeId === "materiales_magneticos" && mod.state.autoCycle === "on") {
          syncControlsDOM(mod);
          updateReadoutAndPlot();
        } else if (activeId === "faraday_lenz_tx" && mod.state.subMode === "barra" && mod.state.sweepMode !== "manual") {
          updateReadoutAndPlot();
        } else if (typeof mod.drawPlot === "function") {
          invokeDrawPlot(mod);
        }
      }
    }

    if (!viewportPane || !viewportPane.classList.contains("plot-solo")) {
      controls.update();
      drawGizmo();
      renderer.render(scene, camera);
    }
  }

  renderSidebar("");
  const hashId = window.location.hash ? window.location.hash.slice(1) : "";
  const startId = EM.modules[hashId] ? hashId : MODULE_ORDER[0];
  selectModule(startId);
  requestAnimationFrame(animate);
})();
