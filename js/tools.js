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
              const isDirectChild = (p2.parentName === p1.name && p2.connect);
      const newNode = {
          x: finalX,
          y: finalY,
          name: nameInput,
          connect: isDirectChild ? shouldConnect : false,
          parentName: isDirectChild ? p1.name : null
      };
      points.push(newNode);
      if (isDirectChild) {
          p2.parentName = nameInput;
          p2.connect = true;
      }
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
        subpathPivotMode = false;
        subpathPivotNodeName = null;
        subpathRotationAngleDeg = 0;
        const moveBtn = document.getElementById('btn-move-subpath');
        if (moveBtn) moveBtn.classList.remove('btn-toggle-active');
        const subpathWin = document.getElementById('selection-control-window');
        if (subpathWin) subpathWin.style.display = 'none';
        currentStatusLog = "Режим выделения отключен.";
    }

    draw();
}

let isMarqueeSelecting = false;
let marqueeStartWorld = { x: 0, y: 0 };
let marqueeCurrentWorld = { x: 0, y: 0 };
let subpathClickCandidate = null;
let subpathDragMoved = false;

// Переменные инструмента «Отвод» и вращения выделенного участка
let subpathPivotMode = false;       // Ожидание/активность режима отвода вокруг выбранной точки
let subpathPivotNodeName = null;    // Имя опорной точки отвода (null = вращение вокруг центра)
let subpathRotationAngleDeg = 0;    // Текущий угол поворота на ползунке
let isRotatingSubpath = false;      // Идёт ли вращение мышью вокруг точки отвода
let subpathRotateLastAngle = 0;

function ensureSubpathRotationControls() {
    const win = document.getElementById('selection-control-window');
    if (!win) return;

    let block = document.getElementById('subpath-rotation-controls');
    if (!block) {
        block = document.createElement('div');
        block.id = 'subpath-rotation-controls';
        block.style.cssText = 'display: flex; flex-direction: column; gap: 6px; margin-top: 6px; padding-top: 6px; border-top: 1px solid rgba(233, 106, 150, 0.25);';
        block.innerHTML = `
            <div style="display: flex; gap: 6px; align-items: center;">
                <button type="button" id="btn-subpath-pivot" onclick="toggleSubpathPivotMode()" style="flex: 1; font-size: 11px; padding: 5px 8px;">Отвод</button>
                <span id="lbl-subpath-pivot-node" style="font-size: 10.5px; color: #880e4f; font-weight: bold;">Центр</span>
            </div>
                        <div style="display: flex; flex-direction: column; gap: 4px;">
                <div style="display: flex; justify-content: space-between; align-items: center; gap: 4px; font-size: 11px; color: #4a2c38;">
                    <span>Вращение (°):</span>
                    <div style="display: flex; align-items: center; gap: 4px;">
                        <input type="number" id="inp-subpath-rot-angle" min="-360" max="360" step="0.5" value="0" onchange="updateSubpathRotationFromSlider(this.value)" onkeydown="if(event.key==='Enter'){event.preventDefault(); updateSubpathRotationFromSlider(this.value);}" style="width: 56px; padding: 2px 4px; text-align: center; font-size: 11px; font-weight: bold;">
                        <button type="button" onclick="resetSubpathRotation()" style="font-size: 10px; padding: 2px 6px;">0°</button>
                    </div>
                </div>
                <input type="range" id="subpath-rotation-slider" min="-180" max="180" value="0" step="1" oninput="updateSubpathRotationFromSlider(this.value)" style="width: 100%; accent-color: #d81b60;">
            </div>

        `;
        win.appendChild(block);
    }

    const btn = document.getElementById('btn-subpath-pivot');
    const lblNode = document.getElementById('lbl-subpath-pivot-node');
    if (btn) {
        if (subpathPivotMode) btn.classList.add('btn-toggle-active');
        else btn.classList.remove('btn-toggle-active');
    }
    if (lblNode) {
        lblNode.textContent = subpathPivotNodeName ? `Ось: ${subpathPivotNodeName}` : 'Ось: Центр';
    }
}

function toggleSubpathPivotMode() {
    subpathPivotMode = !subpathPivotMode;
    if (!subpathPivotMode) {
        subpathPivotNodeName = null;
        currentStatusLog = "Режим «Отвод» выключен: вращение выполняется вокруг центра выделения.";
    } else {
        subpathPivotNodeName = null;
        currentStatusLog = "Режим «Отвод» активен: кликните по опорной точке среди выделенных элементов.";
    }
    ensureSubpathRotationControls();
    draw();
}

function rotateSelectedSubpathByDelta(deltaDeg) {
    if (!deltaDeg || Math.abs(deltaDeg) < 1e-5) return;
    const targetPoints = getUniquePointsInSelection();
    if (!targetPoints || targetPoints.length === 0) return;

    let pivotX = 0, pivotY = 0;
    const pivotPt = subpathPivotNodeName ? points.find(p => p.name === subpathPivotNodeName) : null;
    if (pivotPt) {
        pivotX = pivotPt.x;
        pivotY = pivotPt.y;
    } else {
        targetPoints.forEach(p => { pivotX += p.x; pivotY += p.y; });
        pivotX /= targetPoints.length;
        pivotY /= targetPoints.length;
    }

    const rad = (deltaDeg * Math.PI) / 180;
    const cosA = Math.cos(rad);
    const sinA = Math.sin(rad);

    applyTransformToSelection(
        (x, y) => {
            const dx = x - pivotX;
            const dy = y - pivotY;
            return {
                x: pivotX + (dx * cosA - dy * sinA),
                y: pivotY + (dx * sinA + dy * cosA)
            };
        },
        1.0,
        false
    );
}

function updateSubpathRotationFromSlider(val) {
    const targetPoints = getUniquePointsInSelection();
    if (!targetPoints || targetPoints.length === 0) {
        currentStatusLog = "Сначала выделите участок чертежа для вращения!";
        draw();
        return;
    }
    const newAngle = parseFloat(val) || 0;
    const delta = newAngle - subpathRotationAngleDeg;
    subpathRotationAngleDeg = newAngle;

    const slider = document.getElementById('subpath-rotation-slider');
    const inp = document.getElementById('inp-subpath-rot-angle');
    if (slider) slider.value = Math.max(-180, Math.min(180, newAngle));
    if (inp) inp.value = newAngle;

    rotateSelectedSubpathByDelta(delta);
    draw();
}


function resetSubpathRotation() {
    const slider = document.getElementById('subpath-rotation-slider');
    if (slider) slider.value = 0;
    updateSubpathRotationFromSlider(0);
}


function getUniquePointsInSelection() {
    const pointNames = new Set();
    if (typeof selectedDesignLines !== 'undefined' && selectedDesignLines.length > 0) {
        selectedDesignLines.forEach(l => {
            if (l.start) pointNames.add(l.start);
            if (l.end) pointNames.add(l.end);
        });
    }
    return points.filter(p => pointNames.has(p.name));
}

function getSelectedCurvesList() {
    if (!selectedDesignLines || selectedDesignLines.length === 0) return new Array();
    const matched = new Array();
    curves.forEach(c => {
        const isSel = selectedDesignLines.some(l =>
            !l.isCircle && ((l.start === c.start && l.end === c.end) || (l.start === c.end && l.end === c.start))
        );
        if (isSel) matched.push(c);
    });
    return matched;
}

// Единое аффинное преобразование для всех выделенных точек, усиков Безье, дуг и контуров-шаблонов
function applyTransformToSelection(mapPtFn, scaleMag = 1.0, flipOrientation = false) {
    const targetPoints = getUniquePointsInSelection();
    if (targetPoints.length === 0) return;

    const targetNames = new Set(targetPoints.map(p => p.name));

    // 1. Преобразуем все узлы выделения
    targetPoints.forEach(p => {
        const res = mapPtFn(p.x, p.y);
        p.x = res.x;
        p.y = res.y;
    });

    // 2. Преобразуем кривые (усики Безье, дуги, контуры-шаблоны)
    curves.forEach(c => {
        const startIn = targetNames.has(c.start);
        const endIn = targetNames.has(c.end);
        const bothIn = startIn && endIn;
        const isCurveSelected = selectedDesignLines.some(l =>
            !l.isCircle && ((l.start === c.start && l.end === c.end) || (l.start === c.end && l.end === c.start))
        );

        if (!bothIn && !isCurveSelected) {
            // Если сдвинулся только один конец кривой — пересчитываем cpX/cpY дуги от новых концов
            if ((startIn || endIn) && c.type === 'arc') {
                const pS = points.find(p => p.name === c.start);
                const pE = points.find(p => p.name === c.end);
                if (pS && pE) {
                    c.cpX = (pS.x + pE.x) * 0.5;
                    c.cpY = (pS.y + pE.y) * 0.5 - (c.fishDeflection * PIXELS_PER_CM / 5);
                }
            }
            return;
        }

        if (c.type === 'bezier') {
            if (typeof c.cpX === 'number' && typeof c.cpY === 'number') {
                const cp1 = mapPtFn(c.cpX, c.cpY);
                c.cpX = cp1.x;
                c.cpY = cp1.y;
            }
            if (typeof c.cp2X === 'number' && typeof c.cp2Y === 'number') {
                const cp2 = mapPtFn(c.cp2X, c.cp2Y);
                c.cp2X = cp2.x;
                c.cp2Y = cp2.y;
            }
        } else if (c.type === 'arc') {
            if (typeof c.fishDeflection === 'number') {
                c.fishDeflection = parseFloat((c.fishDeflection * scaleMag * (flipOrientation ? -1 : 1)).toFixed(2));
            }
            if (typeof c.cpX === 'number' && typeof c.cpY === 'number') {
                const cp = mapPtFn(c.cpX, c.cpY);
                c.cpX = cp.x;
                c.cpY = cp.y;
            }
        } else if (c.type === 'contour-tool' && Array.isArray(c.pts)) {
            c.pts.forEach(pt => {
                const np = mapPtFn(pt.x, pt.y);
                pt.x = np.x;
                pt.y = np.y;
            });
        }
    });

    // 3. Преобразуем радиусы выделенных окружностей
    if (typeof circles !== 'undefined' && scaleMag !== 1.0) {
        selectedDesignLines.forEach(l => {
            if (l.isCircle && circles[l.circleIndex]) {
                circles[l.circleIndex].radius = parseFloat((circles[l.circleIndex].radius * scaleMag).toFixed(2));
            }
        });
    }
}

function mirrorSubpath(axis) {
    const targetPoints = getUniquePointsInSelection();
    if (!targetPoints || targetPoints.length === 0) {
        currentStatusLog = "Ошибка: сначала выделите линии или кривые чертежа!";
        draw();
        return;
    }
    let sumX = 0, sumY = 0;
    targetPoints.forEach(p => { sumX += p.x; sumY += p.y; });
    const centerX = sumX / targetPoints.length;
    const centerY = sumY / targetPoints.length;

    applyTransformToSelection(
        (x, y) => axis === 'OX'
            ? { x: x, y: 2 * centerY - y }
            : { x: 2 * centerX - x, y: y },
        1.0,
        true
    );

    currentStatusLog = `Выделенный участок отзеркален по оси ${axis} вместе со всеми кривыми.`;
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
    applyTransformToSelection((x, y) => ({ x: x + deltaX, y: y + deltaY }), 1.0, false);

    document.getElementById('subpath-move-x').value = "0";
    document.getElementById('subpath-move-y').value = "0";
    currentStatusLog = `Участок смещён на OX: ${inputX} см, OY: ${inputY} см.`;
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

    applyTransformToSelection(
        (x, y) => ({
            x: centerX + (x - centerX) * factor,
            y: centerY + (y - centerY) * factor
        }),
        factor,
        false
    );

    currentStatusLog = `Масштаб выделенного участка изменён на ${scaleInput}%.`;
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

function togglePatternCreationMode() {
    if (currentWorkScreen !== 'design') { currentStatusLog = "Создавать лекала можно только на экране 'Чертеж'!"; draw(); return; }
    dartCreationActive = false;
    activeTemplateForDart = null;
    notchCreationActive = false;
    activeTemplateForNotch = null;
    patternCreationActive = !patternCreationActive;
}


function switchWorkScreen(screenName) {
    currentWorkScreen = screenName;
        if (screenName !== 'patterns' && typeof close3dFittingPanel === 'function') {
        close3dFittingPanel();
    }
    if (screenName !== 'patterns' && typeof is3dSewingMode !== 'undefined' && is3dSewingMode && typeof toggle3dSewingMode === 'function') {
        toggle3dSewingMode();
    }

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
              if (!layoutInstances || layoutInstances.length === 0) {
          rebuildLayoutInstances();
      } else {
          calculateNestingMetrics();
      }
      currentStatusLog = "Экран автоматической Раскладки активен. Позиции деталей сохранены.";

    }
    cameraOffset = { x: canvas.width / 2, y: canvas.height / 2 };
    zoom = 1.0;
    draw();
}


