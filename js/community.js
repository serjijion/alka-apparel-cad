// =========================================================================
// МОДУЛЬ СООБЩЕСТВА И ОБЛАЧНОЙ БИБЛИОТЕКИ ЛЕКАЛ (js/community.js)
// =========================================================================

// На Шаге 2 сюда вставим URL опубликованного Google Apps Script Web App
const COMMUNITY_APPS_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbwcG8NqZEYpNiFxvHx7f2y1S149TJp39s49vPnnQtPf7C_jzwRT0LfqjHxAwJ1dSYRh9g/exec";

let communityProjectsCache = new Array();
let communityActiveTab = "feed"; // 'feed' | 'publish'
let communitySnapshots = {
    draft: null,
    patterns: null,
    layout: null,
    view3d: null,
    custom: null
};
let communitySelectedCoverKey = "patterns";

// --- 1. ПОСТРОЕНИЕ ПОЛНОЭКРАННОГО ОКНА СООБЩЕСТВА ---
function ensureCommunityModalDOM() {
    let overlay = document.getElementById("community-modal-overlay");
    if (overlay) return overlay;

    overlay = document.createElement("div");
    overlay.id = "community-modal-overlay";
    overlay.className = "modal-overlay";
    overlay.style.cssText = "display: none; z-index: 220; padding: 18px;";

       overlay.innerHTML = `
        <div class="modal-window" style="width: 94vw; max-width: 1220px; height: 82vh; max-height: 82vh; box-sizing: border-box; display: flex; flex-direction: column; padding: 18px 22px; overflow: hidden;">
            <!-- Шапка окна в фирменном стиле Инструкции -->
            <div class="manual-header" style="justify-content: space-between; flex-wrap: wrap; gap: 12px;">
                <div style="display: flex; align-items: center; gap: 14px;">
                    <img src="assets/logo.png" alt="Алька CAD" class="manual-logo">
                    <div>
                        <h2>Сообщество «Алька CAD»</h2>
                        <p class="manual-subtitle">Облачная библиотека параметрических лекал, чертежей и 3D-примерок</p>
                    </div>
                </div>
                <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
                    <button type="button" id="btn-comm-tab-feed" onclick="switchCommunityTab('feed')" style="font-weight: bold; padding: 7px 14px;">Лента проектов</button>
                    <button type="button" id="btn-comm-tab-publish" onclick="switchCommunityTab('publish')" style="font-weight: bold; padding: 7px 14px;">+ Опубликовать проект</button>
                    <button type="button" onclick="fetchCommunityProjects(true)" title="Обновить список из облака" style="padding: 7px 12px;">Обновить ↻</button>
                    <button type="button" class="btn-cancel" onclick="closeCommunityModal()" style="padding: 7px 14px; font-weight: bold;">Закрыть ✖</button>
                </div>
            </div>


            <!-- ВКЛАДКА 1: ЛЕНТА ПРОЕКТОВ -->
            <div id="community-tab-feed" style="display: flex; flex-direction: column; flex: 1; overflow: hidden; margin-top: 12px; gap: 12px;">
                <div style="display: flex; gap: 10px; align-items: center; flex-wrap: wrap;">
                    <input type="text" id="community-search-input" oninput="renderCommunityFeedCards()" placeholder="Поиск по названию изделия, автору, размерам или описанию..." style="flex: 1; min-width: 240px; padding: 8px 12px; border-radius: 10px; border: 1px solid rgba(233, 106, 150, 0.45); font-size: 13px;">
                    <span id="community-feed-status" style="font-size: 12px; color: #7a4b5c; font-weight: bold;">Готово</span>
                </div>
                <div id="community-cards-grid" style="flex: 1; overflow-y: auto; display: grid; grid-template-columns: repeat(auto-fill, minmax(290px, 1fr)); gap: 14px; padding-right: 4px; align-content: start;"></div>
            </div>

            <!-- ВКЛАДКА 2: ПУБЛИКАЦИЯ ТЕКУЩЕГО ПРОЕКТА -->
            <div id="community-tab-publish" style="display: none; flex: 1; overflow-y: auto; margin-top: 12px; gap: 16px;">
                <div style="display: grid; grid-template-columns: 1fr 1.25fr; gap: 18px; align-items: start;">
                    <!-- Левая колонка: форма описания -->
                    <div style="display: flex; flex-direction: column; gap: 10px; background: rgba(255,255,255,0.75); padding: 14px; border-radius: 14px; border: 1px solid rgba(233, 106, 150, 0.3);">
                        <h3 style="margin: 0; color: #880e4f; font-size: 15px;">Описание проекта</h3>
                        <label style="font-size: 12px; font-weight: bold; color: #4a2c38;">Название
                            <input type="text" id="comm-pub-title" placeholder="Например: Базовая основа платья р.46" style="width: 100%; margin-top: 4px; padding: 7px 10px;">
                        </label>
                        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px;">
                            <label style="font-size: 12px; font-weight: bold; color: #4a2c38;">Автор
                                <input type="text" id="comm-pub-author" placeholder="" style="width: 100%; margin-top: 4px; padding: 7px 10px;">
                            </label>
                            <label style="font-size: 12px; font-weight: bold; color: #4a2c38;">Размеры / Рост
                                <input type="text" id="comm-pub-sizes" placeholder="44-48 / 170" style="width: 100%; margin-top: 4px; padding: 7px 10px;">
                            </label>
                        </div>
                        <label style="font-size: 12px; font-weight: bold; color: #4a2c38;">Описание
                            <textarea id="comm-pub-desc" rows="5" placeholder="Укажите прибавки на свободу облегания, рекомендуемую ткань, особенности сборки..." style="width: 100%; margin-top: 4px; padding: 8px 10px; border-radius: 10px; border: 1px solid rgba(233, 106, 150, 0.45); font-family: inherit; font-size: 12.5px; resize: vertical;"></textarea>
                        </label>
                        <div id="comm-pub-summary" style="font-size: 11.5px; color: #6d3b4e; background: rgba(255, 240, 246, 0.9); padding: 8px 10px; border-radius: 9px; border-left: 4px solid #e96a96;"></div>
                        <button type="button" id="btn-comm-submit" onclick="submitProjectToCommunity()" style="background: linear-gradient(135deg, #f48fb1, #e96a96); color: #fff; font-weight: bold; padding: 10px 14px; font-size: 13.5px; border-radius: 12px; margin-top: 4px;">Опубликовать</button>
                    </div>

                    <!-- Правая колонка: авто-снимки листов + фото изделия -->
                    <div style="display: flex; flex-direction: column; gap: 10px; background: rgba(255,255,255,0.75); padding: 14px; border-radius: 14px; border: 1px solid rgba(233, 106, 150, 0.3);">
                        <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 6px;">
                            <h3 style="margin: 0; color: #880e4f; font-size: 15px;">Снимки проекта (выберите обложку и вложения)</h3>
                            <button type="button" onclick="refreshCommunitySnapshots()" style="font-size: 11.5px; padding: 4px 10px;">Переснять листы</button>
                        </div>
                        <div id="comm-snapshots-grid" style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px;"></div>
                        <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px; padding-top: 6px; border-top: 1px dashed rgba(233, 106, 150, 0.35);">
                            <span style="font-size: 12px; color: #4a2c38; font-weight: bold;">Добавить фото:</span>
                            <input type="file" id="comm-custom-photo-input" accept="image/*" onchange="handleCommunityCustomPhotoUpload(this)" style="font-size: 11.5px;">
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `;

    document.body.appendChild(overlay);
    return overlay;
}

