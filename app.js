// ============================================================
// Flujograma - Editor Rápido
// ============================================================

const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const canvasArea = document.getElementById('canvas-area');
const textInput = document.getElementById('text-input');
const labelInput = document.getElementById('label-input');

// --- Estado global ---
let nodes = [];
let connections = [];
let nextId = 1;
let currentTool = 'select';
let selectedNode = null;
let selectedConnection = null;
let draggingNode = null;
let dragOffset = { x: 0, y: 0 };
let connectingFrom = null; // nodo origen al crear conexión
let tempLine = null; // línea temporal al conectar

// Paneo del canvas
let panOffset = { x: 0, y: 0 };
let isPanning = false;
let panStart = { x: 0, y: 0 };

// --- Configuración de nodos ---
const NODE_DEFAULTS = {
  start:    { w: 150, h: 60, color: '#4ade80', border: '#166534', text: 'Inicio' },
  process:  { w: 160, h: 70, color: '#60a5fa', border: '#1e40af', text: 'Proceso' },
  decision: { w: 160, h: 100, color: '#fbbf24', border: '#92400e', text: '¿Condición?' },
  io:       { w: 160, h: 65, color: '#c084fc', border: '#581c87', text: 'Datos' },
};

// --- Resize del canvas ---
function resizeCanvas() {
  canvas.width = canvasArea.clientWidth;
  canvas.height = canvasArea.clientHeight;
  draw();
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

// ============================================================
// DIBUJO
// ============================================================

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.translate(panOffset.x, panOffset.y);

  drawGrid();
  connections.forEach(c => drawConnection(c));

  // Línea temporal al conectar
  if (tempLine) {
    ctx.beginPath();
    ctx.setLineDash([6, 4]);
    ctx.strokeStyle = '#0ea5e9';
    ctx.lineWidth = 2;
    ctx.moveTo(tempLine.x1, tempLine.y1);
    ctx.lineTo(tempLine.x2, tempLine.y2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  nodes.forEach(n => drawNode(n));
  ctx.restore();
}

function drawGrid() {
  const step = 30;
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1;
  const startX = -panOffset.x - ((-panOffset.x) % step);
  const startY = -panOffset.y - ((-panOffset.y) % step);
  for (let x = startX; x < canvas.width - panOffset.x; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, -panOffset.y);
    ctx.lineTo(x, canvas.height - panOffset.y);
    ctx.stroke();
  }
  for (let y = startY; y < canvas.height - panOffset.y; y += step) {
    ctx.beginPath();
    ctx.moveTo(-panOffset.x, y);
    ctx.lineTo(canvas.width - panOffset.x, y);
    ctx.stroke();
  }
}

function drawNode(node) {
  const { x, y, w, h, type, text } = node;
  const isSelected = selectedNode && selectedNode.id === node.id;

  ctx.save();

  // Sombra
  ctx.shadowColor = 'rgba(0,0,0,0.3)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 3;

  // Forma
  ctx.fillStyle = node.color;
  ctx.strokeStyle = isSelected ? '#0ea5e9' : node.border;
  ctx.lineWidth = isSelected ? 3 : 2;

  switch (type) {
    case 'start':
      drawRoundedRect(x, y, w, h, h / 2);
      break;
    case 'process':
      drawRoundedRect(x, y, w, h, 8);
      break;
    case 'decision':
      drawDiamond(x, y, w, h);
      break;
    case 'io':
      drawParallelogram(x, y, w, h);
      break;
  }

  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.stroke();

  // Texto
  ctx.fillStyle = '#1e293b';
  ctx.font = 'bold 13px Segoe UI, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  wrapText(text, x + w / 2, y + h / 2, w - 20, 16);

  // Puntos de conexión si está seleccionado
  if (isSelected || currentTool === 'connect') {
    drawConnectionPoints(node);
  }

  ctx.restore();
}

function drawRoundedRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

function drawDiamond(x, y, w, h) {
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y);
  ctx.lineTo(x + w, y + h / 2);
  ctx.lineTo(x + w / 2, y + h);
  ctx.lineTo(x, y + h / 2);
  ctx.closePath();
}

function drawParallelogram(x, y, w, h) {
  const offset = 20;
  ctx.beginPath();
  ctx.moveTo(x + offset, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w - offset, y + h);
  ctx.lineTo(x, y + h);
  ctx.closePath();
}

function drawConnectionPoints(node) {
  const points = getConnectionPoints(node);
  points.forEach(p => {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#0ea5e9';
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.stroke();
  });
}

