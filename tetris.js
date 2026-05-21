const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const nextCanvas = document.getElementById('nextCanvas');
const nextCtx = nextCanvas.getContext('2d');
const scoreEl = document.getElementById('score');
const levelEl = document.getElementById('level');

const COLS = 10;
const ROWS = 20;
const BLOCK = 32;

canvas.width = COLS * BLOCK;
canvas.height = ROWS * BLOCK;

const NEXT_SIZE = 4;
nextCanvas.width = NEXT_SIZE * BLOCK;
nextCanvas.height = NEXT_SIZE * BLOCK;

const COLORS = [
  null,
  '#00f0f0', // I
  '#f0f000', // O
  '#a000f0', // T
  '#00f000', // S
  '#f00000', // Z
  '#0000f0', // J
  '#f0a000', // L
];

const SHAPES = [
  null,
  [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]], // I
  [[1,1],[1,1]],                               // O
  [[0,1,0],[1,1,1],[0,0,0]],                   // T
  [[0,1,1],[1,1,0],[0,0,0]],                   // S
  [[1,1,0],[0,1,1],[0,0,0]],                   // Z
  [[1,0,0],[1,1,1],[0,0,0]],                   // J
  [[0,0,1],[1,1,1],[0,0,0]],                   // L
];

let board, currentPiece, nextPiece, score, level, linesCleared, lastTime, dropCounter, dropInterval, animId;

function generatePiece() {
  const type = Math.floor(Math.random() * 7) + 1;
  return { shape: SHAPES[type].map(row => [...row]), colorIndex: type };
}

function init() {
  board = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
  score = 0;
  level = 1;
  linesCleared = 0;
  scoreEl.textContent = score;
  levelEl.textContent = level;
  dropCounter = 0;
  dropInterval = 800;
  lastTime = 0;
  cancelAnimationFrame(animId);
  nextPiece = generatePiece();
  spawnPiece();
  animId = requestAnimationFrame(gameLoop);
}

function spawnPiece() {
  const { shape, colorIndex } = nextPiece;
  currentPiece = {
    shape,
    colorIndex,
    x: Math.floor(COLS / 2) - Math.floor(shape[0].length / 2),
    y: 0,
  };
  nextPiece = generatePiece();
  if (!isValidPosition(currentPiece.shape, currentPiece.x, currentPiece.y)) {
    gameOver();
  }
}

function isValidPosition(shape, offsetX, offsetY) {
  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[r].length; c++) {
      if (!shape[r][c]) continue;
      const x = offsetX + c;
      const y = offsetY + r;
      if (x < 0 || x >= COLS || y >= ROWS) return false;
      if (y >= 0 && board[y][x]) return false;
    }
  }
  return true;
}

function rotate(shape) {
  const rows = shape.length;
  const cols = shape[0].length;
  const rotated = Array.from({ length: cols }, () => Array(rows).fill(0));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      rotated[c][rows - 1 - r] = shape[r][c];
    }
  }
  return rotated;
}

function moveDown() {
  currentPiece.y++;
  if (!isValidPosition(currentPiece.shape, currentPiece.x, currentPiece.y)) {
    currentPiece.y--;
    lockPiece();
    spawnPiece();
  }
  dropCounter = 0;
}

function lockPiece() {
  const { shape, x, y, colorIndex } = currentPiece;
  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[r].length; c++) {
      if (!shape[r][c] || y + r < 0) continue;
      board[y + r][x + c] = colorIndex;
    }
  }
  clearLines();
}

function clearLines() {
  let count = 0;
  for (let r = ROWS - 1; r >= 0; r--) {
    if (board[r].every(cell => cell !== 0)) {
      board.splice(r, 1);
      board.unshift(Array(COLS).fill(0));
      count++;
      r++;
    }
  }
  if (count > 0) {
    const points = [0, 100, 300, 500, 800];
    score += points[count] ?? 800;
    scoreEl.textContent = score;
    linesCleared += count;
    const newLevel = Math.floor(linesCleared / 10) + 1;
    if (newLevel !== level) {
      level = newLevel;
      levelEl.textContent = level;
      dropInterval = Math.max(100, 800 - (level - 1) * 70);
    }
  }
}

