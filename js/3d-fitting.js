// =========================================================================
// МОДУЛЬ js/3d-fitting.js: Контроллер 3D-примерки (Split-Screen на листе Лекала)
// =========================================================================

let is3dFittingOpen = false;
let fittingScene = null;
let fittingCamera = null;
let fittingRenderer = null;
let fittingControls = null;
let fittingMannequin = null;
let fittingAnimFrameId = null;
let showArrangementPoints = true;
let garmentPieces3D = new Array();
let fittingRaycaster = null;
let fittingMouseNDC = null;

const GARMENT_FABRIC_COLORS = [
    0xf8bbd0, // Нежно-розовый шёлк
    0xf48fb1, // Пудровый креп
    0xce93d8, // Лавандовый хлопок
    0x90caf9, // Небесный деним
    0xa5d6a7, // Мятный лён
    0xffcc80  // Персиковый трикотаж
];

function toggle3dFittingPanel() {
    if (is3dFittingOpen) {
        close3dFittingPanel();
    } else {
        open3dFittingPanel();
    }
}

function open3dFittingPanel() {
    if (currentWorkScreen !== 'patterns') {
        switchWorkScreen('patterns');
    }

    const panel3d = document.getElementById('fitting-3d-container');
    const btn = document.getElementById('btn-toggle-3d-fitting');
    if (!panel3d) return;

    is3dFittingOpen = true;
    panel3d.style.display = 'block';
    if (btn) btn.classList.add('btn-purple-active');

    if (typeof resizeCanvas === 'function') resizeCanvas();

    if (typeof THREE === 'undefined') {
        const vp = document.getElementById('fitting-3d-viewport');
        if (vp) {
            vp.innerHTML = `
                <div style="padding: 30px; text-align: center; color: #880e4f; font-family: sans-serif;">
                    <h3>Библиотека Three.js не найдена</h3>
                    <p>Поместите файлы <b>three.min.js</b> и <b>OrbitControls.js</b> в папку <b>js/vendor/</b>.</p>
                </div>`;
        }
        return;
    }

    if (!fittingRenderer) {
        init3dFittingScene();
    } else {
        resize3dViewport();
    }

    refreshFittingPatternSelect();
    start3dRenderLoop();
    currentStatusLog = "3D-примерка активна: справа 3D-манекен, слева 2D-лекала.";
    if (typeof draw === 'function') draw();
}

function close3dFittingPanel() {
    const panel3d = document.getElementById('fitting-3d-container');
    const btn = document.getElementById('btn-toggle-3d-fitting');

    is3dFittingOpen = false;
    if (panel3d) panel3d.style.display = 'none';
    if (btn) btn.classList.remove('btn-purple-active');

    if (fittingAnimFrameId) {
        cancelAnimationFrame(fittingAnimFrameId);
        fittingAnimFrameId = null;
    }

    if (typeof resizeCanvas === 'function') resizeCanvas();
}

function init3dFittingScene() {
    const viewport = document.getElementById('fitting-3d-viewport');
    if (!viewport) return;

    const width = viewport.clientWidth || 600;
    const height = viewport.clientHeight || 600;

    fittingScene = new THREE.Scene();

    fittingCamera = new THREE.PerspectiveCamera(42, width / height, 1, 2000);
    fittingCamera.position.set(0, 115, 225);

    fittingRenderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });

    fittingRenderer.setSize(width, height);
    fittingRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    fittingRenderer.shadowMap.enabled = true;
    fittingRenderer.shadowMap.type = THREE.PCFSoftShadowMap;
    viewport.innerHTML = '';
    viewport.appendChild(fittingRenderer.domElement);

    if (typeof THREE.OrbitControls === 'function') {
        fittingControls = new THREE.OrbitControls(fittingCamera, fittingRenderer.domElement);
        fittingControls.target.set(0, 102, 0);
        fittingControls.enableDamping = true;
        fittingControls.dampingFactor = 0.07;
        fittingControls.minDistance = 40;
        fittingControls.maxDistance = 550;
        fittingControls.update();
    }

    const hemiLight = new THREE.HemisphereLight(0xffffff, 0xf3d6e2, 0.78);
    hemiLight.position.set(0, 260, 0);
    fittingScene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 0.75);
    keyLight.position.set(110, 220, 140);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    fittingScene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xffe6f0, 0.4);
    rimLight.position.set(-120, 160, -140);
    fittingScene.add(rimLight);

    const gridHelper = new THREE.GridHelper(240, 24, 0xe96a96, 0xe6cfd9);
    gridHelper.position.y = 0;
    fittingScene.add(gridHelper);

    const floorGeo = new THREE.CircleGeometry(75, 48);
    const floorMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.85,
        transparent: true,
        opacity: 0.65
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = -0.1;
    floorMesh.receiveShadow = true;
    fittingScene.add(floorMesh);

    fittingMannequin = new ParametricMannequin();
    fittingScene.add(fittingMannequin.group);
    fittingMannequin.arrangementGroup.visible = showArrangementPoints;
}

function resize3dViewport() {
    if (!is3dFittingOpen || !fittingRenderer || !fittingCamera) return;
    const viewport = document.getElementById('fitting-3d-viewport');
    if (!viewport) return;
    const w = viewport.clientWidth;
    const h = viewport.clientHeight;
    if (w > 0 && h > 0) {
        fittingCamera.aspect = w / h;
        fittingCamera.updateProjectionMatrix();
        fittingRenderer.setSize(w, h);
    }
}

window.addEventListener('resize', () => {
    if (is3dFittingOpen) {
        resize3dViewport();
    }
});

function start3dRenderLoop() {
    if (fittingAnimFrameId) cancelAnimationFrame(fittingAnimFrameId);

    const animate = () => {
        if (!is3dFittingOpen) return;
        fittingAnimFrameId = requestAnimationFrame(animate);
              if (typeof step3dClothPhysics === 'function') step3dClothPhysics();

        if (fittingControls) fittingControls.update();
        if (fittingRenderer && fittingScene && fittingCamera) {
            fittingRenderer.render(fittingScene, fittingCamera);
        }
    };
    animate();
}

const MANNEQUIN_GOST_PRESETS = {
    size42: { label: 'р.42 (164-84-92)',   R: 164, Ssh: 17.4, Sg1: 39.8, Sg2: 44.2, Sg3: 42.0, St: 31.8, Sb: 46.0, Shg: 16.0, Shg2: 18.8, Shs: 17.0, Dts2: 41.5, Dtp2: 42.2, Vg2: 25.0, Vprz2: 20.2, Vpk2s: 41.6, Vpk2p: 23.2, Shp: 12.6, Op: 26.2, Dr: 55.0 },
    size44: { label: 'р.44 (164-88-96)',   R: 164, Ssh: 17.8, Sg1: 41.6, Sg2: 46.4, Sg3: 44.0, St: 33.8, Sb: 48.0, Shg: 16.6, Shg2: 19.6, Shs: 17.5, Dts2: 41.8, Dtp2: 42.8, Vg2: 25.6, Vprz2: 20.6, Vpk2s: 42.0, Vpk2p: 23.8, Shp: 12.9, Op: 27.3, Dr: 55.5 },
    size46: { label: 'р.46 (170-92-98)',   R: 170, Ssh: 18.2, Sg1: 43.5, Sg2: 48.5, Sg3: 46.0, St: 36.0, Sb: 49.0, Shg: 17.2, Shg2: 20.4, Shs: 18.0, Dts2: 43.0, Dtp2: 44.2, Vg2: 26.5, Vprz2: 21.2, Vpk2s: 43.2, Vpk2p: 24.5, Shp: 13.2, Op: 28.5, Dr: 57.0 },
    size48: { label: 'р.48 (170-96-104)',  R: 170, Ssh: 18.7, Sg1: 45.4, Sg2: 50.8, Sg3: 48.0, St: 38.2, Sb: 52.0, Shg: 17.8, Shg2: 21.4, Shs: 18.6, Dts2: 43.3, Dtp2: 44.9, Vg2: 27.2, Vprz2: 21.7, Vpk2s: 43.6, Vpk2p: 25.2, Shp: 13.5, Op: 29.8, Dr: 57.5 },
    size50: { label: 'р.50 (176-100-108)', R: 176, Ssh: 19.2, Sg1: 47.3, Sg2: 53.0, Sg3: 50.0, St: 40.5, Sb: 54.0, Shg: 18.5, Shg2: 22.4, Shs: 19.2, Dts2: 44.6, Dtp2: 46.5, Vg2: 28.2, Vprz2: 22.4, Vpk2s: 44.9, Vpk2p: 26.2, Shp: 13.8, Op: 31.2, Dr: 59.0 },
    size52: { label: 'р.52 (164-104-112)', R: 164, Ssh: 19.7, Sg1: 49.2, Sg2: 55.2, Sg3: 52.0, St: 43.0, Sb: 56.0, Shg: 19.2, Shg2: 23.4, Shs: 19.8, Dts2: 42.6, Dtp2: 45.0, Vg2: 28.6, Vprz2: 22.2, Vpk2s: 43.1, Vpk2p: 26.5, Shp: 14.0, Op: 32.6, Dr: 56.5 }
};

const ALL_MEASURE_KEYS = ['R', 'Ssh', 'Sg1', 'Sg2', 'Sg3', 'St', 'Sb', 'Shg', 'Shg2', 'Shs', 'Dts2', 'Dtp2', 'Vg2', 'Vprz2', 'Vpk2s', 'Vpk2p', 'Shp', 'Op', 'Dr'];

