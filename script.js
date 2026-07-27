/* ==========================================================================
   Spin Master — Complete Core Application Logic
   ========================================================================== */

// --- Application State ---
let options = [
  { text: 'Pizza', color: '#ff007f' },
  { text: 'Burger', color: '#7000ff' },
  { text: 'Movie', color: '#00f0ff' },
  { text: 'Study', color: '#00ff88' },
  { text: 'Gym', color: '#ffd700' },
  { text: 'Sleep', color: '#ff7700' }
];

let history = [];
let soundEnabled = true;
let isSpinning = false;
let currentRotation = 0; // In Radians

// --- DOM References ---
const wheelCanvas = document.getElementById('wheel-canvas');
const ctx = wheelCanvas.getContext('2d');
const spinBtn = document.getElementById('spin-btn');
const optionInput = document.getElementById('option-input');
const addBtn = document.getElementById('add-btn');
const optionsList = document.getElementById('options-list');
const itemCountBadge = document.getElementById('item-count');

const shuffleBtn = document.getElementById('shuffle-btn');
const colorsBtn = document.getElementById('colors-btn');
const clearBtn = document.getElementById('clear-btn');

const exportBtn = document.getElementById('export-btn');
const importBtn = document.getElementById('import-btn');
const importFile = document.getElementById('import-file');

const winnerModal = document.getElementById('winner-modal');
const winnerDisplay = document.getElementById('winner-display');
const spinAgainBtn = document.getElementById('spin-again-btn');
const closeModalBtn = document.getElementById('close-modal-btn');

const historyBtn = document.getElementById('history-btn');
const historyDrawer = document.getElementById('history-drawer');
const closeDrawerBtn = document.getElementById('close-drawer-btn');
const historyList = document.getElementById('history-list');
const clearHistoryBtn = document.getElementById('clear-history-btn');
const soundToggle = document.getElementById('sound-toggle');

// --- Color Generator Helper ---
const defaultColors = ['#ff007f', '#7000ff', '#00f0ff', '#00ff88', '#ffd700', '#ff7700', '#ff0055', '#9900ff'];

function getRandomColor() {
  const letters = '0123456789ABCDEF';
  let color = '#';
  for (let i = 0; i < 6; i++) {
    color += letters[Math.floor(Math.random() * 16)];
  }
  return color;
}

// --- Synthesized Audio Engine (No external sound files required) ---
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

function playTickSound() {
  if (!soundEnabled) return;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(400, audioCtx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(80, audioCtx.currentTime + 0.05);
  gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.05);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + 0.05);
}

function playWinSound() {
  if (!soundEnabled) return;
  const notes = [261.63, 329.63, 392.00, 523.25]; // C, E, G, C
  notes.forEach((freq, idx) => {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime + idx * 0.1);
    gain.gain.setValueAtTime(0.2, audioCtx.currentTime + idx * 0.1);
    gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + idx * 0.1 + 0.3);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(audioCtx.currentTime + idx * 0.1);
    osc.stop(audioCtx.currentTime + idx * 0.1 + 0.3);
  });
}

// --- Canvas Wheel Drawing ---
function drawWheel() {
  const numOptions = options.length;
  const width = wheelCanvas.width;
  const height = wheelCanvas.height;
  const radius = width / 2;

  ctx.clearRect(0, 0, width, height);

  if (numOptions === 0) {
    // Empty state
    ctx.beginPath();
    ctx.arc(radius, radius, radius - 10, 0, 2 * Math.PI);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.stroke();
    
    ctx.fillStyle = '#a0a5c0';
    ctx.font = '16px Inter';
    ctx.textAlign = 'center';
    ctx.fillText('Please add options to spin!', radius, radius);
    return;
  }

  const sliceAngle = (2 * Math.PI) / numOptions;

  for (let i = 0; i < numOptions; i++) {
    const angle = currentRotation + i * sliceAngle;

    // Draw Slice
    ctx.beginPath();
    ctx.moveTo(radius, radius);
    ctx.arc(radius, radius, radius - 8, angle, angle + sliceAngle);
    ctx.closePath();
    ctx.fillStyle = options[i].color;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.stroke();

    // Draw Text
    ctx.save();
    ctx.translate(radius, radius);
    ctx.rotate(angle + sliceAngle / 2);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px Poppins';
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 4;
    ctx.fillText(options[i].text, radius - 30, 6);
    ctx.restore();
  }
}

// --- Wheel Physics & Animation Logic ---
let lastSliceIndex = -1;

