// =========================================================================
// МОДУЛЬ js/digitizer.js: Векторизация чертежей и лекал (v3.7)
// =========================================================================

let digitizerSourceImg = new Image();
let digitizerHasImage = false;
let digitizerLastResult = null;
let digitizerClickSeed = null;
let digitizerBasePreviewImage = null;
let digitizerDragNodeIdx = -1;
let digitizerDidDrag = false;
let digitizerIgnoreNextClick = false;

function openDigitizerModal() {
    if (typeof currentWorkScreen !== 'undefined' && currentWorkScreen !== 'design') {
        switchWorkScreen('design');
    }
    const overlay = document.getElementById('digitizer-overlay');
    if (overlay) overlay.style.display = 'flex';
    bindDigitizerCanvasClick();
    toggleDigitizerScaleInputs();
}

function closeDigitizerModal() {
    const overlay = document.getElementById('digitizer-overlay');
    if (overlay) overlay.style.display = 'none';
}

function resetDigitizerPhotoFilters() {
    const bSlider = document.getElementById('digitizer-brightness');
    const cSlider = document.getElementById('digitizer-contrast');
    const bLbl = document.getElementById('lbl-dig-brightness');
    const cLbl = document.getElementById('lbl-dig-contrast');
    if (bSlider) bSlider.value = 0;
    if (cSlider) cSlider.value = 120;
    if (bLbl) bLbl.innerText = '0';
    if (cLbl) cLbl.innerText = '120%';
    if (digitizerHasImage) runDigitizerPreview();
}

function bindDigitizerCanvasClick() {
    const pCanvas = document.getElementById('digitizerPreviewCanvas');
    if (!pCanvas || pCanvas.dataset.clickBound === '1') return;
    pCanvas.dataset.clickBound = '1';
    pCanvas.style.cursor = 'crosshair';
    pCanvas.style.pointerEvents = 'auto';
    pCanvas.style.position = 'relative';
    pCanvas.style.zIndex = '10';
    pCanvas.title = 'Тянуть узел — подвинуть • Shift+ЛКМ по линии — Прямая/Безье • Shift+ЛКМ по узлу или ПКМ — удалить • Клик — выбрать деталь';

    const isEventOnPreviewCanvas = (e) => {
        const overlay = document.getElementById('digitizer-overlay');
        if (!overlay || overlay.style.display === 'none') return false;
        const rect = pCanvas.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) return false;
        return (
            e.clientX >= rect.left &&
            e.clientX <= rect.right &&
            e.clientY >= rect.top &&
            e.clientY <= rect.bottom
        );
    };

    const getCanvasCoords = (e) => {
        const rect = pCanvas.getBoundingClientRect();
        return {
            x: (e.clientX - rect.left) * (pCanvas.width / (rect.width || 1)),
            y: (e.clientY - rect.top) * (pCanvas.height / (rect.height || 1))
        };
    };

    const findHitNode = (pt, maxDist) => {
        if (!digitizerLastResult || !digitizerLastResult.nodes) return -1;
        let best = -1, dMin = maxDist;
        digitizerLastResult.nodes.forEach((n, idx) => {
            const d = Math.hypot(n.px - pt.x, n.py - pt.y);
            if (d < dMin) { dMin = d; best = idx; }
        });
        return best;
    };

    const findHitEdge = (pt, maxDist) => {
        if (!digitizerLastResult || !digitizerLastResult.edges) return -1;
        const { nodes, edges } = digitizerLastResult;
        let best = -1, dMin = maxDist;
        edges.forEach((e, idx) => {
            const a = nodes[e.n1], b = nodes[e.n2];
            if (!a || !b) return;
            let d = Infinity;
            if (e.type === 'bezier' && e.pcp1 && e.pcp2) {
                for (let s = 0; s <= 14; s++) {
                    const t = s / 14, mt = 1 - t;
                    const bx = mt * mt * mt * a.px + 3 * mt * mt * t * e.pcp1.x + 3 * mt * t * t * e.pcp2.x + t * t * t * b.px;
                    const by = mt * mt * mt * a.py + 3 * mt * mt * t * e.pcp1.y + 3 * mt * t * t * e.pcp2.y + t * t * t * b.py;
                    const distPt = Math.hypot(pt.x - bx, pt.y - by);
                    if (distPt < d) d = distPt;
                }
            } else {
                const inBox = pt.x >= Math.min(a.px, b.px) - maxDist && pt.x <= Math.max(a.px, b.px) + maxDist &&
                              pt.y >= Math.min(a.py, b.py) - maxDist && pt.y <= Math.max(a.py, b.py) + maxDist;
                if (inBox) d = pointToLineDistance(pt, { x: a.px, y: a.py }, { x: b.px, y: b.py });
            }
            if (d < dMin) { dMin = d; best = idx; }
        });
        return best;
    };

    window.addEventListener('mousedown', function (e) {
        if (!isEventOnPreviewCanvas(e)) return;
        e.stopImmediatePropagation();
        e.stopPropagation();
        if (!digitizerHasImage || !digitizerLastResult || e.button !== 0) return;

        const pt = getCanvasCoords(e);

        if (e.shiftKey || window.shiftPressed) {
            e.preventDefault();
            digitizerIgnoreNextClick = true;
            const nodeIdx = findHitNode(pt, 14);
            if (nodeIdx !== -1) {
                deleteHitNodeOrEdgeAt(nodeIdx, -1);
                return;
            }
            const edgeIdx = findHitEdge(pt, 16);
            if (edgeIdx !== -1) {
                togglePreviewEdgeLineBezier(edgeIdx, pt);
                return;
            }
            return;
        }

        const hitIdx = findHitNode(pt, 14);
        if (hitIdx !== -1) {
            e.preventDefault();
            digitizerDragNodeIdx = hitIdx;
            digitizerDidDrag = false;
            pCanvas.style.cursor = 'grabbing';
        }
    }, true);

    window.addEventListener('mousemove', function (e) {
        if (!digitizerHasImage || digitizerDragNodeIdx === -1 || !digitizerLastResult) return;
        e.stopImmediatePropagation();
        e.stopPropagation();

        const pt = getCanvasCoords(e);
        const node = digitizerLastResult.nodes[digitizerDragNodeIdx];
        if (!node) return;
        const dx = pt.x - node.px;
        const dy = pt.y - node.py;
        node.x += dx; node.y += dy;
        node.px = pt.x; node.py = pt.y;

        digitizerLastResult.edges.forEach(edge => {
            if (edge.type === 'bezier') {
                if (edge.n1 === digitizerDragNodeIdx && edge.cp1 && edge.pcp1) {
                    edge.cp1.x += dx; edge.cp1.y += dy;
                    edge.pcp1.x += dx; edge.pcp1.y += dy;
                }
                if (edge.n2 === digitizerDragNodeIdx && edge.cp2 && edge.pcp2) {
                    edge.cp2.x += dx; edge.cp2.y += dy;
                    edge.pcp2.x += dx; edge.pcp2.y += dy;
                }
            }
        });

        digitizerDidDrag = true;
        recalcDigitizerGlobalBbox();
        renderDigitizerPreviewOverlay();
    }, true);

    window.addEventListener('mouseup', function (e) {
        if (digitizerDragNodeIdx !== -1) {
            e.stopImmediatePropagation();
            digitizerDragNodeIdx = -1;
            pCanvas.style.cursor = 'crosshair';
        }
    }, true);

    window.addEventListener('contextmenu', function (e) {
        if (!isEventOnPreviewCanvas(e)) return;
        e.stopImmediatePropagation();
        e.stopPropagation();
        if (!digitizerHasImage || !digitizerLastResult) return;
        e.preventDefault();

        const pt = getCanvasCoords(e);
        const nodeIdx = findHitNode(pt, 14);
        const edgeIdx = nodeIdx === -1 ? findHitEdge(pt, 14) : -1;
        deleteHitNodeOrEdgeAt(nodeIdx, edgeIdx);
    }, true);

    window.addEventListener('click', function (e) {
        if (!isEventOnPreviewCanvas(e)) return;
        e.stopImmediatePropagation();
        e.stopPropagation();
        if (!digitizerHasImage) return;

        if (digitizerIgnoreNextClick) {
            digitizerIgnoreNextClick = false;
            return;
        }
        if (digitizerDidDrag) {
            digitizerDidDrag = false;
            return;
        }

        const pt = getCanvasCoords(e);
        digitizerClickSeed = { x: Math.round(pt.x), y: Math.round(pt.y) };
        runDigitizerPreview();
    }, true);

    window.addEventListener('dblclick', function (e) {
        if (!isEventOnPreviewCanvas(e)) return;
        e.stopImmediatePropagation();
        e.stopPropagation();
        if (!digitizerHasImage) return;
        digitizerClickSeed = null;
        runDigitizerPreview();
    }, true);
}
function togglePreviewEdgeLineBezier(edgeIdx, clickPt) {
    if (!digitizerLastResult || !digitizerLastResult.edges[edgeIdx]) return;
    const { nodes, edges } = digitizerLastResult;
    const edge = edges[edgeIdx];
    const a = nodes[edge.n1];
    const b = nodes[edge.n2];
    if (!a || !b) return;

    // Если уже кривая Безье — возвращаем обратно в прямую
    if (edge.type === 'bezier') {
        edges[edgeIdx] = { type: 'line', n1: edge.n1, n2: edge.n2 };
        renderDigitizerPreviewOverlay();
        return;
    }

    // Резервный вариант (если картинка недоступна или линия почти прямая)
    const makeManualFallback = () => {
        const dx = b.x - a.x, dy = b.y - a.y;
        const len = Math.hypot(dx, dy) || 1;
        let nx = -dy / len, ny = dx / len;
        if (clickPt) {
            const side = (clickPt.x - a.px) * nx + (clickPt.y - a.py) * ny;
            if (side < 0) { nx = -nx; ny = -ny; }
        }
        const bulge = Math.min(28, Math.max(10, len * 0.16));
        return {
            cp1: { x: a.x + dx * 0.33 + nx * bulge, y: a.y + dy * 0.33 + ny * bulge },
            cp2: { x: a.x + dx * 0.67 + nx * bulge, y: a.y + dy * 0.67 + ny * bulge },
            pcp1: { x: a.px + (b.px - a.px) * 0.33 + nx * bulge, y: a.py + (b.py - a.py) * 0.33 + ny * bulge },
            pcp2: { x: a.px + (b.px - a.px) * 0.67 + nx * bulge, y: a.py + (b.py - a.py) * 0.67 + ny * bulge }
        };
    };

    // Магнитная трассировка по предпросмотру (алгоритм Дейкстры между узлами a и b)
    const magnetic = traceMagneticPreviewBezier(a, b, clickPt);
    const res = magnetic || makeManualFallback();

    edges[edgeIdx] = {
        type: 'bezier',
        n1: edge.n1,
        n2: edge.n2,
        cp1: res.cp1,
        cp2: res.cp2,
        pcp1: res.pcp1,
        pcp2: res.pcp2
    };
    renderDigitizerPreviewOverlay();
}
function refineAutoDetectedBeziersWithMagnet(homographyH) {
    if (!digitizerLastResult || !digitizerBasePreviewImage) return;
    const { nodes, edges } = digitizerLastResult;
    const bezierSens = parseInt(document.getElementById('digitizer-bezier-sens')?.value ?? '65', 10);
    if (bezierSens <= 0) return;

    edges.forEach((edge, idx) => {
        const a = nodes[edge.n1];
        const b = nodes[edge.n2];
        if (!a || !b) return;

        const chordLen = Math.hypot(b.px - a.px, b.py - a.py);
        if (chordLen < 16) return;

        // Если ребро уже определено как Безье, берём середину текущей кривой как ориентир для Дейкстры,
        // чтобы магнитный поиск шёл строго по этой дуге и не перескакивал на соседние линии сетки
        let hintMid = null;
        if (edge.type === 'bezier' && edge.pcp1 && edge.pcp2) {
            hintMid = {
                x: 0.125 * a.px + 0.375 * edge.pcp1.x + 0.375 * edge.pcp2.x + 0.125 * b.px,
                y: 0.125 * a.py + 0.375 * edge.pcp1.y + 0.375 * edge.pcp2.y + 0.125 * b.py
            };
        } else {
            return; // Прямые оставляем прямыми (их можно сделать Безье вручную через Shift+ЛКМ)
        }

        const refined = traceMagneticPreviewBezier(a, b, hintMid, 18);
        if (!refined) return;

        const worldCp1 = homographyH ? applyHomography(homographyH, refined.pcp1) : refined.pcp1;
        const worldCp2 = homographyH ? applyHomography(homographyH, refined.pcp2) : refined.pcp2;

        edges[idx] = {
            type: 'bezier',
            n1: edge.n1,
            n2: edge.n2,
            cp1: worldCp1,
            cp2: worldCp2,
            pcp1: refined.pcp1,
            pcp2: refined.pcp2
        };
    });
}

