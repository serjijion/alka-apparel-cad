// =========================================================================
// МОДУЛЬ js/dxf-io.js: Импорт и экспорт чертежей и лекал в формате DXF (AAMA / CAD)
// =========================================================================

function triggerDxfImport() {
    const input = document.getElementById('dxf-file-input');
    if (input) {
        input.value = "";
        input.click();
    }
}

let pendingDxfContent = null;
let pendingDxfFileName = "";
let pendingImportExt = "dxf";

function handleDxfFileSelected(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    const extMatch = file.name.match(/\.([^.]+)$/);
    pendingImportExt = extMatch ? extMatch[1].toLowerCase() : "dxf";
    pendingDxfFileName = file.name.replace(/\.[^.]+$/, "");

    const reader = new FileReader();
    reader.onload = (e) => {
        pendingDxfContent = e.target.result;
        const infoEl = document.getElementById('dxf-import-file-info');
        if (infoEl) {
            const fmtLabel = ['sm2d', 's2d', 'val'].includes(pendingImportExt)
                ? 'Seamly2D / Valentina (XML)'
                : 'AutoCAD / AAMA DXF';
            infoEl.innerHTML = `Файл: <b>${file.name}</b> • Формат: <b>${fmtLabel}</b>`;
        }
        const overlay = document.getElementById('dxf-import-overlay');
        if (overlay) overlay.style.display = 'flex';
    };

    if (['sm2d', 's2d', 'val'].includes(pendingImportExt)) {
        reader.readAsText(file, 'UTF-8');
    } else {
        reader.readAsText(file, 'windows-1251');
    }
}


function closeDxfImportModal() {
    const overlay = document.getElementById('dxf-import-overlay');
    if (overlay) overlay.style.display = 'none';
    pendingDxfContent = null;
}

// --- НИЗКОУРОВНЕВЫЙ ПАРСЕР ПАР (ГРУППОВОЙ КОД + ЗНАЧЕНИЕ) ИЗ ТЕКСТА DXF ---
function parseDxfRawEntities(dxfText) {
    const rawLines = dxfText.replace(/\r\n/g, '\n').split('\n');
    const pairs = [];
    for (let i = 0; i + 1 < rawLines.length; i += 2) {
        const code = parseInt(rawLines[i].trim(), 10);
        const val = rawLines[i + 1].trim();
        if (!isNaN(code)) pairs.push({ code, val });
    }

    const entities = [];
    let inEntitiesSection = false;
    let currentEntity = null;
    let polyVertices = [];
    let currentVertex = null;

    for (let i = 0; i < pairs.length; i++) {
        const { code, val } = pairs[i];

        if (code === 0 && val === 'SECTION') {
            if (pairs[i + 1]?.code === 2 && pairs[i + 1]?.val === 'ENTITIES') {
                inEntitiesSection = true;
                i++;
                continue;
            }
        }
        if (code === 0 && val === 'ENDSEC' && inEntitiesSection) {
            if (currentEntity) entities.push(currentEntity);
            inEntitiesSection = false;
            break;
        }
        if (!inEntitiesSection) continue;

        if (code === 0) {
            if (val === 'VERTEX' && currentEntity && currentEntity.type === 'POLYLINE') {
                if (currentVertex) polyVertices.push(currentVertex);
                currentVertex = { x: 0, y: 0, bulge: 0 };
                continue;
            }
            if (val === 'SEQEND' && currentEntity && currentEntity.type === 'POLYLINE') {
                if (currentVertex) polyVertices.push(currentVertex);
                currentEntity.vertices = polyVertices;
                entities.push(currentEntity);
                currentEntity = null;
                currentVertex = null;
                polyVertices = [];
                continue;
            }

            if (currentEntity && currentEntity.type !== 'POLYLINE') {
                entities.push(currentEntity);
            }

            currentEntity = {
                type: val,
                layer: '0',
                points: [],
                controlPoints: []
            };
            if (val === 'POLYLINE') {
                polyVertices = [];
                currentVertex = null;
            }
            continue;
        }

        if (!currentEntity) continue;

        if (currentEntity.type === 'POLYLINE' && currentVertex) {
            if (code === 10) currentVertex.x = parseFloat(val) || 0;
            else if (code === 20) currentVertex.y = parseFloat(val) || 0;
            else if (code === 42) currentVertex.bulge = parseFloat(val) || 0;
            continue;
        }

        if (code === 8) currentEntity.layer = val;
        else if (code === 70) currentEntity.flags = parseInt(val, 10) || 0;
        else if (code === 10) {
            if (currentEntity.type === 'LWPOLYLINE') {
                currentEntity.points.push({ x: parseFloat(val) || 0, y: 0, bulge: 0 });
            } else if (currentEntity.type === 'SPLINE') {
                currentEntity.controlPoints.push({ x: parseFloat(val) || 0, y: 0 });
            } else {
                currentEntity.x1 = parseFloat(val) || 0;
            }
        } else if (code === 20) {
            if (currentEntity.type === 'LWPOLYLINE' && currentEntity.points.length > 0) {
                currentEntity.points[currentEntity.points.length - 1].y = parseFloat(val) || 0;
            } else if (currentEntity.type === 'SPLINE' && currentEntity.controlPoints.length > 0) {
                currentEntity.controlPoints[currentEntity.controlPoints.length - 1].y = parseFloat(val) || 0;
            } else {
                currentEntity.y1 = parseFloat(val) || 0;
            }
        } else if (code === 42 && currentEntity.type === 'LWPOLYLINE' && currentEntity.points.length > 0) {
            currentEntity.points[currentEntity.points.length - 1].bulge = parseFloat(val) || 0;
        } else if (code === 11) {
            if (currentEntity.type === 'SPLINE') {
                currentEntity.points.push({ x: parseFloat(val) || 0, y: 0 });
            } else {
                currentEntity.x2 = parseFloat(val) || 0;
            }
        } else if (code === 21) {
            if (currentEntity.type === 'SPLINE' && currentEntity.points.length > 0) {
                currentEntity.points[currentEntity.points.length - 1].y = parseFloat(val) || 0;
            } else {
                currentEntity.y2 = parseFloat(val) || 0;
            }
        } else if (code === 40) currentEntity.radius = parseFloat(val) || 0;
        else if (code === 50) currentEntity.startAngle = parseFloat(val) || 0;
        else if (code === 51) currentEntity.endAngle = parseFloat(val) || 0;
    }

    return entities;
}