function openCommunityModal() {
    const overlay = ensureCommunityModalDOM();
    overlay.style.display = "flex";
    switchCommunityTab("feed");
    fetchCommunityProjects(false);
}

function closeCommunityModal() {
    const overlay = document.getElementById("community-modal-overlay");
    if (overlay) overlay.style.display = "none";
}

function switchCommunityTab(tabName) {
    communityActiveTab = tabName;
    const feedEl = document.getElementById("community-tab-feed");
    const pubEl = document.getElementById("community-tab-publish");
    const btnFeed = document.getElementById("btn-comm-tab-feed");
    const btnPub = document.getElementById("btn-comm-tab-publish");

    if (feedEl) feedEl.style.display = tabName === "feed" ? "flex" : "none";
    if (pubEl) pubEl.style.display = tabName === "publish" ? "flex" : "none";

    if (btnFeed) {
        btnFeed.style.background = tabName === "feed" ? "linear-gradient(135deg, #f48fb1, #e96a96)" : "";
        btnFeed.style.color = tabName === "feed" ? "#fff" : "";
    }
    if (btnPub) {
        btnPub.style.background = tabName === "publish" ? "linear-gradient(135deg, #f48fb1, #e96a96)" : "";
        btnPub.style.color = tabName === "publish" ? "#fff" : "";
    }

    if (tabName === "publish") {
        updateCommunityPublishSummary();
        refreshCommunitySnapshots();
    }
}