function applyMannequinPreset(presetKey) {
    const preset = MANNEQUIN_GOST_PRESETS[presetKey];
    if (!preset) return;

    ALL_MEASURE_KEYS.forEach(k => {
        const inp = document.getElementById('m-val-' + k);
        if (inp && typeof preset[k] === 'number') inp.value = preset[k];
    });

    const sR = document.getElementById('mannequin-height');
    const sSg3 = document.getElementById('mannequin-chest');
    const sSt = document.getElementById('mannequin-waist');
    const sSb = document.getElementById('mannequin-hips');

    if (sR) sR.value = preset.R;
    if (sSg3) sSg3.value = preset.Sg3;
    if (sSt) sSt.value = preset.St;
    if (sSb) sSb.value = preset.Sb;

    updateMannequinDimensions();
    currentStatusLog = `Загружен сценарий типовой фигуры: ${preset.label}.`;
    if (typeof draw === 'function') draw();
}

function onMainMannequinSliderInput(measureKey, val) {
    const numVal = parseFloat(val);
    const inp = document.getElementById('m-val-' + measureKey);
    if (inp && !isNaN(numVal)) inp.value = numVal;

    if (measureKey === 'Sg3' && !isNaN(numVal)) {
        const inp1 = document.getElementById('m-val-Sg1');
        const inp2 = document.getElementById('m-val-Sg2');
        if (inp1) inp1.value = (numVal - 2.5).toFixed(1);
        if (inp2) inp2.value = (numVal + 2.5).toFixed(1);
    }

    updateMannequinDimensions();
}

function collectAllMannequinMeasures() {
    const base = Object.assign({}, MANNEQUIN_GOST_PRESETS.size46);
    ALL_MEASURE_KEYS.forEach(k => {
        const inp = document.getElementById('m-val-' + k);
        if (inp) {
            const v = parseFloat(inp.value);
            if (!isNaN(v) && v > 0) base[k] = v;
        }
    });
    base.height = base.R;
    base.chest = base.Sg3 * 2;
    base.waist = base.St * 2;
    base.hips = base.Sb * 2;
    return base;
}

function updateMannequinDimensions() {
    const m = collectAllMannequinMeasures();

    const lblChest = document.getElementById('lbl-m-chest');
    const lblChestFull = document.getElementById('lbl-m-chest-full');
    const lblWaist = document.getElementById('lbl-m-waist');
    const lblWaistFull = document.getElementById('lbl-m-waist-full');
    const lblHips = document.getElementById('lbl-m-hips');
    const lblHipsFull = document.getElementById('lbl-m-hips-full');
    const lblHeight = document.getElementById('lbl-m-height');

    if (lblChest) lblChest.textContent = m.Sg3;
    if (lblChestFull) lblChestFull.textContent = (m.Sg3 * 2).toFixed(0);
    if (lblWaist) lblWaist.textContent = m.St;
    if (lblWaistFull) lblWaistFull.textContent = (m.St * 2).toFixed(0);
    if (lblHips) lblHips.textContent = m.Sb;
    if (lblHipsFull) lblHipsFull.textContent = (m.Sb * 2).toFixed(0);
    if (lblHeight) lblHeight.textContent = m.R;

    const sR = document.getElementById('mannequin-height');
    const sSg3 = document.getElementById('mannequin-chest');
    const sSt = document.getElementById('mannequin-waist');
    const sSb = document.getElementById('mannequin-hips');
    if (sR) sR.value = m.R;
    if (sSg3) sSg3.value = m.Sg3;
    if (sSt) sSt.value = m.St;
    if (sSb) sSb.value = m.Sb;

    if (fittingMannequin) {
        fittingMannequin.updateParams(m);
        fittingMannequin.arrangementGroup.visible = showArrangementPoints;
    }
}

function reset3dCameraView() {
    if (!fittingCamera || !fittingControls) return;
    const height = parseFloat(document.getElementById('mannequin-height')?.value) || 170;
    const centerY = 102 * (height / 170);
    fittingCamera.position.set(0, centerY + 12, 225);
    fittingControls.target.set(0, centerY, 0);
    fittingControls.update();
}

function toggleArrangementPointsVisibility() {
    showArrangementPoints = !showArrangementPoints;
    const btn = document.getElementById('btn-toggle-arr-points');
    if (btn) {
        if (showArrangementPoints) btn.classList.add('active');
        else btn.classList.remove('active');
    }
    if (fittingMannequin && fittingMannequin.arrangementGroup) {
        fittingMannequin.arrangementGroup.visible = showArrangementPoints;
    }
}

// --- УПРАВЛЕНИЕ 3D-ДЕТАЛЯМИ ОДЕЖДЫ И КЛИК ПО ТОЧКАМ МАНЕКЕНА ---

function refreshFittingPatternSelect() {
    const sel = document.getElementById('fitting-pattern-select');
    if (!sel) return;

    const prevVal = sel.value;
    sel.innerHTML = '<option value="">-- Выберите лекало --</option>';

    if (typeof patternInstances !== 'undefined' && typeof patternTemplates !== 'undefined') {
        patternInstances.forEach((inst, idx) => {
            if (inst.isLayoutClone) return;
            const tpl = patternTemplates.find(t => t.id === inst.templateId);
            if (!tpl) return;
            const opt = document.createElement('option');
            opt.value = inst.id;
            opt.textContent = `${tpl.name}${tpl.sizes ? ' (' + tpl.sizes + ')' : ''} #${idx + 1}`;
            sel.appendChild(opt);
        });
    }

    if (typeof selectedPatternInstance !== 'undefined' && selectedPatternInstance) {
        sel.value = selectedPatternInstance.id;
    } else if (prevVal) {
        sel.value = prevVal;
    } else if (sel.options.length > 1) {
        sel.selectedIndex = 1;
    }
}

function onFittingPatternSelectChange() {
    const sel = document.getElementById('fitting-pattern-select');
    if (!sel || !sel.value) return;
    const inst = patternInstances.find(i => i.id === sel.value);
    if (inst) {
        selectedPatternInstance = inst;
        if (typeof draw === 'function') draw();
    }
}

function getActivePatternInstanceFor3d() {
    refreshFittingPatternSelect();
    const sel = document.getElementById('fitting-pattern-select');
    const targetId = (sel && sel.value) ? sel.value : (selectedPatternInstance ? selectedPatternInstance.id : null);
    if (!targetId) return null;
    return patternInstances.find(i => i.id === targetId) || null;
}

function placeSelectedPatternOnMannequin(zoneId) {
    if (!fittingScene || !fittingMannequin) return;

    const inst = getActivePatternInstanceFor3d();
    if (!inst) {
        currentStatusLog = "Сначала создайте лекало на чертеже или выберите его в списке!";
        if (typeof draw === 'function') draw();
        return;
    }

    const tpl = patternTemplates.find(t => t.id === inst.templateId);
    if (!tpl || !tpl.points || tpl.points.length < 3) return;

    const zoneSpec = fittingMannequin.arrangementPoints.find(z => z.id === zoneId);
    if (!zoneSpec) return;

    const existingIdx = garmentPieces3D.findIndex(p => p.instanceId === inst.id);
    if (existingIdx !== -1) {
        fittingScene.remove(garmentPieces3D[existingIdx].group);
        garmentPieces3D[existingIdx].dispose();
        garmentPieces3D.splice(existingIdx, 1);
    }

    const colorHex = GARMENT_FABRIC_COLORS[garmentPieces3D.length % GARMENT_FABRIC_COLORS.length];
    const piece3D = new GarmentPiece3D(inst, tpl, zoneSpec, colorHex);
    fittingScene.add(piece3D.group);
    garmentPieces3D.push(piece3D);
  if (typeof current3dRenderMode !== 'undefined') {
      piece3D.applyRenderMode(current3dRenderMode);
  }
  if (typeof applyWaistPinsState === 'function') applyWaistPinsState();
  const zoneSel = document.getElementById('fitting-zone-select');
  if (zoneSel) zoneSel.value = zoneId;
    if (typeof refresh3dPiecePinsList === 'function') refresh3dPiecePinsList();


    currentStatusLog = `Деталь «${tpl.name}» размещена в зоне: ${zoneSpec.label} (${piece3D.particles.length} узлов сетки).`;
    if (typeof draw === 'function') draw();
}

function removeSelected3dGarmentPiece() {
    if (!fittingScene) return;
    const inst = getActivePatternInstanceFor3d();
    if (!inst) return;

    const idx = garmentPieces3D.findIndex(p => p.instanceId === inst.id);
    if (idx !== -1) {
        fittingScene.remove(garmentPieces3D[idx].group);
        garmentPieces3D[idx].dispose();
        garmentPieces3D.splice(idx, 1);
        currentStatusLog = "Деталь убрана с 3D-манекена.";
        if (typeof draw === 'function') draw();
    }
}
function clearAll3dGarmentPieces() {
    if (!fittingScene) return;
    garmentPieces3D.forEach(p => {
        fittingScene.remove(p.group);
        p.dispose();
    });
    garmentPieces3D = new Array();
    if (typeof refresh3dPiecePinsList === 'function') refresh3dPiecePinsList();
    currentStatusLog = "3D-манекен очищен от всех деталей.";
    if (typeof draw === 'function') draw();
}