function openPatternParamsModal() {
    const foldGroup = document.getElementById('pattern-fold-group');
    const foldCb = document.getElementById('pattern-mirror-fold');
    if (foldGroup && foldCb) {
        foldCb.checked = false;
        foldGroup.style.display = patternFoldSegment ? 'flex' : 'none';
    }
    const dartsCountInput = document.getElementById('pattern-darts-count');
    if (dartsCountInput) dartsCountInput.value = 1;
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
            const checkedAttr = tpl.requirePhysicalMirrorPair ? 'checked' : '';
            div.innerHTML = `
                <span style="font-size: 13px; font-weight: bold; color: #333;">${tpl.name} (x${tpl.count})</span>
                <label style="font-size: 12px; font-weight: normal; color: #555; display: flex; align-items: center; gap: 4px; cursor: pointer;">
                    <input type="checkbox" class="layout-mirror-spec-cb" data-tpl-id="${tpl.id}" ${checkedAttr} style="width:14px; height:14px;"> Кроить парную (зеркальную) копию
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
        if (currentWorkScreen !== 'layout') {
            switchWorkScreen('layout');
        } else {
            draw();
        }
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
                const mirrorFoldChecked = document.getElementById('pattern-mirror-fold')?.checked || false;
        let savedFoldWorld = null;
        let savedFoldAxis = null;

        if (patternFoldSegment) {
            const fPt1 = points.find(p => p.name === patternFoldSegment.start);
            const fPt2 = points.find(p => p.name === patternFoldSegment.end);
            if (fPt1 && fPt2) {
                savedFoldWorld = { p1: { x: fPt1.x, y: fPt1.y }, p2: { x: fPt2.x, y: fPt2.y } };

                                       if (mirrorFoldChecked) {
                  const ax = fPt2.x - fPt1.x;
                  const ay = fPt2.y - fPt1.y;
                  const aLen = Math.hypot(ax, ay) || 1;
                  const aLenSq = aLen * aLen;
                  const ux = ax / aLen;
                  const uy = ay / aLen;

                  // Знаковое расстояние до бесконечной прямой сгиба
                  const signedDistToFold = (pt) => (pt.x - fPt1.x) * uy - (pt.y - fPt1.y) * ux;
                  const eps = 2.0;

                  // Определяем, с какой стороны от прямой сгиба лежит само лекало (+1 или -1)
                  let maxAbsDist = 0;
                  let bodySign = 1;
                  tplPoints.forEach(pt => {
                      const sd = signedDistToFold(pt);
                      if (Math.abs(sd) > maxAbsDist) {
                          maxAbsDist = Math.abs(sd);
                          bodySign = sd >= 0 ? 1 : -1;
                      }
                  });

                  // Помечаем каждую вершину: true — лежит строго внутри тела детали, false — лежит на оси сгиба
                  const nPts = tplPoints.length;
                  const isBodyPt = tplPoints.map(pt => (signedDistToFold(pt) * bodySign) > eps);

                  // Находим индекс вершины на оси сгиба, сразу после которой начинается выход во внешнюю часть лекала
                  let startAxisIdx = -1;
                  for (let i = 0; i < nPts; i++) {
                      const nextI = (i + 1) % nPts;
                      if (!isBodyPt.at(i) && isBodyPt.at(nextI)) {
                          startAxisIdx = i;
                          break;
                      }
                  }

                  if (startAxisIdx !== -1 && maxAbsDist > eps) {
                      const chain = new Array();
                      chain.push({ x: tplPoints.at(startAxisIdx).x, y: tplPoints.at(startAxisIdx).y });

                      let cur = (startAxisIdx + 1) % nPts;
                      let guard = 0;
                      while (guard <= nPts) {
                          const pt = tplPoints.at(cur);
                          chain.push({ x: pt.x, y: pt.y });
                          if (!isBodyPt.at(cur)) {
                              // Дошли до второго конца сгиба
                              break;
                          }
                          cur = (cur + 1) % nPts;
                          guard++;
                      }

                      if (chain.length >= 3) {
                          const reflectWorldPt = (pt) => {
                              const t = ((pt.x - fPt1.x) * ax + (pt.y - fPt1.y) * ay) / aLenSq;
                              const projX = fPt1.x + t * ax;
                              const projY = fPt1.y + t * ay;
                              return { x: 2 * projX - pt.x, y: 2 * projY - pt.y };
                          };

                          const firstAxisPt = chain.at(0);
                          const lastAxisPt = chain.at(chain.length - 1);
                          savedFoldAxis = {
                              p1: { x: firstAxisPt.x, y: firstAxisPt.y },
                              p2: { x: lastAxisPt.x, y: lastAxisPt.y }
                          };

                          const unfolded = chain.slice();
                          for (let k = chain.length - 2; k >= 1; k--) {
                              unfolded.push(reflectWorldPt(chain.at(k)));
                          }
                          tplPoints = unfolded;
                      }
                  }
              }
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

        // Если сгиб был выбран, но деталь НЕ раскрывалась в разворот — сохраняем локальный отрезок сгиба (без припуска)
        let localFoldEdge = null;
        if (savedFoldWorld && !mirrorFoldChecked) {
            const mapToLocal = (pt) => {
                let lx = pt.x - center.x;
                let ly = pt.y - center.y;
                if (mirrorOXChecked) ly = -ly;
                if (mirrorOYChecked) lx = -lx;
                return { x: lx, y: ly };
            };
            localFoldEdge = {
                p1: mapToLocal(savedFoldWorld.p1),
                p2: mapToLocal(savedFoldWorld.p2)
            };
        }

              const newTemplate = {
          id: 'tpl_' + Date.now(),
          name: name,
          product: product,
          sizes: sizes,
          material: material,
          points: tplPoints,
          halfPoints: savedFoldWorld ? tplPoints.map(pt => ({ x: pt.x, y: pt.y })) : null,
          count: count,
          seamAllowance: seamAllowance,
          grainAngle: grainAngle,
          darts: [],
          notches: [],
          foldEdge: localFoldEdge,
          unfoldedFromAxis: savedFoldAxis,
          sourceFoldSegment: patternFoldSegment ? { start: patternFoldSegment.start, end: patternFoldSegment.end } : null,
          sourceNodeNames: selectedCreationPoints.slice(),
          mirrorOX: mirrorOXChecked,
          mirrorOY: mirrorOYChecked,
          pivotCenter: center
      };
      patternFoldSegment = null;

        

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

               const hasNotchesChecked = document.getElementById('pattern-has-notches')?.checked || false;
        const requestedDartsCount = Math.max(1, parseInt(document.getElementById('pattern-darts-count')?.value, 10) || 1);

        if (hasNotchesChecked) {
            notchCreationActive = true;
            activeTemplateForNotch = newTemplate;
            pendingDartAfterNotch = hasDartsChecked;
            pendingDartsCountAfterNotch = hasDartsChecked ? requestedDartsCount : 0;
            notchCreationPolygonRef = selectedCreationPoints.slice();
            if (btn) btn.classList.add('btn-purple-active');
            currentStatusLog = `Базовое лекало создано! Кликайте по точкам контура для постановки НАДСЕЧЕК, затем нажмите Enter.`;
            patternCreationActive = false;
            selectedCreationPoints = [];
            document.getElementById('pattern-has-darts').checked = false;
            if (document.getElementById('pattern-has-notches')) document.getElementById('pattern-has-notches').checked = false;
            draw();
            return;
        }

        if (hasDartsChecked) {
            dartCreationActive = true;
            activeTemplateForDart = newTemplate;
            remainingDartsCount = requestedDartsCount;
            totalDartsToCreate = requestedDartsCount;
            selectedCreationPoints = [];
            dartExtendSegments = [];
            if (btn) btn.classList.add('btn-purple-active');
            currentStatusLog = `Базовое лекало создано! Обведите внутренний контур 1 из ${totalDartsToCreate} по узлам чертежа.`;
            patternCreationActive = false;
            document.getElementById('pattern-has-darts').checked = false;
            if (document.getElementById('pattern-has-notches')) document.getElementById('pattern-has-notches').checked = false;
            draw();
            return;
        }

        currentStatusLog = `Лекало "${name}" сохранено!`;
    }
        patternCreationActive = false;
    dartCreationActive = false;
    notchCreationActive = false;
    if (btn) btn.classList.remove('btn-purple-active');
    selectedCreationPoints = [];
    document.getElementById('pattern-has-darts').checked = false;
    if (document.getElementById('pattern-has-notches')) document.getElementById('pattern-has-notches').checked = false;
    draw();

}

let notchCreationActive = false;
let activeTemplateForNotch = null;
let pendingDartAfterNotch = false;
let pendingDartsCountAfterNotch = 0;
let notchCreationPolygonRef = [];
let remainingDartsCount = 0;
let totalDartsToCreate = 0;


function addOrToggleNotchAtNode(targetNode) {
    if (!notchCreationActive || !activeTemplateForNotch || !targetNode) return;
    if (!notchCreationPolygonRef.includes(targetNode.name)) {
        currentStatusLog = `Точка ${targetNode.name} не входит в контур лекала! Выберите узел на границе детали.`;
        return;
    }

    const center = activeTemplateForNotch.pivotCenter;
    const mirrorOX = document.getElementById('pattern-mirror-ox')?.checked || false;
    const mirrorOY = document.getElementById('pattern-mirror-oy')?.checked || false;

    let lx = targetNode.x - center.x;
    let ly = targetNode.y - center.y;
    if (mirrorOX) ly = -ly;
    if (mirrorOY) lx = -lx;

    if (!activeTemplateForNotch.notches) activeTemplateForNotch.notches = [];

    // Повторный клик по той же точке удаляет надсечку
    const existIdx = activeTemplateForNotch.notches.findIndex(n => Math.hypot(n.x - lx, n.y - ly) < 2);
    if (existIdx !== -1) {
        activeTemplateForNotch.notches.splice(existIdx, 1);
        currentStatusLog = `Надсечка в точке ${targetNode.name} удалена (всего: ${activeTemplateForNotch.notches.length}). Нажмите Enter для завершения.`;
        return;
    }

    // Вычисляем единичный вектор нормали строго ВО ВНУТРЬ лекала по ближайшему углу полигона
    const pts = activeTemplateForNotch.points;
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < pts.length; i++) {
        const d = Math.hypot(pts[i].x - lx, pts[i].y - ly);
        if (d < bestDist) {
            bestDist = d;
            bestIdx = i;
        }
    }

    const nCount = pts.length;
    const pPrev = pts[(bestIdx - 1 + nCount) % nCount];
    const pCurr = pts[bestIdx];
    const pNext = pts[(bestIdx + 1) % nCount];

    let v1x = pCurr.x - pPrev.x, v1y = pCurr.y - pPrev.y;
    const l1 = Math.hypot(v1x, v1y) || 1;
    v1x /= l1; v1y /= l1;

    let v2x = pNext.x - pCurr.x, v2y = pNext.y - pCurr.y;
    const l2 = Math.hypot(v2x, v2y) || 1;
    v2x /= l2; v2y /= l2;

    // Вектор внутрь лекала (противоположен внешней нормали припусков)
    let inX = -(v1y + v2y);
    let inY = (v1x + v2x);
    let lenIn = Math.hypot(inX, inY);
    if (lenIn < 1e-4) {
        inX = -v1y;
        inY = v1x;
        lenIn = Math.hypot(inX, inY) || 1;
    }
    inX /= lenIn;
    inY /= lenIn;

        activeTemplateForNotch.notches.push({
        x: lx,
        y: ly,
        nx: inX,
        ny: inY,
        nodeName: targetNode.name
    });

    // Если лекало раскрыто от сгиба в обе стороны, добавляем симметричную надсечку на вторую половину
    if (activeTemplateForNotch.unfoldedFromAxis) {
        const axP1 = activeTemplateForNotch.unfoldedFromAxis.p1;
        const axP2 = activeTemplateForNotch.unfoldedFromAxis.p2;
        const ax = axP2.x - axP1.x, ay = axP2.y - axP1.y;
        const aLenSq = ax * ax + ay * ay || 1;
        const reflectWorld = (pt) => {
            const t = ((pt.x - axP1.x) * ax + (pt.y - axP1.y) * ay) / aLenSq;
            return { x: 2 * (axP1.x + t * ax) - pt.x, y: 2 * (axP1.y + t * ay) - pt.y };
        };
        const mirWorld = reflectWorld({ x: targetNode.x, y: targetNode.y });
        if (Math.hypot(mirWorld.x - targetNode.x, mirWorld.y - targetNode.y) > 2) {
            let mlx = mirWorld.x - center.x;
            let mly = mirWorld.y - center.y;
            if (mirrorOX) mly = -mly;
            if (mirrorOY) mlx = -mlx;

            // Отражаем вектор нормали надсечки относительно оси сгиба
            const ux = ax / Math.sqrt(aLenSq), uy = ay / Math.sqrt(aLenSq);
            const dotN = inX * ux + inY * uy;
            const mnx = 2 * dotN * ux - inX;
            const mny = 2 * dotN * uy - inY;

            activeTemplateForNotch.notches.push({
                x: mlx,
                y: mly,
                nx: mnx,
                ny: mny,
                nodeName: targetNode.name + '_m'
            });
        }
    }

    currentStatusLog = `Надсечка добавлена в точке ${targetNode.name} (всего: ${activeTemplateForNotch.notches.length}). Нажмите Enter для продолжения.`;
}

function finalizeNotchCreation() {
    if (!notchCreationActive) return;
    const tpl = activeTemplateForNotch;
    const shouldStartDarts = pendingDartAfterNotch;
    const dartsCount = Math.max(1, pendingDartsCountAfterNotch || 1);
    const notchesCount = tpl && tpl.notches ? tpl.notches.length : 0;

    notchCreationActive = false;
    activeTemplateForNotch = null;
    pendingDartAfterNotch = false;
    pendingDartsCountAfterNotch = 0;
    notchCreationPolygonRef = [];

    if (shouldStartDarts && tpl) {
        dartCreationActive = true;
        activeTemplateForDart = tpl;
        remainingDartsCount = dartsCount;
        totalDartsToCreate = dartsCount;
        selectedCreationPoints = [];
        dartExtendSegments = [];
        const btn = document.getElementById('btn-create-pattern');
        if (btn) btn.classList.add('btn-purple-active');
        currentStatusLog = `Надсечки сохранены (${notchesCount} шт.). Обведите внутренний контур 1 из ${totalDartsToCreate} по узлам чертежа.`;
    } else {
        const btn = document.getElementById('btn-create-pattern');
        if (btn) btn.classList.remove('btn-purple-active');
        currentStatusLog = `Постановка надсечек завершена (${notchesCount} шт.). Лекало "${tpl ? tpl.name : ''}" готово!`;
    }
    draw();
}

// Отрезок прямой, отмеченный двойным кликом как линия сгиба детали при создании лекала
let patternFoldSegment = null;
// Список отрезков внутреннего контура (вытачки), отмеченных двойным кликом для продления до края припуска
let dartExtendSegments = [];

canvas.addEventListener('dblclick', (e) => {
        if (currentWorkScreen === 'patterns') {
        const rectP = canvas.getBoundingClientRect();
        const mxP = (e.clientX - rectP.left - cameraOffset.x) / zoom;
        const myP = (e.clientY - rectP.top - cameraOffset.y) / zoom;
        if (typeof handle3dSewingCanvasDblClick === 'function' && handle3dSewingCanvasDblClick(mxP, myP)) {
            draw();
        }
        return;
    }
    if (currentWorkScreen !== 'design') return;

        const isPatternMode = typeof patternCreationActive !== 'undefined' && patternCreationActive;
    const isDartMode = typeof dartCreationActive !== 'undefined' && dartCreationActive;

    // В стандартном режиме чертежа двойной клик по любой существующей точке делает её активной базовой точкой
    if (!isPatternMode && !isDartMode) {
        const rectD = canvas.getBoundingClientRect();
        const mxD = (e.clientX - rectD.left - cameraOffset.x) / zoom;
        const myD = (e.clientY - rectD.top - cameraOffset.y) / zoom;
        const targetNode = points.find(pt => Math.hypot(pt.x - mxD, pt.y - myD) < (15 / zoom));
        if (targetNode) {
            draggedPoint = null;
            fixedParentPoint = targetNode;
            selectedParentPoint = null;
            currentStatusLog = `Опорная точка переключена на ${targetNode.name}. Продолжайте построение от неё!`;
            draw();
        }
        return;
    }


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
    let foundIsStraight = false;

    for (let c of curves) {
      if (c.type === 'line') {
          const pA = points.find(p => p.name === c.start);
          const pB = points.find(p => p.name === c.end);
          if (pA && pB && distToSeg(mouseX, mouseY, pA.x, pA.y, pB.x, pB.y) < tolerance) {
              foundSeg = { start: c.start, end: c.end };
              foundIsStraight = true;
              break;
          }
          continue;
      }
      const segs = getLineSegments(c);
      if (!segs) continue;
      for (let s of segs) {
          if (distToSeg(mouseX, mouseY, s.x1, s.y1, s.x2, s.y2) < tolerance) {
              foundSeg = { start: c.start, end: c.end };
              foundIsStraight = false;
              break;
          }
      }
      if (foundSeg) break;
  }

    // 2. Проверяем основные прямые линии между parentName и point
    if (!foundSeg) {
        for (let pt of points) {
            if (pt.connect && pt.parentName) {
                const parent = points.find(p => p.name === pt.parentName);
                if (parent && distToSeg(mouseX, mouseY, parent.x, parent.y, pt.x, pt.y) < tolerance) {
                    foundSeg = { start: parent.name, end: pt.name };
                    foundIsStraight = true;
                    break;
                }
            }
        }
    }

    if (!foundSeg) return;

    // В режиме создания лекала двойной клик по прямой задаёт/снимает линию сгиба
    if (isPatternMode) {
        if (!foundIsStraight) {
            currentStatusLog = "Линией сгиба может быть только прямая линия!";
            draw();
            return;
        }
        if (patternFoldSegment &&
            ((patternFoldSegment.start === foundSeg.start && patternFoldSegment.end === foundSeg.end) ||
             (patternFoldSegment.start === foundSeg.end && patternFoldSegment.end === foundSeg.start))) {
            patternFoldSegment = null;
            currentStatusLog = `Отметка сгиба снята с отрезка ${foundSeg.start}–${foundSeg.end}.`;
        } else {
            patternFoldSegment = foundSeg;
            currentStatusLog = `Отрезок ${foundSeg.start}–${foundSeg.end} отмечен как СГИБ ДЕТАЛИ.`;
        }
        draw();
        return;
    }

    // В режиме создания вытачки двойной клик отмечает выход сторон на припуск
    if (isDartMode) {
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
      extendEndpoints: extendEndpoints,
      sourceNodeNames: selectedCreationPoints.slice(),
      sourceExtendSegments: dartExtendSegments.map(s => ({ start: s.start, end: s.end }))
  });


    if (activeTemplateForDart.unfoldedFromAxis) {
        const axP1 = activeTemplateForDart.unfoldedFromAxis.p1;
        const axP2 = activeTemplateForDart.unfoldedFromAxis.p2;
        const ax = axP2.x - axP1.x, ay = axP2.y - axP1.y;
        const aLenSq = ax * ax + ay * ay || 1;
        const mirrorOX = document.getElementById('pattern-mirror-ox')?.checked || false;
        const mirrorOY = document.getElementById('pattern-mirror-oy')?.checked || false;

        const reflectLocalPt = (lPt) => {
            let wx = (mirrorOY ? -lPt.x : lPt.x) + center.x;
            let wy = (mirrorOX ? -lPt.y : lPt.y) + center.y;
            const t = ((wx - axP1.x) * ax + (wy - axP1.y) * ay) / aLenSq;
            const rwx = 2 * (axP1.x + t * ax) - wx;
            const rwy = 2 * (axP1.y + t * ay) - wy;
            let lx = rwx - center.x;
            let ly = rwy - center.y;
            if (mirrorOX) ly = -ly;
            if (mirrorOY) lx = -lx;
            return { x: lx, y: ly };
        };

        activeTemplateForDart.darts.push({
            poly: localDartPoly.map(reflectLocalPt),
            extendEndpoints: extendEndpoints.map(ep => ({
                p1: reflectLocalPt(ep.p1),
                p2: reflectLocalPt(ep.p2)
            }))
        });
    }

        const builtNumber = totalDartsToCreate - remainingDartsCount + 1;
    remainingDartsCount = Math.max(0, remainingDartsCount - 1);

    // Сбрасываем выделение узлов и сторон прошлого контура, чтобы он исчез с чертежа
    selectedCreationPoints = [];
    dartExtendSegments = [];

    if (remainingDartsCount > 0) {
        const nextNumber = builtNumber + 1;
        currentStatusLog = `Внутренний контур ${builtNumber} из ${totalDartsToCreate} построен! Можете строить новый контур (${nextNumber} из ${totalDartsToCreate}, осталось: ${remainingDartsCount}).`;
        draw();
        return;
    }

    currentStatusLog = `Все внутренние контуры (${totalDartsToCreate} шт.) интегрированы в лекало "${activeTemplateForDart.name}"!`;
    dartCreationActive = false;
    activeTemplateForDart = null;
    remainingDartsCount = 0;
    totalDartsToCreate = 0;
    document.getElementById('btn-create-pattern').classList.remove('btn-purple-active');
    draw();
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

    // 1. Показываем переключатель сгиба, если у лекала есть ось сгиба (foldEdge или unfoldedFromAxis)
    const foldGroup = document.getElementById('pattern-fold-group');
    const foldCb = document.getElementById('pattern-mirror-fold');
    const hasFoldCapability = Boolean(tpl.foldEdge || tpl.unfoldedFromAxis || tpl.sourceFoldSegment);
    if (foldGroup && foldCb) {
        foldGroup.style.display = hasFoldCapability ? 'flex' : 'none';
        foldCb.checked = Boolean(tpl.unfoldedFromAxis);
    }

    // 2. Сбрасываем галочки добавления новых надсечек и вытачек перед редактированием
    const notchCb = document.getElementById('pattern-has-notches');
    const dartCb = document.getElementById('pattern-has-darts');
    const dartsCountInput = document.getElementById('pattern-darts-count');
    if (notchCb) notchCb.checked = false;
    if (dartCb) dartCb.checked = false;
    if (dartsCountInput) dartsCountInput.value = 1;

    // 3. Добавляем/обновляем панель быстрой очистки существующих надсечек и вытачек у редактируемой детали
    let editCleanupBar = document.getElementById('edit-pattern-cleanup-bar');
    const modalContent = document.querySelector('#pattern-params-overlay .modal-window');
    if (!editCleanupBar && modalContent) {
        editCleanupBar = document.createElement('div');
        editCleanupBar.id = 'edit-pattern-cleanup-bar';
        editCleanupBar.style.cssText = 'display: flex; gap: 6px; flex-wrap: wrap; margin-top: 4px;';
        const actionsRow = modalContent.querySelector('.modal-actions');
        if (actionsRow) modalContent.insertBefore(editCleanupBar, actionsRow);
    }
    if (editCleanupBar) {
        const nCnt = tpl.notches ? tpl.notches.length : 0;
        const dCnt = tpl.darts ? tpl.darts.length : 0;
        editCleanupBar.style.display = (nCnt > 0 || dCnt > 0) ? 'flex' : 'none';
        editCleanupBar.innerHTML = '';
        if (nCnt > 0) {
            const btnClearN = document.createElement('button');
            btnClearN.type = 'button';
            btnClearN.style.cssText = 'font-size: 11px; padding: 4px 8px; background: #fff0f5; color: #ad1457; border: 1px solid #e96a96;';
            btnClearN.textContent = `Удалить надсечки (${nCnt} шт.)`;
            btnClearN.onclick = () => {
                tpl.notches = new Array();
                btnClearN.remove();
                currentStatusLog = `Все надсечки лекала «${tpl.name}» удалены.`;
                draw();
            };
            editCleanupBar.appendChild(btnClearN);
        }
        if (dCnt > 0) {
            const btnClearD = document.createElement('button');
            btnClearD.type = 'button';
            btnClearD.style.cssText = 'font-size: 11px; padding: 4px 8px; background: #fff0f5; color: #ad1457; border: 1px solid #e96a96;';
            btnClearD.textContent = `Удалить вытачки (${dCnt} шт.)`;
            btnClearD.onclick = () => {
                tpl.darts = new Array();
                btnClearD.remove();
                currentStatusLog = `Все вытачки лекала «${tpl.name}» удалены.`;
                draw();
            };
            editCleanupBar.appendChild(btnClearD);
        }
    }

    const confirmBtn = document.querySelector('#pattern-params-overlay .btn-confirm');
    const originalClick = confirmBtn.getAttribute('onclick');
    confirmBtn.setAttribute('onclick', 'saveEditedPatternParams();');
    document.getElementById('pattern-params-overlay').style.display = 'flex';

    window.editPatternModalCleanup = () => {
        confirmBtn.setAttribute('onclick', originalClick);
        if (editCleanupBar) editCleanupBar.style.display = 'none';
    };
}

function applyFoldStateToExistingTemplate(tpl, wantUnfolded) {
    if (!tpl) return;
    const isCurrentlyUnfolded = Boolean(tpl.unfoldedFromAxis);
    if (wantUnfolded === isCurrentlyUnfolded) return;

    // Случай 1: Деталь была со сгибом (половинка) -> разворачиваем в цельную симметричную деталь
    if (wantUnfolded && tpl.foldEdge && tpl.foldEdge.p1 && tpl.foldEdge.p2) {
        if (!tpl.halfPoints) {
            tpl.halfPoints = tpl.points.map(pt => ({ x: pt.x, y: pt.y }));
        }
        const f1 = tpl.foldEdge.p1;
        const f2 = tpl.foldEdge.p2;
        const ax = f2.x - f1.x;
        const ay = f2.y - f1.y;
        const aLen = Math.hypot(ax, ay) || 1;
        const aLenSq = aLen * aLen;
        const ux = ax / aLen, uy = ay / aLen;

        const signedDist = (pt) => (pt.x - f1.x) * uy - (pt.y - f1.y) * ux;
        const eps = 2.0;
        let maxAbs = 0, bodySign = 1;
        tpl.points.forEach(pt => {
            const sd = signedDist(pt);
            if (Math.abs(sd) > maxAbs) { maxAbs = Math.abs(sd); bodySign = sd >= 0 ? 1 : -1; }
        });

        const nPts = tpl.points.length;
        const isBody = tpl.points.map(pt => (signedDist(pt) * bodySign) > eps);
        let startIdx = -1;
        for (let i = 0; i < nPts; i++) {
            if (!isBody.at(i) && isBody.at((i + 1) % nPts)) { startIdx = i; break; }
        }

        if (startIdx !== -1 && maxAbs > eps) {
            const chain = new Array();
            chain.push({ x: tpl.points.at(startIdx).x, y: tpl.points.at(startIdx).y });
            let cur = (startIdx + 1) % nPts, guard = 0;
            while (guard <= nPts) {
                const pt = tpl.points.at(cur);
                chain.push({ x: pt.x, y: pt.y });
                if (!isBody.at(cur)) break;
                cur = (cur + 1) % nPts;
                guard++;
            }

            if (chain.length >= 3) {
                const reflectLocal = (pt) => {
                    const t = ((pt.x - f1.x) * ax + (pt.y - f1.y) * ay) / aLenSq;
                    return { x: 2 * (f1.x + t * ax) - pt.x, y: 2 * (f1.y + t * ay) - pt.y };
                };

                const unfolded = chain.slice();
                for (let k = chain.length - 2; k >= 1; k--) {
                    unfolded.push(reflectLocal(chain.at(k)));
                }

                let clockSum = 0;
                for (let i = 0; i < unfolded.length; i++) {
                    const p1 = unfolded.at(i), p2 = unfolded.at((i + 1) % unfolded.length);
                    clockSum += (p2.x - p1.x) * (p2.y + p1.y);
                }
                if (clockSum > 0) unfolded.reverse();

                tpl.points = unfolded;
                tpl.savedLocalFoldEdge = { p1: { x: f1.x, y: f1.y }, p2: { x: f2.x, y: f2.y } };
                tpl.unfoldedFromAxis = {
                    p1: { x: f1.x + (tpl.pivotCenter?.x || 0), y: f1.y + (tpl.pivotCenter?.y || 0) },
                    p2: { x: f2.x + (tpl.pivotCenter?.x || 0), y: f2.y + (tpl.pivotCenter?.y || 0) }
                };
                tpl.foldEdge = null;
            }
        }
        return;
    }

    // Случай 2: Деталь была развёрнута -> возвращаем обратно в половинку со сгибом
    if (!wantUnfolded && isCurrentlyUnfolded) {
        if (tpl.halfPoints && tpl.halfPoints.length >= 3) {
            tpl.points = tpl.halfPoints.map(pt => ({ x: pt.x, y: pt.y }));
        }
        if (tpl.savedLocalFoldEdge) {
            tpl.foldEdge = {
                p1: { x: tpl.savedLocalFoldEdge.p1.x, y: tpl.savedLocalFoldEdge.p1.y },
                p2: { x: tpl.savedLocalFoldEdge.p2.x, y: tpl.savedLocalFoldEdge.p2.y }
            };
        }
        tpl.unfoldedFromAxis = null;
    }
}

function saveEditedPatternParams() {
    if (!selectedPatternInstance) return;
    const tpl = patternTemplates.find(t => t.id === selectedPatternInstance.templateId);
    if (!tpl) return;

    tpl.name = document.getElementById('pattern-meta-name').value || tpl.name;
    if (document.getElementById('pattern-meta-product')) tpl.product = document.getElementById('pattern-meta-product').value.trim();
    if (document.getElementById('pattern-meta-sizes')) tpl.sizes = document.getElementById('pattern-meta-sizes').value.trim();
    if (document.getElementById('pattern-meta-material')) tpl.material = document.getElementById('pattern-meta-material').value.trim();
    tpl.count = parseInt(document.getElementById('pattern-meta-count').value) || 1;
    tpl.seamAllowance = parseFloat(document.getElementById('pattern-seam-allowance').value) || 0;
    const editGrainInput = parseFloat(document.getElementById('pattern-grain-angle').value);
    tpl.grainAngle = isNaN(editGrainInput) ? 90 : editGrainInput;

    // Применяем изменение сгиба/разворота, если у детали есть ось сгиба
    const foldGroup = document.getElementById('pattern-fold-group');
    const foldCb = document.getElementById('pattern-mirror-fold');
    if (foldGroup && foldGroup.style.display !== 'none' && foldCb) {
        applyFoldStateToExistingTemplate(tpl, foldCb.checked);
    }

    const wantNotches = document.getElementById('pattern-has-notches')?.checked || false;
    const wantDarts = document.getElementById('pattern-has-darts')?.checked || false;
    const requestedDartsCount = Math.max(1, parseInt(document.getElementById('pattern-darts-count')?.value, 10) || 1);

    document.getElementById('pattern-params-overlay').style.display = 'none';
    if (typeof window.editPatternModalCleanup === 'function') window.editPatternModalCleanup();
    if (document.getElementById('pattern-has-notches')) document.getElementById('pattern-has-notches').checked = false;
    if (document.getElementById('pattern-has-darts')) document.getElementById('pattern-has-darts').checked = false;

    // Если пользователь отметил добавление надсечек или достройку вытачек — переключаем на лист «Чертеж»
    if (wantNotches || wantDarts) {
        const restoredInstanceId = selectedPatternInstance.id;
        switchWorkScreen('design');
        selectedPatternInstance = patternInstances.find(i => i.id === restoredInstanceId) || null;

        // Находим узлы чертежа, относящиеся к контуру этого лекала
        let contourNodeNames = (tpl.sourceNodeNames || new Array()).filter(n => points.some(p => p.name === n));
        if (contourNodeNames.length === 0) {
            const c = tpl.pivotCenter || { x: 0, y: 0 };
            tpl.points.forEach(lPt => {
                const wx = c.x + (tpl.mirrorOY ? -lPt.x : lPt.x);
                const wy = c.y + (tpl.mirrorOX ? -lPt.y : lPt.y);
                const hit = points.find(p => Math.hypot(p.x - wx, p.y - wy) < 4);
                if (hit && !contourNodeNames.includes(hit.name)) contourNodeNames.push(hit.name);
            });
        }

        if (wantNotches) {
            if (contourNodeNames.length === 0) {
                currentStatusLog = "Узлы этого лекала не найдены на чертеже — сначала нажмите «Перенести на чертеж».";
                draw();
                return;
            }
            notchCreationActive = true;
            activeTemplateForNotch = tpl;
            pendingDartAfterNotch = wantDarts;
            pendingDartsCountAfterNotch = wantDarts ? requestedDartsCount : 0;
            notchCreationPolygonRef = contourNodeNames;
            const btn = document.getElementById('btn-create-pattern');
            if (btn) btn.classList.add('btn-purple-active');
            currentStatusLog = `Редактирование «${tpl.name}»: кликайте по узлам контура для добавления/снятия НАДСЕЧЕК, затем Enter.`;
            draw();
            return;
        }

        if (wantDarts) {
            dartCreationActive = true;
            activeTemplateForDart = tpl;
            remainingDartsCount = requestedDartsCount;
            totalDartsToCreate = requestedDartsCount;
            selectedCreationPoints = new Array();
            dartExtendSegments = new Array();
            const btn = document.getElementById('btn-create-pattern');
            if (btn) btn.classList.add('btn-purple-active');
            currentStatusLog = `Редактирование «${tpl.name}»: обведите дополнительную вытачку 1 из ${totalDartsToCreate} по узлам чертежа.`;
            draw();
            return;
        }
    }

    if (typeof rebuild3dSewingVisualLines === 'function') rebuild3dSewingVisualLines();
    if (typeof update3dSeamsUI === 'function') update3dSeamsUI();
    currentStatusLog = `Параметры лекала "${tpl.name}" успешно обновлены.`;
    draw();
}



function deleteSelectedPatternInstance() {
    if (!selectedPatternInstance) { currentStatusLog = "Сначала выберите деталь кликом мыши!"; draw(); return; }
    const targetTemplateId = selectedPatternInstance.templateId;

    if (typeof garmentSeams3D !== 'undefined' && Array.isArray(garmentSeams3D)) {
        garmentSeams3D = garmentSeams3D.filter(s =>
            s.edgeA?.templateId !== targetTemplateId && s.edgeB?.templateId !== targetTemplateId
        );
        if (typeof active3dSeamIndex !== 'undefined') active3dSeamIndex = garmentSeams3D.length > 0 ? 0 : -1;
        if (typeof pending3dSewingEdgeA !== 'undefined') pending3dSewingEdgeA = null;
        if (typeof update3dSeamsUI === 'function') update3dSeamsUI();
        if (typeof rebuild3dSewingVisualLines === 'function') rebuild3dSewingVisualLines();
    }

    if (typeof removeSelected3dGarmentPiece === 'function') {
        removeSelected3dGarmentPiece();
    }

    patternInstances = patternInstances.filter(inst => inst.templateId !== targetTemplateId);
    layoutInstances = layoutInstances.filter(inst => inst.templateId !== targetTemplateId);
    patternTemplates = patternTemplates.filter(tpl => tpl.id !== targetTemplateId);
    selectedPatternInstance = null;
    currentStatusLog = "Лекало и связанные с ним швы сшивания удалены.";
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
                notches: originalTpl.notches ? originalTpl.notches.map(n => ({ ...n })) : [],
                        foldEdge: originalTpl.foldEdge ? { p1: { ...originalTpl.foldEdge.p1 }, p2: { ...originalTpl.foldEdge.p2 } } : null,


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

function mirrorSelectedPatternInstance() {
    if (!selectedPatternInstance) {
        currentStatusLog = "Сначала кликните по лекалу, чтобы отзеркалить его!";
        draw();
        return;
    }

    const tpl = patternTemplates.find(t => t.id === selectedPatternInstance.templateId);
    if (!tpl || !tpl.points || tpl.points.length < 3) return;

    // Отражаем контур по горизонтали (X -> -X) и разворачиваем порядок обхода, чтобы припуски оставались снаружи
    tpl.points = tpl.points.map(pt => ({ x: -pt.x, y: pt.y })).reverse();

    // Отражаем внутренние вытачки
    if (tpl.darts && tpl.darts.length > 0) {
        tpl.darts = tpl.darts.map(dItem => {
            if (Array.isArray(dItem)) {
                return dItem.map(pt => ({ x: -pt.x, y: pt.y })).reverse();
            }
            const mirroredPoly = (dItem.poly || new Array()).map(pt => ({ x: -pt.x, y: pt.y })).reverse();
            const mirroredExt = (dItem.extendEndpoints || new Array()).map(ep => ({
                p1: { x: -ep.p1.x, y: ep.p1.y },
                p2: { x: -ep.p2.x, y: ep.p2.y }
            }));
            return Object.assign({}, dItem, { poly: mirroredPoly, extendEndpoints: mirroredExt });
        });
    }

    // Отражаем надсечки
    if (tpl.notches && tpl.notches.length > 0) {
        tpl.notches = tpl.notches.map(n => Object.assign({}, n, {
            x: -n.x,
            nx: -n.nx
        }));
    }

    // Отражаем линию сгиба (если задана)
    if (tpl.foldEdge && tpl.foldEdge.p1 && tpl.foldEdge.p2) {
        tpl.foldEdge = {
            p1: { x: -tpl.foldEdge.p1.x, y: tpl.foldEdge.p1.y },
            p2: { x: -tpl.foldEdge.p2.x, y: tpl.foldEdge.p2.y }
        };
    }

    // Отражаем угол долевой нити
    if (typeof tpl.grainAngle === 'number') {
        tpl.grainAngle = (180 - tpl.grainAngle + 360) % 360;
    }

    if (typeof rebuild3dSewingVisualLines === 'function') rebuild3dSewingVisualLines();
    if (typeof update3dSeamsUI === 'function') update3dSeamsUI();

    currentStatusLog = `Лекало «${tpl.name}» отзеркалено по горизонтали!`;
    draw();
    // --- ОБРАТНЫЙ ПЕРЕНОС ВЫДЕЛЕННОГО ЛЕКАЛА НА ЛИСТ «ЧЕРТЕЖ» ---
function fitCubicBezierToChain(chainPts) {
  const m = chainPts.length;
  const p0 = chainPts.at(0);
  const p3 = chainPts.at(m - 1);
  const fallback = {
      cpX: p0.x + (p3.x - p0.x) * 0.33,
      cpY: p0.y + (p3.y - p0.y) * 0.33,
      cp2X: p0.x + (p3.x - p0.x) * 0.66,
      cp2Y: p0.y + (p3.y - p0.y) * 0.66
  };
  if (m < 4) return fallback;

  const u = new Float64Array(m);
  let totalLen = 0;
  for (let i = 1; i < m; i++) {
      totalLen += Math.hypot(chainPts.at(i).x - chainPts.at(i - 1).x, chainPts.at(i).y - chainPts.at(i - 1).y);
      u[i] = totalLen;
  }
  if (totalLen < 1e-4) return fallback;
  for (let i = 1; i < m; i++) u[i] /= totalLen;

  let c00 = 0, c01 = 0, c11 = 0, x0 = 0, x1 = 0, y0 = 0, y1 = 0;
  for (let i = 1; i < m - 1; i++) {
      const t = u[i], mt = 1 - t;
      const b0 = mt * mt * mt, b1 = 3 * mt * mt * t, b2 = 3 * mt * t * t, b3 = t * t * t;
      c00 += b1 * b1; c01 += b1 * b2; c11 += b2 * b2;
      const rx = chainPts.at(i).x - (b0 * p0.x + b3 * p3.x);
      const ry = chainPts.at(i).y - (b0 * p0.y + b3 * p3.y);
      x0 += b1 * rx; x1 += b2 * rx; y0 += b1 * ry; y1 += b2 * ry;
  }

  const det = c00 * c11 - c01 * c01;
  if (Math.abs(det) < 1e-6) return fallback;

  const cp1x = (x0 * c11 - x1 * c01) / det;
  const cp1y = (y0 * c11 - y1 * c01) / det;
  const cp2x = (c00 * x1 - c01 * x0) / det;
  const cp2y = (c00 * y1 - c01 * y0) / det;

  if (Math.hypot(cp1x - p0.x, cp1y - p0.y) > totalLen * 1.2 || Math.hypot(cp2x - p3.x, cp2y - p3.y) > totalLen * 1.2) {
      return fallback;
  }
  return { cpX: cp1x, cpY: cp1y, cp2X: cp2x, cp2Y: cp2y };
}

function transferSelectedPatternToDraft() {
  if (!selectedPatternInstance) {
      currentStatusLog = "Сначала кликните по лекалу на листе «Лекала», чтобы перенести его на чертёж!";
      draw();
      return;
  }

  const tpl = patternTemplates.find(t => t.id === selectedPatternInstance.templateId);
  if (!tpl || !tpl.points || tpl.points.length < 3) return;

  const localCenter = getPolygonCenter(tpl.points);
  const isMir = Boolean(selectedPatternInstance.isMirrored);

  // Переводим локальные вершины лекала в абсолютные координаты с учётом отражения
  const mapLocalToScreen = (pt) => {
      const mirY = isMir ? (localCenter.y - (pt.y - localCenter.y)) : pt.y;
      return { x: pt.x, y: mirY };
  };

  const rawPoly = tpl.points.map(mapLocalToScreen);

  // Определяем целевую позицию на листе «Чертеж» (справа от существующих точек, чтобы не накладываться)
  let targetOffsetX = 400;
  let targetOffsetY = 300;
  if (points.length > 1) {
      let maxDraftX = -Infinity, sumDraftY = 0;
      points.forEach(p => {
          if (p.x > maxDraftX) maxDraftX = p.x;
          sumDraftY += p.y;
      });
      let minPolyX = Infinity;
      rawPoly.forEach(p => { if (p.x < minPolyX) minPolyX = p.x; });
      targetOffsetX = maxDraftX - minPolyX + 120;
      targetOffsetY = sumDraftY / points.length;
  } else if (points.length === 1 && points.at(0).name === 'A0' && curves.length === 0) {
      // Если на чертеже только пустая стартовая точка A0 — заменяем её новой конструкцией
      points = new Array();
  }

  const toDraftWorld = (pt) => ({
      x: pt.x + targetOffsetX,
      y: pt.y + targetOffsetY
  });

  const draftPoly = rawPoly.map(toDraftWorld);

  // Выделяем опорные угловые вершины полигона (отделяем прямые и углы от дискретизированных дуг)
  const buildSmartContourOnDraft = (polyPts, closeLoop = true) => {
      const n = polyPts.length;
      if (n < 3) return null;

      const cornerIndices = new Array();
      for (let i = 0; i < n; i++) {
          const pPrev = polyPts.at((i - 1 + n) % n);
          const pCurr = polyPts.at(i);
          const pNext = polyPts.at((i + 1) % n);

          const v1x = pCurr.x - pPrev.x, v1y = pCurr.y - pPrev.y;
          const v2x = pNext.x - pCurr.x, v2y = pNext.y - pCurr.y;
          const l1 = Math.hypot(v1x, v1y);
          const l2 = Math.hypot(v2x, v2y);

          if (l1 < 1e-4 || l2 < 1e-4) continue;
          const cosA = (v1x * v2x + v1y * v2y) / (l1 * l2);

          // Угол излома > ~20° или длинный прямой сегмент (> 22 px) считаем опорным узлом
          if (cosA < 0.94 || l1 > 22 || l2 > 22) {
              cornerIndices.push(i);
          }
      }

      if (cornerIndices.length < 3) {
          cornerIndices.length = 0;
          for (let i = 0; i < n; i++) cornerIndices.push(i);
      }

      // Создаём узлы чертежа в опорных вершинах
      const createdNodes = new Array();
      for (let k = 0; k < cornerIndices.length; k++) {
          const pt = polyPts.at(cornerIndices.at(k));
          const nodeName = 'A' + points.length;
          const prevNode = k > 0 ? createdNodes.at(k - 1) : null;
          const newNode = {
              x: pt.x,
              y: pt.y,
              name: nodeName,
              connect: Boolean(prevNode),
              parentName: prevNode ? prevNode.name : null
          };
          points.push(newNode);
          createdNodes.push(newNode);
      }

      // Соединяем узлы прямыми или плавными кривыми Безье
      const cCount = cornerIndices.length;
      const limit = closeLoop ? cCount : (cCount - 1);
      for (let k = 0; k < limit; k++) {
          const idxStart = cornerIndices.at(k);
          const idxEnd = cornerIndices.at((k + 1) % cCount);
          const nodeA = createdNodes.at(k);
          const nodeB = createdNodes.at((k + 1) % cCount);

          const chain = new Array();
          let cur = idxStart;
          let guard = 0;
          while (guard <= n) {
              chain.push(polyPts.at(cur));
              if (cur === idxEnd) break;
              cur = (cur + 1) % n;
              guard++;
          }

          if (chain.length > 3) {
              const bez = fitCubicBezierToChain(chain);
              curves.push({
                  type: 'bezier',
                  start: nodeA.name,
                  end: nodeB.name,
                  cpX: bez.cpX,
                  cpY: bez.cpY,
                  cp2X: bez.cp2X,
                  cp2Y: bez.cp2Y
              });
          } else if (k === cCount - 1 && closeLoop) {
              // Замыкающий прямой отрезок контура
              curves.push({
                  type: 'line',
                  start: nodeA.name,
                  end: nodeB.name
              });
          }
      }

      return createdNodes;
  };

  // 1. Строим внешний контур лекала на чертеже
  const mainNodes = buildSmartContourOnDraft(draftPoly, true);

  // 2. Переносим внутренние контуры (вытачки), если они есть в паспорте лекала
  if (tpl.darts && tpl.darts.length > 0) {
      tpl.darts.forEach(dartItem => {
          const rawDart = Array.isArray(dartItem) ? dartItem : (dartItem.poly || new Array());
          if (rawDart.length >= 3) {
              const draftDartPoly = rawDart.map(pt => toDraftWorld(mapLocalToScreen(pt)));
              buildSmartContourOnDraft(draftDartPoly, true);
          }
      });
  }

  const pieceName = tpl.name;
  switchWorkScreen('design');

  if (mainNodes && mainNodes.length > 0) {
      fixedParentPoint = mainNodes.at(mainNodes.length - 1);
      cameraOffset = {
          x: (canvas.width / 2) - targetOffsetX,
          y: (canvas.height / 2) - targetOffsetY
      };
  }

  currentStatusLog = `Лекало «${pieceName}» перенесено на лист «Чертеж» (опорных узлов: ${mainNodes ? mainNodes.length : 0}).`;
  draw();
}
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

  // Находим соседей, соединённых через Shift-линии в массиве curves
  const connectedShiftNeighbors = new Array();
  curves.forEach(c => {
      if (c.type === 'line') {
          if (c.start === ptToDelete.name) connectedShiftNeighbors.push(c.end);
          else if (c.end === ptToDelete.name) connectedShiftNeighbors.push(c.start);
      }
  });

  points = points.filter((_, idx) => idx !== nodePendingDeleteIndex);
  curves = curves.filter(c => c.start !== ptToDelete.name && c.end !== ptToDelete.name);
  circles = circles.filter(circle => circle.nodeName !== ptToDelete.name);

  if (action === 'reconnect' && connectedShiftNeighbors.length === 2) {
      curves.push({ type: 'line', start: connectedShiftNeighbors.at(0), end: connectedShiftNeighbors.at(1) });
  }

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
        if (e.button === 0 && typeof propGradingState !== 'undefined' && propGradingState.active) {
        const tolerance = 12 / zoom;
        const distToSegProp = (px, py, x1, y1, x2, y2) => {
            const dx = x2 - x1, dy = y2 - y1, lenSq = dx * dx + dy * dy;
            if (lenSq === 0) return Math.hypot(px - x1, py - y1);
            let t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
            return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
        };

        let clickedLine = null;

        for (let c of curves) {
            const segs = getLineSegments(c);
            if (!segs) continue;
            for (let s of segs) {
                if (distToSegProp(mouseX, mouseY, s.x1, s.y1, s.x2, s.y2) < tolerance) {
                    clickedLine = { start: c.start, end: c.end };
                    break;
                }
            }
            if (clickedLine) break;
        }

        if (!clickedLine) {
            for (let i = 0; i < points.length; i++) {
                const pt = points[i];
                if (pt.connect && pt.parentName) {
                    const parent = points.find(p => p.name === pt.parentName);
                    if (parent && distToSegProp(mouseX, mouseY, parent.x, parent.y, pt.x, pt.y) < tolerance) {
                        clickedLine = { start: parent.name, end: pt.name };
                        break;
                    }
                }
            }
        }

        if (clickedLine) {
            const existIdx = propGradingState.currentLines.findIndex(l =>
                (l.start === clickedLine.start && l.end === clickedLine.end) ||
                (l.start === clickedLine.end && l.end === clickedLine.start)
            );
            if (existIdx !== -1) {
                propGradingState.currentLines.splice(existIdx, 1);
                currentStatusLog = `Участок ${clickedLine.start}–${clickedLine.end} убран из текущей зоны.`;
            } else {
                propGradingState.currentLines.push(clickedLine);
                currentStatusLog = `Выделен участок ${clickedLine.start}–${clickedLine.end}. Нажмите Enter для перехода дальше.`;
            }
            updatePropGradingBannerUI();
            draw();
            return;
        }
    }




      if (e.button === 0 && typeof selectLinesMode !== 'undefined' && selectLinesMode) {
      const tolerance = 10 / zoom;
      const distanceToSegment = (px, py, x1, y1, x2, y2) => {
          const dx = x2 - x1;
          const dy = y2 - y1;
          const lenSq = dx * dx + dy * dy;
          if (lenSq === 0) return Math.hypot(px - x1, py - y1);
          let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
          t = Math.max(0, Math.min(1, t));
          return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
      };

      // 1. Проверяем захват усиков Безье или маркеров дуг у уже выделенных кривых
      const selCurves = getSelectedCurvesList();
      for (let c of selCurves) {
          if (c.type === 'arc' && Math.hypot(c.cpX - mouseX, c.cpY - mouseY) < (12 / zoom)) {
              draggedCurveControl = c;
              return;
          }
          if (c.type === 'bezier') {
              if (Math.hypot(c.cpX - mouseX, c.cpY - mouseY) < (11 / zoom)) {
                  draggedHandle = 'cp1';
                  activeHandlePoint = c;
                  return;
              }
              if (Math.hypot(c.cp2X - mouseX, c.cp2Y - mouseY) < (11 / zoom)) {
                  draggedHandle = 'cp2';
                  activeHandlePoint = c;
                  return;
              }
          }
      }

      // 2. Ищем, попал ли клик в окружность, кривую или отрезок
      let clickedItem = null;
      if (typeof circles !== 'undefined') {
          for (let idx = 0; idx < circles.length; idx++) {
              const centerNode = points.find(p => p.name === circles.at(idx).nodeName);
              if (centerNode) {
                  const radiusPx = circles.at(idx).radius * PIXELS_PER_CM;
                  if (Math.abs(Math.hypot(mouseX - centerNode.x, mouseY - centerNode.y) - radiusPx) < tolerance) {
                      clickedItem = { isCircle: true, circleIndex: idx, start: circles.at(idx).nodeName, end: circles.at(idx).nodeName };
                      break;
                  }
              }
          }
      }

      if (!clickedItem) {
          for (let c of curves) {
              const segs = getLineSegments(c);
              if (!segs) continue;
              for (let s of segs) {
                  if (distanceToSegment(mouseX, mouseY, s.x1, s.y1, s.x2, s.y2) < tolerance) {
                      clickedItem = { start: c.start, end: c.end };
                      break;
                  }
              }
              if (clickedItem) break;
          }
      }

      if (!clickedItem) {
          for (let i = 0; i < points.length; i++) {
              const pt = points.at(i);
              if (pt.connect && pt.parentName) {
                  const parent = points.find(p => p.name === pt.parentName);
                  if (parent && distanceToSegment(mouseX, mouseY, parent.x, parent.y, pt.x, pt.y) < tolerance) {
                      clickedItem = { start: parent.name, end: pt.name };
                      break;
                  }
              }
          }
      }

      const isAlreadySelected = clickedItem && selectedDesignLines.some(l =>
          clickedItem.isCircle
              ? (l.isCircle && l.circleIndex === clickedItem.circleIndex)
              : (!l.isCircle && ((l.start === clickedItem.start && l.end === clickedItem.end) || (l.start === clickedItem.end && l.end === clickedItem.start)))
      );

          const selectedPoints = getUniquePointsInSelection();
    const hitNodeObj = selectedPoints.find(p => Math.hypot(mouseX - p.x, mouseY - p.y) < (16 / zoom));

    // 2.5. Если активен режим «Отвод» — выбираем опорную точку или вращаем вокруг неё мышью
    if (subpathPivotMode) {
        if (hitNodeObj) {
            subpathPivotNodeName = hitNodeObj.name;
            subpathRotationAngleDeg = 0;
            const slider = document.getElementById('subpath-rotation-slider');
            const lbl = document.getElementById('lbl-subpath-rot-angle');
            if (slider) slider.value = 0;
            if (lbl) lbl.textContent = '0°';
            ensureSubpathRotationControls();
            currentStatusLog = `Опорная точка отвода установлена: ${hitNodeObj.name}. Крутите ползунок или тяните край участка мышью!`;
            draw();
            return;
        }
        if (subpathPivotNodeName && (isAlreadySelected || selectedPoints.length > 0)) {
            const pPivot = points.find(p => p.name === subpathPivotNodeName);
            if (pPivot && isAlreadySelected) {
                isRotatingSubpath = true;
                subpathRotateLastAngle = Math.atan2(mouseY - pPivot.y, mouseX - pPivot.x) * (180 / Math.PI);
                return;
            }
        }
    }

    // 3. Если кликнули на уже выделенный элемент или узел выделения — готовимся к перетаскиванию всей группы
    if (isAlreadySelected || hitNodeObj) {
        isDraggingSubpath = true;
        subpathDragStartMouse = { x: mouseX, y: mouseY };
        subpathClickCandidate = clickedItem;
        subpathDragMoved = false;
        return;
    }

    // 4. Если кликнули по новому элементу — добавляем его в выделение
    if (clickedItem) {
        selectedDesignLines.push(clickedItem);
        const subpathWin = document.getElementById('selection-control-window');
        if (subpathWin) {
            subpathWin.style.display = selectedDesignLines.length > 0 ? 'flex' : 'none';
            ensureSubpathRotationControls();
        }
        currentStatusLog = `Выделено элементов: ${selectedDesignLines.length}. Тяните мышью для переноса.`;
        draw();
        return;
    }

      // 5. Если кликнули по пустому месту — запускаем выделение прямоугольной рамкой
      isMarqueeSelecting = true;
      marqueeStartWorld = { x: mouseX, y: mouseY };
      marqueeCurrentWorld = { x: mouseX, y: mouseY };
      draw();
      return;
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
                           if (currentWorkScreen === 'patterns' && typeof is3dSewingMode !== 'undefined' && is3dSewingMode) {
                if (typeof tryStartDrag3dSeamHandle === 'function' && tryStartDrag3dSeamHandle(mouseX, mouseY)) {
                    draw();
                    return;
                }
                if (typeof handle3dSewingCanvasClick === 'function' && handle3dSewingCanvasClick(mouseX, mouseY)) {
                    draw();
                    return;
                }
            }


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

               if (typeof notchCreationActive !== 'undefined' && notchCreationActive) {
            const targetNode = points.find(pt => Math.hypot(pt.x - mouseX, pt.y - mouseY) < (15 / zoom));
            if (targetNode) {
                addOrToggleNotchAtNode(targetNode);
            }
            draw();
            return;
        }
              // В режиме корректировки существующего лекала разрешаем свободно двигать любые точки (и контура, и вытачек) и усики кривых
      if (patternCreationActive && typeof editingPatternTemplateId !== 'undefined' && editingPatternTemplateId) {
          const targetNode = points.find(pt => Math.hypot(pt.x - mouseX, pt.y - mouseY) < (15 / zoom));
          if (targetNode) {
              if (window.shiftPressed) {
                  const existIdx = selectedCreationPoints.indexOf(targetNode.name);
                  if (existIdx === -1) selectedCreationPoints.push(targetNode.name);
                  else if (selectedCreationPoints.length > 3) selectedCreationPoints.splice(existIdx, 1);
                  draw();
                  return;
              }
              draggedPoint = targetNode;
              draggedCurveControl = null;
              draggedHandle = null;
              activeHandlePoint = null;
              draw();
              return;
          }

            curves.forEach(c => {
                if (c.type === 'arc' && Math.hypot(c.cpX - mouseX, c.cpY - mouseY) < (12 / zoom)) draggedCurveControl = c;
                if (c.type === 'bezier') {
                    if (Math.hypot(c.cpX - mouseX, c.cpY - mouseY) < (10 / zoom)) { draggedHandle = 'cp1'; activeHandlePoint = c; }
                    else if (Math.hypot(c.cp2X - mouseX, c.cp2Y - mouseY) < (10 / zoom)) { draggedHandle = 'cp2'; activeHandlePoint = c; }
                }
            });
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

      if (typeof isMarqueeSelecting !== 'undefined' && isMarqueeSelecting) {
      marqueeCurrentWorld = { x: currentMousePos.x, y: currentMousePos.y };
      draw();
      return;
  }
if (typeof isRotatingSubpath !== 'undefined' && isRotatingSubpath && subpathPivotNodeName) {
    const pPivot = points.find(p => p.name === subpathPivotNodeName);
    if (pPivot) {
        const curAng = Math.atan2(currentMousePos.y - pPivot.y, currentMousePos.x - pPivot.x) * (180 / Math.PI);
        let delta = curAng - subpathRotateLastAngle;
        while (delta > 180) delta -= 360;
        while (delta < -180) delta += 360;
        subpathRotateLastAngle = curAng;

        subpathRotationAngleDeg = Math.max(-180, Math.min(180, Math.round(subpathRotationAngleDeg + delta)));
        const slider = document.getElementById('subpath-rotation-slider');
        const lbl = document.getElementById('lbl-subpath-rot-angle');
        if (slider) slider.value = subpathRotationAngleDeg;
        if (lbl) lbl.textContent = subpathRotationAngleDeg + '°';

        rotateSelectedSubpathByDelta(delta);
    }
    draw();
    return;
}

  if (typeof isDraggingSubpath !== 'undefined' && isDraggingSubpath) {
      const dx = currentMousePos.x - subpathDragStartMouse.x;
      const dy = currentMousePos.y - subpathDragStartMouse.y;
      if (Math.hypot(dx, dy) > 0.5) {
          subpathDragMoved = true;
          applyTransformToSelection((x, y) => ({ x: x + dx, y: y + dy }), 1.0, false);
          subpathDragStartMouse = { x: currentMousePos.x, y: currentMousePos.y };
      }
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
        if (currentWorkScreen === 'patterns' && typeof is3dSewingMode !== 'undefined' && is3dSewingMode) {
            if (typeof isDragging3dSeamHandle !== 'undefined' && isDragging3dSeamHandle && typeof drag3dSeamHandleTo === 'function') {
                drag3dSeamHandleTo(currentMousePos.x, currentMousePos.y);
                draw();
                return;
            }
            if (typeof update3dSewingHover === 'function') {
                update3dSewingHover(currentMousePos.x, currentMousePos.y);
            }
        }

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
      const calcSegDist = (px, py, x1, y1, x2, y2) => {
          const dx = x2 - x1;
          const dy = y2 - y1;
          const lenSq = dx * dx + dy * dy;
          if (lenSq === 0) return Math.hypot(px - x1, py - y1);
          let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
          t = Math.max(0, Math.min(1, t));
          return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
      };

      for (let i = 0; i < points.length; i++) {
          const pt = points[i];
          if (pt.connect && pt.parentName) {
              const parent = points.find(p => p.name === pt.parentName);
              if (parent && calcSegDist(currentMousePos.x, currentMousePos.y, parent.x, parent.y, pt.x, pt.y) < tolerance) {
                  hoveredLineForSplit = { p1: parent.name, p2: pt.name };
                  break;
              }
          }
      }

      if (!hoveredLineForSplit && typeof curves !== 'undefined') {
          for (let c of curves) {
              if (c.type === 'line') {
                  const p1 = points.find(p => p.name === c.start);
                  const p2 = points.find(p => p.name === c.end);
                  if (p1 && p2 && calcSegDist(currentMousePos.x, currentMousePos.y, p1.x, p1.y, p2.x, p2.y) < tolerance) {
                      hoveredLineForSplit = { p1: p1.name, p2: p2.name };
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

window.addEventListener('mouseup', (e) => {
        if (typeof finishDrag3dSeamHandle === 'function') finishDrag3dSeamHandle();

      if (typeof isMarqueeSelecting !== 'undefined' && isMarqueeSelecting) {
      isMarqueeSelecting = false;
      const minX = Math.min(marqueeStartWorld.x, marqueeCurrentWorld.x);
      const maxX = Math.max(marqueeStartWorld.x, marqueeCurrentWorld.x);
      const minY = Math.min(marqueeStartWorld.y, marqueeCurrentWorld.y);
      const maxY = Math.max(marqueeStartWorld.y, marqueeCurrentWorld.y);

      if (maxX - minX > 5 || maxY - minY > 5) {
          const inBox = (x, y) => x >= minX && x <= maxX && y >= minY && y <= maxY;
          const addUniqueLine = (item) => {
              const exists = selectedDesignLines.some(l =>
                  item.isCircle
                      ? (l.isCircle && l.circleIndex === item.circleIndex)
                      : (!l.isCircle && ((l.start === item.start && l.end === item.end) || (l.start === item.end && l.end === item.start)))
              );
              if (!exists) selectedDesignLines.push(item);
          };

          points.forEach(pt => {
              if (pt.connect && pt.parentName) {
                  const parent = points.find(p => p.name === pt.parentName);
                  if (parent && (inBox(pt.x, pt.y) || inBox(parent.x, parent.y))) {
                      addUniqueLine({ start: parent.name, end: pt.name });
                  }
              }
          });
          curves.forEach(c => {
              const pS = points.find(p => p.name === c.start);
              const pE = points.find(p => p.name === c.end);
              if (pS && pE && (inBox(pS.x, pS.y) || inBox(pE.x, pE.y))) {
                  addUniqueLine({ start: c.start, end: c.end });
              }
          });
          if (typeof circles !== 'undefined') {
              circles.forEach((circ, idx) => {
                  const cNode = points.find(p => p.name === circ.nodeName);
                  if (cNode && inBox(cNode.x, cNode.y)) {
                      addUniqueLine({ isCircle: true, circleIndex: idx, start: circ.nodeName, end: circ.nodeName });
                  }
              });
          }
                  const subpathWin = document.getElementById('selection-control-window');
        if (subpathWin) {
            subpathWin.style.display = selectedDesignLines.length > 0 ? 'flex' : 'none';
            ensureSubpathRotationControls();
        }
        currentStatusLog = `Рамкой выделено элементов: ${selectedDesignLines.length}.`;
    }
}

if (typeof isRotatingSubpath !== 'undefined' && isRotatingSubpath) {
    isRotatingSubpath = false;
    currentStatusLog = `Отвод выполнен на угол ${subpathRotationAngleDeg}° вокруг точки ${subpathPivotNodeName || 'центра'}.`;
}

if (typeof isDraggingSubpath !== 'undefined' && isDraggingSubpath) {

      isDraggingSubpath = false;
      // Если мышь не двигалась — одиночный клик по уже выделенному элементу снимает с него выделение
      if (!subpathDragMoved && subpathClickCandidate) {
          const idx = selectedDesignLines.findIndex(l =>
              subpathClickCandidate.isCircle
                  ? (l.isCircle && l.circleIndex === subpathClickCandidate.circleIndex)
                  : (!l.isCircle && ((l.start === subpathClickCandidate.start && l.end === subpathClickCandidate.end) || (l.start === subpathClickCandidate.end && l.end === subpathClickCandidate.start)))
          );
          if (idx !== -1) selectedDesignLines.splice(idx, 1);
          const subpathWin = document.getElementById('selection-control-window');
          if (subpathWin) subpathWin.style.display = selectedDesignLines.length > 0 ? 'flex' : 'none';
          currentStatusLog = `Выделение снято (осталось элементов: ${selectedDesignLines.length}).`;
      } else if (subpathDragMoved) {
          currentStatusLog = "Новое положение выделенного участка зафиксировано.";
      }
      subpathClickCandidate = null;
      subpathDragMoved = false;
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
        if ((e.key === 'Shift' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') && currentWorkScreen === 'patterns' && typeof is3dSewingMode !== 'undefined' && is3dSewingMode) {
           

            if (typeof matchHoveredSeamSideLengthWithShift === 'function' && matchHoveredSeamSideLengthWithShift()) {
            draw();
            return;
        }
    }
    if ((e.key === 'Control' || e.code === 'ControlLeft' || e.code === 'ControlRight') && !e.repeat && currentWorkScreen === 'patterns' && typeof is3dSewingMode !== 'undefined' && is3dSewingMode) {
        if (typeof flipActiveOrHovered3dSeamWithCtrl === 'function' && flipActiveOrHovered3dSeamWithCtrl()) {
            draw();
            return;
        }
    }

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
        const clearAllModal = document.getElementById('clear-all-confirm-overlay');
    if (clearAllModal && clearAllModal.style.display === 'flex') {
        if (e.key === 'Enter') {
            e.preventDefault();
            closeClearAllConfirmModal(true);
        } else if (e.key === 'Escape') {
            e.preventDefault();
            closeClearAllConfirmModal(false);
        }
        return;
    }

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
    if (typeof propGradingState !== 'undefined' && propGradingState.active) {
        if (e.key === 'Enter') {
            e.preventDefault();
            advancePropGradingStep();
            return;
        }
        if (e.key === 'Escape') {
            e.preventDefault();
            cancelPropGradingMarking();
            return;
        }
    }



    if (typeof notchCreationActive !== 'undefined' && notchCreationActive && e.key === 'Enter') {
        e.preventDefault();
        finalizeNotchCreation();
        return;
    }



      if (isProjectingContour && e.key === 'Enter') {
      e.preventDefault();
      let foundPair = null;
      let minD = Infinity;

      points.forEach(pt => {
          if (pt.connect && pt.parentName) {
              const parent = points.find(p => p.name === pt.parentName);
              if (parent) {
                  const midX = (parent.x + pt.x) / 2;
                  const midY = (parent.y + pt.y) / 2;
                  const d = Math.hypot(midX - currentMousePos.x, midY - currentMousePos.y);
                  if (d < minD) { minD = d; foundPair = { pStart: parent, pEnd: pt }; }
              }
          }
      });

      curves.forEach(c => {
          if (c.type === 'line') {
              const pA = points.find(p => p.name === c.start);
              const pB = points.find(p => p.name === c.end);
              if (pA && pB) {
                  const midX = (pA.x + pB.x) / 2;
                  const midY = (pA.y + pB.y) / 2;
                  const d = Math.hypot(midX - currentMousePos.x, midY - currentMousePos.y);
                  if (d < minD) { minD = d; foundPair = { pStart: pA, pEnd: pB }; }
              }
          }
      });

      if (foundPair && minD < (100 / zoom)) {
          const pStart = foundPair.pStart;
          const pEnd = foundPair.pEnd;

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
                if (typeof notchCreationActive !== 'undefined' && notchCreationActive && activeTemplateForNotch && activeTemplateForNotch.notches && activeTemplateForNotch.notches.length > 0) {
            const poppedNotch = activeTemplateForNotch.notches.pop();
            currentStatusLog = `Отмена надсечки в точке ${poppedNotch.nodeName || ''}.`;
            draw();
            return;
        }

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
    const modal = document.getElementById('grading-modal-overlay');
    if (modal) {
        modal.querySelectorAll('input[type="checkbox"]:checked').forEach(cb => {
            let val = parseFloat(cb.value);
            if (isNaN(val) && cb.parentElement) {
                const m = cb.parentElement.textContent.match(/\d{2,3}/);
                if (m) val = parseFloat(m[0]);
            }
            if (!isNaN(val) && val > 0 && val !== baseSize) sizesSet.add(val);
        });
    }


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
                    notches: originalTpl.notches ? originalTpl.notches.map(n => ({
                x: n.x * scaleFactor,
                y: n.y * scaleFactor,
                nx: n.nx,
                ny: n.ny,
                nodeName: n.nodeName
            })) : [],
                        foldEdge: originalTpl.foldEdge ? {
                p1: { x: originalTpl.foldEdge.p1.x * scaleFactor, y: originalTpl.foldEdge.p1.y * scaleFactor },
                p2: { x: originalTpl.foldEdge.p2.x * scaleFactor, y: originalTpl.foldEdge.p2.y * scaleFactor }
            } : null,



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
// =========================================================================
// ПРОПОРЦИОНАЛЬНО-РАСЧЁТНАЯ ГРАДАЦИЯ ПО МЕТОДИКЕ ЦОТШЛ
// =========================================================================

const PROP_GRADING_SCENARIOS = {


           shoulder_bodice: {
        title: 'Плечевое изделие',
        symmetricAxis: false,
        steps: [
            { id: 'center_axis', prompt: 'Выделите линию середины (неподвижная ось)', defaultDx: 0.0, defaultDy: 0.0, isBaseAxis: true },
            { id: 'neckline', prompt: 'Выделите горловину', defaultDx: 0.2, defaultDy: -0.2 },
            { id: 'shoulder', prompt: 'Выделите плечевой срез', defaultDx: 0.5, defaultDy: -0.3 },
            { id: 'armhole', prompt: 'Выделите пройму', defaultDx: 0.8, defaultDy: 0.2 },
            { id: 'side', prompt: 'Выделите боковой срез', defaultDx: 1.0, defaultDy: 0.2 },
            { id: 'hem', prompt: 'Выделите линию низа', defaultDx: 0.8, defaultDy: 0.5 }
        ]
    },

    
        set_in_sleeve: {
        title: 'Втачной рукав',
        symmetricAxis: true,
        steps: [
            { id: 'center_axis', prompt: 'Выделите вертикаль оката / ось рукава (Enter для авто-центра)', defaultDx: 0.0, defaultDy: 0.0, isBaseAxis: true },
            { id: 'cap_top', prompt: 'Выделите окат', defaultDx: 0.2, defaultDy: -0.3 },
            { id: 'front_seam', prompt: 'Выделите передний срез', defaultDx: 0.6, defaultDy: 0.1 },
            { id: 'elbow_seam', prompt: 'Выделите локтевой срез', defaultDx: 0.6, defaultDy: 0.1 },
            { id: 'sleeve_hem', prompt: 'Выделите линию низа рукава', defaultDx: 0.4, defaultDy: 0.4 }
        ]
    },
    skirt: {
        title: 'Юбка',
        symmetricAxis: false,
        steps: [
            { id: 'center_axis', prompt: 'Выделите линию середины юбки (неподвижная ось)', defaultDx: 0.0, defaultDy: 0.0, isBaseAxis: true },
            { id: 'waist', prompt: 'Выделите верхний срез', defaultDx: 0.8, defaultDy: -0.2 },
            { id: 'darts', prompt: 'Выделите стороны вытачек', defaultDx: 0.4, defaultDy: 0.0 },
            { id: 'side', prompt: 'Выделите боковой срез', defaultDx: 1.0, defaultDy: 0.1 },
            { id: 'hem', prompt: 'Выделите срез низа юбки', defaultDx: 1.0, defaultDy: 0.5 }
        ]
    },
    trousers: {
        title: 'Брюки',
        symmetricAxis: true,
        steps: [
            { id: 'center_axis', prompt: 'Выделите линию середины (неподвижная ось, или Enter)', defaultDx: 0.0, defaultDy: 0.0, isBaseAxis: true },
            { id: 'waist', prompt: 'Выделите верхний срез', defaultDx: 0.7, defaultDy: -0.3 },
            { id: 'seat_bow', prompt: 'Выделите средний срез', defaultDx: 0.5, defaultDy: -0.2 },
            { id: 'inseam', prompt: 'Выделите шаговый срез', defaultDx: 0.6, defaultDy: 0.2 },
            { id: 'side', prompt: 'Выделите боковой срез', defaultDx: 0.7, defaultDy: 0.2 },
            { id: 'hem', prompt: 'Выделите срез низа брюк', defaultDx: 0.3, defaultDy: 0.6 }
        ]
    },

        collar: {
        title: 'Воротник',
        symmetricAxis: false,
        steps: [
            { id: 'center_axis', prompt: 'Выделите линию середины воротника (неподвижная ось)', defaultDx: 0.0, defaultDy: 0.0, isBaseAxis: true },
            { id: 'neck_edge', prompt: 'Выделите линию втачивания в горловину', defaultDx: 0.3, defaultDy: 0.0 },
            { id: 'collar_end', prompt: 'Выделите уступ воротника', defaultDx: 0.4, defaultDy: -0.1 },
            { id: 'fall_edge', prompt: 'Выделите линию отлёта воротника', defaultDx: 0.4, defaultDy: -0.2 }
        ]
    }

};

let propGradingState = {
    active: false,
    scenarioKey: 'shoulder_bodice',
    stepIndex: 0,
    targetInstanceId: null,
    targetTemplateId: null,
    currentLines: [],
    completedZones: []
};

function openProportionalGradingScenarioModal() {
    if (!selectedPatternInstance) {
        currentStatusLog = "Сначала выберите деталь кликом мыши на листе «Лекала»!";
        draw();
        return;
    }
    const tpl = patternTemplates.find(t => t.id === selectedPatternInstance.templateId);
    if (!tpl) return;

    propGradingState.targetInstanceId = selectedPatternInstance.id;
    propGradingState.targetTemplateId = tpl.id;

    const infoEl = document.getElementById('prop-grading-selected-piece');
    if (infoEl) infoEl.innerHTML = `Выбранная деталь: <b>${tpl.name}</b>`;

    document.getElementById('prop-grading-scenario-overlay').style.display = 'flex';
}

function closePropGradingScenarioModal() {
    document.getElementById('prop-grading-scenario-overlay').style.display = 'none';
}

function startPropGradingMarking() {
    const scenarioKey = document.getElementById('prop-grading-scenario-select')?.value || 'shoulder_bodice';
    const scenario = PROP_GRADING_SCENARIOS[scenarioKey];
    if (!scenario) return;

    closePropGradingScenarioModal();

    switchWorkScreen('design');
    if (deleteMode) toggleDeleteMode();
    if (splitMode) toggleSplitMode();
    if (meterToolActive) toggleMeterTool();
    if (intersectionToolActive) toggleIntersectionTool();
    if (typeof selectLinesMode !== 'undefined' && selectLinesMode) toggleSelectLinesMode();
    setDrawMode('none');

    propGradingState.active = true;
    propGradingState.scenarioKey = scenarioKey;
    propGradingState.stepIndex = 0;
    propGradingState.currentLines = [];
    propGradingState.completedZones = [];

    updatePropGradingBannerUI();
    const banner = document.getElementById('prop-grading-step-banner');
    if (banner) banner.style.display = 'flex';
    currentStatusLog = `Расчётная градация (ЦОТШЛ): ${scenario.steps[0].prompt}. Выделите линии и нажмите Enter.`;
    draw();
}

function updatePropGradingBannerUI() {
    const scenario = PROP_GRADING_SCENARIOS[propGradingState.scenarioKey];
    if (!scenario) return;
    const step = scenario.steps[propGradingState.stepIndex];
    if (!step) return;

    const counterEl = document.getElementById('prop-grading-step-counter');
    const titleEl = document.getElementById('prop-grading-step-title');
    const countEl = document.getElementById('prop-grading-step-count');

    if (counterEl) counterEl.textContent = `Шаг ${propGradingState.stepIndex + 1} из ${scenario.steps.length} (${scenario.title})`;
    if (titleEl) titleEl.textContent = step.prompt;
    if (countEl) countEl.textContent = `Выделено элементов: ${propGradingState.currentLines.length}`;
}

function advancePropGradingStep() {
    if (!propGradingState.active) return;
    const scenario = PROP_GRADING_SCENARIOS[propGradingState.scenarioKey];
    const step = scenario.steps[propGradingState.stepIndex];
    if (propGradingState.currentLines.length > 0) {
        propGradingState.completedZones.push({
            id: step.id,
            title: step.prompt.replace(/^Выделите\s+/i, ''),
            lines: propGradingState.currentLines.slice(),
            dxCm: step.defaultDx,
            dyCm: step.defaultDy,
            isBaseAxis: Boolean(step.isBaseAxis)
        });
    }

    propGradingState.currentLines = [];
    propGradingState.stepIndex++;

    if (propGradingState.stepIndex < scenario.steps.length) {
        const nextStep = scenario.steps[propGradingState.stepIndex];
        updatePropGradingBannerUI();
        currentStatusLog = `Расчётная градация (ЦОТШЛ): ${nextStep.prompt} (или Enter для пропуска).`;
        draw();
        return;
    }

    propGradingState.active = false;
    const banner = document.getElementById('prop-grading-step-banner');
    if (banner) banner.style.display = 'none';

    switchWorkScreen('patterns');
    const restoredInst = patternInstances.find(i => i.id === propGradingState.targetInstanceId)
        || patternInstances.find(i => i.templateId === propGradingState.targetTemplateId);
    if (restoredInst) selectedPatternInstance = restoredInst;

    openPropGradingResultModal();
    draw();
}

function cancelPropGradingMarking() {
    propGradingState.active = false;
    propGradingState.currentLines = [];
    propGradingState.completedZones = [];
    const banner = document.getElementById('prop-grading-step-banner');
    if (banner) banner.style.display = 'none';
    currentStatusLog = "Расчётная градация отменена.";
    draw();
}

function openPropGradingResultModal() {
    const tpl = patternTemplates.find(t => t.id === propGradingState.targetTemplateId);
    if (!tpl) return;

    document.getElementById('prop-grading-result-info').innerHTML = `Базовая деталь: <b>${tpl.name}</b> • Размечено зон: <b>${propGradingState.completedZones.length}</b>`;

    const sizeMatch = String(tpl.sizes || "").match(/\d{2}/);
    const detectedBaseSize = sizeMatch ? parseInt(sizeMatch[0], 10) : 44;
    document.getElementById('prop-grading-base-size').value = detectedBaseSize;

    document.querySelectorAll('.prop-grade-size-cb').forEach(cb => { cb.checked = false; });
    document.getElementById('prop-grading-custom-sizes').value = "";

    const zonesContainer = document.getElementById('prop-grading-zones-table');
    zonesContainer.innerHTML = '';

    if (propGradingState.completedZones.length === 0) {
        zonesContainer.innerHTML = '<div style="font-size: 11px; color: #888; text-align: center;">Ни один участок не был выделен (все шаги пропущены).</div>';
    } else {
        propGradingState.completedZones.forEach((zone, idx) => {
            const labelTitle = zone.title.charAt(0).toUpperCase() + zone.title.slice(1);
            const row = document.createElement('div');
            row.style.cssText = 'display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 12px; color: #4a2c38;';
            row.innerHTML = `
                <span style="flex: 1; font-weight: bold;">${labelTitle} (${zone.lines.length} отр.)</span>
                <label style="display: flex; align-items: center; gap: 3px;">dX:
                    <input type="number" step="0.1" class="prop-zone-dx" data-zone-idx="${idx}" value="${zone.dxCm}" style="width: 54px; padding: 2px 4px; text-align: center;">
                </label>
                <label style="display: flex; align-items: center; gap: 3px;">dY:
                    <input type="number" step="0.1" class="prop-zone-dy" data-zone-idx="${idx}" value="${zone.dyCm}" style="width: 54px; padding: 2px 4px; text-align: center;">
                </label>
            `;
            zonesContainer.appendChild(row);
        });
    }

    updatePropGradingPreview();
    document.getElementById('prop-grading-result-overlay').style.display = 'flex';
}

function getSelectedPropGradingSizes(baseSize) {
    const sizesSet = new Set();
    const modal = document.getElementById('prop-grading-result-overlay');
    if (modal) {
        modal.querySelectorAll('input[type="checkbox"]:checked').forEach(cb => {
            let val = parseFloat(cb.value);
            if (isNaN(val) && cb.parentElement) {
                const m = cb.parentElement.textContent.match(/\d{2,3}/);
                if (m) val = parseFloat(m[0]);
            }
            if (!isNaN(val) && val > 0 && val !== baseSize) sizesSet.add(val);
        });
    }

    const customRaw = document.getElementById('prop-grading-custom-sizes')?.value || "";
    customRaw.split(/[,;\s]+/).forEach(token => {
        const val = parseFloat(token.replace(',', '.'));
        if (!isNaN(val) && val >= 20 && val <= 100 && val !== baseSize) {
            sizesSet.add(val);
        }
    });
    return Array.from(sizesSet).sort((a, b) => a - b);
}

function updatePropGradingPreview() {
    const baseSize = parseFloat(document.getElementById('prop-grading-base-size')?.value) || 44;
    const targets = getSelectedPropGradingSizes(baseSize);
    const previewEl = document.getElementById('prop-grading-preview');
    if (!previewEl) return;

    if (targets.length === 0) {
        previewEl.innerHTML = `Базовый размер: <b>${baseSize}</b>. Отметьте размеры для построения размноженного ряда по таблицам ЦОТШЛ.`;
        return;
    }

    const items = targets.map(t => {
        const stepsCount = (t - baseSize) / 2;
        const sign = stepsCount > 0 ? '+' : '';
        return `• Размер <b>${t}</b>: ${sign}${stepsCount} шаг(а) от базового`;
    });
    previewEl.innerHTML = items.join('<br>');
}

// =========================================================================
// СКЕЛЕТНАЯ ГРАДАЦИЯ ЦОТШЛ С АФФИННЫМ СОХРАНЕНИЕМ ФОРМЫ КРИВЫХ
// =========================================================================

function extractSkeletonVertexIndices(poly) {
    const n = poly.length;
    if (n <= 4) return poly.map((_, i) => i);

    const keyIndices = [];
    for (let i = 0; i < n; i++) {
        const pPrev = poly[(i - 1 + n) % n];
        const pCurr = poly[i];
        const pNext = poly[(i + 1) % n];

        const v1x = pCurr.x - pPrev.x, v1y = pCurr.y - pPrev.y;
        const v2x = pNext.x - pCurr.x, v2y = pNext.y - pCurr.y;
        const l1 = Math.hypot(v1x, v1y);
        const l2 = Math.hypot(v2x, v2y);

        if (l1 < 1e-4 || l2 < 1e-4) continue;

        const cosA = (v1x * v2x + v1y * v2y) / (l1 * l2);
        if (cosA < 0.96 || l1 > 25 || l2 > 25) {
            keyIndices.push(i);
        }
    }
    return keyIndices.length >= 3 ? keyIndices : poly.map((_, i) => i);
}

function distPointToPolylineSegments(pt, polyPts) {
    if (!polyPts || polyPts.length === 0) return Infinity;
    if (polyPts.length === 1) return Math.hypot(pt.x - polyPts[0].x, pt.y - polyPts[0].y);

    let minD = Infinity;
    for (let i = 1; i < polyPts.length; i++) {
        const a = polyPts[i - 1];
        const b = polyPts[i];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const l2 = dx * dx + dy * dy;
        let d;
        if (l2 < 1e-8) {
            d = Math.hypot(pt.x - a.x, pt.y - a.y);
        } else {
            const t = Math.max(0, Math.min(1, ((pt.x - a.x) * dx + (pt.y - a.y) * dy) / l2));
            d = Math.hypot(pt.x - (a.x + t * dx), pt.y - (a.y + t * dy));
        }
        if (d < minD) minD = d;
    }
    return minD;
}

function buildZoneLocalAnchors(tpl, zones) {
    const center = tpl.pivotCenter || { x: 0, y: 0 };
    const mirrorOX = Boolean(tpl.mirrorOX);
    const mirrorOY = Boolean(tpl.mirrorOY);

    const toLocal = (wx, wy) => {
        let lx = wx - center.x;
        let ly = wy - center.y;
        if (mirrorOX) ly = -ly;
        if (mirrorOY) lx = -lx;
        return { x: lx, y: ly };
    };

    const scenarioObj = PROP_GRADING_SCENARIOS[propGradingState.scenarioKey] || {};
    const isSymmetricPiece = Boolean(scenarioObj.symmetricAxis);

    let lateralSumX = 0;
    let lateralCount = 0;
    zones.forEach(z => {
        if (z.id === 'side' || z.id === 'armhole' || z.id === 'collar_end') {
            z.lines.forEach(l => {
                [l.start, l.end].forEach(nName => {
                    const p = points.find(pt => pt.name === nName);
                    if (p) {
                        lateralSumX += toLocal(p.x, p.y).x;
                        lateralCount++;
                    }
                });
            });
        }
    });
    const expandSignX = (lateralCount > 0 && lateralSumX < 0) ? -1 : 1;

    let localFoldAxis = null;
    if (tpl.unfoldedFromAxis && tpl.unfoldedFromAxis.p1 && tpl.unfoldedFromAxis.p2) {
        localFoldAxis = {
            p1: toLocal(tpl.unfoldedFromAxis.p1.x, tpl.unfoldedFromAxis.p1.y),
            p2: toLocal(tpl.unfoldedFromAxis.p2.x, tpl.unfoldedFromAxis.p2.y)
        };
    }

    // Ищем явно отмеченную пользователем исходную ось (линию середины / полузаноса)
    let explicitAxisX = null;
    const baseAxisZone = zones.find(z => z.isBaseAxis || z.id === 'center_axis');
    if (baseAxisZone && baseAxisZone.lines.length > 0) {
        let axSum = 0, axCnt = 0;
        baseAxisZone.lines.forEach(l => {
            [l.start, l.end].forEach(nName => {
                const p = points.find(pt => pt.name === nName);
                if (p) {
                    axSum += toLocal(p.x, p.y).x;
                    axCnt++;
                }
            });
        });
        if (axCnt > 0) explicitAxisX = axSum / axCnt;
    }

    let minX = Infinity, maxX = -Infinity;
    tpl.points.forEach(p => {
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
    });

    const baseLineX = localFoldAxis
        ? ((localFoldAxis.p1.x + localFoldAxis.p2.x) * 0.5)
        : (explicitAxisX !== null
            ? explicitAxisX
            : (isSymmetricPiece ? ((minX + maxX) * 0.5) : ((expandSignX < 0) ? maxX : minX)));

    const reflectLocalByFoldAxis = (pt) => {
        if (!localFoldAxis) return { ...pt };
        const ax = localFoldAxis.p2.x - localFoldAxis.p1.x;
        const ay = localFoldAxis.p2.y - localFoldAxis.p1.y;
        const aLenSq = ax * ax + ay * ay || 1;
        const t = ((pt.x - localFoldAxis.p1.x) * ax + (pt.y - localFoldAxis.p1.y) * ay) / aLenSq;
        const projX = localFoldAxis.p1.x + t * ax;
        const projY = localFoldAxis.p1.y + t * ay;
        return { x: 2 * projX - pt.x, y: 2 * projY - pt.y };
    };

    const zoneModels = [];
    zones.forEach(zone => {
        if (zone.isBaseAxis || zone.id === 'center_axis') return;

        const polylines = [];
        zone.lines.forEach(l => {
            const segPts = [];
            const c = curves.find(curve =>
                (curve.start === l.start && curve.end === l.end) ||
                (curve.start === l.end && curve.end === l.start)
            );
            if (c && typeof getLineSegments === 'function') {
                const segs = getLineSegments(c);
                if (segs && segs.length > 0) {
                    segPts.push(toLocal(segs[0].x1, segs[0].y1));
                    segs.forEach(s => segPts.push(toLocal(s.x2, s.y2)));
                    polylines.push(segPts);
                    return;
                }
            }
            const p1 = points.find(p => p.name === l.start);
            const p2 = points.find(p => p.name === l.end);
            if (p1) segPts.push(toLocal(p1.x, p1.y));
            if (p2) segPts.push(toLocal(p2.x, p2.y));
            if (segPts.length > 0) polylines.push(segPts);
        });

        if (polylines.length === 0) return;

        let zoneSignX = expandSignX;
        if (isSymmetricPiece && !localFoldAxis) {
            const flatPts = polylines.flat();
            const avgZoneX = flatPts.reduce((acc, p) => acc + p.x, 0) / flatPts.length;
            zoneSignX = avgZoneX < baseLineX ? -1 : 1;
        }

        zoneModels.push({
            id: zone.id,
            polylines,
            dxPx: zone.dxCm * zoneSignX * PIXELS_PER_CM,
            dyPx: zone.dyCm * PIXELS_PER_CM
        });

        if (localFoldAxis) {
            const mirroredPolylines = polylines.map(poly => poly.map(reflectLocalByFoldAxis));
            zoneModels.push({
                id: zone.id + '_mirrored',
                polylines: mirroredPolylines,
                dxPx: -zone.dxCm * expandSignX * PIXELS_PER_CM,
                dyPx: zone.dyCm * PIXELS_PER_CM
            });
        }
    });

    return { baseLineX, expandSignX, localFoldAxis, zoneModels };
}

function computeSkeletonNodeShift(pt, gradingModel, stepMultiplier) {
    if (!gradingModel || stepMultiplier === 0) return { dx: 0, dy: 0 };
    const { baseLineX, localFoldAxis, zoneModels } = gradingModel;
    if (!zoneModels || zoneModels.length === 0) return { dx: 0, dy: 0 };

    const axisTolPx = 0.15 * PIXELS_PER_CM;
    const hitTolPx = 0.35 * PIXELS_PER_CM;

    let isOnBaseLine = Math.abs(pt.x - baseLineX) < axisTolPx;
    if (localFoldAxis) {
        const ax = localFoldAxis.p2.x - localFoldAxis.p1.x;
        const ay = localFoldAxis.p2.y - localFoldAxis.p1.y;
        const aLen = Math.hypot(ax, ay) || 1;
        const distToAxis = Math.abs((pt.x - localFoldAxis.p1.x) * ay - (pt.y - localFoldAxis.p1.y) * ax) / aLen;
        if (distToAxis < axisTolPx) isOnBaseLine = true;
    }

    const matchedZones = [];
    zoneModels.forEach(zm => {
        let minDist = Infinity;
        for (let poly of zm.polylines) {
            const d = distPointToPolylineSegments(pt, poly);
            if (d < minDist) minDist = d;
        }
        if (minDist < hitTolPx) {
            matchedZones.push(zm);
        }
    });

    if (matchedZones.length > 0) {
        let bestDx = 0;
        let bestDy = 0;

        // На стыке двух срезов (например, горловина+плечо или бок+низ) берём максимальное смещение по каждой оси
        matchedZones.forEach(zm => {
            if (Math.abs(zm.dxPx) > Math.abs(bestDx)) bestDx = zm.dxPx;
            if (Math.abs(zm.dyPx) > Math.abs(bestDy)) bestDy = zm.dyPx;
        });

        return {
            dx: (isOnBaseLine ? 0 : bestDx) * stepMultiplier,
            dy: bestDy * stepMultiplier
        };
    }

    let wSum = 0, sumDx = 0, sumDy = 0;
    zoneModels.forEach(zm => {
        let minDist = Infinity;
        for (let poly of zm.polylines) {
            const d = distPointToPolylineSegments(pt, poly);
            if (d < minDist) minDist = d;
        }
        const dSafe = Math.max(minDist, 1.0);
        const w = 1.0 / (dSafe * dSafe);
        wSum += w;
        sumDx += zm.dxPx * w;
        sumDy += zm.dyPx * w;
    });

    return {
        dx: (isOnBaseLine ? 0 : (sumDx / wSum)) * stepMultiplier,
        dy: (sumDy / wSum) * stepMultiplier
    };
}

function transformCurveSegmentAffine(ptsSegment, oldA, oldB, newA, newB) {
    const oldDx = oldB.x - oldA.x;
    const oldDy = oldB.y - oldA.y;
    const oldLenSq = oldDx * oldDx + oldDy * oldDy;

    const newDx = newB.x - newA.x;
    const newDy = newB.y - newA.y;

    if (oldLenSq < 1e-6) {
        const shiftX = newA.x - oldA.x;
        const shiftY = newA.y - oldA.y;
        return ptsSegment.map(p => ({ x: p.x + shiftX, y: p.y + shiftY }));
    }

    const oldLen = Math.sqrt(oldLenSq);
    const newLen = Math.hypot(newDx, newDy);
    const scaleRatio = newLen / oldLen;

    const uxOld = oldDx / oldLen, uyOld = oldDy / oldLen;
    const nxOld = -uyOld, nyOld = uxOld;

    const uxNew = newLen > 1e-6 ? (newDx / newLen) : uxOld;
    const uyNew = newLen > 1e-6 ? (newDy / newLen) : uyOld;
    const nxNew = -uyNew, nyNew = uxNew;

    return ptsSegment.map(p => {
        const rx = p.x - oldA.x;
        const ry = p.y - oldA.y;
        const u = (rx * uxOld + ry * uyOld) / oldLen;
        const v = (rx * nxOld + ry * nyOld);

        const scaledV = v * scaleRatio;
        return {
            x: newA.x + u * newDx + scaledV * nxNew,
            y: newA.y + u * newDy + scaledV * nyNew
        };
    });
}

function gradePolygonWithSmoothCurves(poly, gradingModel, stepMultiplier) {
    const n = poly.length;
    if (n < 3) return poly.map(p => ({ ...p }));

    const keyIndices = extractSkeletonVertexIndices(poly);
    const kCount = keyIndices.length;

    const shiftedKeyMap = new Map();
    keyIndices.forEach(idx => {
        const oldPt = poly[idx];
        const shift = computeSkeletonNodeShift(oldPt, gradingModel, stepMultiplier);
        shiftedKeyMap.set(idx, { x: oldPt.x + shift.dx, y: oldPt.y + shift.dy });
    });

    const result = new Array(n);
    for (let k = 0; k < kCount; k++) {
        const startIdx = keyIndices[k];
        const endIdx = keyIndices[(k + 1) % kCount];
        const oldA = poly[startIdx];
        const oldB = poly[endIdx];
        const newA = shiftedKeyMap.get(startIdx);
        const newB = shiftedKeyMap.get(endIdx);

        result[startIdx] = { x: newA.x, y: newA.y };

        const betweenIndices = [];
        let cur = (startIdx + 1) % n;
        while (cur !== endIdx) {
            betweenIndices.push(cur);
            cur = (cur + 1) % n;
        }

        if (betweenIndices.length > 0) {
            const subPts = betweenIndices.map(i => poly[i]);
            const transformedSub = transformCurveSegmentAffine(subPts, oldA, oldB, newA, newB);
            betweenIndices.forEach((origIdx, subIdx) => {
                result[origIdx] = transformedSub[subIdx];
            });
        }
    }

    return result;
}

function closePropGradingResultModal(isConfirm) {
    const overlay = document.getElementById('prop-grading-result-overlay');
    if (overlay) overlay.style.display = 'none';

    if (!isConfirm) {
        propGradingState.completedZones = [];
        currentStatusLog = "Расчётная градация отменена.";
        draw();
        return;
    }

    const originalTpl = patternTemplates.find(t => t.id === propGradingState.targetTemplateId);
    const baseInst = patternInstances.find(i => i.id === propGradingState.targetInstanceId)
        || patternInstances.find(i => i.templateId === propGradingState.targetTemplateId);

    if (!originalTpl || !baseInst) return;

    document.querySelectorAll('.prop-zone-dx').forEach(inp => {
        const zIdx = parseInt(inp.getAttribute('data-zone-idx'), 10);
        if (propGradingState.completedZones[zIdx]) {
            propGradingState.completedZones[zIdx].dxCm = parseFloat(inp.value) || 0;
        }
    });
    document.querySelectorAll('.prop-zone-dy').forEach(inp => {
        const zIdx = parseInt(inp.getAttribute('data-zone-idx'), 10);
        if (propGradingState.completedZones[zIdx]) {
            propGradingState.completedZones[zIdx].dyCm = parseFloat(inp.value) || 0;
        }
    });

    const baseSize = parseFloat(document.getElementById('prop-grading-base-size')?.value) || 44;
    const targetSizes = getSelectedPropGradingSizes(baseSize);
    if (targetSizes.length === 0) {
        currentStatusLog = "Расчётная градация отменена: не выбраны целевые размеры.";
        draw();
        return;
    }

    if (propGradingState.completedZones.length === 0) {
        currentStatusLog = "Расчётная градация не выполнена: не было выделено ни одного конструктивного участка.";
        draw();
        return;
    }

    if (!originalTpl.sizes || originalTpl.sizes.trim() === "") {
        originalTpl.sizes = String(baseSize);
    }

    const gradingModel = buildZoneLocalAnchors(originalTpl, propGradingState.completedZones);
    const cleanBaseName = originalTpl.name.replace(/\s*\(р\.\d+\)$/, "");

    targetSizes.forEach((targetSize, idx) => {
        const stepMultiplier = (targetSize - baseSize) / 2;
        const newTemplateId = 'tpl_pgrade_' + Date.now() + '_' + targetSize + '_' + idx;
        const gradedName = `${cleanBaseName} (р.${targetSize})`;

        const shiftedPoints = gradePolygonWithSmoothCurves(originalTpl.points, gradingModel, stepMultiplier);

                // Градируем внутренние контуры (вытачки) с сохранением строгой симметрии оси вытачки
        const gradeDartPolygonCleanly = (dartPoly) => {
            if (!dartPoly || dartPoly.length === 0) return [];
            // Находим среднюю ось вытачки по X и сдвиг на верхнем основании вытачки (у линии талии)
            let minDartY = Infinity, sumTopX = 0, topCount = 0;
            dartPoly.forEach(p => { if (p.y < minDartY) minDartY = p.y; });
            dartPoly.forEach(p => {
                if (Math.abs(p.y - minDartY) < 12.0) {
                    sumTopX += p.x;
                    topCount++;
                }
            });
            const dartAxisX = topCount > 0 ? (sumTopX / topCount) : dartPoly[0].x;
            const topAnchorShift = computeSkeletonNodeShift({ x: dartAxisX, y: minDartY }, gradingModel, stepMultiplier);

            // Половина прироста раствора вытачки по ЦОТШЛ (1.5 мм = 0.15 см на межразмерный шаг)
            const halfDartOpenPx = 0.15 * PIXELS_PER_CM * stepMultiplier;

            return dartPoly.map(pt => {
                const isTopBase = Math.abs(pt.y - minDartY) < 12.0;
                const sideOfAxis = pt.x < dartAxisX - 1 ? -1 : (pt.x > dartAxisX + 1 ? 1 : 0);
                const openDx = isTopBase ? (sideOfAxis * halfDartOpenPx) : 0;
                const ownShift = computeSkeletonNodeShift(pt, gradingModel, stepMultiplier);

                return {
                    x: pt.x + topAnchorShift.dx + openDx,
                    y: pt.y + (isTopBase ? topAnchorShift.dy : ownShift.dy)
                };
            });
        };

        const shiftedDarts = originalTpl.darts ? originalTpl.darts.map(dartItem => {
            if (Array.isArray(dartItem)) {
                return gradeDartPolygonCleanly(dartItem);
            }
            const gradedPoly = gradeDartPolygonCleanly(dartItem.poly);
            return {
                poly: gradedPoly,
                extendEndpoints: (dartItem.extendEndpoints || []).map(ep => {
                    // Привязываем точки выхода на припуск к ближайшим вершинам уже отградированной вытачки
                    const mapToGradedVertex = (origPt) => {
                        let bestIdx = 0, minD = Infinity;
                        dartItem.poly.forEach((op, idx) => {
                            const d = Math.hypot(op.x - origPt.x, op.y - origPt.y);
                            if (d < minD) { minD = d; bestIdx = idx; }
                        });
                        return gradedPoly[bestIdx] ? { ...gradedPoly[bestIdx] } : { ...origPt };
                    };
                    return {
                        p1: mapToGradedVertex(ep.p1),
                        p2: mapToGradedVertex(ep.p2)
                    };
                })
            };
        }) : [];


        const shiftedNotches = originalTpl.notches ? originalTpl.notches.map(n => {
            const s = computeSkeletonNodeShift(n, gradingModel, stepMultiplier);
            return {
                x: n.x + s.dx,
                y: n.y + s.dy,
                nx: n.nx,
                ny: n.ny,
                nodeName: n.nodeName
            };
        }) : [];

        let shiftedFoldEdge = null;
        if (originalTpl.foldEdge && originalTpl.foldEdge.p1 && originalTpl.foldEdge.p2) {
            const sf1 = computeSkeletonNodeShift(originalTpl.foldEdge.p1, gradingModel, stepMultiplier);
            const sf2 = computeSkeletonNodeShift(originalTpl.foldEdge.p2, gradingModel, stepMultiplier);
            shiftedFoldEdge = {
                p1: { x: originalTpl.foldEdge.p1.x + sf1.dx, y: originalTpl.foldEdge.p1.y + sf1.dy },
                p2: { x: originalTpl.foldEdge.p2.x + sf2.dx, y: originalTpl.foldEdge.p2.y + sf2.dy }
            };
        }

        const gradedTemplate = {
            id: newTemplateId,
            name: gradedName,
            product: originalTpl.product || "",
            sizes: String(targetSize),
            material: originalTpl.material || "",
            points: shiftedPoints,
            count: 1,
            seamAllowance: originalTpl.seamAllowance,
            grainAngle: originalTpl.grainAngle,
            darts: shiftedDarts,
            notches: shiftedNotches,
            foldEdge: shiftedFoldEdge,
            pivotCenter: { ...originalTpl.pivotCenter },
            requirePhysicalMirrorPair: originalTpl.requirePhysicalMirrorPair || false,
            isGradedSize: true,
            gradeGroupId: originalTpl.id
        };
        patternTemplates.push(gradedTemplate);

        const newInstance = {
            id: 'inst_pgrade_' + Date.now() + '_' + targetSize + '_' + idx,
            templateId: newTemplateId,
            x: baseInst.x + (idx + 1) * 55,
            y: baseInst.y + (idx + 1) * 35,
            rotation: baseInst.rotation,
            isMirrored: baseInst.isMirrored || false,
            isLayoutClone: false
        };
        patternInstances.push(newInstance);
    });

    propGradingState.completedZones = [];
    currentStatusLog = `Расчётная градация (ЦОТШЛ) выполнена для размеров: ${targetSizes.join(', ')}.`;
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


document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.code === 'KeyS' || e.key.toLowerCase() === 's' || e.key.toLowerCase() === 'ы')) {
        e.preventDefault();
        e.stopPropagation();
        if (typeof quickSaveToActiveSaprSlot === 'function') {
            quickSaveToActiveSaprSlot();
        }
    }
}, true);

function fitCubicBezierToChain(chainPts) {
    const m = chainPts.length;
    const p0 = chainPts.at(0);
    const p3 = chainPts.at(m - 1);
    const fallback = {
        cpX: p0.x + (p3.x - p0.x) * 0.33,
        cpY: p0.y + (p3.y - p0.y) * 0.33,
        cp2X: p0.x + (p3.x - p0.x) * 0.66,
        cp2Y: p0.y + (p3.y - p0.y) * 0.66
    };
    if (m < 4) return fallback;

    const u = new Float64Array(m);
    let totalLen = 0;
    for (let i = 1; i < m; i++) {
        totalLen += Math.hypot(chainPts.at(i).x - chainPts.at(i - 1).x, chainPts.at(i).y - chainPts.at(i - 1).y);
        u[i] = totalLen;
    }
    if (totalLen < 1e-4) return fallback;
    for (let i = 1; i < m; i++) u[i] /= totalLen;

    let c00 = 0, c01 = 0, c11 = 0, x0 = 0, x1 = 0, y0 = 0, y1 = 0;
    for (let i = 1; i < m - 1; i++) {
        const t = u[i], mt = 1 - t;
        const b0 = mt * mt * mt, b1 = 3 * mt * mt * t, b2 = 3 * mt * t * t, b3 = t * t * t;
        c00 += b1 * b1; c01 += b1 * b2; c11 += b2 * b2;
        const rx = chainPts.at(i).x - (b0 * p0.x + b3 * p3.x);
        const ry = chainPts.at(i).y - (b0 * p0.y + b3 * p3.y);
        x0 += b1 * rx; x1 += b2 * rx; y0 += b1 * ry; y1 += b2 * ry;
    }

    const det = c00 * c11 - c01 * c01;
    if (Math.abs(det) < 1e-6) return fallback;

    const cp1x = (x0 * c11 - x1 * c01) / det;
    const cp1y = (y0 * c11 - y1 * c01) / det;
    const cp2x = (c00 * x1 - c01 * x0) / det;
    const cp2y = (c00 * y1 - c01 * y0) / det;

    if (Math.hypot(cp1x - p0.x, cp1y - p0.y) > totalLen * 1.2 || Math.hypot(cp2x - p3.x, cp2y - p3.y) > totalLen * 1.2) {
        return fallback;
    }
    return { cpX: cp1x, cpY: cp1y, cp2X: cp2x, cp2Y: cp2y };
}

function transferSelectedPatternToDraft() {
    if (!selectedPatternInstance) {
        currentStatusLog = "Сначала кликните по лекалу на листе «Лекала», чтобы перенести его на чертёж!";
        draw();
        return;
    }

    const tpl = patternTemplates.find(t => t.id === selectedPatternInstance.templateId);
    if (!tpl || !tpl.points || tpl.points.length < 3) return;

    const localCenter = getPolygonCenter(tpl.points);
    const isMir = Boolean(selectedPatternInstance.isMirrored);

    const mapLocalToScreen = (pt) => {
        const mirY = isMir ? (localCenter.y - (pt.y - localCenter.y)) : pt.y;
        return { x: pt.x, y: mirY };
    };

    const rawPoly = tpl.points.map(mapLocalToScreen);

    let targetOffsetX = 400;
    let targetOffsetY = 300;
    if (points.length > 1) {
        let maxDraftX = -Infinity, sumDraftY = 0;
        points.forEach(p => {
            if (p.x > maxDraftX) maxDraftX = p.x;
            sumDraftY += p.y;
        });
        let minPolyX = Infinity;
        rawPoly.forEach(p => { if (p.x < minPolyX) minPolyX = p.x; });
        targetOffsetX = maxDraftX - minPolyX + 120;
        targetOffsetY = sumDraftY / points.length;
    } else if (points.length === 1 && points.at(0).name === 'A0' && curves.length === 0) {
        points = new Array();
    }

    const toDraftWorld = (pt) => ({
        x: pt.x + targetOffsetX,
        y: pt.y + targetOffsetY
    });

    const draftPoly = rawPoly.map(toDraftWorld);

    const buildSmartContourOnDraft = (polyPts, closeLoop = true) => {
        const n = polyPts.length;
        if (n < 3) return null;

        const cornerIndices = new Array();
        for (let i = 0; i < n; i++) {
            const pPrev = polyPts.at((i - 1 + n) % n);
            const pCurr = polyPts.at(i);
            const pNext = polyPts.at((i + 1) % n);

            const v1x = pCurr.x - pPrev.x, v1y = pCurr.y - pPrev.y;
            const v2x = pNext.x - pCurr.x, v2y = pNext.y - pCurr.y;
            const l1 = Math.hypot(v1x, v1y);
            const l2 = Math.hypot(v2x, v2y);

            if (l1 < 1e-4 || l2 < 1e-4) continue;
            const cosA = (v1x * v2x + v1y * v2y) / (l1 * l2);

            if (cosA < 0.94 || l1 > 22 || l2 > 22) {
                cornerIndices.push(i);
            }
        }

        if (cornerIndices.length < 3) {
            cornerIndices.length = 0;
            for (let i = 0; i < n; i++) cornerIndices.push(i);
        }

        const createdNodes = new Array();
        for (let k = 0; k < cornerIndices.length; k++) {
            const pt = polyPts.at(cornerIndices.at(k));
            const nodeName = 'A' + points.length;
            const prevNode = k > 0 ? createdNodes.at(k - 1) : null;
            const newNode = {
                x: pt.x,
                y: pt.y,
                name: nodeName,
                connect: Boolean(prevNode),
                parentName: prevNode ? prevNode.name : null
            };
            points.push(newNode);
            createdNodes.push(newNode);
        }

        const cCount = cornerIndices.length;
        const limit = closeLoop ? cCount : (cCount - 1);
        for (let k = 0; k < limit; k++) {
            const idxStart = cornerIndices.at(k);
            const idxEnd = cornerIndices.at((k + 1) % cCount);
            const nodeA = createdNodes.at(k);
            const nodeB = createdNodes.at((k + 1) % cCount);

            const chain = new Array();
            let cur = idxStart;
            let guard = 0;
            while (guard <= n) {
                chain.push(polyPts.at(cur));
                if (cur === idxEnd) break;
                cur = (cur + 1) % n;
                guard++;
            }

            if (chain.length > 3) {
                const bez = fitCubicBezierToChain(chain);
                curves.push({
                    type: 'bezier',
                    start: nodeA.name,
                    end: nodeB.name,
                    cpX: bez.cpX,
                    cpY: bez.cpY,
                    cp2X: bez.cp2X,
                    cp2Y: bez.cp2Y
                });
            } else if (k === cCount - 1 && closeLoop) {
                curves.push({
                    type: 'line',
                    start: nodeA.name,
                    end: nodeB.name
                });
            }
        }

        return createdNodes;
    };

    const mainNodes = buildSmartContourOnDraft(draftPoly, true);

    if (tpl.darts && tpl.darts.length > 0) {
        tpl.darts.forEach(dartItem => {
            const rawDart = Array.isArray(dartItem) ? dartItem : (dartItem.poly || new Array());
            if (rawDart.length >= 3) {
                const draftDartPoly = rawDart.map(pt => toDraftWorld(mapLocalToScreen(pt)));
                buildSmartContourOnDraft(draftDartPoly, true);
            }
        });
    }

    const pieceName = tpl.name;
    switchWorkScreen('design');

    if (mainNodes && mainNodes.length > 0) {
        fixedParentPoint = mainNodes.at(mainNodes.length - 1);
        cameraOffset = {
            x: (canvas.width / 2) - targetOffsetX,
            y: (canvas.height / 2) - targetOffsetY
        };
    }

    currentStatusLog = `Лекало «${pieceName}» перенесено на лист «Чертеж» (опорных узлов: ${mainNodes ? mainNodes.length : 0}).`;
    draw();
}
// =========================================================================
// ИНСТРУМЕНТ «КОРРЕКТИРОВАТЬ ЛЕКАЛО» (ОБРАТНОЕ РЕДАКТИРОВАНИЕ КОНТУРА НА ЧЕРТЕЖЕ)
// =========================================================================

let editingPatternTemplateId = null;
let editingPatternInstanceId = null;
let editingPatternDartGroups = new Array();

function buildPolygonFromNodeNames(nodeNamesList) {
    let polyPts = new Array();
    if (!nodeNamesList || nodeNamesList.length < 3) return polyPts;

    for (let i = 0; i < nodeNamesList.length; i++) {
        const currName = nodeNamesList.at(i);
        const nextName = nodeNamesList.at((i + 1) % nodeNamesList.length);
        const ptCurr = points.find(p => p.name === currName);
        const ptNext = points.find(p => p.name === nextName);
        if (!ptCurr || !ptNext) continue;

        const c = curves.find(curve => (curve.start === currName && curve.end === nextName) || (curve.start === nextName && curve.end === currName));
        if (c && c.type !== 'line') {
            const steps = 30;
            const isDirect = (c.start === currName);
            for (let k = 0; k < steps; k++) {
                const t = isDirect ? (k / steps) : (1 - k / steps);
                let cx = 0, cy = 0;
                if (c.type === 'arc') {
                    const dx = (isDirect ? ptNext.x : ptCurr.x) - (isDirect ? ptCurr.x : ptNext.x);
                    const dy = (isDirect ? ptNext.y : ptCurr.y) - (isDirect ? ptCurr.y : ptNext.y);
                    const perpX = -dy, perpY = dx;
                    if (c.shapeType === 's-shape') {
                        const peakT = (c.fishPeak || 50) / 100;
                        const factor = t < peakT ? Math.sin((t / peakT) * Math.PI) : -Math.sin(((t - peakT) / (1 - peakT)) * Math.PI);
                        cx = (isDirect ? ptCurr.x : ptNext.x) + dx * t + perpX * (c.fishDeflection / PIXELS_PER_CM) * factor;
                        cy = (isDirect ? ptCurr.y : ptNext.y) + dy * t + perpY * (c.fishDeflection / PIXELS_PER_CM) * factor;
                    } else {
                        cx = (isDirect ? ptCurr.x : ptNext.x) + dx * t + perpX * (c.fishDeflection / PIXELS_PER_CM) * Math.sin(t * Math.PI);
                        cy = (isDirect ? ptCurr.y : ptNext.y) + dy * t + perpY * (c.fishDeflection / PIXELS_PER_CM) * Math.sin(t * Math.PI);
                    }
                } else if (c.type === 'bezier') {
                    const pStart = isDirect ? ptCurr : ptNext;
                    const pEnd = isDirect ? ptNext : ptCurr;
                    cx = Math.pow(1 - t, 3) * pStart.x + 3 * Math.pow(1 - t, 2) * t * c.cpX + 3 * (1 - t) * t * t * c.cp2X + t * t * t * pEnd.x;
                    cy = Math.pow(1 - t, 3) * pStart.y + 3 * Math.pow(1 - t, 2) * t * c.cpY + 3 * (1 - t) * t * t * c.cp2Y + t * t * t * pEnd.y;
                } else if (c.type === 'contour-tool' && c.pts && c.pts.length > 1) {
                    const exactIdx = t * (c.pts.length - 1);
                    const idx0 = Math.floor(exactIdx);
                    const idx1 = Math.min(c.pts.length - 1, idx0 + 1);
                    const frac = exactIdx - idx0;
                    cx = c.pts.at(idx0).x + (c.pts.at(idx1).x - c.pts.at(idx0).x) * frac;
                    cy = c.pts.at(idx0).y + (c.pts.at(idx1).y - c.pts.at(idx0).y) * frac;
                }
                polyPts.push({ x: cx, y: cy });
            }
        } else {
            polyPts.push({ x: ptCurr.x, y: ptCurr.y });
        }
    }
    return polyPts.filter((pt, idx, self) => idx === 0 || Math.hypot(pt.x - self.at(idx - 1).x, pt.y - self.at(idx - 1).y) > 0.1);
}

function positionPatternContourEditBanner() {
    const banner = document.getElementById('pattern-contour-edit-banner');
    if (!banner || banner.style.display === 'none') return;
    const hudPanel = document.getElementById('hud-panel');
    const topOffset = (hudPanel && hudPanel.offsetHeight > 0)
        ? (hudPanel.offsetTop + hudPanel.offsetHeight + 12)
        : 235;
    banner.style.top = topOffset + 'px';
}

function showPatternContourEditBanner(tplName) {
    let banner = document.getElementById('pattern-contour-edit-banner');
    if (!banner) {
        banner = document.createElement('div');
        banner.id = 'pattern-contour-edit-banner';
        banner.style.cssText = 'position: fixed; right: 15px; width: 272px; z-index: 95; display: flex; flex-direction: column; gap: 8px; padding: 12px 14px; border-radius: 16px; background: rgba(255, 242, 246, 0.86); backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px); border: 1px solid rgba(255, 255, 255, 0.75); border-left: 5px solid #e96a96; box-shadow: 0 14px 34px rgba(186, 85, 122, 0.18), 0 4px 12px rgba(0, 0, 0, 0.06), inset 0 1px 1px rgba(255, 255, 255, 0.9); font-family: sans-serif; font-size: 12px; color: #4a2c38;';
        document.body.appendChild(banner);
    }
    banner.style.display = 'flex';
    banner.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid rgba(233, 106, 150, 0.25); padding-bottom: 6px;">
            <span style="font-weight: bold; color: #880e4f; font-size: 12.5px;">Корректировка лекала</span>
            <span style="font-weight: bold; color: #d81b60;">${tplName}</span>
        </div>
        <div style="font-size: 11px; color: #5c3a47; line-height: 1.35;">
            Двигайте узлы контура, вытачек и усики кривых (Shift + клик — добавить/убрать узел).
        </div>
        <div style="display: flex; gap: 6px; margin-top: 2px;">
            <button type="button" onclick="applyPatternContourEdit()" style="flex: 1; background: linear-gradient(135deg, #f48fb1, #e96a96); color: #fff; padding: 6px 10px; border-radius: 10px; border: 1px solid rgba(255,255,255,0.6); font-weight: bold; font-size: 11.5px; cursor: pointer;">Обновить ✓</button>
            <button type="button" onclick="cancelPatternContourEdit()" style="background: rgba(255, 255, 255, 0.85); color: #5c1632; padding: 6px 10px; border-radius: 10px; border: 1px solid rgba(233, 106, 150, 0.4); font-weight: bold; font-size: 11.5px; cursor: pointer;">Отмена</button>
        </div>
    `;
    positionPatternContourEditBanner();
}

