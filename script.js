/* =============================================
   NOVACOIN - Crypto Tap Game Engine
   ============================================= */

// ==================== GAME STATE ====================

const DEFAULT_STATE = {
  coins: 0,
  totalCoins: 0,
  totalTaps: 0,
  energy: 1000,
  maxEnergy: 1000,
  tapPower: 1,
  miningRate: 0,
  level: 1,
  xp: 0,
  xpToNext: 100,
  combo: 0,
  comboMultiplier: 1,
  bestCombo: 0,
  lastComboTime: 0,
  dailyDay: 1,
  lastDailyClaimDate: null,
  lastSpinDate: null,
  completedTasks: [],
  upgrades: {},
  achievements: [],
  referralCount: 0,
  referralEarnings: 0,
  soundEnabled: true,
  vibrationEnabled: true,
  playStartTime: Date.now(),
  totalPlayTime: 0,
  lastSaveTime: Date.now(),
  lastMiningCollect: Date.now()
};

let state = {};

// ==================== CONSTANTS ====================

const COMBO_TIMEOUT = 1500;
const COMBO_THRESHOLDS = [5, 10, 20, 50, 100];
const ENERGY_REGEN_RATE = 1;
const ENERGY_REGEN_INTERVAL = 1000;
const SAVE_INTERVAL = 5000;
const ONLINE_UPDATE_INTERVAL = 8000;
const MINING_TICK_INTERVAL = 1000;

const UPGRADES = {
  tap: [
    { id: 'tap1', name: 'Iron Fingers', desc: '+1 tap power', icon: '&#9995;', baseCost: 100, costMult: 1.8, effect: 1, maxLevel: 50 },
    { id: 'tap2', name: 'Steel Hands', desc: '+3 tap power', icon: '&#128074;', baseCost: 500, costMult: 2.0, effect: 3, maxLevel: 30, reqLevel: 3 },
    { id: 'tap3', name: 'Diamond Touch', desc: '+10 tap power', icon: '&#128142;', baseCost: 5000, costMult: 2.2, effect: 10, maxLevel: 20, reqLevel: 8 },
    { id: 'tap4', name: 'Quantum Tap', desc: '+25 tap power', icon: '&#9889;', baseCost: 25000, costMult: 2.5, effect: 25, maxLevel: 15, reqLevel: 15 }
  ],
  mining: [
    { id: 'mine1', name: 'Basic Miner', desc: '+10/hr mining', icon: '&#9935;', baseCost: 200, costMult: 1.8, effect: 10, maxLevel: 50 },
    { id: 'mine2', name: 'GPU Rig', desc: '+50/hr mining', icon: '&#128187;', baseCost: 2000, costMult: 2.0, effect: 50, maxLevel: 30, reqLevel: 5 },
    { id: 'mine3', name: 'ASIC Farm', desc: '+200/hr mining', icon: '&#127981;', baseCost: 15000, costMult: 2.2, effect: 200, maxLevel: 20, reqLevel: 10 },
    { id: 'mine4', name: 'Quantum Core', desc: '+1000/hr mining', icon: '&#128640;', baseCost: 100000, costMult: 2.5, effect: 1000, maxLevel: 10, reqLevel: 20 }
  ],
  energy: [
    { id: 'nrg1', name: 'Battery Pack', desc: '+200 max energy', icon: '&#128267;', baseCost: 300, costMult: 1.8, effect: 200, maxLevel: 30 },
    { id: 'nrg2', name: 'Power Cell', desc: '+500 max energy', icon: '&#128161;', baseCost: 2500, costMult: 2.0, effect: 500, maxLevel: 20, reqLevel: 5 },
    { id: 'nrg3', name: 'Reactor Core', desc: '+2000 max energy', icon: '&#9762;', baseCost: 20000, costMult: 2.2, effect: 2000, maxLevel: 10, reqLevel: 12 }
  ]
};

const TASKS = {
  'daily-tasks': [
    { id: 'dt1', name: 'Tap 100 times', icon: '&#128073;', reward: 500, check: () => state.totalTaps >= 100 },
    { id: 'dt2', name: 'Earn 1,000 coins', icon: '&#128176;', reward: 1000, check: () => state.totalCoins >= 1000 },
    { id: 'dt3', name: 'Reach 5x combo', icon: '&#128293;', reward: 2000, check: () => state.bestCombo >= 5 },
    { id: 'dt4', name: 'Buy an upgrade', icon: '&#11014;', reward: 800, check: () => Object.values(state.upgrades).some(v => v > 0) },
    { id: 'dt5', name: 'Tap 500 times', icon: '&#128170;', reward: 3000, check: () => state.totalTaps >= 500 }
  ],
  'social-tasks': [
    { id: 'st1', name: 'Join Telegram Channel', icon: '&#128172;', reward: 5000, check: () => false },
    { id: 'st2', name: 'Follow on Twitter/X', icon: '&#128038;', reward: 5000, check: () => false },
    { id: 'st3', name: 'Join Discord Server', icon: '&#127918;', reward: 5000, check: () => false },
    { id: 'st4', name: 'Subscribe on YouTube', icon: '&#127909;', reward: 3000, check: () => false },
    { id: 'st5', name: 'Share with 3 friends', icon: '&#129309;', reward: 10000, check: () => state.referralCount >= 3 }
  ],
  'special-tasks': [
    { id: 'sp1', name: 'Reach Level 5', icon: '&#11088;', reward: 10000, check: () => state.level >= 5 },
    { id: 'sp2', name: 'Earn 50,000 total coins', icon: '&#127942;', reward: 25000, check: () => state.totalCoins >= 50000 },
    { id: 'sp3', name: 'Get 20x combo', icon: '&#128165;', reward: 15000, check: () => state.bestCombo >= 20 },
    { id: 'sp4', name: 'Reach Level 10', icon: '&#128081;', reward: 50000, check: () => state.level >= 10 },
    { id: 'sp5', name: '100,000 total taps', icon: '&#129351;', reward: 100000, check: () => state.totalTaps >= 100000 }
  ]
};

