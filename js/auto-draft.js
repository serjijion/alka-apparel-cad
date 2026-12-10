// =========================================================================
// МОДУЛЬ js/auto-draft.js: Параметрический авто-расчёт базовых конструкций
// =========================================================================

const AUTO_DRAFT_SCENARIOS = {
    sleeve_one_seam: {
        title: "Одношовный втачной рукав (с локтевой вытачкой)",
        description: "Построение базисной сетки, плавного оката по 8 опорным точкам, переднего и заднего срезов и локтевой вытачки.",
        fields: [
            { id: "Dr",   label: "Длина рукава (Др), см",             defaultVal: 52.0, step: 0.5 },
            { id: "Drl",  label: "Длина рукава до локтя (Дрл), см",   defaultVal: 30.5, step: 0.5 },
            { id: "Op",   label: "Обхват плеча (Оп), см",             defaultVal: 24.0, step: 0.5 },
            { id: "Gpr",  label: "Глубина проймы спинки (Гпр), см",   defaultVal: 17.6, step: 0.1 },
            { id: "Oz",   label: "Обхват запястья (Оз), см",          defaultVal: 15.0, step: 0.5 },
            { id: "Pop",  label: "Прибавка к обхвату плеча (Поп), см",defaultVal: 7.0,  step: 0.5 },
            { id: "Poz",  label: "Прибавка к запястью (Поз), см",     defaultVal: 2.0,  step: 0.5 },
            { id: "Lvyt", label: "Длина локтевой вытачки, см",        defaultVal: 6.0,  step: 0.5 }
        ]
    },
    womens_bodice_bomber: {
        title: "Основа женской плечевой одежды / Бомбер (ЦНИИШП)",
        description: "Построение базисной сетки, спинки, полочки, проймы и талиевых вытачек по Таблицам №1, №4 и №5 (по умолчанию размер 170-88-96).",
        fields: [
            { id: "Ssh",   label: "Полуобхват шеи (Сш), см",            defaultVal: 17.8, step: 0.1 },
            { id: "Sg1",   label: "Полуобхват груди 1 (Сг1), см",       defaultVal: 43.1, step: 0.1 },
            { id: "Sg2",   label: "Полуобхват груди 2 (Сг2), см",       defaultVal: 46.4, step: 0.1 },
            { id: "Sg3",   label: "Полуобхват груди 3 (Сг3), см",       defaultVal: 44.0, step: 0.1 },
            { id: "St",    label: "Полуобхват талии (Ст), см",          defaultVal: 33.2, step: 0.1 },
            { id: "Sb",    label: "Полуобхват бёдер (Сб), см",          defaultVal: 48.0, step: 0.1 },
            { id: "Shg",   label: "Ширина груди (Шг), см",              defaultVal: 16.7, step: 0.1 },
            { id: "Dts2",  label: "Длина талии спинки (Дтс2), см",      defaultVal: 43.9, step: 0.1 },
            { id: "Dtp2",  label: "Длина талии полочки (Дтп2), см",    defaultVal: 44.2, step: 0.1 },
            { id: "Vg2",   label: "Высота груди (Вг2), см",             defaultVal: 25.4, step: 0.1 },
            { id: "Vprz2", label: "Высота проймы сзади (Впрз2), см",    defaultVal: 21.4, step: 0.1 },
            { id: "Vpk2",  label: "Высота плеча косая (Впк2), см",      defaultVal: 43.5, step: 0.1 },
            { id: "Shs",   label: "Ширина спины (Шс), см",              defaultVal: 17.3, step: 0.1 },
            { id: "Shp",   label: "Ширина плечевого ската (Шп), см",    defaultVal: 13.3, step: 0.1 },
            { id: "Di",    label: "Длина изделия (Ди), см",             defaultVal: 60.0, step: 0.5 },
            { id: "Pg",    label: "Прибавка к груди (Пг), см",          defaultVal: 11.0, step: 0.5 },
            { id: "Pb",    label: "Прибавка к бёдрам (Пб), см",         defaultVal: 3.0,  step: 0.5 },
            { id: "Pt",    label: "Прибавка к талии (Пт), см",          defaultVal: 8.0,  step: 0.5 },
            { id: "Pspr",  label: "Прибавка к глубине проймы (Пспр)",   defaultVal: 4.0,  step: 0.2 },
            { id: "Pshg",  label: "Прибавка к шир. горловины (Пшг)",    defaultVal: 1.0,  step: 0.1 },
            { id: "Pdgor", label: "Прибавка к глуб. горловины (Пдгор)", defaultVal: 0.6,  step: 0.1 },
            { id: "Pshp",  label: "Прибавка к шир. полочки (Пшп)",      defaultVal: 2.0,  step: 0.1 },
            { id: "Pshs",  label: "Прибавка к шир. спинки (Пшс)",       defaultVal: 2.7,  step: 0.1 },
            { id: "Pdts",  label: "Прибавка к Дтс (Пдтс), см",          defaultVal: 2.5,  step: 0.1 },
            { id: "Pdtp",  label: "Прибавка к Дтп (Пдтп), см",          defaultVal: 2.5,  step: 0.1 },
            { id: "Pr",    label: "Отвод/рельеф сетки (Пр), см",        defaultVal: 2.0,  step: 0.5 }
        ]
    },
        straight_skirt: {
        title: "Прямая классическая юбка (со шлицей и поясом)",
        description: "Построение базисной сетки юбки, плавных боковых и талиевых срезов, задней и передней вытачек, шлицы и детали пояса.",
        fields: [
            { id: "Ot",     label: "Обхват талии (ОТ), см",          defaultVal: 72.0, step: 0.5 },
            { id: "Ob",     label: "Обхват бёдер (ОБ), см",          defaultVal: 98.0, step: 0.5 },
            { id: "Vb",     label: "Высота бёдер (ВБ), см",          defaultVal: 20.0, step: 0.5 },
            { id: "Di",     label: "Длина изделия (ДИ), см",         defaultVal: 60.0, step: 0.5 },
            { id: "Pb",     label: "Прибавка к полуобхвату бёдер",   defaultVal: 1.0,  step: 0.2 },
            { id: "SideUp", label: "Подъём линии бока (А2С), см",    defaultVal: 1.0,  step: 0.1 },
            { id: "FrontX", label: "Положение передней вытачки С2К", defaultVal: 8.0,  step: 0.5 },
            { id: "SlitW",  label: "Ширина шлицы (ЕН), см",          defaultVal: 4.0,  step: 0.5 },
            { id: "BeltW",  label: "Ширина пояса в крое, см",        defaultVal: 8.0,  step: 0.5 }
        ]
    },
        sun_skirt: {
        title: "Юбка-солнце (и вариации: 0.5 / 1 / 1.5 / 2 солнца + пояс)",
        description: "Расчёт радиуса выемки талии R1 = ОТ / (6.28 × K) и низа R2 = R1 + ДИ, построение полукруга юбки со сгибом/швом и детали пояса.",
        fields: [
            { id: "Ot",      label: "Обхват талии (ОТ), см",                  defaultVal: 72.0, step: 0.5 },
            { id: "Di",      label: "Длина изделия (ДИ), см",                 defaultVal: 60.0, step: 0.5 },
            { id: "SunMult", label: "Коэффициент солнца (0.5 / 1 / 1.5 / 2)", defaultVal: 1.0,  step: 0.5 },
            { id: "BeltAdd", label: "Прибавка к длине пояса (СО + застёжка)", defaultVal: 5.0,  step: 0.5 },
            { id: "BeltW",   label: "Ширина пояса в крое, см",                defaultVal: 8.0,  step: 0.5 }
        ]
    },
        shirt_sleeve: {
        title: "Рукав рубашечного кроя (+ планка разреза и манжета)",
        description: "Построение одношовного рубашечного рукава (прямого или полуприлегающего силуэта) с разрезом, планкой с мысиками и манжетой.",
        fields: [
            { id: "Sg",        label: "Полуобхват груди (Сг), см",                  defaultVal: 40.5, step: 0.5 },
            { id: "Dr",        label: "Длина рукава (Др), см",                      defaultVal: 52.0, step: 0.5 },
            { id: "Gpr",       label: "Глубина проймы (Гпр), см",                   defaultVal: 17.5, step: 0.5 },
            { id: "Oz",        label: "Обхват запястья (Оз), см",                   defaultVal: 15.0, step: 0.5 },
            { id: "Silhouette",label: "Силуэт (1 — прямой, 2 — полуприлегающий)",   defaultVal: 1,    step: 1   },
            { id: "CuffH",     label: "Высота манжеты в готовом виде, см",          defaultVal: 6.0,  step: 0.5 },
            { id: "SideCurve", label: "Вогнутость боковых срезов (0..2 см)",        defaultVal: 0.0,  step: 0.5 },
            { id: "SlitH",     label: "Длина разреза под планку (10–12 см)",        defaultVal: 12.0, step: 0.5 }
        ]
    },
        womens_trousers: {
        title: "Базовая выкройка женских брюк (передняя и задняя половинки)",
        description: "Построение базисной сетки, передней половинки (бант, стрелка, вытачка) и задней половинки (перпендикуляр к ГВ6, средний шов, вытачка) по размеру 46.",
        fields: [
            { id: "Ot",      label: "Обхват талии (ОТ), см",                 defaultVal: 72.0,  step: 0.5 },
            { id: "Ob",      label: "Обхват бёдер (ОБ), см",                 defaultVal: 98.0,  step: 0.5 },
            { id: "Shn",     label: "Ширина низа брюк (ШН), см",             defaultVal: 42.0,  step: 0.5 },
            { id: "Db",      label: "Длина брюк по боку (ДБ), см",           defaultVal: 106.0, step: 0.5 },
            { id: "Vs",      label: "Высота сидения (ВС), см",               defaultVal: 25.5,  step: 0.5 },
            { id: "Vk",      label: "Высота колена (ВК), см",                defaultVal: 56.0,  step: 0.5 },
            { id: "Vb",      label: "Высота бёдер (ВБ), см",                 defaultVal: 20.0,  step: 0.5 },
            { id: "PbBack",  label: "Прибавка к Шзпб (0..1 см)",             defaultVal: 0.0,   step: 0.2 },
            { id: "SeatDrop",label: "Понижение В0Г (3—выступ., 4—норм., 5—плоск.)", defaultVal: 4.0, step: 0.5 },
            { id: "KneeIn",  label: "Заужение в колене (0.5..1.0 см)",       defaultVal: 0.7,   step: 0.1 }
        ]
    }





};

let autoDraftRunning = false;

function openAutoDraftModal() {
    if (currentWorkScreen !== 'design') {
        switchWorkScreen('design');
    }
    const overlay = document.getElementById('auto-draft-overlay');
    if (!overlay) return;
    renderAutoDraftFields();
    overlay.style.display = 'flex';
}