function traceMagneticPreviewBezier(nodeA, nodeB, clickPt, customPad = null) {
    if (!digitizerBasePreviewImage) return null;
    const w = digitizerBasePreviewImage.width;
    const h = digitizerBasePreviewImage.height;
    const data = digitizerBasePreviewImage.data;

    const p0x = nodeA.px, p0y = nodeA.py;
    const p1x = nodeB.px, p1y = nodeB.py;
    const dist = Math.hypot(p1x - p0x, p1y - p0y);
    if (dist < 8) return null;

    // Вырезаем коридор вокруг отрезка с запасом 45% под изгиб дуги
   const pad = customPad !== null ? customPad : Math.max(24, Math.round(dist * 0.45));
    const minX = Math.max(0, Math.floor(Math.min(p0x, p1x) - pad));
    const minY = Math.max(0, Math.floor(Math.min(p0y, p1y) - pad));
    const maxX = Math.min(w - 1, Math.ceil(Math.max(p0x, p1x) + pad));
    const maxY = Math.min(h - 1, Math.ceil(Math.max(p0y, p1y) + pad));

    const gw = maxX - minX + 1;
    const gh = maxY - minY + 1;
    if (gw < 4 || gh < 4) return null;

    const lumArr = new Float32Array(gw * gh);
    let minLum = 255, maxLum = 0;
    for (let y = 0; y < gh; y++) {
        const srcRow = (minY + y) * w;
        const dstRow = y * gw;
        for (let x = 0; x < gw; x++) {
            const idx = (srcRow + minX + x) * 4;
            const lum = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
            lumArr[dstRow + x] = lum;
            if (lum < minLum) minLum = lum;
            if (lum > maxLum) maxLum = lum;
        }
    }

    // Градиент резкости границ (чтобы прилипать и к линиям, и к краям вырезанных деталей)
    const edgeArr = new Float32Array(gw * gh);
    let maxEdge = 1;
    for (let y = 1; y < gh - 1; y++) {
        for (let x = 1; x < gw - 1; x++) {
            const p = y * gw + x;
            const g = Math.abs(lumArr[p + 1] - lumArr[p - 1]) + Math.abs(lumArr[p + gw] - lumArr[p - gw]);
            edgeArr[p] = g;
            if (g > maxEdge) maxEdge = g;
        }
    }

    const bgMode = document.getElementById('digitizer-bg-mode')?.value || 'dark_on_light';
    const lumSpan = Math.max(15, maxLum - minLum);
    const costMap = new Float32Array(gw * gh);

    // Если пользователь кликнул сбоку от прямой, слегка поощряем поиск в сторону клика
    const chordDx = p1x - p0x, chordDy = p1y - p0y;
    const clickSide = clickPt ? ((clickPt.x - p0x) * (-chordDy) + (clickPt.y - p0y) * chordDx) : 0;

    for (let y = 0; y < gh; y++) {
        for (let x = 0; x < gw; x++) {
            const p = y * gw + x;
            const toneScore = bgMode === 'dark_on_light'
                ? 1.0 - (lumArr[p] - minLum) / lumSpan
                : (lumArr[p] - minLum) / lumSpan;
            const edgeScore = edgeArr[p] / maxEdge;
            let attraction = Math.max(toneScore, edgeScore * 1.15);

            // Небольшой приоритет стороне, куда кликнул пользователь (если рядом две линии)
            if (Math.abs(clickSide) > 3) {
                const wx = minX + x, wy = minY + y;
                const ptSide = (wx - p0x) * (-chordDy) + (wy - p0y) * chordDx;
                if (ptSide * clickSide < 0) attraction *= 0.78;
            }

            const penalty = Math.max(0, 1.0 - Math.min(1, attraction));
            costMap[p] = 1.0 + Math.pow(penalty, 2.0) * 45.0;
        }
    }

    const sx = Math.max(0, Math.min(gw - 1, Math.round(p0x - minX)));
    const sy = Math.max(0, Math.min(gh - 1, Math.round(p0y - minY)));
    const ex = Math.max(0, Math.min(gw - 1, Math.round(p1x - minX)));
    const ey = Math.max(0, Math.min(gh - 1, Math.round(p1y - minY)));

    const startIdx = sy * gw + sx;
    const endIdx = ey * gw + ex;
    if (startIdx === endIdx) return null;

    // Поиск пути Дейкстры по 8 направлениям
    const distGrid = new Float32Array(gw * gh).fill(Infinity);
    const parent = new Int32Array(gw * gh).fill(-1);
    const visited = new Uint8Array(gw * gh);
    distGrid[startIdx] = 0;

    const dx8 = [-1, 0, 1, -1, 1, -1, 0, 1];
    const dy8 = [-1, -1, -1, 0, 0, 1, 1, 1];
    const stepLen8 = [1.414, 1, 1.414, 1, 1, 1.414, 1, 1.414];

    const openList = [startIdx];
    while (openList.length > 0) {
        let bestPos = 0;
        for (let i = 1; i < openList.length; i++) {
            if (distGrid[openList[i]] < distGrid[openList[bestPos]]) bestPos = i;
        }
        const curr = openList[bestPos];
        openList[bestPos] = openList[openList.length - 1];
        openList.pop();

        if (visited[curr]) continue;
        visited[curr] = 1;
        if (curr === endIdx) break;

        const cx = curr % gw;
        const cy = (curr - cx) / gw;
        for (let k = 0; k < 8; k++) {
            const nx = cx + dx8[k];
            const ny = cy + dy8[k];
            if (nx < 0 || nx >= gw || ny < 0 || ny >= gh) continue;
            const nIdx = ny * gw + nx;
            if (visited[nIdx]) continue;

            const newCost = distGrid[curr] + costMap[nIdx] * stepLen8[k];
            if (newCost < distGrid[nIdx]) {
                distGrid[nIdx] = newCost;
                parent[nIdx] = curr;
                openList.push(nIdx);
            }
        }
    }

    if (parent[endIdx] === -1) return null;

    const pathPts = [];
    let traceIdx = endIdx;
    while (traceIdx !== -1) {
        const gx = traceIdx % gw;
        const gy = (traceIdx - gx) / gw;
        pathPts.push({ x: minX + gx, y: minY + gy });
        traceIdx = parent[traceIdx];
    }
    pathPts.reverse();
    pathPts[0] = { x: p0x, y: p0y };
    pathPts[pathPts.length - 1] = { x: p1x, y: p1y };

    if (pathPts.length < 4) return null;

    // Аппроксимируем найденный путь кубической кривой Безье
    const fitPreview = fitCubicBezierLeastSquares(pathPts);
    if (!fitPreview) return null;

    // Переводим экранные контрольные точки (px, py) в мировые координаты графа (x, y)
    const mapPreviewToWorld = (pt) => ({
        x: nodeA.x + (pt.x - nodeA.px),
        y: nodeA.y + (pt.y - nodeA.py)
    });

    return {
        pcp1: fitPreview.cp1,
        pcp2: fitPreview.cp2,
        cp1: mapPreviewToWorld(fitPreview.cp1),
        cp2: mapPreviewToWorld(fitPreview.cp2)
    };
}