const ACHIEVEMENTS = [
  { id: 'a1', name: 'First Tap', icon: '&#128073;', desc: 'Tap once', check: () => state.totalTaps >= 1 },
  { id: 'a2', name: 'Century', icon: '&#128175;', desc: '100 taps', check: () => state.totalTaps >= 100 },
  { id: 'a3', name: 'Tap Master', icon: '&#128170;', desc: '10K taps', check: () => state.totalTaps >= 10000 },
  { id: 'a4', name: 'Rich', icon: '&#128176;', desc: 'Earn 10K', check: () => state.totalCoins >= 10000 },
  { id: 'a5', name: 'Wealthy', icon: '&#129345;', desc: 'Earn 100K', check: () => state.totalCoins >= 100000 },
  { id: 'a6', name: 'Millionaire', icon: '&#128142;', desc: 'Earn 1M', check: () => state.totalCoins >= 1000000 },
  { id: 'a7', name: 'Combo King', icon: '&#128293;', desc: '10x combo', check: () => state.bestCombo >= 10 },
  { id: 'a8', name: 'Combo God', icon: '&#127775;', desc: '50x combo', check: () => state.bestCombo >= 50 },
  { id: 'a9', name: 'Upgrader', icon: '&#11014;', desc: '5 upgrades', check: () => Object.values(state.upgrades).reduce((a, b) => a + b, 0) >= 5 },
  { id: 'a10', name: 'Miner', icon: '&#9935;', desc: '100/hr rate', check: () => state.miningRate >= 100 },
  { id: 'a11', name: 'Power Up', icon: '&#9889;', desc: '10 tap power', check: () => state.tapPower >= 10 },
  { id: 'a12', name: 'Dedicated', icon: '&#9201;', desc: '1hr play', check: () => (state.totalPlayTime + (Date.now() - state.playStartTime)) >= 3600000 }
];

const DAILY_REWARDS = [500, 1000, 2000, 3000, 5000, 8000, 15000];
const SPIN_PRIZES = [100, 250, 500, 1000, 2500, 5000, 10000, 50];

const LEADERBOARD_DATA = [
  { name: 'CryptoWhale', score: 2847593, level: 42 },
  { name: 'MoonShot', score: 1923847, level: 38 },
  { name: 'DiamondHands', score: 1547293, level: 35 },
  { name: 'BlockMaster', score: 982745, level: 29 },
  { name: 'TokenKing', score: 847291, level: 27 },
  { name: 'HashPower', score: 723491, level: 24 },
  { name: 'ChainLink', score: 612384, level: 22 },
  { name: 'SatoshiFan', score: 498273, level: 19 },
  { name: 'Web3Hero', score: 387492, level: 17 },
  { name: 'MetaGamer', score: 284719, level: 15 }
];

const FAKE_FRIENDS = [
  { name: 'Alex K.', earned: 5000 },
  { name: 'Maria S.', earned: 5000 },
  { name: 'John D.', earned: 5000 }
];

// ==================== AUDIO ====================

const AudioCtx = window.AudioContext || window.webkitAudioContext;
let audioCtx = null;

function ensureAudioCtx() {
  if (!audioCtx) audioCtx = new AudioCtx();
  if (audioCtx.state === 'suspended') audioCtx.resume();
}

function playTapSound() {
  if (!state.soundEnabled) return;
  try {
    ensureAudioCtx();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.type = 'sine';
    osc.frequency.setValueAtTime(800 + Math.random() * 400, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(400, audioCtx.currentTime + 0.1);
    gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.15);
    osc.start(audioCtx.currentTime);
    osc.stop(audioCtx.currentTime + 0.15);
  } catch (e) { /* silent fail */ }
}

function playComboSound() {
  if (!state.soundEnabled) return;
  try {
    ensureAudioCtx();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(600, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1200, audioCtx.currentTime + 0.2);
    gain.gain.setValueAtTime(0.2, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.3);
    osc.start(audioCtx.currentTime);
    osc.stop(audioCtx.currentTime + 0.3);
  } catch (e) { /* silent fail */ }
}

