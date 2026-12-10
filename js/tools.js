// =========================================================================
// МОДУЛЬ js/tools.js: Инструменты, модалки, выделение, лекала, мышь и клавиатура
// =========================================================================

// --- ИНСТРУМЕНТ «РАДИУС» ---
function closeCircleModal() {
    document.getElementById('circle-modal-overlay').style.display = 'none';
    pendingCircleNode = null;
    draw();
}

function saveCircleParameter() {
    if (!pendingCircleNode) return;
    const nameInput = document.getElementById('modal-circle-name').value;
    const radiusCm = parseFloat(document.getElementById('modal-circle-radius').value) || 5;
    const circleName = nameInput.trim() !== '' ? nameInput.trim() : `O_${pendingCircleNode.name}`;
    
    circles.push({
        nodeName: pendingCircleNode.name,
        name: circleName,
        radius: radiusCm
    });
    
    currentStatusLog = `Построена окружность "${circleName}" радиусом ${radiusCm} см вокруг точки ${pendingCircleNode.name}`;
    closeCircleModal();
}

function setPatternTool(toolType) {
    const btn = document.getElementById('btn-tool-circle');
    if (toolType === 'circle' && !radiusToolActive) {
        radiusToolActive = true;
        if (deleteMode) toggleDeleteMode();
        if (curveMode !== 'none') setDrawMode('none');
        if (contourToolActive) toggleContourTool();
        if (typeof selectLinesMode !== 'undefined' && selectLinesMode) toggleSelectLinesMode();
        if (btn) btn.classList.add('btn-toggle-active');
        currentStatusLog = "Режим «Радиус» активен: наведите на точку чертежа или кликните в пустое место для создания узла с окружностью.";
    } else {
        radiusToolActive = false;
        if (btn) btn.classList.remove('btn-toggle-active');
        currentStatusLog = "Инструмент «Радиус» отключен.";
    }
    if (typeof updateHudData === 'function') updateHudData();
    draw();
}

// --- ПЕРЕКЛЮЧАТЕЛИ РЕЖИМОВ ЧЕРТЕЖА ---
function setStandardDesignMode() {
    window.ctrlPressed = false;
    window.shiftPressed = false;
    selectedParentPoint = null;
    const btnCtrl = document.getElementById('btn-toggle-ctrl');
    const btnShift = document.getElementById('btn-toggle-shift');
    if (btnCtrl) btnCtrl.classList.remove('btn-toggle-active');
    if (btnShift) btnShift.classList.remove('btn-toggle-active');
    if (typeof setDrawMode === 'function') setDrawMode('none');
    if (typeof setPatternTool === 'function' && radiusToolActive) setPatternTool('none');
    if (typeof toggleDeleteMode === 'function' && deleteMode) toggleDeleteMode();
    if (typeof togglePatternCreationMode === 'function' && patternCreationActive) togglePatternCreationMode();
    if (typeof contourToolActive !== 'undefined' && contourToolActive) {
        if (typeof toggleContourTool === 'function') toggleContourTool();
    }
    currentStatusLog = "Режим «Стандартная прямая» активен. Окна закрыты, инструменты сброшены.";
    if (typeof updateHudData === 'function') updateHudData();
    if (typeof draw === 'function') draw();
}

function toggleStickyKey(keyType) {
    if (keyType === 'ctrl') {
        window.ctrlPressed = !window.ctrlPressed;
        const btn = document.getElementById('btn-toggle-ctrl');
        if (window.ctrlPressed) {
            btn.classList.add('btn-toggle-active');
            currentStatusLog = "Режим «Отдельная точка» активирован. Кликните в любое место холста.";
        } else {
            btn.classList.remove('btn-toggle-active');
            currentStatusLog = "Режим «Отдельная точка» деактивирован.";
        }
    }
    if (keyType === 'shift') {
        window.shiftPressed = !window.shiftPressed;
        const btn = document.getElementById('btn-toggle-shift');
        if (window.shiftPressed) {
            btn.classList.add('btn-toggle-active');
            selectedParentPoint = null;
            currentStatusLog = "Режим «Соединить с точкой» активен! Наведите мышь на нужную точку шва и кликните.";
        } else {
            btn.classList.remove('btn-toggle-active');
            selectedParentPoint = null;
            currentStatusLog = "Режим «Соединить с точкой» отключен.";
        }
    }
    if (typeof updateHudData === 'function') updateHudData();
    if (typeof draw === 'function') draw();
}

function setDrawMode(mode) {
    if (deleteMode) toggleDeleteMode();
    if (radiusToolActive) setPatternTool('none');
    if (intersectionToolActive) toggleIntersectionTool();
    document.getElementById('btn-curve').classList.remove('btn-toggle-active');
    document.getElementById('btn-bezier').classList.remove('btn-toggle-active');
    if (curveMode === mode) curveMode = 'none';
    else {
        curveMode = mode;
        if (mode === 'arc') document.getElementById('btn-curve').classList.add('btn-toggle-active');
        else if (mode === 'bezier') document.getElementById('btn-bezier').classList.add('btn-toggle-active');
    }
    draw();
}

function toggleDimensions() {
    showDimensions = !showDimensions;
    const btn = document.getElementById('btn-dimensions');
    if (btn) {
        if (showDimensions) btn.classList.add('btn-toggle-active');
        else btn.classList.remove('btn-toggle-active');
    }
    draw();
}

function toggleHelp(show) {
    const manualWin = document.querySelector('.manual-modal-window');
    const overlay = (manualWin && manualWin.closest('.modal-overlay'))
        || document.getElementById('help-modal-overlay')
        || document.getElementById('help-overlay');
    if (overlay) {
        overlay.style.display = show ? 'flex' : 'none';
    }
}


function toggleDeleteMode() {
    if (curveMode !== 'none') setDrawMode('none');
    if (contourToolActive) toggleContourTool();
    deleteMode = !deleteMode;
    const btn = document.getElementById('btn-delete-mode');
    if (btn) {
        if (deleteMode) btn.classList.add('btn-delete-mode-active');
        else btn.classList.remove('btn-delete-mode-active');
    }
    draw();
}

// --- ИНСТРУМЕНТ «ТОЧКА НА ПРЯМОЙ» (РАЗБИЕНИЕ) ---
let splitMode = false;
let hoveredLineForSplit = null;

function toggleSplitMode() {
    if (currentWorkScreen !== 'design') {
        currentStatusLog = "Инструмент 'Разбить' доступен только на экране 'Чертеж'!";
        draw();
        return;
    }
    splitMode = !splitMode;
    const btn = document.getElementById('btn-split-mode');
    if (splitMode) {
        if (deleteMode) toggleDeleteMode();
        if (patternCreationActive) togglePatternCreationMode();
        if (intersectionToolActive) toggleIntersectionTool();
        if (typeof selectLinesMode !== 'undefined' && selectLinesMode) toggleSelectLinesMode();
        setDrawMode('none');
        if (btn) btn.classList.add('btn-toggle-active');
        currentStatusLog = "Режим «Разбить» активен: наведите на линию шва и кликните ЛКМ.";
    } else {
        if (btn) btn.classList.remove('btn-toggle-active');
        hoveredLineForSplit = null;
        currentStatusLog = "Режим «Разбить» отключен.";
    }
    draw();
}

function openSplitModal(parentPt, childPt, initialDistCm) {
    if (!parentPt || !childPt) return;
    window.splitContext = { p1: parentPt, p2: childPt };
    const maxDistCm = (Math.hypot(childPt.x - parentPt.x, childPt.y - parentPt.y) / PIXELS_PER_CM).toFixed(1);
    document.getElementById('split-modal-info').innerHTML = `Линия: <b>${parentPt.name} → ${childPt.name}</b><br>Полная длина: ${maxDistCm} см`;
    document.getElementById('split-node-name').value = 'A' + points.length;
    document.getElementById('split-node-dist').value = parseFloat(initialDistCm).toFixed(1);
    document.getElementById('split-modal-overlay').style.display = 'flex';
    setTimeout(() => {
        const distInput = document.getElementById('split-node-dist');
        distInput.focus();
        distInput.select();
    }, 50);
}

function closeSplitModal(isConfirm) {
    document.getElementById('split-modal-overlay').style.display = 'none';
    if (!isConfirm || !window.splitContext) {
        window.splitContext = null;
        hoveredLineForSplit = null;
        draw();
        return;
    }
    const p1 = window.splitContext.p1;
    const p2 = window.splitContext.p2;
    const nameInput = document.getElementById('split-node-name').value || ('A' + points.length);
    const rawSplitDist = document.getElementById('split-node-dist').value;
    const parsedSplitDist = evaluateCadFormula(rawSplitDist, 'dist', 'cm');
    const distValue = !isNaN(parsedSplitDist) ? parsedSplitDist : (parseFloat(rawSplitDist) || 0);

    const pxDist = distValue * PIXELS_PER_CM;
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const totalLen = Math.hypot(dx, dy);

    if (totalLen !== 0 && pxDist <= totalLen && pxDist > 0) {
        const ratio = pxDist / totalLen;
        const finalX = p1.x + dx * ratio;
        const finalY = p1.y + dy * ratio;
        const shouldConnect = !window.ctrlPressed;
        const newNode = { x: finalX, y: finalY, name: nameInput, connect: shouldConnect, parentName: p1.name };
        points.push(newNode);
        p2.parentName = nameInput;
        p2.connect = true;
        if (typeof curves !== 'undefined') {
            curves = curves.filter(c => !((c.start === p1.name && c.end === p2.name) || (c.start === p2.name && c.end === p1.name)));
            curves.push({ type: 'line', start: p1.name, end: nameInput });
            curves.push({ type: 'line', start: nameInput, end: p2.name });
        }
        if (window.shiftPressed) fixedParentPoint = newNode;
        else fixedParentPoint = p2;
        currentStatusLog = `Точка ${nameInput} врезана ровно на ${distValue} см от ${p1.name}!`;
    } else {
        alert(`Ошибка: введенное расстояние (${distValue} см) выходит за границы этой линии!`);
    }
    window.splitContext = null;
    hoveredLineForSplit = null;
    draw();
}

// --- ИНСТРУМЕНТ «МЕТР» ---
let meterToolActive = false;
let meterSelectedNodes = [];
let meterTotalLengthCm = 0;

function toggleMeterTool() {
    if (currentWorkScreen !== 'design') {
        currentStatusLog = "Инструмент 'Метр' доступен только на экране 'Чертеж'!";
        draw();
        return;
    }
    meterToolActive = !meterToolActive;
    const btn = document.getElementById('btn-meter-tool');
    const panel = document.getElementById('meter-results-panel');

    if (meterToolActive) {
        if (deleteMode) toggleDeleteMode();
        if (patternCreationActive) togglePatternCreationMode();
        if (intersectionToolActive) toggleIntersectionTool();
        if (splitMode) toggleSplitMode();
        if (typeof selectLinesMode !== 'undefined' && selectLinesMode) toggleSelectLinesMode();
        setDrawMode('none');
        clearMeterMeasurements();
        if (btn) btn.classList.add('btn-toggle-active');
        if (panel) panel.style.display = 'flex';
        currentStatusLog = "Инструмент 'Метр' включен. Поочередно выбирайте точки чертежа.";
    } else {
        if (btn) btn.classList.remove('btn-toggle-active');
        if (panel) panel.style.display = 'none';
        clearMeterMeasurements();
        currentStatusLog = "Инструмент 'Метр' отключен.";
    }
    draw();
}

function clearMeterMeasurements() {
    meterSelectedNodes = [];
    meterTotalLengthCm = 0;
    const listContainer = document.getElementById('meter-steps-list');
    const totalContainer = document.getElementById('meter-total-sum');
    if (listContainer) listContainer.innerHTML = '<div style="color:#999; text-align:center;">Нет замеров</div>';
    if (totalContainer) totalContainer.innerText = "Длина ломаной: 0.0 см";
    draw();
}

// --- ИНСТРУМЕНТ «ПЕРЕСЕЧЕНИЯ» ---
function toggleIntersectionTool() {
    intersectionToolActive = !intersectionToolActive;
    const btn = document.getElementById('btn-intersection-mode');
    if (intersectionToolActive) {
        if (deleteMode) toggleDeleteMode();
        if (curveMode !== 'none') setDrawMode('none');
        if (contourToolActive) toggleContourTool();
        if (radiusToolActive) setPatternTool('none');
        if (typeof selectLinesMode !== 'undefined' && selectLinesMode) toggleSelectLinesMode();
        selectedIntersectionElement = null;
        foundIntersectionsData = [];
        if (btn) btn.classList.add('btn-toggle-active');
        currentStatusLog = "Режим «Пересечения» активен: выберите кликом мыши любую прямую, кривую или окружность на чертеже.";
    } else {
        if (btn) btn.classList.remove('btn-toggle-active');
        selectedIntersectionElement = null;
        foundIntersectionsData = [];
        currentStatusLog = "Инструмент «Пересечения» отключен.";
    }
    draw();
}

function openIntersectionMenu(selected) {
    selectedIntersectionElement = selected;
    foundIntersectionsData = [];
    const activeSelected = selected.curveRef || selected;
    let infoText = selected.type === 'circle'
        ? `Выбрана окружность ${selected.name} (узел ${selected.nodeName})`
        : `Выбрана линия ${activeSelected.start} ➔ ${activeSelected.end}`;
    document.getElementById('intersection-selected-info').innerText = infoText;

    const container = document.getElementById('intersection-list-container');
    container.innerHTML = "";

    // Проверяем, является ли выбранный элемент прямой линией (а не окружностью или дугой)
    const selectedIsStraightLine = selected.type !== 'circle' && (!selected.curveRef || selected.curveRef.type === 'line');
    const selectedLineObj = selectedIsStraightLine ? { start: activeSelected.start, end: activeSelected.end } : null;

    if (selected.type === 'circle') {
        let allOtherLines = [];
        if (typeof curves !== 'undefined') {
            curves.forEach(c => allOtherLines.push({ start: c.start, end: c.end, curveRef: c }));
        }
        if (typeof points !== 'undefined' && points.length > 1) {
            points.forEach(pt => {
                if (pt.connect && pt.parentName) {
                    const alreadyAdded = allOtherLines.some(l =>
                        (l.start === pt.parentName && l.end === pt.name) ||
                        (l.start === pt.name && l.end === pt.parentName)
                    );
                    if (!alreadyAdded) allOtherLines.push({ start: pt.parentName, end: pt.name, type: 'line' });
                }
            });
        }
        allOtherLines.forEach(line => {
            let segs = getLineSegments(line);
            if (!segs || segs.length === 0) return;
            let pts = [];
            segs.forEach(s => {
                let intersectPoints = checkSegmentCircleIntersection(s, selected);
                if (intersectPoints && intersectPoints.length > 0) {
                    intersectPoints.forEach(p => {
                        const nodeAlreadyExists = points.some(pt => Math.hypot(pt.x - p.x, pt.y - p.y) < 2);
                        if (!nodeAlreadyExists) pts.push(p);
                    });
                }
            });
            const otherIsStraight = !line.curveRef || line.curveRef.type === 'line';
            const linesToSplit = otherIsStraight ? [{ start: line.start, end: line.end }] : [];
            if (pts.length > 0) addIntersectionUiItem(container, `Линия ${line.start}-${line.end}`, pts, linesToSplit);
        });
        if (typeof circles !== 'undefined') {
            circles.forEach(circ => {
                if (circ.nodeName === selected.nodeName && circ.radius === selected.radius) return;
                let pts = checkCircleCircleIntersection(selected, circ);
                if (pts && pts.length > 0) {
                    let filteredPts = pts.filter(p => !points.some(pt => Math.hypot(pt.x - p.x, pt.y - p.y) < 2));
                    if (filteredPts.length > 0) addIntersectionUiItem(container, `Окружность ${circ.name}`, filteredPts, []);
                }
            });
        }
    } else {
        let mySegs = getLineSegments(activeSelected);
        if (mySegs && mySegs.length > 0) {
            let allOtherLines = [];
            if (typeof curves !== 'undefined') {
                curves.forEach(c => {
                    if (c.start === activeSelected.start && c.end === activeSelected.end) return;
                    if (c.start === activeSelected.end && c.end === activeSelected.start) return;
                    allOtherLines.push({ start: c.start, end: c.end, curveRef: c });
                });
            }
            if (typeof points !== 'undefined' && points.length > 1) {
                points.forEach(pt => {
                    if (pt.connect && pt.parentName) {
                        if (pt.parentName === activeSelected.start && pt.name === activeSelected.end) return;
                        if (pt.parentName === activeSelected.end && pt.name === activeSelected.start) return;
                        const alreadyAdded = allOtherLines.some(l =>
                            (l.start === pt.parentName && l.end === pt.name) ||
                            (l.start === pt.name && l.end === pt.parentName)
                        );
                        if (!alreadyAdded) allOtherLines.push({ start: pt.parentName, end: pt.name, type: 'line' });
                    }
                });
            }
            allOtherLines.forEach(line => {
                let otherSegs = getLineSegments(line);
                if (!otherSegs || otherSegs.length === 0) return;
                let pts = [];
                mySegs.forEach(s1 => {
                    otherSegs.forEach(s2 => {
                        let p = checkSegmentIntersection(s1, s2);
                        if (p) {
                            const nodeAlreadyExists = points.some(pt => Math.hypot(pt.x - p.x, pt.y - p.y) < 2);
                            if (!nodeAlreadyExists) pts.push(p);
                        }
                    });
                });
                const linesToSplit = [];
                if (selectedLineObj) linesToSplit.push(selectedLineObj);
                const otherIsStraight = !line.curveRef || line.curveRef.type === 'line';
                if (otherIsStraight) linesToSplit.push({ start: line.start, end: line.end });

                if (pts.length > 0) addIntersectionUiItem(container, `Линия ${line.start}-${line.end}`, pts, linesToSplit);
            });
            if (typeof circles !== 'undefined') {
                circles.forEach(circ => {
                    let pts = [];
                    mySegs.forEach(s => {
                        let intersectPoints = checkSegmentCircleIntersection(s, circ);
                        if (intersectPoints && intersectPoints.length > 0) pts = pts.concat(intersectPoints);
                    });
                    const linesToSplit = selectedLineObj ? [selectedLineObj] : [];
                    if (pts.length > 0) addIntersectionUiItem(container, `Окружность ${circ.name}`, pts, linesToSplit);
                });
            }
        }
    }

    if (container.innerHTML === "") {
        container.innerHTML = `<div style="font-size:12px; color:#888; text-align:center; padding:10px;">Элементы не пересекаются ни с какими другими объектами.</div>`;
    }
    document.getElementById('intersection-modal-overlay').style.display = 'flex';
    draw();
}