function hidePatternContourEditBanner() {
    const banner = document.getElementById('pattern-contour-edit-banner');
    if (banner) banner.style.display = 'none';
}

function startPatternContourEditing() {
    if (!selectedPatternInstance) {
        currentStatusLog = "Сначала кликните по лекалу на листе «Лекала», чтобы корректировать его!";
        draw();
        return;
    }

    const tpl = patternTemplates.find(t => t.id === selectedPatternInstance.templateId);
    if (!tpl || !tpl.points || tpl.points.length < 3) return;

    const targetTplId = tpl.id;
    const targetInstId = selectedPatternInstance.id;

    let matchedNodeNames = (tpl.sourceNodeNames || new Array()).filter(n => points.some(p => p.name === n));
    if (matchedNodeNames.length < 3 && tpl.pivotCenter) {
        const recovered = new Array();
        tpl.points.forEach(lPt => {
            const wx = tpl.pivotCenter.x + (tpl.mirrorOY ? -lPt.x : lPt.x);
            const wy = tpl.pivotCenter.y + (tpl.mirrorOX ? -lPt.y : lPt.y);
            const hit = points.find(p => Math.hypot(p.x - wx, p.y - wy) < 3.5);
            if (hit && !recovered.includes(hit.name)) recovered.push(hit.name);
        });
        if (recovered.length >= 3) matchedNodeNames = recovered;
    }

    const recoveredDarts = new Array();
    if (tpl.darts && tpl.darts.length > 0 && tpl.pivotCenter) {
        tpl.darts.forEach(dartItem => {
            if (!Array.isArray(dartItem) && dartItem.sourceNodeNames && dartItem.sourceNodeNames.length >= 3) {
                const validNames = dartItem.sourceNodeNames.filter(n => points.some(p => p.name === n));
                if (validNames.length >= 3) {
                    recoveredDarts.push({
                        nodeNames: validNames,
                        extendSegments: (dartItem.sourceExtendSegments || new Array()).map(s => ({ start: s.start, end: s.end }))
                    });
                    return;
                }
            }
            const rawDart = Array.isArray(dartItem) ? dartItem : (dartItem.poly || new Array());
            const dartNodes = new Array();
            rawDart.forEach(dPt => {
                const wx = tpl.pivotCenter.x + (tpl.mirrorOY ? -dPt.x : dPt.x);
                const wy = tpl.pivotCenter.y + (tpl.mirrorOX ? -dPt.y : dPt.y);
                const hit = points.find(p => Math.hypot(p.x - wx, p.y - wy) < 3.5);
                if (hit && !dartNodes.includes(hit.name)) dartNodes.push(hit.name);
            });
            if (dartNodes.length >= 3) {
                recoveredDarts.push({ nodeNames: dartNodes, extendSegments: new Array() });
            }
        });
    }

    if (matchedNodeNames.length < 3) {
        const prevPointsCount = points.length;
        transferSelectedPatternToDraft();
        matchedNodeNames = new Array();
        for (let i = prevPointsCount; i < points.length; i++) {
            matchedNodeNames.push(points.at(i).name);
        }
        tpl.sourceNodeNames = matchedNodeNames.slice();
        tpl.mirrorOX = false;
        tpl.mirrorOY = false;
    } else {
        switchWorkScreen('design');
    }

    editingPatternTemplateId = targetTplId;
    editingPatternInstanceId = targetInstId;
    editingPatternDartGroups = recoveredDarts;
    patternCreationActive = true;
    selectedCreationPoints = matchedNodeNames.slice();
    patternFoldSegment = tpl.sourceFoldSegment ? { start: tpl.sourceFoldSegment.start, end: tpl.sourceFoldSegment.end } : null;

    const btn = document.getElementById('btn-create-pattern');
    if (btn) btn.classList.add('btn-purple-active');

    let sumX = 0, sumY = 0, cnt = 0;
    selectedCreationPoints.forEach(n => {
        const pt = points.find(p => p.name === n);
        if (pt) { sumX += pt.x; sumY += pt.y; cnt++; }
    });
    if (cnt > 0) {
        cameraOffset = {
            x: (canvas.width / 2) - (sumX / cnt),
            y: (canvas.height / 2) - (sumY / cnt)
        };
    }

    showPatternContourEditBanner(tpl.name);
    currentStatusLog = `Корректировка «${tpl.name}»: двигайте узлы контура или вытачек, затем нажмите «Обновить ✓».`;
    draw();
}