function closeAutoDraftModal() {
    const overlay = document.getElementById('auto-draft-overlay');
    if (overlay) overlay.style.display = 'none';
}

function renderAutoDraftFields() {
    const selectEl = document.getElementById('auto-draft-scenario-select');
    const descEl = document.getElementById('auto-draft-desc');
    const container = document.getElementById('auto-draft-fields-container');
    if (!selectEl || !container) return;

    const scenarioKey = selectEl.value || 'sleeve_one_seam';
    const scenario = AUTO_DRAFT_SCENARIOS[scenarioKey];
    if (!scenario) return;

    if (descEl) descEl.textContent = scenario.description;
    container.innerHTML = '';

    scenario.fields.forEach(f => {
        const row = document.createElement('div');
        row.className = 'form-group';
        row.style.marginBottom = '6px';
        row.innerHTML = `
            <label style="font-size: 12px;">${f.label}:</label>
            <input type="number" id="autodraft_param_${f.id}" value="${f.defaultVal}" step="${f.step}" style="padding: 5px 8px;">
        `;
        container.appendChild(row);
    });
}

// Вспомогательная пауза для плавной визуализации построения
function autoDraftSleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

// Добавление точки на чертёж (с уникальным именем, если на холсте уже есть точки)
function addDraftNode(name, xCm, yCm, startX, startY, connect = false, parentName = null) {
    const finalName = points.some(p => p.name === name) ? `${name}_р` : name;
    const pt = {
        x: startX + xCm * PIXELS_PER_CM,
        y: startY + yCm * PIXELS_PER_CM,
        name: finalName,
        connect: connect,
        parentName: parentName
    };
    points.push(pt);
    fixedParentPoint = pt;
    return pt;
}

// Соединение двух узлов прямой
function addDraftLine(p1, p2) {
    if (!p1 || !p2) return;
    curves.push({ type: 'line', start: p1.name, end: p2.name });
}

// 1. Для рукавов: единый плавный сплайн (без лишних «усиков» на 8-10 точках оката)
function addDraftSmoothContour(nodeList) {
    if (!nodeList || nodeList.length < 2) return;
    const rawPts = nodeList.map(n => ({ x: n.x, y: n.y }));
    const smoothPts = [];
    const totalSamples = 140;

    for (let s = 0; s <= totalSamples; s++) {
        const t = s / totalSamples;
        if (typeof evaluateCatmullRom === 'function') {
            smoothPts.push(evaluateCatmullRom(rawPts, t));
        } else {
            const idx = Math.min(rawPts.length - 2, Math.floor(t * (rawPts.length - 1)));
            const lt = t * (rawPts.length - 1) - idx;
            smoothPts.push({
                x: rawPts[idx].x + (rawPts[idx + 1].x - rawPts[idx].x) * lt,
                y: rawPts[idx].y + (rawPts[idx + 1].y - rawPts[idx].y) * lt
            });
        }
    }

    const pStart = nodeList[0];
    const pEnd = nodeList[nodeList.length - 1];
    curves.push({
        type: 'contour-tool',
        start: pStart.name,
        end: pEnd.name,
        pts: smoothPts
    });
}

// 2. Для плечевых изделий и юбок: настоящие кривые Безье с регулируемыми ползунками
function addDraftBezierContour(nodeList) {
    if (!nodeList || nodeList.length < 2) return;

    const pts = nodeList.map((item, idx) => {
        if (item.name && points.some(p => p.name === item.name)) {
            return item;
        }
        const helperName = `_к${points.length}_${idx}`;
        const helperNode = {
            x: item.x,
            y: item.y,
            name: helperName,
            connect: false,
            parentName: null
        };
        points.push(helperNode);
        return helperNode;
    });

    const n = pts.length;
    for (let i = 0; i < n - 1; i++) {
        const p0 = pts[Math.max(0, i - 1)];
        const p1 = pts[i];
        const p2 = pts[i + 1];
        const p3 = pts[Math.min(n - 1, i + 2)];

        const cp1x = p1.x + (p2.x - p0.x) / 6;
        const cp1y = p1.y + (p2.y - p0.y) / 6;
        const cp2x = p2.x - (p3.x - p1.x) / 6;
        const cp2y = p2.y - (p3.y - p1.y) / 6;

        curves.push({
            type: 'bezier',
            start: p1.name,
            end: p2.name,
            cpX: cp1x,
            cpY: cp1y,
            cp2X: cp2x,
            cp2Y: cp2y
        });
    }
}

async function startAutoDraftExecution() {
    if (autoDraftRunning) return;
    const scenarioKey = document.getElementById('auto-draft-scenario-select')?.value || 'sleeve_one_seam';
    const clearBefore = document.getElementById('auto-draft-clear-canvas')?.checked;

    // Считываем все введённые мерки и прибавки
    const params = {};
    const scenario = AUTO_DRAFT_SCENARIOS[scenarioKey];
    scenario.fields.forEach(f => {
        const el = document.getElementById(`autodraft_param_${f.id}`);
        params[f.id] = el ? (parseFloat(el.value) || f.defaultVal) : f.defaultVal;
    });

    closeAutoDraftModal();

    if (clearBefore) {
        points = [];
        curves = [];
        circles = [];
    }

    // Определяем стартовую позицию на холсте (справа от существующих точек, если холст не очищали)
    let startX = 120;
    let startY = 80;
    if (points.length > 0) {
        const maxExistingX = Math.max(...points.map(p => p.x));
        startX = maxExistingX + 8 * PIXELS_PER_CM;
        startY = Math.min(...points.map(p => p.y));
    }

    // Центрируем камеру на зоне построения
    cameraOffset = { x: 140 - startX * 0.65, y: 80 };
    zoom = 0.72;

    autoDraftRunning = true;
    const stepDelay = 135; // мс между шагами для наглядной анимации

            try {
        if (scenarioKey === 'sleeve_one_seam') {
            await buildOneSeamSleeveAnimated(params, startX, startY, stepDelay);
        } else if (scenarioKey === 'womens_bodice_bomber') {
            await buildWomensBodiceBomberAnimated(params, startX, startY, stepDelay);
        } else if (scenarioKey === 'straight_skirt') {
            await buildStraightSkirtAnimated(params, startX, startY, stepDelay);
        } else if (scenarioKey === 'sun_skirt') {
            await buildSunSkirtAnimated(params, startX, startY, stepDelay);
        } else if (scenarioKey === 'shirt_sleeve') {
            await buildShirtSleeveAnimated(params, startX, startY, stepDelay);
        } else if (scenarioKey === 'womens_trousers') {
            await buildWomensTrousersAnimated(params, startX, startY, stepDelay);
        }
    } finally {





        autoDraftRunning = false;
        draw();
    }
}

// =========================================================================
// СЦЕНАРИЙ 1: ОДНОШОВНЫЙ РУКАВ С ЛОКТЕВОЙ ВЫТАЧКОЙ
// =========================================================================
async function buildOneSeamSleeveAnimated(p, sx, sy, delay) {
    const W = p.Op + p.Pop;
    const H = p.Dr;
    const Ho = (3 / 4) * p.Gpr + 1.0;
    const Hl = p.Drl + 2.0;
    const wristHalf = 0.5 * p.Oz + p.Poz;

    currentStatusLog = "Авто-расчёт [1/9]: Построение базисной сетки рукава (А, Н, А1, Н1)...";
    const ptA = addDraftNode('А', 0, 0, sx, sy, false, null); draw(); await autoDraftSleep(delay);
    const ptH = addDraftNode('Н', 0, H, sx, sy, true, ptA.name); draw(); await autoDraftSleep(delay);
    const ptA1 = addDraftNode('А1', W, 0, sx, sy, true, ptA.name); draw(); await autoDraftSleep(delay);
    const ptH1 = addDraftNode('Н1', W, H, sx, sy, true, ptH.name);
    addDraftLine(ptA1, ptH1); draw(); await autoDraftSleep(delay);

    currentStatusLog = `Авто-расчёт [2/9]: Высота оката АО = ${Ho.toFixed(1)} см и линия локтя АЛ = ${Hl.toFixed(1)} см...`;
    const ptO = addDraftNode('О', 0, Ho, sx, sy, false, null); draw(); await autoDraftSleep(delay);
    const ptO1 = addDraftNode('О1', W, Ho, sx, sy, true, ptO.name); draw(); await autoDraftSleep(delay);
    const ptL = addDraftNode('Л', 0, Hl, sx, sy, false, null); draw(); await autoDraftSleep(delay);
    const ptL1 = addDraftNode('Л1', W, Hl, sx, sy, true, ptL.name); draw(); await autoDraftSleep(delay);

    currentStatusLog = "Авто-расчёт [3/9]: Деление ширины рукава ОО1 на 6 равных частей (О2–О6, А2–А6)...";
    const step6 = W / 6;
    const O_pts = {};
    const A_pts = {};
    for (let k = 2; k <= 6; k++) {
        const xPos = step6 * (k - 1);
        O_pts[k] = addDraftNode(`О${k}`, xPos, Ho, sx, sy, false, null);
        A_pts[k] = addDraftNode(`А${k}`, xPos, 0, sx, sy, true, O_pts[k].name);
        draw();
        await autoDraftSleep(delay * 0.75);
    }

    currentStatusLog = "Авто-расчёт [4/9]: Построение опорных точек оката (А7, А8, А9, А10, О7)...";
    const yA7 = Ho - ((1 / 3) * Ho - 1.0);
    const ptA7 = addDraftNode('А7', step6 * 1, yA7, sx, sy, false, null); draw(); await autoDraftSleep(delay);

    const yA89 = (1 / 3) * Ho - 2.2;
    const ptA8 = addDraftNode('А8', step6 * 2, yA89, sx, sy, false, null); draw(); await autoDraftSleep(delay);
    const ptA9 = addDraftNode('А9', step6 * 4, yA89, sx, sy, false, null); draw(); await autoDraftSleep(delay);

    const yA10 = Ho - ((1 / 6) * Ho);
    const ptA10 = addDraftNode('А10', step6 * 5, yA10, sx, sy, false, null); draw(); await autoDraftSleep(delay);

    const xO7 = step6 * 5 + (step6 * (2 / 3));
    const ptO7 = addDraftNode('О7', xO7, Ho, sx, sy, false, null); draw(); await autoDraftSleep(delay);

    currentStatusLog = "Авто-расчёт [5/9]: Оформление плавной кривой оката рукава...";
    addDraftSmoothContour([ptO, ptA7, ptA8, A_pts[4], ptA9, ptA10, ptO7, ptO1]);
    draw(); await autoDraftSleep(delay * 1.5);

    currentStatusLog = "Авто-расчёт [6/9]: Средняя линия рукава (Л2, Н2, Н3)...";
    const xMid = step6 * 3;
    const ptL2 = addDraftNode('Л2', xMid, Hl, sx, sy, true, O_pts[4].name); draw(); await autoDraftSleep(delay);
    const ptH2 = addDraftNode('Н2', xMid, H, sx, sy, true, ptL2.name); draw(); await autoDraftSleep(delay);
    const ptH3 = addDraftNode('Н3', xMid + 2.0, H, sx, sy, true, ptL2.name); draw(); await autoDraftSleep(delay);

    currentStatusLog = "Авто-расчёт [7/9]: Передний срез рукава (Н4, Л3)...";
    const xH4 = (xMid + 2.0) + wristHalf;
    const ptH4 = addDraftNode('Н4', xH4, H, sx, sy, true, ptH3.name); draw(); await autoDraftSleep(delay);

    const ratioL = (Hl - Ho) / (H - Ho);
    const xCrossL = W + (xH4 - W) * ratioL;
    const ptL3 = addDraftNode('Л3', xCrossL - 1.0, Hl, sx, sy, true, ptO1.name);
    addDraftLine(ptL3, ptH4); draw(); await autoDraftSleep(delay);

    currentStatusLog = "Авто-расчёт [8/9]: Задний срез рукава (Л4, Н5, Н6)...";
    const ptL4 = addDraftNode('Л4', 2.0, Hl, sx, sy, true, ptO.name); draw(); await autoDraftSleep(delay);

    const vDx = 2.0;
    const vDy = H - Hl;
    const vLen = Math.hypot(vDx, vDy) || 1;
    const perpLeftX = -vDy / vLen;
    const perpLeftY = vDx / vLen;

    const xH5 = (xMid + 2.0) + perpLeftX * wristHalf;
    const yH5 = H + perpLeftY * wristHalf;
    const ptH5 = addDraftNode('Н5', xH5, yH5, sx, sy, true, ptL4.name);
    addDraftLine(ptH5, ptH3); draw(); await autoDraftSleep(delay);

    const tH6 = (H - Hl) / (yH5 - Hl);
    const xH6 = 2.0 + (xH5 - 2.0) * tH6;
    const ptH6 = addDraftNode('Н6', xH6, H, sx, sy, false, null); draw(); await autoDraftSleep(delay);

    currentStatusLog = "Авто-расчёт [9/9]: Построение локтевой вытачки (Л5, Л6)...";
    const distH6H5 = Math.hypot(xH5 - xH6, yH5 - H);
    const segBackLen = Math.hypot(xH5 - 2.0, yH5 - Hl) || 1;
    const xL5 = 2.0 + ((xH5 - 2.0) / segBackLen) * distH6H5;
    const yL5 = Hl + ((yH5 - Hl) / segBackLen) * distH6H5;

    const ptL5 = addDraftNode('Л5', xL5, yL5, sx, sy, false, null); draw(); await autoDraftSleep(delay);
    const ptL6 = addDraftNode('Л6', 2.0 + p.Lvyt, Hl, sx, sy, true, ptL4.name);
    addDraftLine(ptL6, ptL5); draw(); await autoDraftSleep(delay);

    currentStatusLog = `Готово! Одношовный рукав построен (Ширина: ${W.toFixed(1)} см, Высота оката: ${Ho.toFixed(1)} см).`;
}