function getConnectionPoints(node) {
  const { x, y, w, h } = node;
  return [
    { x: x + w / 2, y: y, side: 'top' },
    { x: x + w, y: y + h / 2, side: 'right' },
    { x: x + w / 2, y: y + h, side: 'bottom' },
    { x: x, y: y + h / 2, side: 'left' },
  ];
}

function drawConnection(conn) {
  const fromNode = nodes.find(n => n.id === conn.from);
  const toNode = nodes.find(n => n.id === conn.to);
  if (!fromNode || !toNode) return;

  const start = getClosestPoint(fromNode, toNode);
  const end = getClosestPoint(toNode, fromNode);

  const isSelected = selectedConnection && selectedConnection.id === conn.id;

  ctx.beginPath();
  ctx.strokeStyle = isSelected ? '#0ea5e9' : '#94a3b8';
  ctx.lineWidth = isSelected ? 3 : 2;

  // Línea con curva suave
  const midX = (start.x + end.x) / 2;
  const midY = (start.y + end.y) / 2;

  if (start.side === 'bottom' && end.side === 'top') {
    ctx.moveTo(start.x, start.y);
    ctx.lineTo(start.x, midY);
    ctx.lineTo(end.x, midY);
    ctx.lineTo(end.x, end.y);
  } else if (start.side === 'right' && end.side === 'left') {
    ctx.moveTo(start.x, start.y);
    ctx.lineTo(midX, start.y);
    ctx.lineTo(midX, end.y);
    ctx.lineTo(end.x, end.y);
  } else {
    ctx.moveTo(start.x, start.y);
    ctx.quadraticCurveTo(start.x, end.y, end.x, end.y);
  }
  ctx.stroke();

  // Flecha
  drawArrow(end.x, end.y, end.side);

  // Etiqueta
  if (conn.label) {
    ctx.fillStyle = '#0f172a';
    ctx.font = '11px Segoe UI, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const lx = (start.x + end.x) / 2;
    const ly = (start.y + end.y) / 2;
    const metrics = ctx.measureText(conn.label);
    const pad = 4;
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(lx - metrics.width / 2 - pad, ly - 8 - pad, metrics.width + pad * 2, 16 + pad * 2);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(conn.label, lx, ly);
  }
}

function getClosestPoint(fromNode, toNode) {
  const points = getConnectionPoints(fromNode);
  const targetX = toNode.x + toNode.w / 2;
  const targetY = toNode.y + toNode.h / 2;
  let closest = points[0];
  let minDist = Infinity;
  points.forEach(p => {
    const d = Math.hypot(p.x - targetX, p.y - targetY);
    if (d < minDist) { minDist = d; closest = p; }
  });
  return closest;
}

function drawArrow(x, y, side) {
  const size = 10;
  ctx.fillStyle = ctx.strokeStyle;
  ctx.beginPath();
  switch (side) {
    case 'top':
      ctx.moveTo(x, y);
      ctx.lineTo(x - size / 2, y - size);
      ctx.lineTo(x + size / 2, y - size);
      break;
    case 'bottom':
      ctx.moveTo(x, y);
      ctx.lineTo(x - size / 2, y + size);
      ctx.lineTo(x + size / 2, y + size);
      break;
    case 'left':
      ctx.moveTo(x, y);
      ctx.lineTo(x - size, y - size / 2);
      ctx.lineTo(x - size, y + size / 2);
      break;
    case 'right':
      ctx.moveTo(x, y);
      ctx.lineTo(x + size, y - size / 2);
      ctx.lineTo(x + size, y + size / 2);
      break;
  }
  ctx.closePath();
  ctx.fill();
}

function wrapText(text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  const lines = [];
  words.forEach(word => {
    const testLine = line + (line ? ' ' : '') + word;
    if (ctx.measureText(testLine).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = testLine;
    }
  });
  lines.push(line);
  const startY = y - ((lines.length - 1) * lineHeight) / 2;
  lines.forEach((l, i) => {
    ctx.fillText(l, x, startY + i * lineHeight);
  });
}

// ============================================================
// INTERACCIÓN
// ============================================================

// --- Herramientas ---
document.querySelectorAll('.tool-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tool-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    currentTool = btn.dataset.tool;
    canvasArea.className = 'mode-' + currentTool;
    selectedNode = null;
    selectedConnection = null;
    connectingFrom = null;
    draw();
  });
});

