// ==========================================
// МОДУЛЬ АВТО-РАСКЛАДКИ, ЭКСПОРТА И ПАМЯТИ
// Файл: js/nesting-pdf.js
// ==========================================

// --- 1. СБОРКА И АВТО-РАСКЛАДКА НА WEB WORKER ---

function rebuildLayoutInstances() {
    const prevMap = new Map();
    (layoutInstances || []).forEach(item => {
        prevMap.set(item.id, { x: item.x, y: item.y, rotation: item.rotation });
    });

    layoutInstances = [];
    let rowIdx = 0;

    patternInstances.forEach((patternInst, instIdx) => {
        const tpl = patternTemplates.find(t => t.id === patternInst.templateId);
        if (!tpl) return;
        for (let k = 0; k < layoutTotalSetsCount; k++) {
            const origId = 'lay_' + patternInst.id + '_set' + k + '_orig';
            const savedOrig = prevMap.get(origId);
            layoutInstances.push({
                id: origId,
                templateId: tpl.id,
                x: savedOrig ? savedOrig.x : (100 + (k * 50) + (instIdx * 20)),
                y: savedOrig ? savedOrig.y : (100 + (rowIdx * 100)),
                rotation: savedOrig ? savedOrig.rotation : patternInst.rotation,
                isMirrored: false,
                isLayoutClone: true,
                allowanceCache: null
            });

            if (tpl.requirePhysicalMirrorPair) {
                const mirId = 'lay_' + patternInst.id + '_set' + k + '_mir';
                const savedMir = prevMap.get(mirId);
                layoutInstances.push({
                    id: mirId,
                    templateId: tpl.id,
                    x: savedMir ? savedMir.x : (100 + (k * 50) + (instIdx * 20)),
                    y: savedMir ? savedMir.y : (150 + (rowIdx * 100)),
                    rotation: savedMir ? savedMir.rotation : patternInst.rotation,
                    isMirrored: true,
                    isLayoutClone: true,
                    allowanceCache: null
                });
            }
        }
        rowIdx += tpl.requirePhysicalMirrorPair ? 2 : 1;
    });
    calculateNestingMetrics();
}

let activeNestingJobId = 0;
let activeNestingWorker = null;

// Вспомогательная функция упрощения полигона для сверхбыстрого поиска коллизий (алгоритм Рамера-Дугласа-Пекера)
function simplifyPolyForNesting(pts, tolerancePx = 1.5) {
    if (pts.length <= 16) return pts;
    const sqTol = tolerancePx * tolerancePx;
    function getSqSegDist(p, p1, p2) {
        let x = p1.x, y = p1.y, dx = p2.x - x, dy = p2.y - y;
        if (dx !== 0 || dy !== 0) {
            const t = ((p.x - x) * dx + (p.y - y) * dy) / (dx * dx + dy * dy);
            if (t > 1) { x = p2.x; y = p2.y; }
            else if (t > 0) { x += dx * t; y += dy * t; }
        }
        return (p.x - x) ** 2 + (p.y - y) ** 2;
    }
    function simplifyDPStep(points, first, last, simplified) {
        let maxSqDist = sqTol, index = -1;
        for (let i = first + 1; i < last; i++) {
            const sqDist = getSqSegDist(points[i], points[first], points[last]);
            if (sqDist > maxSqDist) { index = i; maxSqDist = sqDist; }
        }
        if (index > -1) {
            if (index - first > 1) simplifyDPStep(points, first, index, simplified);
            simplified.push(points[index]);
            if (last - index > 1) simplifyDPStep(points, index, last, simplified);
        }
    }
    const simplified = [pts[0]];
    simplifyDPStep(pts, 0, pts.length - 1, simplified);
    simplified.push(pts[pts.length - 1]);
    return simplified;
}

function runAutoNesting() {
    if (layoutInstances.length === 0) {
        currentStatusLog = "Нет лекал для автоматической раскладки!";
        draw();
        return;
    }
    if (activeNestingWorker) {
        activeNestingWorker.terminate();
        activeNestingWorker = null;
    }
    const marginPx = 8;
    const sheetWidthPx = layoutSheetWidth * PIXELS_PER_CM;
    const sheetHeightPx = layoutSheetHeight * PIXELS_PER_CM;
    const placementVariants = [{ rot: 0 }, { rot: 180 }];

    // 1. Кэшируем геометрию по уникальным комбинациям (templateId + isMirrored), а не для каждого клона
    const geometryCache = new Map();

    const preparedItems = layoutInstances.map((inst, index) => {
        const cacheKey = `${inst.templateId}_${inst.isMirrored ? 'M' : 'O'}`;
        let cached = geometryCache.get(cacheKey);

        if (!cached) {
            const tpl = patternTemplates.find(t => t.id === inst.templateId);
            const area = tpl ? calculatePolygonArea(tpl.points) : 0;
            const localCenter = getPolygonCenter(tpl.points);
            const variantsData = [];

            for (let v of placementVariants) {
                const finalAngle = v.rot + (90 - tpl.grainAngle);
                const radFinal = (finalAngle * Math.PI) / 180;
                const cosA = Math.cos(radFinal);
                const sinA = Math.sin(radFinal);
                const transformedPts = tpl.points.map(pt => {
                    const mirY = inst.isMirrored ? localCenter.y - (pt.y - localCenter.y) : pt.y;
                    return {
                        x: pt.x * cosA - mirY * sinA,
                        y: pt.x * sinA + mirY * cosA
                    };
                });
                let clockSum = 0;
                for (let i = 0; i < transformedPts.length; i++) {
                    const p1 = transformedPts[i];
                    const p2 = transformedPts[(i + 1) % transformedPts.length];
                    clockSum += (p2.x - p1.x) * (p2.y + p1.y);
                }
                                const orderedPts = clockSum > 0 ? transformedPts.slice().reverse() : transformedPts;
                const varFoldEdge = typeof getTransformedFoldEdge === 'function'
                    ? getTransformedFoldEdge(tpl, { x: 0, y: 0, isMirrored: inst.isMirrored }, localCenter, radFinal)
                    : null;
                const fullAllowancePoly = calculatePolygonAllowance(orderedPts, tpl.seamAllowance, varFoldEdge);

                // Упрощаем полигон для сверхбыстрой проверки пересечений (точность 1.5 px = 0.75 мм)
                const fastPoly = simplifyPolyForNesting(fullAllowancePoly, 1.5);

                let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
                fastPoly.forEach(pt => {
                    if (pt.x < minX) minX = pt.x;
                    if (pt.x > maxX) maxX = pt.x;
                    if (pt.y < minY) minY = pt.y;
                    if (pt.y > maxY) maxY = pt.y;
                });
                variantsData.push({
                    rot: v.rot,
                    poly: fastPoly,
                    minX, maxX, minY, maxY,
                    bW: maxX - minX,
                    bH: baseH = maxY - minY
                });
            }
            const baseVar = variantsData[0];
            cached = {
                cacheKey,
                area,
                bW: baseVar.bW,
                bH: baseVar.bH,
                bboxArea: baseVar.bW * baseVar.bH,
                variantsData
            };
            geometryCache.set(cacheKey, cached);
        }

        return {
            origIndex: index,
            cacheKey: cached.cacheKey,
            area: cached.area,
            bW: cached.bW,
            bH: cached.bH,
            bboxArea: cached.bboxArea,
            variantsData: cached.variantsData
        };
    });

    // 2. Оптимизированный Web Worker с двухэтапным поиском и кэшем стартового Y
    const workerScript = `
        function isPointInPoly(pt, poly) {
            let inside = false;
            for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
                const xi = poly[i].x, yi = poly[i].y;
                const xj = poly[j].x, yj = poly[j].y;
                const intersect = ((yi > pt.y) !== (yj > pt.y)) &&
                    (pt.x < (xj - xi) * (pt.y - yi) / (yj - yi + 1e-9) + xi);
                if (intersect) inside = !inside;
            }
            return inside;
        }
        function distToSegmentSq(p, v, w) {
            const dx = w.x - v.x, dy = w.y - v.y;
            const l2 = dx * dx + dy * dy;
            if (l2 === 0) return (p.x - v.x) ** 2 + (p.y - v.y) ** 2;
            let t = ((p.x - v.x) * dx + (p.y - v.y) * dy) / l2;
            t = Math.max(0, Math.min(1, t));
            return (p.x - (v.x + t * dx)) ** 2 + (p.y - (v.y + t * dy)) ** 2;
        }
        function segmentsIntersect(a, b, c, d) {
            const ccw = (p1, p2, p3) => (p3.y - p1.y) * (p2.x - p1.x) > (p2.y - p1.y) * (p3.x - p1.x);
            return (ccw(a, c, d) !== ccw(b, c, d)) && (ccw(a, b, c) !== ccw(a, b, d));
        }
        function checkPolygonsCollision(poly1, box1, poly2, box2, margin) {
            if (box1.maxX + margin < box2.minX || box2.maxX + margin < box1.minX ||
                box1.maxY + margin < box2.minY || box2.maxY + margin < box1.minY) {
                return false;
            }
            const marginSq = margin * margin;
            const len1 = poly1.length, len2 = poly2.length;
            for (let i = 0; i < len1; i++) {
                const a1 = poly1[i];
                const a2 = poly1[(i + 1) % len1];
                if (isPointInPoly(a1, poly2)) return true;
                for (let j = 0; j < len2; j++) {
                    const b1 = poly2[j];
                    const b2 = poly2[(j + 1) % len2];
                    if (segmentsIntersect(a1, a2, b1, b2)) return true;
                    if (margin > 0) {
                        if (distToSegmentSq(a1, b1, b2) < marginSq) return true;
                        if (distToSegmentSq(b1, a1, a2) < marginSq) return true;
                    }
                }
            }
            if (isPointInPoly(poly2[0], poly1)) return true;
            return false;
        }
        function canPlaceAt(vData, x, y, placed, marginPx) {
            const testX = x - vData.minX;
            const testY = y - vData.minY;
            const testBox = { minX: x, maxX: x + vData.bW, minY: y, maxY: y + vData.bH };
            let globalPoly1 = null;
            for (let k = 0; k < placed.length; k++) {
                const p = placed[k];
                if (!(testBox.maxX + marginPx < p.box.minX || p.box.maxX + marginPx < testBox.minX ||
                      testBox.maxY + marginPx < p.box.minY || p.box.maxY + marginPx < testBox.minY)) {
                    if (!globalPoly1) {
                        globalPoly1 = vData.poly.map(pt => ({ x: testX + pt.x, y: testY + pt.y }));
                    }
                    if (checkPolygonsCollision(globalPoly1, testBox, p.globalPoly, p.box, marginPx)) {
                        return null;
                    }
                }
            }
            return {
                testX, testY, testBox,
                globalPoly: globalPoly1 || vData.poly.map(pt => ({ x: testX + pt.x, y: testY + pt.y }))
            };
        }

                function evaluateSequence(orderedItems, sheetWidthPx, sheetHeightPx, marginPx, forceFlipMap = {}) {
            const placed = [];
            let maxLayoutBottomY = 0;
            let sumCenterY = 0;
            const coarseStep = orderedItems.length > 25 ? 24 : 18;
            const fineStep = 4;

            for (let item of orderedItems) {
                let bestX = marginPx, bestY = marginPx, bestRot = 0;
                let bestScore = Infinity, bestGlobalPoly = null, bestBox = null;
                let isPlaced = false;

                // Если для детали задан принудительный поворот в этой итерации — проверяем его первым
                const variantsToTest = forceFlipMap[item.origIndex]
                    ? [...item.variantsData].reverse()
                    : item.variantsData;

                for (let vData of variantsToTest) {
                    if (vData.bW + marginPx * 2 > sheetWidthPx || vData.bH + marginPx * 2 > sheetHeightPx) continue;
                    // Всегда сканируем с самого верха (marginPx), чтобы мелкие детали забивали пустоты между крупными!
                    const searchMaxY = Math.min(sheetHeightPx - vData.bH, maxLayoutBottomY + vData.bH + coarseStep * 2);

                    for (let y = marginPx; y <= searchMaxY; y += coarseStep) {
                        let foundInRow = false;
                        for (let x = marginPx; x <= sheetWidthPx - vData.bW; x += coarseStep) {
                            const fit = canPlaceAt(vData, x, y, placed, marginPx);
                            if (fit) {
                                // Точная доводка вверх и влево с шагом 2 мм (4 px)
                                let refinedX = x, refinedY = y, refinedFit = fit;
                                while (refinedY - fineStep >= marginPx) {
                                    const upFit = canPlaceAt(vData, refinedX, refinedY - fineStep, placed, marginPx);
                                    if (upFit) { refinedY -= fineStep; refinedFit = upFit; }
                                    else break;
                                }
                                while (refinedX - fineStep >= marginPx) {
                                    const leftFit = canPlaceAt(vData, refinedX - fineStep, refinedY, placed, marginPx);
                                    if (leftFit) { refinedX -= fineStep; refinedFit = leftFit; }
                                    else break;
                                }

                                const bottomEdge = refinedY + vData.bH;
                                const score = bottomEdge * 10000 + refinedY * 12 + refinedX;
                                if (score < bestScore) {
                                    bestScore = score;
                                    bestX = refinedFit.testX;
                                    bestY = refinedFit.testY;
                                    bestRot = vData.rot;
                                    bestBox = refinedFit.testBox;
                                    bestGlobalPoly = refinedFit.globalPoly;
                                    isPlaced = true;
                                    foundInRow = true;
                                }
                                break;
                            }
                        }
                        if (foundInRow) break;
                    }
                }

                if (!isPlaced) {
                    const vData = item.variantsData[0];
                    bestX = marginPx - vData.minX;
                    bestY = maxLayoutBottomY + marginPx - vData.minY;
                    bestRot = vData.rot;
                    bestBox = {
                        minX: marginPx, maxX: marginPx + vData.bW,
                        minY: maxLayoutBottomY + marginPx, maxY: maxLayoutBottomY + marginPx + vData.bH
                    };
                    bestGlobalPoly = vData.poly.map(pt => ({ x: bestX + pt.x, y: bestY + pt.y }));
                }
                if (bestBox.maxY > maxLayoutBottomY) maxLayoutBottomY = bestBox.maxY;
                sumCenterY += bestBox.minY + (bestBox.maxY - bestBox.minY) / 2;
                placed.push({
                    origIndex: item.origIndex,
                    x: bestX,
                    y: bestY,
                    rotation: bestRot,
                    box: bestBox,
                    globalPoly: bestGlobalPoly
                });
            }
            return {
                placements: placed.map(p => ({ origIndex: p.origIndex, x: p.x, y: p.y, rotation: p.rotation })),
                maxY: maxLayoutBottomY,
                densityScore: sumCenterY
            };
        }

        self.onmessage = async function(e) {
            const { preparedItems, sheetWidthPx, sheetHeightPx, marginPx } = e.data;
            const sequences = [
                [...preparedItems].sort((a, b) => b.area - a.area),
                [...preparedItems].sort((a, b) => b.bH - a.bH),
                [...preparedItems].sort((a, b) => b.bW - a.bW),
                [...preparedItems].sort((a, b) => b.bboxArea - a.bboxArea),
                [...preparedItems].sort((a, b) => (b.bH + b.bW) - (a.bH + a.bW))
            ];
            // Проверяем 32 варианта для глубокой оптимизации раскладки
            const totalIterations = preparedItems.length <= 2 ? 4 : 32;
            let bestResult = null;
            let bestSequence = sequences[0];
            let bestFlipMap = {};

            for (let i = 0; i < totalIterations; i++) {
                let seqToTest;
                let flipMapToTest = {};

                if (i < sequences.length) {
                    seqToTest = sequences[i];
                } else {
                    seqToTest = [...bestSequence];
                    flipMapToTest = { ...bestFlipMap };
                    // Меняем местами случайную пару деталей
                    const idx1 = Math.floor(Math.random() * seqToTest.length);
                    const idx2 = Math.floor(Math.random() * seqToTest.length);
                    [seqToTest[idx1], seqToTest[idx2]] = [seqToTest[idx2], seqToTest[idx1]];
                    // С вероятностью 50% пробуем уложить одну из деталей «валетом» (на 180°)
                    if (Math.random() > 0.5) {
                        const flipTarget = seqToTest[idx1].origIndex;
                        flipMapToTest[flipTarget] = !flipMapToTest[flipTarget];
                    }
                }

                const result = evaluateSequence(seqToTest, sheetWidthPx, sheetHeightPx, marginPx, flipMapToTest);
                const isBetter = !bestResult ||
                    result.maxY < bestResult.maxY - 0.5 ||
                    (Math.abs(result.maxY - bestResult.maxY) <= 0.5 && result.densityScore < bestResult.densityScore);

                if (isBetter) {
                    bestResult = result;
                    bestSequence = seqToTest;
                    bestFlipMap = flipMapToTest;
                }

                // Показываем каждый 2-й вариант или каждый новый рекорд, чтобы анимация была живой и быстрой
                const shouldRender = isBetter || (i % 2 === 0);
                self.postMessage({
                    type: 'progress',
                    iteration: i + 1,
                    total: totalIterations,
                    isBetter: isBetter,
                    currentResult: shouldRender ? result : null,
                    maxY: bestResult.maxY
                });

                if (shouldRender) {
                    await new Promise(resolve => setTimeout(resolve, 35));
                }
            }
            self.postMessage({ type: 'done', bestResult });
        };
`;

    // 3. Запускаем воркер и подключаем визуальный индикатор загрузки
    const blob = new Blob([workerScript], { type: 'application/javascript' });
    const workerUrl = URL.createObjectURL(blob);
    activeNestingWorker = new Worker(workerUrl);
    updateNestingProgressUI(0, "Подготовка раскладки...");

    activeNestingWorker.onmessage = function(e) {
        const data = e.data;
        if (data.type === 'progress') {
            const percent = Math.round((data.iteration / data.total) * 100);
            const usedLengthCm = (data.maxY / PIXELS_PER_CM).toFixed(1);
            // Показываем каждый тестируемый вариант в реальном времени
            if (data.currentResult) {
                applyPlacementFromWorker(data.currentResult);
                draw();
            }
            currentStatusLog = `Вариант ${data.iteration}/${data.total} • Лучшая длина: ${usedLengthCm} см`;
            updateNestingProgressUI(percent, currentStatusLog);
        } else if (data.type === 'done') {
            // В конце фиксируем самый плотный найденный вариант
            applyPlacementFromWorker(data.bestResult);
            const usedLengthCm = (data.bestResult.maxY / PIXELS_PER_CM).toFixed(1);
            currentStatusLog = `Готово! Оптимальная длина: ${usedLengthCm} см`;
            updateNestingProgressUI(100, currentStatusLog, true);
            draw();
            activeNestingWorker.terminate();
            activeNestingWorker = null;
            URL.revokeObjectURL(workerUrl);
        }
    };

    activeNestingWorker.postMessage({
        preparedItems,
        sheetWidthPx,
        sheetHeightPx,
        marginPx
    });
}