function deleteHitNodeOrEdgeAt(nodeIdx, edgeIdx) {
    if (!digitizerLastResult) return;
    const { nodes, edges } = digitizerLastResult;

    if (nodeIdx !== -1) {
        const incident = [];
        edges.forEach((e, idx) => { if (e.n1 === nodeIdx || e.n2 === nodeIdx) incident.push(idx); });
        if (incident.length === 2) {
            const e1 = edges[incident[0]], e2 = edges[incident[1]];
            const u = (e1.n1 === nodeIdx) ? e1.n2 : e1.n1;
            const w = (e2.n1 === nodeIdx) ? e2.n2 : e2.n1;
            edges.splice(Math.max(incident[0], incident[1]), 1);
            edges.splice(Math.min(incident[0], incident[1]), 1);
            if (u !== w) edges.push({ type: 'line', n1: u, n2: w });
        } else {
            for (let i = edges.length - 1; i >= 0; i--) {
                if (edges[i].n1 === nodeIdx || edges[i].n2 === nodeIdx) edges.splice(i, 1);
            }
        }
        const compacted = compactGraph(nodes, edges);
        digitizerLastResult.nodes = compacted.nodes;
        digitizerLastResult.edges = compacted.edges;
        recalcDigitizerGlobalBbox();
        renderDigitizerPreviewOverlay();
        return;
    }

    if (edgeIdx !== -1) {
        edges.splice(edgeIdx, 1);
        const compacted = compactGraph(nodes, edges);
        digitizerLastResult.nodes = compacted.nodes;
        digitizerLastResult.edges = compacted.edges;
        recalcDigitizerGlobalBbox();
        renderDigitizerPreviewOverlay();
    }
}

function resetDigitizerPhotoFilters() {
    const bSlider = document.getElementById('digitizer-brightness');
    const cSlider = document.getElementById('digitizer-contrast');
    const bLbl = document.getElementById('lbl-dig-brightness');
    const cLbl = document.getElementById('lbl-dig-contrast');
    if (bSlider) bSlider.value = 0;
    if (cSlider) cSlider.value = 120;
    if (bLbl) bLbl.innerText = '0';
    if (cLbl) cLbl.innerText = '120%';
    if (digitizerHasImage) runDigitizerPreview();
}
function recalcDigitizerGlobalBbox() {
    if (!digitizerLastResult || digitizerLastResult.nodes.length === 0) return;
    let gMinX = Infinity, gMaxX = -Infinity, gMinY = Infinity, gMaxY = -Infinity;
    digitizerLastResult.nodes.forEach(n => {
        if (n.x < gMinX) gMinX = n.x;
        if (n.x > gMaxX) gMaxX = n.x;
        if (n.y < gMinY) gMinY = n.y;
        if (n.y > gMaxY) gMaxY = n.y;
    });
    digitizerLastResult.globalBbox = {
        minX: gMinX, maxX: gMaxX, minY: gMinY, maxY: gMaxY,
        width: Math.max(1, gMaxX - gMinX), height: Math.max(1, gMaxY - gMinY)
    };
}

function toggleDigitizerScaleInputs() {
    const mode = document.getElementById('digitizer-scale-mode')?.value || 'height_cm';
    const dimBox = document.getElementById('digitizer-dim-input-box');
    const lblDim = document.getElementById('lbl-dig-dim');
    if (mode === 'a4_sheet') {
        if (dimBox) dimBox.style.display = 'none';
    } else {
        if (dimBox) dimBox.style.display = 'block';
        if (lblDim) lblDim.textContent = (mode === 'width_cm') ? 'Ширина (см):' : 'Высота (см):';
    }
    if (digitizerHasImage) runDigitizerPreview();
}

function handleDigitizerFileUpload(input) {
    const file = input.files ? input.files.item(0) : null;
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function (e) {
        digitizerSourceImg = new Image();
        digitizerSourceImg.onload = function () {
            digitizerHasImage = true;
            digitizerClickSeed = null;
            bindDigitizerCanvasClick();
            autoDetectImageBackgroundMode();
            runDigitizerPreview();
        };
        digitizerSourceImg.src = e.target.result;
    };
    reader.readAsDataURL(file);
    input.value = '';
}

function autoDetectImageBackgroundMode() {
    const tmp = document.createElement('canvas');
    tmp.width = 64;
    tmp.height = 64;
    const tCtx = tmp.getContext('2d');
    tCtx.drawImage(digitizerSourceImg, 0, 0, 64, 64);
    const d = tCtx.getImageData(0, 0, 64, 64).data;
    let sum = 0;
    for (let x = 0; x < 64; x++) {
        const t = x * 4, b = (63 * 64 + x) * 4;
        sum += 0.299 * (d[t] + d[b]) + 0.587 * (d[t + 1] + d[b + 1]) + 0.114 * (d[t + 2] + d[b + 2]);
    }
    const bgSelect = document.getElementById('digitizer-bg-mode');
    const thrSlider = document.getElementById('digitizer-threshold');
    const thrLbl = document.getElementById('lbl-dig-threshold');
    if (sum / 128 > 165) {
        if (bgSelect) bgSelect.value = 'dark_on_light';
        if (thrSlider) thrSlider.value = 145;
        if (thrLbl) thrLbl.innerText = '145';
    } else {
        if (bgSelect) bgSelect.value = 'light_on_dark';
        if (thrSlider) thrSlider.value = 135;
        if (thrLbl) thrLbl.innerText = '135';
    }
}

function runDigitizerPreview() {
    const pCanvas = document.getElementById('digitizerPreviewCanvas');
    const statsEl = document.getElementById('digitizer-stats-info');
    if (!pCanvas || !digitizerHasImage || !digitizerSourceImg.width) return;

    bindDigitizerCanvasClick();
    const ctxP = pCanvas.getContext('2d', { willReadFrequently: true });
    const ratio = Math.min(860 / digitizerSourceImg.width, 560 / digitizerSourceImg.height);
    const w = Math.max(80, Math.round(digitizerSourceImg.width * ratio));
    const h = Math.max(80, Math.round(digitizerSourceImg.height * ratio));

    const brightnessVal = parseInt(document.getElementById('digitizer-brightness')?.value || '0', 10);
    const contrastVal = parseInt(document.getElementById('digitizer-contrast')?.value || '120', 10);

    pCanvas.width = w;
    pCanvas.height = h;
    ctxP.clearRect(0, 0, w, h);
    ctxP.save();
    ctxP.filter = `brightness(${100 + brightnessVal}%) contrast(${contrastVal}%)`;
    ctxP.drawImage(digitizerSourceImg, 0, 0, w, h);
    ctxP.restore();

    const data = ctxP.getImageData(0, 0, w, h).data;
    const bgMode = document.getElementById('digitizer-bg-mode')?.value || 'dark_on_light';
    const threshold = parseInt(document.getElementById('digitizer-threshold')?.value || '145', 10);
    const epsilonSlider = parseInt(document.getElementById('digitizer-epsilon')?.value || '10', 10);
    const bezierSens = parseInt(document.getElementById('digitizer-bezier-sens')?.value ?? '65', 10);
    const scaleMode = document.getElementById('digitizer-scale-mode')?.value || 'height_cm';

    const rawGray = new Float32Array(w * h);
    for (let i = 0, p = 0; i < data.length; i += 4, p++) {
        rawGray[p] = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    }
    const gray = gaussianBlur3x3(rawGray, w, h);

    let graphNodes = [];
    let graphEdges = [];
    let a4Box = null;
    let homographyH = null;

    if (bgMode === 'dark_on_light') {
        const blockRadius = Math.max(14, Math.round(Math.min(w, h) * 0.04));
        const contrastC = Math.max(14, (255 - threshold) * 0.42);
        let lineMask = adaptiveThresholdDarkLines(gray, w, h, blockRadius, contrastC, threshold);
        lineMask = morphClose(lineMask, w, h, 1);
        lineMask = removeSmallLineNoise(lineMask, w, h, 55);

        const skeleton = zhangSuenThinning(lineMask, w, h);
        const traced = traceSkeletonToGraph(skeleton, w, h, epsilonSlider, bezierSens);
        graphNodes = traced.nodes;
        graphEdges = traced.edges;

        if (digitizerClickSeed && graphNodes.length > 0) {
            const filtered = filterGraphBySeed(graphNodes, graphEdges, digitizerClickSeed.x, digitizerClickSeed.y);
            if (filtered.nodes.length > 0) {
                graphNodes = filtered.nodes;
                graphEdges = filtered.edges;
            }
        }
    } else {
        const blockRadius = Math.max(16, Math.round(Math.min(w, h) * 0.05));
        const integral = buildIntegralImage(gray, w, h);
        let mask = new Uint8Array(w * h);
        for (let y = 2; y < h - 2; y++) {
            for (let x = 2; x < w - 2; x++) {
                const idx = y * w + x;
                const localMean = getIntegralMean(integral, w, h, x, y, blockRadius);
                mask[idx] = (gray[idx] >= threshold || ((gray[idx] - localMean) > 18 && gray[idx] > threshold * 0.72)) ? 1 : 0;
            }
        }
        mask = morphClose(mask, w, h, 2);
        const outside = floodFillOutside(mask, w, h);
        for (let i = 0; i < w * h; i++) mask[i] = outside[i] === 0 ? 1 : 0;

        let components = extractComponentsFromMask(mask, w, h, Math.max(250, Math.round(w * h * 0.002)));
        components.sort((a, b) => b.area - a.area);

        let patternComps = components;
        if (scaleMode === 'a4_sheet' && components.length >= 2) {
            for (let comp of components) {
                const quad = detectQuadCorners(comp.contour, comp.bbox);
                if (quad) {
                    a4Box = comp.bbox;
                    homographyH = computeA4Homography(quad);
                    patternComps = components.filter(c => c !== comp);
                    break;
                }
            }
        }

        patternComps.forEach(comp => {
            const rectContour = homographyH ? comp.contour.map(p => applyHomography(homographyH, p)) : comp.contour;
            const smoothed = smoothContourMovingAverage(rectContour, 2);
            const verts = extractStructuralVertices(smoothed, epsilonSlider);
            if (verts.length < 3) return;
            const segs = buildSmartSegments(smoothed, verts, bezierSens);

            const baseIdx = graphNodes.length;
            verts.forEach(v => {
                const prevPt = homographyH ? applyInverseHomography(homographyH, v) : v;
                graphNodes.push({ x: v.x, y: v.y, px: prevPt.x, py: prevPt.y });
            });
            segs.forEach((s, i) => {
                const n1 = baseIdx + i;
                const n2 = baseIdx + ((i + 1) % verts.length);
                if (s.type === 'bezier') {
                    const pcp1 = homographyH ? applyInverseHomography(homographyH, s.cp1) : s.cp1;
                    const pcp2 = homographyH ? applyInverseHomography(homographyH, s.cp2) : s.cp2;
                    graphEdges.push({ type: 'bezier', n1, n2, cp1: s.cp1, cp2: s.cp2, pcp1, pcp2 });
                } else {
                    graphEdges.push({ type: 'line', n1, n2 });
                }
            });
        });

        if (digitizerClickSeed && graphNodes.length > 0) {
            const filtered = filterGraphBySeed(graphNodes, graphEdges, digitizerClickSeed.x, digitizerClickSeed.y);
            if (filtered.nodes.length > 0) {
                graphNodes = filtered.nodes;
                graphEdges = filtered.edges;
            }
        }
    }

    if (graphNodes.length === 0 || graphEdges.length === 0) {
        digitizerLastResult = null;
        if (statsEl) statsEl.textContent = "Линии чертежа не найдены! Попробуйте сдвинуть «Порог контраста».";
        return;
    }

    digitizerLastResult = {
        nodes: graphNodes,
        edges: graphEdges,
        globalBbox: { minX: 0, maxX: 1, minY: 0, maxY: 1, width: 1, height: 1 },
        a4Box,
        hasPerspectiveRectification: Boolean(homographyH)
    };
    recalcDigitizerGlobalBbox();
    digitizerBasePreviewImage = ctxP.getImageData(0, 0, w, h);
    refineAutoDetectedBeziersWithMagnet(homographyH);
    renderDigitizerPreviewOverlay();
}