function addIntersectionUiItem(container, targetName, pts, linesToSplit = []) {
    const itemIdx = foundIntersectionsData.length;
    foundIntersectionsData.push({ pts, linesToSplit });

    const div = document.createElement('div');
    div.style = "display:flex; justify-content:space-between; align-items:center; gap:6px; background:rgba(255,255,255,0.75); padding:7px 9px; border-radius:10px; border-left:4px solid #e96a96; flex-wrap:wrap;";

    const canSplit = linesToSplit && linesToSplit.length > 0;
    let buttonsHtml = "";

    if (pts.length === 1) {
        buttonsHtml = `<div style="display:flex; gap:4px;">
            <button style="font-size:11px; padding:4px 8px; cursor:pointer;" onclick="buildIntersectionPoint(${itemIdx}, 0, false)">Построить точку</button>
            ${canSplit ? `<button style="font-size:11px; padding:4px 8px; cursor:pointer;" onclick="buildIntersectionPoint(${itemIdx}, 0, true)" title="Врезать точку в пересекаемую прямую (как через Q)">Разделить прямую</button>` : ''}
        </div>`;
    } else {
        buttonsHtml = `<div style="display:flex; flex-direction:column; gap:4px; align-items:flex-end;">
            <div style="display:flex; gap:3px;">
                <button style="font-size:10px; padding:3px 6px; cursor:pointer;" onclick="buildIntersectionPoint(${itemIdx}, 0, false)">Т1</button>
                <button style="font-size:10px; padding:3px 6px; cursor:pointer;" onclick="buildIntersectionPoint(${itemIdx}, 1, false)">Т2</button>
                <button style="font-size:10px; padding:3px 6px; cursor:pointer;" onclick="buildIntersectionPoint(${itemIdx}, -1, false)">Обе</button>
            </div>
            ${canSplit ? `<div style="display:flex; gap:3px;">
                <button style="font-size:10px; padding:3px 6px; cursor:pointer;" onclick="buildIntersectionPoint(${itemIdx}, 0, true)">Разделить (Т1)</button>
                <button style="font-size:10px; padding:3px 6px; cursor:pointer;" onclick="buildIntersectionPoint(${itemIdx}, 1, true)">Разделить (Т2)</button>
                <button style="font-size:10px; padding:3px 6px; cursor:pointer;" onclick="buildIntersectionPoint(${itemIdx}, -1, true)">Разделить (обе)</button>
            </div>` : ''}
        </div>`;
    }

    div.innerHTML = `<span style="font-size:12px; color:#4a2c38;">пересч. с <b>${targetName}</b> (${pts.length})</span> ${buttonsHtml}`;
    container.appendChild(div);
}

// Вспомогательная функция врезки готового узла newNode в прямую lineRef (аналог клавиши Q)
function splitStraightLineWithNode(lineRef, newNode) {
    if (!lineRef || !newNode) return;
    const ptA = points.find(p => p.name === lineRef.start);
    const ptB = points.find(p => p.name === lineRef.end);
    if (!ptA || !ptB) return;

    // 1. Обновляем иерархию точек (если одна из них была прямым родителем другой)
    if (ptB.parentName === ptA.name && ptB.connect) {
        if (!newNode.parentName) {
            newNode.parentName = ptA.name;
            newNode.connect = true;
        }
        ptB.parentName = newNode.name;
        ptB.connect = true;
    } else if (ptA.parentName === ptB.name && ptA.connect) {
        if (!newNode.parentName) {
            newNode.parentName = ptB.name;
            newNode.connect = true;
        }
        ptA.parentName = newNode.name;
        ptA.connect = true;
    }

    // 2. Обновляем связи в массиве curves (удаляем целый отрезок и добавляем два новых)
    if (typeof curves !== 'undefined') {
        curves = curves.filter(c => !(
            (c.start === ptA.name && c.end === ptB.name) ||
            (c.start === ptB.name && c.end === ptA.name)
        ));
        curves.push({ type: 'line', start: ptA.name, end: newNode.name });
        curves.push({ type: 'line', start: newNode.name, end: ptB.name });
    }
}

function buildIntersectionPoint(dataIdx, ptSubIdx, shouldSplit = false) {
    const entry = foundIntersectionsData[dataIdx];
    if (!entry || !entry.pts) return;

    const generateNode = (coord) => {
        const newName = 'A' + points.length;
        const newNode = { x: coord.x, y: coord.y, name: newName, connect: false, parentName: null };
        points.push(newNode);

        if (shouldSplit && entry.linesToSplit && entry.linesToSplit.length > 0) {
            entry.linesToSplit.forEach(lineRef => splitStraightLineWithNode(lineRef, newNode));
            currentStatusLog = `Точка ${newName} врезана в пересекаемые прямые (разделение выполнено).`;
        } else {
            currentStatusLog = `Создан узел пересечения ${newName} на холсте САПР.`;
        }
        fixedParentPoint = newNode;
    };

    if (ptSubIdx === -1) entry.pts.forEach(p => generateNode(p));
    else if (entry.pts[ptSubIdx]) generateNode(entry.pts[ptSubIdx]);

    // Пересчитываем меню пересечений, чтобы обновить список после разбиения прямых
    if (shouldSplit && selectedIntersectionElement) {
        openIntersectionMenu(selectedIntersectionElement);
    }
    draw();
}

// --- КОНТУР ЛЕКАЛА («РЫБКА» / «САПОЖОК») ---
function toggleContourTool() {
    contourToolActive = !contourToolActive;
    const btn = document.getElementById('btn-contour-mode');
    if (btn) {
        if (contourToolActive) btn.classList.add('btn-toggle-active');
        else btn.classList.remove('btn-toggle-active');
    }
    document.getElementById('pattern-tool-window').style.display = contourToolActive ? 'flex' : 'none';
    document.getElementById('pattern-preview-window').style.display = contourToolActive ? 'flex' : 'none';
    if (contourToolActive) {
        if (deleteMode) toggleDeleteMode();
        setDrawMode('none');
        updateTemplateDraw();
    } else {
        isProjectingContour = false;
    }
    draw();
}

function changeActiveToolTemplate() { updateTemplateDraw(); }
function activateContourProjection() { isProjectingContour = true; draw(); }
function toggleConnectInputs() {}
function convertUnitsOnFly() {}

function updateContourInputs() {
    let startVal = parseInt(document.getElementById('contour-start-pct').value) || 0;
    let endVal = parseInt(document.getElementById('contour-end-pct').value) || 100;
    if (startVal < 0) startVal = 0; if (startVal > 95) startVal = 95;
    if (endVal > 100) endVal = 100; if (endVal <= startVal) endVal = startVal + 5;
    templateSelectStart = startVal / 100;
    templateSelectEnd = endVal / 100;
    updateTemplateDraw();
}

let magneticPenActive = false;
let magneticPenStartNode = null;

function toggleMagneticPenFromTracingModal() {
    const btn = document.getElementById('btn-tracing-magnetic-pen');
    if (!magneticPenActive) {
        if (!tracingImageObj || !tracingImageObj.width || tracingActiveKey === 'none') {
            currentStatusLog = "Сначала выберите или загрузите картинку в окне «Калька-Подложка»!";
            draw();
            return;
        }
        if (deleteMode) toggleDeleteMode();
        if (splitMode) toggleSplitMode();
        if (meterToolActive) toggleMeterTool();
        if (intersectionToolActive) toggleIntersectionTool();
        if (typeof selectLinesMode !== 'undefined' && selectLinesMode) toggleSelectLinesMode();
        setDrawMode('none');

        magneticPenActive = true;
        magneticPenStartNode = null;
        if (btn) {
            btn.style.background = '#d81b60';
            btn.style.color = '#ffffff';
            btn.textContent = 'Магнитное перо: ВКЛ (кликните начало)';
        }
        currentStatusLog = "Магнитное перо активно: кликните начальную точку кривой на подложке (или существующий узел).";
    } else {
        magneticPenActive = false;
        magneticPenStartNode = null;
        if (btn) {
            btn.style.background = '#fff0f5';
            btn.style.color = '#ad1457';
            btn.textContent = 'Магнитное перо ';
        }
        currentStatusLog = "Магнитное перо отключено.";
    }
    draw();
}

function toggleTracingPaperTool() {
    const windowEl = document.getElementById('tracing-paper-window');
    const btnEl = document.getElementById('btn-tracing-mode');
    if (windowEl.style.display === 'none' || windowEl.style.display === '') {
        windowEl.style.display = 'flex';
        if (btnEl) btnEl.classList.add('btn-toggle-active');
        currentStatusLog = "Инструмент Калька активен. Выберите встроенный слот и настройте ползунками.";
    } else {
        windowEl.style.display = 'none';
        if (btnEl) btnEl.classList.remove('btn-toggle-active');
        if (magneticPenActive) toggleMagneticPenFromTracingModal();
        document.getElementById('tracing-image-select').value = 'none';
        changeTracingImage();
        currentStatusLog = "Инструмент Калька отключен.";
    }
    draw();
}


// --- ВЫДЕЛЕНИЕ И МОДИФИКАЦИЯ УЧАСТКОВ ---
function toggleSelectLinesMode() {
    if (currentWorkScreen !== 'design') {
        currentStatusLog = "Инструмент 'Выделение' доступен только на экране 'Чертеж'!";
        draw();
        return;
    }
    selectLinesMode = !selectLinesMode;
    const btn = document.getElementById('btn-select-lines-mode');
    if (selectLinesMode) {
        if (deleteMode) toggleDeleteMode();
        if (patternCreationActive) togglePatternCreationMode();
        setDrawMode('none');
        if (contourToolActive) toggleContourTool();
        selectedDesignLines = [];
        if (btn) btn.classList.add('btn-purple-active');
        currentStatusLog = "Режим выделения активен: кликайте мышкой прямо по линиям или кривым чертежа.";
    } else {
        if (btn) btn.classList.remove('btn-toggle-active', 'btn-purple-active');
        selectedDesignLines = [];
        moveSubpathActive = false;
        isDraggingSubpath = false;
        const moveBtn = document.getElementById('btn-move-subpath');
        if (moveBtn) moveBtn.classList.remove('btn-toggle-active');
        const subpathWin = document.getElementById('selection-control-window');
        if (subpathWin) subpathWin.style.display = 'none';
        currentStatusLog = "Режим выделения отключен.";
    }
    draw();
}

function getUniquePointsInSelection() {
    let pointNames = new Set();
    if (typeof selectedDesignLines !== 'undefined' && selectedDesignLines.length > 0) {
        selectedDesignLines.forEach(l => {
            pointNames.add(l.start);
            pointNames.add(l.end);
        });
    }
    return points.filter(p => pointNames.has(p.name));
}

function mirrorSubpath(axis) {
    const targetPoints = getUniquePointsInSelection();
    if (!targetPoints || targetPoints.length === 0) {
        currentStatusLog = "Ошибка: сначала выделите фиолетовые линии чертежа!";
        draw();
        return;
    }
    let sumX = 0, sumY = 0;
    targetPoints.forEach(p => { sumX += p.x; sumY += p.y; });
    const centerX = sumX / targetPoints.length;
    const centerY = sumY / targetPoints.length;
    const targetNames = new Set(targetPoints.map(p => p.name));

    targetPoints.forEach(p => {
        if (axis === 'OX') p.y = 2 * centerY - p.y;
        else if (axis === 'OY') p.x = 2 * centerX - p.x;
    });

    curves.forEach(c => {
        if (targetNames.has(c.start) || targetNames.has(c.end)) {
            if (axis === 'OX') {
                if (typeof c.cpY === 'number') c.cpY = 2 * centerY - c.cpY;
                if (typeof c.cp2Y === 'number') c.cp2Y = 2 * centerY - c.cp2Y;
            } else if (axis === 'OY') {
                if (typeof c.cpX === 'number') c.cpX = 2 * centerX - c.cpX;
                if (typeof c.cp2X === 'number') c.cp2X = 2 * centerX - c.cp2X;
                if (c.type === 'bezier' && typeof c.cpX === 'number' && typeof c.cp2X === 'number') {
                    const tmpX = c.cpX; c.cpX = c.cp2X; c.cp2X = tmpX;
                }
                if (c.type === 'arc' && typeof c.fishDeflection === 'number') {
                    c.fishDeflection = -c.fishDeflection;
                }
            }
        }
    });
    currentStatusLog = `Участок успешно отзеркален по оси ${axis} относительно центра конструкции.`;
    draw();
}

function executeSubpathNumericalMove() {
    const inputX = parseFloat(document.getElementById('subpath-move-x').value) || 0;
    const inputY = parseFloat(document.getElementById('subpath-move-y').value) || 0;
    if (inputX === 0 && inputY === 0) return;
    const targetPoints = getUniquePointsInSelection();
    if (targetPoints.length === 0) {
        currentStatusLog = "Ошибка: сначала выделите линии для переноса!";
        draw();
        return;
    }
    const deltaX = inputX * PIXELS_PER_CM;
    const deltaY = -inputY * PIXELS_PER_CM;
    targetPoints.forEach(p => { p.x += deltaX; p.y += deltaY; });
    document.getElementById('subpath-move-x').value = "0";
    document.getElementById('subpath-move-y').value = "0";
    currentStatusLog = `Участок смещен на OX: ${inputX} см, OY: ${inputY} см. Смежные швы пересчитаны.`;
    draw();
}

function executeSubpathScale() {
    const targetPoints = getUniquePointsInSelection();
    if (!targetPoints || targetPoints.length === 0) {
        currentStatusLog = "Ошибка: выделите линии для изменения масштаба!";
        draw();
        return;
    }
    const scaleInput = parseFloat(document.getElementById('subpath-scale-val').value) || 100;
    const factor = scaleInput / 100;
    let sumX = 0, sumY = 0;
    targetPoints.forEach(p => { sumX += p.x; sumY += p.y; });
    const centerX = sumX / targetPoints.length;
    const centerY = sumY / targetPoints.length;
    const targetNames = new Set(targetPoints.map(p => p.name));

    targetPoints.forEach(p => {
        p.x = centerX + (p.x - centerX) * factor;
        p.y = centerY + (p.y - centerY) * factor;
    });
    if (typeof circles !== 'undefined') {
        selectedDesignLines.forEach(l => {
            if (l.isCircle && circles[l.circleIndex]) {
                circles[l.circleIndex].radius = parseFloat((circles[l.circleIndex].radius * factor).toFixed(2));
            }
        });
    }
    curves.forEach(c => {
        if (targetNames.has(c.start) || targetNames.has(c.end)) {
            if (typeof c.cpX === 'number' && typeof c.cpY === 'number') {
                c.cpX = centerX + (c.cpX - centerX) * factor;
                c.cpY = centerY + (c.cpY - centerY) * factor;
            }
            if (typeof c.cp2X === 'number' && typeof c.cp2Y === 'number') {
                c.cp2X = centerX + (c.cp2X - centerX) * factor;
                c.cp2Y = centerY + (c.cp2Y - centerY) * factor;
            }
            if (c.type === 'arc' && typeof c.fishDeflection === 'number') {
                c.fishDeflection = parseFloat((c.fishDeflection * factor).toFixed(1));
            }
        }
    });
    currentStatusLog = `Масштаб участка успешно изменен на ${scaleInput}%`;
    draw();
}

function executeSubpathDuplicate() {
    const inputX = parseFloat(document.getElementById('subpath-move-x').value) || 0;
    const inputY = parseFloat(document.getElementById('subpath-move-y').value) || 0;
    const targetPoints = getUniquePointsInSelection();
    if (targetPoints.length === 0) {
        currentStatusLog = "Ошибка: сначала выделите фиолетовые линии для дублирования!";
        draw();
        return;
    }
    const deltaX = inputX * PIXELS_PER_CM;
    const deltaY = -inputY * PIXELS_PER_CM;
    const nameMap = {};
    const newPointsGenerated = [];

    targetPoints.forEach(p => {
        let newName = p.name + "_d";
        let counter = 1;
        while (points.some(pt => pt.name === newName)) {
            newName = p.name + "_d" + counter;
            counter++;
        }
        nameMap[p.name] = newName;
        newPointsGenerated.push({
            x: p.x + deltaX,
            y: p.y + deltaY,
            name: newName,
            connect: false,
            parentName: null
        });
    });
    points.push(...newPointsGenerated);

    selectedDesignLines.forEach(line => {
        const newStartName = nameMap[line.start];
        const newEndName = nameMap[line.end];
        if (newStartName && newEndName) {
            const origCurve = curves.find(c =>
                (c.start === line.start && c.end === line.end) ||
                (c.start === line.end && c.end === line.start)
            );
            if (origCurve) {
                const clonedCurve = JSON.parse(JSON.stringify(origCurve));
                clonedCurve.start = origCurve.start === line.start ? newStartName : newEndName;
                clonedCurve.end = origCurve.end === line.end ? newEndName : newStartName;
                if (clonedCurve.cpX !== undefined) clonedCurve.cpX += deltaX;
                if (clonedCurve.cpY !== undefined) clonedCurve.cpY += deltaY;
                if (clonedCurve.cp2X !== undefined) clonedCurve.cp2X += deltaX;
                if (clonedCurve.cp2Y !== undefined) clonedCurve.cp2Y += deltaY;
                if (clonedCurve.pts && clonedCurve.pts.length > 0) {
                    clonedCurve.pts.forEach(pt => { pt.x += deltaX; pt.y += deltaY; });
                }
                curves.push(clonedCurve);
            } else {
                curves.push({ type: 'line', start: newStartName, end: newEndName });
            }
        }
    });

    const newSelection = [];
    selectedDesignLines.forEach(line => {
        const newStart = nameMap[line.start];
        const newEnd = nameMap[line.end];
        if (newStart && newEnd) newSelection.push({ start: newStart, end: newEnd });
    });
    selectedDesignLines = newSelection;
    document.getElementById('subpath-move-x').value = "0";
    document.getElementById('subpath-move-y').value = "0";
    fixedParentPoint = newPointsGenerated[newPointsGenerated.length - 1];
    currentStatusLog = `Успех: Участок продублирован и смещен на OX: ${inputX} см, OY: ${inputY} см.`;
    draw();
}