document.addEventListener('DOMContentLoaded', () => {
    const vp = document.getElementById('fitting-3d-viewport');
    if (!vp) return;

    vp.addEventListener('pointerdown', (e) => {
        if (!is3dFittingOpen || !fittingCamera || !fittingMannequin || !showArrangementPoints) return;
        if (e.button !== 0) return;

        const rect = vp.getBoundingClientRect();
        if (!fittingRaycaster) fittingRaycaster = new THREE.Raycaster();
        if (!fittingMouseNDC) fittingMouseNDC = new THREE.Vector2();

        fittingMouseNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        fittingMouseNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

              fittingRaycaster.setFromCamera(fittingMouseNDC, fittingCamera);

      // Если активен режим «Ткань ✋» — пробуем схватить ближайшую точку на 3D-меше одежды
      if (typeof is3dClothGrabMode !== 'undefined' && is3dClothGrabMode && garmentPieces3D.length > 0) {
          const clothMeshes = garmentPieces3D.map(p => p.mesh).filter(Boolean);
          const clothHits = fittingRaycaster.intersectObjects(clothMeshes, false);
          if (clothHits.length > 0) {
              const hit = clothHits.at(0);
              const hitPiece = garmentPieces3D.find(p => p.mesh === hit.object);
              if (hitPiece && typeof startGrabbing3dClothAt === 'function') {
                  startGrabbing3dClothAt(hitPiece, hit.point);
                  return;
              }
          }
      }

      const hits = fittingRaycaster.intersectObjects(fittingMannequin.arrangementGroup.children, false);
      if (hits.length > 0 && hits.at(0).object.userData && hits.at(0).object.userData.id) {
          placeSelectedPatternOnMannequin(hits.at(0).object.userData.id);
      }
  });

  vp.addEventListener('pointermove', (e) => {
      if (!is3dFittingOpen || !isGrabbing3dCloth || !grabbed3dClothState || !fittingCamera) return;
      const rect = vp.getBoundingClientRect();
      fittingMouseNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      fittingMouseNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      updateGrabbing3dClothPointer(fittingMouseNDC);
  });

  window.addEventListener('pointerup', () => {
      if (typeof stopGrabbing3dCloth === 'function') {
          stopGrabbing3dCloth();
      }
  });

});
// =========================================================================
// ЭТАП 3: ИНСТРУМЕНТ «СШИВАНИЕ» (ГРАНИЦЫ ОТ/ДО + SHIFT-ДЛИНА + ПРИПУСКИ)
// =========================================================================

let is3dSewingMode = false;
let hovered3dSewingEdge = null;
let hovered3dSeamSideInfo = null; // { seamIndex, side: 'A' | 'B' }
let pending3dSewingEdgeA = null;
let active3dSeamIndex = -1;
let isDragging3dSeamHandle = false;
let dragged3dSeamHandle = null; // { seamIndex, side: 'A' | 'B', endType: 'start' | 'end' }

let garmentSeams3D = new Array();
let sewingLines3DGroup = null;

const SEAM_STITCH_COLORS = [
    '#00bcd4', // Бирюзовый
    '#ff9800', // Оранжевый
    '#8bc34a', // Салатовый
    '#e91e63', // Малиновый
    '#9c27b0', // Фиолетовый
    '#3f51b5', // Индиго
    '#009688', // Изумрудный
    '#ff5722'  // Коралловый
];

function toggle3dSewingMode() {
    if (currentWorkScreen !== 'patterns') {
        switchWorkScreen('patterns');
    }

    is3dSewingMode = !is3dSewingMode;
    hovered3dSewingEdge = null;
    hovered3dSeamSideInfo = null;
    pending3dSewingEdgeA = null;
    isDragging3dSeamHandle = false;
    dragged3dSeamHandle = null;

    const btnTop = document.getElementById('btn-toggle-3d-sewing');
    const winSewing = document.getElementById('sewing-3d-window');

    if (is3dSewingMode) {
        if (btnTop) btnTop.classList.add('btn-purple-active');
        if (winSewing) winSewing.style.display = 'flex';
        update3dSeamsUI();
        currentStatusLog = "Сшивание 🧵: кликните 2 среза. У активного шва тяните крайние точки или нажмите Shift на срезе для переноса длины.";
    } else {
        if (btnTop) btnTop.classList.remove('btn-purple-active');
        if (winSewing) winSewing.style.display = 'none';
        currentStatusLog = "Режим «Сшивание» отключен.";
    }
    if (typeof draw === 'function') draw();
}

function splitPolygonIntoSewingEdges(pts, inst, tpl, prefixKey, edgeKindLabel) {
    const edges = new Array();
    if (!pts || pts.length < 3) return edges;

    const localCenter = getPolygonCenter(tpl.points);
    const mapLocalToWorld = (pt) => {
        let mirY = inst.isMirrored ? (localCenter.y - (pt.y - localCenter.y)) : pt.y;
        return { x: inst.x + pt.x, y: inst.y + mirY };
    };

    const n = pts.length;
    const cornerIndices = new Array();
    for (let i = 0; i < n; i++) {
        const pPrev = pts[(i - 1 + n) % n];
        const pCurr = pts[i];
        const pNext = pts[(i + 1) % n];
        const v1x = pCurr.x - pPrev.x, v1y = pCurr.y - pPrev.y;
        const v2x = pNext.x - pCurr.x, v2y = pNext.y - pCurr.y;
        const l1 = Math.hypot(v1x, v1y), l2 = Math.hypot(v2x, v2y);
        if (l1 < 1e-4 || l2 < 1e-4) continue;
        const cosA = (v1x * v2x + v1y * v2y) / (l1 * l2);
               if (cosA < 0.90) {
            cornerIndices.push(i);
        }

    }
    if (cornerIndices.length < 3) {
        cornerIndices.length = 0;
        for (let i = 0; i < n; i++) cornerIndices.push(i);
    }

    const kCount = cornerIndices.length;
    for (let k = 0; k < kCount; k++) {
        const startIdx = cornerIndices.at(k);
        const endIdx = cornerIndices.at((k + 1) % kCount);

        const localPts = new Array();
        let cur = startIdx;
        while (true) {
            localPts.push({ x: pts.at(cur).x, y: pts.at(cur).y });
            if (cur === endIdx) break;
            cur = (cur + 1) % n;
        }

        if (localPts.length >= 2) {
            const worldPts = localPts.map(mapLocalToWorld);
            edges.push({
                instanceId: inst.id,
                templateId: tpl.id,
                templateName: tpl.name,
                edgeKey: `${prefixKey}_${k}`,
                edgeKindLabel: edgeKindLabel,
                localPts: localPts,
                worldPts: worldPts,
                lengthCm: computePolylineLengthCm(worldPts)
            });
        }
    }
    return edges;
}

function extractPatternSewingEdges(inst) {
    const tpl = patternTemplates.find(t => t.id === inst.templateId);
    if (!tpl || !tpl.points || tpl.points.length < 3) return new Array();

    const localCenter = getPolygonCenter(tpl.points);
    const mapLocalToWorld = (pt) => {
        let mirY = inst.isMirrored ? (localCenter.y - (pt.y - localCenter.y)) : pt.y;
        return { x: inst.x + pt.x, y: inst.y + mirY };
    };

    const seamEdges = splitPolygonIntoSewingEdges(tpl.points, inst, tpl, 'seam', 'шов');
    const allEdges = seamEdges.slice();

    if (tpl.seamAllowance > 0 && typeof calculatePolygonAllowance === 'function') {
        let clockSum = 0;
        for (let i = 0; i < tpl.points.length; i++) {
            const p1 = tpl.points[i];
            const p2 = tpl.points[(i + 1) % tpl.points.length];
            clockSum += (p2.x - p1.x) * (p2.y + p1.y);
        }
        const baseForAllow = clockSum > 0 ? tpl.points.slice().reverse() : tpl.points;
        const allowPoly = calculatePolygonAllowance(baseForAllow, tpl.seamAllowance, tpl.foldEdge || null);
        const allowEdges = splitPolygonIntoSewingEdges(allowPoly, inst, tpl, 'allow', 'припуск');
        allowEdges.forEach(ae => allEdges.push(ae));
    }

    if (tpl.darts && tpl.darts.length > 0) {
        tpl.darts.forEach((dartItem, dIdx) => {
            const dPoly = Array.isArray(dartItem) ? dartItem : (dartItem.poly || new Array());
            if (dPoly.length < 3) return;
            for (let i = 0; i < dPoly.length; i++) {
                const pA = dPoly.at(i);
                const pB = dPoly.at((i + 1) % dPoly.length);
                const localPts = new Array({ x: pA.x, y: pA.y }, { x: pB.x, y: pB.y });
                const worldPts = localPts.map(mapLocalToWorld);
                const lenCm = computePolylineLengthCm(worldPts);
                if (lenCm >= 1.5) {
                    allEdges.push({
                        instanceId: inst.id,
                        templateId: tpl.id,
                        templateName: tpl.name,
                        edgeKey: `dart_${dIdx}_${i}`,
                        edgeKindLabel: 'вытачка',
                        localPts: localPts,
                        worldPts: worldPts,
                        lengthCm: lenCm
                    });
                }
            }
        });
    }

    return allEdges;
}

function computePolylineLengthCm(pts) {
    const pxPerCm = (typeof PIXELS_PER_CM !== 'undefined' && PIXELS_PER_CM > 0) ? PIXELS_PER_CM : 10;
    let sumPx = 0;
    for (let i = 1; i < pts.length; i++) {
        sumPx += Math.hypot(pts.at(i).x - pts.at(i - 1).x, pts.at(i).y - pts.at(i - 1).y);
    }
    return sumPx / pxPerCm;
}