function renderDigitizerPreviewOverlay() {
    const pCanvas = document.getElementById('digitizerPreviewCanvas');
    const statsEl = document.getElementById('digitizer-stats-info');
    if (!pCanvas || !digitizerLastResult) return;

    const ctxP = pCanvas.getContext('2d');
    const w = pCanvas.width, h = pCanvas.height;
    const { nodes, edges } = digitizerLastResult;

    if (digitizerBasePreviewImage) {
        ctxP.putImageData(digitizerBasePreviewImage, 0, 0);
    }

    ctxP.save();
    ctxP.globalAlpha = 0.25;
    ctxP.fillStyle = '#000000';
    ctxP.fillRect(0, 0, w, h);
    ctxP.globalAlpha = 1.0;

    let totalLines = 0, totalBeziers = 0;

    edges.forEach(edge => {
        const a = nodes[edge.n1];
        const b = nodes[edge.n2];
        if (!a || !b) return;

        ctxP.beginPath();
        ctxP.moveTo(a.px, a.py);
        if (edge.type === 'bezier') {
            totalBeziers++;
            ctxP.strokeStyle = '#ff4081';
            ctxP.lineWidth = 2.4;
            ctxP.bezierCurveTo(edge.pcp1.x, edge.pcp1.y, edge.pcp2.x, edge.pcp2.y, b.px, b.py);
        } else {
            totalLines++;
            ctxP.strokeStyle = '#00e5ff';
            ctxP.lineWidth = 2.4;
            ctxP.lineTo(b.px, b.py);
        }
        ctxP.stroke();
    });

    nodes.forEach(pt => {
        ctxP.beginPath();
        ctxP.arc(pt.px, pt.py, 4.2, 0, Math.PI * 2);
        ctxP.fillStyle = '#ffffff';
        ctxP.fill();
        ctxP.strokeStyle = '#d81b60';
        ctxP.lineWidth = 1.8;
        ctxP.stroke();
    });

    if (digitizerClickSeed) {
        ctxP.beginPath();
        ctxP.arc(digitizerClickSeed.x, digitizerClickSeed.y, 5, 0, Math.PI * 2);
        ctxP.fillStyle = '#ffea00';
        ctxP.fill();
        ctxP.strokeStyle = '#000000';
        ctxP.lineWidth = 1.5;
        ctxP.stroke();
    }

    ctxP.restore();

    if (statsEl) {
        const modeHint = digitizerClickSeed
            ? ' • Выделен фрагмент (2×клик — сброс)'
            : ' • Тянуть узел — подвинуть • Shift+ЛКМ по линии — Прямая/Безье • ПКМ — удалить';
        statsEl.textContent = `Узлов: ${nodes.length} • Прямых: ${totalLines} • Безье: ${totalBeziers}${modeHint}`;
    }
}

// =========================================================================
// СКЕЛЕТИЗАЦИЯ ЗОНГА-СУНЯ И ПОСТРОЕНИЕ ГРАФА
// =========================================================================

function zhangSuenThinning(srcMask, w, h) {
    const img = new Uint8Array(srcMask);
    const toRemove = new Uint8Array(w * h);
    let hasChanged = true, maxIter = 45;

    while (hasChanged && maxIter-- > 0) {
        hasChanged = false;
        for (let step = 0; step < 2; step++) {
            toRemove.fill(0);
            for (let y = 1; y < h - 1; y++) {
                const row = y * w;
                for (let x = 1; x < w - 1; x++) {
                    const idx = row + x;
                    if (img[idx] === 0) continue;
                    const p2 = img[idx - w], p3 = img[idx - w + 1], p4 = img[idx + 1], p5 = img[idx + w + 1];
                    const p6 = img[idx + w], p7 = img[idx + w - 1], p8 = img[idx - 1], p9 = img[idx - w - 1];
                    const B = p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9;
                    if (B < 2 || B > 6) continue;
                    const A = (p2 === 0 && p3 === 1 ? 1 : 0) + (p3 === 0 && p4 === 1 ? 1 : 0) +
                              (p4 === 0 && p5 === 1 ? 1 : 0) + (p5 === 0 && p6 === 1 ? 1 : 0) +
                              (p6 === 0 && p7 === 1 ? 1 : 0) + (p7 === 0 && p8 === 1 ? 1 : 0) +
                              (p8 === 0 && p9 === 1 ? 1 : 0) + (p9 === 0 && p2 === 1 ? 1 : 0);
                    const cond = (step === 0) ? (p2 * p4 * p6 === 0 && p4 * p6 * p8 === 0) : (p2 * p4 * p8 === 0 && p2 * p6 * p8 === 0);
                    if (A === 1 && cond) { toRemove[idx] = 1; hasChanged = true; }
                }
            }
            for (let i = 0; i < w * h; i++) if (toRemove[i]) img[i] = 0;
        }
    }
    return img;
}