// --- ПЕРЕКЛЮЧЕНИЕ РАБОЧИХ ЭКРАНОВ И СОЗДАНИЕ ЛЕКАЛ ---
function togglePatternCreationMode() {
    if (currentWorkScreen !== 'design') { currentStatusLog = "Создавать лекала можно только на экране 'Чертеж'!"; draw(); return; }
    patternCreationActive = !patternCreationActive;
    const btn = document.getElementById('btn-create-pattern');
    if (patternCreationActive) {
        if (deleteMode) toggleDeleteMode(); setDrawMode('none'); if (contourToolActive) toggleContourTool();
        selectedCreationPoints = []; btn.classList.add('btn-purple-active');
        currentStatusLog = "Режим создания лекала активен: кликайте последовательно по точкам чертежа.";
    } else {
        btn.classList.remove('btn-purple-active'); selectedCreationPoints = []; currentStatusLog = "Режим создания лекала отменен.";
    }
    draw();
}

function switchWorkScreen(screenName) {
    currentWorkScreen = screenName;
    document.getElementById('btn-screen-design').classList.remove('active');
    document.getElementById('btn-screen-patterns').classList.remove('active');
    document.getElementById('btn-screen-layout').classList.remove('active');

    document.getElementById('design-toolbar').style.display = 'none';
    document.getElementById('pattern-toolbar').style.display = 'none';
    document.getElementById('layout-toolbar').style.display = 'none';
    document.getElementById('nesting-metrics').style.display = 'none';

    if (screenName === 'design') {
        document.getElementById('btn-screen-design').classList.add('active');
        document.getElementById('hud-panel').style.display = 'flex';
        document.getElementById('design-toolbar').style.display = 'flex';
        currentStatusLog = "Экран Конструирования Чертежа активен.";
    } else if (screenName === 'patterns') {
        document.getElementById('btn-screen-patterns').classList.add('active');
        document.getElementById('hud-panel').style.display = 'none';
        document.getElementById('pattern-toolbar').style.display = 'flex';
        if (patternCreationActive) togglePatternCreationMode();
        selectedPatternInstance = null;
        currentStatusLog = "Экран Лекал активен. Двигайте детали, дублируйте или меняйте параметры.";
    } else if (screenName === 'layout') {
        document.getElementById('btn-screen-layout').classList.add('active');
        document.getElementById('hud-panel').style.display = 'none';
        document.getElementById('layout-toolbar').style.display = 'flex';
        document.getElementById('nesting-metrics').style.display = 'flex';
        if (patternCreationActive) togglePatternCreationMode();
        selectedPatternInstance = null;
        rebuildLayoutInstances();
        currentStatusLog = "Экран автоматической Раскладки активен. Нажмите 'Авто-Раскладка' для симуляции настила.";
    }
    cameraOffset = { x: canvas.width / 2, y: canvas.height / 2 };
    zoom = 1.0;
    draw();
}

function openPatternParamsModal() {
    document.getElementById('pattern-params-overlay').style.display = 'flex';
    document.getElementById('pattern-meta-name').focus();
    document.getElementById('pattern-meta-name').select();
}

function openLayoutParamsModal() {
    document.getElementById('layout-sheet-w').value = layoutSheetWidth;
    document.getElementById('layout-sheet-h').value = layoutSheetHeight;
    document.getElementById('layout-total-sets').value = layoutTotalSetsCount;

    const containerTable = document.getElementById('layout-patterns-spec-table');
    containerTable.innerHTML = '';

    if (patternTemplates.length === 0) {
        containerTable.innerHTML = '<div style="font-size: 12px; color: #999; text-align: center; padding: 10px;">Нет созданных лекал для раскладки</div>';
    } else {
        patternTemplates.forEach(tpl => {
            const div = document.createElement('div');
            div.className = 'checkbox-group';
            div.style.justifyContent = 'space-between'; div.style.width = '100%';
            div.innerHTML = `
                <span style="font-size: 13px; font-weight: bold; color: #333;">${tpl.name} (x${tpl.count})</span>
                <label style="font-size: 12px; font-weight: normal; color: #555; display: flex; align-items: center; gap: 4px; cursor: pointer;">
                    <input type="checkbox" class="layout-mirror-spec-cb" data-tpl-id="${tpl.id}" style="width:14px; height:14px;"> Кроить парную (зеркальную) копию
                </label>
            `;
            containerTable.appendChild(div);
        });
    }
    document.getElementById('layout-params-overlay').style.display = 'flex';
}

function closeLayoutTemplateModal(isConfirm) {
    document.getElementById('layout-params-overlay').style.display = 'none';
    if (isConfirm) {
        layoutSheetWidth = parseFloat(document.getElementById('layout-sheet-w').value) || 150;
        layoutSheetHeight = parseFloat(document.getElementById('layout-sheet-h').value) || 300;
        layoutTotalSetsCount = parseInt(document.getElementById('layout-total-sets').value) || 1;

        document.querySelectorAll('.layout-mirror-spec-cb').forEach(cb => {
            const tplId = cb.getAttribute('data-tpl-id');
            const tpl = patternTemplates.find(t => t.id === tplId);
            if (tpl) tpl.requirePhysicalMirrorPair = cb.checked;
        });

        currentStatusLog = `Параметры ткани сохранены: ${layoutSheetWidth}x${layoutSheetHeight} см.`;
        rebuildLayoutInstances();
        switchWorkScreen('layout');
    }
}

function closePatternParamsModal(isConfirm) {
    document.getElementById('pattern-params-overlay').style.display = 'none';
    const btn = document.getElementById('btn-create-pattern');
    if (isConfirm && selectedCreationPoints.length >= 3) {
        const name = document.getElementById('pattern-meta-name').value || "Лекало_" + (patternTemplates.length + 1);
        const product = (document.getElementById('pattern-meta-product')?.value || "").trim();
        const sizes = (document.getElementById('pattern-meta-sizes')?.value || "").trim();
        const material = (document.getElementById('pattern-meta-material')?.value || "").trim();
        const count = parseInt(document.getElementById('pattern-meta-count').value) || 1;
        const seamAllowance = parseFloat(document.getElementById('pattern-seam-allowance').value) || 0;
        const grainInput = parseFloat(document.getElementById('pattern-grain-angle').value);
        const grainAngle = isNaN(grainInput) ? 90 : grainInput;
        const hasDartsChecked = document.getElementById('pattern-has-darts').checked;
        let tplPoints = [];

        for (let i = 0; i < selectedCreationPoints.length; i++) {
            const currName = selectedCreationPoints[i];
            const nextName = selectedCreationPoints[(i + 1) % selectedCreationPoints.length];
            const ptCurr = points.find(p => p.name === currName);
            const ptNext = points.find(p => p.name === nextName);
            if (ptCurr && ptNext) {
                const c = curves.find(curve => (curve.start === currName && curve.end === nextName) || (curve.start === nextName && curve.end === currName));
                if (c && c.type !== 'line') {
                    let steps = 30; let isDirect = (c.start === currName);
                    for (let k = 0; k < steps; k++) {
                        const t = isDirect ? (k / steps) : (1 - k / steps); let cx, cy;
                        if (c.type === 'arc') {
                            const dx = (isDirect ? ptNext.x : ptCurr.x) - (isDirect ? ptCurr.x : ptNext.x);
                            const dy = (isDirect ? ptNext.y : ptCurr.y) - (isDirect ? ptCurr.y : ptNext.y);
                            const perpX = -dy; const perpY = dx;
                            if (c.shapeType === 's-shape') {
                                const peakT = c.fishPeak / 100;
                                const factor = t < peakT ? Math.sin((t / peakT) * Math.PI) : -Math.sin(((t - peakT) / (1 - peakT)) * Math.PI);
                                cx = (isDirect ? ptCurr.x : ptNext.x) + dx * t + perpX * (c.fishDeflection / PIXELS_PER_CM) * factor;
                                cy = (isDirect ? ptCurr.y : ptNext.y) + dy * t + perpY * (c.fishDeflection / PIXELS_PER_CM) * factor;
                            } else {
                                cx = (isDirect ? ptCurr.x : ptNext.x) + dx * t + perpX * (c.fishDeflection / PIXELS_PER_CM) * Math.sin(t * Math.PI);
                                cy = (isDirect ? ptCurr.y : ptNext.y) + dy * t + perpY * (c.fishDeflection / PIXELS_PER_CM) * Math.sin(t * Math.PI);
                            }
                        } else if (c.type === 'bezier') {
                            let pStart = isDirect ? ptCurr : ptNext; let pEnd = isDirect ? ptNext : ptCurr;
                            cx = Math.pow(1-t, 3)*pStart.x + 3*Math.pow(1-t, 2)*t*c.cpX + 3*(1-t)*t*t*c.cp2X + t*t*t*pEnd.x;
                            cy = Math.pow(1-t, 3)*pStart.y + 3*Math.pow(1-t, 2)*t*c.cpY + 3*(1-t)*t*t*c.cp2Y + t*t*t*pEnd.y;
                                                } else if (c.type === 'contour-tool' && c.pts && c.pts.length > 1) {
                            const exactIdx = t * (c.pts.length - 1);
                            const idx0 = Math.floor(exactIdx);
                            const idx1 = Math.min(c.pts.length - 1, idx0 + 1);
                            const frac = exactIdx - idx0;
                            cx = c.pts[idx0].x + (c.pts[idx1].x - c.pts[idx0].x) * frac;
                            cy = c.pts[idx0].y + (c.pts[idx1].y - c.pts[idx0].y) * frac;
                        }

                        tplPoints.push({ x: cx, y: cy });
                    }
                } else { tplPoints.push({ x: ptCurr.x, y: ptCurr.y }); }
            }
        }
        const center = getPolygonCenter(tplPoints);
        tplPoints = tplPoints.map(pt => ({ x: pt.x - center.x, y: pt.y - center.y }));
        const mirrorOXChecked = document.getElementById('pattern-mirror-ox').checked;
        const mirrorOYChecked = document.getElementById('pattern-mirror-oy').checked;
        if (mirrorOXChecked) tplPoints = tplPoints.map(pt => ({ x: pt.x, y: -pt.y }));
        if (mirrorOYChecked) tplPoints = tplPoints.map(pt => ({ x: -pt.x, y: pt.y }));

        let clockSum = 0;
        for (let i = 0; i < tplPoints.length; i++) {
            let p1 = tplPoints[i]; let p2 = tplPoints[(i + 1) % tplPoints.length];
            clockSum += (p2.x - p1.x) * (p2.y + p1.y);
        }
        if (clockSum > 0) tplPoints.reverse();

        const newTemplate = {
            id: 'tpl_' + Date.now(),
            name: name,
            product: product,
            sizes: sizes,
            material: material,
            points: tplPoints,
            count: count,
            seamAllowance: seamAllowance,
            grainAngle: grainAngle,
            darts: [],
            pivotCenter: center
        };
        patternTemplates.push(newTemplate);
        for (let cIdx = 0; cIdx < count; cIdx++) {
            patternInstances.push({
                id: 'inst_' + Date.now() + '_' + cIdx,
                templateId: newTemplate.id,
                x: center.x + cIdx * 35,
                y: center.y + cIdx * 35,
                rotation: 0,
                isLayoutClone: false
            });
        }

        if (hasDartsChecked) {
            dartCreationActive = true; activeTemplateForDart = newTemplate; selectedCreationPoints = [];
            if (btn) btn.classList.add('btn-purple-active');
            currentStatusLog = `Базовое лекало создано! Теперь кликайте по узлам чертежа, чтобы обвести контур ВЫТАЧКИ.`;
            patternCreationActive = false; document.getElementById('pattern-has-darts').checked = false; draw(); return;
        }
        currentStatusLog = `Лекало "${name}" сохранено!`;
    }
    patternCreationActive = false; if (btn) btn.classList.remove('btn-purple-active'); selectedCreationPoints = [];
    document.getElementById('pattern-has-darts').checked = false; draw();
}
// Список отрезков внутреннего контура (вытачки), отмеченных двойным кликом для продления до края припуска
let dartExtendSegments = [];

canvas.addEventListener('dblclick', (e) => {
    if (currentWorkScreen !== 'design' || typeof dartCreationActive === 'undefined' || !dartCreationActive) return;

    const rect = canvas.getBoundingClientRect();
    const mouseX = (e.clientX - rect.left - cameraOffset.x) / zoom;
    const mouseY = (e.clientY - rect.top - cameraOffset.y) / zoom;
    const tolerance = 12 / zoom;

    const distToSeg = (px, py, x1, y1, x2, y2) => {
        const dx = x2 - x1, dy = y2 - y1, l2 = dx * dx + dy * dy;
        if (l2 === 0) return Math.hypot(px - x1, py - y1);
        let t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / l2));
        return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
    };

    let foundSeg = null;

    // 1. Проверяем кривые и линии из массива curves
    for (let c of curves) {
        const segs = getLineSegments(c);
        if (!segs) continue;
        for (let s of segs) {
            if (distToSeg(mouseX, mouseY, s.x1, s.y1, s.x2, s.y2) < tolerance) {
                foundSeg = { start: c.start, end: c.end };
                break;
            }
        }
        if (foundSeg) break;
    }

    // 2. Проверяем основные линии между parentName и point
    if (!foundSeg) {
        for (let pt of points) {
            if (pt.connect && pt.parentName) {
                const parent = points.find(p => p.name === pt.parentName);
                if (parent && distToSeg(mouseX, mouseY, parent.x, parent.y, pt.x, pt.y) < tolerance) {
                    foundSeg = { start: parent.name, end: pt.name };
                    break;
                }
            }
        }
    }

    if (foundSeg) {
        const existIdx = dartExtendSegments.findIndex(seg =>
            (seg.start === foundSeg.start && seg.end === foundSeg.end) ||
            (seg.start === foundSeg.end && seg.end === foundSeg.start)
        );
        if (existIdx !== -1) {
            dartExtendSegments.splice(existIdx, 1);
            currentStatusLog = `Продление до припуска снято с участка ${foundSeg.start}–${foundSeg.end}.`;
        } else {
            dartExtendSegments.push(foundSeg);
            currentStatusLog = `Участок ${foundSeg.start}–${foundSeg.end} отмечен: смежные стороны вытачки продлятся до края припуска!`;
        }
        draw();
    }
});

function finalizeDartCreation() {
    if (!dartCreationActive || !activeTemplateForDart || selectedCreationPoints.length < 3) {
        dartCreationActive = false; activeTemplateForDart = null; selectedCreationPoints = [];
        dartExtendSegments = [];
        document.getElementById('btn-create-pattern').classList.remove('btn-purple-active'); draw(); return;
    }
    const center = activeTemplateForDart.pivotCenter;
    let dartPoints = [];

    for (let i = 0; i < selectedCreationPoints.length; i++) {
        const currName = selectedCreationPoints[i]; const nextName = selectedCreationPoints[(i + 1) % selectedCreationPoints.length];
        const ptCurr = points.find(p => p.name === currName); const ptNext = points.find(p => p.name === nextName);
        if (ptCurr && ptNext) {
            const c = curves.find(curve => (curve.start === currName && curve.end === nextName) || (curve.start === nextName && curve.end === currName));
            if (c && c.type !== 'line') {
                let steps = 30; let isDirect = (c.start === currName);
                for (let k = 0; k < steps; k++) {
                    const t = isDirect ? (k / steps) : (1 - k / steps); let cx, cy;
                    if (c.type === 'arc') {
                        const dx = (isDirect ? ptNext.x : ptCurr.x) - (isDirect ? ptCurr.x : ptNext.x);
                        const dy = (isDirect ? ptNext.y : ptCurr.y) - (isDirect ? ptCurr.y : ptNext.y);
                        const perpX = -dy; const perpY = dx;
                        if (c.shapeType === 's-shape') {
                            const peakT = c.fishPeak / 100;
                            const factor = t < peakT ? Math.sin((t / peakT) * Math.PI) : -Math.sin(((t - peakT) / (1 - peakT)) * Math.PI);
                            cx = (isDirect ? ptCurr.x : ptNext.x) + dx * t + perpX * (c.fishDeflection / PIXELS_PER_CM) * factor;
                            cy = (isDirect ? ptCurr.y : ptNext.y) + dy * t + perpY * (c.fishDeflection / PIXELS_PER_CM) * factor;
                        } else {
                            cx = (isDirect ? ptCurr.x : ptNext.x) + dx * t + perpX * (c.fishDeflection / PIXELS_PER_CM) * Math.sin(t * Math.PI);
                            cy = (isDirect ? ptCurr.y : ptNext.y) + dy * t + perpY * (c.fishDeflection / PIXELS_PER_CM) * Math.sin(t * Math.PI);
                        }
                    } else if (c.type === 'bezier') {
                        let pS = isDirect ? ptCurr : ptNext; let pE = isDirect ? ptNext : ptCurr;
                        cx = Math.pow(1-t, 3)*pS.x + 3*Math.pow(1-t, 2)*t*c.cpX + 3*(1-t)*t*t*c.cp2X + t*t*t*pE.x;
                        cy = Math.pow(1-t, 3)*pS.y + 3*Math.pow(1-t, 2)*t*c.cpY + 3*(1-t)*t*t*c.cp2Y + t*t*t*pE.y;
                    } else if (c.type === 'contour-tool' && c.pts && c.pts.length > 1) {
                        let idx = Math.floor(t * (c.pts.length - 1)); cx = c.pts[idx].x; cy = c.pts[idx].y;
                    }
                    dartPoints.push({ x: cx, y: cy });
                }
            } else { dartPoints.push({ x: ptCurr.x, y: ptCurr.y }); }
        }
    }
    dartPoints = dartPoints.filter((pt, idx, self) => idx === 0 || Math.hypot(pt.x - self[idx-1].x, pt.y - self[idx-1].y) > 0.1);
    const localDartPoly = dartPoints.map(pt => ({ x: pt.x - center.x, y: pt.y - center.y }));

    // Собираем локальные координаты концов тех сторон, которые пользователь отметил двойным кликом для продления до припуска
    const extendEndpoints = [];
    dartExtendSegments.forEach(seg => {
        const p1 = points.find(p => p.name === seg.start);
        const p2 = points.find(p => p.name === seg.end);
        if (p1 && p2) {
            extendEndpoints.push({
                p1: { x: p1.x - center.x, y: p1.y - center.y },
                p2: { x: p2.x - center.x, y: p2.y - center.y }
            });
        }
    });

    activeTemplateForDart.darts.push({
        poly: localDartPoly,
        extendEndpoints: extendEndpoints
    });

    currentStatusLog = `Внутренний контур интегрирован в лекало "${activeTemplateForDart.name}"${extendEndpoints.length > 0 ? ' (с выходом сторон на припуск)' : ''}!`;
    dartCreationActive = false; activeTemplateForDart = null; selectedCreationPoints = [];
    dartExtendSegments = [];
    document.getElementById('btn-create-pattern').classList.remove('btn-purple-active'); draw();
}