function hardDrop() {
  while (isValidPosition(currentPiece.shape, currentPiece.x, currentPiece.y + 1)) {
    currentPiece.y++;
  }
  moveDown();
}

function drawBlock(x, y, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x * BLOCK + 1, y * BLOCK + 1, BLOCK - 2, BLOCK - 2);
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.fillRect(x * BLOCK + 1, y * BLOCK + 1, BLOCK - 2, 4);
}

function drawNext() {
  nextCtx.fillStyle = '#1a1a2e';
  nextCtx.fillRect(0, 0, nextCanvas.width, nextCanvas.height);

  const { shape, colorIndex } = nextPiece;
  const offsetX = Math.floor((NEXT_SIZE - shape[0].length) / 2);
  const offsetY = Math.floor((NEXT_SIZE - shape.length) / 2);

  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[r].length; c++) {
      if (!shape[r][c]) continue;
      const px = (offsetX + c) * BLOCK;
      const py = (offsetY + r) * BLOCK;
      nextCtx.fillStyle = COLORS[colorIndex];
      nextCtx.fillRect(px + 1, py + 1, BLOCK - 2, BLOCK - 2);
      nextCtx.fillStyle = 'rgba(255,255,255,0.2)';
      nextCtx.fillRect(px + 1, py + 1, BLOCK - 2, 4);
    }
  }
}

function draw() {
  ctx.fillStyle = '#1a1a2e';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (board[r][c]) drawBlock(c, r, COLORS[board[r][c]]);
    }
  }

  const { shape, x, y, colorIndex } = currentPiece;
  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[r].length; c++) {
      if (shape[r][c]) drawBlock(x + c, y + r, COLORS[colorIndex]);
    }
  }

  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 0.5;
  for (let r = 0; r <= ROWS; r++) {
    ctx.beginPath(); ctx.moveTo(0, r * BLOCK); ctx.lineTo(canvas.width, r * BLOCK); ctx.stroke();
  }
  for (let c = 0; c <= COLS; c++) {
    ctx.beginPath(); ctx.moveTo(c * BLOCK, 0); ctx.lineTo(c * BLOCK, canvas.height); ctx.stroke();
  }

  drawNext();
}

function gameOver() {
  cancelAnimationFrame(animId);
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText('ゲームオーバー', canvas.width / 2, canvas.height / 2 - 16);
  ctx.font = '16px sans-serif';
  ctx.fillStyle = '#aaa';
  ctx.fillText('Enter でリスタート', canvas.width / 2, canvas.height / 2 + 20);
}

function gameLoop(timestamp) {
  const delta = timestamp - lastTime;
  lastTime = timestamp;
  dropCounter += delta;
  if (dropCounter >= dropInterval) moveDown();
  draw();
  animId = requestAnimationFrame(gameLoop);
}

document.addEventListener('keydown', e => {
  switch (e.code) {
    case 'ArrowLeft':
      if (isValidPosition(currentPiece.shape, currentPiece.x - 1, currentPiece.y))
        currentPiece.x--;
      break;
    case 'ArrowRight':
      if (isValidPosition(currentPiece.shape, currentPiece.x + 1, currentPiece.y))
        currentPiece.x++;
      break;
    case 'ArrowDown':
      moveDown();
      break;
    case 'ArrowUp':
    case 'KeyZ': {
      const rotated = rotate(currentPiece.shape);
      for (const offset of [0, 1, -1, 2, -2]) {
        if (isValidPosition(rotated, currentPiece.x + offset, currentPiece.y)) {
          currentPiece.shape = rotated;
          currentPiece.x += offset;
          break;
        }
      }
      break;
    }
    case 'Space':
      e.preventDefault();
      hardDrop();
      break;
    case 'Enter':
      init();
      break;
  }
});

init();