function traceSkeletonToGraph(skel, w, h, epsilonSlider, bezierSens) {
    const dirX = new Int8Array([-1, 0, 1, -1, 1, -1, 0, 1]);
    const dirY = new Int8Array([-1, -1, -1, 0, 0, 1, 1, 1]);
    const rawJunctions = new Array();

    for (let y = 1; y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) {
            const idx = y * w + x;
            if (skel[idx] === 0) continue;
            let deg = 0;
            for (let k = 0; k < 8; k++) if (skel[(y + dirY[k]) * w + (x + dirX[k])] === 1) deg++;
            if (deg === 1 || deg >= 3) rawJunctions.push({ x, y, idx });
        }
    }

    const pixelToNodeId = new Int32Array(w * h).fill(-1);
    const nodes = new Array();

    for (let i = 0; i < rawJunctions.length; i++) {
        const p = rawJunctions[i];
        if (pixelToNodeId[p.idx] !== -1) continue;
        const q = [p];
        const nodeId = nodes.length;
        pixelToNodeId[p.idx] = nodeId;
        let sumX = 0, sumY = 0;

        for (let head = 0; head < q.length; head++) {
            const curr = q[head];
            sumX += curr.x; sumY += curr.y;
            for (let j = i + 1; j < rawJunctions.length; j++) {
                const cand = rawJunctions[j];
                if (pixelToNodeId[cand.idx] === -1 && Math.hypot(cand.x - curr.x, cand.y - curr.y) <= 5) {
                    pixelToNodeId[cand.idx] = nodeId;
                    q.push(cand);
                }
            }
        }
        nodes.push({ x: sumX / q.length, y: sumY / q.length, px: sumX / q.length, py: sumY / q.length });
    }

    const visitedEdge = new Uint8Array(w * h);
    const rawPolylines = new Array();
    const getNeighbors = (x, y) => {
        const res = new Array();
        for (let k = 0; k < 8; k++) {
            const nx = x + dirX[k], ny = y + dirY[k];
            if (nx >= 0 && nx < w && ny >= 0 && ny < h && skel[ny * w + nx] === 1) res.push({ x: nx, y: ny, idx: ny * w + nx });
        }
        return res;
    };

    for (let i = 0; i < rawJunctions.length; i++) {
        const startPx = rawJunctions[i];
        const startNodeId = pixelToNodeId[startPx.idx];
        const nbrs = getNeighbors(startPx.x, startPx.y);

        for (let nb of nbrs) {
            if (pixelToNodeId[nb.idx] !== -1 || visitedEdge[nb.idx] === 1) continue;
            const chain = [{ x: nodes[startNodeId].x, y: nodes[startNodeId].y }];
            let prevIdx = startPx.idx, curr = nb, endNodeId = -1;

            while (curr) {
                visitedEdge[curr.idx] = 1;
                chain.push({ x: curr.x, y: curr.y });
                if (pixelToNodeId[curr.idx] !== -1) {
                    endNodeId = pixelToNodeId[curr.idx];
                    chain[chain.length - 1] = { x: nodes[endNodeId].x, y: nodes[endNodeId].y };
                    break;
                }
                const nextNbrs = getNeighbors(curr.x, curr.y).filter(n => n.idx !== prevIdx);
                if (nextNbrs.length === 0) break;
                const juncNext = nextNbrs.find(n => pixelToNodeId[n.idx] !== -1 && pixelToNodeId[n.idx] !== startNodeId);
                if (juncNext) {
                    endNodeId = pixelToNodeId[juncNext.idx];
                    chain.push({ x: nodes[endNodeId].x, y: nodes[endNodeId].y });
                    break;
                }
                const unvisitedNext = nextNbrs.find(n => visitedEdge[n.idx] === 0);
                if (!unvisitedNext) break;
                prevIdx = curr.idx; curr = unvisitedNext;
            }

            if (chain.length >= 4 && (endNodeId !== -1 || chain.length >= 14)) {
                if (endNodeId === -1) {
                    const lastPt = chain[chain.length - 1];
                    endNodeId = nodes.length;
                    nodes.push({ x: lastPt.x, y: lastPt.y, px: lastPt.x, py: lastPt.y });
                }
                rawPolylines.push({ startNodeId, endNodeId, pts: chain });
            }
        }
    }

    for (let y = 1; y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) {
            const idx = y * w + x;
            if (skel[idx] === 1 && pixelToNodeId[idx] === -1 && visitedEdge[idx] === 0) {
                const loop = new Array();
                let curr = { x, y, idx }, prevIdx = -1;
                while (curr && visitedEdge[curr.idx] === 0) {
                    visitedEdge[curr.idx] = 1;
                    loop.push({ x: curr.x, y: curr.y });
                    const nexts = getNeighbors(curr.x, curr.y).filter(n => n.idx !== prevIdx && visitedEdge[n.idx] === 0);
                    prevIdx = curr.idx;
                    curr = nexts.length > 0 ? nexts[0] : null;
                }
                if (loop.length >= 16) {
                    const loopNodeId = nodes.length;
                    const firstPt = loop[0];
                    nodes.push({ x: firstPt.x, y: firstPt.y, px: firstPt.x, py: firstPt.y });
                    loop.push({ x: firstPt.x, y: firstPt.y });
                    rawPolylines.push({ startNodeId: loopNodeId, endNodeId: loopNodeId, pts: loop });
                }
            }
        }
    }

    const edges = new Array();
    const allowBezier = bezierSens > 0;
    const minRatio = 0.12 - (bezierSens / 100) * 0.112;
    const minDevPx = 5.5 - (bezierSens / 100) * 4.4;
    const angleThreshRad = ((146 - (epsilonSlider / 40) * 26) * Math.PI) / 180;
    const straightTolPx = Math.max(2.4, epsilonSlider * 0.32);

    rawPolylines.forEach(poly => {
        const pts = smoothOpenPolyline(poly.pts, 3);
        const startPt = { x: nodes[poly.startNodeId].x, y: nodes[poly.startNodeId].y };
        const endPt = { x: nodes[poly.endNodeId].x, y: nodes[poly.endNodeId].y };
        const fullChord = Math.hypot(endPt.x - startPt.x, endPt.y - startPt.y);

        let fullMaxDev = 0;
        for (let k = 1; k < pts.length - 1; k++) {
            const dev = pointToLineDistance(pts[k], startPt, endPt);
            if (dev > fullMaxDev) fullMaxDev = dev;
        }

        if (poly.startNodeId !== poly.endNodeId && fullChord > 6 && fullMaxDev <= Math.max(straightTolPx, fullChord * 0.022)) {
            edges.push({ type: 'line', n1: poly.startNodeId, n2: poly.endNodeId });
            return;
        }

        const cornerIndices = findOpenPolylineCorners(pts, angleThreshRad, straightTolPx);
        let currStartNode = poly.startNodeId;

        for (let c = 0; c <= cornerIndices.length; c++) {
            const i0 = (c === 0) ? 0 : cornerIndices[c - 1];
            const i1 = (c === cornerIndices.length) ? pts.length - 1 : cornerIndices[c];
            if (i1 <= i0) continue;

            const currEndNode = (c === cornerIndices.length) ? poly.endNodeId : findOrCreateNode(nodes, pts[i1].x, pts[i1].y, 6);
            if (currStartNode === currEndNode && (i1 - i0) < 12) continue;

            const subPts = pts.slice(i0, i1 + 1);
            subPts[0] = { x: nodes[currStartNode].x, y: nodes[currStartNode].y };
            subPts[subPts.length - 1] = { x: nodes[currEndNode].x, y: nodes[currEndNode].y };

            const p1 = subPts.at(0), p2 = subPts[subPts.length - 1];
            const chordLen = Math.hypot(p2.x - p1.x, p2.y - p1.y);
            let maxDev = 0;
            for (let k = 1; k < subPts.length - 1; k++) {
                const dev = pointToLineDistance(subPts[k], p1, p2);
                if (dev > maxDev) maxDev = dev;
            }

            if (maxDev <= Math.max(straightTolPx, chordLen * 0.025)) {
                edges.push({ type: 'line', n1: currStartNode, n2: currEndNode });
                currStartNode = currEndNode;
                continue;
            }

            if (allowBezier && chordLen > 12 && maxDev > Math.max(minDevPx, straightTolPx) && (maxDev / (chordLen || 1)) > minRatio && subPts.length >= 4) {
                const fit = fitCubicBezierLeastSquares(subPts);
                if (fit) {
                    edges.push({ type: 'bezier', n1: currStartNode, n2: currEndNode, cp1: fit.cp1, cp2: fit.cp2, pcp1: fit.cp1, pcp2: fit.cp2 });
                    currStartNode = currEndNode;
                    continue;
                }
            }
            edges.push({ type: 'line', n1: currStartNode, n2: currEndNode });
            currStartNode = currEndNode;
        }
    });

    mergeCollinearGraphEdges(nodes, edges, 8.5);
    straightenTJunctions(nodes, edges);
    sharpenGraphCorners(nodes, edges);
    snapOrthogonalGraphEdges(nodes, edges);
    return compactGraph(nodes, edges);
}

function straightenTJunctions(nodes, edges) {
    const cosStraight = Math.cos((166 * Math.PI) / 180);
    for (let v = 0; v < nodes.length; v++) {
        const inc = new Array();
        for (let i = 0; i < edges.length; i++) {
            if (edges[i].n1 === v || edges[i].n2 === v) inc.push(edges[i]);
        }
        if (inc.length !== 3) continue;

        for (let a = 0; a < 3; a++) {
            for (let b = a + 1; b < 3; b++) {
                if (inc[a].type !== 'line' || inc[b].type !== 'line') continue;
                const u = inc[a].n1 === v ? inc[a].n2 : inc[a].n1;
                const w = inc[b].n1 === v ? inc[b].n2 : inc[b].n1;
                const pU = nodes[u], pV = nodes[v], pW = nodes[w];
                const l1 = Math.hypot(pU.x - pV.x, pU.y - pV.y);
                const l2 = Math.hypot(pW.x - pV.x, pW.y - pV.y);
                if (l1 < 8 || l2 < 8) continue;

                const cosA = ((pU.x - pV.x) * (pW.x - pV.x) + (pU.y - pV.y) * (pW.y - pV.y)) / (l1 * l2);
                if (cosA <= cosStraight) {
                    const dx = pW.x - pU.x, dy = pW.y - pU.y;
                    const lenSq = dx * dx + dy * dy;
                    if (lenSq > 1e-4) {
                        const t = Math.max(0.05, Math.min(0.95, ((pV.x - pU.x) * dx + (pV.y - pU.y) * dy) / lenSq));
                        pV.x = pV.px = pU.x + t * dx;
                        pV.y = pV.py = pU.y + t * dy;
                    }
                }
            }
        }
    }
}

function sharpenGraphCorners(nodes, edges) {
    for (let v = 0; v < nodes.length; v++) {
        const inc = new Array();
        for (let i = 0; i < edges.length; i++) {
            if (edges[i].n1 === v || edges[i].n2 === v) inc.push(edges[i]);
        }
        if (inc.length !== 2 || inc.at(0).type !== 'line' || inc.at(1).type !== 'line') continue;

        const e0 = inc.at(0), e1 = inc.at(1);
        const u = e0.n1 === v ? e0.n2 : e0.n1;
        const w = e1.n1 === v ? e1.n2 : e1.n1;
        const p1 = nodes[u], pV = nodes[v], p2 = nodes[w];

        const d1x = pV.x - p1.x, d1y = pV.y - p1.y;
        const d2x = pV.x - p2.x, d2y = pV.y - p2.y;
        const l1 = Math.hypot(d1x, d1y), l2 = Math.hypot(d2x, d2y);
        if (l1 < 14 || l2 < 14) continue;

        const denom = d1x * d2y - d1y * d2x;
        const sinAngle = Math.abs(denom) / (l1 * l2);
        if (sinAngle < 0.25) continue;

        const t = ((p2.x - p1.x) * d2y - (p2.y - p1.y) * d2x) / denom;
        const ix = p1.x + t * d1x;
        const iy = p1.y + t * d1y;
        const shift = Math.hypot(ix - pV.x, iy - pV.y);

        if (shift > 0.3 && shift <= 5.5) {
            pV.x = pV.px = ix;
            pV.y = pV.py = iy;
        }
    }
}

function findOrCreateNode(nodes, x, y, snapDist) {
    for (let i = 0; i < nodes.length; i++) {
        if (Math.hypot(nodes[i].x - x, nodes[i].y - y) <= snapDist) return i;
    }
    const id = nodes.length;
    nodes.push({ x, y, px: x, py: y });
    return id;
}

function smoothOpenPolyline(pts, halfWin) {
    const n = pts.length;
    if (n < halfWin * 2 + 3) return pts;
    const out = new Array(n);
    out[0] = pts.at(0);
    out[n - 1] = pts[n - 1];
    for (let i = 1; i < n - 1; i++) {
        let sx = 0, sy = 0, cnt = 0;
        const w = Math.min(halfWin, i, n - 1 - i);
        for (let k = -w; k <= w; k++) { sx += pts[i + k].x; sy += pts[i + k].y; cnt++; }
        out[i] = { x: sx / cnt, y: sy / cnt };
    }
    return out;
}