function openEditPatternParamsModal() {
    if (!selectedPatternInstance) { currentStatusLog = "Сначала выберите деталь кликом мыши!"; draw(); return; }
    const tpl = patternTemplates.find(t => t.id === selectedPatternInstance.templateId); if (!tpl) return;
    document.getElementById('pattern-meta-name').value = tpl.name || "";
    if (document.getElementById('pattern-meta-product')) document.getElementById('pattern-meta-product').value = tpl.product || "";
    if (document.getElementById('pattern-meta-sizes')) document.getElementById('pattern-meta-sizes').value = tpl.sizes || "";
    if (document.getElementById('pattern-meta-material')) document.getElementById('pattern-meta-material').value = tpl.material || "";
    document.getElementById('pattern-meta-count').value = tpl.count;
    document.getElementById('pattern-seam-allowance').value = tpl.seamAllowance;
    document.getElementById('pattern-grain-angle').value = tpl.grainAngle;
    const confirmBtn = document.querySelector('#pattern-params-overlay .btn-confirm');
    const originalClick = confirmBtn.getAttribute('onclick');
    confirmBtn.setAttribute('onclick', 'saveEditedPatternParams();');
    document.getElementById('pattern-params-overlay').style.display = 'flex';
    window.editPatternModalCleanup = () => { confirmBtn.setAttribute('onclick', originalClick); };
}

function saveEditedPatternParams() {
    if (!selectedPatternInstance) return;
    const tpl = patternTemplates.find(t => t.id === selectedPatternInstance.templateId);
    if (tpl) {
        tpl.name = document.getElementById('pattern-meta-name').value || tpl.name;
        if (document.getElementById('pattern-meta-product')) tpl.product = document.getElementById('pattern-meta-product').value.trim();
        if (document.getElementById('pattern-meta-sizes')) tpl.sizes = document.getElementById('pattern-meta-sizes').value.trim();
        if (document.getElementById('pattern-meta-material')) tpl.material = document.getElementById('pattern-meta-material').value.trim();
        tpl.count = parseInt(document.getElementById('pattern-meta-count').value) || 1;
        tpl.seamAllowance = parseFloat(document.getElementById('pattern-seam-allowance').value) || 0;
        const editGrainInput = parseFloat(document.getElementById('pattern-grain-angle').value);
        tpl.grainAngle = isNaN(editGrainInput) ? 90 : editGrainInput;
        currentStatusLog = `Параметры лекала "${tpl.name}" успешно обновлены.`;
    }
    document.getElementById('pattern-params-overlay').style.display = 'none';
    if (typeof window.editPatternModalCleanup === 'function') window.editPatternModalCleanup();
    draw();
}



function deleteSelectedPatternInstance() {
    if (!selectedPatternInstance) { currentStatusLog = "Сначала выберите деталь кликом мыши!"; draw(); return; }
    const targetTemplateId = selectedPatternInstance.templateId;
    patternInstances = patternInstances.filter(inst => inst.templateId !== targetTemplateId);
    layoutInstances = layoutInstances.filter(inst => inst.templateId !== targetTemplateId);
    patternTemplates = patternTemplates.filter(tpl => tpl.id !== targetTemplateId);
    selectedPatternInstance = null;
    currentStatusLog = "Лекало полностью и безвозвратно удалено из всей системы САПРа.";
    draw();
}

function duplicateSelectedPatternInstance() {
    if (!selectedPatternInstance) { currentStatusLog = "Сначала выберите деталь кликом мыши!"; draw(); return; }
    const originalTpl = patternTemplates.find(t => t.id === selectedPatternInstance.templateId);
    if (!originalTpl) return;

    let baseName = originalTpl.name.replace(/_\d+$/, "");
    let countSiblings = patternTemplates.filter(t => t.name.startsWith(baseName)).length;
    let newName = `${baseName}_${countSiblings}`;

    const newTemplateId = 'tpl_' + Date.now() + '_' + Math.floor(Math.random() * 1000);
       const clonedTemplate = {
        id: newTemplateId,
        name: newName,
        product: originalTpl.product || "",
        sizes: originalTpl.sizes || "",
        material: originalTpl.material || "",
        points: originalTpl.points.map(pt => ({ ...pt })),
        count: 1,
        seamAllowance: originalTpl.seamAllowance,
        grainAngle: originalTpl.grainAngle,
                darts: originalTpl.darts ? originalTpl.darts.map(dartItem => {
            if (Array.isArray(dartItem)) return dartItem.map(pt => ({ ...pt }));
            return {
                poly: dartItem.poly.map(pt => ({ ...pt })),
                extendEndpoints: (dartItem.extendEndpoints || []).map(ep => ({ p1: { ...ep.p1 }, p2: { ...ep.p2 } }))
            };
        }) : [],

        pivotCenter: { ...originalTpl.pivotCenter },
        requirePhysicalMirrorPair: originalTpl.requirePhysicalMirrorPair || false
    };

    patternTemplates.push(clonedTemplate);

    const newInstance = {
        id: 'inst_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
        templateId: newTemplateId,
        x: selectedPatternInstance.x + 40,
        y: selectedPatternInstance.y + 40,
        rotation: selectedPatternInstance.rotation,
        isMirrored: selectedPatternInstance.isMirrored || false,
        isLayoutClone: false
    };
    patternInstances.push(newInstance);
    selectedPatternInstance = newInstance;
    currentStatusLog = `Создано независимое лекало "${newName}" как копия оригинала!`;
    draw();
}

// ==========================================
// МОДАЛКИ ТОЧЕК, МЫШЬ И КЛАВИАТУРА
// ==========================================

function openPointModal(clickX, clickY, isCtrlPressed) {
    const modal = document.getElementById('modal-overlay');
    const defaultName = 'A' + points.length;
    document.getElementById('node-name').value = defaultName;
    document.getElementById('node-unit').value = "cm";
    lastUnit = "cm";
    const connectCb = document.getElementById('node-connect');
    connectCb.checked = points.length === 0 ? false : !isCtrlPressed;
    toggleConnectInputs();
    const basePoint = fixedParentPoint || points[points.length - 1];
    let distance = 0;
    let angle = 0;
    if (points.length > 0) {
        const pxDist = Math.hypot(clickX - basePoint.x, clickY - basePoint.y);
        distance = pxToUnits(pxDist, "cm");
        angle = calculateSewingAngle(basePoint.x, basePoint.y, clickX, clickY);
    }
    document.getElementById('node-dist').value = distance.toFixed(2);
    document.getElementById('node-angle').value = angle;
    pendingPointData = { rawX: clickX, rawY: clickY };
    modal.style.display = 'flex';
    const curveSection = document.getElementById('curve-settings-block');
    if (curveSection) curveSection.style.display = curveMode === 'arc' ? 'flex' : 'none';
    setTimeout(() => {
        if (connectCb.checked) {
            document.getElementById('node-dist').focus();
            document.getElementById('node-dist').select();
        } else {
            document.getElementById('node-name').focus();
            document.getElementById('node-name').select();
        }
    }, 50);
}

function closeModal(isConfirm) {
    const modal = document.getElementById('modal-overlay');
    modal.style.display = 'none';
    document.getElementById('node-name').disabled = false;
    if (isConfirm && pendingPointData) {
        const name = document.getElementById('node-name').value;
        const unit = document.getElementById('node-unit').value;
               
const isConnected = document.getElementById('node-connect').checked;
                const rawDistStr = document.getElementById('node-dist').value;
        const rawAngleStr = document.getElementById('node-angle').value;
        const parsedDist = evaluateCadFormula(rawDistStr, 'dist', unit);
        const parsedAngle = evaluateCadFormula(rawAngleStr, 'angle', unit);

        if (isConnected && (isNaN(parsedDist) || isNaN(parsedAngle))) {
            pendingPointData = null;
            window.shiftBridgeTarget = null;
            currentStatusLog = "Ошибка в формуле — точка не построена.";
            draw();
            return;
        }
        const distValue = isNaN(parsedDist) ? 0 : parsedDist;
        const angleValue = isNaN(parsedAngle) ? 0 : parsedAngle;


        let finalX = pendingPointData.rawX;
        let finalY = pendingPointData.rawY;
        const basePoint = fixedParentPoint || points[points.length - 1];
        let activeNodeName = name;
        if (window.shiftBridgeTarget) {
            finalX = window.shiftBridgeTarget.x;
            finalY = window.shiftBridgeTarget.y;
            activeNodeName = window.shiftBridgeTarget.name;
            if (isConnected && basePoint) {
                const linkExists = curves.some(c => (c.start === basePoint.name && c.end === activeNodeName) || (c.start === activeNodeName && c.end === basePoint.name));
                if (!linkExists) {
                    if (curveMode === 'none') {
                        curves.push({ type: 'line', start: basePoint.name, end: activeNodeName });
                    } else if (curveMode === 'arc') {
                        let defVal = parseFloat(document.getElementById('curve-deflection').value);
                        if (isNaN(defVal)) defVal = 2.0;
                        if (defVal >= 0 && pendingPointData) {
                            const sideSign = (pendingPointData.rawX - basePoint.x) * (pendingPointData.rawY - basePoint.y) < 0 ? -1 : 1;
                            if (sideSign < 0) defVal = -defVal;
                        }
                        const peakVal = parseFloat(document.getElementById('curve-peak').value) || 50;
                        const shapeType = document.getElementById('curve-type-select').value;
                        curves.push({ type: 'arc', start: basePoint.name, end: activeNodeName, cpX: (basePoint.x + finalX) / 2, cpY: (basePoint.y + finalY) / 2 - (defVal * PIXELS_PER_CM / 5), shapeType: shapeType, fishDeflection: defVal, fishPeak: peakVal });
                    } else if (curveMode === 'bezier') {
                        curves.push({ type: 'bezier', start: basePoint.name, end: activeNodeName, cpX: basePoint.x + (finalX - basePoint.x) * 0.3, cpY: basePoint.y - 40, cp2X: basePoint.x + (finalX - basePoint.x) * 0.7, cp2Y: finalY + 40 });
                    }
                }
            }
                } else {
            if (points.length > 0 && isConnected) {
                const pxDist = unitsToPx(distValue, unit);
                const angleRad = angleValue * (Math.PI / 180);
                finalX = basePoint.x + pxDist * Math.cos(angleRad);
                finalY = basePoint.y - pxDist * Math.sin(angleRad);
            }

            // Вычисляем вектор смещения шага (dx, dy) относительно опорной точки
            const stepDx = basePoint ? (finalX - basePoint.x) : 0;
            const stepDy = basePoint ? (finalY - basePoint.y) : 0;

            const newPoint = { x: finalX, y: finalY, name: name, connect: isConnected, parentName: basePoint ? basePoint.name : null };
            points.push(newPoint);
            fixedParentPoint = newPoint;

            let defVal = parseFloat(document.getElementById('curve-deflection').value);
            if (isNaN(defVal)) defVal = 2.0;
            if (defVal >= 0 && pendingPointData && basePoint) {
                const sideSign = (pendingPointData.rawX - basePoint.x) * (pendingPointData.rawY - basePoint.y) < 0 ? -1 : 1;
                if (sideSign < 0) defVal = -defVal;
            }
            const peakVal = parseFloat(document.getElementById('curve-peak').value) || 50;
            const shapeType = document.getElementById('curve-type-select').value;

            if (isConnected && curveMode !== 'none' && basePoint) {
                if (curveMode === 'arc') {
                    curves.push({ type: 'arc', start: basePoint.name, end: activeNodeName, cpX: (basePoint.x + finalX) / 2, cpY: (basePoint.y + finalY) / 2 - (defVal * PIXELS_PER_CM / 5), shapeType: shapeType, fishDeflection: defVal, fishPeak: peakVal });
                } else if (curveMode === 'bezier') {
                    curves.push({ type: 'bezier', start: basePoint.name, end: activeNodeName, cpX: basePoint.x + (finalX - basePoint.x) * 0.3, cpY: basePoint.y - 40, cp2X: basePoint.x + (finalX - basePoint.x) * 0.7, cp2Y: finalY + 40 });
                }
            }

            // ЭТАП 2 «ПАРАЛЛЕЛЬНОГО ПОСТРОЕНИЯ»: синхронно строим такой же отрезок/кривую от всех остальных базовых точек
            if (typeof parallelBuildMode !== 'undefined' && parallelBuildMode && parallelBuildPhase === 'build' && parallelActiveNodeNames.length > 0) {
                const nextActiveNames = [];
                parallelActiveNodeNames.forEach(branchNodeName => {
                    // Для первой (опорной) ветки точка newPoint уже построена выше
                    if (basePoint && branchNodeName === basePoint.name) {
                        nextActiveNames.push(newPoint.name);
                        return;
                    }
                    const branchParent = points.find(p => p.name === branchNodeName);
                    if (!branchParent) return;

                    const cloneName = 'A' + points.length;
                    const cloneX = branchParent.x + stepDx;
                    const cloneY = branchParent.y + stepDy;
                    const clonePt = {
                        x: cloneX,
                        y: cloneY,
                        name: cloneName,
                        connect: isConnected,
                        parentName: branchParent.name
                    };
                    points.push(clonePt);
                    nextActiveNames.push(cloneName);

                    if (isConnected && curveMode !== 'none') {
                        if (curveMode === 'arc') {
                            curves.push({
                                type: 'arc',
                                start: branchParent.name,
                                end: cloneName,
                                cpX: (branchParent.x + cloneX) / 2,
                                cpY: (branchParent.y + cloneY) / 2 - (defVal * PIXELS_PER_CM / 5),
                                shapeType: shapeType,
                                fishDeflection: defVal,
                                fishPeak: peakVal
                            });
                        } else if (curveMode === 'bezier') {
                            curves.push({
                                type: 'bezier',
                                start: branchParent.name,
                                end: cloneName,
                                cpX: branchParent.x + stepDx * 0.3,
                                cpY: branchParent.y - 40,
                                cp2X: branchParent.x + stepDx * 0.7,
                                cp2Y: cloneY + 40
                            });
                        }
                    }
                });
                parallelActiveNodeNames = nextActiveNames;
                updateParallelBuildUI();
            }
        }

        if (window.shiftBridgeTarget) fixedParentPoint = window.shiftBridgeTarget;
        currentStatusLog = "Установлена связь с точкой " + activeNodeName;
    }
    pendingPointData = null;
    window.shiftBridgeTarget = null;
    if (typeof intersectionToolActive !== 'undefined' && intersectionToolActive) {
        document.getElementById('intersection-modal-overlay').style.display = 'flex';
    }
    draw();
}

function resolveNodeDeletion(action) {
    document.getElementById('delete-node-overlay').style.display = 'none';
    if (action === 'cancel' || nodePendingDeleteIndex === null) {
        nodePendingDeleteIndex = null;
        draw();
        return;
    }
    const ptToDelete = points[nodePendingDeleteIndex];
    const parent = points.find(p => p.name === ptToDelete.parentName);
    const child = points.find(p => p.parentName === ptToDelete.name);
    points = points.filter((_, idx) => idx !== nodePendingDeleteIndex);
    curves = curves.filter(c => c.start !== ptToDelete.name && c.end !== ptToDelete.name);
    circles = circles.filter(circle => circle.nodeName !== ptToDelete.name);
    if (child) {
        if (action === 'reconnect' && parent) {
            child.parentName = parent.name;
            child.connect = true;
            currentStatusLog = "Соседи пересоединены.";
        } else {
            child.connect = false;
            currentStatusLog = "Контур разорван.";
        }
    }
    nodePendingDeleteIndex = null;
    hoveredPointForDelete = null;
    draw();
}

document.querySelectorAll('.drag-panel').forEach(panel => {
    const header = panel.querySelector('.panel-header');
    let isDragging = false;
    let sx, sy;
    header.addEventListener('mousedown', (e) => {
        isDragging = true;
        sx = e.clientX - panel.offsetLeft;
        sy = e.clientY - panel.offsetTop;
        panel.style.zIndex = 100;
    });
    window.addEventListener('mousemove', (e) => {
        if (isDragging) {
            panel.style.left = (e.clientX - sx) + 'px';
            panel.style.top = (e.clientY - sy) + 'px';
        }
    });
    window.addEventListener('mouseup', () => { isDragging = false; });
});

pCanvas.addEventListener('mousedown', (e) => {
    const rect = pCanvas.getBoundingClientRect();
    const pMouseX = e.clientX - rect.left;
    const clickRatio = Math.max(0, Math.min(1.0, (pMouseX - 30) / 180));
    let currentPct = Math.round(clickRatio * 100);
    let startInput = document.getElementById('contour-start-pct');
    let endInput = document.getElementById('contour-end-pct');
    if (Math.abs(currentPct - parseInt(startInput.value)) < Math.abs(currentPct - parseInt(endInput.value))) {
        startInput.value = currentPct;
    } else {
        endInput.value = currentPct;
    }
    updateContourInputs();
});