function playRewardSound() {
  if (!state.soundEnabled) return;
  try {
    ensureAudioCtx();
    const notes = [523, 659, 784, 1047];
    notes.forEach((freq, i) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.12, audioCtx.currentTime + i * 0.1);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + i * 0.1 + 0.2);
      osc.start(audioCtx.currentTime + i * 0.1);
      osc.stop(audioCtx.currentTime + i * 0.1 + 0.2);
    });
  } catch (e) { /* silent fail */ }
}

// ==================== SAVE / LOAD ====================

function saveState() {
  state.totalPlayTime += Date.now() - state.playStartTime;
  state.playStartTime = Date.now();
  state.lastSaveTime = Date.now();
  try {
    localStorage.setItem('novacoin_state', JSON.stringify(state));
  } catch (e) { /* storage full */ }
}

function loadState() {
  try {
    const saved = localStorage.getItem('novacoin_state');
    if (saved) {
      const parsed = JSON.parse(saved);
      state = { ...DEFAULT_STATE, ...parsed };
      // Collect offline mining
      const elapsed = Date.now() - state.lastSaveTime;
      if (elapsed > 0 && state.miningRate > 0) {
        const offlineEarnings = Math.floor((state.miningRate / 3600000) * Math.min(elapsed, 3 * 3600000));
        if (offlineEarnings > 0) {
          state.coins += offlineEarnings;
          state.totalCoins += offlineEarnings;
          setTimeout(() => {
            showNotification('&#128176;', 'Welcome Back!',
              `You earned ${formatNumber(offlineEarnings)} NOVA while away!`);
          }, 2500);
        }
      }
    } else {
      state = { ...DEFAULT_STATE };
    }
  } catch (e) {
    state = { ...DEFAULT_STATE };
  }
  state.playStartTime = Date.now();
  state.lastMiningCollect = Date.now();
  recalcStats();
}

function resetProgress() {
  if (confirm('Are you sure you want to reset all progress? This cannot be undone!')) {
    localStorage.removeItem('novacoin_state');
    state = { ...DEFAULT_STATE };
    recalcStats();
    updateAllUI();
    showNotification('&#128260;', 'Reset', 'All progress has been reset');
  }
}

// ==================== CORE GAME LOGIC ====================

function recalcStats() {
  let tapPower = 1;
  let miningRate = 0;
  let maxEnergy = 1000;

  UPGRADES.tap.forEach(u => {
    const lvl = state.upgrades[u.id] || 0;
    tapPower += u.effect * lvl;
  });
  UPGRADES.mining.forEach(u => {
    const lvl = state.upgrades[u.id] || 0;
    miningRate += u.effect * lvl;
  });
  UPGRADES.energy.forEach(u => {
    const lvl = state.upgrades[u.id] || 0;
    maxEnergy += u.effect * lvl;
  });

  state.tapPower = tapPower;
  state.miningRate = miningRate;
  state.maxEnergy = maxEnergy;
  if (state.energy > state.maxEnergy) state.energy = state.maxEnergy;
}

function getUpgradeCost(upgrade, currentLevel) {
  return Math.floor(upgrade.baseCost * Math.pow(upgrade.costMult, currentLevel));
}

function addXP(amount) {
  state.xp += amount;
  while (state.xp >= state.xpToNext) {
    state.xp -= state.xpToNext;
    state.level++;
    state.xpToNext = Math.floor(100 * Math.pow(1.5, state.level - 1));
    showNotification('&#11088;', 'Level Up!', `You reached Level ${state.level}!`);
    playRewardSound();
  }
}

function handleTap(e) {
  e.preventDefault();
  if (state.energy <= 0) {
    showNotification('&#9889;', 'No Energy', 'Wait for energy to refill!');
    return;
  }

  const now = Date.now();

  // Combo system
  if (now - state.lastComboTime < COMBO_TIMEOUT) {
    state.combo++;
    if (state.combo > state.bestCombo) state.bestCombo = state.combo;
    // Update multiplier at thresholds
    for (let i = COMBO_THRESHOLDS.length - 1; i >= 0; i--) {
      if (state.combo >= COMBO_THRESHOLDS[i]) {
        const newMult = i + 2;
        if (newMult > state.comboMultiplier) {
          state.comboMultiplier = newMult;
          showComboFlash(state.comboMultiplier);
          playComboSound();
        }
        break;
      }
    }
  } else {
    state.combo = 1;
    state.comboMultiplier = 1;
  }
  state.lastComboTime = now;

  const earned = state.tapPower * state.comboMultiplier;
  state.coins += earned;
  state.totalCoins += earned;
  state.totalTaps++;
  state.energy = Math.max(0, state.energy - 1);

  addXP(1);
  playTapSound();

  if (state.vibrationEnabled && navigator.vibrate) {
    navigator.vibrate(20);
  }

  // Visual feedback
  const coin = document.getElementById('tap-coin');
  coin.classList.add('tapped');
  setTimeout(() => coin.classList.remove('tapped'), 100);

  // Ripple
  createRipple();

  // Floating text
  const rect = coin.getBoundingClientRect();
  const x = rect.left + rect.width / 2 + (Math.random() - 0.5) * 60;
  const y = rect.top + (Math.random() - 0.5) * 40;
  createFloatingCoin(x, y, `+${formatNumber(earned)}`);

  // Coin icon particles
  for (let i = 0; i < Math.min(state.comboMultiplier, 4); i++) {
    setTimeout(() => {
      const px = rect.left + Math.random() * rect.width;
      const py = rect.top + Math.random() * rect.height * 0.5;
      createFloatingCoinIcon(px, py);
    }, i * 50);
  }

  updateHomeUI();
  checkAchievements();
}