function findOpenPolylineCorners(pts, angleThreshRad, minSagittaPx) {
    const n = pts.length;
    const win = Math.max(8, Math.min(18, Math.floor(n * 0.14)));
    if (n < win * 2 + 2) return new Array();
    const angles = new Float64Array(n).fill(Math.PI);
    for (let i = win; i < n - win; i++) {
        const pPrev = pts[i - win], pCurr = pts[i], pNext = pts[i + win];
        const sagitta = pointToLineDistance(pCurr, pPrev, pNext);
        if (sagitta < (minSagittaPx || 2.5)) continue;

        const v1x = pPrev.x - pCurr.x, v1y = pPrev.y - pCurr.y, v2x = pNext.x - pCurr.x, v2y = pNext.y - pCurr.y;
        const l1 = Math.hypot(v1x, v1y), l2 = Math.hypot(v2x, v2y);
        if (l1 > 1e-3 && l2 > 1e-3) angles[i] = Math.acos(Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / (l1 * l2))));
    }
    const corners = new Array(), nmsRad = Math.max(10, win);
    for (let i = win; i < n - win; i++) {
        if (angles[i] < angleThreshRad) {
            let isMin = true;
            for (let k = -nmsRad; k <= nmsRad; k++) if (k !== 0 && i + k >= 0 && i + k < n && angles[i + k] < angles[i]) { isMin = false; break; }
            if (isMin && (corners.length === 0 || i - corners[corners.length - 1] >= nmsRad)) corners.push(i);
        }
    }
    return corners;
}

function mergeCollinearGraphEdges(nodes, edges, maxAngleDeg) {
    const cosLimit = Math.cos(((180 - maxAngleDeg) * Math.PI) / 180);
    let merged = true;

    while (merged) {
        merged = false;
        for (let v = 0; v < nodes.length; v++) {
            const incident = new Array();
            for (let ei = 0; ei < edges.length; ei++) {
                if (edges[ei].n1 === v || edges[ei].n2 === v) incident.push(ei);
            }
            if (incident.length !== 2) continue;

            const e1 = edges[incident.at(0)];
            const e2 = edges[incident.at(1)];
            if (e1.type !== 'line' || e2.type !== 'line') continue;

            const u = (e1.n1 === v) ? e1.n2 : e1.n1;
            const w = (e2.n1 === v) ? e2.n2 : e2.n1;
            if (u === w) continue;

            const pU = nodes[u], pV = nodes[v], pW = nodes[w];
            const v1x = pU.x - pV.x, v1y = pU.y - pV.y;
            const v2x = pW.x - pV.x, v2y = pW.y - pV.y;
            const l1 = Math.hypot(v1x, v1y), l2 = Math.hypot(v2x, v2y);
            if (l1 < 1e-3 || l2 < 1e-3) continue;

            const cosA = (v1x * v2x + v1y * v2y) / (l1 * l2);
            if (cosA <= cosLimit) {
                edges[incident.at(0)] = { type: 'line', n1: u, n2: w };
                edges.splice(incident.at(1), 1);
                merged = true;
                break;
            }
        }
    }
}

function snapOrthogonalGraphEdges(nodes, edges) {
    const snapAngleRad = (2.5 * Math.PI) / 180;
    edges.forEach(e => {
        if (e.type !== 'line') return;
        const a = nodes[e.n1], b = nodes[e.n2];
        if (!a || !b) return;
        const dx = b.x - a.x, dy = b.y - a.y;
        if (Math.hypot(dx, dy) < 25) return;
        const angle = Math.atan2(dy, dx);
        if (Math.abs(Math.sin(angle)) < Math.sin(snapAngleRad)) {
            const avgY = (a.y + b.y) * 0.5;
            a.y = a.py = b.y = b.py = avgY;
        } else if (Math.abs(Math.cos(angle)) < Math.sin(snapAngleRad)) {
            const avgX = (a.x + b.x) * 0.5;
            a.x = a.px = b.x = b.px = avgX;
        }
    });
}

function compactGraph(nodes, edges) {
    const used = new Uint8Array(nodes.length);
    edges.forEach(e => { used[e.n1] = 1; used[e.n2] = 1; });
    const remap = new Int32Array(nodes.length).fill(-1);
    const newNodes = new Array();
    for (let i = 0; i < nodes.length; i++) {
        if (used[i]) { remap[i] = newNodes.length; newNodes.push(nodes[i]); }
    }
    return { nodes: newNodes, edges: edges.map(e => ({ ...e, n1: remap[e.n1], n2: remap[e.n2] })) };
}

function filterGraphBySeed(nodes, edges, sx, sy) {
    let bestNode = -1, bestDist = 45;
    for (let i = 0; i < nodes.length; i++) {
        const d = Math.hypot(nodes[i].px - sx, nodes[i].py - sy);
        if (d < bestDist) { bestDist = d; bestNode = i; }
    }
    if (bestNode === -1) return { nodes: new Array(), edges: new Array() };
    const visitedNodes = new Uint8Array(nodes.length);
    const q = [bestNode];
    visitedNodes[bestNode] = 1;
    for (let head = 0; head < q.length; head++) {
        const u = q[head];
        edges.forEach(e => {
            if (e.n1 === u && !visitedNodes[e.n2]) { visitedNodes[e.n2] = 1; q.push(e.n2); }
            if (e.n2 === u && !visitedNodes[e.n1]) { visitedNodes[e.n1] = 1; q.push(e.n1); }
        });
    }
    return compactGraph(nodes, edges.filter(e => visitedNodes[e.n1] && visitedNodes[e.n2]));
}

// =========================================================================
// ФИЛЬТРАЦИЯ, МОРФОЛОГИЯ И КОНТУРНЫЙ АНАЛИЗ
// =========================================================================

function gaussianBlur3x3(src, w, h) {
    const dst = new Float32Array(w * h);
    for (let y = 0; y < h; y++) {
        const y0 = Math.max(0, y - 1) * w, y1 = y * w, y2 = Math.min(h - 1, y + 1) * w;
        for (let x = 0; x < w; x++) {
            const x0 = Math.max(0, x - 1), x1 = x, x2 = Math.min(w - 1, x + 1);
            dst[y1 + x1] = (
                src[y0 + x0] + 2 * src[y0 + x1] + src[y0 + x2] +
                2 * src[y1 + x0] + 4 * src[y1 + x1] + 2 * src[y1 + x2] +
                src[y2 + x0] + 2 * src[y2 + x1] + src[y2 + x2]
            ) * 0.0625;
        }
    }
    return dst;
}

function buildIntegralImage(gray, w, h) {
    const integral = new Float64Array((w + 1) * (h + 1)), stride = w + 1;
    for (let y = 1; y <= h; y++) {
        let rowSum = 0;
        const srcRow = (y - 1) * w, dstRow = y * stride, prevRow = (y - 1) * stride;
        for (let x = 1; x <= w; x++) {
            rowSum += gray[srcRow + (x - 1)];
            integral[dstRow + x] = integral[prevRow + x] + rowSum;
        }
    }
    return integral;
}

function getIntegralMean(integral, w, h, cx, cy, r) {
    const x1 = Math.max(0, cx - r), y1 = Math.max(0, cy - r);
    const x2 = Math.min(w, cx + r + 1), y2 = Math.min(h, cy + r + 1);
    const stride = w + 1;
    const area = (x2 - x1) * (y2 - y1);
    return area <= 0 ? 128 : (integral[y2 * stride + x2] - integral[y1 * stride + x2] - integral[y2 * stride + x1] + integral[y1 * stride + x1]) / area;
}

function adaptiveThresholdDarkLines(gray, w, h, radius, C, globalMaxLum) {
    const integral = buildIntegralImage(gray, w, h), out = new Uint8Array(w * h);
    for (let y = 2; y < h - 2; y++) {
        for (let x = 2; x < w - 2; x++) {
            const idx = y * w + x;
            if (gray[idx] < getIntegralMean(integral, w, h, x, y, radius) - C && gray[idx] < globalMaxLum + 45) out[idx] = 1;
        }
    }
    return out;
}

function removeSmallLineNoise(mask, w, h, minLinePixels) {
    const visited = new Uint8Array(w * h), out = new Uint8Array(w * h), q = new Int32Array(w * h), compPixels = new Array();
    for (let i = 0; i < w * h; i++) {
        if (mask[i] === 1 && visited[i] === 0) {
            let qStart = 0, qEnd = 0;
            q[qEnd++] = i; visited[i] = 1; compPixels.length = 0;
            while (qStart < qEnd) {
                const curr = q[qStart++];
                compPixels.push(curr);
                const cx = curr % w, cy = (curr - cx) / w;
                for (let dy = -1; dy <= 1; dy++) {
                    const ny = cy + dy;
                    if (ny < 0 || ny >= h) continue;
                    const row = ny * w;
                    for (let dx = -1; dx <= 1; dx++) {
                        if (dx === 0 && dy === 0) continue;
                        const nx = cx + dx;
                        if (nx >= 0 && nx < w && mask[row + nx] === 1 && visited[row + nx] === 0) {
                            visited[row + nx] = 1;
                            q[qEnd++] = row + nx;
                        }
                    }
                }
            }
            if (compPixels.length >= minLinePixels) {
                for (let k = 0; k < compPixels.length; k++) out[compPixels[k]] = 1;
            }
        }
    }
    return out;
}

function morphDilate(mask, w, h, r) {
    const out = new Uint8Array(w * h);
    for (let y = r; y < h - r; y++) {
        for (let x = r; x < w - r; x++) {
            let hit = 0;
            for (let dy = -r; dy <= r && !hit; dy++) {
                for (let dx = -r; dx <= r; dx++) {
                    if (mask[(y + dy) * w + x + dx] === 1) { hit = 1; break; }
                }
            }
            out[y * w + x] = hit;
        }
    }
    return out;
}

function morphErode(mask, w, h, r) {
    const out = new Uint8Array(w * h);
    for (let y = r; y < h - r; y++) {
        for (let x = r; x < w - r; x++) {
            let all = 1;
            for (let dy = -r; dy <= r && all; dy++) {
                for (let dx = -r; dx <= r; dx++) {
                    if (mask[(y + dy) * w + x + dx] === 0) { all = 0; break; }
                }
            }
            out[y * w + x] = all;
        }
    }
    return out;
}

function morphClose(mask, w, h, r) {
    return morphErode(morphDilate(mask, w, h, r), w, h, r);
}