// --- Drag desde paleta ---
document.querySelectorAll('.palette-item').forEach(item => {
  item.addEventListener('dragstart', e => {
    e.dataTransfer.setData('nodeType', item.dataset.type);
  });
});

canvasArea.addEventListener('dragover', e => e.preventDefault());
canvasArea.addEventListener('drop', e => {
  e.preventDefault();
  const type = e.dataTransfer.getData('nodeType');
  if (!type) return;
  const rect = canvas.getBoundingClientRect();
  const defaults = NODE_DEFAULTS[type];
  const x = e.clientX - rect.left - panOffset.x - defaults.w / 2;
  const y = e.clientY - rect.top - panOffset.y - defaults.h / 2;
  addNode(type, snapToGrid(x), snapToGrid(y));
});

function snapToGrid(val) {
  return Math.round(val / 15) * 15;
}

function addNode(type, x, y) {
  const defaults = NODE_DEFAULTS[type];
  const node = {
    id: nextId++,
    type,
    x, y,
    w: defaults.w,
    h: defaults.h,
    color: defaults.color,
    border: defaults.border,
    text: defaults.text,
  };
  nodes.push(node);
  selectedNode = node;
  draw();
  return node;
}

// --- Mouse en canvas ---
canvas.addEventListener('mousedown', onMouseDown);
canvas.addEventListener('mousemove', onMouseMove);
canvas.addEventListener('mouseup', onMouseUp);
canvas.addEventListener('dblclick', onDoubleClick);
canvas.addEventListener('contextmenu', e => e.preventDefault());

function toCanvasCoords(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: e.clientX - rect.left - panOffset.x,
    y: e.clientY - rect.top - panOffset.y,
  };
}

function onMouseDown(e) {
  // Botón medio o Ctrl+click para paneo
  if (e.button === 1 || (e.button === 0 && e.ctrlKey)) {
    isPanning = true;
    panStart = { x: e.clientX - panOffset.x, y: e.clientY - panOffset.y };
    canvas.style.cursor = 'grabbing';
    return;
  }

  const pos = toCanvasCoords(e);

  if (currentTool === 'select') {
    const node = findNodeAt(pos.x, pos.y);
    if (node) {
      selectedNode = node;
      selectedConnection = null;
      draggingNode = node;
      dragOffset = { x: pos.x - node.x, y: pos.y - node.y };
      canvasArea.classList.add('dragging');
    } else {
      const conn = findConnectionAt(pos.x, pos.y);
      selectedNode = null;
      selectedConnection = conn;
    }
    draw();
  }

  if (currentTool === 'connect') {
    const node = findNodeAt(pos.x, pos.y);
    if (node) {
      if (!connectingFrom) {
        connectingFrom = node;
      } else if (node.id !== connectingFrom.id) {
        // Crear conexión
        connections.push({
          id: nextId++,
          from: connectingFrom.id,
          to: node.id,
          label: '',
        });
        connectingFrom = null;
        tempLine = null;
        draw();
      }
    } else {
      connectingFrom = null;
      tempLine = null;
      draw();
    }
  }

  if (currentTool === 'delete') {
    const node = findNodeAt(pos.x, pos.y);
    if (node) {
      nodes = nodes.filter(n => n.id !== node.id);
      connections = connections.filter(c => c.from !== node.id && c.to !== node.id);
      selectedNode = null;
      draw();
      return;
    }
    const conn = findConnectionAt(pos.x, pos.y);
    if (conn) {
      connections = connections.filter(c => c.id !== conn.id);
      selectedConnection = null;
      draw();
    }
  }
}

function onMouseMove(e) {
  if (isPanning) {
    panOffset.x = e.clientX - panStart.x;
    panOffset.y = e.clientY - panStart.y;
    draw();
    return;
  }

  const pos = toCanvasCoords(e);

  if (draggingNode) {
    draggingNode.x = snapToGrid(pos.x - dragOffset.x);
    draggingNode.y = snapToGrid(pos.y - dragOffset.y);
    draw();
  }

  if (currentTool === 'connect' && connectingFrom) {
    const cp = getClosestPoint(connectingFrom, {
      x: pos.x, y: pos.y, w: 0, h: 0
    });
    tempLine = { x1: cp.x, y1: cp.y, x2: pos.x, y2: pos.y };
    draw();
  }
}

function onMouseUp(e) {
  if (isPanning) {
    isPanning = false;
    canvas.style.cursor = '';
    return;
  }
  if (draggingNode) {
    draggingNode = null;
    canvasArea.classList.remove('dragging');
  }
}