// Вспомогательная функция пересечения двух окружностей в см (для засечек дугами П, Г7, П5)
function intersectCirclesCm(c1, r1, c2, r2, preferSide = 'right') {
    const dx = c2.x - c1.x;
    const dy = c2.y - c1.y;
    const d = Math.hypot(dx, dy);
    if (d < 1e-6 || d > r1 + r2 || d < Math.abs(r1 - r2)) {
        const ratio = r1 / (d || 1);
        return { x: c1.x + dx * ratio, y: c1.y + dy * ratio };
    }
    const a = (r1 * r1 - r2 * r2 + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(0, r1 * r1 - a * a));
    const xm = c1.x + (a * dx) / d;
    const ym = c1.y + (a * dy) / d;

    const p1 = { x: xm + (h * dy) / d, y: ym - (h * dx) / d };
    const p2 = { x: xm - (h * dy) / d, y: ym + (h * dx) / d };

    if (preferSide === 'right') return p1.x >= p2.x ? p1 : p2;
    if (preferSide === 'left')  return p1.x <= p2.x ? p1 : p2;
    if (preferSide === 'up')    return p1.y <= p2.y ? p1 : p2;
    return p1.y >= p2.y ? p1 : p2;
}

// =========================================================================
// СЦЕНАРИЙ 2: ОСНОВА ЖЕНСКОЙ ПЛЕЧЕВОЙ ОДЕЖДЫ / БОМБЕР (ТАБЛИЦЫ №1, №4, №5)
// =========================================================================
async function buildWomensBodiceBomberAnimated(p, sx, sy, delay) {
    const W_grid = p.Sg3 + p.Pg + p.Pr;                 // А0а1 = Сг3 + Пг + Пр
    const W_back = p.Shs + p.Pshs;                      // А0а = Шс + Пшс
    const W_front = p.Shg + (p.Sg2 - p.Sg1) + p.Pshp;   // а1а2 = Шг + (Сг2 - Сг1) + Пшп
    const x_a = W_back;
    const x_a2 = W_grid - W_front;

    const y_U = 0.4 * p.Dts2;                           // А0У = 0.4 * Дтс2
    const y_G = p.Vprz2 + p.Pspr + 0.5 * p.Pdts;        // А0Г = Впрз2 + Пспр + 0.5*Пдтс
    const y_T = p.Dts2 + p.Pdts;                        // А0Т = Дтс2 + Пдтс
    const y_B = y_T + (0.5 * p.Dts2 - 2.0);             // ТБ = 0.5 * Дтс2 - 2.0
    const y_H = p.Di + p.Pdts;                          // А0Н = Ди + Пдтс

    // ШАГ 1. Базисная сетка
    currentStatusLog = `Авто-расчёт [1/8]: Базисная сетка (${W_grid.toFixed(1)} × ${y_H.toFixed(1)} см)...`;
    const ptA0 = addDraftNode('А0', 0, 0, sx, sy, false, null); draw(); await autoDraftSleep(delay);
    const pt_a1 = addDraftNode('а1', W_grid, 0, sx, sy, true, ptA0.name); draw(); await autoDraftSleep(delay);
    const pt_a = addDraftNode('а', x_a, 0, sx, sy, false, null);
    const pt_a2 = addDraftNode('а2', x_a2, 0, sx, sy, false, null); draw(); await autoDraftSleep(delay);

    const ptU = addDraftNode('У', 0, y_U, sx, sy, true, ptA0.name);
    const ptU1 = addDraftNode('У1', W_grid, y_U, sx, sy, true, ptU.name); draw(); await autoDraftSleep(delay * 0.7);

    const ptG = addDraftNode('Г', 0, y_G, sx, sy, true, ptU.name);
    const ptG1 = addDraftNode('Г1', x_a, y_G, sx, sy, true, ptG.name);
    const ptG4 = addDraftNode('Г4', x_a2, y_G, sx, sy, true, ptG1.name);
    const ptG3 = addDraftNode('Г3', W_grid, y_G, sx, sy, true, ptG4.name);
    addDraftLine(pt_a, ptG1);
    addDraftLine(pt_a2, ptG4);
    draw(); await autoDraftSleep(delay);

    const ptT = addDraftNode('Т', 0, y_T, sx, sy, true, ptG.name);
    const ptT3 = addDraftNode('Т3', W_grid, y_T, sx, sy, true, ptT.name); draw(); await autoDraftSleep(delay * 0.7);

    const ptB = addDraftNode('Б', 0, y_B, sx, sy, true, ptT.name);
    const ptB3 = addDraftNode('Б3', W_grid, y_B, sx, sy, true, ptB.name); draw(); await autoDraftSleep(delay * 0.7);

    const ptH = addDraftNode('Н', 0, y_H, sx, sy, true, ptB.name);
    const ptH3 = addDraftNode('Н3', W_grid, y_H, sx, sy, true, ptH.name);
    addDraftLine(pt_a1, ptH3);
    draw(); await autoDraftSleep(delay);
    //шаг 2
    
    currentStatusLog = "Авто-расчёт [2/8]: Средняя линия спинки и росток (А'0, А2, А1)...";
    const xA0p = 0.5;
    const xT1 = 1.5;
    const ptA0p = addDraftNode("А'0", xA0p, 0, sx, sy, false, null);
    const ptT1 = addDraftNode('Т1', xT1, y_T, sx, sy, true, ptA0p.name);
    const ptB1 = addDraftNode('Б1', xT1, y_B, sx, sy, true, ptT1.name);
    const ptH1 = addDraftNode('Н1', xT1, y_H, sx, sy, true, ptB1.name);
    draw(); await autoDraftSleep(delay);

    // А2 лежит на верхней горизонтали (y = 0), а А1 опускается ВНИЗ по средней линии спинки на А'0А2/3 + 0.5
    const wNeckBack = p.Ssh / 3 + p.Pshg;
    const hNeckBack = wNeckBack / 3 + 0.5;
    const ratioNeck = hNeckBack / y_T;
    const xA1_neck = xA0p + (xT1 - xA0p) * ratioNeck;

    const ptA2 = addDraftNode('А2', xA0p + wNeckBack, 0, sx, sy, false, null);
    const ptA1 = addDraftNode('А1', xA1_neck, hNeckBack, sx, sy, false, null);
    const ptNeckMid = addDraftNode('А11', xA1_neck + wNeckBack * 0.55, hNeckBack * 0.72, sx, sy, false, null);
    addDraftBezierContour([ptA1, ptNeckMid, ptA2]);
    draw(); await autoDraftSleep(delay);

    // ШАГ 3. Плечевой срез и плечевая вытачка спинки (от А2 на y = 0)
    currentStatusLog = "Авто-расчёт [3/8]: Плечевой срез спинки (П) и плечевая вытачка...";
    const dartBackSolution = 2.0;
    const pPosadka = 0.5;
    const rShoulderBack = p.Shp + dartBackSolution + pPosadka;
    const rVpkBack = p.Vpk2 + p.Pdts + 1.5;

    const pCoord = intersectCirclesCm({ x: xA0p + wNeckBack, y: 0 }, rShoulderBack, { x: xT1, y: y_T }, rVpkBack, 'right');
    const ptP = addDraftNode('П', pCoord.x, pCoord.y, sx, sy, true, ptA2.name);
    draw(); await autoDraftSleep(delay);

    const shDx = pCoord.x - (xA0p + wNeckBack);
    const shDy = pCoord.y - 0;
    const shLen = Math.hypot(shDx, shDy) || 1;
    const ux = shDx / shLen, uy = shDy / shLen;

    const d1x = (xA0p + wNeckBack) + ux * 4.5;
    const d1y = uy * 4.5;
    const d2x = d1x + ux * dartBackSolution;
    const d2y = d1y + uy * dartBackSolution;

    const backSlopeDx = (xT1 - xA0p) * (y_U / y_T);
    const backSlopeDy = y_U;
    const bLen = Math.hypot(backSlopeDx, backSlopeDy) || 1;
    const dEndx = d1x + (backSlopeDx / bLen) * 7.5;
    const dEndy = d1y + (backSlopeDy / bLen) * 7.5;

    const ptVyt1 = addDraftNode('В1', d1x, d1y, sx, sy, false, null);
    const ptVytEnd = addDraftNode('В2', dEndx, dEndy, sx, sy, true, ptVyt1.name);
    const ptVyt2 = addDraftNode('В3', d2x, d2y, sx, sy, true, ptVytEnd.name);
    draw(); await autoDraftSleep(delay);

    // ШАГ 4. Пройма спинки: П2 — перпендикуляр из П на ось аГ1 (в кривую не входит)
    currentStatusLog = "Авто-расчёт [4/8]: Опорные точки проймы спинки (П2, П1, Г11, Г2)...";
    const xP2 = x_a;
    const yP2 = pCoord.y; // Строгий перпендикуляр из П на вертикаль аГ1
    const ptP2 = addDraftNode('П2', xP2, yP2, sx, sy, false, null);
    addDraftLine(ptP, ptP2); // Тонкая вспомогательная горизонталь перпендикуляра П-П2

    const hG1P2 = y_G - yP2;
    const yP1_back = y_G - (hG1P2 / 3 + 2.0);
    const ptP1_back = addDraftNode('П1', x_a, yP1_back, sx, sy, false, null);

    const wArmhole = x_a2 - x_a;
    const bisBack = 0.2 * wArmhole + 0.5;
    const ptG11 = addDraftNode('Г11', x_a + bisBack * Math.SQRT1_2, y_G - bisBack * Math.SQRT1_2, sx, sy, false, null);

    const xG2 = x_a + wArmhole / 2;
    const ptG2 = addDraftNode('Г2', xG2, y_G, sx, sy, false, null);
    draw(); await autoDraftSleep(delay);

       // ШАГ 5. Полочка и плавная горловина полочки (Т8, Б3-Н3, А3, А31 -> Г3, А4, А5 на линии А31-Г3)
    currentStatusLog = "Авто-расчёт [5/8]: Полочка, отвод А31-Г3 и горловина (А4 → А5)...";
    const yT8 = y_T + 1.0;
    const ptT8 = addDraftNode('Т8', W_grid, yT8, sx, sy, true, ptT3.name);
    addDraftLine(ptT8, ptB3);
    addDraftLine(ptB3, ptH3);

    const yA3 = yT8 - (p.Dtp2 + p.Pdtp + 0.5);
    const ptA3 = addDraftNode('А3', W_grid, yA3, sx, sy, true, pt_a1.name);

    const xA31 = W_grid - 0.7;
    const ptA31 = addDraftNode('А31', xA31, yA3, sx, sy, true, ptA3.name);
    // Соединяем точку отвода А31 с точкой Г3 на линии груди
    addDraftLine(ptA31, ptG3);

    const wNeckFront = p.Ssh / 3 + p.Pshg;
    const xA4 = xA31 - wNeckFront;
    const ptA4 = addDraftNode('А4', xA4, yA3, sx, sy, false, null);

    // Точка А5 лежит строго на наклонной линии А31-Г3 на расстоянии hNeckFront от А31
    const hNeckFront = wNeckFront + 1.0;
    const dirA31G3_x = W_grid - xA31;
    const dirA31G3_y = y_G - yA3;
    const lenA31G3 = Math.hypot(dirA31G3_x, dirA31G3_y) || 1;
    const xA5 = xA31 + (dirA31G3_x / lenA31G3) * hNeckFront;
    const yA5 = yA3 + (dirA31G3_y / lenA31G3) * hNeckFront;

    const ptA5 = addDraftNode('А5', xA5, yA5, sx, sy, false, null);
    const ptA5_mid = addDraftNode('А51', xA4 + wNeckFront * 0.38, yA3 + (yA5 - yA3) * 0.65, sx, sy, false, null);

    addDraftBezierContour([ptA4, ptA5_mid, ptA5]);
    draw(); await autoDraftSleep(delay);


    // ШАГ 6. Центр груди Г7, нагрудная вытачка А9 и плечо полочки (П4, П61, П5)
    currentStatusLog = "Авто-расчёт [6/8]: Центр груди Г7, нагрудная вытачка А9 и плечо полочки (П5)...";
    const xG6 = x_a2 + (W_front / 2);
    const ptG6 = addDraftNode('Г6', xG6, y_G, sx, sy, false, null);

    // Г7 располагается на вертикали центра груди (от линии полузаноса влево на Шг/2 + 0.5*Пшп) на расстоянии Вг2 от А4
    const xG7 = xA31 - (p.Shg / 2 + 0.5 * p.Pshp);
    const dxA4G7 = Math.abs(xG7 - xA4);
    const yG7 = yA3 + Math.sqrt(Math.max(4, p.Vg2 * p.Vg2 - dxA4G7 * dxA4G7));
    const ptG7 = addDraftNode('Г7', xG7, yG7, sx, sy, true, ptA4.name);
    draw(); await autoDraftSleep(delay);

    const bustDartChord = 2 * (p.Sg2 - p.Sg1) + 2.0;
    const a9Coord = intersectCirclesCm({ x: xG7, y: yG7 }, p.Vg2, { x: xA4, y: yA3 }, bustDartChord, 'left');
    const ptA9 = addDraftNode('А9', a9Coord.x, a9Coord.y, sx, sy, true, ptG7.name);
    draw(); await autoDraftSleep(delay);

    const yP4 = y_G - (hG1P2 - 1.0);
    const ptP4 = addDraftNode('П4', x_a2, yP4, sx, sy, false, null);

    const yP6 = y_G - (hG1P2 - 1.0) / 3;
    const ptP6 = addDraftNode('П6', x_a2, yP6, sx, sy, false, null);
    const ptP61 = addDraftNode('П61', x_a2 + 0.6, yP6, sx, sy, false, null);

    // Засечка плеча полочки П5: дугой Шп из А9 и дугой П4П5 из П4 (выбираем верхнюю точку пересечения 'up')
    const rP4P5 = Math.max(2.5, Math.min(4.0, hG1P2 * 0.25));
    const p5Coord = intersectCirclesCm({ x: a9Coord.x, y: a9Coord.y }, p.Shp, { x: x_a2, y: yP4 }, rP4P5, 'up');
    const ptP5 = addDraftNode('П5', p5Coord.x, p5Coord.y, sx, sy, true, ptA9.name);
    draw(); await autoDraftSleep(delay);

        // ШАГ 7. Оформление проймы спинки (П → П1 → Г11 → Г2) и проймы полочки (Г2 → Г12 → П61 → П5) без точки П2
    currentStatusLog = "Авто-расчёт [7/8]: Оформление проймы спинки (П-П1-Г11-Г2) и полочки (Г2-Г12-П61-П5)...";
    const bisFront = 0.2 * wArmhole;
    const ptG12 = addDraftNode('Г12', x_a2 - bisFront * Math.SQRT1_2, y_G - bisFront * Math.SQRT1_2, sx, sy, false, null);

    addDraftBezierContour([ptP, ptP1_back, ptG11, ptG2]);
    addDraftBezierContour([ptG2, ptG12, ptP61, ptP5]);
    draw(); await autoDraftSleep(delay * 1.4);

    // ШАГ 8. Боковые линии и талиевые вытачки
    currentStatusLog = "Авто-расчёт [8/8]: Боковые срезы и вытачки по талии...";
    const ptB2 = addDraftNode('Б2', xG2, y_B, sx, sy, true, ptG2.name);
    const ptH2 = addDraftNode('Н2', xG2, y_H, sx, sy, true, ptB2.name);

    const sumDarts = Math.max(0, (W_grid - xT1) - (p.St + p.Pt));
    const sideDart = sumDarts * 0.5;
    const backDart = sumDarts * 0.3;
    const frontDart = sumDarts * 0.2;

    if (sideDart > 0.3) {
        const ptT2_L = addDraftNode('Т2', xG2 - sideDart / 2, y_T, sx, sy, false, null);
        const ptT2_R = addDraftNode('Т21', xG2 + sideDart / 2, y_T, sx, sy, false, null);
        addDraftLine(ptG2, ptT2_L);
        addDraftLine(ptT2_L, ptB2);
        addDraftLine(ptG2, ptT2_R);
        addDraftLine(ptT2_R, ptB2);
    }

    if (backDart > 0.3) {
        const xBackDart = x_a / 2 + 1.0;
        const pBD_L = addDraftNode('Т4', xBackDart - backDart / 2, y_T, sx, sy, false, null);
        const pBD_R = addDraftNode('Т41', xBackDart + backDart / 2, y_T, sx, sy, false, null);
        const pBD_Top = addDraftNode('У2', xBackDart, y_G + 3.0, sx, sy, true, pBD_L.name);
        const pBD_Bot = addDraftNode('Б4', xBackDart, y_B - 4.0, sx, sy, true, pBD_L.name);
        addDraftLine(pBD_Top, pBD_R);
        addDraftLine(pBD_R, pBD_Bot);
    }

    if (frontDart > 0.3) {
        const pFD_L = addDraftNode('Т5', xG7 - frontDart / 2, y_T, sx, sy, false, null);
        const pFD_R = addDraftNode('Т51', xG7 + frontDart / 2, y_T, sx, sy, false, null);
        const pFD_Top = addDraftNode('Г8', xG7, y_G + 3.5, sx, sy, true, pFD_L.name);
        const pFD_Bot = addDraftNode('Б5', xG7, y_B - 5.0, sx, sy, true, pFD_L.name);
        addDraftLine(pFD_Top, pFD_R);
        addDraftLine(pFD_R, pFD_Bot);
    }

    draw();
    currentStatusLog = `Готово! Основа женского плечевого изделия построена (Сетка: ${W_grid.toFixed(1)}×${y_H.toFixed(1)} см, ΣВ = ${sumDarts.toFixed(1)} см).`;
}
// =========================================================================
// СЦЕНАРИЙ 3: ПРЯМАЯ КЛАССИЧЕСКАЯ ЮБКА СО ШЛИЦЕЙ И ПОЯСОМ
// =========================================================================
async function buildStraightSkirtAnimated(p, sx, sy, delay) {
    const W = 0.5 * p.Ob + p.Pb;              // Ширина сетки АА1 = 1/2 ОБ + Пб (по умолчанию 50.0 см)
    const H = p.Di;                           // Длина юбки АН = ДИ (60.0 см)
    const yHip = p.Vb;                        // Уровень линии бёдер АВ = ВБ (20.0 см)
    const xSide = W / 2;                      // Линия бока А2 = 1/2 АА1 (25.0 см)

    // ШАГ 1. Базисная сетка юбки (А, А1, Н, Н1, А2, Н2, В, В2, В1)
    currentStatusLog = `Авто-расчёт [1/7]: Базисная сетка юбки (${W.toFixed(1)} × ${H.toFixed(1)} см, ВБ = ${yHip.toFixed(1)} см)...`;
    const ptA = addDraftNode('А', 0, 0, sx, sy, false, null); draw(); await autoDraftSleep(delay);
    const ptA1 = addDraftNode('А1', W, 0, sx, sy, true, ptA.name); draw(); await autoDraftSleep(delay);
    const ptH = addDraftNode('Н', 0, H, sx, sy, true, ptA.name); draw(); await autoDraftSleep(delay);
    const ptH1 = addDraftNode('Н1', W, H, sx, sy, true, ptH.name);
    addDraftLine(ptA1, ptH1); draw(); await autoDraftSleep(delay);

    const ptA2 = addDraftNode('А2', xSide, 0, sx, sy, false, null);
    const ptH2 = addDraftNode('Н2', xSide, H, sx, sy, true, ptA2.name); draw(); await autoDraftSleep(delay);

    const ptB = addDraftNode('В', 0, yHip, sx, sy, false, null);
    const ptB2 = addDraftNode('В2', xSide, yHip, sx, sy, true, ptB.name);
    const ptB1 = addDraftNode('В1', W, yHip, sx, sy, true, ptB2.name); draw(); await autoDraftSleep(delay);

    // ШАГ 2. Подъём линии бока С и расчёт боковой вытачки (С1, С2 + плавные боковые швы)
    const sumDarts = Math.max(0, (p.Ob - p.Ot) / 2); // Суммарный раствор вытачек: (ОБ - ОТ) / 2 (13.0 см)
    const sideDartTotal = sumDarts * 0.5;             // 50% в боковую вытачку (6.5 см)
    const sideDartHalf = sideDartTotal / 2;           // По 3.25 см влево и вправо от С
    const yC = -p.SideUp;                             // Подъём бока вверх (по умолчанию -1.0 см)

    currentStatusLog = `Авто-расчёт [2/7]: Подъём бока А2С = ${p.SideUp} см и боковая вытачка (${sideDartTotal.toFixed(2)} см)...`;
    const ptC = addDraftNode('С', xSide, yC, sx, sy, true, ptA2.name);
    const ptC1 = addDraftNode('С1', xSide - sideDartHalf, yC, sx, sy, true, ptC.name);
    const ptC2 = addDraftNode('С2', xSide + sideDartHalf, yC, sx, sy, true, ptC.name);
    draw(); await autoDraftSleep(delay);

    // Плавные лекальные боковые срезы С1 -> В2 и С2 -> В2 (с лёгкой выпуклостью к линии бока)
    const midSideY = yC + (yHip - yC) * 0.52;
    addDraftBezierContour([
        ptC1,
        { x: sx + (xSide - sideDartHalf * 0.35) * PIXELS_PER_CM, y: sy + midSideY * PIXELS_PER_CM },
        ptB2
    ]);
    addDraftBezierContour([
        ptC2,
        { x: sx + (xSide + sideDartHalf * 0.35) * PIXELS_PER_CM, y: sy + midSideY * PIXELS_PER_CM },
        ptB2
    ]);
    draw(); await autoDraftSleep(delay * 1.2);

    // ШАГ 3. Плавные талиевые срезы А -> С1 и А1 -> С2
    currentStatusLog = "Авто-расчёт [3/7]: Плавные линии талии А–С1 и А1–С2...";
    addDraftBezierContour([
        ptA,
        { x: sx + (xSide - sideDartHalf) * 0.55 * PIXELS_PER_CM, y: sy + (yC * 0.25) * PIXELS_PER_CM },
        ptC1
    ]);
    addDraftBezierContour([
        ptA1,
        { x: sx + (W - (W - (xSide + sideDartHalf)) * 0.55) * PIXELS_PER_CM, y: sy + (yC * 0.25) * PIXELS_PER_CM },
        ptC2
    ]);
    draw(); await autoDraftSleep(delay);

    // ШАГ 4. Задняя талиевая вытачка (60% от остатка раствора -> по умолчанию 4.0 см, длина 14 см)
    const restDarts = sumDarts - sideDartTotal;       // Остаток 6.5 см
    const backDart = restDarts * 0.6;                 // 60% в заднюю вытачку (~3.9-4.0 см)
    const frontDart = restDarts * 0.4;                // 40% в переднюю вытачку (~2.5-2.6 см)

    currentStatusLog = `Авто-расчёт [4/7]: Задняя вытачка по середине ВВ2 (раствор ${backDart.toFixed(2)} см, длина 14 см)...`;
    const xM = xSide / 2; // Середина отрезка ВВ2 (12.5 см)
    const ptM = addDraftNode('М', xM, yHip, sx, sy, false, null);
    const ptM1 = addDraftNode('М1', xM, 0, sx, sy, true, ptM.name);

    const ptM2 = addDraftNode('М2', xM - backDart / 2, 0, sx, sy, false, null);
    const ptM3 = addDraftNode('М3', xM + backDart / 2, 0, sx, sy, false, null);
    const ptM4 = addDraftNode('М4', xM, 14.0, sx, sy, false, null);

    // Стороны задней вытачки со слегка скруглёнными линиями
    addDraftBezierContour([
        ptM2,
        { x: sx + (xM - backDart * 0.2) * PIXELS_PER_CM, y: sy + 7.0 * PIXELS_PER_CM },
        ptM4
    ]);
    addDraftBezierContour([
        ptM3,
        { x: sx + (xM + backDart * 0.2) * PIXELS_PER_CM, y: sy + 7.0 * PIXELS_PER_CM },
        ptM4
    ]);
    draw(); await autoDraftSleep(delay * 1.2);

    // ШАГ 5. Передняя талиевая вытачка (С2К = 8 см, раствор 40%, длина 10 см, отвод вершины влево на 0.5 см)
    currentStatusLog = `Авто-расчёт [5/7]: Передняя вытачка (С2К = ${p.FrontX} см, раствор ${frontDart.toFixed(2)} см, отвод К4К5 = 0.5 см)...`;
    const xK = (xSide + sideDartHalf) + p.FrontX;
    const ptK = addDraftNode('К', xK, 0, sx, sy, false, null);
    const ptK1 = addDraftNode('К1', xK, yHip, sx, sy, true, ptK.name);

    const ptK2 = addDraftNode('К2', xK - frontDart / 2, 0, sx, sy, false, null);
    const ptK3 = addDraftNode('К3', xK + frontDart / 2, 0, sx, sy, false, null);
    const ptK4 = addDraftNode('К4', xK, 10.0, sx, sy, false, null);
    const ptK5 = addDraftNode('К5', xK - 0.5, 10.0, sx, sy, true, ptK4.name);

    addDraftBezierContour([
        ptK2,
        { x: sx + (xK - frontDart * 0.22 - 0.25) * PIXELS_PER_CM, y: sy + 5.0 * PIXELS_PER_CM },
        ptK5
    ]);
    addDraftBezierContour([
        ptK3,
        { x: sx + (xK + frontDart * 0.22 - 0.25) * PIXELS_PER_CM, y: sy + 5.0 * PIXELS_PER_CM },
        ptK5
    ]);
    draw(); await autoDraftSleep(delay * 1.2);

    // ШАГ 6. Шлица по среднему шву задней половинки (ЕЕ1 = 0.33 * ДИ, ширина ЕН = 4 см)
    const slitLen = Math.round(H * 0.33 * 10) / 10; // ~20 см
    currentStatusLog = `Авто-расчёт [6/7]: Шлица по заднему шву (длина ${slitLen.toFixed(1)} см, ширина ${p.SlitW} см)...`;
    const ptE = addDraftNode('Е', -p.SlitW, H, sx, sy, true, ptH.name);
    const ptE1 = addDraftNode('Е1', -p.SlitW, H - slitLen, sx, sy, true, ptE.name);
    const ptE1_onBack = addDraftNode('Е2', 0, H - slitLen, sx, sy, true, ptE1.name);
    draw(); await autoDraftSleep(delay);

    // ШАГ 7. Деталь притачного пояса под чертежом юбки (длина ОТ + 4 см, ширина 8 см + фигурный мысик 1 см)
    const beltLen = p.Ot + 4.0;
    const beltW = p.BeltW;
    const beltTopY = H + 5.0; // отступ 5 см ниже низа юбки
    currentStatusLog = `Авто-расчёт [7/7]: Построение пояса (${beltLen.toFixed(1)} × ${beltW.toFixed(1)} см) с фигурным углом...`;

    const bA = addDraftNode('П_А', 0, beltTopY, sx, sy, false, null);
    const bB = addDraftNode('П_B', beltLen, beltTopY, sx, sy, true, bA.name);
    const bC = addDraftNode('П_C', 0, beltTopY + beltW, sx, sy, true, bA.name);
    const bD = addDraftNode('П_D', beltLen, beltTopY + beltW, sx, sy, true, bC.name);

    // Линия сгиба пояса посередине и фигурный мысик справа (+1 см вправо по центру)
    const bFoldL = addDraftNode('П_Сг1', 0, beltTopY + beltW / 2, sx, sy, false, null);
    const bTip = addDraftNode('П_Мыс', beltLen + 1.0, beltTopY + beltW / 2, sx, sy, true, bFoldL.name);
    addDraftLine(bB, bTip);
    addDraftLine(bTip, bD);

    // Расположение петли: ВВ1 = 2 см от правого края пояса
    const bLoopTop = addDraftNode('П_П1', beltLen - 2.0, beltTopY, sx, sy, false, null);
    const bLoopBot = addDraftNode('П_П2', beltLen - 2.0, beltTopY + beltW, sx, sy, true, bLoopTop.name);

    draw();
    currentStatusLog = `Готово! Прямая юбка со шлицей и поясом построена (Сетка: ${W.toFixed(1)}×${H.toFixed(1)} см, ΣВ = ${sumDarts.toFixed(1)} см).`;
}
// =========================================================================
// СЦЕНАРИЙ 4: ЮБКА-СОЛНЦЕ (ПОЛОВИНКА СО ШВОМ / СГИБОМ И ПРИТАЧНОЙ ПОЯС)
// =========================================================================
async function buildSunSkirtAnimated(p, sx, sy, delay) {
    const k = p.SunMult > 0 ? p.SunMult : 1.0;
    const R1 = p.Ot / (6.28 * k);             // Радиус талии R1 = ОТ / (6.28 * K)
    const R2 = R1 + p.Di;                     // Радиус низа R2 = R1 + ДИ

    // Координаты центра А в сантиметрах относительно стартовой точки (sx, sy)
    const cxCm = R2;
    const cyCm = R2;

    // ШАГ 1. Центр окружности А и горизонталь боковых швов (Н1 — А1 — А — А2 — Н2)
    currentStatusLog = `Авто-расчёт [1/5]: Центр А, радиус талии R1 = ${R1.toFixed(1)} см, радиус низа R2 = ${R2.toFixed(1)} см...`;
    const ptCenter = addDraftNode('А', cxCm, cyCm, sx, sy, false, null);
    const ptA1 = addDraftNode('А1', cxCm - R1, cyCm, sx, sy, true, ptCenter.name);
    const ptA2 = addDraftNode('А2', cxCm + R1, cyCm, sx, sy, true, ptCenter.name);
    const ptHLeft = addDraftNode('Н1', cxCm - R2, cyCm, sx, sy, true, ptA1.name);
    const ptHRight = addDraftNode('Н2', cxCm + R2, cyCm, sx, sy, true, ptA2.name);
    draw(); await autoDraftSleep(delay);

    // ШАГ 2. Вертикаль середины детали (сгиб ПП / средний шов ЗП)
    currentStatusLog = "Авто-расчёт [2/5]: Линия середины полотнища (сгиб ПП / шов ЗП)...";
    const ptTopWaist = addDraftNode('А3', cxCm, cyCm - R1, sx, sy, false, null);
    const ptTopHem = addDraftNode('Н3', cxCm, cyCm - R2, sx, sy, true, ptTopWaist.name);
    draw(); await autoDraftSleep(delay);

    // ШАГ 3. Дуга линии талии (радиус R1, полуокружность от А1 через А3 до А2)
    currentStatusLog = `Авто-расчёт [3/5]: Построение дуги талии R1 = ${R1.toFixed(1)} см...`;
    const waistArcNodes = [ptA1];
    const arcSegments = 8;
    for (let i = 1; i < arcSegments; i++) {
        if (i === arcSegments / 2) {
            waistArcNodes.push(ptTopWaist);
            continue;
        }
        const angle = Math.PI - (i / arcSegments) * Math.PI;
        const wxCm = cxCm + R1 * Math.cos(angle);
        const wyCm = cyCm - R1 * Math.sin(angle);
        waistArcNodes.push(addDraftNode(`_т${i}`, wxCm, wyCm, sx, sy, false, null));
    }
    waistArcNodes.push(ptA2);
    addDraftBezierContour(waistArcNodes);
    draw(); await autoDraftSleep(delay * 1.3);

    // ШАГ 4. Дуга линии низа (радиус R2 = R1 + ДИ, полуокружность от Н1 через Н3 до Н2)
    currentStatusLog = `Авто-расчёт [4/5]: Построение дуги низа R2 = ${R2.toFixed(1)} см...`;
    const hemArcNodes = [ptHLeft];
    const hemSegments = 12;
    for (let i = 1; i < hemSegments; i++) {
        if (i === hemSegments / 2) {
            hemArcNodes.push(ptTopHem);
            continue;
        }
        const angle = Math.PI - (i / hemSegments) * Math.PI;
        const hxCm = cxCm + R2 * Math.cos(angle);
        const hyCm = cyCm - R2 * Math.sin(angle);
        hemArcNodes.push(addDraftNode(`_н${i}`, hxCm, hyCm, sx, sy, false, null));
    }
    hemArcNodes.push(ptHRight);
    addDraftBezierContour(hemArcNodes);
    draw(); await autoDraftSleep(delay * 1.4);

    // ШАГ 5. Деталь притачного пояса внизу под выкройкой
    const beltLen = p.Ot + p.BeltAdd;
    const beltW = p.BeltW;
    const beltLeftCm = cxCm - beltLen / 2;
    const beltTopCm = cyCm + 5.0;

    currentStatusLog = `Авто-расчёт [5/5]: Построение притачного пояса (${beltLen.toFixed(1)} × ${beltW.toFixed(1)} см)...`;
    const bA = addDraftNode('П_А', beltLeftCm, beltTopCm, sx, sy, false, null);
    const bB = addDraftNode('П_B', beltLeftCm + beltLen, beltTopCm, sx, sy, true, bA.name);
    const bC = addDraftNode('П_C', beltLeftCm, beltTopCm + beltW, sx, sy, true, bA.name);
    const bD = addDraftNode('П_D', beltLeftCm + beltLen, beltTopCm + beltW, sx, sy, true, bC.name);
    addDraftLine(bB, bD);

    const bFoldL = addDraftNode('П_Сг1', beltLeftCm, beltTopCm + beltW / 2, sx, sy, false, null);
    const bFoldR = addDraftNode('П_Сг2', beltLeftCm + beltLen, beltTopCm + beltW / 2, sx, sy, true, bFoldL.name);

    draw();
    currentStatusLog = `Готово! Юбка-солнце построена (R1 = ${R1.toFixed(1)} см, R2 = ${R2.toFixed(1)} см, Пояс: ${beltLen.toFixed(1)}×${beltW} см).`;
}
// =========================================================================
// СЦЕНАРИЙ 5: ОДНОШОВНЫЙ РУКАВ РУБАШЕЧНОГО КРОЯ + ПЛАНКА + МАНЖЕТА
// =========================================================================
async function buildShirtSleeveAnimated(p, sx, sy, delay) {
    const isSemiFitted = Math.round(p.Silhouette) === 2;

    // 1. Длина и ширина базисного прямоугольника АА1Н1Н
    const H = p.Dr - (p.CuffH / 2);
    const W = isSemiFitted
        ? ((1 / 3) * p.Sg + 3.0) * 2
        : p.Sg;

    // 2. Высота оката АП
    const Ho = isSemiFitted
        ? (0.75 * p.Gpr - 1.0)
        : ((1 / 6) * p.Sg + 2.0);

    // ШАГ 1. Базисный прямоугольник А-А1-Н1-Н и уровень оката П-П1
    currentStatusLog = `Авто-расчёт [1/6]: Сетка рубашечного рукава (${W.toFixed(1)} × ${H.toFixed(1)} см, высота оката АП = ${Ho.toFixed(1)} см)...`;
    const ptA = addDraftNode('А', 0, 0, sx, sy, false, null);
    const ptA1 = addDraftNode('А1', W, 0, sx, sy, true, ptA.name);
    const ptH = addDraftNode('Н', 0, H, sx, sy, true, ptA.name);
    const ptH1 = addDraftNode('Н1', W, H, sx, sy, true, ptH.name);
    addDraftLine(ptA1, ptH1);
    draw(); await autoDraftSleep(delay);

    const ptP = addDraftNode('П', 0, Ho, sx, sy, false, null);
    const ptP1 = addDraftNode('П1', W, Ho, sx, sy, true, ptP.name);
    const ptO = addDraftNode('О', W / 2, 0, sx, sy, false, null);
    const ptH2 = addDraftNode('Н2', W / 2, H, sx, sy, true, ptO.name);
    draw(); await autoDraftSleep(delay);

    // ШАГ 2. Единая плавная кривая оката рукава (без излома в вершине О)
    currentStatusLog = `Авто-расчёт [2/6]: Построение плавной кривой оката (${isSemiFitted ? 'полуприлегающий' : 'прямой'} силуэт)...`;

    const offsetPerp = (x1, y1, x2, y2, ratio, distCm) => {
        const bx = x1 + (x2 - x1) * ratio;
        const by = y1 + (y2 - y1) * ratio;
        const dx = x2 - x1, dy = y2 - y1;
        const len = Math.hypot(dx, dy) || 1;
        const nx = dy / len;
        const ny = -dx / len;
        return { x: bx + nx * distCm, y: by + ny * distCm };
    };

          // Вспомогательная конвертация см -> пиксели холста для опорных точек кривой
    const toPx = (ptCm) => ({
        x: sx + ptCm.x * PIXELS_PER_CM,
        y: sy + ptCm.y * PIXELS_PER_CM
    });

    if (!isSemiFitted) {
        // ПРЯМОЙ СИЛУЭТ:
        const cL1 = toPx(offsetPerp(0, Ho, W / 2, 0, 0.25, 0.9));
        const cO1 = offsetPerp(0, Ho, W / 2, 0, 0.50, 1.5);
        const cL3 = toPx(offsetPerp(0, Ho, W / 2, 0, 0.75, 1.1));
        const ptO1 = addDraftNode('О1', cO1.x, cO1.y, sx, sy, false, null);

        const cO2 = offsetPerp(W / 2, 0, W, Ho, 0.25, 1.1);
        const cMidR = toPx({ x: (W / 2 + W) / 2, y: Ho / 2 });
        const cO3 = offsetPerp(W / 2, 0, W, Ho, 0.75, -0.5);
        const ptO2 = addDraftNode('О2', cO2.x, cO2.y, sx, sy, false, null);
        const ptO3 = addDraftNode('О3', cO3.x, cO3.y, sx, sy, false, null);

        addDraftSmoothContour([ptP, cL1, ptO1, cL3, ptO, ptO2, cMidR, ptO3, ptP1]);
    } else {
        // ПОЛУПРИЛЕГАЮЩИЙ СИЛУЭТ:
        const cL1 = toPx(offsetPerp(0, Ho, W / 2, 0, 0.125, -0.5));
        const cO2 = offsetPerp(0, Ho, W / 2, 0, 0.25, 0);
        const cL2 = offsetPerp(0, Ho, W / 2, 0, 0.5, 1.5);
        const cL3 = offsetPerp(0, Ho, W / 2, 0, 0.75, 2.0);
        const pO2 = addDraftNode('О2', cO2.x, cO2.y, sx, sy, false, null);
        const pL2 = addDraftNode('О1', cL2.x, cL2.y, sx, sy, false, null);
        const pL3 = addDraftNode('О3', cL3.x, cL3.y, sx, sy, false, null);

        const cR1 = toPx(offsetPerp(W / 2, 0, W, Ho, 0.25, 1.5));
        const cO4 = offsetPerp(W / 2, 0, W, Ho, 0.5, 0);
        const cR2 = toPx(offsetPerp(W / 2, 0, W, Ho, 0.75, -2.0));
        const pO4 = addDraftNode('О4', cO4.x, cO4.y, sx, sy, false, null);

        addDraftSmoothContour([ptP, cL1, pO2, pL2, pL3, ptO, cR1, pO4, cR2, ptP1]);
    }


    draw(); await autoDraftSleep(delay * 1.3);

    // ШАГ 3. Боковые срезы рукава (Н3, Н4 = 1/8 Сг от краёв)
    const insetBottom = p.Sg / 8;
    currentStatusLog = `Авто-расчёт [3/6]: Боковые срезы рукава (скос по низу НН3 = Н1Н4 = ${insetBottom.toFixed(1)} см)...`;
    const ptH3 = addDraftNode('Н3', insetBottom, H, sx, sy, false, null);
    const ptH4 = addDraftNode('Н4', W - insetBottom, H, sx, sy, false, null);

    if (p.SideCurve > 0.05) {
        const midLeft = offsetPerp(0, Ho, insetBottom, H, 0.5, -p.SideCurve);
        const midRight = offsetPerp(W, Ho, W - insetBottom, H, 0.5, p.SideCurve);
        const pSL = addDraftNode('Б_Л', midLeft.x, midLeft.y, sx, sy, false, null);
        const pSR = addDraftNode('Б_П', midRight.x, midRight.y, sx, sy, false, null);
        addDraftSmoothContour([ptP, pSL, ptH3]);
        addDraftSmoothContour([ptP1, pSR, ptH4]);
    } else {
        addDraftLine(ptP, ptH3);
        addDraftLine(ptP1, ptH4);
    }
    draw(); await autoDraftSleep(delay);

    // ШАГ 4. Разрез для застёжки рукава (Н5 на 2 см левее середины Н3Н2, вверх 10–12 см)
    const xMidSlit = (insetBottom + W / 2) / 2 - 2.0;
    currentStatusLog = `Авто-расчёт [4/6]: Линия разреза под планку (высота ${p.SlitH} см)...`;
    const ptH5 = addDraftNode('Н5', xMidSlit, H, sx, sy, false, null);
    const ptH5Top = addDraftNode('Н51', xMidSlit, H - p.SlitH, sx, sy, true, ptH5.name);
    draw(); await autoDraftSleep(delay);

    // ШАГ 5. Деталь планки для обработки разреза (справа от рукава)
    const plStartX = W + 6.0;
    const plBottomY = H;
    const plFrameW = 1.0;
    const plUnderW = 0.8;
    const plUpperHalfW = 2.8;
    const plTipExtra = 4.5;
    const plTipPeak = 2.0;

    currentStatusLog = "Авто-расчёт [5/6]: Построение выкройки планки с мысиками...";
    const pUL = addDraftNode('Пл1', plStartX, plBottomY, sx, sy, false, null);
    const pUT = addDraftNode('Пл2', plStartX, plBottomY - p.SlitH, sx, sy, true, pUL.name);
    const pFT = addDraftNode('Пл3', plStartX + plUnderW + plFrameW, plBottomY - p.SlitH, sx, sy, true, pUT.name);
    const pFB = addDraftNode('Пл4', plStartX + plUnderW + plFrameW, plBottomY, sx, sy, true, pFT.name);
    addDraftLine(pUL, pFB);

    const upLeftX = plStartX + plUnderW + plFrameW;
    const upMidX = upLeftX + plUpperHalfW;
    const upRightX = upMidX + plUpperHalfW;
    const upShoulderY = plBottomY - (p.SlitH + plTipExtra);
    const upPeakY = upShoulderY - plTipPeak;

    const pUp1 = addDraftNode('Пл5', upLeftX, upShoulderY, sx, sy, true, pFT.name);
    const pPeak1 = addDraftNode('Пл6', upLeftX + plUpperHalfW / 2, upPeakY, sx, sy, true, pUp1.name);
    const pFoldTop = addDraftNode('Пл7', upMidX, upShoulderY, sx, sy, true, pPeak1.name);
    const pPeak2 = addDraftNode('Пл8', upMidX + plUpperHalfW / 2, upPeakY, sx, sy, true, pFoldTop.name);
    const pUp2 = addDraftNode('Пл9', upRightX, upShoulderY, sx, sy, true, pPeak2.name);
    const pUpBotR = addDraftNode('Пл10', upRightX, plBottomY, sx, sy, true, pUp2.name);
    addDraftLine(pFB, pUpBotR);

    const pFoldBot = addDraftNode('Пл11', upMidX, plBottomY, sx, sy, true, pFoldTop.name);
    draw(); await autoDraftSleep(delay);

    // ШАГ 6. Цельнокроеная манжета
    const cuffLen = p.Oz + 4.0;
    const cuffFullH = p.CuffH * 2;
    const cuffTopY = plBottomY - p.SlitH - plTipExtra - plTipPeak - cuffFullH - 4.0;

    currentStatusLog = `Авто-расчёт [6/6]: Построение цельнокроеной манжеты (${cuffLen.toFixed(1)} × ${cuffFullH.toFixed(1)} см)...`;
    const mA = addDraftNode('М_А', plStartX, cuffTopY, sx, sy, false, null);
    const mB = addDraftNode('М_B', plStartX + cuffLen, cuffTopY, sx, sy, true, mA.name);
    const mD = addDraftNode('М_D', plStartX, cuffTopY + cuffFullH, sx, sy, true, mA.name);
    const mC = addDraftNode('М_C', plStartX + cuffLen, cuffTopY + cuffFullH, sx, sy, true, mD.name);
    addDraftLine(mB, mC);

    const mFoldL = addDraftNode('М_Сг1', plStartX, cuffTopY + p.CuffH, sx, sy, false, null);
    const mFoldR = addDraftNode('М_Сг2', plStartX + cuffLen, cuffTopY + p.CuffH, sx, sy, true, mFoldL.name);

    draw();
    currentStatusLog = `Готово! Рубашечный рукав (${isSemiFitted ? 'полуприлегающий' : 'прямой'}), планка и манжета построены!`;
}
// =========================================================================
// СЦЕНАРИЙ 6: БАЗОВАЯ ВЫКРОЙКА ЖЕНСКИХ БРЮК (ПЕРЕДНЯЯ И ЗАДНЯЯ ПОЛОВИНКИ РЯДОМ)
// =========================================================================
async function buildWomensTrousersAnimated(p, sx, sy, delay) {
    const W_front = 0.25 * p.Ob - 1.0;                 // Шппб = 1/4 ОБ - 1 (23.5 см)
    const W_back = 0.25 * p.Ob + 1.0 + p.PbBack;       // Шзпб = 1/4 ОБ + 1 + 0..1 (25.5 см)
    const stepFront = 0.1 * (0.5 * p.Ob) + 1.0;        // В2В3 = 1/10 (1/2 ОБ) + 1.0 (5.9 см)
    const hemQuarter = 0.25 * p.Shn - 1.0;             // Н1Н2 = Н1Н3 = 1/4 ШН - 1 (9.5 см)

    // =====================================================================
    // ЧАСТЬ 1: ПЕРЕДНЯЯ ПОЛОВИНКА БРЮК (СЛЕВА, ОТ sx)
    // =====================================================================
    currentStatusLog = `Авто-расчёт [1/8]: Базисная сетка передней половинки (Шппб = ${W_front.toFixed(1)} см, ДБ = ${p.Db} см)...`;
    const ptA = addDraftNode('А', 0, 0, sx, sy, false, null);
    const ptA1 = addDraftNode('А1', W_front, 0, sx, sy, true, ptA.name);
    const ptH = addDraftNode('Н', 0, p.Db, sx, sy, true, ptA.name);
    const ptH_R = addDraftNode('Н_пр', W_front + stepFront, p.Db, sx, sy, true, ptH.name);
    draw(); await autoDraftSleep(delay);

    const ptB1 = addDraftNode('В1', 0, p.Vb, sx, sy, false, null);
    const ptB2 = addDraftNode('В2', W_front, p.Vb, sx, sy, true, ptB1.name);
    const ptB3 = addDraftNode('В3', W_front + stepFront, p.Vb, sx, sy, true, ptB2.name);

    const ptB = addDraftNode('В', 0, p.Vs, sx, sy, false, null);
    const ptC = addDraftNode('С', W_front, p.Vs, sx, sy, true, ptB.name);
    const ptC1 = addDraftNode('С1', W_front + stepFront, p.Vs, sx, sy, true, ptC.name);
    addDraftLine(ptA1, ptC);

    const ptK = addDraftNode('К', 0, p.Vk, sx, sy, false, null);
    const ptK_R = addDraftNode('К_пр', W_front + stepFront, p.Vk, sx, sy, true, ptK.name);
    draw(); await autoDraftSleep(delay);

    const xCrease = (W_front + stepFront) / 2;
    currentStatusLog = `Авто-расчёт [2/8]: Линия стрелки передней половинки (x = ${xCrease.toFixed(1)} см) и низ...`;
    const ptA2 = addDraftNode('А2', xCrease, 0, sx, sy, false, null);
    const ptB4 = addDraftNode('В4', xCrease, p.Vb, sx, sy, true, ptA2.name);
    const ptK1 = addDraftNode('К1', xCrease, p.Vk, sx, sy, true, ptB4.name);
    const ptH1 = addDraftNode('Н1', xCrease, p.Db, sx, sy, true, ptK1.name);

    const xH2 = xCrease - hemQuarter;
    const xH3 = xCrease + hemQuarter;
    const ptH2 = addDraftNode('Н2', xH2, p.Db, sx, sy, false, null);
    const ptH3 = addDraftNode('Н3', xH3, p.Db, sx, sy, false, null);

    const ratioStep = (p.Vs - p.Vb) / (p.Db - p.Vb);
    const ratioKnee = (p.Vk - p.Vb) / (p.Db - p.Vb);
    const xB0 = 0 + (xH2 - 0) * ratioStep;
    const xK2 = 0 + (xH2 - 0) * ratioKnee;
    const xK3 = (W_front + stepFront) + (xH3 - (W_front + stepFront)) * ratioKnee;

    const ptB0 = addDraftNode('В0', xB0, p.Vs, sx, sy, false, null);
    const ptK2 = addDraftNode('К2', xK2, p.Vk, sx, sy, false, null);
    const ptK3 = addDraftNode('К3', xK3, p.Vk, sx, sy, false, null);
    draw(); await autoDraftSleep(delay);

    currentStatusLog = "Авто-расчёт [3/8]: Линия банта передней половинки (А3 → С1)...";
    const xA3 = W_front - 0.7;
    const ptA3 = addDraftNode('А3', xA3, 0, sx, sy, false, null);
    const ptB2_out = addDraftNode('В21', W_front + 0.5, p.Vb, sx, sy, true, ptA3.name);

    const hCC2 = 0.5 * stepFront;
    const ptC2 = addDraftNode('С2', W_front, p.Vs - hCC2, sx, sy, false, null);
    addDraftLine(ptC2, ptC1);

    const ptBantMid = addDraftNode('Б_М', W_front + stepFront * 0.32, p.Vs - hCC2 * 0.32, sx, sy, false, null);
    addDraftBezierContour([ptB2_out, ptBantMid, ptC1]);
    draw(); await autoDraftSleep(delay);

    const frontDart = 2.0;
    const frontWaistLen = 0.25 * p.Ot + frontDart + 0.2;
    const xA4 = xA3 - frontWaistLen;
    const yA4 = -0.5;

    currentStatusLog = "Авто-расчёт [4/8]: Талия, передняя вытачка и срезы передней половинки...";
    const ptA4 = addDraftNode('А4', xA4, yA4, sx, sy, false, null);
    addDraftBezierContour([
        ptA4,
        { x: sx + ((xA4 + xA3) / 2) * PIXELS_PER_CM, y: sy + 0.15 * PIXELS_PER_CM },
        ptA3
    ]);

    const xFrontDart = (xCrease + (W_front + 0.5)) / 2;
    const pFD_L = addDraftNode('Вп1', xFrontDart - frontDart / 2, 0, sx, sy, false, null);
    const pFD_R = addDraftNode('Вп2', xFrontDart + frontDart / 2, 0, sx, sy, false, null);
    const pFD_Tip = addDraftNode('Вп3', xFrontDart - 0.5, 9.5, sx, sy, true, pFD_L.name);
    addDraftLine(pFD_Tip, pFD_R);

    const ptH2_out = addDraftNode('Н21', xH2 - 0.5, p.Db, sx, sy, false, null);
    addDraftBezierContour([
        ptA4,
        ptB1,
        ptB0,
        { x: sx + (xK2 + p.KneeIn) * PIXELS_PER_CM, y: sy + p.Vk * PIXELS_PER_CM },
        ptH2_out
    ]);

    const ptH3_out = addDraftNode('Н31', xH3 + 0.5, p.Db, sx, sy, false, null);
    addDraftBezierContour([
        ptC1,
        { x: sx + (xK3 - p.KneeIn) * PIXELS_PER_CM, y: sy + p.Vk * PIXELS_PER_CM },
        ptH3_out
    ]);
    addDraftLine(ptH2_out, ptH3_out);
    draw(); await autoDraftSleep(delay * 1.3);

    // =====================================================================
    // ЧАСТЬ 2: ЗАДНЯЯ ПОЛОВИНКА БРЮК (СПРАВА ОТ ПЕРЕДНЕЙ СО СДВИГОМ sxBack)
    // =====================================================================
    const sxBack = sx + (W_front + stepFront + 12.0) * PIXELS_PER_CM;

    const xB5 = xCrease + 1.0;
    const xB6 = xB5 + 0.25 * W_back;
    const yG = p.Vs - p.SeatDrop;

    currentStatusLog = `Авто-расчёт [5/8]: Задняя половинка (справа) — стрелка, В6 и отрезок Г1Г2 = ${W_back.toFixed(1)} см...`;
    // Базовая ось стрелки и горизонтали на задней половинке для наглядности
    const bCreaseTop = addDraftNode('А2_з', xCrease, 0, sxBack, sy, false, null);
    const bCreaseBot = addDraftNode('Н1_з', xCrease, p.Db, sxBack, sy, true, bCreaseTop.name);
    const bHipL = addDraftNode('В1_з', -3.0, p.Vb, sxBack, sy, false, null);
    const bHipR = addDraftNode('В3_з', W_front + stepFront + 7.0, p.Vb, sxBack, sy, true, bHipL.name);

    const ptB5 = addDraftNode('В5', xB5, p.Vb, sxBack, sy, false, null);
    const ptK1_b = addDraftNode('К1_з', xCrease, p.Vk, sxBack, sy, true, ptB5.name);
    const ptB6 = addDraftNode('В6', xB6, p.Vb, sxBack, sy, false, null);
    const ptG = addDraftNode('Г', xB0, yG, sxBack, sy, false, null);
    addDraftLine(ptG, ptB6);

    const gvDx = xB6 - xB0;
    const gvDy = p.Vb - yG;
    const gvLen = Math.hypot(gvDx, gvDy) || 1;
    const ux = gvDx / gvLen;
    const uy = gvDy / gvLen;
    const nx = uy;
    const ny = -ux;

    const sG1 = (W_back * uy) / ny;
    const xG1 = xB6 + nx * sG1;
    const yG1 = p.Vb + ny * sG1;
    const ptG1 = addDraftNode('Г1', xG1, yG1, sxBack, sy, true, ptB6.name);

    const xG2 = xG1 - ux * W_back;
    const yG2 = p.Vb;
    const ptG2 = addDraftNode('Г2', xG2, yG2, sxBack, sy, true, ptG1.name);

    const distB5G2 = Math.abs(xB5 - xG2);
    const xG3 = xB5 + distB5G2;
    const ptG3 = addDraftNode('Г3', xG3, p.Vb, sxBack, sy, true, ptB6.name);
    draw(); await autoDraftSleep(delay);

    currentStatusLog = "Авто-расчёт [6/8]: Расширение в колене (К4, К5) и наклонная линия талии Т–Т1...";
    const xK4 = xK2 - 2.0;
    const xK5 = xK3 + 2.0;
    const ptK4 = addDraftNode('К4', xK4, p.Vk, sxBack, sy, false, null);
    const ptK5 = addDraftNode('К5', xK5, p.Vk, sxBack, sy, false, null);
    addDraftLine(ptK5, ptG3);

    const tToWaistT = (0 - p.Vk) / (yG2 - p.Vk);
    const xT = xK4 + (xG2 - xK4) * tToWaistT;
    const ptT = addDraftNode('Т', xT, 0, sxBack, sy, false, null);
    addDraftLine(ptK4, ptT);

    const targetK1T = Math.hypot(xT - xCrease, 0 - p.Vk);
    const dx0 = xB6 - xCrease, dy0 = p.Vb - p.Vk;
    const B_coef = 2 * (dx0 * nx + dy0 * ny);
    const C_coef = dx0 * dx0 + dy0 * dy0 - targetK1T * targetK1T;
    const disc = Math.max(0, B_coef * B_coef - 4 * C_coef);
    const sT1 = (-B_coef + Math.sqrt(disc)) / 2;

    const xT1 = xB6 + nx * sT1;
    const yT1 = p.Vb + ny * sT1;
    const ptT1 = addDraftNode('Т1', xT1, yT1, sxBack, sy, true, ptG1.name);
    addDraftLine(ptT, ptT1);
    draw(); await autoDraftSleep(delay);

    currentStatusLog = "Авто-расчёт [7/8]: Талия задней половинки (Т2, Т3) и задняя вытачка вниз...";
    const xT2 = xT1 - 0.5;
    const ptT2 = addDraftNode('Т2', xT2, yT1, sxBack, sy, true, ptT1.name);
    addDraftLine(ptT2, ptB6);

    const backDart = 3.0;
    const backWaistLen = 0.25 * p.Ot + backDart + 0.2;
    const dirT2T_x = xT - xT2; // отрицательный (идёт влево)
    const dirT2T_y = 0 - yT1;
    const lenT2T = Math.hypot(dirT2T_x, dirT2T_y) || 1;
    const wUx = dirT2T_x / lenT2T; // < 0 (влево)
    const wUy = dirT2T_y / lenT2T;

    const xT3 = xT2 + wUx * backWaistLen;
    const yT3 = yT1 + wUy * backWaistLen - 0.3;
    const ptT3 = addDraftNode('Т3', xT3, yT3, sxBack, sy, true, ptT2.name);

    // Задняя вытачка: середина Т2Т3, перпендикулярно линии талии строго ВНИЗ (wUy, -wUx -> так как wUx < 0, -wUx > 0!)
    const midBackW_x = (xT2 + xT3) / 2;
    const midBackW_y = (yT1 + yT3) / 2;
    const pBD_R = addDraftNode('Вз1', midBackW_x - wUx * (backDart / 2), midBackW_y - wUy * (backDart / 2), sxBack, sy, false, null);
    const pBD_L = addDraftNode('Вз2', midBackW_x + wUx * (backDart / 2), midBackW_y + wUy * (backDart / 2), sxBack, sy, false, null);

    const perpDownX = wUy;
    const perpDownY = -wUx; // строго положительный (> 0) — остриё вытачки направлено ВНИЗ!
    const pBD_Tip = addDraftNode('Вз3', midBackW_x + perpDownX * 13.5, midBackW_y + perpDownY * 13.5, sxBack, sy, true, pBD_R.name);
    addDraftLine(pBD_Tip, pBD_L);
    draw(); await autoDraftSleep(delay);

    currentStatusLog = "Авто-расчёт [8/8]: Оформление среднего шва В6–Г4, бокового и шагового срезов задней половинки...";
    const frontInseamLen = Math.hypot(W_front + stepFront - xK3, p.Vs - p.Vk);
    const dirK5G3_x = xG3 - xK5;
    const dirK5G3_y = p.Vb - p.Vk;
    const lenK5G3 = Math.hypot(dirK5G3_x, dirK5G3_y) || 1;
    const xG4 = xK5 + (dirK5G3_x / lenK5G3) * (frontInseamLen - 0.3);
    const yG4 = p.Vk + (dirK5G3_y / lenK5G3) * (frontInseamLen - 0.3);
    const ptG4 = addDraftNode('Г4', xG4, yG4, sxBack, sy, false, null);

    const ptSeatMid = addDraftNode('Сз_М', xB6 + (xG4 - xB6) * 0.25, yG4 - (yG4 - p.Vb) * 0.18, sxBack, sy, false, null);
    addDraftBezierContour([ptB6, ptSeatMid, ptG4]);

    const ptH4 = addDraftNode('Н4', xH2 - 2.0, p.Db, sxBack, sy, false, null);
    addDraftBezierContour([
        ptT3,
        ptG2,
        ptK4,
        ptH4
    ]);

    const ptH5 = addDraftNode('Н5', xH3 + 2.0, p.Db, sxBack, sy, false, null);
    const midBackInseam_x = (xG4 + xK5) / 2 - 0.4;
    const midBackInseam_y = (yG4 + p.Vk) / 2;
    addDraftBezierContour([
        ptG4,
        { x: sxBack + midBackInseam_x * PIXELS_PER_CM, y: sy + midBackInseam_y * PIXELS_PER_CM },
        ptK5,
        ptH5
    ]);
    addDraftLine(ptH4, ptH5);

    draw();
    currentStatusLog = `Готово! Передняя и задняя половинки женских брюк построены рядом (Шппб = ${W_front.toFixed(1)} см, Шзпб = ${W_back.toFixed(1)} см).`;
}