function updateCommunityPublishSummary() {
    const sumEl = document.getElementById("comm-pub-summary");
    if (!sumEl) return;
    const ptsCount = Array.isArray(points) ? points.length : 0;
    const tplsCount = Array.isArray(patternTemplates) ? patternTemplates.length : 0;
    const seamsCount = (typeof garmentSeams3D !== "undefined" && Array.isArray(garmentSeams3D)) ? garmentSeams3D.length : 0;
    sumEl.innerHTML = `В пакет проекта войдут: <b>${ptsCount}</b> узлов чертежа, <b>${tplsCount}</b> лекал(а), <b>${seamsCount}</b> швов 3D и мерки манекена.`;
}

// --- 2. ГЕНЕРАЦИЯ АВТО-СНИМКОВ ЛИСТОВ (ЧЕРТЕЖ, ЛЕКАЛА, РАСКЛАДКА, 3D-МАНЕКЕН) ---
function captureDesignSnapshotDataUrl() {
    if (!points || points.length === 0) return null;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    points.forEach(pt => {
        if (pt.x < minX) minX = pt.x;
        if (pt.x > maxX) maxX = pt.x;
        if (pt.y < minY) minY = pt.y;
        if (pt.y > maxY) maxY = pt.y;
    });
    if (!isFinite(minX)) return null;

    const pad = 35;
    const rawW = Math.max(240, (maxX - minX) + pad * 2);
    const rawH = Math.max(180, (maxY - minY) + pad * 2);
    const scale = Math.min(1.5, 820 / Math.max(rawW, rawH));

    const c = document.createElement("canvas");
    c.width = Math.round(rawW * scale);
    c.height = Math.round(rawH * scale);
    const g = c.getContext("2d");
    g.scale(scale, scale);
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, rawW, rawH);
    g.translate(-minX + pad, -minY + pad);

    points.forEach(pt => {
        if (!pt.connect || !pt.parentName) return;
        const parent = points.find(p => p.name === pt.parentName);
        if (!parent) return;
        const hasC = curves.some(cv => (cv.start === parent.name && cv.end === pt.name) || (cv.start === pt.name && cv.end === parent.name));
        if (!hasC) {
            g.beginPath(); g.strokeStyle = "#222"; g.lineWidth = 2;
            g.moveTo(parent.x, parent.y); g.lineTo(pt.x, pt.y); g.stroke();
        }
    });

    curves.forEach(cv => {
        const pS = points.find(p => p.name === cv.start);
        const pE = points.find(p => p.name === cv.end);
        if (!pS || !pE) return;
        g.beginPath(); g.strokeStyle = "#222"; g.lineWidth = 2;
        if (cv.type === "line") {
            g.moveTo(pS.x, pS.y); g.lineTo(pE.x, pE.y);
        } else if (cv.type === "bezier") {
            g.moveTo(pS.x, pS.y); g.bezierCurveTo(cv.cpX, cv.cpY, cv.cp2X, cv.cp2Y, pE.x, pE.y);
        } else if (cv.type === "arc") {
            const dx = pE.x - pS.x, dy = pE.y - pS.y, perpX = -dy, perpY = dx;
            g.moveTo(pS.x, pS.y);
            for (let t = 0; t <= 1.02; t += 0.04) {
                g.lineTo(pS.x + dx * t + perpX * (cv.fishDeflection / PIXELS_PER_CM) * Math.sin(t * Math.PI), pS.y + dy * t + perpY * (cv.fishDeflection / PIXELS_PER_CM) * Math.sin(t * Math.PI));
            }
        } else if (cv.type === "contour-tool" && cv.pts && cv.pts.length > 1) {
            g.moveTo(cv.pts.at(0).x, cv.pts.at(0).y);
            cv.pts.forEach(pt => g.lineTo(pt.x, pt.y));
        }
        g.stroke();
    });

    points.forEach(pt => {
        g.beginPath(); g.arc(pt.x, pt.y, 4, 0, Math.PI * 2);
        g.fillStyle = "#d81b60"; g.fill();
    });

    return c.toDataURL("image/jpeg", 0.82);
}