function applyPatternContourEdit() {
    const tpl = patternTemplates.find(t => t.id === editingPatternTemplateId);
    if (!tpl || selectedCreationPoints.length < 3) {
        cancelPatternContourEdit();
        return;
    }

    const oldCenter = tpl.pivotCenter ? { x: tpl.pivotCenter.x, y: tpl.pivotCenter.y } : { x: 0, y: 0 };
    let newPts = buildPolygonFromNodeNames(selectedCreationPoints);

    const wasUnfolded = Boolean(tpl.unfoldedFromAxis);
    let savedFoldWorld = null;
    if (patternFoldSegment) {
        const f1 = points.find(p => p.name === patternFoldSegment.start);
        const f2 = points.find(p => p.name === patternFoldSegment.end);
        if (f1 && f2) savedFoldWorld = { p1: { x: f1.x, y: f1.y }, p2: { x: f2.x, y: f2.y } };
    }

    const center = getPolygonCenter(newPts);
    const mapWorldToLocal = (wx, wy) => {
        let lx = wx - center.x;
        let ly = wy - center.y;
        if (tpl.mirrorOX) ly = -ly;
        if (tpl.mirrorOY) lx = -lx;
        return { x: lx, y: ly };
    };

    newPts = newPts.map(pt => mapWorldToLocal(pt.x, pt.y));

    let clockSum = 0;
    for (let i = 0; i < newPts.length; i++) {
        const p1 = newPts.at(i), p2 = newPts.at((i + 1) % newPts.length);
        clockSum += (p2.x - p1.x) * (p2.y + p1.y);
    }
    if (clockSum > 0) newPts.reverse();

    if (editingPatternDartGroups && editingPatternDartGroups.length > 0) {
        const rebuiltDarts = new Array();
        editingPatternDartGroups.forEach(dGrp => {
            const worldDart = buildPolygonFromNodeNames(dGrp.nodeNames);
            if (worldDart.length < 3) return;
            const localDart = worldDart.map(pt => mapWorldToLocal(pt.x, pt.y));
            const extEndpoints = new Array();
            (dGrp.extendSegments || new Array()).forEach(seg => {
                const p1 = points.find(p => p.name === seg.start);
                const p2 = points.find(p => p.name === seg.end);
                if (p1 && p2) {
                    extEndpoints.push({
                        p1: mapWorldToLocal(p1.x, p1.y),
                        p2: mapWorldToLocal(p2.x, p2.y)
                    });
                }
            });
            rebuiltDarts.push({
                poly: localDart,
                extendEndpoints: extEndpoints,
                sourceNodeNames: dGrp.nodeNames.slice(),
                sourceExtendSegments: (dGrp.extendSegments || new Array()).map(s => ({ start: s.start, end: s.end }))
            });
        });
        if (rebuiltDarts.length > 0) {
            tpl.darts = rebuiltDarts;
        }
    } else if (tpl.darts && tpl.darts.length > 0) {
        const shiftX = (tpl.mirrorOY ? -1 : 1) * (oldCenter.x - center.x);
        const shiftY = (tpl.mirrorOX ? -1 : 1) * (oldCenter.y - center.y);
        tpl.darts = tpl.darts.map(dItem => {
            if (Array.isArray(dItem)) {
                return dItem.map(p => ({ x: p.x + shiftX, y: p.y + shiftY }));
            }
            return Object.assign({}, dItem, {
                poly: (dItem.poly || new Array()).map(p => ({ x: p.x + shiftX, y: p.y + shiftY })),
                extendEndpoints: (dItem.extendEndpoints || new Array()).map(ep => ({
                    p1: { x: ep.p1.x + shiftX, y: ep.p1.y + shiftY },
                    p2: { x: ep.p2.x + shiftX, y: ep.p2.y + shiftY }
                }))
            });
        });
    }

    tpl.points = newPts;
    tpl.halfPoints = savedFoldWorld ? newPts.map(pt => ({ x: pt.x, y: pt.y })) : null;
    tpl.pivotCenter = center;
    tpl.sourceNodeNames = selectedCreationPoints.slice();
    tpl.sourceFoldSegment = patternFoldSegment ? { start: patternFoldSegment.start, end: patternFoldSegment.end } : null;
    tpl.unfoldedFromAxis = null;
    tpl.foldEdge = null;

    if (savedFoldWorld) {
        tpl.foldEdge = {
            p1: mapWorldToLocal(savedFoldWorld.p1.x, savedFoldWorld.p1.y),
            p2: mapWorldToLocal(savedFoldWorld.p2.x, savedFoldWorld.p2.y)
        };
        if (wasUnfolded && typeof applyFoldStateToExistingTemplate === 'function') {
            applyFoldStateToExistingTemplate(tpl, true);
            if (tpl.unfoldedFromAxis && tpl.darts && tpl.darts.length > 0) {
                const axP1 = tpl.unfoldedFromAxis.p1;
                const axP2 = tpl.unfoldedFromAxis.p2;
                const ax = axP2.x - axP1.x, ay = axP2.y - axP1.y;
                const aLenSq = ax * ax + ay * ay || 1;
                const reflectLocalPt = (lPt) => {
                    const wx = (tpl.mirrorOY ? -lPt.x : lPt.x) + center.x;
                    const wy = (tpl.mirrorOX ? -lPt.y : lPt.y) + center.y;
                    const t = ((wx - axP1.x) * ax + (wy - axP1.y) * ay) / aLenSq;
                    const rwx = 2 * (axP1.x + t * ax) - wx;
                    const rwy = 2 * (axP1.y + t * ay) - wy;
                    return mapWorldToLocal(rwx, rwy);
                };
                const baseDartsCount = tpl.darts.length;
                for (let d = 0; d < baseDartsCount; d++) {
                    const dItem = tpl.darts.at(d);
                    const rawP = Array.isArray(dItem) ? dItem : dItem.poly;
                    const extE = Array.isArray(dItem) ? new Array() : (dItem.extendEndpoints || new Array());
                    tpl.darts.push({
                        poly: rawP.map(reflectLocalPt),
                        extendEndpoints: extE.map(ep => ({ p1: reflectLocalPt(ep.p1), p2: reflectLocalPt(ep.p2) }))
                    });
                }
            }
        }
    }

    const instIdToRestore = editingPatternInstanceId;
    const updatedName = tpl.name;

    editingPatternTemplateId = null;
    editingPatternInstanceId = null;
    editingPatternDartGroups = new Array();
    patternCreationActive = false;
    selectedCreationPoints = new Array();
    patternFoldSegment = null;
    hidePatternContourEditBanner();

    const btn = document.getElementById('btn-create-pattern');
    if (btn) btn.classList.remove('btn-purple-active');

    switchWorkScreen('patterns');
    selectedPatternInstance = patternInstances.find(i => i.id === instIdToRestore) || null;
    if (typeof rebuild3dSewingVisualLines === 'function') rebuild3dSewingVisualLines();
    if (typeof update3dSeamsUI === 'function') update3dSeamsUI();

    currentStatusLog = `Контур и вытачки лекала «${updatedName}» успешно обновлены!`;
    draw();
}

function cancelPatternContourEdit() {
    const instIdToRestore = editingPatternInstanceId;
    editingPatternTemplateId = null;
    editingPatternInstanceId = null;
    editingPatternDartGroups = new Array();
    patternCreationActive = false;
    selectedCreationPoints = new Array();
    patternFoldSegment = null;
    hidePatternContourEditBanner();

    const btn = document.getElementById('btn-create-pattern');
    if (btn) btn.classList.remove('btn-purple-active');

    switchWorkScreen('patterns');
    selectedPatternInstance = patternInstances.find(i => i.id === instIdToRestore) || null;
    currentStatusLog = "Корректировка лекала отменена.";
    draw();
}