function distToPolyline2D(mx, my, pts) {
    let minD = Infinity;
    for (let i = 1; i < pts.length; i++) {
        const a = pts.at(i - 1);
        const b = pts.at(i);
        const dx = b.x - a.x, dy = b.y - a.y;
        const l2 = dx * dx + dy * dy;
        let d;
        if (l2 < 1e-6) {
            d = Math.hypot(mx - a.x, my - a.y);
        } else {
            const t = Math.max(0, Math.min(1, ((mx - a.x) * dx + (my - a.y) * dy) / l2));
            d = Math.hypot(mx - (a.x + t * dx), my - (a.y + t * dy));
        }
        if (d < minD) minD = d;
    }
    return minD;
}

// Проецирует произвольную точку (mx, my) на полилинию и возвращает параметр t в диапазоне [0..1]
function projectPointToPolylineRatio(mx, my, pts) {
    if (!pts || pts.length < 2) return 0;
    let total = 0;
    const cum = new Array(pts.length).fill(0);
    for (let i = 1; i < pts.length; i++) {
        total += Math.hypot(pts.at(i).x - pts.at(i - 1).x, pts.at(i).y - pts.at(i - 1).y);
        cum.splice(i, 1, total);
    }
    if (total < 1e-6) return 0;

    let bestDist = Infinity;
    let bestRatio = 0;
    for (let i = 1; i < pts.length; i++) {
        const a = pts.at(i - 1);
        const b = pts.at(i);
        const dx = b.x - a.x, dy = b.y - a.y;
        const l2 = dx * dx + dy * dy;
        const segT = l2 < 1e-6 ? 0 : Math.max(0, Math.min(1, ((mx - a.x) * dx + (my - a.y) * dy) / l2));
        const px = a.x + segT * dx;
        const py = a.y + segT * dy;
        const d = Math.hypot(mx - px, my - py);
        if (d < bestDist) {
            bestDist = d;
            const distAlong = cum.at(i - 1) + segT * (cum.at(i) - cum.at(i - 1));
            bestRatio = distAlong / total;
        }
    }
    return Math.max(0, Math.min(1, bestRatio));
}

// Вырезает участок полилинии от startT до endT (0..1)
function extractSubPolyline2D(pts, startT, endT) {
    const t0 = Math.max(0, Math.min(1, Math.min(startT, endT)));
    const t1 = Math.max(0, Math.min(1, Math.max(startT, endT)));
    if (!pts || pts.length < 2) return pts || new Array();

    let total = 0;
    const cum = new Array(pts.length).fill(0);
    for (let i = 1; i < pts.length; i++) {
        total += Math.hypot(pts.at(i).x - pts.at(i - 1).x, pts.at(i).y - pts.at(i - 1).y);
        cum.splice(i, 1, total);
    }
    if (total < 1e-6) return new Array(pts.at(0), pts.at(pts.length - 1));

    const sub = new Array();
    sub.push(getPointAlongPolyline2D(pts, t0));
    for (let i = 1; i < pts.length - 1; i++) {
        const r = cum.at(i) / total;
        if (r > t0 + 1e-4 && r < t1 - 1e-4) {
            sub.push({ x: pts.at(i).x, y: pts.at(i).y });
        }
    }
    sub.push(getPointAlongPolyline2D(pts, t1));
    return sub;
}

function getFreshSeamEdges(seam) {
    const instA = patternInstances.find(i => i.id === seam.edgeA.instanceId);
    const instB = patternInstances.find(i => i.id === seam.edgeB.instanceId);
    const curA = instA ? (extractPatternSewingEdges(instA).find(e => e.edgeKey === seam.edgeA.edgeKey) || seam.edgeA) : seam.edgeA;
    const curB = instB ? (extractPatternSewingEdges(instB).find(e => e.edgeKey === seam.edgeB.edgeKey) || seam.edgeB) : seam.edgeB;
    return { curA, curB };
}


function findClosestSewingEdgeAt(mx, my) {
    const tol = 11 / (zoom || 1);
    let bestEdge = null;
    let bestDist = tol;

    patternInstances.forEach(inst => {
        if (inst.isLayoutClone) return;
        const edges = extractPatternSewingEdges(inst);
        edges.forEach(edge => {
            const d = distToPolyline2D(mx, my, edge.worldPts);
            if (d < bestDist) {
                bestDist = d;
                bestEdge = edge;
            }
        });
    });
    return bestEdge;
}

function findExistingSeamSideAt(mx, my) {
    const tol = 13 / (zoom || 1);
    for (let idx = garmentSeams3D.length - 1; idx >= 0; idx--) {
        const seam = garmentSeams3D.at(idx);
        const { curA, curB } = getFreshSeamEdges(seam);
        const subA = extractSubPolyline2D(curA.worldPts, seam.startTA, seam.endTA);
        const subB = extractSubPolyline2D(curB.worldPts, seam.startTB, seam.endTB);
        if (distToPolyline2D(mx, my, subA) < tol) return { seamIndex: idx, side: 'A' };
        if (distToPolyline2D(mx, my, subB) < tol) return { seamIndex: idx, side: 'B' };
    }
    return null;
}

function tryStartDrag3dSeamHandle(mx, my) {
    if (active3dSeamIndex < 0 || active3dSeamIndex >= garmentSeams3D.length) return false;
    const seam = garmentSeams3D.at(active3dSeamIndex);
    const { curA, curB } = getFreshSeamEdges(seam);
    const hitRadius = 16 / (zoom || 1);

    const handles = new Array(
        { side: 'A', endType: 'start', pt: getPointAlongPolyline2D(curA.worldPts, seam.startTA) },
        { side: 'A', endType: 'end',   pt: getPointAlongPolyline2D(curA.worldPts, seam.endTA) },
        { side: 'B', endType: 'start', pt: getPointAlongPolyline2D(curB.worldPts, seam.startTB) },
        { side: 'B', endType: 'end',   pt: getPointAlongPolyline2D(curB.worldPts, seam.endTB) }
    );

    for (let h of handles) {
        if (Math.hypot(mx - h.pt.x, my - h.pt.y) <= hitRadius) {
            isDragging3dSeamHandle = true;
            dragged3dSeamHandle = { seamIndex: active3dSeamIndex, side: h.side, endType: h.endType };
            return true;
        }
    }
    return false;
}

function drag3dSeamHandleTo(mx, my) {
    if (!isDragging3dSeamHandle || !dragged3dSeamHandle) return;
    const seam = garmentSeams3D.at(dragged3dSeamHandle.seamIndex);
    if (!seam) return;

    const { curA, curB } = getFreshSeamEdges(seam);
    const targetEdge = dragged3dSeamHandle.side === 'A' ? curA : curB;
    const newT = projectPointToPolylineRatio(mx, my, targetEdge.worldPts);
    const minSpan = 0.03;

    if (dragged3dSeamHandle.side === 'A') {
        if (dragged3dSeamHandle.endType === 'start') {
            seam.startTA = Math.min(newT, seam.endTA - minSpan);
        } else {
            seam.endTA = Math.max(newT, seam.startTA + minSpan);
        }
    } else {
        if (dragged3dSeamHandle.endType === 'start') {
            seam.startTB = Math.min(newT, seam.endTB - minSpan);
        } else {
            seam.endTB = Math.max(newT, seam.startTB + minSpan);
        }
    }

    const lenACm = curA.lengthCm * Math.abs(seam.endTA - seam.startTA);
    const lenBCm = curB.lengthCm * Math.abs(seam.endTB - seam.startTB);
    currentStatusLog = `Граница шва #${dragged3dSeamHandle.seamIndex + 1}: A = ${lenACm.toFixed(1)} см | B = ${lenBCm.toFixed(1)} см.`;
    update3dSeamsUI();
    rebuild3dSewingVisualLines();
}

function finishDrag3dSeamHandle() {
    if (!isDragging3dSeamHandle) return;
    isDragging3dSeamHandle = false;
    dragged3dSeamHandle = null;
    if (typeof compileActiveSeamConstraints === 'function' && is3dSimulating) {
        compileActiveSeamConstraints();
    }
}

function matchHoveredSeamSideLengthWithShift() {
    let targetInfo = hovered3dSeamSideInfo;
    if (!targetInfo && active3dSeamIndex >= 0 && active3dSeamIndex < garmentSeams3D.length) {
        targetInfo = { seamIndex: active3dSeamIndex, side: 'B' };
    }
    if (!targetInfo) return false;

    const seam = garmentSeams3D.at(targetInfo.seamIndex);
    if (!seam) return false;

    active3dSeamIndex = targetInfo.seamIndex;
    const { curA, curB } = getFreshSeamEdges(seam);

    if (targetInfo.side === 'A') {
        const targetLenCm = curB.lengthCm * Math.abs(seam.endTB - seam.startTB);
        const neededRatio = Math.min(1, targetLenCm / (curA.lengthCm || 1));
        if (seam.startTA + neededRatio <= 1) {
            seam.endTA = seam.startTA + neededRatio;
        } else {
            seam.endTA = 1;
            seam.startTA = Math.max(0, 1 - neededRatio);
        }
        currentStatusLog = `Shift: длина среза A выровнена по парному шву (${targetLenCm.toFixed(1)} см).`;
    } else {
        const targetLenCm = curA.lengthCm * Math.abs(seam.endTA - seam.startTA);
        const neededRatio = Math.min(1, targetLenCm / (curB.lengthCm || 1));
        if (seam.startTB + neededRatio <= 1) {
            seam.endTB = seam.startTB + neededRatio;
        } else {
            seam.endTB = 1;
            seam.startTB = Math.max(0, 1 - neededRatio);
        }
        currentStatusLog = `Shift: длина среза B выровнена по парному шву (${targetLenCm.toFixed(1)} см).`;
    }

    update3dSeamsUI();
    rebuild3dSewingVisualLines();
    if (typeof compileActiveSeamConstraints === 'function' && is3dSimulating) {
        compileActiveSeamConstraints();
    }
    return true;
}
// Нажатие Ctrl в режиме сшивания: переворачивает направление пришивания (вверх ногами / без перекрута)
function flipActiveOrHovered3dSeamWithCtrl() {
    let targetIdx = -1;
    if (hovered3dSeamSideInfo && typeof hovered3dSeamSideInfo.seamIndex === 'number') {
        targetIdx = hovered3dSeamSideInfo.seamIndex;
    } else if (active3dSeamIndex >= 0 && active3dSeamIndex < garmentSeams3D.length) {
        targetIdx = active3dSeamIndex;
    }
    if (targetIdx < 0 || targetIdx >= garmentSeams3D.length) return false;

    const seam = garmentSeams3D.at(targetIdx);
    if (!seam) return false;

    active3dSeamIndex = targetIdx;
    seam.reversed = !seam.reversed;

    update3dSeamsUI();
    rebuild3dSewingVisualLines();
    if (typeof compileActiveSeamConstraints === 'function' && is3dSimulating) {
        compileActiveSeamConstraints();
    }
    currentStatusLog = `Ctrl: направление шва #${targetIdx + 1} перевёрнуто (${seam.reversed ? 'встречное / перевёрнутое' : 'прямое'}).`;
    return true;
}