function createRipple() {
  const ripple = document.getElementById('tap-ripple');
  const ring = document.createElement('div');
  ring.className = 'tap-ripple-ring';
  ripple.appendChild(ring);
  setTimeout(() => ring.remove(), 600);
}

function createFloatingCoin(x, y, text) {
  const el = document.createElement('div');
  el.className = 'floating-coin';
  el.textContent = text;
  el.style.left = x + 'px';
  el.style.top = y + 'px';
  document.getElementById('floating-coins').appendChild(el);
  setTimeout(() => el.remove(), 1000);
}

function createFloatingCoinIcon(x, y) {
  const el = document.createElement('div');
  el.className = 'floating-coin-icon';
  el.textContent = 'N';
  el.style.left = x + 'px';
  el.style.top = y + 'px';
  document.getElementById('floating-coins').appendChild(el);
  setTimeout(() => el.remove(), 800);
}

function showComboFlash(mult) {
  const existing = document.querySelector('.combo-flash');
  if (existing) existing.remove();
  const el = document.createElement('div');
  el.className = 'combo-flash';
  el.textContent = `x${mult} COMBO!`;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 800);
}

// ==================== ENERGY REGEN ====================

function startEnergyRegen() {
  setInterval(() => {
    if (state.energy < state.maxEnergy) {
      state.energy = Math.min(state.maxEnergy, state.energy + ENERGY_REGEN_RATE);
      updateEnergyUI();
    }
  }, ENERGY_REGEN_INTERVAL);
}

// ==================== MINING ====================

function startMiningTick() {
  setInterval(() => {
    if (state.miningRate > 0) {
      const perTick = state.miningRate / 3600;
      state.coins += perTick;
      state.totalCoins += perTick;
    }
    // Decay combo
    if (Date.now() - state.lastComboTime > COMBO_TIMEOUT && state.combo > 0) {
      state.combo = 0;
      state.comboMultiplier = 1;
      updateComboUI();
    }
  }, MINING_TICK_INTERVAL);
}

// ==================== UPGRADES ====================

function buyUpgrade(category, upgradeId) {
  const upgradeList = UPGRADES[category];
  const upgrade = upgradeList.find(u => u.id === upgradeId);
  if (!upgrade) return;

  const currentLevel = state.upgrades[upgrade.id] || 0;
  if (currentLevel >= upgrade.maxLevel) {
    showNotification('&#128683;', 'Max Level', 'This upgrade is already at max level!');
    return;
  }
  if (upgrade.reqLevel && state.level < upgrade.reqLevel) {
    showNotification('&#128274;', 'Locked', `Requires Level ${upgrade.reqLevel}`);
    return;
  }

  const cost = getUpgradeCost(upgrade, currentLevel);
  if (state.coins < cost) {
    showNotification('&#128683;', 'Not Enough Coins', `You need ${formatNumber(cost)} NOVA`);
    return;
  }

  state.coins -= cost;
  state.upgrades[upgrade.id] = currentLevel + 1;
  recalcStats();
  playRewardSound();
  showNotification('&#11014;', 'Upgraded!',
    `${upgrade.name} is now Level ${currentLevel + 1}`);
  renderUpgrades(currentUpgradeTab);
  updateHomeUI();
  checkAchievements();
  saveState();
}

// ==================== TASKS ====================

function completeTask(taskId) {
  if (state.completedTasks.includes(taskId)) return;

  const allTasks = [...TASKS['daily-tasks'], ...TASKS['social-tasks'], ...TASKS['special-tasks']];
  const task = allTasks.find(t => t.id === taskId);
  if (!task) return;

  // Social tasks auto-complete on click
  const isSocial = TASKS['social-tasks'].some(t => t.id === taskId);
  if (!isSocial && !task.check()) {
    showNotification('&#128683;', 'Not Complete', 'Complete the requirement first!');
    return;
  }

  state.completedTasks.push(taskId);
  state.coins += task.reward;
  state.totalCoins += task.reward;
  addXP(Math.floor(task.reward / 10));
  playRewardSound();
  showNotification('&#127942;', 'Task Complete!', `+${formatNumber(task.reward)} NOVA`);
  renderTasks(currentTaskTab);
  updateHomeUI();
  saveState();
}