function captureInstancesSnapshotDataUrl(instancesList, drawSheetFrame = false) {
    if (!instancesList || instancesList.length === 0) return null;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;

    const polysToDraw = new Array();
    instancesList.forEach(inst => {
        const tpl = patternTemplates.find(t => t.id === inst.templateId);
        if (!tpl || !tpl.points || tpl.points.length < 3) return;
        const localCenter = getPolygonCenter(tpl.points);
        const angle = drawSheetFrame ? (inst.rotation + (90 - tpl.grainAngle)) : 0;
        const rad = (angle * Math.PI) / 180;
        const absPts = tpl.points.map(pt => {
            const mirY = inst.isMirrored ? (localCenter.y - (pt.y - localCenter.y)) : pt.y;
            return {
                x: inst.x + (pt.x * Math.cos(rad) - mirY * Math.sin(rad)),
                y: inst.y + (pt.x * Math.sin(rad) + mirY * Math.cos(rad))
            };
        });
        const allowPts = calculatePolygonAllowance(absPts, tpl.seamAllowance);
        allowPts.forEach(p => {
            if (p.x < minX) minX = p.x;
            if (p.x > maxX) maxX = p.x;
            if (p.y < minY) minY = p.y;
            if (p.y > maxY) maxY = p.y;
        });
        polysToDraw.push({ absPts, allowPts, name: tpl.name, cx: inst.x, cy: inst.y });
    });

    if (polysToDraw.length === 0 || !isFinite(minX)) return null;
    if (drawSheetFrame) {
        minX = Math.min(0, minX);
        minY = Math.min(0, minY);
        maxX = Math.max(layoutSheetWidth * PIXELS_PER_CM, maxX);
        maxY = Math.max(layoutSheetHeight * PIXELS_PER_CM, maxY);
    }

    const pad = 30;
    const rawW = Math.max(240, (maxX - minX) + pad * 2);
    const rawH = Math.max(180, (maxY - minY) + pad * 2);
    const scale = Math.min(1.5, 820 / Math.max(rawW, rawH));

    const c = document.createElement("canvas");
    c.width = Math.round(rawW * scale);
    c.height = Math.round(rawH * scale);
    const g = c.getContext("2d");
    g.scale(scale, scale);
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, rawW, rawH);
    g.translate(-minX + pad, -minY + pad);

    if (drawSheetFrame) {
        g.strokeStyle = "#d81b60";
        g.lineWidth = 2.5;
        g.strokeRect(0, 0, layoutSheetWidth * PIXELS_PER_CM, layoutSheetHeight * PIXELS_PER_CM);
    }

    polysToDraw.forEach(item => {
        g.beginPath();
        item.allowPts.forEach((p, i) => { if (i === 0) g.moveTo(p.x, p.y); else g.lineTo(p.x, p.y); });
        g.closePath();
        g.fillStyle = "rgba(244, 143, 177, 0.14)";
        g.fill();
        g.strokeStyle = "#333";
        g.lineWidth = 2;
        g.stroke();

        g.beginPath();
        item.absPts.forEach((p, i) => { if (i === 0) g.moveTo(p.x, p.y); else g.lineTo(p.x, p.y); });
        g.closePath();
        g.setLineDash([5, 4]);
        g.strokeStyle = "#880e4f";
        g.lineWidth = 1.4;
        g.stroke();
        g.setLineDash([]);

        g.fillStyle = "#222";
        g.font = "bold 12px Arial";
        g.textAlign = "center";
        g.fillText(item.name, item.cx, item.cy);
    });

    return c.toDataURL("image/jpeg", 0.82);
}

function capture3dMannequinSnapshotDataUrl() {
    if (typeof fittingRenderer === "undefined" || !fittingRenderer || !fittingScene || !fittingCamera) return null;
    try {
        fittingRenderer.render(fittingScene, fittingCamera);
        return fittingRenderer.domElement.toDataURL("image/jpeg", 0.85);
    } catch (e) {
        return null;
    }
}

function refreshCommunitySnapshots() {
    communitySnapshots.draft = captureDesignSnapshotDataUrl();
    communitySnapshots.patterns = captureInstancesSnapshotDataUrl(patternInstances, false);
    communitySnapshots.layout = captureInstancesSnapshotDataUrl(layoutInstances, true);
    communitySnapshots.view3d = capture3dMannequinSnapshotDataUrl();

    if (communitySnapshots.custom) communitySelectedCoverKey = "custom";
    else if (communitySnapshots.view3d && typeof garmentPieces3D !== "undefined" && garmentPieces3D.length > 0) communitySelectedCoverKey = "view3d";
    else if (communitySnapshots.patterns) communitySelectedCoverKey = "patterns";
    else communitySelectedCoverKey = "draft";

    renderCommunitySnapshotsUI();
}

function handleCommunityCustomPhotoUpload(input) {
    const file = input.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function (e) {
        const img = new Image();
        img.onload = function () {
            const maxSide = 900;
            const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
            const c = document.createElement("canvas");
            c.width = Math.round(img.width * scale);
            c.height = Math.round(img.height * scale);
            c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
            communitySnapshots.custom = c.toDataURL("image/jpeg", 0.82);
            communitySelectedCoverKey = "custom";
            renderCommunitySnapshotsUI();
        };
        img.src = e.target.result;
    };
    reader.readAsDataURL(file);
}