function executeDxfImport() {
    if (!pendingDxfContent) return;

    if (['sm2d', 's2d', 'val'].includes(pendingImportExt)) {
        executeSeamlyS2dImport();
        return;
    }


   

    const unitMode = document.getElementById('dxf-import-units')?.value || 'mm';
    const targetScreen = document.getElementById('dxf-import-target')?.value || 'design';
    const clearBefore = document.getElementById('dxf-import-clear')?.checked;

    // Коэффициент перевода единиц DXF в сантиметры нашего САПРа
    let unitToCm = 0.1; // По умолчанию мм -> см (10 мм = 1 см)
    if (unitMode === 'cm') unitToCm = 1.0;
    else if (unitMode === 'inch') unitToCm = 2.54;

    const entities = parseDxfRawEntities(pendingDxfContent);
    closeDxfImportModal();

    if (!entities || entities.length === 0) {
        currentStatusLog = "Ошибка импорта DXF: в файле не найдена секция ENTITIES с геометрией.";
        draw();
        return;
    }

    // Собираем все сырые сегменты и полигоны
    const rawPolylines = []; // Массив замкнутых/разомкнутых ломаных [{ pts: [{x,y}], closed, layer }]
    const rawCircles = [];   // Окружности [{ cx, cy, r }]

    entities.forEach(ent => {
        if (ent.type === 'LINE' && ent.x1 !== undefined && ent.x2 !== undefined) {
            rawPolylines.push({
                pts: [{ x: ent.x1, y: ent.y1 }, { x: ent.x2, y: ent.y2 }],
                closed: false,
                layer: ent.layer
            });
        } else if (ent.type === 'LWPOLYLINE' && ent.points.length >= 2) {
            const isClosed = (ent.flags & 1) === 1;
            rawPolylines.push({
                pts: expandBulgePolyline(ent.points, isClosed),
                closed: isClosed,
                layer: ent.layer
            });
        } else if (ent.type === 'POLYLINE' && ent.vertices && ent.vertices.length >= 2) {
            const isClosed = (ent.flags & 1) === 1;
            rawPolylines.push({
                pts: expandBulgePolyline(ent.vertices, isClosed),
                closed: isClosed,
                layer: ent.layer
            });
        } else if (ent.type === 'SPLINE') {
            const srcPts = ent.points.length >= 2 ? ent.points : ent.controlPoints;
            if (srcPts.length >= 2) {
                rawPolylines.push({ pts: srcPts, closed: (ent.flags & 1) === 1, layer: ent.layer });
            }
        } else if (ent.type === 'ARC' && ent.radius > 0) {
            const arcPts = sampleDxfArc(ent.x1, ent.y1, ent.radius, ent.startAngle || 0, ent.endAngle || 360);
            rawPolylines.push({ pts: arcPts, closed: false, layer: ent.layer });
        } else if (ent.type === 'CIRCLE' && ent.radius > 0) {
            rawCircles.push({ cx: ent.x1, cy: ent.y1, r: ent.radius });
        }
    });

    // Находим общий bounding box в координатах DXF, чтобы красиво разместить чертёж на холсте
    let minX = Infinity, maxY = -Infinity;
    rawPolylines.forEach(pl => pl.pts.forEach(pt => {
        if (pt.x < minX) minX = pt.x;
        if (pt.y > maxY) maxY = pt.y;
    }));
    rawCircles.forEach(c => {
        if (c.cx - c.r < minX) minX = c.cx - c.r;
        if (c.cy + c.r > maxY) maxY = c.cy + c.r;
    });
    if (!isFinite(minX)) minX = 0;
    if (!isFinite(maxY)) maxY = 0;

    // В DXF ось Y направлена вверх, а на нашем холсте — вниз, поэтому инвертируем Y относительно maxY
    const convertPt = (dxfPt, offsetX = 120, offsetY = 100) => ({
        x: offsetX + (dxfPt.x - minX) * unitToCm * PIXELS_PER_CM,
        y: offsetY + (maxY - dxfPt.y) * unitToCm * PIXELS_PER_CM
    });

    if (targetScreen === 'patterns') {
        // ИМПОРТ СРАЗУ В ВИДЕ ГОТОВЫХ ЛЕКАЛ НА ЛИСТ «ЛЕКАЛА»
        if (clearBefore) {
            patternTemplates = [];
            patternInstances = [];
        }
        let createdCount = 0;
        rawPolylines.forEach((pl, idx) => {
            if (pl.pts.length < 3) return;
            const worldPts = pl.pts.map(p => convertPt(p, 0, 0));
            // Убираем дублирующую замыкающую точку в конце, если она совпадает с первой
            if (worldPts.length > 3 && Math.hypot(worldPts[0].x - worldPts[worldPts.length - 1].x, worldPts[0].y - worldPts[worldPts.length - 1].y) < 1.5) {
                worldPts.pop();
            }
            if (worldPts.length < 3) return;

            const center = getPolygonCenter(worldPts);
            let localPts = worldPts.map(pt => ({ x: pt.x - center.x, y: pt.y - center.y }));

            let clockSum = 0;
            for (let i = 0; i < localPts.length; i++) {
                const p1 = localPts[i], p2 = localPts[(i + 1) % localPts.length];
                clockSum += (p2.x - p1.x) * (p2.y + p1.y);
            }
            if (clockSum > 0) localPts.reverse();

            const tplId = 'tpl_dxf_' + Date.now() + '_' + idx;
            const partName = `${pendingDxfFileName || 'DXF_Деталь'}_${createdCount + 1}`;
            patternTemplates.push({
                id: tplId,
                name: partName,
                product: pendingDxfFileName || "",
                sizes: "",
                material: "",
                points: localPts,
                count: 1,
                seamAllowance: 1.0,
                grainAngle: 90,
                darts: [],
                pivotCenter: center
            });
            patternInstances.push({
                id: 'inst_dxf_' + Date.now() + '_' + idx,
                templateId: tplId,
                x: 220 + createdCount * 160,
                y: 260,
                rotation: 0,
                isLayoutClone: false
            });
            createdCount++;
        });

        switchWorkScreen('patterns');
        currentStatusLog = `Импорт DXF завершён: загружено лекал (${createdCount} шт.) из "${pendingDxfFileName}.dxf".`;
        draw();
        return;
    }

    // ИМПОРТ НА ЛИСТ «ЧЕРТЕЖ» С АВТО-СКЛЕИВАНИЕМ СОВПАДАЮЩИХ УЗЛОВ
    if (clearBefore) {
        points = [];
        curves = [];
        circles = [];
    }

    let baseOffsetX = 120;
    let baseOffsetY = 100;
    if (points.length > 0) {
        baseOffsetX = Math.max(...points.map(p => p.x)) + 6 * PIXELS_PER_CM;
        baseOffsetY = Math.min(...points.map(p => p.y));
    }

    const snapTolerancePx = 1.5;
    const getOrCreateNode = (pxPt) => {
        const existing = points.find(p => Math.hypot(p.x - pxPt.x, p.y - pxPt.y) < snapTolerancePx);
        if (existing) return existing;
        const node = {
            x: pxPt.x,
            y: pxPt.y,
            name: 'A' + points.length,
            connect: false,
            parentName: null
        };
        points.push(node);
        fixedParentPoint = node;
        return node;
    };

    rawPolylines.forEach(pl => {
        if (pl.pts.length < 2) return;
        const converted = pl.pts.map(p => convertPt(p, baseOffsetX, baseOffsetY));

        if (converted.length <= 15) {
            for (let i = 0; i < converted.length - 1; i++) {
                const n1 = getOrCreateNode(converted[i]);
                const n2 = getOrCreateNode(converted[i + 1]);
                if (n1.name !== n2.name) {
                    curves.push({ type: 'line', start: n1.name, end: n2.name });
                }
            }
            if (pl.closed && converted.length >= 3) {
                const nFirst = getOrCreateNode(converted[0]);
                const nLast = getOrCreateNode(converted[converted.length - 1]);
                if (nFirst.name !== nLast.name) {
                    curves.push({ type: 'line', start: nLast.name, end: nFirst.name });
                }
            }
        } else {
            const nStart = getOrCreateNode(converted[0]);
            const nEnd = getOrCreateNode(converted[converted.length - 1]);
            curves.push({
                type: 'contour-tool',
                start: nStart.name,
                end: nEnd.name,
                pts: converted
            });
        }
    });

    rawCircles.forEach((c, idx) => {
        const centerPx = convertPt({ x: c.cx, y: c.cy }, baseOffsetX, baseOffsetY);
        const centerNode = getOrCreateNode(centerPx);
        circles.push({
            nodeName: centerNode.name,
            name: `O_DXF_${idx + 1}`,
            radius: parseFloat((c.r * unitToCm).toFixed(2))
        });
    });

    switchWorkScreen('design');
    cameraOffset = { x: 80, y: 60 };
    zoom = 0.75;
    currentStatusLog = `Чертёж "${pendingDxfFileName}.dxf" импортирован: ${points.length} узлов, ${curves.length} линий/кривых.`;
    draw();
}