// ==================== DAILY REWARDS ====================

function openDailyReward() {
  renderDailyReward();
  document.getElementById('daily-modal').classList.remove('hidden');
}

function closeDailyReward() {
  document.getElementById('daily-modal').classList.add('hidden');
}

function renderDailyReward() {
  const grid = document.getElementById('daily-grid');
  grid.innerHTML = '';
  for (let i = 0; i < 7; i++) {
    const day = i + 1;
    const item = document.createElement('div');
    item.className = 'daily-item';
    if (day < state.dailyDay) {
      item.classList.add('claimed');
      item.innerHTML = `<div class="day-num">Day ${day}</div><div class="day-check">&#10003;</div>`;
    } else if (day === state.dailyDay) {
      item.classList.add('current');
      item.innerHTML = `<div class="day-num">Day ${day}</div><div class="day-reward">${formatNumber(DAILY_REWARDS[i])}</div>`;
    } else {
      item.innerHTML = `<div class="day-num">Day ${day}</div><div class="day-reward">${formatNumber(DAILY_REWARDS[i])}</div>`;
    }
    grid.appendChild(item);
  }

  document.getElementById('daily-day-num').textContent = state.dailyDay;
  const btn = document.getElementById('daily-claim-btn');
  const today = new Date().toDateString();
  if (state.lastDailyClaimDate === today) {
    btn.disabled = true;
    btn.textContent = 'Already Claimed Today';
    btn.style.opacity = '0.5';
  } else {
    btn.disabled = false;
    btn.innerHTML = `Claim Day <span>${state.dailyDay}</span> Reward`;
    btn.style.opacity = '1';
  }
}

function claimDailyReward() {
  const today = new Date().toDateString();
  if (state.lastDailyClaimDate === today) return;

  const reward = DAILY_REWARDS[(state.dailyDay - 1) % DAILY_REWARDS.length];
  state.coins += reward;
  state.totalCoins += reward;
  state.lastDailyClaimDate = today;
  addXP(50);

  if (state.dailyDay < 7) {
    state.dailyDay++;
  } else {
    state.dailyDay = 1;
  }

  playRewardSound();
  showNotification('&#127873;', 'Daily Reward!', `+${formatNumber(reward)} NOVA`);
  closeDailyReward();
  updateHomeUI();
  saveState();
}

// ==================== SPIN WHEEL ====================

let isSpinning = false;

function openSpinWheel() {
  document.getElementById('spin-modal').classList.remove('hidden');
  drawWheel(0);
  updateSpinInfo();
}

function closeSpinWheel() {
  if (!isSpinning) {
    document.getElementById('spin-modal').classList.add('hidden');
  }
}

function drawWheel(rotation) {
  const canvas = document.getElementById('spin-wheel');
  const ctx = canvas.getContext('2d');
  const cx = canvas.width / 2;
  const cy = canvas.height / 2;
  const r = cx - 5;
  const segments = SPIN_PRIZES.length;
  const arc = (2 * Math.PI) / segments;
  const colors = ['#1a1040', '#0d1b2a', '#1b2838', '#162030', '#1a1040', '#0d1b2a', '#1b2838', '#162030'];

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rotation);

  for (let i = 0; i < segments; i++) {
    const angle = i * arc;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, r, angle, angle + arc);
    ctx.fillStyle = colors[i % colors.length];
    ctx.fill();
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.3)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.save();
    ctx.rotate(angle + arc / 2);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 14px Orbitron';
    ctx.fillText(formatNumber(SPIN_PRIZES[i]), r * 0.65, 5);
    ctx.restore();
  }

  ctx.restore();
}