function renderCommunitySnapshotsUI() {
    const grid = document.getElementById("comm-snapshots-grid");
    if (!grid) return;

    const slots = [
        { key: "draft", title: "Лист «Чертеж»" },
        { key: "patterns", title: "Лист «Лекала»" },
        { key: "layout", title: "Лист «Раскладка»" },
        { key: "view3d", title: "3D-манекен" }
    ];
    if (communitySnapshots.custom) {
        slots.push({ key: "custom", title: "Фото изделия" });
    }

    grid.innerHTML = "";
    slots.forEach(s => {
        const dataUrl = communitySnapshots[s.key];
        const isCover = communitySelectedCoverKey === s.key && Boolean(dataUrl);
        const card = document.createElement("div");
        card.style.cssText = `border: 2px solid ${isCover ? "#d81b60" : "rgba(233,106,150,0.3)"}; border-radius: 10px; padding: 6px; background: #fff; display: flex; flex-direction: column; gap: 5px;`;

        if (dataUrl) {
            card.innerHTML = `
                <div style="display: flex; justify-content: space-between; align-items: center; font-size: 11px;">
                    <label style="display: flex; align-items: center; gap: 4px; font-weight: bold; color: #4a2c38; cursor: pointer;">
                        <input type="checkbox" class="comm-snap-include-cb" data-snap-key="${s.key}" checked style="accent-color: #d81b60;"> ${s.title}
                    </label>
                    <button type="button" onclick="communitySelectedCoverKey='${s.key}'; renderCommunitySnapshotsUI();" style="font-size: 10px; padding: 2px 6px; ${isCover ? 'background:#d81b60; color:#fff;' : ''}">
                        ${isCover ? "Обложка ★" : "На обложку"}
                    </button>
                </div>
                <img src="${dataUrl}" style="width: 100%; height: 115px; object-fit: contain; background: #fafafa; border-radius: 6px;">
            `;
        } else {
            card.innerHTML = `
                <div style="font-size: 11px; font-weight: bold; color: #999;">${s.title}</div>
                <div style="height: 115px; display: flex; align-items: center; justify-content: center; font-size: 11px; color: #aaa; background: #f9f9f9; border-radius: 6px;">Пусто</div>
            `;
        }
        grid.appendChild(card);
    });
}

function buildCurrentProjectJsonPackage() {
    return {
        appSignature: "ALKA_CAD_PROJECT",
        exportTimestamp: Date.now(),
        sheetsPayload: {
            design: {
                points: points || new Array(),
                curves: curves || new Array(),
                circles: circles || new Array()
            },
            patterns: {
                patternTemplates: patternTemplates || new Array(),
                patternInstances: patternInstances || new Array(),
                garmentSeams3D: typeof garmentSeams3D !== "undefined" ? garmentSeams3D : new Array(),
                mannequinParams: (typeof fittingMannequin !== "undefined" && fittingMannequin) ? fittingMannequin.params : null
            },
            layout: {
                layoutInstances: layoutInstances || new Array(),
                layoutSheetWidth: layoutSheetWidth || 150,
                layoutSheetHeight: layoutSheetHeight || 300,
                layoutTotalSetsCount: layoutTotalSetsCount || 1
            }
        }
    };
}

async function fetchCommunityProjects(forceRefresh = false) {
    const statusEl = document.getElementById("community-feed-status");
    const grid = document.getElementById("community-cards-grid");

    if (!COMMUNITY_APPS_SCRIPT_URL) {
        if (statusEl) statusEl.textContent = "Ожидается подключение Google Apps Script (Шаг 2)";
        if (grid) {
            grid.innerHTML = `<div style="grid-column: 1 / -1; text-align: center; padding: 30px; color: #6d3b4e; background: rgba(255,255,255,0.7); border-radius: 14px;">
                <b>Облачный сервер Google ещё не привязан.</b><br>На Шаге 2 мы подключим URL вашего Google Apps Script, и здесь появится общая лента лекал!
            </div>`;
        }
        return;
    }

    if (!forceRefresh && communityProjectsCache.length > 0) {
        renderCommunityFeedCards();
        return;
    }

    if (statusEl) statusEl.textContent = "Загрузка проектов из облака...";
    try {
        const resp = await fetch(COMMUNITY_APPS_SCRIPT_URL + "?action=list");
        const data = await resp.json();
        communityProjectsCache = Array.isArray(data.projects) ? data.projects : new Array();
        if (statusEl) statusEl.textContent = `Проектов в библиотеке: ${communityProjectsCache.length}`;
        renderCommunityFeedCards();
    } catch (err) {
        if (statusEl) statusEl.textContent = "Ошибка соединения с сервером Сообщества";
    }
}