function update3dSewingHover(mx, my) {
    hovered3dSeamSideInfo = findExistingSeamSideAt(mx, my);
    hovered3dSewingEdge = findClosestSewingEdgeAt(mx, my);
}

function handle3dSewingCanvasClick(mx, my) {
    if (!pending3dSewingEdgeA && hovered3dSeamSideInfo) {
        active3dSeamIndex = hovered3dSeamSideInfo.seamIndex;
        const seam = garmentSeams3D.at(active3dSeamIndex);
        const { curA, curB } = getFreshSeamEdges(seam);
        const lenA = curA.lengthCm * Math.abs(seam.endTA - seam.startTA);
        const lenB = curB.lengthCm * Math.abs(seam.endTB - seam.startTB);
        update3dSeamsUI();
        currentStatusLog = `Активен шов #${active3dSeamIndex + 1} (A: ${lenA.toFixed(1)} см, B: ${lenB.toFixed(1)} см). Тяните белые точки границ или нажмите Shift для переноса длины.`;
        return true;
    }

    const clickedEdge = findClosestSewingEdgeAt(mx, my);
    if (!clickedEdge) return false;

    if (!pending3dSewingEdgeA) {
        pending3dSewingEdgeA = clickedEdge;
        currentStatusLog = `Срез 1 выбран: «${clickedEdge.templateName}» [${clickedEdge.edgeKindLabel}] (${clickedEdge.lengthCm.toFixed(1)} см). Кликните парный срез!`;
        return true;
    }

    if (pending3dSewingEdgeA.instanceId === clickedEdge.instanceId && pending3dSewingEdgeA.edgeKey === clickedEdge.edgeKey) {
        pending3dSewingEdgeA = null;
        currentStatusLog = "Выбор первого среза отменён.";
        return true;
    }

    const edgeA = pending3dSewingEdgeA;
    const edgeB = clickedEdge;
      let reversed = false;
  const p3dA = garmentPieces3D.find(p => p.instanceId === edgeA.instanceId);
  const p3dB = garmentPieces3D.find(p => p.instanceId === edgeB.instanceId);

  if (p3dA && p3dB) {
      const idxA = p3dA.sampleParticleIndicesAlongLocalEdge(edgeA.localPts, 4);
      const idxB = p3dB.sampleParticleIndicesAlongLocalEdge(edgeB.localPts, 4);
      if (idxA.length >= 2 && idxB.length >= 2) {
          const a0 = p3dA.particles.at(idxA.at(0));
          const a1 = p3dA.particles.at(idxA.at(idxA.length - 1));
          const b0 = p3dB.particles.at(idxB.at(0));
          const b1 = p3dB.particles.at(idxB.at(idxB.length - 1));
          const dDirect3d = Math.hypot(a0.x - b0.x, a0.y - b0.y, a0.z - b0.z) + Math.hypot(a1.x - b1.x, a1.y - b1.y, a1.z - b1.z);
          const dRev3d = Math.hypot(a0.x - b1.x, a0.y - b1.y, a0.z - b1.z) + Math.hypot(a1.x - b0.x, a1.y - b0.y, a1.z - b0.z);
          reversed = dRev3d < dDirect3d;
      }
  } else {
      const aStart = edgeA.worldPts.at(0);
      const aEnd = edgeA.worldPts.at(edgeA.worldPts.length - 1);
      const bStart = edgeB.worldPts.at(0);
      const bEnd = edgeB.worldPts.at(edgeB.worldPts.length - 1);
      const directDist = Math.hypot(aStart.x - bStart.x, aStart.y - bStart.y) + Math.hypot(aEnd.x - bEnd.x, aEnd.y - bEnd.y);
      const reverseDist = Math.hypot(aStart.x - bEnd.x, aStart.y - bEnd.y) + Math.hypot(aEnd.x - bStart.x, aEnd.y - bStart.y);
      reversed = reverseDist < directDist;
  }


    const color = SEAM_STITCH_COLORS.at(garmentSeams3D.length % SEAM_STITCH_COLORS.length);
    const lenDiff = Math.abs(edgeA.lengthCm - edgeB.lengthCm);

    garmentSeams3D.push({
        id: 'seam_' + Date.now(),
        edgeA: edgeA,
        edgeB: edgeB,
        startTA: 0,
        endTA: 1,
        startTB: 0,
        endTB: 1,
        reversed: reversed,
        color: color
    });

    active3dSeamIndex = garmentSeams3D.length - 1;
    pending3dSewingEdgeA = null;
    update3dSeamsUI();
    rebuild3dSewingVisualLines();
    if (typeof compileActiveSeamConstraints === 'function' && is3dSimulating) {
        compileActiveSeamConstraints();
    }

    const diffNote = lenDiff > 0.3 ? ` (разница: ${lenDiff.toFixed(1)} см — нажмите Shift на срезе для выравнивания)` : ' (совпадают)';
    currentStatusLog = `Шов #${garmentSeams3D.length} создан${diffNote}. Тяните крайние точки для изменения границ!`;
    return true;
}

function handle3dSewingCanvasDblClick(mx, my) {
    if (garmentSeams3D.length === 0) return false;
    const tol = 14 / (zoom || 1);

    for (let idx = garmentSeams3D.length - 1; idx >= 0; idx--) {
        const seam = garmentSeams3D.at(idx);
        const { curA, curB } = getFreshSeamEdges(seam);
        const subA = extractSubPolyline2D(curA.worldPts, seam.startTA, seam.endTA);
        const subB = extractSubPolyline2D(curB.worldPts, seam.startTB, seam.endTB);

        let isHit = distToPolyline2D(mx, my, subA) < tol || distToPolyline2D(mx, my, subB) < tol;

        if (!isHit) {
            const steps = 10;
            for (let s = 0; s <= steps; s++) {
                const tA = s / steps;
                const tB = seam.reversed ? (1 - tA) : tA;
                const pA = getPointAlongPolyline2D(subA, tA);
                const pB = getPointAlongPolyline2D(subB, tB);
                if (distToPolyline2D(mx, my, new Array(pA, pB)) < tol) {
                    isHit = true;
                    break;
                }
            }
        }

        if (isHit) {
            remove3dSeamByIndex(idx);
            return true;
        }
    }
    return false;
}

function remove3dSeamByIndex(idx) {
    if (idx < 0 || idx >= garmentSeams3D.length) return;
    const removed = garmentSeams3D.splice(idx, 1).at(0);
    if (active3dSeamIndex === idx) active3dSeamIndex = garmentSeams3D.length - 1;
    else if (active3dSeamIndex > idx) active3dSeamIndex--;

    update3dSeamsUI();
    rebuild3dSewingVisualLines();
    if (typeof compileActiveSeamConstraints === 'function' && is3dSimulating) {
        compileActiveSeamConstraints();
    }
    currentStatusLog = `Шов «${removed.edgeA.templateName}» ↔ «${removed.edgeB.templateName}» удалён.`;
    if (typeof draw === 'function') draw();
}

function selectActive3dSeam(idx) {
    active3dSeamIndex = idx;
    update3dSeamsUI();
    if (typeof draw === 'function') draw();
}

function update3dSeamsUI() {
    const lbl = document.getElementById('lbl-3d-seams-count');
    if (lbl) lbl.textContent = garmentSeams3D.length;

    const listEl = document.getElementById('sewing-3d-seams-list');
    if (!listEl) return;

    if (garmentSeams3D.length === 0) {
        listEl.innerHTML = 'Нет созданных швов';
        return;
    }

    listEl.innerHTML = '';
    garmentSeams3D.forEach((seam, idx) => {
        const { curA, curB } = getFreshSeamEdges(seam);
        const lenA = (curA.lengthCm * Math.abs(seam.endTA - seam.startTA)).toFixed(1);
        const lenB = (curB.lengthCm * Math.abs(seam.endTB - seam.startTB)).toFixed(1);
        const isAct = idx === active3dSeamIndex;

        const row = document.createElement('div');
        row.onclick = () => selectActive3dSeam(idx);
        row.style.cssText = `display: flex; justify-content: space-between; align-items: center; gap: 6px; padding: 4px 6px; background: ${isAct ? '#fce4ec' : '#fff'}; border-radius: 7px; border-left: 4px solid ${seam.color}; font-size: 11px; cursor: pointer;`;
        row.innerHTML = `<span style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap;"> <b>#${idx + 1}</b> ${seam.edgeA.templateName} (${lenA}см) ↔ ${seam.edgeB.templateName} (${lenB}см) </span> <button type="button" onclick="event.stopPropagation(); remove3dSeamByIndex(${idx})" title="Удалить шов" style="background: #ffebee; color: #c62828; border: none; border-radius: 5px; padding: 2px 6px; cursor: pointer; font-weight: bold;">✖</button>`;
        listEl.appendChild(row);
    });
}