function spinWheel() {
  if (isSpinning) return;

  const today = new Date().toDateString();
  if (state.lastSpinDate === today) {
    showNotification('&#9201;', 'Come Back Tomorrow', 'Free spin resets daily!');
    return;
  }

  isSpinning = true;
  document.getElementById('spin-btn').disabled = true;

  const prizeIndex = Math.floor(Math.random() * SPIN_PRIZES.length);
  const segments = SPIN_PRIZES.length;
  const arc = (2 * Math.PI) / segments;
  const targetAngle = (2 * Math.PI) - (prizeIndex * arc + arc / 2) + Math.PI / 2;
  const totalRotation = targetAngle + (2 * Math.PI * (5 + Math.random() * 3));

  let currentRotation = 0;
  const duration = 4000;
  const startTime = Date.now();

  function animateSpin() {
    const elapsed = Date.now() - startTime;
    const progress = Math.min(elapsed / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    currentRotation = eased * totalRotation;
    drawWheel(currentRotation);

    if (progress < 1) {
      requestAnimationFrame(animateSpin);
    } else {
      isSpinning = false;
      document.getElementById('spin-btn').disabled = false;
      const prize = SPIN_PRIZES[prizeIndex];
      state.coins += prize;
      state.totalCoins += prize;
      state.lastSpinDate = today;
      addXP(25);
      playRewardSound();
      showNotification('&#127881;', 'You Won!', `+${formatNumber(prize)} NOVA from the wheel!`);
      updateSpinInfo();
      updateHomeUI();
      saveState();
    }
  }

  requestAnimationFrame(animateSpin);
}

function updateSpinInfo() {
  const today = new Date().toDateString();
  const info = document.getElementById('spin-info');
  if (state.lastSpinDate === today) {
    info.textContent = 'Come back tomorrow for a free spin!';
    document.getElementById('spin-btn').style.opacity = '0.5';
  } else {
    info.textContent = 'Free spin available!';
    document.getElementById('spin-btn').style.opacity = '1';
  }
}

// ==================== ACHIEVEMENTS ====================

function checkAchievements() {
  let newAchievement = false;
  ACHIEVEMENTS.forEach(a => {
    if (!state.achievements.includes(a.id) && a.check()) {
      state.achievements.push(a.id);
      newAchievement = true;
      showNotification('&#127942;', 'Achievement Unlocked!', a.name);
    }
  });
  if (newAchievement) {
    renderAchievements();
    saveState();
  }
}

// ==================== REFERRAL ====================

function copyReferralCode() {
  const code = document.getElementById('referral-code').textContent;
  navigator.clipboard.writeText(code).then(() => {
    showNotification('&#128203;', 'Copied!', 'Referral code copied to clipboard');
  }).catch(() => {
    showNotification('&#128203;', 'Code', code);
  });
}

function shareReferral() {
  const code = document.getElementById('referral-code').textContent;
  const text = `Join NovaCoin and earn crypto! Use my code: ${code}`;
  if (navigator.share) {
    navigator.share({ title: 'NovaCoin', text }).catch(() => {});
  } else {
    copyReferralCode();
  }
}

// ==================== NOTIFICATIONS ====================

let notifTimeout = null;

function showNotification(icon, title, message) {
  const popup = document.getElementById('notification-popup');
  document.getElementById('notif-icon').innerHTML = icon;
  document.getElementById('notif-title').textContent = title;
  document.getElementById('notif-message').textContent = message;
  popup.classList.remove('hidden');
  setTimeout(() => popup.classList.add('show'), 10);

  if (notifTimeout) clearTimeout(notifTimeout);
  notifTimeout = setTimeout(() => closeNotification(), 3000);
}

function closeNotification() {
  const popup = document.getElementById('notification-popup');
  popup.classList.remove('show');
  setTimeout(() => popup.classList.add('hidden'), 400);
}

// ==================== ONLINE COUNTER ====================

function updateOnlineCounter() {
  const base = 12000 + Math.floor(Math.random() * 3000);
  const el = document.getElementById('online-count');
  el.textContent = formatNumber(base);
}

// ==================== UI RENDERING ====================

function formatNumber(n) {
  n = Math.floor(n);
  if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M';
  if (n >= 10000) return (n / 1000).toFixed(1) + 'K';
  return n.toLocaleString();
}

function updateHomeUI() {
  document.getElementById('coin-amount').textContent = formatNumber(state.coins);
  document.getElementById('mining-rate').textContent = formatNumber(state.miningRate) + '/hr';
  document.getElementById('tap-power-display').textContent = '+' + formatNumber(state.tapPower);
  updateComboUI();
  updateEnergyUI();
  updateXPUI();
  updateLevelUI();
}

function updateComboUI() {
  document.getElementById('combo-display').textContent = 'x' + state.comboMultiplier;
}

function updateEnergyUI() {
  const pct = (state.energy / state.maxEnergy) * 100;
  document.getElementById('energy-bar-fill').style.width = pct + '%';
  document.getElementById('energy-text').textContent =
    Math.floor(state.energy) + ' / ' + state.maxEnergy;
  const refill = document.getElementById('energy-refill-info');
  if (state.energy < state.maxEnergy) {
    const secsToFull = Math.ceil((state.maxEnergy - state.energy) / ENERGY_REGEN_RATE);
    const mins = Math.floor(secsToFull / 60);
    const secs = secsToFull % 60;
    refill.textContent = `Full in ${mins}m ${secs}s`;
  } else {
    refill.textContent = '';
  }
}

function updateXPUI() {
  const pct = (state.xp / state.xpToNext) * 100;
  document.getElementById('xp-bar-fill').style.width = pct + '%';
  document.getElementById('xp-current').textContent = state.xp;
  document.getElementById('xp-max').textContent = state.xpToNext;
}

function updateLevelUI() {
  document.getElementById('avatar-level').textContent = state.level;
  document.getElementById('user-level-text').textContent = 'Level ' + state.level;
  document.getElementById('profile-level').textContent = 'Level ' + state.level;
}

function updateProfileUI() {
  document.getElementById('wallet-balance').textContent = formatNumber(state.coins);
  document.getElementById('wallet-usd').textContent =
    (Math.floor(state.coins * 0.00042 * 100) / 100).toFixed(2);
}

function updateStatsUI() {
  document.getElementById('stat-total-taps').textContent = formatNumber(state.totalTaps);
  document.getElementById('stat-total-earned').textContent = formatNumber(state.totalCoins);
  document.getElementById('stat-best-combo').textContent = state.bestCombo + 'x';
  const totalMs = state.totalPlayTime + (Date.now() - state.playStartTime);
  const hours = Math.floor(totalMs / 3600000);
  const mins = Math.floor((totalMs % 3600000) / 60000);
  document.getElementById('stat-play-time').textContent = `${hours}h ${mins}m`;
}

function updateAllUI() {
  updateHomeUI();
  updateProfileUI();
  updateStatsUI();
}

// ==================== SECTION NAVIGATION ====================

let currentSection = 'home';

function showSection(name) {
  currentSection = name;
  document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
  document.getElementById('section-' + name).classList.add('active');

  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.section === name);
  });

  if (name === 'upgrades') renderUpgrades(currentUpgradeTab);
  if (name === 'tasks') renderTasks(currentTaskTab);
  if (name === 'leaderboard') renderLeaderboard();
  if (name === 'referral') renderReferral();
  if (name === 'stats') { updateStatsUI(); renderAchievements(); }
  if (name === 'profile') updateProfileUI();
}