function renderCommunityFeedCards() {
    const grid = document.getElementById("community-cards-grid");
    if (!grid) return;

    const query = (document.getElementById("community-search-input")?.value || "").trim().toLowerCase();
    const filtered = communityProjectsCache.filter(p => {
        if (!query) return true;
        return String(p.title || "").toLowerCase().includes(query)
            || String(p.author || "").toLowerCase().includes(query)
            || String(p.sizes || "").toLowerCase().includes(query)
            || String(p.description || "").toLowerCase().includes(query);
    });

    if (filtered.length === 0) {
        grid.innerHTML = `<div style="grid-column: 1 / -1; text-align: center; padding: 30px; color: #7a4b5c;">Проекты не найдены.</div>`;
        return;
    }

    grid.innerHTML = "";
        grid.style.minHeight = "0";
    filtered.forEach(proj => {
        const card = document.createElement("div");
        card.style.cssText = "background: rgba(255,255,255,0.88); border-radius: 14px; border: 1px solid rgba(233,106,150,0.35); display: flex; flex-direction: column; box-shadow: 0 6px 18px rgba(186,85,122,0.12);";
        const coverSrc = proj.coverUrl || "";
             const coverHtml = coverSrc
          ? `<div onclick="openCommunityProjectDetails('${proj.id}')" title="Нажмите, чтобы посмотреть все листы и фото проекта" style="cursor: pointer; position: relative; width: 100%; height: 165px; min-height: 165px; max-height: 165px; display: flex; align-items: center; justify-content: center; background: #fff; border-bottom: 1px solid #f3dce4; border-radius: 14px 14px 0 0; overflow: hidden; padding: 6px; box-sizing: border-box;">
                 <img src="${coverSrc}" style="max-width: 100%; max-height: 153px; width: auto; height: auto; object-fit: contain; display: block;">
                 <span style="position: absolute; bottom: 6px; right: 8px; background: rgba(136, 14, 79, 0.78); color: #fff; font-size: 10px; padding: 2px 7px; border-radius: 8px;">Подробнее</span>
             </div>`
          : `<div onclick="openCommunityProjectDetails('${proj.id}')" style="cursor: pointer; height: 165px; min-height: 165px; display: flex; align-items: center; justify-content: center; background: #fff5f8; color: #b57b90; font-size: 12px; border-bottom: 1px solid #f3dce4; border-radius: 14px 14px 0 0;">Нет обложки (открыть)</div>`;

        card.innerHTML = `
            ${coverHtml}
            <div style="padding: 12px; display: flex; flex-direction: column; gap: 6px; flex: 1;">
                <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 6px;">
                    <b style="color: #880e4f; font-size: 14px;">${proj.title || "Без названия"}</b>
                    <span style="font-size: 11px; background: #fce4ec; color: #ad1457; padding: 2px 7px; border-radius: 8px; font-weight: bold; white-space: nowrap;">${proj.sizes || "—"}</span>
                </div>
                <div style="font-size: 11px; color: #7a4b5c;">Автор: <b>${proj.author || "Аноним"}</b> • ${proj.date || ""}</div>
                <div style="font-size: 12px; color: #4a2c38; line-height: 1.35; flex: 1;">${proj.description || "Без описания"}</div>
                <button type="button" onclick="loadCommunityProjectIntoSapr('${proj.id}')" style="margin-top: 6px; background: linear-gradient(135deg, #f48fb1, #e96a96); color: #fff; font-weight: bold; padding: 7px 10px; border-radius: 10px; font-size: 12px;">Открыть в САПР ⬇</button>
            </div>
        `;
        grid.appendChild(card);
    });
}

async function submitProjectToCommunity() {
    const title = (document.getElementById("comm-pub-title")?.value || "").trim();
    const author = (document.getElementById("comm-pub-author")?.value || "").trim() || "Конструктор";
    const sizes = (document.getElementById("comm-pub-sizes")?.value || "").trim() || "Базовый";
    const description = (document.getElementById("comm-pub-desc")?.value || "").trim();

    if (!title) {
        alert("Укажите название изделия перед публикацией!");
        return;
    }
    if (!COMMUNITY_APPS_SCRIPT_URL) {
        alert("Сначала подключите URL Google Apps Script на Шаге 2!");
        return;
    }

    const attachedImages = new Array();
    document.querySelectorAll(".comm-snap-include-cb:checked").forEach(cb => {
        const key = cb.getAttribute("data-snap-key");
        if (key && communitySnapshots[key]) {
            attachedImages.push({
                key: key,
                isCover: key === communitySelectedCoverKey,
                dataUrl: communitySnapshots[key]
            });
        }
    });

    const btn = document.getElementById("btn-comm-submit");
    if (btn) { btn.disabled = true; btn.textContent = "Публикация в облако..."; }

    try {
        const payload = {
            action: "publish",
            title: title,
            author: author,
            sizes: sizes,
            description: description,
            coverKey: communitySelectedCoverKey,
            images: attachedImages,
            projectJson: JSON.stringify(buildCurrentProjectJsonPackage())
        };

        const resp = await fetch(COMMUNITY_APPS_SCRIPT_URL, {
            method: "POST",
            body: JSON.stringify(payload)
        });
        const res = await resp.json();
        if (res.status === "ok") {
            currentStatusLog = `Проект «${title}» успешно опубликован в Сообществе!`;
            switchCommunityTab("feed");
            await fetchCommunityProjects(true);
        } else {
            alert("Ошибка публикации: " + (res.message || "неизвестная ошибка"));
        }
    } catch (err) {
        alert("Не удалось отправить проект в облако. Проверьте интернет-соединение.");
    } finally {
        if (btn) { btn.disabled = false; btn.textContent = "Опубликовать в Сообщество 🚀"; }
    }
}