function undoLast3dSeam() {
    if (garmentSeams3D.length === 0) return;
    remove3dSeamByIndex(garmentSeams3D.length - 1);
}

function clearAll3dSeams() {
    garmentSeams3D = new Array();
    pending3dSewingEdgeA = null;
    active3dSeamIndex = -1;
    update3dSeamsUI();
    rebuild3dSewingVisualLines();
    if (typeof compileActiveSeamConstraints === 'function' && is3dSimulating) {
        compileActiveSeamConstraints();
    }
    currentStatusLog = "Все швы очищены.";
    if (typeof draw === 'function') draw();
}

function draw3dSewingOverlay(ctx, currentZoom) {
    const z = currentZoom || 1;

    garmentSeams3D.forEach((seam, idx) => {
        const { curA, curB } = getFreshSeamEdges(seam);
        const subA = extractSubPolyline2D(curA.worldPts, seam.startTA, seam.endTA);
        const subB = extractSubPolyline2D(curB.worldPts, seam.startTB, seam.endTB);
        const isAct = idx === active3dSeamIndex;

              ctx.save();
      ctx.strokeStyle = seam.color;
      ctx.lineWidth = (isAct ? 5.0 : 3.5) / z;

      const bothSubs = new Array(subA, subB);
      bothSubs.forEach(pts => {
          ctx.beginPath();
          pts.forEach((p, pIdx) => {
              if (pIdx === 0) ctx.moveTo(p.x, p.y);
              else ctx.lineTo(p.x, p.y);
          });
          ctx.stroke();
      });

            const steps = 10;
    ctx.lineWidth = 1.2 / z;
    ctx.setLineDash([4 / z, 4 / z]);
    for (let s = 0; s <= steps; s++) {
        const tA = s / steps;
        const tB = seam.reversed ? (1 - tA) : tA;
        const pA = getPointAlongPolyline2D(subA, tA);
        const pB = getPointAlongPolyline2D(subB, tB);
        ctx.beginPath();
        ctx.moveTo(pA.x, pA.y);
        ctx.lineTo(pB.x, pB.y);
        ctx.stroke();
    }
    ctx.setLineDash([]);

        if (isAct && is3dSewingMode) {
            const handlePts = new Array(
                getPointAlongPolyline2D(curA.worldPts, seam.startTA),
                getPointAlongPolyline2D(curA.worldPts, seam.endTA),
                getPointAlongPolyline2D(curB.worldPts, seam.startTB),
                getPointAlongPolyline2D(curB.worldPts, seam.endTB)
            );
            handlePts.forEach(hp => {
                ctx.beginPath();
                ctx.arc(hp.x, hp.y, 5.5 / z, 0, Math.PI * 2);
                ctx.fillStyle = '#ffffff';
                ctx.fill();
                ctx.lineWidth = 2.5 / z;
                ctx.strokeStyle = seam.color;
                ctx.stroke();
            });
        }

             if (hovered3dSeamSideInfo && hovered3dSeamSideInfo.seamIndex === idx) {
          const targetSub = hovered3dSeamSideInfo.side === 'A' ? subA : subB;
          const mid = getPointAlongPolyline2D(targetSub, 0.25);
          const fontSize = 10.5 / z;
          ctx.font = 'bold ' + fontSize + 'px sans-serif';
          const badgeText = 'Shift: длина | Ctrl: разворот';
          const textW = ctx.measureText(badgeText).width;
          const padX = 6 / z, padY = 4 / z;
          const boxX = mid.x - textW * 0.5 - padX;
          const boxY = mid.y - 24 / z;

          ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
          ctx.strokeStyle = seam.color;
          ctx.lineWidth = 1.2 / z;
          ctx.fillRect(boxX, boxY, textW + padX * 2, fontSize + padY * 2);
          ctx.strokeRect(boxX, boxY, textW + padX * 2, fontSize + padY * 2);

          ctx.fillStyle = '#880e4f';
          ctx.fillText(badgeText, boxX + padX, boxY + fontSize + padY * 0.6);
      }

        ctx.restore();
    });

    if (pending3dSewingEdgeA) {
        ctx.save();
        ctx.strokeStyle = '#ff1744';
        ctx.lineWidth = 5 / z;
        ctx.beginPath();
        pending3dSewingEdgeA.worldPts.forEach((p, idx) => {
            if (idx === 0) ctx.moveTo(p.x, p.y);
            else ctx.lineTo(p.x, p.y);
        });
        ctx.stroke();
        ctx.restore();
    }

    if (hovered3dSewingEdge && !hovered3dSeamSideInfo && !isDragging3dSeamHandle) {
        ctx.save();
        ctx.strokeStyle = '#00bcd4';
        ctx.lineWidth = 4.5 / z;
        ctx.beginPath();
        hovered3dSewingEdge.worldPts.forEach((p, idx) => {
            if (idx === 0) ctx.moveTo(p.x, p.y);
            else ctx.lineTo(p.x, p.y);
        });
        ctx.stroke();

        const midPt = getPointAlongPolyline2D(hovered3dSewingEdge.worldPts, 0.5);
        ctx.fillStyle = '#006064';
        ctx.font = 'bold ' + Math.max(10, 11 / z) + 'px sans-serif';
        ctx.fillText(`[${hovered3dSewingEdge.edgeKindLabel}] ${hovered3dSewingEdge.lengthCm.toFixed(1)} см`, midPt.x + 8 / z, midPt.y - 8 / z);
        ctx.restore();
    }
}

function getPointAlongPolyline2D(pts, ratio) {
    if (!pts || pts.length === 0) return { x: 0, y: 0 };
    if (pts.length === 1 || ratio <= 0) return pts.at(0);
    if (ratio >= 1) return pts.at(pts.length - 1);

    let total = 0;
    const lens = new Array(pts.length).fill(0);
    for (let i = 1; i < pts.length; i++) {
        total += Math.hypot(pts.at(i).x - pts.at(i - 1).x, pts.at(i).y - pts.at(i - 1).y);
        lens.splice(i, 1, total);
    }
    const target = ratio * total;
    for (let i = 1; i < pts.length; i++) {
        if (lens.at(i) >= target) {
            const prev = lens.at(i - 1);
            const seg = lens.at(i) - prev;
            const t = seg > 1e-6 ? (target - prev) / seg : 0;
            return {
                x: pts.at(i - 1).x + (pts.at(i).x - pts.at(i - 1).x) * t,
                y: pts.at(i - 1).y + (pts.at(i).y - pts.at(i - 1).y) * t
            };
        }
    }
    return pts.at(pts.length - 1);
}

function rebuild3dSewingVisualLines() {
    if (!fittingScene) return;
    if (sewingLines3DGroup) {
        fittingScene.remove(sewingLines3DGroup);
        sewingLines3DGroup.children.forEach(c => { if (c.geometry) c.geometry.dispose(); });
    }
    sewingLines3DGroup = new THREE.Group();
    sewingLines3DGroup.name = 'SewingLines3DGroup';

    garmentSeams3D.forEach(seam => {
        const pieceA = garmentPieces3D.find(p => p.instanceId === seam.edgeA.instanceId);
        const pieceB = garmentPieces3D.find(p => p.instanceId === seam.edgeB.instanceId);
        if (!pieceA || !pieceB) return;

        const subLocalA = extractSubPolyline2D(seam.edgeA.localPts, seam.startTA, seam.endTA);
        const subLocalB = extractSubPolyline2D(seam.edgeB.localPts, seam.startTB, seam.endTB);

        const idxListA = pieceA.sampleParticleIndicesAlongLocalEdge(subLocalA, 10);
        const idxListB = pieceB.sampleParticleIndicesAlongLocalEdge(subLocalB, 10);
        if (seam.reversed) idxListB.reverse();

        const linePts = new Array();
        const count = Math.min(idxListA.length, idxListB.length);
        for (let i = 0; i < count; i++) {
            const pA = pieceA.particles.at(idxListA.at(i));
            const pB = pieceB.particles.at(idxListB.at(i));
            if (pA && pB) {
                linePts.push(new THREE.Vector3(pA.x, pA.y, pA.z));
                linePts.push(new THREE.Vector3(pB.x, pB.y, pB.z));
            }
        }

        if (linePts.length >= 2) {
            const geo = new THREE.BufferGeometry().setFromPoints(linePts);
            const mat = new THREE.LineBasicMaterial({ color: seam.color });
            const lines = new THREE.LineSegments(geo, mat);
            sewingLines3DGroup.add(lines);
        }
    });

fittingScene.add(sewingLines3DGroup);
}
// этап 4 =========================================================================


let is3dSimulating = false;
let simStepCounter = 0;
let activeSeamConstraints = new Array();
let currentFabricSettings = {
    stretchStiffness: 0.96,
    bendStiffness: 0.55,
    gravity: -0.016,
    damping: 0.88
};

const FABRIC_PRESETS = {
    cotton: { stretchStiffness: 0.96, bendStiffness: 0.55, gravity: -0.016, damping: 0.88 },
    silk:   { stretchStiffness: 0.92, bendStiffness: 0.22, gravity: -0.013, damping: 0.90 },
    denim:  { stretchStiffness: 0.99, bendStiffness: 0.80, gravity: -0.022, damping: 0.86 }
};