// ==================== UPGRADE RENDERING ====================

let currentUpgradeTab = 'tap';

function switchUpgradeTab(tab) {
  currentUpgradeTab = tab;
  document.querySelectorAll('.upgrade-tab').forEach(t => {
    t.classList.toggle('active', t.dataset.tab === tab);
  });
  renderUpgrades(tab);
}

function renderUpgrades(category) {
  const list = document.getElementById('upgrade-list');
  list.innerHTML = '';
  const upgrades = UPGRADES[category];

  upgrades.forEach(u => {
    const lvl = state.upgrades[u.id] || 0;
    const cost = getUpgradeCost(u, lvl);
    const isMaxed = lvl >= u.maxLevel;
    const isLocked = u.reqLevel && state.level < u.reqLevel;
    const canAfford = state.coins >= cost;

    const card = document.createElement('div');
    card.className = 'upgrade-card' + (isLocked ? ' locked' : '');
    card.innerHTML = `
      <div class="upgrade-icon">${u.icon}</div>
      <div class="upgrade-info">
        <div class="upgrade-name">${u.name}</div>
        <div class="upgrade-desc">${u.desc}</div>
        <div class="upgrade-level">${isLocked ? '&#128274; Requires Lvl ' + u.reqLevel : 'Level ' + lvl + '/' + u.maxLevel}</div>
      </div>
      <div class="upgrade-cost">
        ${isMaxed ? '<span style="color: var(--neon-green);">MAX</span>' :
          `<span class="cost-value">${formatNumber(cost)}</span>
           <span class="cost-label">NOVA</span>
           <button class="upgrade-buy-btn" ${(!canAfford || isLocked) ? 'disabled' : ''}
             onclick="buyUpgrade('${category}', '${u.id}')">BUY</button>`}
      </div>
    `;
    list.appendChild(card);
  });
}

// ==================== TASK RENDERING ====================

let currentTaskTab = 'daily-tasks';

function switchTaskTab(tab) {
  currentTaskTab = tab;
  document.querySelectorAll('.task-tab').forEach(t => {
    t.classList.toggle('active', t.dataset.tab === tab);
  });
  renderTasks(tab);
}

function renderTasks(category) {
  const list = document.getElementById('task-list');
  list.innerHTML = '';
  const tasks = TASKS[category];

  tasks.forEach(t => {
    const isDone = state.completedTasks.includes(t.id);
    const isSocial = TASKS['social-tasks'].some(st => st.id === t.id);
    const canClaim = !isDone && (isSocial || t.check());

    const card = document.createElement('div');
    card.className = 'task-card' + (isDone ? ' completed' : '');
    card.innerHTML = `
      <div class="task-icon">${t.icon}</div>
      <div class="task-info">
        <div class="task-name">${t.name}</div>
        <div class="task-reward">+${formatNumber(t.reward)} NOVA</div>
      </div>
      ${isDone ? '<button class="task-btn done">Done &#10003;</button>' :
        canClaim ? `<button class="task-btn claim" onclick="completeTask('${t.id}')">Claim</button>` :
        `<button class="task-btn go" onclick="completeTask('${t.id}')">Go</button>`}
    `;
    list.appendChild(card);
  });
}

// ==================== LEADERBOARD ====================