function spinWheel() {
  if (isSpinning || options.length === 0) return;
  
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }

  isSpinning = true;
  spinBtn.disabled = true;

  const duration = 5000 + Math.random() * 2000; // 5 to 7 seconds
  const startRotation = currentRotation;
  const extraRotations = (5 + Math.floor(Math.random() * 5)) * 2 * Math.PI; // 5-10 full spins
  const randomOffset = Math.random() * 2 * Math.PI;
  const targetRotation = startRotation + extraRotations + randomOffset;
  
  const startTime = performance.now();

  function animate(currentTime) {
    const elapsed = currentTime - startTime;
    const progress = Math.min(elapsed / duration, 1);

    // Cubic Ease-Out curve for smooth deceleration
    const easeOut = 1 - Math.pow(1 - progress, 3);
    currentRotation = startRotation + (targetRotation - startRotation) * easeOut;

    // Tick audio sound check
    const sliceAngle = (2 * Math.PI) / options.length;
    // Normalized pointer angle relative to wheel top (3PI/2)
    const normalizedAngle = (1.5 * Math.PI - (currentRotation % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    const currentSliceIndex = Math.floor(normalizedAngle / sliceAngle);

    if (currentSliceIndex !== lastSliceIndex) {
      playTickSound();
      lastSliceIndex = currentSliceIndex;
    }

    drawWheel();

    if (progress < 1) {
      requestAnimationFrame(animate);
    } else {
      isSpinning = false;
      spinBtn.disabled = false;
      announceWinner(currentSliceIndex);
    }
  }

  requestAnimationFrame(animate);
}

// --- Winner Handling ---
function announceWinner(index) {
  const winningOption = options[index];
  winnerDisplay.textContent = winningOption.text;
  winnerModal.classList.add('active');

  playWinSound();
  triggerConfetti();

  // Save to history
  const historyEntry = { text: winningOption.text, time: new Date().toLocaleTimeString() };
  history.unshift(historyEntry);
  saveData();
  renderHistory();
}

// --- Dynamic Option Management & DOM ---
function renderOptions() {
  optionsList.innerHTML = '';
  options.forEach((opt, idx) => {
    const li = document.createElement('li');
    li.className = 'option-item';
    li.draggable = true;
    li.dataset.index = idx;

    li.innerHTML = `
      <div class="option-left">
        <span class="drag-handle">☰</span>
        <span class="color-dot" style="background: ${opt.color}"></span>
        <span class="option-text">${escapeHTML(opt.text)}</span>
      </div>
      <button class="delete-btn" onclick="deleteOption(${idx})" title="Delete">🗑</button>
    `;

    // Drag and drop event listeners
    li.addEventListener('dragstart', handleDragStart);
    li.addEventListener('dragover', handleDragOver);
    li.addEventListener('drop', handleDrop);
    li.addEventListener('dragend', handleDragEnd);

    optionsList.appendChild(li);
  });

  itemCountBadge.textContent = `${options.length} options`;
  drawWheel();
  saveData();
}

function escapeHTML(str) {
  return str.replace(/[&<>'"]/g, 
    tag => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[tag] || tag)
  );
}

function addOption() {
  const text = optionInput.value.trim();
  if (!text) return;

  const color = defaultColors[options.length % defaultColors.length] || getRandomColor();
  options.push({ text, color });
  optionInput.value = '';
  renderOptions();
}

function deleteOption(index) {
  options.splice(index, 1);
  renderOptions();
}

// --- Drag & Drop Reordering Logic ---
let dragSrcIndex = null;

function handleDragStart(e) {
  dragSrcIndex = +this.dataset.index;
  this.classList.add('dragging');
  e.dataTransfer.effectAllowed = 'move';
}

function handleDragOver(e) {
  e.preventDefault();
  e.dataTransfer.dropEffect = 'move';
}

function handleDrop(e) {
  e.stopPropagation();
  const targetIndex = +this.dataset.index;
  if (dragSrcIndex !== null && dragSrcIndex !== targetIndex) {
    const movedItem = options.splice(dragSrcIndex, 1)[0];
    options.splice(targetIndex, 0, movedItem);
    renderOptions();
  }
  return false;
}

function handleDragEnd() {
  this.classList.remove('dragging');
}

// --- Action Tools ---
shuffleBtn.addEventListener('click', () => {
  for (let i = options.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [options[i], options[j]] = [options[j], options[i]];
  }
  renderOptions();
});

colorsBtn.addEventListener('click', () => {
  options.forEach(opt => opt.color = getRandomColor());
  renderOptions();
});

clearBtn.addEventListener('click', () => {
  if (confirm('Clear all wheel options?')) {
    options = [];
    renderOptions();
  }
});

// --- Local Storage Integration ---
function saveData() {
  localStorage.setItem('spin_master_options', JSON.stringify(options));
  localStorage.setItem('spin_master_history', JSON.stringify(history));
}

function loadData() {
  const savedOpts = localStorage.getItem('spin_master_options');
  const savedHist = localStorage.getItem('spin_master_history');

  if (savedOpts) options = JSON.parse(savedOpts);
  if (savedHist) history = JSON.parse(savedHist);

  renderOptions();
  renderHistory();
}

// --- Import / Export ---
exportBtn.addEventListener('click', () => {
  const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(options));
  const downloadAnchor = document.createElement('a');
  downloadAnchor.setAttribute("href", dataStr);
  downloadAnchor.setAttribute("download", "wheel_options.json");
  document.body.appendChild(downloadAnchor);
  downloadAnchor.click();
  downloadAnchor.remove();
});