function floodFillOutside(mask, w, h) {
    const outside = new Uint8Array(w * h), q = new Int32Array(w * h);
    let qStart = 0, qEnd = 0;
    for (let x = 0; x < w; x++) {
        if (mask[x] === 0 && outside[x] === 0) { outside[x] = 1; q[qEnd++] = x; }
        const bot = (h - 1) * w + x;
        if (mask[bot] === 0 && outside[bot] === 0) { outside[bot] = 1; q[qEnd++] = bot; }
    }
    for (let y = 0; y < h; y++) {
        const left = y * w, right = y * w + (w - 1);
        if (mask[left] === 0 && outside[left] === 0) { outside[left] = 1; q[qEnd++] = left; }
        if (mask[right] === 0 && outside[right] === 0) { outside[right] = 1; q[qEnd++] = right; }
    }
    while (qStart < qEnd) {
        const curr = q[qStart++], cx = curr % w, cy = (curr - cx) / w;
        if (cx > 0 && mask[curr - 1] === 0 && outside[curr - 1] === 0) { outside[curr - 1] = 1; q[qEnd++] = curr - 1; }
        if (cx + 1 < w && mask[curr + 1] === 0 && outside[curr + 1] === 0) { outside[curr + 1] = 1; q[qEnd++] = curr + 1; }
        if (cy > 0 && mask[curr - w] === 0 && outside[curr - w] === 0) { outside[curr - w] = 1; q[qEnd++] = curr - w; }
        if (cy + 1 < h && mask[curr + w] === 0 && outside[curr + w] === 0) { outside[curr + w] = 1; q[qEnd++] = curr + w; }
    }
    return outside;
}

function extractComponentsFromMask(mask, w, h, minArea) {
    const visited = new Uint8Array(w * h), components = new Array(), bfsQ = new Int32Array(w * h);
    for (let y = 3; y < h - 3; y++) {
        for (let x = 3; x < w - 3; x++) {
            const pos = y * w + x;
            if (mask[pos] === 1 && visited[pos] === 0) {
                let bStart = 0, bEnd = 0;
                bfsQ[bEnd++] = pos; visited[pos] = 1;
                let area = 0, minX = x, maxX = x, minY = y, maxY = y;
                while (bStart < bEnd) {
                    const curr = bfsQ[bStart++];
                    area++;
                    const cx = curr % w, cy = (curr - cx) / w;
                    if (cx < minX) minX = cx; if (cx > maxX) maxX = cx;
                    if (cy < minY) minY = cy; if (cy > maxY) maxY = cy;
                    if (cx > 0 && mask[curr - 1] === 1 && visited[curr - 1] === 0) { visited[curr - 1] = 1; bfsQ[bEnd++] = curr - 1; }
                    if (cx + 1 < w && mask[curr + 1] === 1 && visited[curr + 1] === 0) { visited[curr + 1] = 1; bfsQ[bEnd++] = curr + 1; }
                    if (cy > 0 && mask[curr - w] === 1 && visited[curr - w] === 0) { visited[curr - w] = 1; bfsQ[bEnd++] = curr - w; }
                    if (cy + 1 < h && mask[curr + w] === 1 && visited[curr + w] === 0) { visited[curr + w] = 1; bfsQ[bEnd++] = curr + w; }
                }
                if (area >= minArea && !(minX <= 3 && maxX >= w - 4 && minY <= 3 && maxY >= h - 4)) {
                    const contour = traceMooreBoundary(mask, w, h, x, y);
                    if (contour.length >= 16) {
                        components.push({ area, contour, bbox: { minX, maxX, minY, maxY, width: maxX - minX, height: maxY - minY } });
                    }
                }
            }
        }
    }
    return components;
}

function detectQuadCorners(contour, bbox) {
    const diag = Math.hypot(bbox.width, bbox.height);
    for (let factor = 0.02; factor <= 0.12; factor += 0.01) {
        const poly = simplifyClosedContourRDP(contour, diag * factor);
        if (poly.length === 4) {
            const s = [...poly].sort((a, b) => (a.x + a.y) - (b.x + b.y));
            const rem = [s.at(1), s.at(2)].sort((a, b) => (a.y - a.x) - (b.y - b.x));
            return [s.at(0), rem.at(0), s.at(3), rem.at(1)];
        }
    }
    return null;
}

function computeA4Homography(srcQuad) {
    const p0 = srcQuad.at(0), p1 = srcQuad.at(1), p3 = srcQuad.at(3);
    const isLand = Math.hypot(p1.x - p0.x, p1.y - p0.y) > Math.hypot(p3.x - p0.x, p3.y - p0.y);
    const dstW = isLand ? 297.0 : 210.0, dstH = isLand ? 210.0 : 297.0;
    const dstQuad = [{ x: 0, y: 0 }, { x: dstW, y: 0 }, { x: dstW, y: dstH }, { x: 0, y: dstH }];
    const forward = solveHomographyMatrix(srcQuad, dstQuad), inverse = solveHomographyMatrix(dstQuad, srcQuad);
    return (forward && inverse) ? { forward, inverse, dstW, dstH } : null;
}

function solveHomographyMatrix(src, dst) {
    const A = new Array(), B = new Array();
    for (let i = 0; i < 4; i++) {
        const x = src[i].x, y = src[i].y, u = dst[i].x, v = dst[i].y;
        A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); B.push(u);
        A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); B.push(v);
    }
    for (let i = 0; i < 8; i++) {
        let maxRow = i;
        for (let k = i + 1; k < 8; k++) if (Math.abs(A[k][i]) > Math.abs(A[maxRow][i])) maxRow = k;
        [A[i], A[maxRow]] = [A[maxRow], A[i]]; [B[i], B[maxRow]] = [B[maxRow], B[i]];
        if (Math.abs(A[i][i]) < 1e-9) return null;
        for (let k = i + 1; k < 8; k++) {
            const c = -A[k][i] / A[i][i];
            for (let j = i; j < 8; j++) A[k][j] = (i === j) ? 0 : A[k][j] + c * A[i][j];
            B[k] += c * B[i];
        }
    }
    const h = new Array(9);
    h[8] = 1;
    for (let i = 7; i >= 0; i--) {
        let sum = B[i];
        for (let j = i + 1; j < 8; j++) sum -= A[i][j] * h[j];
        h[i] = sum / A[i][i];
    }
    return h;
}

function applyHomography(Hobj, pt) {
    const h = Hobj.forward;
    const d = h.at(6) * pt.x + h.at(7) * pt.y + h.at(8);
    return Math.abs(d) < 1e-6 ? { x: pt.x, y: pt.y } : {
        x: (h.at(0) * pt.x + h.at(1) * pt.y + h.at(2)) / d,
        y: (h.at(3) * pt.x + h.at(4) * pt.y + h.at(5)) / d
    };
}

function applyInverseHomography(Hobj, pt) {
    const h = Hobj.inverse;
    const d = h.at(6) * pt.x + h.at(7) * pt.y + h.at(8);
    return Math.abs(d) < 1e-6 ? { x: pt.x, y: pt.y } : {
        x: (h.at(0) * pt.x + h.at(1) * pt.y + h.at(2)) / d,
        y: (h.at(3) * pt.x + h.at(4) * pt.y + h.at(5)) / d
    };
}

function traceMooreBoundary(mask, w, h, startX, startY) {
    const dirX = new Int8Array([0, 1, 1, 1, 0, -1, -1, -1]);
    const dirY = new Int8Array([-1, -1, 0, 1, 1, 1, 0, -1]);
    const boundary = new Array();
    let cx = startX, cy = startY, backDir = 6;
    for (let step = 0; step < w * h; step++) {
        boundary.push({ x: cx, y: cy });
        let found = false;
        for (let i = 0; i < 8; i++) {
            const d = (backDir + 1 + i) % 8, nx = cx + dirX[d], ny = cy + dirY[d];
            if (nx >= 0 && nx < w && ny >= 0 && ny < h && mask[ny * w + nx] === 1) {
                backDir = (d + 4) % 8; cx = nx; cy = ny; found = true; break;
            }
        }
        if (!found || (cx === startX && cy === startY && boundary.length > 4)) break;
    }
    return boundary;
}

function smoothContourMovingAverage(contour, halfWin) {
    const n = contour.length;
    if (n < halfWin * 2 + 1) return contour;
    const out = new Array(n);
    for (let i = 0; i < n; i++) {
        let sx = 0, sy = 0, cnt = 0;
        for (let k = -halfWin; k <= halfWin; k++) {
            const idx = (i + k + n) % n;
            sx += contour[idx].x; sy += contour[idx].y; cnt++;
        }
        out[i] = { x: sx / cnt, y: sy / cnt };
    }
    return out;
}

function extractStructuralVertices(contour, epsilonSlider) {
    const n = contour.length;
    if (n < 12) return simplifyClosedContourRDP(contour, epsilonSlider * 0.45);
    const win = Math.max(6, Math.min(22, Math.round(n * 0.022)));
    const angleThresholdRad = ((148 - (epsilonSlider / 40) * 28) * Math.PI) / 180;
    const curvatures = new Float64Array(n);
    for (let i = 0; i < n; i++) {
        const pPrev = contour[(i - win + n) % n], pCurr = contour[i], pNext = contour[(i + win) % n];
        const v1x = pPrev.x - pCurr.x, v1y = pPrev.y - pCurr.y, v2x = pNext.x - pCurr.x, v2y = pNext.y - pCurr.y;
        const len1 = Math.hypot(v1x, v1y), len2 = Math.hypot(v2x, v2y);
        curvatures[i] = (len1 < 1e-4 || len2 < 1e-4) ? Math.PI : Math.acos(Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / (len1 * len2))));
    }
    const rawCorners = new Array(), nmsRadius = Math.max(10, Math.round(win * 1.4));
    for (let i = 0; i < n; i++) {
        if (curvatures[i] < angleThresholdRad) {
            let isMin = true;
            for (let k = -nmsRadius; k <= nmsRadius; k++) if (k !== 0 && curvatures[(i + k + n) % n] < curvatures[i]) { isMin = false; break; }
            if (isMin) rawCorners.push(i);
        }
    }
    const cornerIndices = new Array();
    for (let i = 0; i < rawCorners.length; i++) {
        const curr = rawCorners[i];
        if (cornerIndices.length === 0) { cornerIndices.push(curr); continue; }
        const prev = cornerIndices[cornerIndices.length - 1], first = cornerIndices.at(0);
        if (Math.min(Math.abs(curr - prev), n - Math.abs(curr - prev)) >= nmsRadius && Math.min(Math.abs(curr - first), n - Math.abs(curr - first)) >= nmsRadius) {
            cornerIndices.push(curr);
        }
    }
    return cornerIndices.length < 3 ? simplifyClosedContourRDP(contour, Math.max(2.0, epsilonSlider * 0.45)) : cornerIndices.map(idx => ({ x: contour[idx].x, y: contour[idx].y, _contourIdx: idx }));
}