canvas.addEventListener('mousedown', (e) => {
    const rect = canvas.getBoundingClientRect();
    const mouseX = (e.clientX - rect.left - cameraOffset.x) / zoom;
    const mouseY = (e.clientY - rect.top - cameraOffset.y) / zoom;

    if (typeof intersectionToolActive !== 'undefined' && intersectionToolActive && e.button === 0) {
        const clickX = mouseX;
        const clickY = mouseY;
        const clickTolerance = 25 / zoom;

        if (typeof circles !== 'undefined') {
            for (let i = 0; i < circles.length; i++) {
                const center = points.find(p => p.name === circles[i].nodeName);
                if (center) {
                    const rPx = circles[i].radius * PIXELS_PER_CM;
                    const distToCenter = Math.hypot(clickX - center.x, clickY - center.y);
                    if (Math.abs(distToCenter - rPx) < clickTolerance) {
                        openIntersectionMenu({ type: 'circle', name: circles[i].name, nodeName: circles[i].nodeName, radius: circles[i].radius, index: i });
                        return;
                    }
                }
            }
        }

        let foundElement = null;
        if (typeof curves !== 'undefined') {
            for (let i = 0; i < curves.length; i++) {
                let dummy = { type: curves[i].type === 'line' ? 'line' : 'curve', start: curves[i].start, end: curves[i].end, curveRef: curves[i], index: i };
                let segs = getLineSegments(dummy);
                if (!segs) continue;
                for (let j = 0; j < segs.length; j++) {
                    const s = segs[j];
                    const segmentLengthSq = (s.x2 - s.x1) ** 2 + (s.y2 - s.y1) ** 2;
                    if (segmentLengthSq === 0) continue;
                    let t = ((clickX - s.x1) * (s.x2 - s.x1) + (clickY - s.y1) * (s.y2 - s.y1)) / segmentLengthSq;
                    t = Math.max(0, Math.min(1, t));
                    const closestX = s.x1 + t * (s.x2 - s.x1);
                    const closestY = s.y1 + t * (s.y2 - s.y1);
                    if (Math.hypot(clickX - closestX, clickY - closestY) < clickTolerance) {
                        foundElement = dummy;
                        break;
                    }
                }
                if (foundElement) break;
            }
        }

        if (!foundElement) {
            for (let i = 0; i < points.length; i++) {
                const pt = points[i];
                if (pt.connect && pt.parentName) {
                    const parent = points.find(p => p.name === pt.parentName);
                    if (!parent) continue;
                    const segmentLengthSq = (pt.x - parent.x) ** 2 + (pt.y - parent.y) ** 2;
                    if (segmentLengthSq === 0) continue;
                    let t = ((clickX - parent.x) * (pt.x - parent.x) + (clickY - parent.y) * (pt.y - parent.y)) / segmentLengthSq;
                    t = Math.max(0, Math.min(1, t));
                    const closestX = parent.x + t * (pt.x - parent.x);
                    const closestY = parent.y + t * (pt.y - parent.y);
                    if (Math.hypot(clickX - closestX, clickY - closestY) < clickTolerance) {
                        foundElement = { type: 'line', start: parent.name, end: pt.name };
                        break;
                    }
                }
            }
        }

        if (foundElement) {
            openIntersectionMenu(foundElement);
            return;
        }
        return;
    }

    if (e.button === 0 && typeof selectLinesMode !== 'undefined' && selectLinesMode) {
        if (moveSubpathActive) {
            const selectedPoints = getUniquePointsInSelection();
            let clickedPointOnSubpath = null;
            for (let p of selectedPoints) {
                if (Math.hypot(mouseX - p.x, mouseY - p.y) < (20 / zoom)) {
                    clickedPointOnSubpath = p;
                    break;
                }
            }
            if (clickedPointOnSubpath) {
                isDraggingSubpath = true;
                subpathDragStartMouse = { x: mouseX, y: mouseY };
                currentStatusLog = "Перетаскивайте участок. Отпустите мышь для фиксации.";
                e.preventDefault();
                return;
            }
        } else {
            let clickedLine = null;
            const tolerance = 10 / zoom;

            function distanceToSegment(px, py, x1, y1, x2, y2) {
                const dx = x2 - x1;
                const dy = y2 - y1;
                const lenSq = dx * dx + dy * dy;
                if (lenSq === 0) return Math.hypot(px - x1, py - y1);
                let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
                t = Math.max(0, Math.min(1, t));
                return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
            }

            let clickedCircleIdx = null;
            if (typeof circles !== 'undefined') {
                for (let idx = 0; idx < circles.length; idx++) {
                    const centerNode = points.find(p => p.name === circles[idx].nodeName);
                    if (centerNode) {
                        const radiusPx = circles[idx].radius * PIXELS_PER_CM;
                        const distToCenter = Math.hypot(mouseX - centerNode.x, mouseY - centerNode.y);
                        if (Math.abs(distToCenter - radiusPx) < tolerance) {
                            clickedCircleIdx = idx;
                            break;
                        }
                    }
                }
            }
            if (clickedCircleIdx !== null) {
                const existingCircleIdx = selectedDesignLines.findIndex(l => l.isCircle && l.circleIndex === clickedCircleIdx);
                if (existingCircleIdx !== -1) {
                    selectedDesignLines.splice(existingCircleIdx, 1);
                    currentStatusLog = `Выделение снято с окружности "${circles[clickedCircleIdx].name}"`;
                } else {
                    selectedDesignLines.push({ isCircle: true, circleIndex: clickedCircleIdx, start: circles[clickedCircleIdx].nodeName, end: circles[clickedCircleIdx].nodeName });
                    currentStatusLog = `Выделена окружность "${circles[clickedCircleIdx].name}"`;
                }
                const subpathWin = document.getElementById('selection-control-window');
                if (subpathWin) subpathWin.style.display = selectedDesignLines.length > 0 ? 'flex' : 'none';
                draw();
                return;
            }

            for (let c of curves) {
                const pStart = points.find(p => p.name === c.start);
                const pEnd = points.find(p => p.name === c.end);
                if (!pStart || !pEnd) continue;
                let isHit = false;
                if (c.type === 'line') {
                    if (distanceToSegment(mouseX, mouseY, pStart.x, pStart.y, pEnd.x, pEnd.y) < tolerance) isHit = true;
                } else if (c.type === 'contour-tool' && c.pts && c.pts.length > 1) {
                    for (let k = 1; k < c.pts.length; k++) {
                        if (distanceToSegment(mouseX, mouseY, c.pts[k - 1].x, c.pts[k - 1].y, c.pts[k].x, c.pts[k].y) < tolerance) {
                            isHit = true;
                            break;
                        }
                    }
                } else if (c.type === 'arc') {
                    let lastX = pStart.x, lastY = pStart.y;
                    const steps = 30;
                    const dx = pEnd.x - pStart.x, dy = pEnd.y - pStart.y;
                    const perpX = -dy, perpY = dx;
                    for (let k = 1; k <= steps; k++) {
                        const t = k / steps;
                        let cx, cy;
                        if (c.shapeType === 's-shape') {
                            const peakT = c.fishPeak / 100;
                            const factor = t < peakT ? Math.sin((t / peakT) * Math.PI) : -Math.sin(((t - peakT) / (1 - peakT)) * Math.PI);
                            cx = pStart.x + dx * t + perpX * (c.fishDeflection / PIXELS_PER_CM) * factor;
                            cy = pStart.y + dy * t + perpY * (c.fishDeflection / PIXELS_PER_CM) * factor;
                        } else {
                            cx = pStart.x + dx * t + perpX * (c.fishDeflection / PIXELS_PER_CM) * Math.sin(t * Math.PI);
                            cy = pStart.y + dy * t + perpY * (c.fishDeflection / PIXELS_PER_CM) * Math.sin(t * Math.PI);
                        }
                        if (distanceToSegment(mouseX, mouseY, lastX, lastY, cx, cy) < tolerance) {
                            isHit = true;
                            break;
                        }
                        lastX = cx;
                        lastY = cy;
                    }
                } else if (c.type === 'bezier') {
                    let lastX = pStart.x, lastY = pStart.y;
                    const steps = 30;
                    for (let k = 1; k <= steps; k++) {
                        const t = k / steps;
                        const cx = Math.pow(1 - t, 3) * pStart.x + 3 * Math.pow(1 - t, 2) * t * c.cpX + 3 * (1 - t) * t * t * c.cp2X + t * t * t * pEnd.x;
                        const cy = Math.pow(1 - t, 3) * pStart.y + 3 * Math.pow(1 - t, 2) * t * c.cpY + 3 * (1 - t) * t * t * c.cp2Y + t * t * t * pEnd.y;
                        if (distanceToSegment(mouseX, mouseY, lastX, lastY, cx, cy) < tolerance) {
                            isHit = true;
                            break;
                        }
                        lastX = cx;
                        lastY = cy;
                    }
                }
                if (isHit) {
                    clickedLine = { start: c.start, end: c.end };
                    break;
                }
            }

            if (!clickedLine) {
                for (let i = 0; i < points.length; i++) {
                    const pt = points[i];
                    if (pt.connect && pt.parentName) {
                        const parent = points.find(p => p.name === pt.parentName);
                        if (!parent) continue;
                        if (distanceToSegment(mouseX, mouseY, parent.x, parent.y, pt.x, pt.y) < tolerance) {
                            clickedLine = { start: parent.name, end: pt.name };
                            break;
                        }
                    }
                }
            }

            if (clickedLine) {
                const existingIdx = selectedDesignLines.findIndex(l =>
                    (l.start === clickedLine.start && l.end === clickedLine.end) ||
                    (l.start === clickedLine.end && l.end === clickedLine.start)
                );
                if (existingIdx !== -1) {
                    selectedDesignLines.splice(existingIdx, 1);
                    currentStatusLog = `Выделение снято с линии ${clickedLine.start}-${clickedLine.end}`;
                } else {
                    selectedDesignLines.push(clickedLine);
                    currentStatusLog = `Выделена линия ${clickedLine.start}-${clickedLine.end}`;
                }
                const subpathWin = document.getElementById('selection-control-window');
                if (subpathWin) subpathWin.style.display = selectedDesignLines.length > 0 ? 'flex' : 'none';
                draw();
                return;
            }
        }
    }

       if (currentWorkScreen === 'design' && tracingActiveKey !== "none" && e.button === 0 && !window.tracingIsLocked) {
        const tX = tracingOffsetCm.x * PIXELS_PER_CM;
        const tY = tracingOffsetCm.y * PIXELS_PER_CM;
        window.isDraggingTracing = false;
        window.isRotatingTracing = false;

        if (Math.hypot(tX - mouseX, tY - mouseY) < (16 / zoom)) {
            window.isRotatingTracing = true;
            window.tracingAngleStart = Math.atan2(mouseY - tY, mouseX - tX) * (180 / Math.PI) - tracingAngleDeg;
            e.preventDefault();
            return;
        }

        if (tracingImageObj && tracingImageObj.width > 0 && tracingImageObj.height > 0) {
            const dx = mouseX - tX;
            const dy = mouseY - tY;
            const rad = -(tracingAngleDeg * Math.PI) / 180;
            const localX = dx * Math.cos(rad) - dy * Math.sin(rad);
            const localY = dx * Math.sin(rad) + dy * Math.cos(rad);

            const halfW = (tracingImageObj.width * tracingScale) / 2;
            const halfH = (tracingImageObj.height * tracingScale) / 2;

            if (Math.abs(localX) <= halfW && Math.abs(localY) <= halfH) {
                window.isDraggingTracing = true;
                window.tracingDragStart = {
                    x: e.clientX - (tracingOffsetCm.x * PIXELS_PER_CM),
                    y: e.clientY - (tracingOffsetCm.y * PIXELS_PER_CM)
                };
                e.preventDefault();
                return;
            }
        }
    }

    if (currentWorkScreen === 'design' && tracingActiveKey !== "none" && !window.tracingIsLocked) {
        if (!window.isDraggingTracing && !window.isRotatingTracing) {
            isPanning = true;
            panStart.x = e.clientX - cameraOffset.x;
            panStart.y = e.clientY - cameraOffset.y;
            return;
        }
    }

    if (currentWorkScreen === 'patterns' || currentWorkScreen === 'layout') {
        if (e.button === 0) {
            let clickedInst = null;
            const activeArray = (currentWorkScreen === 'layout') ? layoutInstances : patternInstances;
            for (let i = activeArray.length - 1; i >= 0; i--) {
                const inst = activeArray[i];
                const tpl = patternTemplates.find(t => t.id === inst.templateId);
                if (tpl) {
                    const currentAngle = (currentWorkScreen === 'layout') ? inst.rotation : (90 - tpl.grainAngle);
                    let dx = mouseX - inst.x;
                    let dy = mouseY - inst.y;
                    let rad = -currentAngle * Math.PI / 180;
                    let rotX = dx * Math.cos(rad) - dy * Math.sin(rad);
                    let rotY = dx * Math.sin(rad) + dy * Math.cos(rad);
                    const localCenter = getPolygonCenter(tpl.points);
                    if (inst.isMirrored) rotY = localCenter.y - (rotY - localCenter.y);
                    const outerPoly = calculatePolygonAllowance(tpl.points, tpl.seamAllowance);
                    let inside = false;
                    for (let m = 0, n = outerPoly.length - 1; m < outerPoly.length; n = m++) {
                        let xi = outerPoly[m].x, yi = outerPoly[m].y;
                        let xj = outerPoly[n].x, yj = outerPoly[n].y;
                        if (((yi > rotY) !== (yj > rotY)) && (rotX < (xj - xi) * (rotY - yi) / (yj - yi) + xi)) inside = !inside;
                    }
                    if (inside) { clickedInst = inst; break; }
                }
            }
            if (clickedInst) {
                selectedPatternInstance = clickedInst;
                isDraggingPatternInstance = true;
                patternDragOffset.x = mouseX - clickedInst.x;
                patternDragOffset.y = mouseY - clickedInst.y;
            } else {
                selectedPatternInstance = null;
            }
        } else if (e.button === 2) {
            isPanning = true;
            panStart.x = e.clientX - cameraOffset.x;
            panStart.y = e.clientY - cameraOffset.y;
        }
        draw();
        return;
    }
        // ЭТАП 1 «ПАРАЛЛЕЛЬНОГО ПОСТРОЕНИЯ»: сбор существующих или создание новых базовых точек
        if (typeof parallelBuildMode !== 'undefined' && parallelBuildMode && parallelBuildPhase === 'select') {
            let clickedNode = points.find(pt => Math.hypot(pt.x - mouseX, pt.y - mouseY) < (15 / zoom));
            if (!clickedNode) {
                const defaultName = 'A' + points.length;
                clickedNode = { x: mouseX, y: mouseY, name: defaultName, connect: false, parentName: null };
                points.push(clickedNode);
                fixedParentPoint = clickedNode;
            }
            const existIdx = parallelActiveNodeNames.indexOf(clickedNode.name);
            if (existIdx !== -1) {
                parallelActiveNodeNames.splice(existIdx, 1);
                currentStatusLog = `Точка ${clickedNode.name} убрана из параллельного построения.`;
            } else {
                parallelActiveNodeNames.push(clickedNode.name);
                currentStatusLog = `Точка ${clickedNode.name} добавлена (${parallelActiveNodeNames.length} шт.).`;
            }
            updateParallelBuildUI();
            draw();
            return;
        }

    if (e.button === 0) {
        if (typeof radiusToolActive !== 'undefined' && radiusToolActive) {
            let clickedNode = points.find(pt => Math.hypot(pt.x - mouseX, pt.y - mouseY) < (15 / zoom));
            if (!clickedNode) {
                const defaultName = 'A' + points.length;
                clickedNode = { x: mouseX, y: mouseY, name: defaultName, connect: false, parentName: null };
                points.push(clickedNode);
                fixedParentPoint = clickedNode;
            }
            pendingCircleNode = clickedNode;
            document.getElementById('modal-circle-name').value = `O_${clickedNode.name}`;
            document.getElementById('circle-modal-overlay').style.display = 'flex';
            setTimeout(() => {
                const radiusInput = document.getElementById('modal-circle-radius');
                if (radiusInput) {
                    radiusInput.focus();
                    radiusInput.select();
                }
            }, 50);
            draw();
            return;
        }

        if (patternCreationActive || (typeof dartCreationActive !== 'undefined' && dartCreationActive)) {
            const targetNode = points.find(pt => Math.hypot(pt.x - mouseX, pt.y - mouseY) < (15 / zoom));
            if (targetNode) {
                if (selectedCreationPoints.length >= 3 && targetNode.name === selectedCreationPoints[0]) {
                    if (typeof dartCreationActive !== 'undefined' && dartCreationActive) finalizeDartCreation();
                    else openPatternParamsModal();
                } else if (!selectedCreationPoints.includes(targetNode.name)) {
                    selectedCreationPoints.push(targetNode.name);
                }
            }
            draw();
            return;
        }

        if (meterToolActive) {
            let clickedNode = points.find(pt => Math.hypot(pt.x - mouseX, pt.y - mouseY) < (15 / zoom));
            if (clickedNode) {
                const lastSelectedName = meterSelectedNodes[meterSelectedNodes.length - 1];
                if (lastSelectedName !== clickedNode.name) {
                    meterSelectedNodes.push(clickedNode.name);
                    if (meterSelectedNodes.length >= 2) {
                        const pPrev = points.find(p => p.name === meterSelectedNodes[meterSelectedNodes.length - 2]);
                        const pCurr = clickedNode;
                        const linkProxy = { parentName: pPrev.name, name: pCurr.name, x: pCurr.x, y: pCurr.y };
                        const segmentLengthCm = getCurveLength(linkProxy) / PIXELS_PER_CM;
                        meterTotalLengthCm += segmentLengthCm;
                        const listContainer = document.getElementById('meter-steps-list');
                        if (listContainer) {
                            if (meterSelectedNodes.length === 2) listContainer.innerHTML = '';
                            const stepRow = document.createElement('div');
                            stepRow.style.cssText = "padding: 4px; background: #fff; border-bottom: 1px solid #eee; display: flex; justify-content: space-between;";
                            stepRow.innerHTML = `<span>[<b>${pPrev.name}→${pCurr.name}</b>]:</span> <span style="font-weight:bold; color:#1976D2;">${segmentLengthCm.toFixed(2)} см</span>`;
                            listContainer.appendChild(stepRow);
                            listContainer.scrollTop = listContainer.scrollHeight;
                        }
                        const totalContainer = document.getElementById('meter-total-sum');
                        if (totalContainer) totalContainer.innerText = `Длина ломаной: ${meterTotalLengthCm.toFixed(2)} см`;
                        currentStatusLog = `Метр: отрезок ${pPrev.name}-${pCurr.name} = ${segmentLengthCm.toFixed(2)} см.`;
                    } else {
                        currentStatusLog = `Метр: выбрана стартовая точка замера ${clickedNode.name}. Кликните следующую.`;
                    }
                }
            }
            draw();
            return;
        }

        if (splitMode) {
            if (hoveredLineForSplit) {
                const p1 = points.find(p => p.name === hoveredLineForSplit.p1);
                const p2 = points.find(p => p.name === hoveredLineForSplit.p2);
                if (p1 && p2) {
                    const dx = currentMousePos.x - p1.x;
                    const dy = currentMousePos.y - p1.y;
                    const distCm = Math.hypot(dx, dy) / PIXELS_PER_CM;
                    openSplitModal(p1, p2, distCm);
                }
            }
            draw();
            return;
        }

        if (deleteMode) {
            if (hoveredPointForDelete) {
                nodePendingDeleteIndex = points.indexOf(hoveredPointForDelete);
                const pt = hoveredPointForDelete;
                const parent = points.find(p => p.name === pt.parentName);
                const child = points.find(p => p.parentName === pt.name);
                if (parent && child) {
                    document.getElementById('delete-node-overlay').style.display = 'flex';
                } else {
                    points = points.filter(p => p.name !== pt.name);
                    curves = curves.filter(c => c.start !== pt.name && c.end !== pt.name);
                    circles = circles.filter(circle => circle.nodeName !== pt.name);
                    points.forEach(p => { if (p.parentName === pt.name) p.parentName = pt.parentName; });
                    hoveredPointForDelete = null;
                }
                     } else if (hoveredLineForDelete) {
             const childPt = points.find(p =>
                 (p.name === hoveredLineForDelete.p2 && p.parentName === hoveredLineForDelete.p1) ||
                 (p.name === hoveredLineForDelete.p1 && p.parentName === hoveredLineForDelete.p2)
             );
             if (childPt) childPt.connect = false;
             curves = curves.filter(c => !(
                 (c.start === hoveredLineForDelete.p1 && c.end === hoveredLineForDelete.p2) ||
                 (c.start === hoveredLineForDelete.p2 && c.end === hoveredLineForDelete.p1)
             ));
             hoveredLineForDelete = null;

            } else if (typeof hoveredCircleForDelete !== 'undefined' && hoveredCircleForDelete !== null) {
                const removedName = circles[hoveredCircleForDelete].name;
                circles = circles.filter((_, idx) => idx !== hoveredCircleForDelete);
                currentStatusLog = `Вспомогательная окружность "${removedName}" успешно стерта.`;
                hoveredCircleForDelete = null;
            }
            draw();
            return;
        }
        if (magneticPenActive) {
            let targetNode = points.find(pt => Math.hypot(pt.x - mouseX, pt.y - mouseY) < (15 / zoom));
            if (!targetNode) {
                targetNode = {
                    x: mouseX,
                    y: mouseY,
                    name: 'A' + points.length,
                    connect: Boolean(magneticPenStartNode),
                    parentName: magneticPenStartNode ? magneticPenStartNode.name : null
                };
                points.push(targetNode);
            } else if (magneticPenStartNode && targetNode.name !== magneticPenStartNode.name && !targetNode.parentName) {
                targetNode.parentName = magneticPenStartNode.name;
                targetNode.connect = true;
            }

            if (!magneticPenStartNode) {
                magneticPenStartNode = targetNode;
                fixedParentPoint = targetNode;
                currentStatusLog = `Старт: ${targetNode.name}. Кликните конечную точку дуги на подложке!`;
            } else if (targetNode.name !== magneticPenStartNode.name) {
                const bezierCurve = traceMagneticPathOnTracingImage(magneticPenStartNode, targetNode);
                curves = curves.filter(c => !(
                    (c.start === magneticPenStartNode.name && c.end === targetNode.name) ||
                    (c.start === targetNode.name && c.end === magneticPenStartNode.name)
                ));
                curves.push(bezierCurve);
                fixedParentPoint = targetNode;
                currentStatusLog = `Кривая Безье ${magneticPenStartNode.name} ➔ ${targetNode.name} построена по линии! Кликните следующую точку или нажмите Esc.`;
                magneticPenStartNode = targetNode;
            }
            draw();
            return;
        }

        if (isProjectingContour) return;
        draggedCurveControl = null;
        draggedHandle = null;
        activeHandlePoint = null;
        draggedPoint = points.find(pt => Math.hypot(pt.x - mouseX, pt.y - mouseY) < (12 / zoom));
        if (!draggedPoint) {
            curves.forEach(c => {
                if (c.type === 'arc' && Math.hypot(c.cpX - mouseX, c.cpY - mouseY) < (12 / zoom)) draggedCurveControl = c;
                if (c.type === 'bezier') {
                    if (Math.hypot(c.cpX - mouseX, c.cpY - mouseY) < (10 / zoom)) { draggedHandle = 'cp1'; activeHandlePoint = c; }
                    else if (Math.hypot(c.cp2X - mouseX, c.cp2Y - mouseY) < (10 / zoom)) { draggedHandle = 'cp2'; activeHandlePoint = c; }
                }
            });
        }

        if (window.shiftPressed) {
            const targetPt = selectedParentPoint || points.find(pt => Math.hypot(pt.x - mouseX, pt.y - mouseY) < (25 / zoom));
            const basePoint = fixedParentPoint || points[points.length - 1];
            if (targetPt && basePoint && basePoint.name !== targetPt.name) {
                openPointModal(targetPt.x, targetPt.y, window.ctrlPressed);
                document.getElementById('node-name').value = targetPt.name;
                document.getElementById('node-name').disabled = true;
                window.shiftBridgeTarget = targetPt;
            } else if (!targetPt) {
                currentStatusLog = "Наведите курсор точно на существующую точку, чтобы соединить с ней!";
            }
            draggedPoint = null;
        } else if (!draggedPoint && !draggedCurveControl && !draggedHandle) {
            let targetX = mouseX;
            let targetY = mouseY;
            const basePoint = fixedParentPoint || points[points.length - 1];
            if (points.length > 0 && activeDirection && !window.shiftPressed) {
                if (activeDirection === 'up' || activeDirection === 'down') targetX = basePoint.x;
                if (activeDirection === 'left' || activeDirection === 'right') targetY = basePoint.y;
            }
            openPointModal(targetX, targetY, window.ctrlPressed);
        }
    } else if (e.button === 2) {
        isPanning = true;
        panStart.x = e.clientX - cameraOffset.x;
        panStart.y = e.clientY - cameraOffset.y;
    }
    draw();
});

canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    currentMousePos.x = (e.clientX - rect.left - cameraOffset.x) / zoom;
    currentMousePos.y = (e.clientY - rect.top - cameraOffset.y) / zoom;

    if (typeof isDraggingSubpath !== 'undefined' && isDraggingSubpath) {
        const dx = currentMousePos.x - subpathDragStartMouse.x;
        const dy = currentMousePos.y - subpathDragStartMouse.y;
        const targetPoints = getUniquePointsInSelection();
        targetPoints.forEach(p => {
            p.x += dx;
            p.y += dy;
        });
        subpathDragStartMouse = { x: currentMousePos.x, y: currentMousePos.y };
        draw();
        return;
    }

        if (window.isRotatingTracing) {
        const tX = tracingOffsetCm.x * PIXELS_PER_CM;
        const tY = tracingOffsetCm.y * PIXELS_PER_CM;
        let currentAngle = Math.atan2(currentMousePos.y - tY, currentMousePos.x - tX) * (180 / Math.PI);
        tracingAngleDeg = Math.round(currentAngle - window.tracingAngleStart);
        while (tracingAngleDeg > 180) tracingAngleDeg -= 360;
        while (tracingAngleDeg < -180) tracingAngleDeg += 360;
        const sliderEl = document.getElementById('tracing-angle-slider');
        const lblEl = document.getElementById('lbl-tracing-angle');
        if (sliderEl) sliderEl.value = tracingAngleDeg;
        if (lblEl) lblEl.innerText = tracingAngleDeg + '°';
        draw();
        return;

    } else if (window.isDraggingTracing) {
        tracingOffsetCm.x = (e.clientX - window.tracingDragStart.x) / PIXELS_PER_CM;
        tracingOffsetCm.y = (e.clientY - window.tracingDragStart.y) / PIXELS_PER_CM;
        draw();
        return;
    }

    if (currentWorkScreen === 'patterns' || currentWorkScreen === 'layout') {
        if (isDraggingPatternInstance && selectedPatternInstance) {
            selectedPatternInstance.x = currentMousePos.x - patternDragOffset.x;
            selectedPatternInstance.y = currentMousePos.y - patternDragOffset.y;
            if (currentWorkScreen === 'layout') calculateNestingMetrics();
        } else if (isPanning) {
            cameraOffset.x = e.clientX - panStart.x;
            cameraOffset.y = e.clientY - panStart.y;
        }
        draw();
        return;
    }

    if (splitMode && !isPanning) {
        hoveredLineForSplit = null;
        const tolerance = 10 / zoom;
        for (let i = 0; i < points.length; i++) {
            const pt = points[i];
            if (pt.connect && pt.parentName) {
                const parent = points.find(p => p.name === pt.parentName);
                if (parent) {
                    const dx = pt.x - parent.x;
                    const dy = pt.y - parent.y;
                    const lenSq = dx * dx + dy * dy;
                    let dist = Infinity;
                    if (lenSq !== 0) {
                        let t = ((currentMousePos.x - parent.x) * dx + (currentMousePos.y - parent.y) * dy) / lenSq;
                        t = Math.max(0, Math.min(1, t));
                        dist = Math.hypot(currentMousePos.x - (parent.x + t * dx), currentMousePos.y - (parent.y + t * dy));
                    }
                    if (dist < tolerance) {
                        hoveredLineForSplit = { p1: parent.name, p2: pt.name };
                        break;
                    }
                }
            }
        }
        draw();
        return;
    }

     if (deleteMode) {
     hoveredPointForDelete = points.find(pt => Math.hypot(pt.x - currentMousePos.x, pt.y - currentMousePos.y) < (15 / zoom));
     hoveredLineForDelete = null;
     if (!hoveredPointForDelete) {
         const distToSegDel = (px, py, x1, y1, x2, y2) => {
             const dx = x2 - x1, dy = y2 - y1, lenSq = dx * dx + dy * dy;
             if (lenSq === 0) return Math.hypot(px - x1, py - y1);
             let t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
             return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
         };

         for (let i = 0; i < points.length; i++) {
             if (points[i].connect && points[i].parentName) {
                 const parent = points.find(p => p.name === points[i].parentName);
                 if (parent && distToSegDel(currentMousePos.x, currentMousePos.y, parent.x, parent.y, points[i].x, points[i].y) < (8 / zoom)) {
                     hoveredLineForDelete = { p1: parent.name, p2: points[i].name };
                     break;
                 }
             }
         }

         if (!hoveredLineForDelete && typeof curves !== 'undefined') {
             for (let c of curves) {
                 const segs = getLineSegments(c);
                 if (segs) {
                     for (let s of segs) {
                         if (distToSegDel(currentMousePos.x, currentMousePos.y, s.x1, s.y1, s.x2, s.y2) < (10 / zoom)) {
                             hoveredLineForDelete = { p1: c.start, p2: c.end };
                             break;
                         }
                     }
                 }
                 if (hoveredLineForDelete) break;
             }
         }
     }

        hoveredCircleForDelete = null;
        if (!hoveredPointForDelete && !hoveredLineForDelete && typeof circles !== 'undefined') {
            const tolerance = 6 / zoom;
            for (let idx = 0; idx < circles.length; idx++) {
                const centerNode = points.find(p => p.name === circles[idx].nodeName);
                if (centerNode) {
                    const radiusPx = circles[idx].radius * PIXELS_PER_CM;
                    const distToCenter = Math.hypot(currentMousePos.x - centerNode.x, currentMousePos.y - centerNode.y);
                    if (Math.abs(distToCenter - radiusPx) < tolerance) {
                        hoveredCircleForDelete = idx;
                        break;
                    }
                }
            }
        }
        draw();
        return;
    }

    if (draggedPoint) {
        points.forEach(p => { if (p.name === draggedPoint.name) { p.x = currentMousePos.x; p.y = currentMousePos.y; } });
        curves.forEach(c => {
            if (c.start === draggedPoint.name || c.end === draggedPoint.name) {
                const pStart = points.find(p => p.name === c.start);
                const pEnd = points.find(p => p.name === c.end);
                if (pStart && pEnd && c.type === 'arc') {
                    c.cpX = (pStart.x + pEnd.x) / 2;
                    c.cpY = (pStart.y + pEnd.y) / 2 - (c.fishDeflection * PIXELS_PER_CM / 5);
                }
            }
        });
    } else if (draggedCurveControl) {
        const pStart = points.find(p => p.name === draggedCurveControl.start);
        const pEnd = points.find(p => p.name === draggedCurveControl.end);
        if (pStart && pEnd) {
            const midX = (pStart.x + pEnd.x) / 2;
            const midY = (pStart.y + pEnd.y) / 2;
            const mouseDistToMid = Math.hypot(currentMousePos.x - midX, currentMousePos.y - midY);
            let deflectionValue = mouseDistToMid / PIXELS_PER_CM;
            const vectorX = pEnd.x - pStart.x;
            const vectorY = pEnd.y - pStart.y;
            const crossProduct = vectorX * (currentMousePos.y - pStart.y) - vectorY * (currentMousePos.x - pStart.x);
            if (crossProduct > 0) deflectionValue = -deflectionValue;
            draggedCurveControl.fishDeflection = parseFloat(deflectionValue.toFixed(1));
            draggedCurveControl.cpX = currentMousePos.x;
            draggedCurveControl.cpY = currentMousePos.y;
        }
    } else if (draggedHandle && activeHandlePoint) {
        if (draggedHandle === 'cp1') {
            activeHandlePoint.cpX = currentMousePos.x;
            activeHandlePoint.cpY = currentMousePos.y;
        } else {
            activeHandlePoint.cp2X = currentMousePos.x;
            activeHandlePoint.cp2Y = currentMousePos.y;
        }
    } else if (isPanning) {
        cameraOffset.x = e.clientX - panStart.x;
        cameraOffset.y = e.clientY - panStart.y;
    }

    if (window.shiftPressed && !draggedPoint && !isPanning) {
        selectedParentPoint = points.find(pt => Math.hypot(pt.x - currentMousePos.x, pt.y - currentMousePos.y) < (25 / zoom));
    }
    draw();
});

window.addEventListener('mouseup', () => {
    if (typeof isDraggingSubpath !== 'undefined' && isDraggingSubpath) {
        isDraggingSubpath = false;
        currentStatusLog = "Новое положение участка успешно зафиксировано на чертеже.";
    }
    window.isDraggingTracing = false;
    window.isRotatingTracing = false;
    draggedPoint = null;
    draggedCurveControl = null;
    draggedHandle = null;
    isPanning = false;
    isDraggingPatternInstance = false;
    draw();
});

canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    const wheelX = (mouseX - cameraOffset.x) / zoom;
    const wheelY = (mouseY - cameraOffset.y) / zoom;
    const zoomFactor = 1.1;
    if (e.deltaY < 0) {
        if (zoom < 5.0) zoom *= zoomFactor;
    } else {
        if (zoom > 0.2) zoom /= zoomFactor;
    }
    cameraOffset.x = mouseX - wheelX * zoom;
    cameraOffset.y = mouseY - wheelY * zoom;
    draw();
});

window.addEventListener('keydown', (e) => {
    if ((e.code === 'KeyQ' || e.key.toLowerCase() === 'q' || e.key.toLowerCase() === 'й') && document.activeElement.tagName !== 'INPUT') {
        e.preventDefault();
        toggleSplitMode();
        return;
    }
    if (e.key === 'Control') { window.ctrlPressed = true; draw(); }
        if (e.key === 'Shift') {
        if (document.getElementById('digitizer-overlay')?.style.display === 'flex') return;
        window.shiftPressed = true;
        draw();
    }


    const modal = document.getElementById('modal-overlay');
    const delModal = document.getElementById('delete-node-overlay');
        const helpModal = document.getElementById('help-modal-overlay') || document.getElementById('help-overlay');

    const pParamsModal = document.getElementById('pattern-params-overlay');

    if ((helpModal && helpModal.style.display === 'flex') || (delModal && delModal.style.display === 'flex')) {
        if (e.key === 'Escape') {
            e.preventDefault();
            toggleHelp(false);
            resolveNodeDeletion('cancel');
        }
        return;
    }

    if (pParamsModal && pParamsModal.style.display === 'flex') {
        if (document.activeElement === document.getElementById('pattern-grain-angle')) {
            const angleInput = document.getElementById('pattern-grain-angle');
            if (e.key === 'ArrowRight' || e.code === 'KeyD') { e.preventDefault(); angleInput.value = 0; angleInput.select(); }
            if (e.key === 'ArrowUp' || e.code === 'KeyW') { e.preventDefault(); angleInput.value = 90; angleInput.select(); }
            if (e.key === 'ArrowLeft' || e.code === 'KeyA') { e.preventDefault(); angleInput.value = 180; angleInput.select(); }
            if (e.key === 'ArrowDown' || e.code === 'KeyS') { e.preventDefault(); angleInput.value = 270; angleInput.select(); }
        }
        if (e.key === 'Enter') {
            e.preventDefault();
            const confirmBtn = document.querySelector('#pattern-params-overlay .btn-confirm');
            if (confirmBtn && confirmBtn.getAttribute('onclick') === 'saveEditedPatternParams();') {
                saveEditedPatternParams();
            } else {
                closePatternParamsModal(true);
            }
        }
        if (e.key === 'Escape') { e.preventDefault(); closePatternParamsModal(false); }
        return;
    }

    if (isProjectingContour && e.key === 'Enter') {
        e.preventDefault();
        let targetPoint = null;
        let minD = Infinity;
        points.forEach(pt => {
            if (pt.connect && pt.parentName) {
                const parent = points.find(p => p.name === pt.parentName);
                if (parent) {
                    let midX = (parent.x + pt.x) / 2;
                    let midY = (parent.y + pt.y) / 2;
                    let d = Math.hypot(midX - currentMousePos.x, midY - currentMousePos.y);
                    if (d < minD) { minD = d; targetPoint = pt; }
                }
            }
        });
        if (targetPoint && minD < (100 / zoom)) {
            const pStart = points.find(p => p.name === targetPoint.parentName);
            const pEnd = targetPoint;
            const drawDx = pEnd.x - pStart.x;
            const drawDy = pEnd.y - pStart.y;
            const targetDist = Math.hypot(drawDx, drawDy);
            let finalCurvePts = [];
            let sT = parseInt(document.getElementById('contour-start-pct').value) / 100;
            let eT = parseInt(document.getElementById('contour-end-pct').value) / 100;
            const isMirroredChecked = document.getElementById('contour-is-mirrored').checked;
            const activeToolType = document.getElementById('contour-tool-select').value;

            const pGeomStart = evaluateTemplateMath(activeToolType, sT, 20);
            const pGeomEnd = evaluateTemplateMath(activeToolType, eT, 20);
            const geomDx = pGeomEnd.x - pGeomStart.x;
            const geomDy = pGeomEnd.y - pGeomStart.y;
            const geomDist = Math.hypot(geomDx, geomDy) || 1;
            const geomAngle = Math.atan2(geomDy, geomDx);

            for (let k = 0; k <= 40; k++) {
                let ratio = k / 40;
                let currentT = sT + (eT - sT) * ratio;
                let ptMath = evaluateTemplateMath(activeToolType, currentT, 20);
                let lx = ptMath.x - pGeomStart.x;
                let ly = ptMath.y - pGeomStart.y;
                let rotLx = lx * Math.cos(-geomAngle) - ly * Math.sin(-geomAngle);
                let rotLy = lx * Math.sin(-geomAngle) + ly * Math.cos(-geomAngle);
                let finalLx = (rotLx / geomDist) * targetDist;
                let finalLy = rotLy * (targetDist / geomDist);
                let targetAngle = Math.atan2(drawDy, drawDx);
                let sideMultiplier = (currentMousePos.x - pStart.x) * drawDy - (currentMousePos.y - pStart.y) * drawDx < 0 ? -1 : 1;
                if (isMirroredChecked) sideMultiplier = -sideMultiplier;
                let finalLySide = finalLy * sideMultiplier;
                finalCurvePts.push({
                    x: finalLx * Math.cos(targetAngle) - finalLySide * Math.sin(targetAngle) + pStart.x,
                    y: finalLx * Math.sin(targetAngle) + finalLySide * Math.cos(targetAngle) + pStart.y
                });
            }

            curves = curves.filter(c => !((c.start === pStart.name && c.end === pEnd.name) || (c.start === pEnd.name && c.end === pStart.name)));
            curves.push({ start: pStart.name, end: pEnd.name, type: 'contour-tool', pts: finalCurvePts, geometryLength: targetDist * 1.04 });
            isProjectingContour = false;
            fixedParentPoint = null;
            currentStatusLog = `Линия между ${pStart.name} и ${pEnd.name} успешно заменена геометрией лекала!`;
        }
        draw();
        return;
    }

    if (modal.style.display === 'flex') {
        const distInput = document.getElementById('node-dist');
        const angleInput = document.getElementById('node-angle');
        const connectCb = document.getElementById('node-connect');
        if (e.key === 'Control') { connectCb.checked = !connectCb.checked; return; }
        if (e.key === 'Enter') {
            e.preventDefault();
            if (document.activeElement === distInput && connectCb.checked) {
                angleInput.focus();
                angleInput.select();
            } else {
                closeModal(true);
            }
            return;
        }
        if (e.key === 'Escape') { e.preventDefault(); closeModal(false); return; }
        if (document.activeElement === angleInput) {
            if (e.key === 'ArrowRight' || e.code === 'KeyD') { e.preventDefault(); angleInput.value = 0; angleInput.select(); }
            if (e.key === 'ArrowUp' || e.code === 'KeyW') { e.preventDefault(); angleInput.value = 90; angleInput.select(); }
            if (e.key === 'ArrowLeft' || e.code === 'KeyA') { e.preventDefault(); angleInput.value = 180; angleInput.select(); }
            if (e.key === 'ArrowDown' || e.code === 'KeyS') { e.preventDefault(); angleInput.value = 270; angleInput.select(); }
        }
        return;
    }

    if (e.key === 'ArrowUp' || e.code === 'KeyW') activeDirection = 'up';
    if (e.key === 'ArrowDown' || e.code === 'KeyS') activeDirection = 'down';
    if (e.key === 'ArrowLeft' || e.code === 'KeyA') activeDirection = 'left';
    if (e.key === 'ArrowRight' || e.code === 'KeyD') activeDirection = 'right';

    if (splitMode && hoveredLineForSplit && !isNaN(e.key) && document.activeElement.tagName !== 'INPUT' && e.code !== 'Space') {
        e.preventDefault();
        const p1 = points.find(p => p.name === hoveredLineForSplit.p1);
        const p2 = points.find(p => p.name === hoveredLineForSplit.p2);
        if (p1 && p2) {
            openSplitModal(p1, p2, parseFloat(e.key));
        }
    }

    if (document.getElementById('split-modal-overlay').style.display === 'flex') {
        if (e.key === 'Enter') { e.preventDefault(); closeSplitModal(true); return; }
        if (e.key === 'Escape') { e.preventDefault(); closeSplitModal(false); return; }
    }

    if (e.code === 'KeyZ' || e.key.toLowerCase() === 'z' || e.key.toLowerCase() === 'я') {
        e.preventDefault();
        if (patternCreationActive && selectedCreationPoints.length > 0) {
            const popped = selectedCreationPoints.pop();
            currentStatusLog = "Обход лекала: точка " + popped + " удалена.";
        } else if (points.length > 1) {
            const removed = points.pop();
            curves = curves.filter(c => c.end !== removed.name);
            circles = circles.filter(circle => circle.nodeName !== removed.name);
            fixedParentPoint = points[points.length - 1];
            currentStatusLog = "Отмена: узел удален.";
        }
    }
    draw();
});