importBtn.addEventListener('click', () => importFile.click());

importFile.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (event) => {
    try {
      const imported = JSON.parse(event.target.result);
      if (Array.isArray(imported)) {
        options = imported;
        renderOptions();
      }
    } catch (err) {
      alert('Invalid JSON file format.');
    }
  };
  reader.readAsText(file);
});

// --- Event Listeners ---
spinBtn.addEventListener('click', spinWheel);

addBtn.addEventListener('click', addOption);

optionInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') addOption();
});

closeModalBtn.addEventListener('click', () => winnerModal.classList.remove('active'));
spinAgainBtn.addEventListener('click', () => {
  winnerModal.classList.remove('active');
  spinWheel();
});

soundToggle.addEventListener('click', () => {
  soundEnabled = !soundEnabled;
  soundToggle.textContent = soundEnabled ? '🔊' : '🔇';
});

// History Drawer Event Listeners
historyBtn.addEventListener('click', () => historyDrawer.classList.add('active'));
closeDrawerBtn.addEventListener('click', () => historyDrawer.classList.remove('active'));
clearHistoryBtn.addEventListener('click', () => {
  history = [];
  renderHistory();
  saveData();
});

function renderHistory() {
  historyList.innerHTML = '';
  history.forEach(item => {
    const li = document.createElement('li');
    li.className = 'history-item';
    li.innerHTML = `<span>${escapeHTML(item.text)}</span><span class="time">${item.time}</span>`;
    historyList.appendChild(li);
  });
}

// --- Background Particle Engine ---
const bgCanvas = document.getElementById('bg-canvas');
const bgCtx = bgCanvas.getContext('2d');
let particles = [];

function resizeBgCanvas() {
  bgCanvas.width = window.innerWidth;
  bgCanvas.height = window.innerHeight;
}
window.addEventListener('resize', resizeBgCanvas);
resizeBgCanvas();

class Particle {
  constructor() {
    this.x = Math.random() * bgCanvas.width;
    this.y = Math.random() * bgCanvas.height;
    this.radius = Math.random() * 2 + 1;
    this.color = defaultColors[Math.floor(Math.random() * defaultColors.length)];
    this.vx = (Math.random() - 0.5) * 0.5;
    this.vy = (Math.random() - 0.5) * 0.5;
    this.alpha = Math.random() * 0.5 + 0.2;
  }

  update() {
    this.x += this.vx;
    this.y += this.vy;

    if (this.x < 0 || this.x > bgCanvas.width) this.vx *= -1;
    if (this.y < 0 || this.y > bgCanvas.height) this.vy *= -1;
  }

  draw() {
    bgCtx.save();
    bgCtx.globalAlpha = this.alpha;
    bgCtx.beginPath();
    bgCtx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    bgCtx.fillStyle = this.color;
    bgCtx.fill();
    bgCtx.restore();
  }
}

for (let i = 0; i < 50; i++) particles.push(new Particle());

function animateParticles() {
  bgCtx.clearRect(0, 0, bgCanvas.width, bgCanvas.height);
  particles.forEach(p => {
    p.update();
    p.draw();
  });
  requestAnimationFrame(animateParticles);
}
animateParticles();

// --- Confetti Engine ---
const confettiCanvas = document.getElementById('confetti-canvas');
const confettiCtx = confettiCanvas.getContext('2d');
let confettiPieces = [];

function resizeConfettiCanvas() {
  confettiCanvas.width = window.innerWidth;
  confettiCanvas.height = window.innerHeight;
}
window.addEventListener('resize', resizeConfettiCanvas);
resizeConfettiCanvas();

function triggerConfetti() {
  confettiPieces = [];
  for (let i = 0; i < 120; i++) {
    confettiPieces.push({
      x: confettiCanvas.width / 2,
      y: confettiCanvas.height / 2,
      vx: (Math.random() - 0.5) * 12,
      vy: (Math.random() - 0.7) * 12,
      size: Math.random() * 8 + 4,
      color: defaultColors[Math.floor(Math.random() * defaultColors.length)],
      rotation: Math.random() * 360,
      rotSpeed: (Math.random() - 0.5) * 10
    });
  }
  animateConfetti();
}

function animateConfetti() {
  confettiCtx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);

  confettiPieces.forEach((p, idx) => {
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.2; // Gravity
    p.rotation += p.rotSpeed;

    confettiCtx.save();
    confettiCtx.translate(p.x, p.y);
    confettiCtx.rotate((p.rotation * Math.PI) / 180);
    confettiCtx.fillStyle = p.color;
    confettiCtx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
    confettiCtx.restore();

    if (p.y > confettiCanvas.height) confettiPieces.splice(idx, 1);
  });

  if (confettiPieces.length > 0) {
    requestAnimationFrame(animateConfetti);
  }
}

// Initialize Application
loadData();