function onDoubleClick(e) {
  const pos = toCanvasCoords(e);

  // Doble clic en nodo: editar texto
  const node = findNodeAt(pos.x, pos.y);
  if (node) {
    showTextInput(node);
    return;
  }

  // Doble clic en conexión: editar etiqueta
  const conn = findConnectionAt(pos.x, pos.y);
  if (conn) {
    showLabelInput(conn, pos);
    return;
  }

  // Doble clic en vacío con herramienta select: crear proceso rápido
  if (currentTool === 'select') {
    const newNode = addNode('process', snapToGrid(pos.x - 80), snapToGrid(pos.y - 35));
    showTextInput(newNode);
  }
}

// --- Teclado ---
document.addEventListener('keydown', e => {
  if (textInput.classList.contains('hidden') === false) return;
  if (labelInput.classList.contains('hidden') === false) return;

  if (e.key === 'Delete' || e.key === 'Backspace') {
    if (selectedNode) {
      nodes = nodes.filter(n => n.id !== selectedNode.id);
      connections = connections.filter(c => c.from !== selectedNode.id && c.to !== selectedNode.id);
      selectedNode = null;
      draw();
    } else if (selectedConnection) {
      connections = connections.filter(c => c.id !== selectedConnection.id);
      selectedConnection = null;
      draw();
    }
  }

  if (e.key === 'Escape') {
    selectedNode = null;
    selectedConnection = null;
    connectingFrom = null;
    tempLine = null;
    draw();
  }
});

// --- Búsqueda de elementos ---
function findNodeAt(x, y) {
  // Buscar de arriba a abajo (último dibujado primero)
  for (let i = nodes.length - 1; i >= 0; i--) {
    const n = nodes[i];
    if (isPointInNode(x, y, n)) return n;
  }
  return null;
}

function isPointInNode(x, y, node) {
  switch (node.type) {
    case 'decision': {
      // Punto dentro del diamante
      const cx = node.x + node.w / 2;
      const cy = node.y + node.h / 2;
      const dx = Math.abs(x - cx) / (node.w / 2);
      const dy = Math.abs(y - cy) / (node.h / 2);
      return dx + dy <= 1;
    }
    default:
      return x >= node.x && x <= node.x + node.w &&
             y >= node.y && y <= node.y + node.h;
  }
}