async function loadCommunityProjectIntoSapr(projectId) {
    if (!COMMUNITY_APPS_SCRIPT_URL) return;
    const statusEl = document.getElementById("community-feed-status");
    if (statusEl) statusEl.textContent = "Скачивание файла лекал...";

    try {
        const resp = await fetch(`${COMMUNITY_APPS_SCRIPT_URL}?action=get&id=${encodeURIComponent(projectId)}`);
        const data = await resp.json();
        if (!data || !data.projectJson) {
            alert("Файл проекта не найден на сервере.");
            return;
        }
        const blob = new Blob([data.projectJson], { type: "application/json" });
        const fakeFile = new File([blob], "community_project.json", { type: "application/json" });
        if (typeof executeJsonFileImport === "function") {
            executeJsonFileImport({ files: [fakeFile] });
        }
        closeCommunityModal();
    } catch (err) {
        alert("Ошибка при загрузке проекта из Сообщества.");
    }
}
// --- 4. ГАЛЕРЕЯ ПРОСМОТРА ВСЕХ СНИМКОВ ПРОЕКТА ---
const COMMUNITY_SLIDE_LABELS = {
    draft: "Лист «Чертеж»",
    patterns: "Лист «Лекала»",
    layout: "Лист «Раскладка»",
    view3d: "3D-манекен",
    custom: "Фото изделия",
    photo: "Снимок"
};

let activeGallerySlides = new Array();

function ensureCommunityDetailsModalDOM() {
    let overlay = document.getElementById("community-details-overlay");
    if (overlay) return overlay;

    overlay = document.createElement("div");
    overlay.id = "community-details-overlay";
    overlay.className = "modal-overlay";
    overlay.style.cssText = "display: none; z-index: 240; padding: 20px;";
    overlay.innerHTML = `
        <div class="modal-window" style="width: 88vw; max-width: 980px; max-height: 86vh; display: flex; flex-direction: column; padding: 18px 22px; gap: 12px; overflow: hidden;">
            <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid rgba(233,106,150,0.3); padding-bottom: 8px; gap: 10px;">
                <div>
                    <h3 id="comm-det-title" style="margin: 0; color: #880e4f; font-size: 18px;">Проект</h3>
                    <div id="comm-det-meta" style="font-size: 12px; color: #7a4b5c; margin-top: 2px;"></div>
                </div>
                <button type="button" class="btn-cancel" onclick="closeCommunityDetailsModal()" style="padding: 6px 12px; font-weight: bold;">Закрыть ✖</button>
            </div>

            <div style="display: grid; grid-template-columns: 1.6fr 1fr; gap: 16px; flex: 1; min-height: 0; overflow: hidden;">
                <!-- Левая часть: крупный слайд + миниатюры -->
                <div style="display: flex; flex-direction: column; gap: 8px; min-height: 0;">
                    <div style="flex: 1; min-height: 240px; background: #fff; border-radius: 12px; border: 1px solid rgba(233,106,150,0.3); display: flex; align-items: center; justify-content: center; padding: 10px; overflow: hidden;">
                        <img id="comm-det-main-img" src="" style="max-width: 100%; max-height: 100%; object-fit: contain; display: none;">
                        <div id="comm-det-img-status" style="font-size: 13px; color: #880e4f;">Загрузка снимков...</div>
                    </div>
                    <div id="comm-det-thumbs" style="display: flex; gap: 8px; overflow-x: auto; padding-bottom: 2px;"></div>
                </div>

                <!-- Правая часть: описание и кнопка загрузки -->
                <div style="display: flex; flex-direction: column; justify-content: space-between; gap: 12px; background: rgba(255,255,255,0.75); padding: 14px; border-radius: 12px; border: 1px solid rgba(233,106,150,0.3); overflow-y: auto;">
                    <div>
                        <div style="font-size: 12px; font-weight: bold; color: #880e4f; margin-bottom: 6px;">Описание и примечания:</div>
                        <div id="comm-det-desc" style="font-size: 12.5px; color: #4a2c38; line-height: 1.45; white-space: pre-wrap;"></div>
                    </div>
                    <button type="button" id="comm-det-load-btn" style="background: linear-gradient(135deg, #f48fb1, #e96a96); color: #fff; font-weight: bold; padding: 10px 14px; border-radius: 12px; font-size: 13px;">Открыть этот проект в САПР ⬇</button>
                </div>
            </div>
        </div>
    `;
    document.body.appendChild(overlay);
    return overlay;
}