window.addEventListener('keyup', (e) => {
    if (e.key === 'Control') {
        window.ctrlPressed = false;
        const btnCtrl = document.getElementById('btn-toggle-ctrl');
        if (btnCtrl) btnCtrl.classList.remove('btn-toggle-active');
        draw();
    }
    if (e.key === 'Shift') {
        window.shiftPressed = false;
        selectedParentPoint = null;
        const btnShift = document.getElementById('btn-toggle-shift');
        if (btnShift) btnShift.classList.remove('btn-toggle-active');
    }
    activeDirection = null;
    draw();
});
function evaluateCadFormula(rawInput, mode = 'dist', targetUnit = 'cm') {
    if (rawInput === null || rawInput === undefined) return NaN;
    // Автозамена русских букв-двойников (А, В, С, Е, К, М, Н, О, Р, Т, Х) на латиницу
    const ruToEnMap = { 'А':'A', 'В':'B', 'С':'C', 'Е':'E', 'К':'K', 'М':'M', 'Н':'H', 'О':'O', 'Р':'P', 'Т':'T', 'Х':'X' };
    let expr = String(rawInput)
        .replace(/[АВСEКМНОРТХавсекмнортх]/g, ch => ruToEnMap[ch.toUpperCase()] || ch)
        .trim()
        .replace(/,/g, '.')
        .replace(/:/g, '/');
    if (expr === '') return NaN;


    // Если введено обычное число
    if (/^[+-]?\d+(\.\d+)?$/.test(expr)) {
        return parseFloat(expr);
    }

    // Перебираем все пары существующих точек (от длинных имён к коротким)
    const sortedPts = [...points].filter(p => p && p.name).sort((a, b) => b.name.length - a.name.length);

    for (let i = 0; i < sortedPts.length; i++) {
        for (let j = 0; j < sortedPts.length; j++) {
            if (i === j) continue;
            const p1 = sortedPts[i];
            const p2 = sortedPts[j];
            const variants = [
                p1.name + p2.name,
                p1.name + '-' + p2.name,
                p1.name + '_' + p2.name
            ];

            for (let v of variants) {
                if (expr.toUpperCase().includes(v.toUpperCase())) {
                    let val = 0;
                    if (mode === 'angle') {
                        val = calculateSewingAngle(p1.x, p1.y, p2.x, p2.y);
                    } else {
                        const proxyPt = { parentName: p1.name, name: p2.name, x: p2.x, y: p2.y };
                        const lenPx = getCurveLength(proxyPt);
                        val = pxToUnits(lenPx, targetUnit);
                    }
                    // Заменяем все вхождения этого отрезка на вычисленное число (без учёта регистра)
                    const parts = expr.split(new RegExp(v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'));
                    expr = parts.join(`(${val})`);
                }
            }
        }
    }

    // Разрешаем только числа, скобки и математические знаки + - * / .
    if (!/^[0-9+\-*/().\s]+$/.test(expr)) {
        return NaN;
    }

    try {
        const result = Function('"use strict"; return (' + expr + ')')();
        return (typeof result === 'number' && isFinite(result)) ? result : NaN;
    } catch (err) {
        return NaN;
    }
}

// --- УМНЫЙ ФИЛЬТР ВВОДА: WASD ДЛЯ НАПРАВЛЕНИЯ ПРИ АВТОФОКУСЕ + ФОРМУЛЫ ПО КЛИКУ МЫШИ ---
(function initNumericInputsGuard() {
    const formulaCapableIds = ['node-dist', 'node-angle', 'split-node-dist'];
    const strictPositiveNumericIds = ['curve-peak'];
    const signedNumericIds = ['curve-deflection'];

    // Флаг: true — пока пользователь не кликнул мышью в поле (WASD задаёт направление);
    // false — после клика мышью в поле (можно свободно писать буквы ЦФЫВ / WASD в формулах)
    window.modalWasdDirectionMode = true;

    const modalOverlay = document.getElementById('modal-overlay');
    if (modalOverlay) {
        // При каждом открытии модалки включаем режим направления WASD по умолчанию
        const observer = new MutationObserver(() => {
            if (modalOverlay.style.display === 'flex') {
                window.modalWasdDirectionMode = true;
            }
        });
        observer.observe(modalOverlay, { attributes: true, attributeFilter: ['style'] });
    }

    formulaCapableIds.forEach(id => {
        const el = document.getElementById(id);
        if (!el) return;

        // Если пользователь сам кликнул мышью в поле — разрешаем вводить любые буквы, включая ЦФЫВ / WASD
        el.addEventListener('mousedown', function () {
            window.modalWasdDirectionMode = false;
        });

        el.addEventListener('input', function () {
            const cleaned = this.value.replace(/,/g, '.').replace(/[^0-9a-zA-Zа-яА-ЯёЁ_+\-*/:().\s]/g, '');
            if (this.value !== cleaned) this.value = cleaned;
        });

        el.addEventListener('keydown', function (e) {
            if (e.ctrlKey || e.metaKey || e.altKey) return;
            const allowedControlKeys = [
                'Backspace', 'Delete', 'Tab', 'Escape', 'Enter',
                'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'
            ];
            if (allowedControlKeys.includes(e.key)) return;

            // Пока не было клика мышью по полю и в нём ещё нет букв — клавиши WASD / ЦФЫВ задают угол (0, 90, 180, 270)
            const hasLettersAlready = /[a-zA-Zа-яА-ЯёЁ]/.test(this.value);
            if (window.modalWasdDirectionMode && !hasLettersAlready) {
                const code = e.code;
                const angleInput = document.getElementById('node-angle');
                if (code === 'KeyD' || code === 'KeyW' || code === 'KeyA' || code === 'KeyS') {
                    e.preventDefault();
                    if (angleInput) {
                        if (code === 'KeyD') angleInput.value = '0';
                        if (code === 'KeyW') angleInput.value = '90';
                        if (code === 'KeyA') angleInput.value = '180';
                        if (code === 'KeyS') angleInput.value = '270';
                        // Если нажали WASD, находясь в поле длины — переводим фокус в угол и выделяем его
                        if (id === 'node-dist') {
                            angleInput.focus();
                            angleInput.select();
                        } else {
                            this.select();
                        }
                    }
                    return;
                }
            }
        });
    });

    // Поля кривизны (только числа)
    [...strictPositiveNumericIds, ...signedNumericIds].forEach(id => {
        const el = document.getElementById(id);
        if (!el) return;

        el.addEventListener('input', function () {
            let val = this.value.replace(',', '.');
            if (signedNumericIds.includes(id)) {
                val = val.replace(/[^0-9.-]/g, '').replace(/(?!^)-/g, '');
            } else {
                val = val.replace(/[^0-9.]/g, '');
            }
            const parts = val.split('.');
            if (parts.length > 2) val = parts[0] + '.' + parts.slice(1).join('');
            if (this.value !== val) this.value = val;
        });
    });
})();


// --- ЛОГИКА РОЗОВОГО КАЛЬКУЛЯТОРА С ПОДДЕРЖКОЙ ОТРЕЗКОВ ---
let calcMemoryValue = 0;
let calcJustEvaluated = false;

function toggleCalculatorTool() {
    const win = document.getElementById('cad-calculator-window');
    const btn = document.getElementById('btn-calc-mode');
    if (!win) return;

    const isOpening = win.style.display === 'none' || win.style.display === '';
    win.style.display = isOpening ? 'flex' : 'none';
    if (btn) {
        if (isOpening) btn.classList.add('btn-toggle-active');
        else btn.classList.remove('btn-toggle-active');
    }
    if (isOpening) {
        const disp = document.getElementById('calc-display');
        if (disp) { disp.focus(); disp.select(); }
        currentStatusLog = "Калькулятор открыт: вводите числа или формулы отрезков (например A0A1/2 + 1).";
    }
    draw();
}

function calcInsert(token) {
    const disp = document.getElementById('calc-display');
    if (!disp) return;
    const isOperator = ['+', '-', '*', '/'].includes(token);

    if (disp.value === '0' && !isOperator && token !== '.') {
        disp.value = token;
    } else if (calcJustEvaluated && !isOperator) {
        disp.value = token;
    } else {
        disp.value += token;
    }
    calcJustEvaluated = false;
    disp.focus();
}

function calcBackspace() {
    const disp = document.getElementById('calc-display');
    if (!disp) return;
    disp.value = disp.value.length > 1 ? disp.value.slice(0, -1) : '0';
    calcJustEvaluated = false;
}

function calcClearEntry() {
    const disp = document.getElementById('calc-display');
    if (disp) disp.value = '0';
    document.getElementById('calc-expr-preview').textContent = 'Сброс ввода';
    calcJustEvaluated = false;
}

function calcClearAll() {
    calcClearEntry();
    calcMemoryValue = 0;
    const memBadge = document.getElementById('calc-mem-indicator');
    if (memBadge) memBadge.style.visibility = 'hidden';
    document.getElementById('calc-expr-preview').textContent = 'Готов к расчёту (см)';
}

function calcEvaluate() {
    const disp = document.getElementById('calc-display');
    const preview = document.getElementById('calc-expr-preview');
    if (!disp) return;

    const raw = disp.value.trim();
    const res = evaluateCadFormula(raw, 'dist', 'cm');

    if (!isNaN(res) && isFinite(res)) {
        const formatted = Number(res.toFixed(3)).toString();
        if (preview) preview.textContent = `${raw} =`;
        disp.value = formatted;
        calcJustEvaluated = true;
    } else {
        if (preview) preview.textContent = 'Ошибка в выражении';
    }
}

function calcUnary(op) {
    const disp = document.getElementById('calc-display');
    const preview = document.getElementById('calc-expr-preview');
    if (!disp) return;

    const val = evaluateCadFormula(disp.value, 'dist', 'cm');
    if (isNaN(val)) return;

    if (op === 'sqrt' && val >= 0) {
        const res = Math.sqrt(val);
        if (preview) preview.textContent = `√(${disp.value}) =`;
        disp.value = Number(res.toFixed(3)).toString();
        calcJustEvaluated = true;
    } else if (op === 'percent') {
        const res = val / 100;
        if (preview) preview.textContent = `${disp.value}% =`;
        disp.value = Number(res.toFixed(4)).toString();
        calcJustEvaluated = true;
    }
}

function calcMemory(action) {
    const disp = document.getElementById('calc-display');
    const memBadge = document.getElementById('calc-mem-indicator');
    if (!disp) return;

    if (action === 'MC') {
        calcMemoryValue = 0;
        if (memBadge) memBadge.style.visibility = 'hidden';
        return;
    }
    if (action === 'MR') {
        calcInsert(Number(calcMemoryValue.toFixed(3)).toString());
        return;
    }
    const val = evaluateCadFormula(disp.value, 'dist', 'cm');
    if (isNaN(val)) return;
    if (action === 'M+') calcMemoryValue += val;
    if (action === 'M-') calcMemoryValue -= val;
    if (memBadge) memBadge.style.visibility = calcMemoryValue !== 0 ? 'visible' : 'hidden';
    calcJustEvaluated = true;
}

function copyCalcResult() {
    const disp = document.getElementById('calc-display');
    const preview = document.getElementById('calc-expr-preview');
    if (!disp) return;
    navigator.clipboard?.writeText(disp.value);
    if (preview) preview.textContent = `Скопировано: ${disp.value}`;
}

// Поддержка клавиши Enter и Escape прямо в поле дисплея калькулятора
document.getElementById('calc-display')?.addEventListener('keydown', (e) => {
    e.stopPropagation(); // Чтобы нажатия букв W/A/S/D/Z в калькуляторе не сбивали чертёж
    if (e.key === 'Enter') { e.preventDefault(); calcEvaluate(); }
    if (e.key === 'Escape') { e.preventDefault(); toggleCalculatorTool(); }
});
// --- ЛИНЕЙНАЯ (ПРОПОРЦИОНАЛЬНАЯ) ГРАДАЦИЯ ЛЕКАЛ ПО РАЗМЕРАМ ГОСТ ---
function openGradingModal() {
    if (!selectedPatternInstance) {
        currentStatusLog = "Сначала выберите деталь кликом мыши на листе «Лекала»!";
        draw();
        return;
    }
    const tpl = patternTemplates.find(t => t.id === selectedPatternInstance.templateId);
    if (!tpl) return;

    document.getElementById('grading-target-info').innerHTML = `Базовая деталь: <b>${tpl.name}</b>`;

    // Пытаемся извлечь числовое значение размера из паспорта детали (например из "44" или "44 / 170")
    const sizeMatch = String(tpl.sizes || "").match(/\d{2}/);
    const detectedBaseSize = sizeMatch ? parseInt(sizeMatch[0], 10) : 44;
    document.getElementById('grading-base-size').value = detectedBaseSize;

    // Сбрасываем прошлые выборы размеров
    document.querySelectorAll('.grade-size-cb').forEach(cb => { cb.checked = false; });
    document.getElementById('grading-custom-sizes').value = "";

    updateGradingPreview();
    document.getElementById('grading-modal-overlay').style.display = 'flex';
}

function getSelectedGradingTargetSizes(baseSize) {
    const sizesSet = new Set();
    document.querySelectorAll('.grade-size-cb:checked').forEach(cb => {
        const val = parseFloat(cb.value);
        if (!isNaN(val) && val > 0 && val !== baseSize) sizesSet.add(val);
    });

    const customRaw = document.getElementById('grading-custom-sizes')?.value || "";
    customRaw.split(/[,;\s]+/).forEach(token => {
        const val = parseFloat(token.replace(',', '.'));
        if (!isNaN(val) && val >= 20 && val <= 100 && val !== baseSize) {
            sizesSet.add(val);
        }
    });

    return Array.from(sizesSet).sort((a, b) => a - b);
}

function updateGradingPreview() {
    const baseSize = parseFloat(document.getElementById('grading-base-size')?.value) || 44;
    const targets = getSelectedGradingTargetSizes(baseSize);
    const previewEl = document.getElementById('grading-percent-preview');
    if (!previewEl) return;

    if (targets.length === 0) {
        previewEl.innerHTML = `Базовый размер: <b>${baseSize}</b>. Выберите один или несколько новых размеров (шаг ГОСТ 2 ед. ≈ 4.3%–4.5%).`;
        return;
    }

    const lines = targets.map(targetSize => {
        const pct = ((targetSize - baseSize) / baseSize) * 100;
        const sign = pct > 0 ? "+" : "";
        return `• Размер <b>${targetSize}</b>: приращение <b>${sign}${pct.toFixed(2)}%</b> (коэф. ${(targetSize / baseSize).toFixed(4)})`;
    });
    previewEl.innerHTML = lines.join("<br>");
}

function closeGradingModal(isConfirm) {
    const overlay = document.getElementById('grading-modal-overlay');
    if (overlay) overlay.style.display = 'none';
    if (!isConfirm || !selectedPatternInstance) return;

    const originalTpl = patternTemplates.find(t => t.id === selectedPatternInstance.templateId);
    if (!originalTpl) return;

    const baseSize = parseFloat(document.getElementById('grading-base-size')?.value) || 44;
    const targetSizes = getSelectedGradingTargetSizes(baseSize);
    if (targetSizes.length === 0) {
        currentStatusLog = "Градация отменена: не выбраны новые размеры.";
        draw();
        return;
    }

    // Обновляем базовый размер в паспорте исходной детали, если он не был указан
    if (!originalTpl.sizes || originalTpl.sizes.trim() === "") {
        originalTpl.sizes = String(baseSize);
    }

    // Очищаем имя исходной детали от старого суффикса размера, если он был
    const cleanBaseName = originalTpl.name.replace(/\s*\(р\.\d+\)$/, "");

    targetSizes.forEach((targetSize, idx) => {
        const scaleFactor = targetSize / baseSize;
        const pct = ((targetSize - baseSize) / baseSize) * 100;
        const sign = pct > 0 ? "+" : "";

        const newTemplateId = 'tpl_grade_' + Date.now() + '_' + targetSize + '_' + idx;
        const gradedName = `${cleanBaseName} (р.${targetSize})`;

        // Пропорционально масштабируем контур детали относительно её центра
        const scaledPoints = originalTpl.points.map(pt => ({
            x: pt.x * scaleFactor,
            y: pt.y * scaleFactor
        }));

        // Пропорционально масштабируем внутренние контуры (вытачки) и точки выхода на припуск
        const scaledDarts = originalTpl.darts ? originalTpl.darts.map(dartItem => {
            if (Array.isArray(dartItem)) {
                return dartItem.map(pt => ({ x: pt.x * scaleFactor, y: pt.y * scaleFactor }));
            }
            return {
                poly: dartItem.poly.map(pt => ({ x: pt.x * scaleFactor, y: pt.y * scaleFactor })),
                extendEndpoints: (dartItem.extendEndpoints || []).map(ep => ({
                    p1: { x: ep.p1.x * scaleFactor, y: ep.p1.y * scaleFactor },
                    p2: { x: ep.p2.x * scaleFactor, y: ep.p2.y * scaleFactor }
                }))
            };
        }) : [];

        const gradedTemplate = {
            id: newTemplateId,
            name: gradedName,
            product: originalTpl.product || "",
            sizes: String(targetSize),
            material: originalTpl.material || "",
            points: scaledPoints,
            count: 1,
            seamAllowance: originalTpl.seamAllowance,
            grainAngle: originalTpl.grainAngle,
            darts: scaledDarts,
            pivotCenter: { ...originalTpl.pivotCenter },
            requirePhysicalMirrorPair: originalTpl.requirePhysicalMirrorPair || false,
            isGradedSize: true,
            gradeGroupId: originalTpl.id
        };
        patternTemplates.push(gradedTemplate);

        const newInstance = {
            id: 'inst_grade_' + Date.now() + '_' + targetSize + '_' + idx,
            templateId: newTemplateId,
            x: selectedPatternInstance.x + (idx + 1) * 55,
            y: selectedPatternInstance.y + (idx + 1) * 35,
            rotation: selectedPatternInstance.rotation,
            isMirrored: selectedPatternInstance.isMirrored || false,
            isLayoutClone: false
        };
        patternInstances.push(newInstance);
    });

    const summary = targetSizes.map(s => `р.${s} (${s > baseSize ? '+' : ''}${(((s - baseSize) / baseSize) * 100).toFixed(1)}%)`).join(', ');
    currentStatusLog = `Линейная градация выполнена: построены ${summary}.`;
    draw();
}
// --- ИНСТРУМЕНТ «ПАРАЛЛЕЛЬНОЕ ПОСТРОЕНИЕ» ---
let parallelBuildMode = false;       // Включён ли инструмент вообще
let parallelBuildPhase = 'select';   // 'select' — выбор базовых точек, 'build' — синхронное построение от них
let parallelActiveNodeNames = [];    // Массив имён текущих активных точек во всех параллельных ветках

function toggleParallelBuildMode() {
    if (currentWorkScreen !== 'design') {
        currentStatusLog = "Инструмент «Параллельное построение» доступен только на листе «Чертеж»!";
        draw();
        return;
    }
    parallelBuildMode = !parallelBuildMode;
    const btn = document.getElementById('btn-parallel-build');
    const win = document.getElementById('parallel-build-window');

    if (parallelBuildMode) {
        if (deleteMode) toggleDeleteMode();
        if (splitMode) toggleSplitMode();
        if (patternCreationActive) togglePatternCreationMode();
        if (intersectionToolActive) toggleIntersectionTool();
        if (typeof selectLinesMode !== 'undefined' && selectLinesMode) toggleSelectLinesMode();

        parallelBuildPhase = 'select';
        parallelActiveNodeNames = [];
        updateParallelBuildUI();

        if (btn) btn.classList.add('btn-toggle-active');
        if (win) win.style.display = 'flex';
        currentStatusLog = "Параллельное построение: выберите точки чертежа или поставьте новые, затем нажмите «Приступить к построению».";
    } else {
        parallelBuildPhase = 'select';
        parallelActiveNodeNames = [];
        if (btn) btn.classList.remove('btn-toggle-active');
        if (win) win.style.display = 'none';
        currentStatusLog = "Режим «Параллельное построение» отключен.";
    }
    draw();
}

function resetParallelBuildNodes() {
    parallelBuildPhase = 'select';
    parallelActiveNodeNames = [];
    updateParallelBuildUI();
    currentStatusLog = "Список базовых точек очищен. Выберите точки заново.";
    draw();
}

function startParallelBuildingPhase() {
    if (parallelActiveNodeNames.length === 0) {
        currentStatusLog = "Сначала выберите хотя бы одну точку на чертеже или кликните по пустому месту!";
        draw();
        return;
    }
    parallelBuildPhase = 'build';
    // Делаем первую выбранную точку опорной для расчёта дельты в модалке
    const firstPt = points.find(p => p.name === parallelActiveNodeNames[0]);
    if (firstPt) fixedParentPoint = firstPt;

    updateParallelBuildUI();
    currentStatusLog = `Параллельное построение запущено от ${parallelActiveNodeNames.length} точек! Кликните на холст для задания шага.`;
    draw();
}

function updateParallelBuildUI() {
    const listEl = document.getElementById('parallel-nodes-list');
    const hintEl = document.getElementById('parallel-stage-hint');
    const startBtn = document.getElementById('btn-start-parallel-build');
    if (!listEl || !hintEl || !startBtn) return;

    listEl.textContent = parallelActiveNodeNames.length > 0
        ? parallelActiveNodeNames.join('  •  ')
        : 'Точки не выбраны';

    if (parallelBuildPhase === 'select') {
        hintEl.textContent = '1. Кликайте по точкам чертежа или по пустому месту для создания стартовых узлов:';
        startBtn.style.display = 'inline-block';
    } else {
        hintEl.textContent = '2. Идёт синхронное построение! Кликайте по холсту (поддерживаются прямые, дуги и Безье):';
        startBtn.style.display = 'none';
    }
}
// --- УПРАВЛЕНИЕ ПОВОРОТОМ КАЛЬКИ ЧЕРЕЗ ПОЛЗУНОК ---
function updateTracingAngleFromSlider(val) {
    tracingAngleDeg = parseFloat(val) || 0;
    const lblEl = document.getElementById('lbl-tracing-angle');
    if (lblEl) lblEl.innerText = tracingAngleDeg + '°';
    draw();
}

function resetTracingAngle() {
    tracingAngleDeg = 0;
    const sliderEl = document.getElementById('tracing-angle-slider');
    const lblEl = document.getElementById('lbl-tracing-angle');
    if (sliderEl) sliderEl.value = 0;
    if (lblEl) lblEl.innerText = '0°';
    draw();
}
// =========================================================================
// МАГНИТНОЕ ПЕРО: ПОИСК ПУТИ ПО ТЁМНЫМ ПИКСЕЛЯМ ПОДЛОЖКИ -> КРИВАЯ БЕЗЬЕ
// =========================================================================

function worldToTracingImagePixel(wx, wy) {
    const tX = tracingOffsetCm.x * PIXELS_PER_CM;
    const tY = tracingOffsetCm.y * PIXELS_PER_CM;
    const dx = wx - tX;
    const dy = wy - tY;
    const rad = -(tracingAngleDeg * Math.PI) / 180;
    let lx = dx * Math.cos(rad) - dy * Math.sin(rad);
    let ly = dx * Math.sin(rad) + dy * Math.cos(rad);
    lx /= (tracingScale || 1);
    ly /= (tracingScale || 1);
    if (typeof tracingMirrorOY !== 'undefined' && tracingMirrorOY) lx = -lx;
    if (typeof tracingMirrorOX !== 'undefined' && tracingMirrorOX) ly = -ly;
    return {
        x: lx + tracingImageObj.width / 2,
        y: ly + tracingImageObj.height / 2
    };
}

function tracingImagePixelToWorld(ix, iy) {
    let lx = ix - tracingImageObj.width / 2;
    let ly = iy - tracingImageObj.height / 2;
    if (typeof tracingMirrorOY !== 'undefined' && tracingMirrorOY) lx = -lx;
    if (typeof tracingMirrorOX !== 'undefined' && tracingMirrorOX) ly = -ly;
    lx *= (tracingScale || 1);
    ly *= (tracingScale || 1);
    const rad = (tracingAngleDeg * Math.PI) / 180;
    const tX = tracingOffsetCm.x * PIXELS_PER_CM;
    const tY = tracingOffsetCm.y * PIXELS_PER_CM;
    return {
        x: tX + lx * Math.cos(rad) - ly * Math.sin(rad),
        y: tY + lx * Math.sin(rad) + ly * Math.cos(rad)
    };
}

function traceMagneticPathOnTracingImage(pStartWorld, pEndWorld) {
    const fallback = {
        type: 'bezier',
        start: pStartWorld.name,
        end: pEndWorld.name,
        cpX: pStartWorld.x + (pEndWorld.x - pStartWorld.x) * 0.33,
        cpY: pStartWorld.y + (pEndWorld.y - pStartWorld.y) * 0.33,
        cp2X: pStartWorld.x + (pEndWorld.x - pStartWorld.x) * 0.66,
        cp2Y: pStartWorld.y + (pEndWorld.y - pStartWorld.y) * 0.66
    };

    if (!tracingImageObj || !tracingImageObj.width) return fallback;

    const p0Img = worldToTracingImagePixel(pStartWorld.x, pStartWorld.y);
    const p1Img = worldToTracingImagePixel(pEndWorld.x, pEndWorld.y);

    const distImg = Math.hypot(p1Img.x - p0Img.x, p1Img.y - p0Img.y);
    if (distImg < 6) return fallback;

    // Вырезаем коридор вокруг отрезка p0Img -> p1Img с запасом 45% длины для дуги
    const pad = Math.max(30, Math.round(distImg * 0.45));
    const minX = Math.max(0, Math.floor(Math.min(p0Img.x, p1Img.x) - pad));
    const minY = Math.max(0, Math.floor(Math.min(p0Img.y, p1Img.y) - pad));
    const maxX = Math.min(tracingImageObj.width - 1, Math.ceil(Math.max(p0Img.x, p1Img.x) + pad));
    const maxY = Math.min(tracingImageObj.height - 1, Math.ceil(Math.max(p0Img.y, p1Img.y) + pad));

    const roiW = maxX - minX + 1;
    const roiH = maxY - minY + 1;
    if (roiW < 4 || roiH < 4) return fallback;

    // Ограничиваем сетку поиска до ~180px по длинной стороне для мгновенной работы
    const stepScale = Math.min(1, 180 / Math.max(roiW, roiH));
    const gw = Math.max(4, Math.round(roiW * stepScale));
    const gh = Math.max(4, Math.round(roiH * stepScale));

    const offCanvas = document.createElement('canvas');
    offCanvas.width = gw;
    offCanvas.height = gh;
    const oCtx = offCanvas.getContext('2d');
    oCtx.drawImage(tracingImageObj, minX, minY, roiW, roiH, 0, 0, gw, gh);
    const imgData = oCtx.getImageData(0, 0, gw, gh).data;

        // Учитываем альфа-канал (прозрачный фон = белый 255)
    const lumArr = new Float32Array(gw * gh);
    let minLum = 255, maxLum = 0;
    for (let i = 0, p = 0; i < imgData.length; i += 4, p++) {
        const a = imgData[i + 3] / 255;
        const rawLum = 0.299 * imgData[i] + 0.587 * imgData[i + 1] + 0.114 * imgData[i + 2];
        const lum = rawLum * a + 255 * (1 - a);
        lumArr[p] = lum;
        if (lum < minLum) minLum = lum;
        if (lum > maxLum) maxLum = lum;
    }

    // Считаем градиент (резкость края), чтобы перо прилипало и к линиям чертежа, и к краям силуэта
    const edgeArr = new Float32Array(gw * gh);
    let maxEdge = 1;
    for (let y = 1; y < gh - 1; y++) {
        for (let x = 1; x < gw - 1; x++) {
            const p = y * gw + x;
            const gx = Math.abs(lumArr[p + 1] - lumArr[p - 1]);
            const gy = Math.abs(lumArr[p + gw] - lumArr[p - gw]);
            const g = gx + gy;
            edgeArr[p] = g;
            if (g > maxEdge) maxEdge = g;
        }
    }

    const costMap = new Float32Array(gw * gh);
    const lumSpan = Math.max(15, maxLum - minLum);
    for (let p = 0; p < gw * gh; p++) {
        const darkScore = 1.0 - (lumArr[p] - minLum) / lumSpan; // 1 на тёмной линии
        const edgeScore = edgeArr[p] / maxEdge;                  // 1 на границе контура
        const attraction = Math.max(darkScore, edgeScore * 1.15);
        const penalty = Math.max(0, 1.0 - Math.min(1, attraction));
        costMap[p] = 1.0 + Math.pow(penalty, 2.0) * 45.0;
    }


    const sx = Math.max(0, Math.min(gw - 1, Math.round((p0Img.x - minX) * stepScale)));
    const sy = Math.max(0, Math.min(gh - 1, Math.round((p0Img.y - minY) * stepScale)));
    const ex = Math.max(0, Math.min(gw - 1, Math.round((p1Img.x - minX) * stepScale)));
    const ey = Math.max(0, Math.min(gh - 1, Math.round((p1Img.y - minY) * stepScale)));

    const startIdx = sy * gw + sx;
    const endIdx = ey * gw + ex;
    if (startIdx === endIdx) return fallback;

    // Алгоритм Дейкстры по 8 направлениям для поиска линии наименьшей яркости
    const dist = new Float32Array(gw * gh).fill(Infinity);
    const parent = new Int32Array(gw * gh).fill(-1);
    const visited = new Uint8Array(gw * gh);
    dist[startIdx] = 0;

    const dx8 = [-1, 0, 1, -1, 1, -1, 0, 1];
    const dy8 = [-1, -1, -1, 0, 0, 1, 1, 1];
    const stepLen8 = [1.414, 1, 1.414, 1, 1, 1.414, 1, 1.414];

    const openList = [startIdx];
    while (openList.length > 0) {
        let bestPos = 0;
        for (let i = 1; i < openList.length; i++) {
            if (dist[openList[i]] < dist[openList[bestPos]]) bestPos = i;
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

            const newCost = dist[curr] + costMap[nIdx] * stepLen8[k];
            if (newCost < dist[nIdx]) {
                dist[nIdx] = newCost;
                parent[nIdx] = curr;
                openList.push(nIdx);
            }
        }
    }

    if (parent[endIdx] === -1) return fallback;

    // Восстанавливаем найденную пиксельную тропу в мировых координатах холста
    const worldPts = [];
    let traceIdx = endIdx;
    while (traceIdx !== -1) {
        const gx = traceIdx % gw;
        const gy = (traceIdx - gx) / gw;
        const imgX = minX + gx / stepScale;
        const imgY = minY + gy / stepScale;
        worldPts.push(tracingImagePixelToWorld(imgX, imgY));
        traceIdx = parent[traceIdx];
    }
    worldPts.reverse();
    worldPts[0] = { x: pStartWorld.x, y: pStartWorld.y };
    worldPts[worldPts.length - 1] = { x: pEndWorld.x, y: pEndWorld.y };

    if (worldPts.length < 4) return fallback;

    // Аппроксимируем путь кубической кривой Безье (методом наименьших квадратов)
    const m = worldPts.length;
    const p0 = worldPts[0], p3 = worldPts[m - 1];
    const u = new Float64Array(m);
    let totalLen = 0;
    for (let i = 1; i < m; i++) {
        totalLen += Math.hypot(worldPts[i].x - worldPts[i - 1].x, worldPts[i].y - worldPts[i - 1].y);
        u[i] = totalLen;
    }
    if (totalLen < 1e-4) return fallback;
    for (let i = 1; i < m; i++) u[i] /= totalLen;

    let c00 = 0, c01 = 0, c11 = 0, x0 = 0, x1 = 0, y0 = 0, y1 = 0;
    for (let i = 1; i < m - 1; i++) {
        const t = u[i], mt = 1 - t;
        const b0 = mt * mt * mt, b1 = 3 * mt * mt * t, b2 = 3 * mt * t * t, b3 = t * t * t;
        c00 += b1 * b1; c01 += b1 * b2; c11 += b2 * b2;
        const rx = worldPts[i].x - (b0 * p0.x + b3 * p3.x);
        const ry = worldPts[i].y - (b0 * p0.y + b3 * p3.y);
        x0 += b1 * rx; x1 += b2 * rx; y0 += b1 * ry; y1 += b2 * ry;
    }

    const det = c00 * c11 - c01 * c01;
    if (Math.abs(det) < 1e-6) return fallback;

    const cp1x = (x0 * c11 - x1 * c01) / det;
    const cp1y = (y0 * c11 - y1 * c01) / det;
    const cp2x = (c00 * x1 - c01 * x0) / det;
    const cp2y = (c00 * y1 - c01 * y0) / det;

    if (Math.hypot(cp1x - p0.x, cp1y - p0.y) > totalLen * 0.8 || Math.hypot(cp2x - p3.x, cp2y - p3.y) > totalLen * 0.8) {
        return fallback;
    }

    return {
        type: 'bezier',
        start: pStartWorld.name,
        end: pEndWorld.name,
        cpX: cp1x,
        cpY: cp1y,
        cp2X: cp2x,
        cp2Y: cp2y
    };
}