function onFabricPresetChange() {
    const val = document.getElementById('fitting-fabric-preset')?.value || 'cotton';
    if (FABRIC_PRESETS[val]) {
        currentFabricSettings = Object.assign({}, FABRIC_PRESETS[val]);
    }
}

function toggle3dClothSimulation() {
    if (!is3dFittingOpen) {
        open3dFittingPanel();
    }

    if (garmentPieces3D.length === 0) {
        currentStatusLog = "Сначала разместите хотя бы одну деталь на 3D-манекене!";
        if (typeof draw === 'function') draw();
        return;
    }

    is3dSimulating = !is3dSimulating;
    const btn = document.getElementById('btn-toggle-3d-sim');

    if (is3dSimulating) {
        compileActiveSeamConstraints();
        if (btn) {
            btn.textContent = 'Пауза ⏸';
            btn.style.background = '#2e7d32';
        }
        currentStatusLog = `3D-симуляция запущена (${activeSeamConstraints.length} пар стяжек швов). Нажмите Пробел для паузы.`;
    } else {
        if (btn) {
            btn.textContent = 'Симуляция ▶';
            btn.style.background = '#d81b60';
        }
        currentStatusLog = "3D-симуляция на паузе.";
    }
    if (typeof draw === 'function') draw();
}

function reset3dGarmentPositions() {
    is3dSimulating = false;
    simStepCounter = 0;
    const btn = document.getElementById('btn-toggle-3d-sim');
    if (btn) {
        btn.textContent = 'Симуляция ▶';
        btn.style.background = '#d81b60';
    }
    garmentPieces3D.forEach(piece => piece.resetToInitialArrangement());
        applyWaistPinsState();

    rebuild3dSewingVisualLines();
    currentStatusLog = "Детали возвращены в исходную посадку вокруг манекена.";
    if (typeof draw === 'function') draw();
}

function compileActiveSeamConstraints() {
    activeSeamConstraints = new Array();
    garmentSeams3D.forEach(seam => {
        const pieceA = garmentPieces3D.find(p => p.instanceId === seam.edgeA.instanceId);
        const pieceB = garmentPieces3D.find(p => p.instanceId === seam.edgeB.instanceId);
        if (!pieceA || !pieceB) return;

                      const subLocalA = extractSubPolyline2D(seam.edgeA.localPts, seam.startTA, seam.endTA);
      const subLocalB = extractSubPolyline2D(seam.edgeB.localPts, seam.startTB, seam.endTB);
      const isSelfSeam = (pieceA.instanceId === pieceB.instanceId);

          const idxListA = pieceA.sampleParticleIndicesAlongLocalEdge(subLocalA, 64);
    const idxListB = pieceB.sampleParticleIndicesAlongLocalEdge(subLocalB, 64);
    if (seam.reversed) idxListB.reverse();

    const count = Math.min(idxListA.length, idxListB.length);
    for (let i = 0; i < count; i++) {
        const pA = pieceA.particles.at(idxListA.at(i));
        const pB = pieceB.particles.at(idxListB.at(i));
        if (pA && pB && pA !== pB) {
            activeSeamConstraints.push({ pA: pA, pB: pB, isSelfSeam: isSelfSeam });
        }
    }



    });
}

function step3dClothPhysics() {
    if (!is3dSimulating || garmentPieces3D.length === 0 || !fittingMannequin) return;

    simStepCounter++;
    const { stretchStiffness, bendStiffness, gravity, damping } = currentFabricSettings;

        // Фаза 1 (кадры 1..55): замыкаем пояс и вытачки внутри самих деталей (верх приколот авто-булавками)
  // Фаза 2 (кадры 56..95): сшиваем детали друг с другом с удерживанием верха на авто-булавках
  // Фаза 3 (после 95): авто-булавки отпускаются, включается гравитация и естественная посадка
  const allowCrossPieceSeams = simStepCounter > 55;
  const autoPinTopActive = simStepCounter <= 95;
  const effectiveGravity = simStepCounter < 95 ? 0.0 : gravity;

   // 1. Интегрирование Верле (инерция + трение о тело + гравитация)
  garmentPieces3D.forEach(piece => {
      const piecePinned = Boolean(isWaistTopPinned || piece.isTopPinned || autoPinTopActive);
      piece.particles.forEach(p => {
          p.pinned = Boolean(piecePinned && p.isTopEdge);
          if (p.pinned) return;



            const frictionDamping = p.onBody ? 0.25 : damping;
            const vx = (p.x - p.oldX) * frictionDamping;
            const vy = (p.y - p.oldY) * frictionDamping;
            const vz = (p.z - p.oldZ) * frictionDamping;

            p.oldX = p.x;
            p.oldY = p.y;
            p.oldZ = p.z;
            p.onBody = false;

            p.x += vx;
            p.y += vy + effectiveGravity;
            p.z += vz;
        });
    });

    // 2. Итерации солвера ограничений (сшивание швов + жёсткость ткани + коллизии с телом)
    const iterations = 10;
    for (let iter = 0; iter < iterations; iter++) {
              // А) Стягивание сшитых срезов (сначала внутри деталей, затем между деталями)
      for (let s = 0; s < activeSeamConstraints.length; s++) {
          const c = activeSeamConstraints.at(s);
          if (!c.isSelfSeam && !allowCrossPieceSeams) continue;
          const dx = c.pB.x - c.pA.x;

                      const dy = c.pB.y - c.pA.y;
          const dz = c.pB.z - c.pA.z;
          const dist = Math.hypot(dx, dy, dz);
          if (dist > 0.01) {
              if (c.pA.pinned && c.pB.pinned) continue;
              const pull = Math.min(0.45, ((dist - 0.01) / dist) * 0.52);
              const ox = dx * pull;
              const oy = dy * pull;
              const oz = dz * pull;
              if (!c.pA.pinned && !c.pB.pinned) {
                  c.pA.x += ox; c.pA.y += oy; c.pA.z += oz;
                  c.pB.x -= ox; c.pB.y -= oy; c.pB.z -= oz;
              } else if (!c.pA.pinned) {
                  c.pA.x += ox * 2; c.pA.y += oy * 2; c.pA.z += oz * 2;
              } else {
                  c.pB.x -= ox * 2; c.pB.y -= oy * 2; c.pB.z -= oz * 2;
              }
          }
      }

      // Б) Внутренние пружины растяжения и изгиба ткани
      garmentPieces3D.forEach(piece => {
          const pts = piece.particles;
          const springs = piece.springs;
          for (let i = 0; i < springs.length; i++) {
              const sp = springs.at(i);
              const p1 = pts.at(sp.i1);
              const p2 = pts.at(sp.i2);
              if (p1.pinned && p2.pinned) continue;

              const dx = p2.x - p1.x;
              const dy = p2.y - p1.y;
              const dz = p2.z - p1.z;
              const dist = Math.hypot(dx, dy, dz);
              if (dist < 1e-5) continue;

              const stiff = sp.type === 'bend' ? bendStiffness : stretchStiffness;
              const diff = ((dist - sp.restLen) / dist) * 0.5 * stiff;
              const ox = dx * diff;
              const oy = dy * diff;
              const oz = dz * diff;

              if (!p1.pinned && !p2.pinned) {
                  p1.x += ox; p1.y += oy; p1.z += oz;
                  p2.x -= ox; p2.y -= oy; p2.z -= oz;
              } else if (!p1.pinned) {
                  p1.x += ox * 2; p1.y += oy * 2; p1.z += oz * 2;
              } else {
                  p2.x -= ox * 2; p2.y -= oy * 2; p2.z -= oz * 2;
              }
          }

          // В) Коллизии с поверхностью манекена
          for (let i = 0; i < pts.length; i++) {
              const pt = pts.at(i);
              if (!pt.pinned) fittingMannequin.resolvePointCollision(pt);
                if (typeof apply3dClothGrabPull === 'function') apply3dClothGrabPull();
}
      });

    }

     // 3. Обновляем 3D-меши, карту натяжения (если активна) и динамические нити сшивания
  garmentPieces3D.forEach(piece => {
      piece.syncGeometryFromParticles();
      if (current3dRenderMode === 'stress') {
          piece.updateStressMapColors();
      }
  });
  rebuild3dSewingVisualLines();
}

let current3dRenderMode = 'solid';

function on3dRenderModeChange() {
    const sel = document.getElementById('fitting-render-mode');
    const legend = document.getElementById('fitting-stress-legend');
    current3dRenderMode = sel ? sel.value : 'solid';

    if (legend) {
        legend.style.display = current3dRenderMode === 'stress' ? 'flex' : 'none';
    }

    garmentPieces3D.forEach(piece => {
        piece.applyRenderMode(current3dRenderMode);
    });

    const modeNames = {
        solid: 'Ткань (Стандарт)',
        translucent: 'Полупрозрачный (Контроль посадки)',
        stress: 'Карта натяжения (Stress Map)'
    };
    currentStatusLog = `Режим отображения 3D: ${modeNames[current3dRenderMode] || current3dRenderMode}.`;
    if (typeof draw === 'function') draw();
}
let isWaistTopPinned = false;

function placeSelectedPatternFromDropdown() {
    const zoneSel = document.getElementById('fitting-zone-select');
    const zoneId = zoneSel ? zoneSel.value : 'front_chest';
    placeSelectedPatternOnMannequin(zoneId);
}