// Разворачивание дуговых сегментов DXF (bulge) в гладкие точки
function expandBulgePolyline(pts, isClosed) {
    const out = [];
    const count = isClosed ? pts.length : pts.length - 1;
    for (let i = 0; i < count; i++) {
        const p1 = pts[i];
        const p2 = pts[(i + 1) % pts.length];
        out.push({ x: p1.x, y: p1.y });

        if (p1.bulge && Math.abs(p1.bulge) > 1e-4) {
            const b = p1.bulge;
            const dx = p2.x - p1.x;
            const dy = p2.y - p1.y;
            const chord = Math.hypot(dx, dy);
            const theta = 4 * Math.atan(b);
            const radius = chord / (2 * Math.sin(Math.abs(theta) / 2));
            const sagitta = (chord / 2) * Math.abs(b);
            const distToCenter = radius - sagitta;

            const mx = (p1.x + p2.x) / 2;
            const my = (p1.y + p2.y) / 2;
            const nx = -dy / (chord || 1);
            const ny = dx / (chord || 1);
            const sign = b > 0 ? 1 : -1;
            const cx = mx + nx * distToCenter * sign;
            const cy = my + ny * distToCenter * sign;

            const startAng = Math.atan2(p1.y - cy, p1.x - cx);
            const steps = 16;
            for (let s = 1; s < steps; s++) {
                const ang = startAng + (theta * s) / steps;
                out.push({ x: cx + radius * Math.cos(ang), y: cy + radius * Math.sin(ang) });
            }
        }
    }
    if (!isClosed && pts.length > 0) {
        const last = pts[pts.length - 1];
        out.push({ x: last.x, y: last.y });
    }
    return out;
}