function closeCommunityDetailsModal() {
    const overlay = document.getElementById("community-details-overlay");
    if (overlay) overlay.style.display = "none";
}

function selectCommunityGallerySlide(idx) {
    const slide = activeGallerySlides.at(idx);
    const mainImg = document.getElementById("comm-det-main-img");
    const statusEl = document.getElementById("comm-det-img-status");
    if (!slide || !mainImg) return;

    mainImg.src = slide.dataUrl;
    mainImg.style.display = "block";
    if (statusEl) statusEl.style.display = "none";

    document.querySelectorAll(".comm-det-thumb-btn").forEach((btn, i) => {
        btn.style.borderColor = i === idx ? "#d81b60" : "rgba(233,106,150,0.35)";
        btn.style.background = i === idx ? "#fce4ec" : "#fff";
    });
}

async function openCommunityProjectDetails(projectId) {
    const proj = communityProjectsCache.find(p => p.id === projectId);
    if (!proj) return;

    const overlay = ensureCommunityDetailsModalDOM();
    overlay.style.display = "flex";

    document.getElementById("comm-det-title").textContent = proj.title || "Без названия";
    document.getElementById("comm-det-meta").innerHTML = `Автор: <b>${proj.author || "Аноним"}</b> • Размеры: <b>${proj.sizes || "—"}</b> • ${proj.date || ""}`;
    document.getElementById("comm-det-desc").textContent = proj.description || "Автор не оставил текстового описания.";

    const loadBtn = document.getElementById("comm-det-load-btn");
    if (loadBtn) {
        loadBtn.onclick = () => {
            closeCommunityDetailsModal();
            loadCommunityProjectIntoSapr(projectId);
        };
    }

    const mainImg = document.getElementById("comm-det-main-img");
    const statusEl = document.getElementById("comm-det-img-status");
    const thumbsBox = document.getElementById("comm-det-thumbs");
    thumbsBox.innerHTML = "";

    activeGallerySlides = new Array();
    if (proj.coverUrl) {
        activeGallerySlides.push({ key: "cover", label: "Обложка", dataUrl: proj.coverUrl });
        selectCommunityGallerySlide(0);
    } else {
        mainImg.style.display = "none";
        statusEl.style.display = "block";
        statusEl.textContent = "Загрузка всех снимков проекта...";
    }

    if (!COMMUNITY_APPS_SCRIPT_URL) return;

    try {
        const resp = await fetch(`${COMMUNITY_APPS_SCRIPT_URL}?action=gallery&id=${encodeURIComponent(projectId)}`);
        const data = await resp.json();
        if (data && Array.isArray(data.images) && data.images.length > 0) {
            activeGallerySlides = data.images.map(im => ({
                key: im.key,
                label: COMMUNITY_SLIDE_LABELS[im.key] || "Снимок",
                dataUrl: im.dataUrl
            }));
            thumbsBox.innerHTML = "";
            activeGallerySlides.forEach((sl, idx) => {
                const btn = document.createElement("button");
                btn.type = "button";
                btn.className = "comm-det-thumb-btn";
                btn.style.cssText = "display: flex; flex-direction: column; align-items: center; gap: 3px; padding: 4px 6px; border-radius: 8px; border: 2px solid rgba(233,106,150,0.35); background: #fff; cursor: pointer; min-width: 84px;";
                btn.innerHTML = `
                    <img src="${sl.dataUrl}" style="width: 72px; height: 48px; object-fit: contain;">
                    <span style="font-size: 10px; color: #5c1632; font-weight: bold;">${sl.label}</span>
                `;
                btn.onclick = () => selectCommunityGallerySlide(idx);
                thumbsBox.appendChild(btn);
            });
            selectCommunityGallerySlide(0);
        } else if (activeGallerySlides.length === 0) {
            statusEl.textContent = "К этому проекту не прикреплены изображения.";
        }
    } catch (err) {
        if (activeGallerySlides.length === 0) {
            statusEl.textContent = "Не удалось загрузить галерею.";
        }
    }
}