function applyWaistPinsState() {
    garmentPieces3D.forEach(piece => {
        let maxV = -Infinity;
        piece.particles.forEach(p => { if (p.v2d > maxV) maxV = p.v2d; });
        const pinThisPiece = Boolean(isWaistTopPinned || piece.isTopPinned);
        piece.particles.forEach(p => {
            p.pinned = Boolean(pinThisPiece && (maxV - p.v2d) <= 1.5);
        });
    });
}

function refresh3dPiecePinsList() {
    const box = document.getElementById('fitting-3d-pins-list');
    if (!box) return;

    if (garmentPieces3D.length === 0) {
        box.innerHTML = '<span style="color: #888; text-align: center;">Наденьте детали для выбора булавок</span>';
        return;
    }

    box.innerHTML = '';
    garmentPieces3D.forEach((piece, idx) => {
        const row = document.createElement('label');
        row.style.cssText = 'display: flex; align-items: center; gap: 6px; cursor: pointer; user-select: none; color: #4a2c38;';
        const checkedAttr = (isWaistTopPinned || piece.isTopPinned) ? 'checked' : '';
        row.innerHTML = `<input type="checkbox" ${checkedAttr} onchange="toggleSinglePieceTopPin('${piece.instanceId}', this.checked)" style="accent-color: #d81b60;"> <span style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">📌 <b>#${idx + 1}</b> ${piece.name}</span>`;
        box.appendChild(row);
    });
}

function toggleSinglePieceTopPin(instanceId, isChecked) {
    const piece = garmentPieces3D.find(p => p.instanceId === instanceId);
    if (!piece) return;
    piece.isTopPinned = Boolean(isChecked);
    if (!isChecked) {
        isWaistTopPinned = false;
        const btnAll = document.getElementById('btn-pin-waist-top');
        if (btnAll) btnAll.classList.remove('active');
    }
    applyWaistPinsState();
    currentStatusLog = isChecked
        ? `Булавки прикреплены к верхнему краю детали «${piece.name}».`
        : `Булавки сняты с детали «${piece.name}».`;
    if (typeof draw === 'function') draw();
}

function toggleWaistTopPins() {
    isWaistTopPinned = !isWaistTopPinned;
    const btn = document.getElementById('btn-pin-waist-top');
    if (btn) {
        if (isWaistTopPinned) btn.classList.add('active');
        else btn.classList.remove('active');
    }

    garmentPieces3D.forEach(p => { p.isTopPinned = isWaistTopPinned; });
    applyWaistPinsState();
    refresh3dPiecePinsList();

    currentStatusLog = isWaistTopPinned
        ? "Булавки: верхний край всех надетых деталей зафиксирован."
        : "Булавки сняты со всех деталей: ткань свободно реагирует на гравитацию.";
    if (typeof draw === 'function') draw();
}
let is3dClothGrabMode = false;
let isGrabbing3dCloth = false;
let grabbed3dClothState = null; // { piece, centerIdx, influenceNodes: [{ idx, weight }], dragPlane, targetPoint, markerMesh }

function toggle3dClothGrabMode() {
  is3dClothGrabMode = !is3dClothGrabMode;
  const btn = document.getElementById('btn-toggle-cloth-grab');
  const vp = document.getElementById('fitting-3d-viewport');

  if (is3dClothGrabMode) {
      if (btn) btn.classList.add('active');
      if (vp) vp.style.cursor = 'grab';
      currentStatusLog = "Режим «Ткань ✋» активен: зажмите ЛКМ на одежде и потяните, чтобы расправить посадку.";
  } else {
      stopGrabbing3dCloth();
      if (btn) btn.classList.remove('active');
      if (vp) vp.style.cursor = 'default';
      currentStatusLog = "Режим взаимодействия с тканью выключен (ЛКМ вращает камеру).";
  }
  if (typeof draw === 'function') draw();
}

function startGrabbing3dClothAt(piece, hitPoint) {
  if (!piece || !hitPoint || !fittingCamera) return;

  // Находим ближайшую вершину и соседние вершины в радиусе 5.5 см для плавного захвата складки
  let bestIdx = 0;
  let bestD = Infinity;
  for (let i = 0; i < piece.particles.length; i++) {
      const pt = piece.particles.at(i);
      const d = Math.hypot(pt.x - hitPoint.x, pt.y - hitPoint.y, pt.z - hitPoint.z);
      if (d < bestD) {
          bestD = d;
          bestIdx = i;
      }
  }

  const anchorPt = piece.particles.at(bestIdx);
  const radiusCm = 5.5;
  const influenceNodes = new Array();
  for (let i = 0; i < piece.particles.length; i++) {
      const pt = piece.particles.at(i);
      const d = Math.hypot(pt.x - anchorPt.x, pt.y - anchorPt.y, pt.z - anchorPt.z);
      if (d <= radiusCm) {
          const w = Math.cos((d / radiusCm) * (Math.PI * 0.5));
          influenceNodes.push({ idx: i, weight: w * w });
      }
  }

  // Плоскость перетаскивания перпендикулярно взгляду камеры через точку захвата
  const camDir = new THREE.Vector3();
  fittingCamera.getWorldDirection(camDir);
  const dragPlane = new THREE.Plane().setFromNormalAndCoplanarPoint(camDir.negate(), new THREE.Vector3(anchorPt.x, anchorPt.y, anchorPt.z));

  // Визуальный маркер-шарик в точке захвата
  const markerGeo = new THREE.SphereGeometry(0.95, 16, 12);
  const markerMat = new THREE.MeshBasicMaterial({ color: 0xff1744 });
  const markerMesh = new THREE.Mesh(markerGeo, markerMat);
  markerMesh.position.set(anchorPt.x, anchorPt.y, anchorPt.z);
  if (fittingScene) fittingScene.add(markerMesh);

  isGrabbing3dCloth = true;
  grabbed3dClothState = {
      piece: piece,
      centerIdx: bestIdx,
      influenceNodes: influenceNodes,
      dragPlane: dragPlane,
      targetPoint: new THREE.Vector3(anchorPt.x, anchorPt.y, anchorPt.z),
      markerMesh: markerMesh
  };

  if (fittingControls) fittingControls.enabled = false;
  const vp = document.getElementById('fitting-3d-viewport');
  if (vp) vp.style.cursor = 'grabbing';
}

function updateGrabbing3dClothPointer(ndcVec2) {
  if (!isGrabbing3dCloth || !grabbed3dClothState || !fittingCamera) return;
  if (!fittingRaycaster) fittingRaycaster = new THREE.Raycaster();

  fittingRaycaster.setFromCamera(ndcVec2, fittingCamera);
  const intersectPt = new THREE.Vector3();
  if (fittingRaycaster.ray.intersectPlane(grabbed3dClothState.dragPlane, intersectPt)) {
      grabbed3dClothState.targetPoint.copy(intersectPt);
      if (grabbed3dClothState.markerMesh) {
          grabbed3dClothState.markerMesh.position.copy(intersectPt);
      }

      // Если симуляция на паузе — делаем локальный шаг релаксации, чтобы ткань плавно тянулась за рукой
      if (!is3dSimulating && fittingMannequin) {
          for (let k = 0; k < 6; k++) {
              apply3dClothGrabPull();
              const pts = grabbed3dClothState.piece.particles;
              const springs = grabbed3dClothState.piece.springs;
              for (let s = 0; s < springs.length; s++) {
                  const sp = springs.at(s);
                  const p1 = pts.at(sp.i1);
                  const p2 = pts.at(sp.i2);
                  const dx = p2.x - p1.x, dy = p2.y - p1.y, dz = p2.z - p1.z;
                  const dist = Math.hypot(dx, dy, dz);
                  if (dist < 1e-5) continue;
                  const diff = ((dist - sp.restLen) / dist) * 0.45;
                  p1.x += dx * diff; p1.y += dy * diff; p1.z += dz * diff;
                  p2.x -= dx * diff; p2.y -= dy * diff; p2.z -= dz * diff;
              }
              for (let i = 0; i < pts.length; i++) {
                  fittingMannequin.resolvePointCollision(pts.at(i));
              }
          }
          grabbed3dClothState.piece.syncGeometryFromParticles();
          rebuild3dSewingVisualLines();
      }
  }
}

function apply3dClothGrabPull() {
  if (!isGrabbing3dCloth || !grabbed3dClothState) return;
  const { piece, centerIdx, influenceNodes, targetPoint } = grabbed3dClothState;
  const anchor = piece.particles.at(centerIdx);
  if (!anchor) return;

  const dx = targetPoint.x - anchor.x;
  const dy = targetPoint.y - anchor.y;
  const dz = targetPoint.z - anchor.z;

  for (let i = 0; i < influenceNodes.length; i++) {
      const item = influenceNodes.at(i);
      const pt = piece.particles.at(item.idx);
      if (!pt) continue;
      const pull = item.weight * 0.45;
      pt.x += dx * pull;
      pt.y += dy * pull;
      pt.z += dz * pull;
      pt.oldX = pt.x;
      pt.oldY = pt.y;
      pt.oldZ = pt.z;
  }
}

function stopGrabbing3dCloth() {
  if (grabbed3dClothState && grabbed3dClothState.markerMesh && fittingScene) {
      fittingScene.remove(grabbed3dClothState.markerMesh);
      if (grabbed3dClothState.markerMesh.geometry) grabbed3dClothState.markerMesh.geometry.dispose();
      if (grabbed3dClothState.markerMesh.material) grabbed3dClothState.markerMesh.material.dispose();
  }
  isGrabbing3dCloth = false;
  grabbed3dClothState = null;

  if (fittingControls) fittingControls.enabled = true;
  const vp = document.getElementById('fitting-3d-viewport');
  if (vp) vp.style.cursor = is3dClothGrabMode ? 'grab' : 'default';
}