function sampleDxfArc(cx, cy, r, startDeg, endDeg) {
    let sweep = endDeg - startDeg;
    if (sweep <= 0) sweep += 360;
    const steps = 24;
    const res = [];
    for (let i = 0; i <= steps; i++) {
        const rad = ((startDeg + (sweep * i) / steps) * Math.PI) / 180;
        res.push({ x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) });
    }
    return res;
}

// --- ЭКСПОРТ ЧЕРТЕЖА (И ЛЕКАЛ ПРИ НАЛИЧИИ) В СТАНДАРТНЫЙ DXF (В МИЛЛИМЕТРАХ) ---
function exportPatternsToDxf() {
    const hasDesign = (points && points.length > 1) || (curves && curves.length > 0) || (circles && circles.length > 0);
    const hasPatterns = patternTemplates && patternTemplates.length > 0;

    if (!hasDesign && !hasPatterns) {
        currentStatusLog = "На чертеже нет линий для экспорта в DXF!";
        draw();
        return;
    }

    const pxToMm = 10 / PIXELS_PER_CM; // 1 см = 10 мм
    let dxf = "0\nSECTION\n2\nHEADER\n9\n$INSUNITS\n70\n4\n0\nENDSEC\n0\nSECTION\n2\nENTITIES\n";

    const addPolylineDxf = (ptsMm, layerName, closed = false) => {
        if (!ptsMm || ptsMm.length < 2) return;
        dxf += `0\nLWPOLYLINE\n8\n${layerName}\n90\n${ptsMm.length}\n70\n${closed ? 1 : 0}\n`;
        ptsMm.forEach(pt => {
            dxf += `10\n${pt.x.toFixed(3)}\n20\n${(-pt.y).toFixed(3)}\n`;
        });
    };

    let exportedSegmentsCount = 0;

    // 1. ЭКСПОРТ ВСЕЙ ГЕОМЕТРИИ С ЛИСТА «ЧЕРТЕЖ» (ПРЯМЫЕ, ДУГИ, БЕЗЬЕ, СПЛАЙНЫ, ОКРУЖНОСТИ)
    if (hasDesign) {
        // Определяем базовую точку (minX, minY), чтобы координаты в DXF начинались от 0
        const allX = points.map(p => p.x);
        const allY = points.map(p => p.y);
        const baseX = allX.length > 0 ? Math.min(...allX) : 0;
        const baseY = allY.length > 0 ? Math.min(...allY) : 0;

        const toMm = (pxPt) => ({
            x: (pxPt.x - baseX) * pxToMm,
            y: (pxPt.y - baseY) * pxToMm
        });

        // А. Все линии и кривые из массива curves
        if (typeof curves !== 'undefined') {
            curves.forEach(c => {
                const pStart = points.find(p => p.name === c.start);
                const pEnd = points.find(p => p.name === c.end);
                if (!pStart || !pEnd) return;

                if (c.type === 'line') {
                    addPolylineDxf([toMm(pStart), toMm(pEnd)], "0_DRAFT_LINES", false);
                    exportedSegmentsCount++;
                } else if (c.type === 'contour-tool' && c.pts && c.pts.length > 1) {
                    addPolylineDxf(c.pts.map(toMm), "0_DRAFT_CURVES", false);
                    exportedSegmentsCount++;
                } else if (c.type === 'arc') {
                    const arcPts = [];
                    const dx = pEnd.x - pStart.x, dy = pEnd.y - pStart.y;
                    const perpX = -dy, perpY = dx;
                    for (let k = 0; k <= 40; k++) {
                        const t = k / 40;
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
                        arcPts.push(toMm({ x: cx, y: cy }));
                    }
                    addPolylineDxf(arcPts, "0_DRAFT_CURVES", false);
                    exportedSegmentsCount++;
                } else if (c.type === 'bezier') {
                    const bezPts = [];
                    for (let k = 0; k <= 40; k++) {
                        const t = k / 40;
                        const cx = Math.pow(1 - t, 3) * pStart.x + 3 * Math.pow(1 - t, 2) * t * c.cpX + 3 * (1 - t) * t * t * c.cp2X + t * t * t * pEnd.x;
                        const cy = Math.pow(1 - t, 3) * pStart.y + 3 * Math.pow(1 - t, 2) * t * c.cpY + 3 * (1 - t) * t * t * c.cp2Y + t * t * t * pEnd.y;
                        bezPts.push(toMm({ x: cx, y: cy }));
                    }
                    addPolylineDxf(bezPts, "0_DRAFT_CURVES", false);
                    exportedSegmentsCount++;
                }
            });
        }

        // Б. Прямые отрезки, заданные через parentName -> point (если их нет в curves)
        points.forEach(pt => {
            if (pt.connect && pt.parentName) {
                const parent = points.find(p => p.name === pt.parentName);
                if (!parent) return;
                const alreadyInCurves = curves.some(c =>
                    (c.start === parent.name && c.end === pt.name) ||
                    (c.start === pt.name && c.end === parent.name)
                );
                if (!alreadyInCurves) {
                    addPolylineDxf([toMm(parent), toMm(pt)], "0_DRAFT_LINES", false);
                    exportedSegmentsCount++;
                }
            }
        });

        // В. Окружности инструмента «Радиус» (CIRCLE)
        if (typeof circles !== 'undefined') {
            circles.forEach(circ => {
                const center = points.find(p => p.name === circ.nodeName);
                if (!center) return;
                const cMm = toMm(center);
                const rMm = circ.radius * 10;
                dxf += `0\nCIRCLE\n8\n0_DRAFT_CIRCLES\n10\n${cMm.x.toFixed(3)}\n20\n${(-cMm.y).toFixed(3)}\n40\n${rMm.toFixed(3)}\n`;
                exportedSegmentsCount++;
            });
        }
    }

    // 2. ЕСЛИ ТАКЖЕ ЕСТЬ СОЗДАННЫЕ ЛЕКАЛА — ДОБАВЛЯЕМ ИХ СБОКУ НА СЛОЯХ AAMA (1_SEAM, 14_CUT)
    if (hasPatterns) {
        let offsetX_mm = hasDesign ? 800 : 0;
        patternTemplates.forEach(tpl => {
            const rawPtsMm = tpl.points.map(pt => ({ x: pt.x * pxToMm, y: pt.y * pxToMm }));
            const minX = Math.min(...rawPtsMm.map(p => p.x));
            const maxX = Math.max(...rawPtsMm.map(p => p.x));
            const shiftX = offsetX_mm - minX;

            addPolylineDxf(rawPtsMm.map(p => ({ x: p.x + shiftX, y: p.y })), "1_SEAM", true);

            if (tpl.seamAllowance > 0) {
                const allowPx = calculatePolygonAllowance(tpl.points, tpl.seamAllowance);
                addPolylineDxf(allowPx.map(pt => ({ x: pt.x * pxToMm + shiftX, y: pt.y * pxToMm })), "14_CUT", true);
            }

            if (tpl.darts && tpl.darts.length > 0) {
                tpl.darts.forEach(d => {
                    const poly = Array.isArray(d) ? d : d.poly;
                    addPolylineDxf(poly.map(pt => ({ x: pt.x * pxToMm + shiftX, y: pt.y * pxToMm })), "8_INTERNAL", true);
                });
            }

            offsetX_mm += (maxX - minX) + 50;
        });
    }

    dxf += "0\nENDSEC\n0\nEOF\n";

    const blob = new Blob([dxf], { type: "application/dxf" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `AlkaCAD_Draft_${new Date().toISOString().slice(0, 10)}.dxf`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    currentStatusLog = `Чертёж сохранён в DXF (${exportedSegmentsCount} линий/кривых${hasPatterns ? ` + ${patternTemplates.length} лекал` : ''}).`;
    draw();
}
// =========================================================================
// ПАРСЕР ЧЕРТЕЖЕЙ SEAMLY2D (.s2d) И VALENTINA (.val)
// =========================================================================
function executeSeamlyS2dImport() {
    const targetScreen = document.getElementById('dxf-import-target')?.value || 'design';
    const clearBefore = document.getElementById('dxf-import-clear')?.checked;

    const xmlText = pendingDxfContent;
    closeDxfImportModal();

    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(xmlText, "text/xml");
    if (xmlDoc.getElementsByTagName("parsererror").length > 0) {
        currentStatusLog = "Ошибка чтения файла: повреждённая структура XML.";
        draw();
        return;
    }

    // 1. Считываем инкременты и мерки (если вшиты в файл)
    const varsMap = {};
   xmlDoc.querySelectorAll("variables variable, increments increment, measurements body-measurements m").forEach(inc => {

        const name = inc.getAttribute("name");
        const val = parseFloat(inc.getAttribute("formula") || inc.getAttribute("value"));
        if (name && !isNaN(val)) {
            varsMap[name] = val;
            varsMap[name.replace(/^#/, "")] = val;
        }
    });

    const nodesById = {};
    const draftEdges = [];

    const evalSeamlyExpr = (rawStr) => {
        if (!rawStr) return 0;
        let expr = String(rawStr).trim().replace(/,/g, '.');
        if (/^[+-]?\d+(\.\d+)?$/.test(expr)) return parseFloat(expr);

        // Подставляем #переменные и известные мерки
        Object.keys(varsMap).sort((a, b) => b.length - a.length).forEach(k => {
            const esc = k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            expr = expr.replace(new RegExp(esc, 'g'), `(${varsMap[k]})`);
        });

        // Длины отрезков Line_A_A1
        expr = expr.replace(/Line_([A-Za-zА-Яа-я0-9_]+)_([A-Za-zА-Яа-я0-9_]+)/g, (_, n1, n2) => {
            const pt1 = Object.values(nodesById).find(n => n.name === n1);
            const pt2 = Object.values(nodesById).find(n => n.name === n2);
            if (!pt1 || !pt2) return "0";
            return String(Math.hypot(pt2.xCm - pt1.xCm, pt2.yCm - pt1.yCm));
        });

        // Углы отрезков AngleLine_A_A1
        expr = expr.replace(/AngleLine_([A-Za-zА-Яа-я0-9_]+)_([A-Za-zА-Яа-я0-9_]+)/g, (_, n1, n2) => {
            const pt1 = Object.values(nodesById).find(n => n.name === n1);
            const pt2 = Object.values(nodesById).find(n => n.name === n2);
            if (!pt1 || !pt2) return "0";
            let deg = Math.atan2(-(pt2.yCm - pt1.yCm), pt2.xCm - pt1.xCm) * (180 / Math.PI);
            if (deg < 0) deg += 360;
            return String(deg);
        });

        expr = expr.replace(/CurrentLength|CurrentSeamAllowance/gi, "0");

        // Если остались неизвестные внешние мерки из .vit файла — подставляем заглушку 10 см, чтобы чертёж не схлопнулся
        expr = expr.replace(/[A-Za-zА-Яа-я_][A-Za-zА-Яа-я0-9_]*/g, "10");

        if (!/^[0-9+\-*/().\s]+$/.test(expr)) return 0;
        try {
            const v = Function('"use strict"; return (' + expr + ')')();
            return (typeof v === 'number' && isFinite(v)) ? v : 0;
        } catch (e) {
            return 0;
        }
    };

    const getPt = (id) => nodesById[String(id)] || null;

    // 2. Читаем <calculation> (Seamly2D .sm2d) и <modeling> (Valentina .val)
    const calcNodes = xmlDoc.querySelectorAll("draftBlock calculation > *, draw calculation > *, draw modeling > *");

    calcNodes.forEach(el => {
        const tag = el.tagName.toLowerCase();
        const id = el.getAttribute("id");

        if (tag === "point") {
            const pType = el.getAttribute("type");
            const name = el.getAttribute("name") || ("P" + id);
            let xCm = 0, yCm = 0;

            if (pType === "single") {
                xCm = parseFloat(el.getAttribute("x")) || 0;
                yCm = parseFloat(el.getAttribute("y")) || 0;
            } else if (pType === "endLine") {
                const base = getPt(el.getAttribute("basePoint"));
                const len = evalSeamlyExpr(el.getAttribute("length"));
                const ang = evalSeamlyExpr(el.getAttribute("angle"));
                const rad = (ang * Math.PI) / 180;
                if (base) {
                    xCm = base.xCm + len * Math.cos(rad);
                    yCm = base.yCm - len * Math.sin(rad);
                    if (el.getAttribute("typeLine") !== "none") {
                        draftEdges.push({ type: 'line', p1: base, p2: null, targetId: id });
                    }
                }
            } else if (pType === "alongLine") {
                const p1 = getPt(el.getAttribute("firstPoint"));
                const p2 = getPt(el.getAttribute("secondPoint"));
                const len = evalSeamlyExpr(el.getAttribute("length"));
                if (p1 && p2) {
                    const d = Math.hypot(p2.xCm - p1.xCm, p2.yCm - p1.yCm) || 1;
                    xCm = p1.xCm + ((p2.xCm - p1.xCm) / d) * len;
                    yCm = p1.yCm + ((p2.yCm - p1.yCm) / d) * len;
                }
            } else if (pType === "normal") {
                const p1 = getPt(el.getAttribute("firstPoint"));
                const p2 = getPt(el.getAttribute("secondPoint"));
                const len = evalSeamlyExpr(el.getAttribute("length"));
                const extraAng = evalSeamlyExpr(el.getAttribute("angle"));
                if (p1 && p2) {
                    const baseAng = Math.atan2(-(p2.yCm - p1.yCm), p2.xCm - p1.xCm) * (180 / Math.PI);
                    const rad = ((baseAng + 90 + extraAng) * Math.PI) / 180;
                    xCm = p1.xCm + len * Math.cos(rad);
                    yCm = p1.yCm - len * Math.sin(rad);
                    if (el.getAttribute("typeLine") !== "none") {
                        draftEdges.push({ type: 'line', p1: p1, p2: null, targetId: id });
                    }
                }
            } else if (pType === "pointOfIntersection") {
                const px = getPt(el.getAttribute("firstPoint"));
                const py = getPt(el.getAttribute("secondPoint"));
                if (px && py) {
                    xCm = px.xCm;
                    yCm = py.yCm;
                }
            } else if (pType === "lineIntersect") {
                const a1 = getPt(el.getAttribute("p1Line1"));
                const a2 = getPt(el.getAttribute("p2Line1"));
                const b1 = getPt(el.getAttribute("p1Line2"));
                const b2 = getPt(el.getAttribute("p2Line2"));
                if (a1 && a2 && b1 && b2) {
                    const denom = (a1.xCm - a2.xCm) * (b1.yCm - b2.yCm) - (a1.yCm - a2.yCm) * (b1.xCm - b2.xCm);
                    if (Math.abs(denom) > 1e-6) {
                        const t = ((a1.xCm - b1.xCm) * (b1.yCm - b2.yCm) - (a1.yCm - b1.yCm) * (b1.xCm - b2.xCm)) / denom;
                        xCm = a1.xCm + t * (a2.xCm - a1.xCm);
                        yCm = a1.yCm + t * (a2.yCm - a1.yCm);
                    }
                }
            } else if (pType === "bisector") {
                const p1 = getPt(el.getAttribute("firstPoint"));
                const p2 = getPt(el.getAttribute("secondPoint"));
                const p3 = getPt(el.getAttribute("thirdPoint"));
                const len = evalSeamlyExpr(el.getAttribute("length"));
                if (p1 && p2 && p3) {
                    const a1 = Math.atan2(-(p1.yCm - p2.yCm), p1.xCm - p2.xCm);
                    const a3 = Math.atan2(-(p3.yCm - p2.yCm), p3.xCm - p2.xCm);
                    const mid = (a1 + a3) / 2;
                    xCm = p2.xCm + len * Math.cos(mid);
                    yCm = p2.yCm - len * Math.sin(mid);
                }
            }

            const nodeObj = { id, name, xCm, yCm };
            nodesById[String(id)] = nodeObj;

            draftEdges.forEach(edge => {
                if (edge.targetId === id && !edge.p2) edge.p2 = nodeObj;
            });

        } else if (tag === "line") {
            const p1 = getPt(el.getAttribute("firstPoint"));
            const p2 = getPt(el.getAttribute("secondPoint"));
            if (p1 && p2 && el.getAttribute("typeLine") !== "none") {
                draftEdges.push({ type: 'line', p1, p2 });
            }

        } else if (tag === "spline") {
            const p1 = getPt(el.getAttribute("point1"));
            const p4 = getPt(el.getAttribute("point4"));
            const a1 = evalSeamlyExpr(el.getAttribute("angle1"));
            const a2 = evalSeamlyExpr(el.getAttribute("angle2"));
            const l1 = evalSeamlyExpr(el.getAttribute("length1")) || 2;
            const l2 = evalSeamlyExpr(el.getAttribute("length2")) || 2;

            if (p1 && p4) {
                const r1 = (a1 * Math.PI) / 180;
                const r2 = (a2 * Math.PI) / 180;
                draftEdges.push({
                    type: 'bezier',
                    p1,
                    p2: p4,
                    cp1: { xCm: p1.xCm + l1 * Math.cos(r1), yCm: p1.yCm - l1 * Math.sin(r1) },
                    cp2: { xCm: p4.xCm + l2 * Math.cos(r2), yCm: p4.yCm - l2 * Math.sin(r2) }
                });
            }
        } else if (tag === "splinepath") {
            const pathPts = el.querySelectorAll("point");
            for (let i = 0; i + 1 < pathPts.length; i++) {
                const nA = pathPts[i];
                const nB = pathPts[i + 1];
                const p1 = getPt(nA.getAttribute("pointOfSpline"));
                const p4 = getPt(nB.getAttribute("pointOfSpline"));
                const a1 = evalSeamlyExpr(nA.getAttribute("angle2"));
                const a2 = evalSeamlyExpr(nB.getAttribute("angle1"));
                const l1 = evalSeamlyExpr(nA.getAttribute("length2")) || 2;
                const l2 = evalSeamlyExpr(nB.getAttribute("length1")) || 2;
                if (p1 && p4) {
                    const r1 = (a1 * Math.PI) / 180;
                    const r2 = (a2 * Math.PI) / 180;
                    draftEdges.push({
                        type: 'bezier',
                        p1,
                        p2: p4,
                        cp1: { xCm: p1.xCm + l1 * Math.cos(r1), yCm: p1.yCm - l1 * Math.sin(r1) },
                        cp2: { xCm: p4.xCm + l2 * Math.cos(r2), yCm: p4.yCm - l2 * Math.sin(r2) }
                    });
                }
            }
        }
    });

       const importedNodes = Object.values(nodesById);
    if (importedNodes.length === 0) {
        const rootTag = xmlDoc.documentElement ? xmlDoc.documentElement.tagName : "нет";
        const childTags = xmlDoc.documentElement 
            ? Array.from(xmlDoc.documentElement.children).map(c => c.tagName).join(", ") 
            : "пусто";
        const allPointsCount = xmlDoc.getElementsByTagName("point").length;
        currentStatusLog = `Точек не найдено! Корень: <${rootTag}>, внутри: [${childTags}], всего тегов <point>: ${allPointsCount}`;
        draw();
        return;
    }


    if (clearBefore) {
        points = [];
        curves = [];
        circles = [];
    }

    const minXCm = Math.min(...importedNodes.map(n => n.xCm));
    const minYCm = Math.min(...importedNodes.map(n => n.yCm));
    let offsetX = 120;
    let offsetY = 100;
    if (points.length > 0) {
        offsetX = Math.max(...points.map(p => p.x)) + 6 * PIXELS_PER_CM;
        offsetY = Math.min(...points.map(p => p.y));
    }

    const toCanvasPx = (xCm, yCm) => ({
        x: offsetX + (xCm - minXCm) * PIXELS_PER_CM,
        y: offsetY + (yCm - minYCm) * PIXELS_PER_CM
    });

    const createdCadNodes = {};
    importedNodes.forEach(n => {
        const px = toCanvasPx(n.xCm, n.yCm);
        const safeName = points.some(p => p.name === n.name) ? `${n.name}_s` : n.name;
        const cadNode = { x: px.x, y: px.y, name: safeName, connect: false, parentName: null };
        points.push(cadNode);
        createdCadNodes[n.id] = cadNode;
        fixedParentPoint = cadNode;
    });

    draftEdges.forEach(edge => {
        if (!edge.p1 || !edge.p2) return;
        const n1 = createdCadNodes[edge.p1.id];
        const n2 = createdCadNodes[edge.p2.id];
        if (!n1 || !n2) return;

        if (edge.type === 'line') {
            curves.push({ type: 'line', start: n1.name, end: n2.name });
        } else if (edge.type === 'bezier') {
            const c1 = toCanvasPx(edge.cp1.xCm, edge.cp1.yCm);
            const c2 = toCanvasPx(edge.cp2.xCm, edge.cp2.yCm);
            curves.push({
                type: 'bezier',
                start: n1.name,
                end: n2.name,
                cpX: c1.x,
                cpY: c1.y,
                cp2X: c2.x,
                cp2Y: c2.y
            });
        }
    });

    switchWorkScreen('design');
    cameraOffset = { x: 80, y: 60 };
    zoom = 0.75;
    currentStatusLog = `Проект Seamly2D "${pendingDxfFileName}.${pendingImportExt}" загружен: ${importedNodes.length} точек, ${curves.length} линий и кривых!`;
    draw();
}
