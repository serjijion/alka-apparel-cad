// =========================================================================
// js/geometry.js — Математическое и геометрическое ядро Алька CAD v4.5
// =========================================================================

// Конвертация пикселей в выбранные единицы измерения (см, мм, м)
function pxToUnits(px, unit) {
    const cm = px / PIXELS_PER_CM;
    if (unit === "mm") return cm * 10;
    if (unit === "m") return cm / 100;
    return cm;
}

// Конвертация выбранных единиц измерения в пиксели
function unitsToPx(val, unit) {
    let cm = val;
    if (unit === "mm") cm = val / 10;
    if (unit === "m") cm = val * 100;
    return cm * PIXELS_PER_CM;
}

// Расчёт угла наклона отрезка к оси OX в градусах (0..360)
function calculateSewingAngle(bx, by, tx, ty) {
    let a = Math.atan2(by - ty, tx - bx) * (180 / Math.PI);
    return Math.round(a < 0 ? a + 360 : a);
}

// Геометрический профиль фабричных лекал («Рыбка» и «Сапожок»)
// Вспомогательная функция плавного сплайна Катмулла-Рома через массив точек
function evaluateCatmullRom(pts, t) {
    const maxIdx = pts.length - 1;
    const rawIdx = Math.max(0, Math.min(maxIdx, t * maxIdx));
    const i = Math.min(maxIdx - 1, Math.floor(rawIdx));
    const lt = rawIdx - i;

    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[Math.min(maxIdx, i + 1)];
    const p3 = pts[Math.min(maxIdx, i + 2)];

    const lt2 = lt * lt;
    const lt3 = lt2 * lt;

    const x = 0.5 * (
        (2 * p1.x) +
        (-p0.x + p2.x) * lt +
        (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * lt2 +
        (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * lt3
    );
    const y = 0.5 * (
        (2 * p1.y) +
        (-p0.y + p2.y) * lt +
        (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * lt2 +
        (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * lt3
    );
    return { x, y };
}

// Геометрический профиль фабричных лекал («Рыбка» и «Сапожок») с плавным дуговым сплайном
function evaluateTemplateMath(type, t, baseScale) {
    let cx = 0, cy = 0;

    if (type === 'fish') {
        const scale = baseScale * 1.5;
        const fishPts = [
            {x: -3.96827393544446, y: 1.2424426746412}, // D
            {x: -3.54478302677, y: 1.4092724265433},    // E
            {x: 0.2923012669791, y: 2.5899137476969},   // F
            {x: 3.3850682060879, y: 3.3342311023371},   // G
            {x: 5.541021922977, y: 3.5395600277552},    // H
            {x: 6.6831640706147, y: 3.3085649866599},   // J
            {x: 7.5686450614799, y: 2.7182443260831},   // I
            {x: 7.838139276091, y: 1.9225947400883},    // K
            {x: 7.5943111771571, y: 1.1269451540935},   // L
            {x: 7.1964863841597, y: 0.7547864767734},   // M
            {x: 6.6959971284533, y: 0.6007897827099},   // N
            {x: 6.1698417570697, y: 0.7034542454189},   // O
            {x: 5.8105161375882, y: 0.9601154021914},   // P
            {x: 5.566680386543, y: 1.2809418481517},    // Q
            {x: 5.3870252289135, y: 1.5113968892523},   // R
            {x: 5.2586946505273, y: 1.3579401951881},   // S
            {x: 4.9507012624002, y: 0.870283997321},    // T
            {x: 4.6427078742732, y: 0.5237914356781},   // U
            {x: 4.1935508499213, y: 0.5879567247812},   // V
            {x: 3.1540731649926, y: 0.6264555898387},   // W
            {x: 2.2044268849343, y: 0.5751236670326},   // Z
            {x: 1.6526053978734, y: 0.5109583778395},   // A1
            {x: 0.7799574648469, y: 0.3697947416146},   // B1
            {x: 0.1511376307542, y: 0.2671302789056},   // C1
            {x: -0.400683563067, y: 0.1387997005193},   // D1
            {x: -1, y: 0},                              // E1
            {x: -1.7224888136851, y: 0.0618013534876},  // F1
            {x: -2.5951367467117, y: 0.2799633367442},  // G1
            {x: -3.2496226964816, y: 0.5751236670326},  // H1
            {x: -3.647447489479, y: 0.8061187081279},   // I1
            {x: -3.9145057116887, y: 1.0135354763181}   // J1
        ];

        const smoothPt = evaluateCatmullRom(fishPts, t);
        cx = 100 + smoothPt.x * 13.5 * (scale / 40);
        cy = 68 - smoothPt.y * 13.5 * (scale / 40);
    } else if (type === 'boot') {
        const scale = baseScale * 1.5;
        const bootPts = [
            {x: -3.9090936790898, y: -4.328395297829},  // C
            {x: -3.5979175160378, y: -3.8517488551387}, // D
            {x: -3.3987220830839, y: -3.5477137206302}, // E
            {x: -3.1575907695082, y: -3.0549671233233}, // F
            {x: -2.8325876946887, y: -2.3839930333735}, // G
            {x: -2.4132288884701, y: -1.3775318984488}, // H
            {x: -2.2350013958272, y: -0.4968784053896}, // I
            {x: -1.9877881864971, y: 0.7089620684505},  // J
            {x: -1.5867573463808, y: 2.7270527477452},  // K
            {x: -1.5608843889539, y: 3.1668930240018},  // L
            {x: -0.9658063681363, y: 3.1539565452883},  // M
            {x: -1.0434252404168, y: -4.297455193646}   // N
        ];

        const smoothPt = evaluateCatmullRom(bootPts, t);
        cx = 205 + smoothPt.x * 28 * (scale / 40);
        cy = 90 - smoothPt.y * 15 * (scale / 40);
    }
    return { x: cx, y: cy };
}

// Расчёт геометрии проекции контура («Рыбка»/«Сапожок») для переноса на чертёж
function calculateProjectedGeometry(type, depth) {
    projectedCurveGeometry = [];
    const steps = 40;
    const selectStart = templateSelectStart;
    const selectEnd = templateSelectEnd;
    const midT = (selectStart + selectEnd) / 2;
    const centerPt = evaluateTemplateMath(type, midT, 35);
    const mirrorOXChecked = document.getElementById('pattern-mirror-ox').checked;
    const mirrorOYChecked = document.getElementById('pattern-mirror-oy').checked;
    for (let i = 0; i <= steps; i++) {
        const ratio = i / steps;
        const t = selectStart + (selectEnd - selectStart) * ratio;
        const pt = evaluateTemplateMath(type, t, 35);
        let relX = pt.x - centerPt.x;
        let relY = pt.y - centerPt.y;
        if (mirrorOXChecked) relY = -relY;
        if (mirrorOYChecked) relX = -relX;
        projectedCurveGeometry.push({ x: relX, y: relY });
    }
}

// Интегральный расчёт длины сегмента (прямая, дуга, S-кривая, Безье или шаблонный контур)
function getCurveLength(pt) {
    if (!pt || !pt.parentName) return 0;
    const parent = points.find(p => p.name === pt.parentName);
    const target = points.find(p => p.name === pt.name) || pt;
    if (!parent || !target) return 0;

       // Ищем актуальную (последнюю добавленную) кривую между этими двумя точками
    const matchingCurves = curves.filter(curve =>
        (curve.start === parent.name && curve.end === target.name) ||
        (curve.start === target.name && curve.end === parent.name)
    );
    const c = matchingCurves.find(curve => curve.type !== 'line') || matchingCurves.at(-1);


    if (!c || c.type === 'line') {
        return Math.hypot(target.x - parent.x, target.y - parent.y);
    }

    // 1. Шаблонный контур («Рыбка» / «Сапожок»)
    if (c.type === 'contour-tool' && c.pts && c.pts.length > 1) {
        let len = 0;
        for (let i = 1; i < c.pts.length; i++) {
            len += Math.hypot(c.pts[i].x - c.pts[i - 1].x, c.pts[i].y - c.pts[i - 1].y);
        }
        return len;
    }

    // Определяем реальные начальную и конечную точки кривой, чтобы не инвертировать знак прогиба
    const cStart = points.find(p => p.name === c.start) || parent;
    const cEnd = points.find(p => p.name === c.end) || target;

    let len = 0;
    const steps = 100; // Повышенная точность интегрирования (100 шагов)
    let lastX = cStart.x;
    let lastY = cStart.y;

    for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        let cx, cy;

        if (c.type === 'arc') {
            const dx = cEnd.x - cStart.x;
            const dy = cEnd.y - cStart.y;
            const perpX = -dy;
            const perpY = dx;
            if (c.shapeType === 's-shape') {
                const peakT = (c.fishPeak || 50) / 100;
                const factor = t < peakT
                    ? Math.sin((t / peakT) * Math.PI)
                    : -Math.sin(((t - peakT) / (1 - peakT)) * Math.PI);
                cx = cStart.x + dx * t + perpX * (c.fishDeflection / PIXELS_PER_CM) * factor;
                cy = cStart.y + dy * t + perpY * (c.fishDeflection / PIXELS_PER_CM) * factor;
            } else {
                cx = cStart.x + dx * t + perpX * (c.fishDeflection / PIXELS_PER_CM) * Math.sin(t * Math.PI);
                cy = cStart.y + dy * t + perpY * (c.fishDeflection / PIXELS_PER_CM) * Math.sin(t * Math.PI);
            }
        } else if (c.type === 'bezier') {
            const mt = 1 - t;
            cx = mt * mt * mt * cStart.x + 3 * mt * mt * t * c.cpX + 3 * mt * t * t * c.cp2X + t * t * t * cEnd.x;
            cy = mt * mt * mt * cStart.y + 3 * mt * mt * t * c.cpY + 3 * mt * t * t * c.cp2Y + t * t * t * cEnd.y;
        } else {
            cx = cStart.x + (cEnd.x - cStart.x) * t;
            cy = cStart.y + (cEnd.y - cStart.y) * t;
        }

        len += Math.hypot(cx - lastX, cy - lastY);
        lastX = cx;
        lastY = cy;
    }
    return len;
}

// Построение эквидистантного припуска на шов для замкнутого полигона (с учётом линии сгиба без припуска)
function calculatePolygonAllowance(polyPoints, allowanceCm, foldEdge = null) {
    const allowancePx = allowanceCm * PIXELS_PER_CM;
    const count = polyPoints.length;
    if (count < 3) return polyPoints.map(p => ({ x: p.x, y: p.y }));

    // Проверка, лежит ли ребро [pA, pB] на отрезке сгиба foldEdge
    const isEdgeOnFold = (pA, pB) => {
        if (!foldEdge || !foldEdge.p1 || !foldEdge.p2) return false;
        const fx = foldEdge.p2.x - foldEdge.p1.x;
        const fy = foldEdge.p2.y - foldEdge.p1.y;
        const fLen = Math.hypot(fx, fy);
        if (fLen < 1e-4) return false;
        const ux = fx / fLen, uy = fy / fLen;

        const distLineA = Math.abs((pA.x - foldEdge.p1.x) * uy - (pA.y - foldEdge.p1.y) * ux);
        const distLineB = Math.abs((pB.x - foldEdge.p1.x) * uy - (pB.y - foldEdge.p1.y) * ux);
        if (distLineA > 1.5 || distLineB > 1.5) return false;

        const projA = (pA.x - foldEdge.p1.x) * ux + (pA.y - foldEdge.p1.y) * uy;
        const projB = (pB.x - foldEdge.p1.x) * ux + (pB.y - foldEdge.p1.y) * uy;
        return projA >= -1.5 && projA <= fLen + 1.5 && projB >= -1.5 && projB <= fLen + 1.5;
    };

    let result = [];
    for (let i = 0; i < count; i++) {
        const pPrev = polyPoints[(i - 1 + count) % count];
        const pCurr = polyPoints[i];
        const pNext = polyPoints[(i + 1) % count];

        const a1 = isEdgeOnFold(pPrev, pCurr) ? 0 : allowancePx;
        const a2 = isEdgeOnFold(pCurr, pNext) ? 0 : allowancePx;

        if (a1 === 0 && a2 === 0) {
            result.push({ x: pCurr.x, y: pCurr.y });
            continue;
        }

        let v1x = pCurr.x - pPrev.x;
        let v1y = pCurr.y - pPrev.y;
        let len1 = Math.hypot(v1x, v1y);
        if (len1 !== 0) { v1x /= len1; v1y /= len1; }

        let v2x = pNext.x - pCurr.x;
        let v2y = pNext.y - pCurr.y;
        let len2 = Math.hypot(v2x, v2y);
        if (len2 !== 0) { v2x /= len2; v2y /= len2; }

        let n1x = v1y, n1y = -v1x;
        let n2x = v2y, n2y = -v2x;

        const det = v1x * v2y - v1y * v2x;
        if (Math.abs(det) > 0.05) {
            // Пересечение двух смещённых на a1 и a2 прямых
            const o1x = pPrev.x + n1x * a1, o1y = pPrev.y + n1y * a1;
            const o2x = pCurr.x + n2x * a2, o2y = pCurr.y + n2y * a2;
            const t = ((o2x - o1x) * v2y - (o2y - o1y) * v2x) / det;
            const ix = o1x + v1x * t;
            const iy = o1y + v1y * t;
                           const maxShift = Math.max(a1, a2);
        if (Math.hypot(ix - pCurr.x, iy - pCurr.y) <= maxShift) {
            result.push({ x: ix, y: iy });
        } else {
            // Биссектриса внешнего угла, направленная наружу от вершины
            let bx = n1x + n2x;
            let by = n1y + n2y;
            const bLen = Math.hypot(bx, by) || 1;
            bx /= bLen;
            by /= bLen;

            // Плоская шапочка (miter cap) на расстоянии ровно maxShift (1 x припуск) от вершины вдоль биссектрисы
            const capX = pCurr.x + bx * maxShift;
            const capY = pCurr.y + by * maxShift;

            const d1 = v1x * bx + v1y * by;
            const t1 = Math.abs(d1) > 1e-6 ? (((capX - o1x) * bx + (capY - o1y) * by) / d1) : len1;

            const d2 = v2x * bx + v2y * by;
            const t2 = Math.abs(d2) > 1e-6 ? (((capX - o2x) * bx + (capY - o2y) * by) / d2) : 0;

            result.push({ x: o1x + v1x * t1, y: o1y + v1y * t1 });
            result.push({ x: o2x + v2x * t2, y: o2y + v2y * t2 });
        }


        } else {
            const avgA = (a1 + a2) * 0.5;
            result.push({ x: pCurr.x + n1x * avgA, y: pCurr.y + n1y * avgA });
        }
    }
    return result;
}

// Вспомогательная функция трансформации отрезка сгиба шаблона в мировые координаты экземпляра
function getTransformedFoldEdge(tpl, inst, localCenter, rad) {
    if (!tpl || !tpl.foldEdge || !tpl.foldEdge.p1 || !tpl.foldEdge.p2) return null;
    const cosA = Math.cos(rad);
    const sinA = Math.sin(rad);
    const mapPt = (pt) => {
        const mirY = inst.isMirrored ? (localCenter.y - (pt.y - localCenter.y)) : pt.y;
        return {
            x: inst.x + (pt.x * cosA - mirY * sinA),
            y: inst.y + (pt.x * sinA + mirY * cosA)
        };
    };
    return {
        p1: mapPt(tpl.foldEdge.p1),
        p2: mapPt(tpl.foldEdge.p2)
    };
}

// Геометрический центр (центроид вершин) полигона
function getPolygonCenter(polyPoints) {
    let sumX = 0, sumY = 0;
    if (polyPoints.length === 0) return { x: 0, y: 0 };
    polyPoints.forEach(p => { sumX += p.x; sumY += p.y; });
    return { x: sumX / polyPoints.length, y: sumY / polyPoints.length };
}

// Проверка попадания точки (курсора) внутрь инстанса лекала с учётом припуска
function isPointInPatternInstance(px, py, inst) {
    const tpl = patternTemplates.find(t => t.id === inst.templateId);
    if (!tpl) return false;
    let dx = px - inst.x;
    let dy = py - inst.y;
    let rad = -inst.rotation * Math.PI / 180;
    let rotX = dx * Math.cos(rad) - dy * Math.sin(rad);
    let rotY = dx * Math.sin(rad) + dy * Math.cos(rad);
    const outerPoly = calculatePolygonAllowance(tpl.points, tpl.seamAllowance);
    let inside = false;
    for (let i = 0, j = outerPoly.length - 1; i < outerPoly.length; j = i++) {
        let xi = outerPoly[i].x, yi = outerPoly[i].y;
        let xj = outerPoly[j].x, yj = outerPoly[j].y;
        let intersect = ((yi > rotY) !== (yj > rotY)) && (rotX < (xj - xi) * (rotY - yi) / (yj - yi) + xi);
        if (intersect) inside = !inside;
    }
    return inside;
}

// Габариты повёрнутого полигона
function getRotatedPolygonBounds(polyPoints, rotationDeg) {
    const rad = rotationDeg * Math.PI / 180;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    polyPoints.forEach(pt => {
        const rotX = pt.x * Math.cos(rad) - pt.y * Math.sin(rad);
        const rotY = pt.x * Math.sin(rad) + pt.y * Math.cos(rad);
        if (rotX < minX) minX = rotX;
        if (rotX > maxX) maxX = rotX;
        if (rotY < minY) minY = rotY;
        if (rotY > maxY) maxY = rotY;
    });
    return { width: maxX - minX, height: maxY - minY };
}

// Проверка коллизии двух лекал на раскладке (SAT)
function checkPatternCollision(inst1, inst2, poly1, poly2, marginPx) {
    const b1 = getRotatedPolygonBounds(poly1, inst1.rotation);
    const b2 = getRotatedPolygonBounds(poly2, inst2.rotation);
    if (Math.abs(inst1.x - inst2.x) > (b1.width / 2 + b2.width / 2 + marginPx) ||
        Math.abs(inst1.y - inst2.y) > (b1.height / 2 + b2.height / 2 + marginPx)) {
        return false;
    }
    const getGlobalPoly = (inst, poly) => {
        const rad = inst.rotation * Math.PI / 180;
        return poly.map(pt => ({
            x: inst.x + (pt.x * Math.cos(rad) - pt.y * Math.sin(rad)),
            y: inst.y + (pt.x * Math.sin(rad) + pt.y * Math.cos(rad))
        }));
    };
    const gPoly1 = getGlobalPoly(inst1, poly1);
    const gPoly2 = getGlobalPoly(inst2, poly2);
    const polys = [gPoly1, gPoly2];
    for (let i = 0; i < polys.length; i++) {
        const polygon = polys[i];
        for (let i1 = 0; i1 < polygon.length; i1++) {
            const i2 = (i1 + 1) % polygon.length;
            const p1 = polygon[i1];
            const p2 = polygon[i2];
            const normal = { x: -(p2.y - p1.y), y: p2.x - p1.x };
            const len = Math.hypot(normal.x, normal.y);
            if (len !== 0) { normal.x /= len; normal.y /= len; }
            const project = (poly, norm) => {
                let min = Infinity, max = -Infinity;
                poly.forEach(pt => {
                    const dot = pt.x * norm.x + pt.y * norm.y;
                    if (dot < min) min = dot;
                    if (dot > max) max = dot;
                });
                return { min, max };
            };
            const proj1 = project(gPoly1, normal);
            const proj2 = project(gPoly2, normal);
            if (proj1.max + marginPx < proj2.min || proj2.max + marginPx < proj1.min) return false;
        }
    }
    return true;
}

// Вычисление площади полигона по формуле шнурования Гаусса (в кв. пикселях)
function calculatePolygonArea(polyPoints) {
    let area = 0;
    const count = polyPoints.length;
    if (count < 3) return 0;
    for (let i = 0; i < count; i++) {
        const j = (i + 1) % count;
        area += polyPoints[i].x * polyPoints[j].y;
        area -= polyPoints[j].x * polyPoints[i].y;
    }
    return Math.abs(area) / 2;
}

// Разбиение элемента (прямая, дуга, Безье, шаблонный контур) на набор отрезков для анализа пересечений
function getLineSegments(elem) {
    if (!elem) return null;
    if (elem.type === 'circle') return null;

    const c = elem.curveRef || elem;
    const parent = points.find(p => p.name === c.start);
    const pt = points.find(p => p.name === c.end);
    if (!parent || !pt) return null;
    let segments = [];

    if (c.type === 'line') {
        return [{ x1: parent.x, y1: parent.y, x2: pt.x, y2: pt.y }];
    }

    if (c.type === 'arc') {
        const dx = pt.x - parent.x;
        const dy = pt.y - parent.y;
        const perpX = -dy;
        const perpY = dx;
        let lastX = parent.x;
        let lastY = parent.y;
        const steps = 30;

        for (let i = 1; i <= steps; i++) {
            const t = i / steps;
            let cx, cy;
            if (c.shapeType === 's-shape') {
                const peakT = c.fishPeak / 100;
                const factor = t < peakT ? Math.sin((t / peakT) * Math.PI) : -Math.sin(((t - peakT) / (1 - peakT)) * Math.PI);
                cx = parent.x + dx * t + perpX * (c.fishDeflection / PIXELS_PER_CM) * factor;
                cy = parent.y + dy * t + perpY * (c.fishDeflection / PIXELS_PER_CM) * factor;
            } else {
                cx = parent.x + dx * t + perpX * (c.fishDeflection / PIXELS_PER_CM) * Math.sin(t * Math.PI);
                cy = parent.y + dy * t + perpY * (c.fishDeflection / PIXELS_PER_CM) * Math.sin(t * Math.PI);
            }
            segments.push({ x1: lastX, y1: lastY, x2: cx, y2: cy });
            lastX = cx;
            lastY = cy;
        }
        return segments;
    }

    if (c.type === 'bezier') {
        let lastX = parent.x;
        let lastY = parent.y;
        const steps = 30;
        for (let i = 1; i <= steps; i++) {
            const t = i / steps;
            const cx = Math.pow(1 - t, 3) * parent.x + 3 * Math.pow(1 - t, 2) * t * c.cpX + 3 * (1 - t) * t * t * c.cp2X + t * t * t * pt.x;
            const cy = Math.pow(1 - t, 3) * parent.y + 3 * Math.pow(1 - t, 2) * t * c.cpY + 3 * (1 - t) * t * t * c.cp2Y + t * t * t * pt.y;
            segments.push({ x1: lastX, y1: lastY, x2: cx, y2: cy });
            lastX = cx;
            lastY = cy;
        }
        return segments;
    }

    if (c.type === 'contour-tool' && c.pts && c.pts.length > 1) {
        for (let i = 0; i < c.pts.length - 1; i++) {
            segments.push({ x1: c.pts[i].x, y1: c.pts[i].y, x2: c.pts[i + 1].x, y2: c.pts[i + 1].y });
        }
        return segments;
    }

    return null;
}

// Пересечение двух отрезков
function checkSegmentIntersection(s1, s2) {
    const denom = (s2.y2 - s2.y1) * (s1.x2 - s1.x1) - (s2.x2 - s2.x1) * (s1.y2 - s1.y1);
    if (denom === 0) return null;

    const ua = ((s2.x2 - s2.x1) * (s1.y1 - s2.y1) - (s2.y2 - s2.y1) * (s1.x1 - s2.x1)) / denom;
    const ub = ((s1.x2 - s1.x1) * (s1.y1 - s2.y1) - (s1.y2 - s1.y1) * (s1.x1 - s2.x1)) / denom;

    const eps = 0.000001;
    if (ua >= -eps && ua <= 1 + eps && ub >= -eps && ub <= 1 + eps) {
        return {
            x: s1.x1 + ua * (s1.x2 - s1.x1),
            y: s1.y1 + ua * (s1.y2 - s1.y1)
        };
    }
    return null;
}

// Пересечение отрезка и окружности
function checkSegmentCircleIntersection(seg, circle) {
    const center = points.find(p => p.name === circle.nodeName);
    if (!center) return [];
    const r = circle.radius * PIXELS_PER_CM;
    const dx = seg.x2 - seg.x1;
    const dy = seg.y2 - seg.y1;
    const A = dx * dx + dy * dy;
    if (A === 0) return [];
    const B = 2 * (dx * (seg.x1 - center.x) + dy * (seg.y1 - center.y));
    const C = (seg.x1 - center.x) * (seg.x1 - center.x) + (seg.y1 - center.y) * (seg.y1 - center.y) - r * r;
    const det = B * B - 4 * A * C;
    if (det < 0) return [];
    let results = [];
    const t1 = (-B + Math.sqrt(det)) / (2 * A);
    if (t1 >= 0 && t1 <= 1) results.push({ x: seg.x1 + t1 * dx, y: seg.y1 + t1 * dy });
    const t2 = (-B - Math.sqrt(det)) / (2 * A);
    if (t2 >= 0 && t2 <= 1 && Math.abs(t1 - t2) > 0.001) results.push({ x: seg.x1 + t2 * dx, y: seg.y1 + t2 * dy });
    return results;
}

// Пересечение двух окружностей
function checkCircleCircleIntersection(c1, c2) {
    const p1 = points.find(p => p.name === c1.nodeName);
    const p2 = points.find(p => p.name === c2.nodeName);
    if (!p1 || !p2) return [];
    const d = Math.hypot(p2.x - p1.x, p2.y - p1.y);
    const r1 = c1.radius * PIXELS_PER_CM;
    const r2 = c2.radius * PIXELS_PER_CM;
    if (d > r1 + r2 || d < Math.abs(r1 - r2) || d === 0) return [];
    const a = (r1 * r1 - r2 * r2 + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(0, r1 * r1 - a * a));
    const x2 = p1.x + a * (p2.x - p1.x) / d;
    const y2 = p1.y + a * (p2.y - p1.y) / d;
    let results = [];
    results.push({
        x: x2 + h * (p2.y - p1.y) / d,
        y: y2 - h * (p2.x - p1.x) / d
    });
    if (h > 0.001) {
        results.push({
            x: x2 - h * (p2.y - p1.y) / d,
            y: y2 + h * (p2.x - p1.x) / d
        });
    }
    return results;
}

// Поворот вершин полигона относительно его центра
function rotatePolygonPoints(polyPoints, angleDeg) {
    const rad = angleDeg * Math.PI / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);

    let sumX = 0, sumY = 0;
    polyPoints.forEach(p => { sumX += p.x; sumY += p.y; });
    const cx = sumX / polyPoints.length;
    const cy = sumY / polyPoints.length;
    return polyPoints.map(p => {
        let relX = p.x - cx;
        let relY = p.y - cy;
        return {
            x: cx + (relX * cos - relY * sin),
            y: cy + (relX * sin + relY * cos)
        };
    });
}

// Подбор угла с минимальной площадью описанного прямоугольника
function getAbsoluteBestAngleForPdf(polyPoints) {
    let bestAngle = 0;
    let minArea = Infinity;
    for (let angle = 0; angle < 360; angle += 10) {
        const rotatedPoints = rotatePolygonPoints(polyPoints, angle);

        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        rotatedPoints.forEach(pt => {
            if (pt.x < minX) minX = pt.x;
            if (pt.x > maxX) maxX = pt.x;
            if (pt.y < minY) minY = pt.y;
            if (pt.y > maxY) maxY = pt.y;
        });
        const width = maxX - minX;
        const height = maxY - minY;
        const area = width * height;
        if (area < minArea) {
            minArea = area;
            bestAngle = angle;
        }
    }
    return bestAngle;
}

// Отсечение полигона прямой (алгоритм Сазерленда — Ходжмана)
function clipPolygonByLine(polyPoints, axis, coord, side) {
    if (polyPoints.length < 3) return [];
    let result = [];

    for (let i = 0; i < polyPoints.length; i++) {
        let current = polyPoints[i];
        let next = polyPoints[(i + 1) % polyPoints.length];

        let curVal = (axis === 'X') ? current.x : current.y;
        let nextVal = (axis === 'X') ? next.x : next.y;

        let curInside = (side === -1) ? (curVal <= coord) : (curVal >= coord);
        let nextInside = (side === -1) ? (nextVal <= coord) : (nextVal >= coord);

        if (curInside) {
            result.push({ x: current.x, y: current.y });
        }

        if (curInside !== nextInside) {
            let t = (coord - curVal) / (nextVal - curVal);
            let intersectX = current.x + t * (next.x - current.x);
            let intersectY = current.y + t * (next.y - current.y);
            result.push({ x: intersectX, y: intersectY });
        }
    }

    return result.filter((pt, idx, self) =>
        idx === 0 || Math.hypot(pt.x - self[idx - 1].x, pt.y - self[idx - 1].y) > 0.01
    );
}

// Нарезка полигона лекала по границам печатного листа (x1, y1, x2, y2)
function фрагментироватьЛекалоДляЛиста(polyPoints, x1, y1, x2, y2) {
    let output = polyPoints;

    output = clipPolygonByLine(output, 'X', x1, 1);
    output = clipPolygonByLine(output, 'X', x2, -1);
    output = clipPolygonByLine(output, 'Y', y1, 1);
    output = clipPolygonByLine(output, 'Y', y2, -1);

    if (output.length >= 3) {
        return output;
    }
    return null;
}
// Поиск ближайшей точки пересечения луча (origin + t * dir, t > 0) с замкнутым полигоном (срезом припуска)
function rayIntersectPolygon(origin, dir, poly) {
    if (!poly || poly.length < 3) return null;
    const len = Math.hypot(dir.x, dir.y);
    if (len < 1e-6) return null;
    const dx = dir.x / len;
    const dy = dir.y / len;

    let bestT = Infinity;
    let bestPt = null;

    for (let i = 0; i < poly.length; i++) {
        const p1 = poly[i];
        const p2 = poly[(i + 1) % poly.length];
        const sx = p2.x - p1.x;
        const sy = p2.y - p1.y;

        const denom = dx * sy - dy * sx;
        if (Math.abs(denom) < 1e-7) continue;

        const qpx = p1.x - origin.x;
        const qpy = p1.y - origin.y;

        const t = (qpx * sy - qpy * sx) / denom;
        const u = (qpx * dy - qpy * dx) / denom;

        // t > 0.1 (вперёд по направлению выхода на припуск), u в пределах отрезка среза [0..1]
        if (t > 0.1 && u >= -1e-5 && u <= 1 + 1e-5 && t < bestT) {
            bestT = t;
            bestPt = {
                x: origin.x + t * dx,
                y: origin.y + t * dy
            };
        }
    }
    return bestPt;
}