// Применяем координаты, пришедшие из фонового потока
function applyPlacementFromWorker(result) {
    if (!result) return;
    result.placements.forEach(p => {
        const inst = layoutInstances[p.origIndex];
        if (inst) {
            inst.x = p.x;
            inst.y = p.y;
            inst.rotation = p.rotation;
        }
    });
    calculateNestingMetrics();
}

// Визуальный прогресс-бар под карточкой метрик выпадов в розовом стеклянном стиле
function updateNestingProgressUI(percent, text, isDone = false) {
    let loader = document.getElementById('nesting-progress-overlay');
    const metricsPanel = document.getElementById('nesting-metrics');
    // Вычисляем позицию строго под плашкой выпадов (справа вверху)
    const topOffset = (metricsPanel && metricsPanel.offsetHeight > 0)
        ? (metricsPanel.offsetTop + metricsPanel.offsetHeight + 12)
        : 145;

    if (!loader) {
        loader = document.createElement('div');
        loader.id = 'nesting-progress-overlay';
        loader.style.cssText = `
            position: fixed;
            top: ${topOffset}px;
            right: 15px;
            width: 280px;
            background: rgba(255, 242, 246, 0.86);
            backdrop-filter: blur(16px);
            -webkit-backdrop-filter: blur(16px);
            color: #4a2c38;
            padding: 12px 15px;
            border-radius: 16px;
            border: 1px solid rgba(255, 255, 255, 0.75);
            border-left: 5px solid #e96a96;
            box-shadow: 0 14px 34px rgba(186, 85, 122, 0.18), 0 4px 12px rgba(0, 0, 0, 0.06), inset 0 1px 1px rgba(255, 255, 255, 0.9);
            font-family: sans-serif;
            font-size: 12px;
            z-index: 90;
            transition: opacity 0.3s ease, top 0.2s ease;
        `;
        loader.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:7px;">
                <span id="nesting-progress-text" style="font-weight:bold; color:#4a2c38;">Подготовка...</span>
                <span id="nesting-progress-pct" style="color:#d81b60; font-weight:900; font-family:monospace; font-size:13px;">0%</span>
            </div>
            <div style="width:100%; height:8px; background:rgba(255, 255, 255, 0.75); border:1px solid rgba(233, 106, 150, 0.3); border-radius:99px; overflow:hidden; box-shadow: inset 0 1px 2px rgba(186, 85, 122, 0.1);">
                <div id="nesting-progress-bar" style="width:0%; height:100%; background:linear-gradient(135deg, #f48fb1, #e96a96); border-radius:99px; transition: width 0.12s ease;"></div>
            </div>
        `;
        document.body.appendChild(loader);
    }

    loader.style.top = `${topOffset}px`;
    loader.style.opacity = '1';
    loader.style.display = 'block';
    document.getElementById('nesting-progress-text').textContent = text;
    document.getElementById('nesting-progress-pct').textContent = `${percent}%`;
    document.getElementById('nesting-progress-bar').style.width = `${percent}%`;

    if (isDone) {
        setTimeout(() => {
            if (loader) loader.style.opacity = '0';
            setTimeout(() => { if (loader) loader.style.display = 'none'; }, 300);
        }, 2200);
    }
}

function calculateNestingMetrics() {
    if (currentWorkScreen !== 'layout') return;
    const sheetTotalAreaM2 = (layoutSheetWidth * layoutSheetHeight) / 10000;
    let totalPatternsAreaPx = 0;
    const metricsArray = (currentWorkScreen === 'layout') ? layoutInstances : patternInstances;
    metricsArray.forEach(inst => {
        const tpl = patternTemplates.find(t => t.id === inst.templateId);
        if (!tpl) return;
        const outerPoly = calculatePolygonAllowance(tpl.points, tpl.seamAllowance);
        totalPatternsAreaPx += calculatePolygonArea(outerPoly);
    });
    const pixelsInM2 = Math.pow(PIXELS_PER_CM * 100, 2);
    const usedAreaM2 = totalPatternsAreaPx / pixelsInM2;
    const freeAreaM2 = Math.max(0, sheetTotalAreaM2 - usedAreaM2);
    const wastePercent = sheetTotalAreaM2 > 0 ? (freeAreaM2 / sheetTotalAreaM2) * 100 : 0;
    document.getElementById('metric-used-area').innerText = usedAreaM2.toFixed(3);
    document.getElementById('metric-free-area').innerText = freeAreaM2.toFixed(3);
    document.getElementById('metric-waste-percent').innerText = wastePercent.toFixed(1);
}

function exportLayout(format) {
    if (!layoutInstances || layoutInstances.length === 0) {
        currentStatusLog = "На листе «Раскладка» нет лекал для экспорта!";
        draw();
        return;
    }

    if (format === 'svg') {
        let svg = `<svg xmlns="http://w3.org" width="${layoutSheetWidth}cm" height="${layoutSheetHeight}cm" viewBox="0 0 ${layoutSheetWidth * PIXELS_PER_CM} ${layoutSheetHeight * PIXELS_PER_CM}">`;
        svg += `<rect width="100%" height="100%" fill="white" stroke="#9C27B0" stroke-width="3"/>`;
        layoutInstances.forEach(inst => {
            const tpl = patternTemplates.find(t => t.id === inst.templateId);
            if (!tpl) return;
            const localCenter = getPolygonCenter(tpl.points);
            const currentAngle = inst.rotation + (90 - tpl.grainAngle);
            const rad = currentAngle * Math.PI / 180;
            const absPoints = tpl.points.map(pt => {
                const mirY = inst.isMirrored ? (localCenter.y - (pt.y - localCenter.y)) : pt.y;
                return {
                    x: inst.x + (pt.x * Math.cos(rad) - mirY * Math.sin(rad)),
                    y: inst.y + (pt.x * Math.sin(rad) + mirY * Math.cos(rad))
                };
            });
            let clockSum = 0;
            for (let i = 0; i < absPoints.length; i++) {
                const p1 = absPoints[i], p2 = absPoints[(i + 1) % absPoints.length];
                clockSum += (p2.x - p1.x) * (p2.y + p1.y);
            }
            const orderedPts = clockSum > 0 ? absPoints.slice().reverse() : absPoints;
            const outerPoly = calculatePolygonAllowance(orderedPts, tpl.seamAllowance);
            const ptsStr = outerPoly.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

            svg += `<polygon points="${ptsStr}" fill="none" stroke="#2196F3" stroke-width="2"/>`;
            svg += `<text x="${inst.x.toFixed(1)}" y="${inst.y.toFixed(1)}" font-family="Arial" font-size="12" font-weight="bold" text-anchor="middle" fill="#333">${tpl.name}</text>`;
        });
        svg += `</svg>`;
        const blob = new Blob([svg], { type: 'image/svg+xml' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `AlkaCAD_Layout_${new Date().toISOString().slice(0, 10)}.svg`;
        link.click();
        return;
    }

    if (format === 'png' || format === 'jpg') {
        const sheetW_px = layoutSheetWidth * PIXELS_PER_CM;
        const sheetH_px = layoutSheetHeight * PIXELS_PER_CM;

        // Проверяем, не выходят ли детали за границы рулона (если пользователь ещё не нажал «Обрезать»)
        let maxContentX = sheetW_px;
        let maxContentY = sheetH_px;
        layoutInstances.forEach(inst => {
            if (inst.x + 150 > maxContentX) maxContentX = inst.x + 150;
            if (inst.y + 150 > maxContentY) maxContentY = inst.y + 150;
        });

        // Защита от переполнения памяти браузера на очень длинных рулонах (например, 10 метров)
        const maxCanvasDim = 8192;
        const padding = 30;
        const rawW = maxContentX + padding * 2;
        const rawH = maxContentY + padding * 2;
        const dpr = Math.min(2, maxCanvasDim / Math.max(rawW, rawH));

        const offCanvas = document.createElement('canvas');
        offCanvas.width = Math.round(rawW * dpr);
        offCanvas.height = Math.round(rawH * dpr);
        const oCtx = offCanvas.getContext('2d');
        oCtx.scale(dpr, dpr);

        // Чистый белый фон
        oCtx.fillStyle = '#ffffff';
        oCtx.fillRect(0, 0, rawW, rawH);

        oCtx.save();
        oCtx.translate(padding, padding);

        // 1. Граница полотна раскладки (рулона ткани) и подпись размеров
        oCtx.strokeStyle = '#d81b60';
        oCtx.lineWidth = 2;
        oCtx.strokeRect(0, 0, sheetW_px, sheetH_px);

        oCtx.fillStyle = '#ad1457';
        oCtx.font = 'bold 12px Arial';
        oCtx.textAlign = 'left';
        oCtx.fillText(`Настил: ${layoutSheetWidth} × ${layoutSheetHeight} см`, 6, -10);

        // 2. Отрисовка каждой разложенной детали в высоком качестве
        layoutInstances.forEach(inst => {
            const tpl = patternTemplates.find(t => t.id === inst.templateId);
            if (!tpl || !tpl.points || tpl.points.length === 0) return;

            oCtx.save();
            const localCenter = getPolygonCenter(tpl.points);
            const currentAngle = inst.rotation + (90 - tpl.grainAngle);
            const rad = currentAngle * Math.PI / 180;

            const getAbsolutePoints = (pts) => {
                return pts.map(pt => {
                    const mirY = inst.isMirrored ? (localCenter.y - (pt.y - localCenter.y)) : pt.y;
                    const rotX = pt.x * Math.cos(rad) - mirY * Math.sin(rad);
                    const rotY = pt.x * Math.sin(rad) + mirY * Math.cos(rad);
                    return { x: inst.x + rotX, y: inst.y + rotY };
                });
            };

            const drawPoints = getAbsolutePoints(tpl.points);

            // Линия стачивания (пунктир)
            oCtx.beginPath();
            drawPoints.forEach((pt, idx) => {
                if (idx === 0) oCtx.moveTo(pt.x, pt.y); else oCtx.lineTo(pt.x, pt.y);
            });
            oCtx.closePath();
            oCtx.strokeStyle = '#777777';
            oCtx.lineWidth = 1.4;
            oCtx.setLineDash([6, 4]);
            oCtx.stroke();
            oCtx.setLineDash([]);

                        // Внешний контур раскроя (с припуском на шов)
            oCtx.beginPath();
            const imgFoldEdge = typeof getTransformedFoldEdge === 'function'
                ? getTransformedFoldEdge(tpl, inst, localCenter, rad)
                : null;
            let polyWithAllowance = calculatePolygonAllowance(drawPoints, tpl.seamAllowance, imgFoldEdge);
            let clockSum = 0;
            for (let i = 0; i < drawPoints.length; i++) {
                const p1 = drawPoints[i], p2 = drawPoints[(i + 1) % drawPoints.length];
                clockSum += (p2.x - p1.x) * (p2.y + p1.y);
            }
            if (clockSum > 0) {
                polyWithAllowance = calculatePolygonAllowance(drawPoints.slice().reverse(), tpl.seamAllowance, imgFoldEdge);
            }

            polyWithAllowance.forEach((pt, idx) => {
                if (idx === 0) oCtx.moveTo(pt.x, pt.y); else oCtx.lineTo(pt.x, pt.y);
            });
            oCtx.closePath();
            oCtx.strokeStyle = '#222222';
            oCtx.lineWidth = 2.2;
            oCtx.stroke();

            // Стрелка долевой нити
            oCtx.save();
            oCtx.translate(inst.x, inst.y);
            const arrowLen = 35;
            const headLen = 12;
            oCtx.beginPath();
            oCtx.moveTo(0, -arrowLen); oCtx.lineTo(0, arrowLen);
            oCtx.moveTo(0, -arrowLen); oCtx.lineTo(-headLen * 0.5, -arrowLen + headLen);
            oCtx.moveTo(0, -arrowLen); oCtx.lineTo(headLen * 0.5, -arrowLen + headLen);
            oCtx.moveTo(0, arrowLen);  oCtx.lineTo(-headLen * 0.5, arrowLen - headLen);
            oCtx.moveTo(0, arrowLen);  oCtx.lineTo(headLen * 0.5, arrowLen - headLen);
            oCtx.strokeStyle = '#333333';
            oCtx.lineWidth = 1.6;
            oCtx.stroke();
            oCtx.restore();
            // Т-образные надсечки во внутрь изделия
            if (tpl.notches && tpl.notches.length > 0) {
                const stemLen = 0.8 * PIXELS_PER_CM;
                const capHalf = 0.35 * PIXELS_PER_CM;
                oCtx.strokeStyle = '#222222';
                oCtx.lineWidth = 1.6;
                tpl.notches.forEach(n => {
                    const baseAbs = getAbsolutePoints([{ x: n.x, y: n.y }])[0];
                    const tipAbs = getAbsolutePoints([{ x: n.x + n.nx * stemLen, y: n.y + n.ny * stemLen }])[0];
                    const dx = tipAbs.x - baseAbs.x, dy = tipAbs.y - baseAbs.y;
                    const len = Math.hypot(dx, dy) || 1;
                    const ux = dx / len, uy = dy / len;
                    oCtx.beginPath();
                    oCtx.moveTo(baseAbs.x, baseAbs.y);
                    oCtx.lineTo(tipAbs.x, tipAbs.y);
                    oCtx.moveTo(tipAbs.x - (-uy) * capHalf, tipAbs.y - ux * capHalf);
                    oCtx.lineTo(tipAbs.x + (-uy) * capHalf, tipAbs.y + ux * capHalf);
                    oCtx.stroke();
                });
            }


            // Внутренние вытачки и выход сторон на припуск
            if (tpl.darts && tpl.darts.length > 0) {
                tpl.darts.forEach(dartItem => {
                    const rawPoly = Array.isArray(dartItem) ? dartItem : dartItem.poly;
                    const extEndpoints = Array.isArray(dartItem) ? [] : (dartItem.extendEndpoints || []);
                    const drawDart = getAbsolutePoints(rawPoly);

                    oCtx.beginPath();
                    drawDart.forEach((pt, idx) => {
                        if (idx === 0) oCtx.moveTo(pt.x, pt.y); else oCtx.lineTo(pt.x, pt.y);
                    });
                    oCtx.closePath();
                    oCtx.strokeStyle = '#555555';
                    oCtx.lineWidth = 1.4;
                    oCtx.stroke();

                    if (extEndpoints.length > 0 && tpl.seamAllowance > 0 && typeof rayIntersectPolygon === 'function') {
                        const n = drawDart.length;
                        extEndpoints.forEach(ep => {
                            const absEp = getAbsolutePoints([ep.p1, ep.p2]);
                            absEp.forEach(targetPt => {
                                let vIdx = -1, minDist = 3;
                                for (let k = 0; k < n; k++) {
                                    const d = Math.hypot(drawDart[k].x - targetPt.x, drawDart[k].y - targetPt.y);
                                    if (d < minDist) { minDist = d; vIdx = k; }
                                }
                                if (vIdx !== -1) {
                                    const currV = drawDart[vIdx];
                                    const prevV = drawDart[(vIdx - 1 + n) % n];
                                    const nextV = drawDart[(vIdx + 1) % n];
                                    const otherEnd = (targetPt === absEp[0]) ? absEp[1] : absEp[0];
                                    const neighborV = Math.hypot(prevV.x - otherEnd.x, prevV.y - otherEnd.y) > Math.hypot(nextV.x - otherEnd.x, nextV.y - otherEnd.y)
                                        ? prevV : nextV;
                                    const rayDir = { x: currV.x - neighborV.x, y: currV.y - neighborV.y };
                                    const hitPt = rayIntersectPolygon(currV, rayDir, polyWithAllowance);
                                    if (hitPt) {
                                        oCtx.beginPath();
                                        oCtx.moveTo(currV.x, currV.y);
                                        oCtx.lineTo(hitPt.x, hitPt.y);
                                        oCtx.strokeStyle = '#444444';
                                        oCtx.lineWidth = 1.6;
                                        oCtx.stroke();
                                    }
                                }
                            });
                        });
                    }
                });
            }

            // Паспорт детали (название, изделие, размер, материал, количество)
            const labelLines = [];
            if (tpl.product) labelLines.push({ text: tpl.product, bold: false });
            if (tpl.sizes) labelLines.push({ text: tpl.sizes, bold: false });
            labelLines.push({ text: tpl.name + (inst.isMirrored ? " (Парная)" : ""), bold: true });
            if (tpl.material) labelLines.push({ text: tpl.material, bold: false });
            labelLines.push({ text: `Кол-во: ${tpl.count || 1} шт.`, bold: false });

            const lineStep = 14;
            const startTextY = inst.y - ((labelLines.length - 1) * lineStep) / 2;

            oCtx.fillStyle = '#111111';
            oCtx.textAlign = 'center';
            oCtx.textBaseline = 'middle';
            labelLines.forEach((lineObj, idx) => {
                oCtx.font = (lineObj.bold ? "bold " : "") + "11px Arial";
                oCtx.fillText(lineObj.text, inst.x, startTextY + idx * lineStep);
            });

            // Логотип и QR-код бренда
            const badgeY = startTextY + labelLines.length * lineStep + 2;
            const iconSize = 22;
            const gap = 6;
            const hasLogo = typeof patternBrandLogoImg !== 'undefined' && patternBrandLogoImg.complete && patternBrandLogoImg.naturalWidth > 0;
            const hasQr = typeof patternBrandQrImg !== 'undefined' && patternBrandQrImg.complete && patternBrandQrImg.naturalWidth > 0;

            if (hasLogo || hasQr) {
                const logoRatio = hasLogo ? (patternBrandLogoImg.naturalWidth / patternBrandLogoImg.naturalHeight) : 1;
                const logoW = iconSize * logoRatio;
                const qrW = iconSize;
                const totalRowW = (hasLogo ? logoW : 0) + (hasLogo && hasQr ? gap : 0) + (hasQr ? qrW : 0);
                let curX = inst.x - totalRowW / 2;

                if (hasLogo) {
                    oCtx.drawImage(patternBrandLogoImg, curX, badgeY, logoW, iconSize);
                    curX += logoW + gap;
                }
                if (hasQr) {
                    oCtx.drawImage(patternBrandQrImg, curX, badgeY, qrW, iconSize);
                }
            }

            oCtx.restore();
        });

        oCtx.restore();

        // 3. Сохранение файла
        const mimeType = format === 'jpg' ? 'image/jpeg' : 'image/png';
        const quality = format === 'jpg' ? 0.95 : undefined;
        const dateStr = new Date().toISOString().slice(0, 10);
        const fileName = `AlkaCAD_Layout_${dateStr}.${format}`;

        const link = document.createElement('a');
        link.download = fileName;
        link.href = offCanvas.toDataURL(mimeType, quality);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        currentStatusLog = `Раскладка сохранена в изображение "${fileName}"!`;
        draw();
    }
        if (format === 'plt') {
        // Стандарт HPGL: 1 мм = 40 единиц плоттера (plotter units)
        // Исходим из масштаба холста: 1 см = PIXELS_PER_CM px => 1 px = (10 / PIXELS_PER_CM) мм
        const HPGL_UNITS_PER_MM = 40;
        const pxToHpgl = (10 / PIXELS_PER_CM) * HPGL_UNITS_PER_MM;

        const sheetW_hpgl = Math.round(layoutSheetWidth * 10 * HPGL_UNITS_PER_MM);
        const sheetH_hpgl = Math.round(layoutSheetHeight * 10 * HPGL_UNITS_PER_MM);

        // Вспомогательная функция перевода координат холста в координаты плоттера (ось Y снизу вверх)
        const toHpglPt = (xPx, yPx) => ({
            x: Math.round(xPx * pxToHpgl),
            y: Math.round(sheetH_hpgl - (yPx * pxToHpgl))
        });

        const commands = [
            'IN;',      // Инициализация плоттера
            'SP1;',     // Выбор пера/инструмента №1 (основной контур)
            `PU0,0;`,
            `PD${sheetW_hpgl},0,${sheetW_hpgl},${sheetH_hpgl},0,${sheetH_hpgl},0,0;`, // Рамка настила
            'PU;'
        ];

        const drawHpglPolyline = (pts, closed = false) => {
            if (!pts || pts.length < 2) return;
            const first = toHpglPt(pts[0].x, pts[0].y);
            commands.push(`PU${first.x},${first.y};`);
            const coords = [];
            for (let i = 1; i < pts.length; i++) {
                const p = toHpglPt(pts[i].x, pts[i].y);
                coords.push(`${p.x},${p.y}`);
            }
            if (closed) {
                coords.push(`${first.x},${first.y}`);
            }
            commands.push(`PD${coords.join(',')};`);
            commands.push('PU;');
        };

        // Векторная отрисовка текста для плоттера (защита от проблем с кодировкой кириллицы на станках)
        const drawHpglVectorText = (text, centerXPx, centerYPx, charHeightMm = 4) => {
            if (!text || typeof ALKA_VECTOR_FONT === 'undefined') return;
            const scale = (charHeightMm / 10) * HPGL_UNITS_PER_MM;
            const charWidth = 5 * scale;
            const gap = 2 * scale;
            const center = toHpglPt(centerXPx, centerYPx);
            let curX = center.x - ((text.length * (charWidth + gap)) / 2);

            for (let i = 0; i < text.length; i++) {
                const ch = text[i].toUpperCase();
                const strokes = ALKA_VECTOR_FONT[ch] || ALKA_VECTOR_FONT[' '];
                strokes.forEach(seg => {
                    const x1 = Math.round(curX + seg[0] * scale);
                    const y1 = Math.round(center.y + (seg[1] - 5) * scale);
                    const x2 = Math.round(curX + seg[2] * scale);
                    const y2 = Math.round(center.y + (seg[3] - 5) * scale);
                    commands.push(`PU${x1},${y1};PD${x2},${y2};`);
                });
                curX += charWidth + gap;
            }
            commands.push('PU;');
        };

        // Отрисовка всех разложенных лекал
        layoutInstances.forEach(inst => {
            const tpl = patternTemplates.find(t => t.id === inst.templateId);
            if (!tpl || !tpl.points || tpl.points.length === 0) return;

            const localCenter = getPolygonCenter(tpl.points);
            const currentAngle = inst.rotation + (90 - tpl.grainAngle);
            const rad = (currentAngle * Math.PI) / 180;
            const cosA = Math.cos(rad);
            const sinA = Math.sin(rad);

            const getAbsolutePoints = (pts) => {
                return pts.map(pt => {
                    const mirY = inst.isMirrored ? (localCenter.y - (pt.y - localCenter.y)) : pt.y;
                    return {
                        x: inst.x + (pt.x * cosA - mirY * sinA),
                        y: inst.y + (pt.x * sinA + mirY * cosA)
                    };
                });
            };

            const drawPoints = getAbsolutePoints(tpl.points);

            // 1. Внешний контур раскроя (с припуском на шов)
            let clockSum = 0;
            for (let i = 0; i < drawPoints.length; i++) {
                const p1 = drawPoints[i];
                const p2 = drawPoints[(i + 1) % drawPoints.length];
                clockSum += (p2.x - p1.x) * (p2.y + p1.y);
            }
                        const orderedPts = clockSum > 0 ? drawPoints.slice().reverse() : drawPoints;
            const pltFoldEdge = typeof getTransformedFoldEdge === 'function'
                ? getTransformedFoldEdge(tpl, inst, localCenter, rad)
                : null;
            const polyWithAllowance = calculatePolygonAllowance(orderedPts, tpl.seamAllowance, pltFoldEdge);

            drawHpglPolyline(polyWithAllowance, true);
            // 1.5. Т-образные надсечки во внутрь изделия — инструмент №2
            if (tpl.notches && tpl.notches.length > 0) {
                commands.push('SP2;');
                const stemLen = 0.8 * PIXELS_PER_CM;
                const capHalf = 0.35 * PIXELS_PER_CM;
                tpl.notches.forEach(n => {
                    const baseAbs = getAbsolutePoints([{ x: n.x, y: n.y }])[0];
                    const tipAbs = getAbsolutePoints([{ x: n.x + n.nx * stemLen, y: n.y + n.ny * stemLen }])[0];
                    const dx = tipAbs.x - baseAbs.x, dy = tipAbs.y - baseAbs.y;
                    const len = Math.hypot(dx, dy) || 1;
                    const ux = dx / len, uy = dy / len;
                    drawHpglPolyline([baseAbs, tipAbs], false);
                    drawHpglPolyline([
                        { x: tipAbs.x - (-uy) * capHalf, y: tipAbs.y - ux * capHalf },
                        { x: tipAbs.x + (-uy) * capHalf, y: tipAbs.y + ux * capHalf }
                    ], false);
                });
                commands.push('SP1;');
            }


            // 2. Внутренние вытачки и выходы сторон на припуск (перо №2 для разметки)
            if (tpl.darts && tpl.darts.length > 0) {
                commands.push('SP2;');
                tpl.darts.forEach(dartItem => {
                    const rawPoly = Array.isArray(dartItem) ? dartItem : dartItem.poly;
                    const extEndpoints = Array.isArray(dartItem) ? [] : (dartItem.extendEndpoints || []);
                    const drawDart = getAbsolutePoints(rawPoly);
                    drawHpglPolyline(drawDart, true);

                    if (extEndpoints.length > 0 && tpl.seamAllowance > 0 && typeof rayIntersectPolygon === 'function') {
                        const n = drawDart.length;
                        extEndpoints.forEach(ep => {
                            const absEp = getAbsolutePoints([ep.p1, ep.p2]);
                            absEp.forEach(targetPt => {
                                let vIdx = -1, minDist = 3;
                                for (let k = 0; k < n; k++) {
                                    const d = Math.hypot(drawDart[k].x - targetPt.x, drawDart[k].y - targetPt.y);
                                    if (d < minDist) { minDist = d; vIdx = k; }
                                }
                                if (vIdx !== -1) {
                                    const currV = drawDart[vIdx];
                                    const prevV = drawDart[(vIdx - 1 + n) % n];
                                    const nextV = drawDart[(vIdx + 1) % n];
                                    const otherEnd = (targetPt === absEp[0]) ? absEp[1] : absEp[0];
                                    const neighborV = Math.hypot(prevV.x - otherEnd.x, prevV.y - otherEnd.y) > Math.hypot(nextV.x - otherEnd.x, nextV.y - otherEnd.y)
                                        ? prevV : nextV;
                                    const rayDir = { x: currV.x - neighborV.x, y: currV.y - neighborV.y };
                                    const hitPt = rayIntersectPolygon(currV, rayDir, polyWithAllowance);
                                    if (hitPt) {
                                        drawHpglPolyline([currV, hitPt], false);
                                    }
                                }
                            });
                        });
                    }
                });
                commands.push('SP1;');
            }

            // 3. Стрелка долевой нити
            commands.push('SP2;');
            const arrowLen = 35;
            const headLen = 12;
            drawHpglPolyline([
                { x: inst.x, y: inst.y - arrowLen },
                { x: inst.x, y: inst.y + arrowLen }
            ], false);
            drawHpglPolyline([
                { x: inst.x - headLen * 0.5, y: inst.y - arrowLen + headLen },
                { x: inst.x, y: inst.y - arrowLen },
                { x: inst.x + headLen * 0.5, y: inst.y - arrowLen + headLen }
            ], false);
            drawHpglPolyline([
                { x: inst.x - headLen * 0.5, y: inst.y + arrowLen - headLen },
                { x: inst.x, y: inst.y + arrowLen },
                { x: inst.x + headLen * 0.5, y: inst.y + arrowLen - headLen }
            ], false);

            // 4. Паспорт детали векторным шрифтом
            const labelLines = [];
            if (tpl.product) labelLines.push(tpl.product);
            if (tpl.sizes) labelLines.push(tpl.sizes);
            labelLines.push(tpl.name + (inst.isMirrored ? ' (ПАРНАЯ)' : ''));
            if (tpl.material) labelLines.push(tpl.material);
            labelLines.push(`КОЛ-ВО ${tpl.count || 1}`);

            const lineStepPx = 14;
            const startTextY = inst.y - ((labelLines.length - 1) * lineStepPx) / 2;
            labelLines.forEach((lineText, idx) => {
                drawHpglVectorText(lineText, inst.x, startTextY + idx * lineStepPx, 3.5);
            });
            commands.push('SP1;');
        });

        commands.push('SP0;');
        commands.push('PU0,0;');
        commands.push('IN;');

        const pltContent = commands.join('\n');
        const blob = new Blob([pltContent], { type: 'application/octet-stream' });
        const dateStr = new Date().toISOString().slice(0, 10);
        const fileName = `AlkaCAD_Layout_${dateStr}.plt`;

        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(link.href);

        currentStatusLog = `Раскладка сохранена для плоттера в файл "${fileName}"!`;
        draw();
        return;
    }

}
function handleLayoutSaveDropdown(action) {
    const sel = document.getElementById('layout-save-action-select');
    if (sel) sel.value = '';

    if (!action) return;
    if (action === 'memory') {
        const memOverlay = document.getElementById('memory-modal-overlay');
        if (memOverlay) {
            if (typeof renderSaprSlotsUI === 'function') renderSaprSlotsUI();
            memOverlay.style.display = 'flex';
        }
        return;
    }
    if (action === 'pdf') {
        openPdfExportModal();
        return;
    }
    if (action === 'svg' || action === 'png' || action === 'plt') {
        exportLayout(action);
    }
}

function openPdfExportModal() {
    if (patternInstances.length === 0) {
        alert("На поле нет лекал для экспорта!");
        return;
    }
    document.getElementById('export-pdf-overlay').style.display = 'flex';
}

// Простейший векторный швейный шрифт для отрисовки кириллицы отрезками (защита от кракозябр jsPDF)
const ALKA_VECTOR_FONT = {
    'А': [[0,0,0,10],[0,10,5,10],[5,10,5,0],[0,5,5,5]], 'Б': [[0,0,0,10],[0,10,5,10],[0,5,5,5],[5,5,5,0],[0,0,5,0]],
    'В': [[0,0,0,10],[0,10,5,10],[5,10,5,5],[0,5,5,5],[5,5,5,0],[0,0,5,0]], 'Г': [[0,0,0,10],[0,10,5,10]],
    'Д': [[0,2,0,10],[0,10,5,10],[5,10,5,2],[0,2,5,2],[0,2,0,0],[5,2,5,0]], 'Е': [[0,0,0,10],[0,10,5,10],[0,5,4,5],[0,0,5,0]],
    'Ж': [[0,0,5,10],[5,0,0,10],[2.5,0,2.5,10]], 'З': [[0,10,5,10],[5,10,5,0],[0,0,5,0],[0,5,5,5]],
    'И': [[0,0,0,10],[5,0,5,10],[0,0,5,10]], 'Й': [[0,0,0,10],[5,0,5,10],[0,0,5,10],[1,11,4,11]],
    'К': [[0,0,0,10],[0,5,5,10],[0,5,5,0]], 'Л': [[0,0,2.5,10],[2.5,10,5,0]],
    'М': [[0,0,0,10],[0,10,2.5,5],[2.5,5,5,10],[5,10,5,0]], 'Н': [[0,0,0,10],[5,0,5,10],[0,5,5,5]],
    'О': [[0,0,0,10],[0,10,5,10],[5,10,5,0],[5,0,0,0]], 'П': [[0,0,0,10],[0,10,5,10],[5,10,5,0]],
    'Р': [[0,0,0,10],[0,10,5,10],[5,10,5,5],[5,5,0,5]], 'С': [[5,10,0,10],[0,10,0,0],[0,0,5,0]],
    'Т': [[2.5,0,2.5,10],[0,10,5,10]], 'У': [[0,10,2.5,5],[2.5,5,5,10],[2.5,5,0,0]],
    'Ф': [[2.5,0,2.5,10],[0,3,0,7],[0,7,5,7],[5,7,5,3],[5,3,0,3]], 'Х': [[0,0,5,10],[5,0,0,10]],
    'Ц': [[0,2,0,10],[0,10,5,10],[5,10,5,0],[4,2,6,2],[6,2,6,0]], 'Ч': [[0,10,0,5],[0,5,5,5],[5,10,5,0]],
    'Ш': [[0,0,0,10],[2.5,0,2.5,10],[5,0,5,10],[0,0,5,0]], 'Щ': [[0,2,0,10],[2.5,2,2.5,10],[5,2,5,10],[0,2,5,2],[4,2,6,2],[6,2,6,0]],
    'Ъ': [[0,5,2,5],[2,5,2,10],[2,10,5,10],[5,10,5,5],[5,5,2,5],[2,5,2,0]], 'Ы': [[0,0,0,10],[0,10,3,10],[3,10,3,5],[3,5,0,5],[5,0,5,10]],
    'Ь': [[0,0,0,10],[0,10,4,10],[4,10,4,5],[4,5,0,5]], 'Э': [[0,10,5,10],[5,10,5,0],[5,0,0,0],[0,5,5,5]],
    'Ю': [[0,0,0,10],[0,5,2,5],[3.5,0,3.5,10],[2,5,5,5],[2,10,5,10],[2,0,5,0]], 'Я': [[0,0,0,10],[0,5,5,5],[5,5,5,10],[0,10,5,10],[0,5,5,0]],
    '0': [[0,0,0,10],[0,10,5,10],[5,10,5,0],[5,0,0,0],[0,0,5,10]], '1': [[0,0,5,0],[2.5,0,2.5,10],[0,7,2.5,10]],
    '2': [[0,10,5,10],[5,10,5,5],[5,5,0,0],[0,0,5,0]], '3': [[0,10,5,10],[5,10,5,0],[0,0,5,0],[0,5,5,5]],
    '4': [[0,10,0,5],[0,5,5,5],[4,10,4,0]], '5': [[5,10,0,10],[0,10,0,5],[0,5,5,5],[5,5,5,0],[5,0,0,0]],
    '6': [[5,10,0,10],[0,10,0,0],[0,0,5,0],[5,0,5,5],[5,5,0,5]], '7': [[0,10,5,10],[5,10,1,0]],
    '8': [[0,0,0,10],[0,10,5,10],[5,10,5,0],[5,0,0,0],[0,5,5,5]], '9': [[0,0,5,0],[5,0,5,10],[5,10,0,10],[0,10,0,5],[0,5,5,5]],
    '_': [[0,0,5,0]], '-': [[1,5,4,5]], ' ': []
};

function drawAlkaVectorText(pdf, text, startX, startY, strokeSize) {
    const scale = strokeSize || 0.4;
    const charWidth = 5 * scale;
    const charHeight = 10 * scale;
    const gap = 2 * scale;
    let currentX = startX - ((text.length * (charWidth + gap)) / 2);
    for (let i = 0; i < text.length; i++) {
        const char = text[i].toUpperCase();
        const lines = ALKA_VECTOR_FONT[char] || ALKA_VECTOR_FONT[' '];
        lines.forEach(line => {
            pdf.line(
                currentX + line[0] * scale,
                startY - line[1] * scale + (charHeight / 2),
                currentX + line[2] * scale,
                startY - line[3] * scale + (charHeight / 2)
            );
        });
        currentX += charWidth + gap;
    }
}

function executePdfGridExport() {
    const jsPDF = window.jspdf ? window.jspdf.jsPDF : window.jsPDF;
    if (!jsPDF) { alert("Критическая ошибка: Библиотека jsPDF не найдена!"); return; }
    if (layoutInstances.length === 0) { alert("На настиле раскладки нет лекал для экспорта!"); return; }

    const format = document.getElementById('pdf-page-format').value;
    const userScalePercent = parseFloat(document.getElementById('pdf-render-scale').value) || 100;
    const marginCm = parseFloat(document.getElementById('pdf-page-margins').value) || 1.0;

    const scaleFactor = userScalePercent / 100;
    const pageW_mm = format === 'a3' ? 297 : 210;
    const pageH_mm = format === 'a3' ? 420 : 297;
    const margin_mm = marginCm * 10;
    const printW_mm = pageW_mm - (margin_mm * 2);
    const printH_mm = pageH_mm - (margin_mm * 2);

    const pxToMm = 0.5 * scaleFactor;
    const mmToPx = 1 / pxToMm;
    const printW_px = printW_mm * mmToPx;
    const printH_px = printH_mm * mmToPx;

    let maxLayoutX = 0;
    let maxLayoutY = 0;
    layoutInstances.forEach(inst => {
        if (inst.x > maxLayoutX) maxLayoutX = inst.x;
        if (inst.y > maxLayoutY) maxLayoutY = inst.y;
    });

    const cols = Math.ceil((maxLayoutX + 300) / printW_px) || 1;
    const rows = Math.ceil((maxLayoutY + 400) / printH_px) || 1;

    const savedPreviewState = currentPdfGridPreview;
    currentPdfGridPreview = 'none';

    const overlapMm = 10;
    const overlapPx = overlapMm * mmToPx;

      const pdfDpiMultiplier = 2;
    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = (printW_px + (overlapPx * 2)) * pdfDpiMultiplier;
    tempCanvas.height = (printH_px + (overlapPx * 2)) * pdfDpiMultiplier;
    const tempCtx = tempCanvas.getContext('2d');
    tempCtx.scale(pdfDpiMultiplier, pdfDpiMultiplier);

    const pdf = new jsPDF({
        orientation: 'p',
        unit: 'mm',
        format: format,
        compress: true
    });

    let totalPagesCreated = 0;

    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            let viewMinX = c * printW_px;
            let viewMinY = r * printH_px;

            let isPageEmpty = true;
            for (let inst of layoutInstances) {
                const tpl = patternTemplates.find(t => t.id === inst.templateId);
                if (!tpl) continue;
                const localCenter = getPolygonCenter(tpl.points);
                const currentAngle = inst.rotation + (90 - tpl.grainAngle);
                const rad = currentAngle * Math.PI / 180;
                const outerPoly = calculatePolygonAllowance(tpl.points, tpl.seamAllowance);
                let globalPts = outerPoly.map(pt => {
                    let mirY = inst.isMirrored ? (localCenter.y - (pt.y - localCenter.y)) : pt.y;
                    return {
                        x: inst.x + (pt.x * Math.cos(rad) - mirY * Math.sin(rad)),
                        y: inst.y + (pt.x * Math.sin(rad) + mirY * Math.cos(rad))
                    };
                });
                for (let i = 0; i < globalPts.length; i++) {
                    let p1 = globalPts[i];
                    let p2 = globalPts[(i + 1) % globalPts.length];
                    let segMinX = Math.min(p1.x, p2.x);
                    let segMaxX = Math.max(p1.x, p2.x);
                    let segMinY = Math.min(p1.y, p2.y);
                    let segMaxY = Math.max(p1.y, p2.y);
                    if (segMaxX >= viewMinX && segMinX <= viewMinX + printW_px &&
                        segMaxY >= viewMinY && segMinY <= viewMinY + printH_px) {
                        isPageEmpty = false;
                        break;
                    }
                }
                if (!isPageEmpty) break;
            }
            if (isPageEmpty) continue;

            if (totalPagesCreated > 0) pdf.addPage();
            totalPagesCreated++;

            tempCtx.fillStyle = '#ffffff';
            tempCtx.fillRect(0, 0, tempCanvas.width, tempCanvas.height);

            tempCtx.save();
            tempCtx.translate(-viewMinX + overlapPx, -viewMinY + overlapPx);

            layoutInstances.forEach(inst => {
                const tpl = patternTemplates.find(t => t.id === inst.templateId);
                if (!tpl) return;

                tempCtx.save();
                const localCenter = getPolygonCenter(tpl.points);
                const currentAngle = inst.rotation + (90 - tpl.grainAngle);
                const rad = currentAngle * Math.PI / 180;
                const getAbsolutePoints = (pts) => {
                    return pts.map(pt => {
                        let mirY = inst.isMirrored ? (localCenter.y - (pt.y - localCenter.y)) : pt.y;
                        let rotX = pt.x * Math.cos(rad) - mirY * Math.sin(rad);
                        let rotY = pt.x * Math.sin(rad) + mirY * Math.cos(rad);
                        return { x: inst.x + rotX, y: inst.y + rotY };
                    });
                };
                const drawPoints = getAbsolutePoints(tpl.points);

                tempCtx.beginPath();
                drawPoints.forEach((pt, idx) => {
                    if (idx === 0) tempCtx.moveTo(pt.x, pt.y); else tempCtx.lineTo(pt.x, pt.y);
                });
                tempCtx.closePath();
                tempCtx.strokeStyle = '#777777';
                tempCtx.lineWidth = 0.7;
                tempCtx.stroke();

                                tempCtx.beginPath();
                const pdfFoldEdge = typeof getTransformedFoldEdge === 'function'
                    ? getTransformedFoldEdge(tpl, inst, localCenter, rad)
                    : null;
                let polyWithAllowance = calculatePolygonAllowance(drawPoints, tpl.seamAllowance, pdfFoldEdge);
                let clockSum = 0;
                for (let i = 0; i < drawPoints.length; i++) {
                    let p1 = drawPoints[i];
                    let p2 = drawPoints[(i + 1) % drawPoints.length];
                    clockSum += (p2.x - p1.x) * (p2.y + p1.y);
                }
                if (clockSum > 0) polyWithAllowance = calculatePolygonAllowance(drawPoints.slice().reverse(), tpl.seamAllowance, pdfFoldEdge);


                polyWithAllowance.forEach((pt, idx) => {
                    if (idx === 0) tempCtx.moveTo(pt.x, pt.y); else tempCtx.lineTo(pt.x, pt.y);
                });
                tempCtx.closePath();
                tempCtx.strokeStyle = '#444444';
                tempCtx.lineWidth = 0.9;
                tempCtx.stroke();

                tempCtx.save();
                tempCtx.translate(inst.x, inst.y);
                const arrowLen = 35;
                const headLen = 12;
                tempCtx.beginPath();
                tempCtx.moveTo(0, -arrowLen); tempCtx.lineTo(0, arrowLen);
                tempCtx.moveTo(0, -arrowLen); tempCtx.lineTo(-headLen * 0.5, -arrowLen + headLen);
                tempCtx.moveTo(0, -arrowLen); tempCtx.lineTo(headLen * 0.5, -arrowLen + headLen);
                tempCtx.moveTo(0, arrowLen);  tempCtx.lineTo(-headLen * 0.5, arrowLen - headLen);
                tempCtx.moveTo(0, arrowLen);  tempCtx.lineTo(headLen * 0.5, arrowLen - headLen);
                tempCtx.strokeStyle = '#333';
                tempCtx.lineWidth = 0,8;
                tempCtx.stroke();
                tempCtx.restore();
                if (tpl.notches && tpl.notches.length > 0) {
                    const stemLen = 0.8 * PIXELS_PER_CM;
                    const capHalf = 0.35 * PIXELS_PER_CM;
                    tempCtx.strokeStyle = '#222222';
                    tempCtx.lineWidth = 0.8;
                    tpl.notches.forEach(n => {
                        const baseAbs = getAbsolutePoints([{ x: n.x, y: n.y }])[0];
                        const tipAbs = getAbsolutePoints([{ x: n.x + n.nx * stemLen, y: n.y + n.ny * stemLen }])[0];
                        const dx = tipAbs.x - baseAbs.x, dy = tipAbs.y - baseAbs.y;
                        const len = Math.hypot(dx, dy) || 1;
                        const ux = dx / len, uy = dy / len;
                        tempCtx.beginPath();
                        tempCtx.moveTo(baseAbs.x, baseAbs.y);
                        tempCtx.lineTo(tipAbs.x, tipAbs.y);
                        tempCtx.moveTo(tipAbs.x - (-uy) * capHalf, tipAbs.y - ux * capHalf);
                        tempCtx.lineTo(tipAbs.x + (-uy) * capHalf, tipAbs.y + ux * capHalf);
                        tempCtx.stroke();
                    });
                }


                               if (tpl.darts && tpl.darts.length > 0) {
                    tpl.darts.forEach(dartItem => {
                        const rawPoly = Array.isArray(dartItem) ? dartItem : dartItem.poly;
                        const extEndpoints = Array.isArray(dartItem) ? [] : (dartItem.extendEndpoints || []);
                        const drawDart = getAbsolutePoints(rawPoly);

                        tempCtx.beginPath();
                        drawDart.forEach((pt, idx) => {
                            if (idx === 0) tempCtx.moveTo(pt.x, pt.y); else tempCtx.lineTo(pt.x, pt.y);
                        });
                        tempCtx.closePath();
                        tempCtx.strokeStyle = '#666666';
                        tempCtx.lineWidth = 0.7;
                        tempCtx.stroke();

                        if (extEndpoints.length > 0 && tpl.seamAllowance > 0 && typeof rayIntersectPolygon === 'function') {
                            const n = drawDart.length;
                            extEndpoints.forEach(ep => {
                                const absEp = getAbsolutePoints([ep.p1, ep.p2]);
                                absEp.forEach(targetPt => {
                                    let vIdx = -1, minDist = 3;
                                    for (let k = 0; k < n; k++) {
                                        const d = Math.hypot(drawDart[k].x - targetPt.x, drawDart[k].y - targetPt.y);
                                        if (d < minDist) { minDist = d; vIdx = k; }
                                    }
                                    if (vIdx !== -1) {
                                        const currV = drawDart[vIdx];
                                        const prevV = drawDart[(vIdx - 1 + n) % n];
                                        const nextV = drawDart[(vIdx + 1) % n];
                                        const otherEnd = (targetPt === absEp[0]) ? absEp[1] : absEp[0];
                                        const neighborV = Math.hypot(prevV.x - otherEnd.x, prevV.y - otherEnd.y) > Math.hypot(nextV.x - otherEnd.x, nextV.y - otherEnd.y)
                                            ? prevV : nextV;
                                        const rayDir = { x: currV.x - neighborV.x, y: currV.y - neighborV.y };
                                        const hitPt = rayIntersectPolygon(currV, rayDir, polyWithAllowance);
                                        if (hitPt) {
                                            tempCtx.beginPath();
                                            tempCtx.moveTo(currV.x, currV.y);
                                            tempCtx.lineTo(hitPt.x, hitPt.y);
                                            tempCtx.strokeStyle = '#444444';
                                            tempCtx.lineWidth = 1.8;
                                            tempCtx.stroke();
                                        }
                                    }
                                });
                            });
                        }
                    });
                }


                                const pdfLabelLines = [];
                if (tpl.product) pdfLabelLines.push({ text: tpl.product, bold: false });
                if (tpl.sizes) pdfLabelLines.push({ text: tpl.sizes, bold: false });
                pdfLabelLines.push({ text: tpl.name + (inst.isMirrored ? " (Парная)" : ""), bold: true });
                if (tpl.material) pdfLabelLines.push({ text: tpl.material, bold: false });
                pdfLabelLines.push({ text: `Кол-во: ${tpl.count || 1} шт.`, bold: false });

                const pdfLineStep = 14;
                const pdfStartY = inst.y - ((pdfLabelLines.length - 1) * pdfLineStep) / 2;

                tempCtx.fillStyle = '#111111';
                tempCtx.textAlign = 'center';
                tempCtx.textBaseline = 'middle';
                                pdfLabelLines.forEach((lineObj, idx) => {
                    tempCtx.font = (lineObj.bold ? "bold " : "") + "11px Arial";
                    tempCtx.fillText(lineObj.text, inst.x, pdfStartY + idx * pdfLineStep);
                });

                // Фирменный мини-логотип и QR-код при экспорте в PDF
                const pdfBadgeY = pdfStartY + pdfLabelLines.length * pdfLineStep + 2;
                const pdfIconSize = 24;
                const pdfGap = 8;
                const hasLogo = typeof patternBrandLogoImg !== 'undefined' && patternBrandLogoImg.complete && patternBrandLogoImg.naturalWidth > 0;
                const hasQr = typeof patternBrandQrImg !== 'undefined' && patternBrandQrImg.complete && patternBrandQrImg.naturalWidth > 0;

                if (hasLogo || hasQr) {
                    const logoRatio = hasLogo ? (patternBrandLogoImg.naturalWidth / patternBrandLogoImg.naturalHeight) : 1;
                    const logoW = pdfIconSize * logoRatio;
                    const qrW = pdfIconSize;
                    const totalRowW = (hasLogo ? logoW : 0) + (hasLogo && hasQr ? pdfGap : 0) + (hasQr ? qrW : 0);
                    let curX = inst.x - totalRowW / 2;

                    if (hasLogo) {
                        tempCtx.drawImage(patternBrandLogoImg, curX, pdfBadgeY, logoW, pdfIconSize);
                        curX += logoW + pdfGap;
                    }
                    if (hasQr) {
                        tempCtx.drawImage(patternBrandQrImg, curX, pdfBadgeY, qrW, pdfIconSize);
                    }
                }

                tempCtx.restore();

            });
            tempCtx.restore();

            const imgData = tempCanvas.toDataURL('image/jpeg', 0.95);
            pdf.addImage(imgData, 'JPEG', margin_mm - overlapMm, margin_mm - overlapMm, printW_mm + (overlapMm * 2), printH_mm + (overlapMm * 2));

            pdf.setDrawColor(0, 0, 0);
            pdf.setLineWidth(0.3);
            pdf.rect(margin_mm, margin_mm, printW_mm, printH_mm);

            pdf.setFont("Helvetica", "bold");
            pdf.setFontSize(10);
            pdf.setTextColor(0, 0, 0);
            let pageSignature = `RYAD ${r + 1} - STOLBEC ${c + 1}  |  LIST ${totalPagesCreated}`;
            pdf.text(pageSignature, pageW_mm / 2, pageH_mm - 4, { align: "center" });
        }
    }

    currentPdfGridPreview = savedPreviewState;
    pdf.save(`alka_photo_layout_${format}.pdf`);
    document.getElementById('export-pdf-overlay').style.display = 'none';
    currentStatusLog = `Успех! Сгенерирован идеальный PDF-фотоснимок из ${totalPagesCreated} страниц.`;
    if (typeof draw === 'function') draw();
}

// --- 3. МЕНЕДЖЕР ПАМЯТИ LOCALSTORAGE И JSON ЭКСПОРТ/ИМПОРТ ---
let saprSlotsConfig = [];
let activeSaprSlotId = null;

function quickSaveToActiveSaprSlot() {
    if (activeSaprSlotId !== null && saprSlotsConfig.some(s => s.id === activeSaprSlotId)) {
        saveToSaprSlot(activeSaprSlotId, true);
    } else {
        const memOverlay = document.getElementById('memory-modal-overlay');
        if (memOverlay) {
            renderSaprSlotsUI();
            memOverlay.style.display = 'flex';
        }
        currentStatusLog = "Проект не привязан к ячейке памяти — выберите слот для сохранения.";
        if (typeof draw === 'function') draw();
    }
}

function initSaprSlotsSystem() {
    const savedConfig = localStorage.getItem('alka_sapr_slots_config');
    if (savedConfig) {
        saprSlotsConfig = JSON.parse(savedConfig);
    } else {
        saprSlotsConfig = [
            { id: 1, name: "Ячейка №1" },
            { id: 2, name: "Ячейка №2" },
            { id: 3, name: "Ячейка №3" }
        ];
        localStorage.setItem('alka_sapr_slots_config', JSON.stringify(saprSlotsConfig));
    }
    renderSaprSlotsUI();
}

function renderSaprSlotsUI() {
    const container = document.getElementById('sapr-slots-container');
    if (!container) return;
    container.innerHTML = '';
    saprSlotsConfig.forEach(slot => {
        const rawData = localStorage.getItem(`alka_sapr_slot_${slot.id}`);
        const hasData = rawData !== null;
        let parsedSlot = null;
        if (rawData) {
            try { parsedSlot = JSON.parse(rawData); } catch (e) {}
        }

        let thumbSrc = parsedSlot && parsedSlot.previewThumb ? parsedSlot.previewThumb : "";
        if (!thumbSrc && parsedSlot) {
            thumbSrc = buildFallbackThumbFromSavedData(parsedSlot);
        }

        const isCurrentActive = (typeof activeSaprSlotId !== 'undefined' && activeSaprSlotId === slot.id);
        const ptsCount = parsedSlot && parsedSlot.points ? parsedSlot.points.length : 0;
        const tplsCount = parsedSlot && parsedSlot.patternTemplates ? parsedSlot.patternTemplates.length : 0;

        const div = document.createElement('div');
        div.style.cssText = `display: flex; align-items: center; justify-content: space-between; gap: 12px; background: ${isCurrentActive ? 'rgba(255, 232, 240, 0.95)' : 'rgba(255, 255, 255, 0.85)'}; padding: 10px 12px; border-radius: 14px; border: ${isCurrentActive ? '1.5px solid #d81b60' : '1px solid rgba(233, 106, 150, 0.35)'}; box-shadow: 0 4px 12px rgba(186, 85, 122, 0.08);`;

        const thumbHtml = thumbSrc
            ? `<div style="width: 108px; height: 74px; min-width: 108px; border-radius: 10px; background: #fff; border: 1px solid rgba(233,106,150,0.4); display: flex; align-items: center; justify-content: center; overflow: hidden; padding: 4px; box-sizing: border-box;">
                   <img src="${thumbSrc}" style="max-width: 100%; max-height: 100%; width: auto; height: auto; object-fit: contain; display: block;">
               </div>`
            : `<div style="width: 108px; height: 74px; min-width: 108px; border-radius: 10px; background: #fff5f8; border: 1px dashed rgba(233,106,150,0.4); display: flex; align-items: center; justify-content: center; font-size: 11px; color: #b57b90;">
                   ${hasData ? 'Без превью' : 'Пусто'}
               </div>`;

        const metaText = hasData
            ? `Узлов: <b>${ptsCount}</b> • Лекал: <b>${tplsCount}</b>${isCurrentActive ? ' • <span style="color:#d81b60; font-weight:bold;">Активная ★</span>' : ''}`
            : 'Свободный слот';

        div.innerHTML = `
            <div style="display: flex; align-items: center; gap: 12px; flex: 1; min-width: 0;">
                ${thumbHtml}
                <div style="flex: 1; min-width: 0;" id="slot-title-container-${slot.id}">
                    <span style="font-weight: bold; font-size: 14px; color: #5c1632; cursor: text; border-bottom: 1px dashed #ad1457;" title="Кликните, чтобы переименовать" onclick="makeSlotNameEditable(${slot.id}, '${slot.name.replace(/'/g, "\\'")}')">
                        ${slot.name}
                    </span>
                    <div style="font-size: 11.5px; color: #7a4b5c; margin-top: 5px;">
                        ${metaText}
                    </div>
                </div>
            </div>
            <div style="display: flex; flex-direction: column; gap: 5px; flex-shrink: 0;">
                <div style="display: flex; gap: 5px;">
                    <button style="padding: 6px 10px; font-size: 11.5px;" onclick="saveToSaprSlot(${slot.id})">Сохранить</button>
                    <button style="padding: 6px 10px; font-size: 11.5px; ${!hasData ? 'opacity: 0.4; cursor: not-allowed;' : ''}" ${!hasData ? 'disabled' : ''} onclick="loadFromSaprSlot(${slot.id})">Открыть</button>
                </div>
                <button style="padding: 4px 8px; font-size: 11px; background: #883333 !important; border-color: transparent !important;" title="Полностью удалить ячейку" onclick="deleteSaprSlot(${slot.id})">Удалить ячейку 🗑</button>
            </div>
        `;
        container.appendChild(div);
    });
}


function deleteSaprSlot(id) {
    const slot = saprSlotsConfig.find(s => s.id === id);
    const slotName = slot ? slot.name : `Ячейка №${id}`;

    localStorage.removeItem(`alka_sapr_slot_${id}`);
    saprSlotsConfig = saprSlotsConfig.filter(s => s.id !== id);
    localStorage.setItem('alka_sapr_slots_config', JSON.stringify(saprSlotsConfig));
    if (activeSaprSlotId === id) activeSaprSlotId = null;

    currentStatusLog = `Ячейка "${slotName}" успешно удалена.`;
    renderSaprSlotsUI();
    draw();
}

function makeSlotNameEditable(id, currentName) {
    const container = document.getElementById(`slot-title-container-${id}`);
    if (!container) return;
    const input = document.createElement('input');
    input.type = 'text';
    input.value = currentName;
    input.style.cssText = "width: 100%; padding: 4px; font-size: 13px; font-weight: bold; border: 1px solid #7E57C2; border-radius: 4px; background: #fff; color: #333; font-family: sans-serif;";

    input.setAttribute('pointer-events', 'auto');
    container.innerHTML = '';
    container.appendChild(input);
    input.focus();
    input.select();

    input.addEventListener('blur', () => {
        finishSlotRenaming(id, input.value, currentName);
    });
    input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            input.blur();
        }
        if (e.key === 'Escape') {
            e.preventDefault();
            finishSlotRenaming(id, currentName, currentName);
        }
    });
}

function finishSlotRenaming(id, newName, oldName) {
    const slot = saprSlotsConfig.find(s => s.id === id);
    if (slot) {
        const finalName = newName && newName.trim() !== '' ? newName.trim() : oldName;
        slot.name = finalName;
        localStorage.setItem('alka_sapr_slots_config', JSON.stringify(saprSlotsConfig));
    }
    renderSaprSlotsUI();
}

function addNewSaprSlot() {
    const newId = saprSlotsConfig.length > 0 ? Math.max(...saprSlotsConfig.map(s => s.id)) + 1 : 1;
    saprSlotsConfig.push({ id: newId, name: `Ячейка №${newId}` });
    localStorage.setItem('alka_sapr_slots_config', JSON.stringify(saprSlotsConfig));
    renderSaprSlotsUI();
}

function generateCompactSlotThumbnail() {
    let fullDataUrl = null;
    if (typeof capture3dMannequinSnapshotDataUrl === "function" && typeof garmentPieces3D !== "undefined" && garmentPieces3D.length > 0) {
        fullDataUrl = capture3dMannequinSnapshotDataUrl();
    }
    if (!fullDataUrl && typeof captureInstancesSnapshotDataUrl === "function" && patternInstances && patternInstances.length > 0) {
        fullDataUrl = captureInstancesSnapshotDataUrl(patternInstances, false);
    }
    if (!fullDataUrl && typeof captureDesignSnapshotDataUrl === "function" && points && points.length > 0) {
        fullDataUrl = captureDesignSnapshotDataUrl();
    }
    return fullDataUrl || "";
}

function generateCompactSlotThumbnail() {
    let fullDataUrl = null;
    if (typeof capture3dMannequinSnapshotDataUrl === "function" && typeof garmentPieces3D !== "undefined" && garmentPieces3D.length > 0) {
        fullDataUrl = capture3dMannequinSnapshotDataUrl();
    }
    if (!fullDataUrl && typeof captureInstancesSnapshotDataUrl === "function" && patternInstances && patternInstances.length > 0) {
        fullDataUrl = captureInstancesSnapshotDataUrl(patternInstances, false);
    }
    if (!fullDataUrl && typeof captureDesignSnapshotDataUrl === "function" && points && points.length > 0) {
        fullDataUrl = captureDesignSnapshotDataUrl();
    }
    return fullDataUrl || "";
}

// Строит миниатюру даже для старых ячеек памяти, сохранённых до добавления фотокарточек
function buildFallbackThumbFromSavedData(data) {
    if (!data) return "";
    const pts = data.points || [];
    const crvs = data.curves || [];
    if (pts.length === 0) return "";

    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    pts.forEach(p => {
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.y > maxY) maxY = p.y;
    });
    if (!isFinite(minX)) return "";

    const pad = 20;
    const rawW = Math.max(120, (maxX - minX) + pad * 2);
    const rawH = Math.max(90, (maxY - minY) + pad * 2);
    const scale = Math.min(1, 260 / Math.max(rawW, rawH));

    const c = document.createElement('canvas');
    c.width = Math.round(rawW * scale);
    c.height = Math.round(rawH * scale);
    const g = c.getContext('2d');
    g.scale(scale, scale);
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, rawW, rawH);
    g.translate(-minX + pad, -minY + pad);

    pts.forEach(pt => {
        if (!pt.connect || !pt.parentName) return;
        const parent = pts.find(p => p.name === pt.parentName);
        if (!parent) return;
        g.beginPath(); g.strokeStyle = '#333'; g.lineWidth = 2.2;
        g.moveTo(parent.x, parent.y); g.lineTo(pt.x, pt.y); g.stroke();
    });
    crvs.forEach(cv => {
        const pS = pts.find(p => p.name === cv.start);
        const pE = pts.find(p => p.name === cv.end);
        if (!pS || !pE) return;
        g.beginPath(); g.strokeStyle = '#333'; g.lineWidth = 2.2;
        if (cv.type === 'bezier') {
            g.moveTo(pS.x, pS.y); g.bezierCurveTo(cv.cpX, cv.cpY, cv.cp2X, cv.cp2Y, pE.x, pE.y);
        } else {
            g.moveTo(pS.x, pS.y); g.lineTo(pE.x, pE.y);
        }
        g.stroke();
    });
    pts.forEach(pt => {
        g.beginPath(); g.arc(pt.x, pt.y, 3.5, 0, Math.PI * 2);
        g.fillStyle = '#d81b60'; g.fill();
    });
    return c.toDataURL('image/jpeg', 0.72);
}

function saveToSaprSlot(slotId, isQuickSave = false) {
    try {
        const slot = saprSlotsConfig.find(s => s.id === slotId);
        const slotName = slot ? slot.name : `Ячейка №${slotId}`;
        activeSaprSlotId = slotId;
        const previewThumb = generateCompactSlotThumbnail();

        const saprProjectData = {
            previewThumb: previewThumb,
            points: points,

            curves: curves,
            circles: circles,
            patternInstances: patternInstances,
            layoutInstances: layoutInstances,
            patternTemplates: patternTemplates,
                      garmentSeams3D: typeof garmentSeams3D !== 'undefined' ? garmentSeams3D : [],
          mannequinParams: (typeof fittingMannequin !== 'undefined' && fittingMannequin) ? fittingMannequin.params : null,

            tracingParams: {
                
                key: tracingActiveKey,
                scale: tracingScale,
                angle: tracingAngleDeg,
                offset: tracingOffsetCm,
                isMirroredOY: tracingIsMirroredOY,
                isMirroredOX: tracingIsMirroredOX,
                isLocked: window.tracingIsLocked
            }
        };
                localStorage.setItem(`alka_sapr_slot_${slotId}`, JSON.stringify(saprProjectData));
        currentStatusLog = isQuickSave
            ? `Ctrl+S: прогресс обновлён в "${slotName}"!`
            : `Успех: Чертеж успешно запечен в "${slotName}"!`;
    } catch (err) {
        currentStatusLog = "Ошибка сохранения";
    }
    document.getElementById('memory-modal-overlay').style.display = 'none';
    renderSaprSlotsUI();
    draw();
}

function loadFromSaprSlot(slotId) {
    const rawData = localStorage.getItem(`alka_sapr_slot_${slotId}`);
    const slot = saprSlotsConfig.find(s => s.id === slotId);
    const slotName = slot ? slot.name : `Ячейка №${slotId}`;
    if (!rawData) {
        currentStatusLog = `Ошибка: Ячейка "${slotName}" пуста!`;
        draw();
        return;
    }
    activeSaprSlotId = slotId;
    const data = JSON.parse(rawData);

    points = data.points || [];
    curves = data.curves || [];
    circles = data.circles || [];
    patternInstances = data.patternInstances || [];
    layoutInstances = data.layoutInstances || [];
    patternTemplates = data.patternTemplates || [];
  if (typeof garmentSeams3D !== 'undefined') {
      garmentSeams3D = data.garmentSeams3D || [];
      if (typeof active3dSeamIndex !== 'undefined') active3dSeamIndex = garmentSeams3D.length > 0 ? 0 : -1;
      if (typeof pending3dSewingEdgeA !== 'undefined') pending3dSewingEdgeA = null;
      if (typeof update3dSeamsUI === 'function') update3dSeamsUI();
      if (typeof rebuild3dSewingVisualLines === 'function') rebuild3dSewingVisualLines();
  }
  if (data.mannequinParams) {
      const mp = data.mannequinParams;
      if (document.getElementById('mannequin-chest') && mp.chest) document.getElementById('mannequin-chest').value = mp.chest;
      if (document.getElementById('mannequin-waist') && mp.waist) document.getElementById('mannequin-waist').value = mp.waist;
      if (document.getElementById('mannequin-hips') && mp.hips) document.getElementById('mannequin-hips').value = mp.hips;
      if (document.getElementById('mannequin-height') && mp.height) document.getElementById('mannequin-height').value = mp.height;
      if (typeof updateMannequinDimensions === 'function') updateMannequinDimensions();
  }

    if (data.tracingParams) {
        tracingActiveKey = data.tracingParams.key || "none";
        tracingScale = data.tracingParams.scale || 1.0;
        tracingAngleDeg = data.tracingParams.angle || 0;
        tracingOffsetCm = data.tracingParams.offset || { x: 10, y: 10 };
        tracingIsMirroredOY = data.tracingParams.isMirroredOY || false;
        tracingIsMirroredOX = data.tracingParams.isMirroredOX || false;
        window.tracingIsLocked = data.tracingParams.isLocked || false;

        document.getElementById('tracing-image-select').value = tracingActiveKey;
        document.getElementById('tracing-scale').value = Math.round(tracingScale * 100);
        if (document.getElementById('tracing-mirror-oy')) document.getElementById('tracing-mirror-oy').checked = tracingIsMirroredOY;
        if (document.getElementById('tracing-mirror-ox')) document.getElementById('tracing-mirror-ox').checked = tracingIsMirroredOX;
        document.getElementById('tracing-lock').checked = window.tracingIsLocked;
        document.getElementById('tracing-val-scale').innerText = Math.round(tracingScale * 100);
        if (tracingActiveKey !== 'none') tracingImageObj.src = TRACING_IMAGES_DB[tracingActiveKey] || "";
    }
    currentStatusLog = `Успех: Чертеж из ячейки "${slotName}" полностью восстановлен!`;
    document.getElementById('memory-modal-overlay').style.display = 'none';
    draw();
}

function openJsonExportModal() {
    const formatSelect = document.getElementById('export-file-format');
    if (formatSelect) formatSelect.value = 'json';
    toggleUnifiedExportFormat();
    document.getElementById('export-json-overlay').style.display = 'flex';
}

function toggleUnifiedExportFormat() {
    const fmt = document.getElementById('export-file-format')?.value || 'json';
    const jsonBlock = document.getElementById('json-export-sections');
    const dxfBlock = document.getElementById('dxf-export-description');
    const imgBlock = document.getElementById('image-export-description');

    if (jsonBlock) jsonBlock.style.display = (fmt === 'json') ? 'block' : 'none';
    if (dxfBlock) dxfBlock.style.display = (fmt === 'dxf') ? 'block' : 'none';
    if (imgBlock) imgBlock.style.display = (fmt === 'png' || fmt === 'jpg') ? 'block' : 'none';
}



function executeJsonFileExport() {
    const fmt = document.getElementById('export-file-format')?.value || 'json';

    if (fmt === 'dxf') {
        document.getElementById('export-json-overlay').style.display = 'none';
        if (typeof exportPatternsToDxf === 'function') {
            exportPatternsToDxf();
        }
        return;
    }

    if (fmt === 'png' || fmt === 'jpg') {
        document.getElementById('export-json-overlay').style.display = 'none';
        exportDraftToImage(fmt);
        return;
    }
    

    // Иначе выполняем стандартное сохранение в JSON
    const saveDesign = document.getElementById('export-sheet-design').checked;
    const savePatterns = document.getElementById('export-sheet-patterns').checked;
    const saveLayout = document.getElementById('export-sheet-layout').checked;
    if (!saveDesign && !savePatterns && !saveLayout) {
        alert("Ошибка: выберите хотя бы один лист для сохранения чертежа!");
        return;
    }
    const filePackage = {
        appSignature: "ALKA_CAD_PROJECT",
        exportTimestamp: Date.now(),
        sheetsPayload: {
            design: saveDesign ? {
                points: points,
                curves: curves,
                circles: circles,
                tracingParams: {
                    key: tracingActiveKey,
                    customBase64: TRACING_IMAGES_DB.custom || null,
                    scale: tracingScale,
                    angle: tracingAngleDeg,
                    offset: tracingOffsetCm,
                    isMirroredOY: tracingIsMirroredOY,
                    isMirroredOX: tracingIsMirroredOX,
                    isLocked: window.tracingIsLocked
                }
            } : null,
                      patterns: savePatterns ? {
              patternTemplates: patternTemplates,
              patternInstances: patternInstances,
              garmentSeams3D: typeof garmentSeams3D !== 'undefined' ? garmentSeams3D : [],
              mannequinParams: (typeof fittingMannequin !== 'undefined' && fittingMannequin) ? fittingMannequin.params : null
          } : null,


            layout: saveLayout ? {
                layoutInstances: layoutInstances,
                layoutSheetWidth: layoutSheetWidth,
                layoutSheetHeight: layoutSheetHeight,
                layoutTotalSetsCount: layoutTotalSetsCount
            } : null
        }
    };
    try {
        const jsonString = JSON.stringify(filePackage, null, 2);
        const blob = new Blob([jsonString], { type: "application/json" });

        const dateStr = new Date().toISOString().slice(0, 10);
        const fileName = `alka_pattern_${dateStr}.json`;

        const downloadLink = document.createElement("a");
        downloadLink.href = URL.createObjectURL(blob);
        downloadLink.download = fileName;

        downloadLink.click();
        document.getElementById('export-json-overlay').style.display = 'none';
        currentStatusLog = `Успех: Проект сохранен в файл "${fileName}" на ПК!`;
    } catch (err) {
        currentStatusLog = "Критическая ошибка экспорта: не удалось сгенерировать JSON.";
    }
    draw();
}

function triggerJsonImportSelector() {
    const fileInput = document.getElementById('alka-sapr-json-file-reader');
    if (fileInput) {
        fileInput.value = '';
        fileInput.click();
    }
}

function executeJsonFileImport(input) {
    const file = input.files?.[0];
    if (!file) {
        currentStatusLog = "Импорт отменен: файл не был выбран.";
        draw();
        return;
    }

    const extMatch = file.name.match(/\.([^.]+)$/);
    const ext = extMatch ? extMatch[1].toLowerCase() : "";

    // Если выбран DXF, Seamly2D (.sm2d / .s2d) или Valentina (.val) — передаём в импортёр сторонних САПР
    if (['dxf', 'sm2d', 's2d', 'val'].includes(ext)) {
        if (typeof handleDxfFileSelected === 'function') {
            handleDxfFileSelected({ target: { files: [file] } });
        }
        return;
    }

    // Иначе читаем как родной проект Алька CAD (.json)
    const reader = new FileReader();

    reader.onload = function(e) {
        try {
            const projectData = JSON.parse(e.target.result);

            if (projectData.appSignature !== "ALKA_CAD_PROJECT") {
                alert("Ошибка: Выбранный файл не является валидным проектом САПР ALKA CAD!");
                currentStatusLog = "Ошибка импорта: неверная сигнатура файла.";
                draw();
                return;
            }
            const payload = projectData.sheetsPayload;
            if (!payload) {
                currentStatusLog = "Ошибка импорта: пустой контейнер данных проекта.";
                draw();
                return;
            }
            let loadedSheets = [];
            if (payload.design) {
                points = payload.design.points || [];
                curves = payload.design.curves || [];
                circles = payload.design.circles || [];

                if (payload.design.tracingParams) {
                    const tp = payload.design.tracingParams;
                    tracingActiveKey = tp.key || "none";
                    if (tp.customBase64) TRACING_IMAGES_DB.custom = tp.customBase64;
                    tracingScale = tp.scale || 1.0;
                    tracingAngleDeg = tp.angle || 0;
                    tracingOffsetCm = tp.offset || { x: 10, y: 10 };
                    tracingIsMirroredOY = tp.isMirroredOY || false;
                    tracingIsMirroredOX = tp.isMirroredOX || false;
                    window.tracingIsLocked = tp.isLocked || false;

                    if (document.getElementById('tracing-image-select')) document.getElementById('tracing-image-select').value = tracingActiveKey;
                    if (document.getElementById('tracing-scale')) document.getElementById('tracing-scale').value = Math.round(tracingScale * 100);
                    if (document.getElementById('tracing-mirror-oy')) document.getElementById('tracing-mirror-oy').checked = tracingIsMirroredOY;
                    if (document.getElementById('tracing-mirror-ox')) document.getElementById('tracing-mirror-ox').checked = tracingIsMirroredOX;
                    if (document.getElementById('tracing-lock')) document.getElementById('tracing-lock').checked = window.tracingIsLocked;
                    if (document.getElementById('tracing-val-scale')) document.getElementById('tracing-val-scale').innerText = Math.round(tracingScale * 100);

                    if (tracingActiveKey !== 'none') {
                        tracingImageObj.src = TRACING_IMAGES_DB[tracingActiveKey] || "";
                    } else {
                        tracingImageObj.src = "";
                    }
                }

                fixedParentPoint = points.length > 0 ? points[points.length - 1] : null;
                loadedSheets.push("Чертеж");
            }
                     if (payload.patterns) {
              patternTemplates = payload.patterns.patternTemplates || [];
              patternInstances = payload.patterns.patternInstances || [];
              if (typeof garmentSeams3D !== 'undefined') {
                  garmentSeams3D = payload.patterns.garmentSeams3D || [];
                  if (typeof active3dSeamIndex !== 'undefined') active3dSeamIndex = garmentSeams3D.length > 0 ? 0 : -1;
                  if (typeof pending3dSewingEdgeA !== 'undefined') pending3dSewingEdgeA = null;
                  if (typeof update3dSeamsUI === 'function') update3dSeamsUI();
                  if (typeof rebuild3dSewingVisualLines === 'function') rebuild3dSewingVisualLines();
              }
                          if (typeof clearAll3dGarmentPieces === 'function') {
                clearAll3dGarmentPieces();
            }
            if (typeof refreshFittingPatternSelect === 'function') {
                refreshFittingPatternSelect();
            }
            if (payload.patterns.mannequinParams) {
                const mp = payload.patterns.mannequinParams;
                if (typeof ALL_MEASURE_KEYS !== 'undefined') {
                    ALL_MEASURE_KEYS.forEach(k => {
                        const inp = document.getElementById('m-val-' + k);
                        if (inp && typeof mp[k] === 'number') inp.value = mp[k];
                    });
                }
                if (document.getElementById('mannequin-chest') && mp.Sg3) document.getElementById('mannequin-chest').value = mp.Sg3;
                if (document.getElementById('mannequin-waist') && mp.St) document.getElementById('mannequin-waist').value = mp.St;
                if (document.getElementById('mannequin-hips') && mp.Sb) document.getElementById('mannequin-hips').value = mp.Sb;
                if (document.getElementById('mannequin-height') && mp.R) document.getElementById('mannequin-height').value = mp.R;
                if (typeof updateMannequinDimensions === 'function') updateMannequinDimensions();
            }

              loadedSheets.push("Лекала");
          }

            if (payload.layout) {
                layoutInstances = payload.layout.layoutInstances || [];
                layoutSheetWidth = payload.layout.layoutSheetWidth || 150;
                layoutSheetHeight = payload.layout.layoutSheetHeight || 300;
                layoutTotalSetsCount = payload.layout.layoutTotalSetsCount || 1;

                if (document.getElementById('layout-sheet-w')) document.getElementById('layout-sheet-w').value = layoutSheetWidth;
                if (document.getElementById('layout-sheet-h')) document.getElementById('layout-sheet-h').value = layoutSheetHeight;
                if (document.getElementById('layout-total-sets')) document.getElementById('layout-total-sets').value = layoutTotalSetsCount;

                loadedSheets.push("Раскладка");
            }

            selectedParentPoint = null;
            selectedPatternInstance = null;
            selectedCreationPoints = [];

            if (typeof calculateNestingMetrics === 'function') {
                calculateNestingMetrics();
            }
            currentStatusLog = `Успех: Из файла "${file.name}" загружены листы: [${loadedSheets.join(", ")}]!`;

        } catch (err) {
            console.error(err);
            alert("Критическая ошибка: Файл поврежден или имеет некорректный формат JSON.");
            currentStatusLog = "Ошибка чтения файла: поврежденный JSON.";
        }

        if (typeof draw === 'function') draw();
    };

    reader.readAsText(file);
}

function triggerJsonImportSelector() {
    const fileInput = document.getElementById('alka-sapr-json-file-reader');
    if (fileInput) {
        fileInput.value = '';
        fileInput.click();
    }
}


// --- 4. СТАРТОВАЯ ИНИЦИАЛИЗАЦИЯ ПРИЛОЖЕНИЯ ---
resizeCanvas();
cameraOffset = { x: canvas.width / 2, y: canvas.height / 2 };
initFirstPoint();
initSaprSlotsSystem();
draw();


// --- ПЕРЕКЛЮЧЕНИЕ СЕТКИ ПЕЧАТНЫХ ЛИСТОВ A4/A3 НА ЭКРАНЕ РАСКЛАДКИ ---
function changePdfGridPreview(value) {
    currentPdfGridPreview = value || 'none';
    if (typeof draw === 'function') draw();
}
// --- ОБРЕЗКА ШИРИНЫ И ДЛИНЫ НАСТИЛА ПО КРАЙНИМ ТОЧКАМ РАЗЛОЖЕННЫХ ЛЕКАЛ ---
function trimLayoutSheetToPatterns() {
    if (!layoutInstances || layoutInstances.length === 0) {
        currentStatusLog = "Нет разложенных лекал для обрезки настила!";
        draw();
        return;
    }

    let maxRightPx = 0;
    let maxBottomPx = 0;

    layoutInstances.forEach(inst => {
        const tpl = patternTemplates.find(t => t.id === inst.templateId);
        if (!tpl || !tpl.points || tpl.points.length === 0) return;

        const localCenter = getPolygonCenter(tpl.points);
        const currentAngle = inst.rotation + (90 - tpl.grainAngle);
        const rad = (currentAngle * Math.PI) / 180;
        const cosA = Math.cos(rad);
        const sinA = Math.sin(rad);

        // Переводим точки шва в мировые координаты раскладки
        const absPoints = tpl.points.map(pt => {
            const mirY = inst.isMirrored ? (localCenter.y - (pt.y - localCenter.y)) : pt.y;
            return {
                x: inst.x + (pt.x * cosA - mirY * sinA),
                y: inst.y + (pt.x * sinA + mirY * cosA)
            };
        });

        // Учитываем внешний контур с припуском на шов
        let clockSum = 0;
        for (let i = 0; i < absPoints.length; i++) {
            const p1 = absPoints[i];
            const p2 = absPoints[(i + 1) % absPoints.length];
            clockSum += (p2.x - p1.x) * (p2.y + p1.y);
        }
        const orderedPts = clockSum > 0 ? absPoints.slice().reverse() : absPoints;
        const outerPoly = calculatePolygonAllowance(orderedPts, tpl.seamAllowance);

        outerPoly.forEach(pt => {
            if (pt.x > maxRightPx) maxRightPx = pt.x;
            if (pt.y > maxBottomPx) maxBottomPx = pt.y;
        });
    });

    if (maxRightPx <= 0 || maxBottomPx <= 0) return;

    // Добавляем небольшой аккуратный отступ 0.5 см от крайнего среза и округляем до десятых сантиметра
    const paddingCm = 0.5;
    const newWidthCm = Math.max(5, Math.ceil(((maxRightPx / PIXELS_PER_CM) + paddingCm) * 10) / 10);
    const newHeightCm = Math.max(5, Math.ceil(((maxBottomPx / PIXELS_PER_CM) + paddingCm) * 10) / 10);

    layoutSheetWidth = newWidthCm;
    layoutSheetHeight = newHeightCm;

    // Синхронизируем значения в полях модалки параметров настила
    const wInput = document.getElementById('layout-sheet-w');
    const hInput = document.getElementById('layout-sheet-h');
    if (wInput) wInput.value = newWidthCm;
    if (hInput) hInput.value = newHeightCm;

    calculateNestingMetrics();
    currentStatusLog = `Настил обрезан по крайним лекалам: ${newWidthCm.toFixed(1)} × ${newHeightCm.toFixed(1)} см.`;
    draw();
}
function exportDraftToImage(format = 'png') {
    if ((!points || points.length === 0) && (!curves || curves.length === 0)) {
        currentStatusLog = "На чертеже нет элементов для сохранения в картинку!";
        draw();
        return;
    }

    // 1. Вычисляем точные границы (bounding box) всего чертежа
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    const expandBounds = (x, y) => {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
    };

    points.forEach(pt => expandBounds(pt.x, pt.y));

    if (typeof circles !== 'undefined') {
        circles.forEach(c => {
            const center = points.find(p => p.name === c.nodeName);
            if (center) {
                const rPx = c.radius * PIXELS_PER_CM;
                expandBounds(center.x - rPx, center.y - rPx);
                expandBounds(center.x + rPx, center.y + rPx);
            }
        });
    }

    if (typeof curves !== 'undefined') {
        curves.forEach(c => {
            if (c.type === 'arc' && c.cpX !== undefined) expandBounds(c.cpX, c.cpY);
            if (c.type === 'bezier') {
                if (c.cpX !== undefined) expandBounds(c.cpX, c.cpY);
                if (c.cp2X !== undefined) expandBounds(c.cp2X, c.cp2Y);
            }
            if (c.type === 'contour-tool' && c.pts) {
                c.pts.forEach(pt => expandBounds(pt.x, pt.y));
            }
        });
    }

    if (!isFinite(minX)) { minX = 0; maxX = 400; minY = 0; maxY = 300; }

    // 2. Создаём чистый холст с отступами 40 px и повышенной плотностью (2x)
    const padding = 40;
    const dpr = 2;
    const contentW = Math.max(200, (maxX - minX) + padding * 2);
    const contentH = Math.max(200, (maxY - minY) + padding * 2);

    const offCanvas = document.createElement('canvas');
    offCanvas.width = Math.round(contentW * dpr);
    offCanvas.height = Math.round(contentH * dpr);
    const oCtx = offCanvas.getContext('2d');

    oCtx.scale(dpr, dpr);

    // Белый фон (обязателен для JPG, чтобы не было чёрного фона вместо прозрачности)
    oCtx.fillStyle = '#ffffff';
    oCtx.fillRect(0, 0, contentW, contentH);

    oCtx.save();
    oCtx.translate(-minX + padding, -minY + padding);

    // 3. Окружности инструмента «Радиус»
    if (typeof circles !== 'undefined') {
        circles.forEach(circle => {
            const centerNode = points.find(p => p.name === circle.nodeName);
            if (!centerNode) return;
            const rPx = circle.radius * PIXELS_PER_CM;
            oCtx.beginPath();
            oCtx.strokeStyle = '#333333';
            oCtx.lineWidth = 1.4;
            oCtx.arc(centerNode.x, centerNode.y, rPx, 0, Math.PI * 2);
            oCtx.stroke();

            oCtx.fillStyle = '#c2185b';
            oCtx.font = 'italic 11px sans-serif';
            const label = showDimensions ? `${circle.name} (R: ${circle.radius} см)` : circle.name;
            oCtx.fillText(label, centerNode.x + (rPx + 10) * 0.7, centerNode.y - (rPx + 10) * 0.7);
        });
    }

    // 4. Основные линии из иерархии точек (parentName -> point)
    points.forEach(pt => {
        if (!pt.connect || !pt.parentName) return;
        const parent = points.find(p => p.name === pt.parentName);
        if (!parent) return;

        const hasCurve = curves.some(c =>
            (c.start === parent.name && c.end === pt.name) ||
            (c.start === pt.name && c.end === parent.name)
        );
        if (!hasCurve) {
            oCtx.beginPath();
            oCtx.strokeStyle = '#1a1a1a';
            oCtx.lineWidth = 2;
            oCtx.moveTo(parent.x, parent.y);
            oCtx.lineTo(pt.x, pt.y);
            oCtx.stroke();
        }
    });

    // 5. Все линии, дуги, кривые Безье и шаблонные контуры из curves
    curves.forEach(c => {
        const pStart = points.find(p => p.name === c.start);
        const pEnd = points.find(p => p.name === c.end);
        if (!pStart || !pEnd) return;

        oCtx.beginPath();
        oCtx.strokeStyle = '#1a1a1a';
        oCtx.lineWidth = 2;

        if (c.type === 'line') {
            oCtx.moveTo(pStart.x, pStart.y);
            oCtx.lineTo(pEnd.x, pEnd.y);
        } else if (c.type === 'arc') {
            const dx = pEnd.x - pStart.x, dy = pEnd.y - pStart.y;
            const perpX = -dy, perpY = dx;
            oCtx.moveTo(pStart.x, pStart.y);
            for (let t = 0; t <= 1.02; t += 0.02) {
                let cx, cy;
                if (c.shapeType === 's-shape') {
                    const peakT = (c.fishPeak || 50) / 100;
                    const factor = t < peakT ? Math.sin((t / peakT) * Math.PI) : -Math.sin(((t - peakT) / (1 - peakT)) * Math.PI);
                    cx = pStart.x + dx * t + perpX * (c.fishDeflection / PIXELS_PER_CM) * factor;
                    cy = pStart.y + dy * t + perpY * (c.fishDeflection / PIXELS_PER_CM) * factor;
                } else {
                    cx = pStart.x + dx * t + perpX * (c.fishDeflection / PIXELS_PER_CM) * Math.sin(t * Math.PI);
                    cy = pStart.y + dy * t + perpY * (c.fishDeflection / PIXELS_PER_CM) * Math.sin(t * Math.PI);
                }
                oCtx.lineTo(cx, cy);
            }
        } else if (c.type === 'bezier') {
            oCtx.moveTo(pStart.x, pStart.y);
            oCtx.bezierCurveTo(c.cpX, c.cpY, c.cp2X, c.cp2Y, pEnd.x, pEnd.y);
        } else if (c.type === 'contour-tool' && c.pts && c.pts.length > 1) {
            oCtx.moveTo(c.pts[0].x, c.pts[0].y);
            for (let k = 1; k < c.pts.length; k++) {
                oCtx.lineTo(c.pts[k].x, c.pts[k].y);
            }
        }
        oCtx.stroke();
    });

    // 6. Если включено отображение размеров — подписываем длины отрезков
    if (showDimensions) {
        oCtx.font = 'italic 11px sans-serif';
        oCtx.fillStyle = '#d81b60';
        curves.forEach(c => {
            const pStart = points.find(p => p.name === c.start);
            const pEnd = points.find(p => p.name === c.end);
            if (!pStart || !pEnd) return;
            const midX = c.type === 'arc' && c.cpX !== undefined ? c.cpX : (pStart.x + pEnd.x) / 2;
            const midY = c.type === 'arc' && c.cpY !== undefined ? c.cpY : (pStart.y + pEnd.y) / 2;
            const proxy = { parentName: c.start, name: c.end, x: pEnd.x, y: pEnd.y };
            oCtx.fillText((getCurveLength(proxy) / PIXELS_PER_CM).toFixed(1) + ' см', midX + 5, midY - 5);
        });
    }

    // 7. Узлы и названия точек
    points.forEach(pt => {
        oCtx.beginPath();
        oCtx.arc(pt.x, pt.y, 4.5, 0, Math.PI * 2);
        oCtx.fillStyle = '#1a1a1a';
        oCtx.fill();
        oCtx.strokeStyle = '#ffffff';
        oCtx.lineWidth = 1.5;
        oCtx.stroke();

        oCtx.fillStyle = '#4a2c38';
        oCtx.font = 'bold 12px Arial';
        oCtx.fillText(pt.name, pt.x + 8, pt.y - 8);
    });

    oCtx.restore();

    // 8. Скачивание файла
    const mimeType = format === 'jpg' ? 'image/jpeg' : 'image/png';
    const quality = format === 'jpg' ? 0.95 : undefined;
    const dateStr = new Date().toISOString().slice(0, 10);
    const fileName = `AlkaCAD_Draft_${dateStr}.${format}`;

    const link = document.createElement('a');
    link.download = fileName;
    link.href = offCanvas.toDataURL(mimeType, quality);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    currentStatusLog = `Чертёж сохранён в изображение "${fileName}"!`;
    draw();
}
