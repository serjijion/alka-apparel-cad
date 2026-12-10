// =========================================================================
// МОДУЛЬ СОСТОЯНИЯ И ГЛОБАЛЬНЫХ ПЕРЕМЕННЫХ (js/state.js)
// =========================================================================

const canvas = document.getElementById('saprCanvas');
const ctx = canvas.getContext('2d');
const container = document.getElementById('canvas-container');
const pCanvas = document.getElementById('patternPreviewCanvas');
const pCtx = pCanvas.getContext('2d');

// Переменные чертежного пространства
let points = [];
let currentMousePos = { x: 0, y: 0 };
let activeDirection = null;
let draggedPoint = null;
let isPanning = false;
let cameraOffset = { x: 0, y: 0 };
let panStart = { x: 0, y: 0 };
let pendingPointData = null;
let lastUnit = "cm";

// Измерения и масштабирование
let zoom = 1.0;
const PIXELS_PER_CM = 20;
let showDimensions = false;

// Опорные точки конструирования
let selectedParentPoint = null;
let fixedParentPoint = null;
let currentStatusLog = "Установлена стартовая точка A0";

// Системный контроллер удаления элементов
let deleteMode = false;
let hoveredPointForDelete = null;
let hoveredLineForDelete = null;
let hoveredCircleForDelete = null;
let nodePendingDeleteIndex = null;

// Интегрированные лекальные кривые Безье/Дуги
let curves = [];
let curveMode = 'none';
let draggedCurveControl = null;
let draggedHandle = null;
let activeHandlePoint = null;

// --- ИНСТРУМЕНТ РАДИУС И МОДАЛЬНОЕ ОКНО ---
let circles = []; // Массив для хранения построенных окружностей
let radiusToolActive = false; // Флаг активности режима "Radii"
let pendingCircleNode = null; // Точка, для которой открыта модалка радиуса

// --- ИНСТРУМЕНТ ПЕРЕСЕЧЕНИЯ ---
let intersectionToolActive = false; // Флаг режима пересечений
let selectedIntersectionElement = null; // Выбранный для анализа элемент чертежа
let foundIntersectionsData = []; // Найденные точки пересечений на холсте

// Переменные инструмента физического контура (Рыбка/Сапожок)
let contourToolActive = false;
let templateSelectStart = 0.15;
let templateSelectEnd = 0.65;
let isProjectingContour = false;
let projectedCurveGeometry = [];

// СИСТЕМНЫЕ НАСТРОЙКИ ИНСТРУМЕНТА "КАЛЬКА"
let tracingImageObj = new Image();
let tracingActiveKey = "none";
let tracingScale = 1.0;
let tracingAngleDeg = 0;
let tracingOffsetCm = { x: 10, y: 10 };
let tracingIsMirroredOY = false;
let tracingIsMirroredOX = false;

// --- ИНСТРУМЕНТ СВОБОДНОГО ВЫДЕЛЕНИЯ ЛИНИЙ ---
let selectLinesMode = false; // Флаг активности режима выделения
let selectedDesignLines = [];

// Состояния для модификации выделенного участка
let moveSubpathActive = false; // Режим переноса активен
let isDraggingSubpath = false; // Происходит ли физический перенос в данный момент
let subpathDragStartMouse = { x: 0, y: 0 }; // Стартовая позиция мыши при переносе

// --- СТРУКТУРЫ ДЛЯ МОДУЛЯ ЛЕКАЛ И АВТО-РАСКЛАДКИ ---
let currentWorkScreen = 'design'; // 'design', 'patterns', 'layout'
let currentPdfGridPreview = 'none';
let patternCreationActive = false;
let selectedCreationPoints = []; // Точки, выбранные для обхода нового лекала
let dartCreationActive = false; // Режим обвода внутренних вытачек
let activeTemplateForDart = null; // Ссылка на лекало, куда запекается вытачка

let patternTemplates = []; // База созданных лекал (паспорт детали)
let patternInstances = []; // Фигуры на поле "Лекала" и "Раскладка"
let layoutInstances = []; // ИЗОЛИРОВАННЫЙ МАССИВ ДЕТАЛЕЙ ДЛЯ ЭКРАНА РАСКЛАДКИ
let selectedPatternInstance = null; // Выбранная деталь для двигания/дублирования
let isDraggingPatternInstance = false;
let patternDragOffset = { x: 0, y: 0 };

// Параметры листа раскладки (ткани)
let layoutSheetWidth = 150; // в см (ширина рулона)
let layoutSheetHeight = 300; // в см (длина настила)
let layoutParamsOverlayActive = false;
let layoutTotalSetsCount = 1; // Число запрашиваемых комплектов кроя

// Флаги клавиш и липких кнопок
window.ctrlPressed = false;
window.shiftPressed = false;
let stickyCtrlActive = false;
let stickyShiftActive = false;