function renderLeaderboard() {
  // Podium (top 3 — order: #2, #1, #3)
  const podium = document.getElementById('leaderboard-podium');
  podium.innerHTML = '';
  const top3Order = [1, 0, 2];
  const medals = ['&#129352;', '&#129351;', '&#129353;'];
  top3Order.forEach(i => {
    const p = LEADERBOARD_DATA[i];
    const item = document.createElement('div');
    item.className = 'podium-item';
    item.innerHTML = `
      <div class="podium-rank">${medals[i]}</div>
      <div class="podium-avatar">${p.name[0]}</div>
      <div class="podium-name">${p.name}</div>
      <div class="podium-score">${formatNumber(p.score)}</div>
      <div class="podium-bar"></div>
    `;
    podium.appendChild(item);
  });

  // Rest of list
  const list = document.getElementById('leaderboard-list');
  list.innerHTML = '';
  for (let i = 3; i < LEADERBOARD_DATA.length; i++) {
    const p = LEADERBOARD_DATA[i];
    const row = document.createElement('div');
    row.className = 'lb-row';
    row.innerHTML = `
      <div class="lb-rank">#${i + 1}</div>
      <div class="lb-avatar">${p.name[0]}</div>
      <div class="lb-info">
        <div class="lb-name">${p.name}</div>
        <div class="lb-level">Level ${p.level}</div>
      </div>
      <div class="lb-score">${formatNumber(p.score)}</div>
    `;
    list.appendChild(row);
  }

  // Your rank
  let rank = LEADERBOARD_DATA.length + 1;
  for (let i = 0; i < LEADERBOARD_DATA.length; i++) {
    if (state.totalCoins > LEADERBOARD_DATA[i].score) {
      rank = i + 1;
      break;
    }
  }
  document.getElementById('your-rank').textContent = '#' + rank;
}

// ==================== REFERRAL ====================

function renderReferral() {
  document.getElementById('ref-count').textContent = state.referralCount;
  document.getElementById('ref-earnings').textContent = formatNumber(state.referralEarnings);

  const list = document.getElementById('referral-list');
  list.innerHTML = '';
  if (state.referralCount === 0) {
    list.innerHTML = '<p style="color: var(--text-muted); font-size: 13px; padding: 10px 0;">No referrals yet. Share your code!</p>';
  } else {
    const friends = FAKE_FRIENDS.slice(0, state.referralCount);
    friends.forEach(f => {
      const el = document.createElement('div');
      el.className = 'ref-friend';
      el.innerHTML = `
        <div class="ref-friend-avatar">${f.name[0]}</div>
        <div class="ref-friend-name">${f.name}</div>
        <div class="ref-friend-earned">+${formatNumber(f.earned)}</div>
      `;
      list.appendChild(el);
    });
  }
}

// ==================== ACHIEVEMENTS ====================

function renderAchievements() {
  const grid = document.getElementById('achievements-grid');
  grid.innerHTML = '';
  ACHIEVEMENTS.forEach(a => {
    const unlocked = state.achievements.includes(a.id);
    const card = document.createElement('div');
    card.className = 'achievement-card ' + (unlocked ? 'unlocked' : 'locked');
    card.innerHTML = `
      <span class="achievement-icon">${a.icon}</span>
      <div class="achievement-name">${a.name}</div>
      <div class="achievement-desc">${a.desc}</div>
    `;
    grid.appendChild(card);
  });
}

// ==================== SETTINGS ====================

function toggleSound() {
  state.soundEnabled = document.getElementById('sound-toggle').checked;
  saveState();
}

function toggleVibration() {
  state.vibrationEnabled = document.getElementById('vibration-toggle').checked;
  saveState();
}

// ==================== LOADING SCREEN ====================

function runLoadingScreen() {
  const fill = document.getElementById('loader-bar-fill');
  const pct = document.getElementById('loader-percent');
  let progress = 0;
  const interval = setInterval(() => {
    progress += Math.random() * 15 + 5;
    if (progress >= 100) {
      progress = 100;
      clearInterval(interval);
      setTimeout(() => {
        document.getElementById('loading-screen').classList.add('hidden');
        // Check daily reward
        const today = new Date().toDateString();
        if (state.lastDailyClaimDate !== today) {
          setTimeout(() => openDailyReward(), 500);
        }
      }, 400);
    }
    fill.style.width = progress + '%';
    pct.textContent = Math.floor(progress) + '%';
  }, 200);
}

// ==================== INIT ====================

function init() {
  loadState();

  // Tap event
  const tapCoin = document.getElementById('tap-coin');
  tapCoin.addEventListener('pointerdown', handleTap);
  tapCoin.addEventListener('contextmenu', e => e.preventDefault());

  // Restore settings toggles
  document.getElementById('sound-toggle').checked = state.soundEnabled;
  document.getElementById('vibration-toggle').checked = state.vibrationEnabled;

  updateAllUI();
  startEnergyRegen();
  startMiningTick();

  // Auto-save
  setInterval(saveState, SAVE_INTERVAL);

  // Online counter
  updateOnlineCounter();
  setInterval(updateOnlineCounter, ONLINE_UPDATE_INTERVAL);

  // Periodic UI refresh
  setInterval(updateAllUI, 2000);

  // Periodic achievement check
  setInterval(checkAchievements, 5000);

  runLoadingScreen();
}

document.addEventListener('DOMContentLoaded', init);