function findConnectionAt(x, y) {
  const threshold = 8;
  for (const conn of connections) {
    const fromNode = nodes.find(n => n.id === conn.from);
    const toNode = nodes.find(n => n.id === conn.to);
    if (!fromNode || !toNode) continue;

    const start = getClosestPoint(fromNode, toNode);
    const end = getClosestPoint(toNode, fromNode);
    if (distToSegment(x, y, start.x, start.y, end.x, end.y) < threshold) {
      return conn;
    }
  }
  return null;
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

// --- Edición de texto ---
function showTextInput(node) {
  const rect = canvas.getBoundingClientRect();
  textInput.value = node.text;
  textInput.style.left = (node.x + panOffset.x + node.w / 2 - 70) + 'px';
  textInput.style.top = (node.y + panOffset.y + node.h / 2 - 14) + 'px';
  textInput.style.width = '140px';
  textInput.classList.remove('hidden');
  textInput.focus();
  textInput.select();

  const finish = () => {
    node.text = textInput.value || node.text;
    textInput.classList.add('hidden');
    textInput.removeEventListener('blur', finish);
    textInput.removeEventListener('keydown', onKey);
    draw();
  };
  const onKey = (e) => {
    if (e.key === 'Enter') finish();
    if (e.key === 'Escape') { textInput.classList.add('hidden'); textInput.removeEventListener('blur', finish); }
  };
  textInput.addEventListener('blur', finish);
  textInput.addEventListener('keydown', onKey);
}

function showLabelInput(conn, pos) {
  const rect = canvas.getBoundingClientRect();
  labelInput.value = conn.label || '';
  labelInput.style.left = (pos.x + panOffset.x - 40) + 'px';
  labelInput.style.top = (pos.y + panOffset.y - 14) + 'px';
  labelInput.classList.remove('hidden');
  labelInput.focus();

  const finish = () => {
    conn.label = labelInput.value;
    labelInput.classList.add('hidden');
    labelInput.removeEventListener('blur', finish);
    labelInput.removeEventListener('keydown', onKey);
    draw();
  };
  const onKey = (e) => {
    if (e.key === 'Enter') finish();
    if (e.key === 'Escape') { labelInput.classList.add('hidden'); labelInput.removeEventListener('blur', finish); }
  };
  labelInput.addEventListener('blur', finish);
  labelInput.addEventListener('keydown', onKey);
}

// ============================================================
// ACCIONES
// ============================================================

// Limpiar
document.getElementById('btn-clear').addEventListener('click', () => {
  if (!confirm('¿Limpiar todo el diagrama?')) return;
  nodes = [];
  connections = [];
  selectedNode = null;
  selectedConnection = null;
  nextId = 1;
  draw();
});

// Exportar PNG
document.getElementById('btn-export').addEventListener('click', () => {
  // Calcular bounds
  if (nodes.length === 0) { alert('No hay nodos para exportar.'); return; }
  const pad = 40;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  nodes.forEach(n => {
    minX = Math.min(minX, n.x);
    minY = Math.min(minY, n.y);
    maxX = Math.max(maxX, n.x + n.w);
    maxY = Math.max(maxY, n.y + n.h);
  });

  const exportW = maxX - minX + pad * 2;
  const exportH = maxY - minY + pad * 2;

  const tmpCanvas = document.createElement('canvas');
  tmpCanvas.width = exportW;
  tmpCanvas.height = exportH;
  const tmpCtx = tmpCanvas.getContext('2d');

  // Fondo blanco
  tmpCtx.fillStyle = '#ffffff';
  tmpCtx.fillRect(0, 0, exportW, exportH);

  // Redibujar con offset
  const origPan = { ...panOffset };
  const origCtx = ctx;

  // Reusar funciones de dibujo con context temporal
  panOffset.x = -minX + pad;
  panOffset.y = -minY + pad;
  Object.defineProperty(window, '_exportCtx', { value: tmpCtx, configurable: true });

  // Dibujar en canvas temporal
  tmpCtx.save();
  tmpCtx.translate(panOffset.x, panOffset.y);

  // Dibujar conexiones
  connections.forEach(conn => {
    const fromNode = nodes.find(n => n.id === conn.from);
    const toNode = nodes.find(n => n.id === conn.to);
    if (!fromNode || !toNode) return;
    const start = getClosestPoint(fromNode, toNode);
    const end = getClosestPoint(toNode, fromNode);
    tmpCtx.beginPath();
    tmpCtx.strokeStyle = '#475569';
    tmpCtx.lineWidth = 2;
    const midX = (start.x + end.x) / 2;
    const midY = (start.y + end.y) / 2;
    if (start.side === 'bottom' && end.side === 'top') {
      tmpCtx.moveTo(start.x, start.y);
      tmpCtx.lineTo(start.x, midY);
      tmpCtx.lineTo(end.x, midY);
      tmpCtx.lineTo(end.x, end.y);
    } else if (start.side === 'right' && end.side === 'left') {
      tmpCtx.moveTo(start.x, start.y);
      tmpCtx.lineTo(midX, start.y);
      tmpCtx.lineTo(midX, end.y);
      tmpCtx.lineTo(end.x, end.y);
    } else {
      tmpCtx.moveTo(start.x, start.y);
      tmpCtx.quadraticCurveTo(start.x, end.y, end.x, end.y);
    }
    tmpCtx.stroke();
    // Flecha
    const size = 10;
    tmpCtx.fillStyle = '#475569';
    tmpCtx.beginPath();
    switch (end.side) {
      case 'top':
        tmpCtx.moveTo(end.x, end.y); tmpCtx.lineTo(end.x - size/2, end.y - size); tmpCtx.lineTo(end.x + size/2, end.y - size); break;
      case 'bottom':
        tmpCtx.moveTo(end.x, end.y); tmpCtx.lineTo(end.x - size/2, end.y + size); tmpCtx.lineTo(end.x + size/2, end.y + size); break;
      case 'left':
        tmpCtx.moveTo(end.x, end.y); tmpCtx.lineTo(end.x - size, end.y - size/2); tmpCtx.lineTo(end.x - size, end.y + size/2); break;
      case 'right':
        tmpCtx.moveTo(end.x, end.y); tmpCtx.lineTo(end.x + size, end.y - size/2); tmpCtx.lineTo(end.x + size, end.y + size/2); break;
    }
    tmpCtx.closePath();
    tmpCtx.fill();
    // Etiqueta
    if (conn.label) {
      tmpCtx.font = '11px Segoe UI, system-ui, sans-serif';
      tmpCtx.textAlign = 'center';
      tmpCtx.textBaseline = 'middle';
      const lx = (start.x + end.x) / 2;
      const ly = (start.y + end.y) / 2;
      const m = tmpCtx.measureText(conn.label);
      tmpCtx.fillStyle = '#ffffff';
      tmpCtx.fillRect(lx - m.width/2 - 4, ly - 12, m.width + 8, 20);
      tmpCtx.fillStyle = '#334155';
      tmpCtx.fillText(conn.label, lx, ly);
    }
  });

  // Dibujar nodos
  nodes.forEach(node => {
    const { x, y, w, h, type, text } = node;
    tmpCtx.save();
    tmpCtx.shadowColor = 'rgba(0,0,0,0.15)';
    tmpCtx.shadowBlur = 6;
    tmpCtx.shadowOffsetY = 2;
    tmpCtx.fillStyle = node.color;
    tmpCtx.strokeStyle = node.border;
    tmpCtx.lineWidth = 2;
    switch (type) {
      case 'start':
        roundedRect(tmpCtx, x, y, w, h, h / 2); break;
      case 'process':
        roundedRect(tmpCtx, x, y, w, h, 8); break;
      case 'decision':
        tmpCtx.beginPath();
        tmpCtx.moveTo(x + w/2, y);
        tmpCtx.lineTo(x + w, y + h/2);
        tmpCtx.lineTo(x + w/2, y + h);
        tmpCtx.lineTo(x, y + h/2);
        tmpCtx.closePath();
        break;
      case 'io':
        tmpCtx.beginPath();
        tmpCtx.moveTo(x + 20, y);
        tmpCtx.lineTo(x + w, y);
        tmpCtx.lineTo(x + w - 20, y + h);
        tmpCtx.lineTo(x, y + h);
        tmpCtx.closePath();
        break;
    }
    tmpCtx.fill();
    tmpCtx.shadowColor = 'transparent';
    tmpCtx.stroke();
    tmpCtx.fillStyle = '#1e293b';
    tmpCtx.font = 'bold 13px Segoe UI, system-ui, sans-serif';
    tmpCtx.textAlign = 'center';
    tmpCtx.textBaseline = 'middle';
    tmpCtx.fillText(text, x + w / 2, y + h / 2);
    tmpCtx.restore();
  });

  tmpCtx.restore();
  panOffset.x = origPan.x;
  panOffset.y = origPan.y;

  // Descargar
  const link = document.createElement('a');
  link.download = 'flujograma.png';
  link.href = tmpCanvas.toDataURL('image/png');
  link.click();
});

function roundedRect(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.lineTo(x + w - r, y);
  c.arcTo(x + w, y, x + w, y + r, r);
  c.lineTo(x + w, y + h - r);
  c.arcTo(x + w, y + h, x + w - r, y + h, r);
  c.lineTo(x + r, y + h);
  c.arcTo(x, y + h, x, y + h - r, r);
  c.lineTo(x, y + r);
  c.arcTo(x, y, x + r, y, r);
  c.closePath();
}

// Guardar en localStorage
document.getElementById('btn-save').addEventListener('click', () => {
  const data = JSON.stringify({ nodes, connections, nextId });
  localStorage.setItem('flujograma-data', data);
  alert('Diagrama guardado.');
});

// Cargar de localStorage
document.getElementById('btn-load').addEventListener('click', () => {
  const data = localStorage.getItem('flujograma-data');
  if (!data) { alert('No hay datos guardados.'); return; }
  const parsed = JSON.parse(data);
  nodes = parsed.nodes || [];
  connections = parsed.connections || [];
  nextId = parsed.nextId || 1;
  selectedNode = null;
  selectedConnection = null;
  draw();
  alert('Diagrama cargado.');
});

// Cargar automáticamente al iniciar
(function autoLoad() {
  const data = localStorage.getItem('flujograma-data');
  if (data) {
    try {
      const parsed = JSON.parse(data);
      nodes = parsed.nodes || [];
      connections = parsed.connections || [];
      nextId = parsed.nextId || 1;
    } catch (e) { /* ignorar */ }
  }
  draw();
})();

// ============================================================
// Zoom con rueda del mouse
// ============================================================
canvas.addEventListener('wheel', e => {
  e.preventDefault();
  // Paneo vertical/horizontal con scroll
  panOffset.x -= e.deltaX;
  panOffset.y -= e.deltaY;
  draw();
}, { passive: false });