function simplifyClosedContourRDP(contour, tolerance) {
    if (contour.length < 6) return contour;
    let idxA = 0, idxB = Math.floor(contour.length / 2), maxDist = 0;
    const step = Math.max(1, Math.floor(contour.length / 80));
    for (let i = 0; i < contour.length; i += step) {
        for (let j = i + step; j < contour.length; j += step) {
            const d = Math.hypot(contour[i].x - contour[j].x, contour[i].y - contour[j].y);
            if (d > maxDist) { maxDist = d; idxA = i; idxB = j; }
        }
    }
    const arc1 = new Array(), arc2 = new Array();
    for (let i = idxA; i !== idxB; i = (i + 1) % contour.length) arc1.push(contour[i]);
    arc1.push(contour[idxB]);
    for (let i = idxB; i !== idxA; i = (i + 1) % contour.length) arc2.push(contour[i]);
    arc2.push(contour[idxA]);
    return rdpFallback(arc1, tolerance).slice(0, -1).concat(rdpFallback(arc2, tolerance).slice(0, -1));
}

function rdpFallback(pts, eps) {
    if (pts.length <= 2) return pts;
    let maxD = 0, index = 0;
    const pFirst = pts.at(0), pLast = pts[pts.length - 1];
    for (let i = 1; i < pts.length - 1; i++) {
        const d = pointToLineDistance(pts[i], pFirst, pLast);
        if (d > maxD) { maxD = d; index = i; }
    }
    return maxD > eps ? rdpFallback(pts.slice(0, index + 1), eps).slice(0, -1).concat(rdpFallback(pts.slice(index), eps)) : [pFirst, pLast];
}

function buildSmartSegments(rawContour, vertices, bezierSens) {
    const segments = new Array(), n = vertices.length;
    if (n < 3) return segments;
    const mapped = vertices.map(v => {
        if (typeof v._contourIdx === 'number') return { pt: v, idx: v._contourIdx };
        let bestIdx = 0, bestD = Infinity;
        for (let i = 0; i < rawContour.length; i++) {
            const d = Math.hypot(rawContour[i].x - v.x, rawContour[i].y - v.y);
            if (d < bestD) { bestD = d; bestIdx = i; }
        }
        return { pt: v, idx: bestIdx };
    });
    const minRatio = 0.14 - (bezierSens / 100) * 0.132, minDevPx = 6.5 - (bezierSens / 100) * 5.3;
    for (let i = 0; i < n; i++) {
        const curr = mapped[i], next = mapped[(i + 1) % n], p1 = curr.pt, p2 = next.pt, subPts = new Array();
        let idx = curr.idx, safety = 0;
        while (idx !== next.idx && safety < rawContour.length) { subPts.push(rawContour[idx]); idx = (idx + 1) % rawContour.length; safety++; }
        subPts.push(p2);
        const chordLen = Math.hypot(p2.x - p1.x, p2.y - p1.y);
        let maxDev = 0;
        for (let k = 0; k < subPts.length; k++) { const dev = pointToLineDistance(subPts[k], p1, p2); if (dev > maxDev) maxDev = dev; }
        if (bezierSens > 0 && chordLen > 10 && maxDev > minDevPx && (maxDev / (chordLen || 1)) > minRatio && subPts.length >= 4) {
            const fit = fitCubicBezierLeastSquares(subPts);
            if (fit) { segments.push({ type: 'bezier', p1, p2, cp1: fit.cp1, cp2: fit.cp2 }); continue; }
        }
        segments.push({ type: 'line', p1, p2 });
    }
    return segments;
}

function fitCubicBezierLeastSquares(pts) {
    const m = pts.length;
    if (m < 4) return null;
    const p0 = pts.at(0), p3 = pts[m - 1];
    const u = new Float64Array(m);
    let totalLen = 0;
    for (let i = 1; i < m; i++) { totalLen += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y); u[i] = totalLen; }
    if (totalLen < 1e-6) return null;
    for (let i = 1; i < m; i++) u[i] /= totalLen;
    let c00 = 0, c01 = 0, c11 = 0, x0 = 0, x1 = 0, y0 = 0, y1 = 0;
    for (let i = 1; i < m - 1; i++) {
        const t = u[i], mt = 1 - t;
        const b0 = mt * mt * mt, b1 = 3 * mt * mt * t, b2 = 3 * mt * t * t, b3 = t * t * t;
        c00 += b1 * b1; c01 += b1 * b2; c11 += b2 * b2;
        const rx = pts[i].x - (b0 * p0.x + b3 * p3.x), ry = pts[i].y - (b0 * p0.y + b3 * p3.y);
        x0 += b1 * rx; x1 += b2 * rx; y0 += b1 * ry; y1 += b2 * ry;
    }
    const det = c00 * c11 - c01 * c01;
    const fallback = {
        cp1: { x: p0.x + (p3.x - p0.x) / 3, y: p0.y + (p3.y - p0.y) / 3 },
        cp2: { x: p0.x + (2 * (p3.x - p0.x)) / 3, y: p0.y + (2 * (p3.y - p0.y)) / 3 }
    };
    if (Math.abs(det) < 1e-6) return fallback;
    const cp1x = (x0 * c11 - x1 * c01) / det, cp1y = (y0 * c11 - y1 * c01) / det;
    const cp2x = (c00 * x1 - c01 * x0) / det, cp2y = (c00 * y1 - c01 * y0) / det;
    return (Math.hypot(cp1x - p0.x, cp1y - p0.y) > totalLen * 0.65 || Math.hypot(cp2x - p3.x, cp2y - p3.y) > totalLen * 0.65)
        ? fallback
        : { cp1: { x: cp1x, y: cp1y }, cp2: { x: cp2x, y: cp2y } };
}

function pointToLineDistance(pt, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy);
    return len < 1e-6 ? Math.hypot(pt.x - a.x, pt.y - a.y) : Math.abs(dy * pt.x - dx * pt.y + b.x * a.y - b.y * a.x) / len;
}

// =========================================================================
// ПЕРЕНОС РАСПОЗНАННОГО ЛЕКАЛА НА РАБОЧИЙ ХОЛСТ САПР
// =========================================================================

function applyDigitizedPatternToCanvas() {
    if (!digitizerLastResult || !digitizerLastResult.nodes || digitizerLastResult.nodes.length === 0) {
        currentStatusLog = "Сначала загрузите фото и дождитесь распознавания линий!";
        draw();
        return;
    }
    const scaleMode = document.getElementById('digitizer-scale-mode')?.value || 'height_cm';
    const realCm = parseFloat(document.getElementById('digitizer-real-cm')?.value) || 60;
    const clearBefore = document.getElementById('digitizer-clear-canvas')?.checked;
    const { nodes, edges, globalBbox, a4Box, hasPerspectiveRectification } = digitizerLastResult;

    let cmPerUnit = 0.2;
    if (scaleMode === 'a4_sheet') {
        cmPerUnit = hasPerspectiveRectification ? 0.1 : (a4Box ? 29.7 / (Math.max(a4Box.width, a4Box.height) || 1) : 0.2);
    } else if (scaleMode === 'width_cm') {
        cmPerUnit = realCm / (globalBbox.width || 1);
    } else {
        cmPerUnit = realCm / (globalBbox.height || 1);
    }

    const scaleToCadPx = cmPerUnit * PIXELS_PER_CM;
    if (clearBefore) {
        points = new Array();
        curves = new Array();
        circles = new Array();
    }

    let offsetX = 120, offsetY = 100;
    if (points.length > 0) {
        offsetX = Math.max(...points.map(p => p.x)) + 6 * PIXELS_PER_CM;
        offsetY = Math.min(...points.map(p => p.y));
    }

    const mapPt = (pt) => ({
        x: offsetX + (pt.x - globalBbox.minX) * scaleToCadPx,
        y: offsetY + (pt.y - globalBbox.minY) * scaleToCadPx
    });

    const createdNodes = nodes.map(v => {
        const cadPos = mapPt(v);
        const node = {
            x: cadPos.x,
            y: cadPos.y,
            name: 'A' + points.length,
            connect: false,
            parentName: null
        };
        points.push(node);
        fixedParentPoint = node;
        return node;
    });

    let totalSegsAdded = 0;
    edges.forEach(edge => {
        const n1 = createdNodes[edge.n1];
        const n2 = createdNodes[edge.n2];
        if (!n1 || !n2) return;

        if (edge.type === 'bezier') {
            const c1 = mapPt(edge.cp1);
            const c2 = mapPt(edge.cp2);
            curves.push({
                type: 'bezier',
                start: n1.name,
                end: n2.name,
                cpX: c1.x,
                cpY: c1.y,
                cp2X: c2.x,
                cp2Y: c2.y
            });
        } else {
            curves.push({
                type: 'line',
                start: n1.name,
                end: n2.name
            });
        }
        totalSegsAdded++;
    });

    closeDigitizerModal();
    cameraOffset = { x: 80, y: 60 };
    zoom = 0.75;
    currentStatusLog = `Векторизован чертёж (${(globalBbox.width * cmPerUnit).toFixed(1)} × ${(globalBbox.height * cmPerUnit).toFixed(1)} см): ${createdNodes.length} узлов, ${totalSegsAdded} линий/кривых Безье!`;
    draw();
}
