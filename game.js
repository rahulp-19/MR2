const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const UI_SCORE = document.getElementById('scoreVal');
const UI_SCORE_CONTAINER = document.querySelector('.score');
const UI_EMERALDS = document.getElementById('emeraldsVal');
const UI_DEPTH = document.getElementById('depthVal');
const UI_HIGH_SCORE = document.getElementById('highScoreVal');
const GAMEOVER_SCREEN = document.getElementById('game-over');
const FINAL_SCORE = document.getElementById('finalScore');
const SHIELD_ICON = document.getElementById('shieldIcon');
const WEAPON_ICON = document.getElementById('weaponIcon');

const BTN_PAUSE = document.getElementById('pauseBtn');
const START_MENU = document.getElementById('start-menu');
const PAUSE_MENU = document.getElementById('pause-menu');
const SHOP_SCREEN = document.getElementById('shop-screen');

const BTN_START = document.getElementById('startBtn');
const BTN_SHOP = document.getElementById('shopBtn');
const BTN_CLOSE_SHOP = document.getElementById('closeShopBtn');
const BTN_RESUME = document.getElementById('resumeBtn');
const BTN_RESTART_PAUSE = document.getElementById('restartPauseBtn');
const BTN_RESTART_DEAD = document.getElementById('restartBtn');
const BTN_MUTE = document.getElementById('muteBtn');
const BTN_QUIT = document.getElementById('quitBtn');
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
let masterGain = audioCtx.createGain();
masterGain.connect(audioCtx.destination);
masterGain.gain.value = 0.5;

const SoundManager = {
    init: function() {
        if (audioCtx.state === 'suspended') audioCtx.resume();
        SoundManager.playBG();
    },
    playTone: function(freq, type, duration, vol=1) {
        if(isMuted) return;
        let osc = audioCtx.createOscillator();
        let gain = audioCtx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
        gain.gain.setValueAtTime(vol, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + duration);
        osc.connect(gain);
        gain.connect(masterGain);
        osc.start();
        osc.stop(audioCtx.currentTime + duration);
    },
    playNoise: function(duration, type='lowpass', freq=1000) {
        if(isMuted) return;
        let bufferSize = audioCtx.sampleRate * duration;
        let buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
        let data = buffer.getChannelData(0);
        for(let i=0; i<bufferSize; i++) data[i] = Math.random() * 2 - 1;
        let noiseSource = audioCtx.createBufferSource();
        noiseSource.buffer = buffer;
        let filter = audioCtx.createBiquadFilter();
        filter.type = type;
        filter.frequency.exponentialRampToValueAtTime(freq, audioCtx.currentTime + duration);
        let gain = audioCtx.createGain();
        gain.gain.setValueAtTime(1, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + duration);
        noiseSource.connect(filter); filter.connect(gain); gain.connect(masterGain);
        noiseSource.start();
    },
    sfxCoin: () => { SoundManager.playTone(800, 'sine', 0.1); setTimeout(() => SoundManager.playTone(1200, 'sine', 0.2), 100); },
    sfxHit: () => { SoundManager.playNoise(0.2, 'lowpass', 800); SoundManager.playTone(150, 'sawtooth', 0.2, 0.5); },
    sfxExplosion: () => { SoundManager.playNoise(0.6, 'lowpass', 400); SoundManager.playTone(100, 'square', 0.6, 0.8); },
    sfxDeath: () => { SoundManager.playTone(300, 'sawtooth', 0.4); setTimeout(() => SoundManager.playTone(250, 'sawtooth', 0.4), 200); setTimeout(() => SoundManager.playTone(150, 'sawtooth', 0.8), 400); },
    bgInterval: null,
    playBG: () => {
        if (SoundManager.bgInterval) return;
        const notes = [220, 261.63, 329.63, 392.00, 440, 392.00, 329.63, 261.63];
        let idx = 0;
        SoundManager.bgInterval = setInterval(() => {
            if(gameState !== 'PLAYING' || isMuted) return;
            SoundManager.playTone(notes[idx] / 2, 'triangle', 0.3, 0.15); 
            idx = (idx + 1) % notes.length;
        }, 300);
    },
    stopBG: () => { clearInterval(SoundManager.bgInterval); SoundManager.bgInterval = null; }
};

const CREDITS_MENU = document.getElementById('credits-menu');
const SETTINGS_MENU = document.getElementById('settings-menu');
const BTN_CREDITS = document.getElementById('creditsBtn');
const BTN_SETTINGS = document.getElementById('settingsBtn');
const BTN_CLOSE_CREDITS = document.getElementById('closeCreditsBtn');
const BTN_CLOSE_SETTINGS = document.getElementById('closeSettingsBtn');
const MAPS_MENU = document.getElementById('maps-menu');
const BTN_MAPS = document.getElementById('mapsBtn');
const BTN_CLOSE_MAPS = document.getElementById('closeMapsBtn');
const VOL_SLIDER = document.getElementById('volumeSlider');
const BTN_RESET_SCORE = document.getElementById('resetScoreBtn');

const BTN_UP = document.getElementById('btn-up');
const BTN_DOWN = document.getElementById('btn-down');
const BTN_LEFT = document.getElementById('btn-left');
const BTN_RIGHT = document.getElementById('btn-right');

const EMPTY = 0, WALL = 1, DIRT = 2, BOULDER = 3, DIAMOND = 4, PLAYER = 5, BOMB = 6, SHIELD = 7, CREEP = 8, TREASURE = 9, EMERALD = 10;

// Economy & State
let emeralds = parseInt(localStorage.getItem('diamond_emeralds')) || 0;
let unlockedWeapons = JSON.parse(localStorage.getItem('diamond_weapons')) || ['fist'];
let equippedWeapon = localStorage.getItem('diamond_equipped') || 'fist';
let isMuted = false;
let gameState = 'START'; // 'START', 'PLAYING', 'PAUSED', 'GAMEOVER', 'SHOP'

const SVG_FIST = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="20" fill="#fcd34d"/><path d="M 12 32 q 20 -20 40 0" stroke="#d97706" stroke-width="4" fill="none"/></svg>`;
const SVG_DAGGER = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="M26 4 L38 4 L32 30 Z" fill="#e2e8f0"/><path d="M26 4 L32 4 L32 30 Z" fill="#f8fafc"/><rect x="28" y="30" width="8" height="6" fill="#334155"/><rect x="20" y="36" width="24" height="6" rx="2" fill="#d97706"/><rect x="28" y="42" width="8" height="16" rx="2" fill="#78350f"/><circle cx="32" cy="58" r="6" fill="#b45309"/></svg>`;
const SVG_SWORD = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="M28 2 L36 2 L36 40 L32 44 L28 40 Z" fill="#cbd5e1"/><path d="M28 2 L32 2 L32 44 Z" fill="#f1f5f9"/><rect x="16" y="40" width="32" height="6" rx="2" fill="#ffd700"/><rect x="28" y="46" width="8" height="14" rx="2" fill="#4a1a1a"/><circle cx="32" cy="60" r="5" fill="#ffd700"/></svg>`;
const SVG_BLASTER = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect x="10" y="24" width="44" height="16" rx="4" fill="#334155"/><rect x="36" y="22" width="16" height="6" rx="2" fill="#0ea5e9"/><rect x="14" y="40" width="10" height="20" rx="3" fill="#1e293b" transform="rotate(15 14 40)"/><circle cx="50" cy="32" r="4" fill="#38bdf8"/><path d="M54 30 L62 30 L62 34 L54 34 Z" fill="#ef4444"/><rect x="20" y="40" width="6" height="8" rx="2" fill="#475569" transform="rotate(15 20 40)"/></svg>`;

const WEAPONS = [
    { id: 'fist', name: 'Fist (None)', desc: 'Must avoid creeps.', cost: 0, icon: SVG_FIST },
    { id: 'dagger', name: 'Dagger', desc: 'Kills on direct move.', cost: 10, icon: SVG_DAGGER },
    { id: 'sword', name: 'Sword', desc: 'Kills adjacent creeps automatically.', cost: 50, icon: SVG_SWORD },
    { id: 'blaster', name: 'Blaster', desc: 'Destroys creeps in 2-block radius.', cost: 200, icon: SVG_BLASTER }
];

// SVG Assets
const SVG_PLAYER = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect x="18" y="24" width="28" height="24" rx="8" fill="#2563eb"/><rect x="20" y="44" width="8" height="12" rx="4" fill="#1e3a8a"/><rect x="36" y="44" width="8" height="12" rx="4" fill="#1e3a8a"/><path d="M 16 52 h 12 v 6 a 2 2 0 0 1 -2 2 h -10 a 2 2 0 0 1 -2 -2 z" fill="#451a03"/><path d="M 36 52 h 12 v 6 a 2 2 0 0 0 2 2 h 10 a 2 2 0 0 0 2 -2 z" fill="#451a03" transform="translate(84, 0) scale(-1, 1)"/><ellipse cx="32" cy="20" rx="16" ry="18" fill="#fcd34d"/><path d="M 12 18 c0-16 40-16 40 0" fill="#f59e0b"/><rect x="10" y="16" width="44" height="6" rx="3" fill="#d97706"/><rect x="26" y="2" width="12" height="10" rx="2" fill="#333"/><circle cx="32" cy="7" r="4" fill="#fef08a"/><circle cx="26" cy="22" r="3" fill="#111"/><circle cx="38" cy="22" r="3" fill="#111"/><path d="M 20 28 q 12 16 24 0 q -12 8 -24 0" fill="#451a03"/><rect x="12" y="26" width="8" height="16" rx="4" fill="#3b82f6" transform="rotate(20 16 34)"/><rect x="-6" y="42" width="40" height="4" rx="2" fill="#78350f" transform="rotate(-30 22 34)"/><path d="M -8 18 q 10 -15 30 0 q -10 -5 -30 0" fill="#cbd5e1" transform="rotate(-30 22 34) translate(-4, 20)"/></svg>`;
const SVG_DIAMOND = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="M32 4 L56 24 L32 60 L8 24 Z" fill="#06b6d4" stroke="#cffafe" stroke-width="2"/><path d="M32 4 L44 24 L32 60 L20 24 Z" fill="#22d3ee" stroke="#cffafe" stroke-width="1"/><path d="M32 4 L56 24 L8 24 Z" fill="#67e8f9" /></svg>`;
const SVG_EMERALD = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="M16 12L48 12L60 32L32 60L4 32Z" fill="#10b981" stroke="#a7f3d0" stroke-width="2"/><path d="M16 12L32 32L60 32Z" fill="#34d399"/><path d="M48 12L32 32L4 32Z" fill="#059669"/></svg>`;
const SVG_BOULDER = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="28" fill="#475569"/><circle cx="24" cy="24" r="8" fill="#64748b"/><circle cx="44" cy="36" r="6" fill="#334155"/><circle cx="28" cy="46" r="5" fill="#334155"/><path d="M12 30 Q20 20 40 18" stroke="#64748b" stroke-width="4" stroke-linecap="round" fill="none"/></svg>`;
const SVG_DIRT = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#3f2919"/><rect x="10" y="10" width="8" height="8" fill="#2c1a0e"/><rect x="40" y="20" width="12" height="6" fill="#2c1a0e"/><rect x="20" y="40" width="6" height="10" fill="#2c1a0e"/><rect x="48" y="48" width="8" height="8" fill="#2c1a0e"/><circle cx="28" cy="18" r="2" fill="#5c4333"/><circle cx="50" cy="12" r="2" fill="#5c4333"/><circle cx="12" cy="50" r="2" fill="#5c4333"/></svg>`;
const SVG_WALL = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#0f172a"/><rect x="2" y="2" width="28" height="28" fill="#1e293b"/><rect x="34" y="2" width="28" height="28" fill="#1e293b"/><rect x="2" y="34" width="12" height="28" fill="#1e293b"/><rect x="18" y="34" width="28" height="28" fill="#1e293b"/><rect x="50" y="34" width="12" height="28" fill="#1e293b"/></svg>`;
const SVG_BOMB = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="40" r="20" fill="#111" stroke="#333" stroke-width="2"/><path d="M32 20 L32 10 Q40 5 45 15" stroke="#a16207" stroke-width="3" fill="none"/><circle cx="45" cy="15" r="4" fill="#ef4444"/><circle cx="45" cy="15" r="2" fill="#fbbf24"/><path d="M22 30 Q28 26 36 30" stroke="#fff" stroke-width="2" stroke-linecap="round" fill="none" opacity="0.3"/></svg>`;
const SVG_SHIELD = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="M32 4 C40 4 56 12 56 12 L56 32 C56 48 40 60 32 60 C24 60 8 48 8 32 L8 12 C8 12 24 4 32 4 Z" fill="#3b82f6" stroke="#bfdbfe" stroke-width="3"/><path d="M32 10 C36 10 48 16 48 16 L48 30 C48 44 36 52 32 52 C28 52 16 44 16 30 L16 16 C16 16 28 10 32 10 Z" fill="#60a5fa" stroke="#eff6ff" stroke-width="2"/><path d="M32 18 L32 44" stroke="#fff" stroke-width="2" opacity="0.5"/></svg>`;
const SVG_CREEP = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <defs>
    <radialGradient id="spiderBody" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#4c0505"/>
      <stop offset="80%" stop-color="#1a0000"/>
      <stop offset="100%" stop-color="#000000"/>
    </radialGradient>
    <linearGradient id="leg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#2a0000"/>
      <stop offset="100%" stop-color="#000"/>
    </linearGradient>
  </defs>
  <!-- Legs -->
  <path d="M 32 32 L 8 16 L 4 28" fill="none" stroke="url(#leg)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M 32 32 L 8 48 L 4 36" fill="none" stroke="url(#leg)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M 32 32 L 56 16 L 60 28" fill="none" stroke="url(#leg)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M 32 32 L 56 48 L 60 36" fill="none" stroke="url(#leg)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M 32 32 L 16 4 L 8 8" fill="none" stroke="url(#leg)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M 32 32 L 48 4 L 56 8" fill="none" stroke="url(#leg)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M 32 32 L 16 60 L 8 56" fill="none" stroke="url(#leg)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M 32 32 L 48 60 L 56 56" fill="none" stroke="url(#leg)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
  <!-- Abdomen & Head -->
  <ellipse cx="32" cy="38" rx="14" ry="18" fill="url(#spiderBody)"/>
  <circle cx="32" cy="24" r="10" fill="url(#spiderBody)"/>
  <!-- Mandibles -->
  <path d="M 28 16 L 24 8" fill="none" stroke="#777" stroke-width="2" stroke-linecap="round"/>
  <path d="M 36 16 L 40 8" fill="none" stroke="#777" stroke-width="2" stroke-linecap="round"/>
  <!-- Eyes -->
  <circle cx="28" cy="22" r="2.5" fill="#f00" filter="drop-shadow(0 0 2px #f00)"/>
  <circle cx="36" cy="22" r="2.5" fill="#f00" filter="drop-shadow(0 0 2px #f00)"/>
  <circle cx="24" cy="24" r="1.5" fill="#f00" filter="drop-shadow(0 0 2px #f00)"/>
  <circle cx="40" cy="24" r="1.5" fill="#f00" filter="drop-shadow(0 0 2px #f00)"/>
  <!-- Texture -->
  <path d="M 28 32 Q 32 36 36 32" fill="none" stroke="#600" stroke-width="1.5"/>
  <path d="M 26 40 Q 32 44 38 40" fill="none" stroke="#600" stroke-width="1.5"/>
</svg>`;
const SVG_TREASURE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect x="8" y="24" width="48" height="32" rx="4" fill="#854d0e"/><rect x="8" y="24" width="48" height="8" fill="#a16207"/><rect x="28" y="24" width="8" height="12" fill="#fbbf24"/><circle cx="32" cy="32" r="2" fill="#000"/></svg>`;

function createAsset(svg) {
    const img = new Image();
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
    return img;
}

const ASSETS = {
    [PLAYER]: createAsset(SVG_PLAYER),
    [DIAMOND]: createAsset(SVG_DIAMOND),
    [BOULDER]: createAsset(SVG_BOULDER),
    [DIRT]: createAsset(SVG_DIRT),
    [WALL]: createAsset(SVG_WALL),
    [BOMB]: createAsset(SVG_BOMB),
    [SHIELD]: createAsset(SVG_SHIELD),
    [CREEP]: createAsset(SVG_CREEP),
    [TREASURE]: createAsset(SVG_TREASURE),
    [EMERALD]: createAsset(SVG_EMERALD),
    'fist': createAsset(SVG_FIST),
    'dagger': createAsset(SVG_DAGGER),
    'sword': createAsset(SVG_SWORD),
    'blaster': createAsset(SVG_BLASTER)
};

let TILE_SIZE = 40;
let COLS = 11;
let ROWS = 20;

let grid = [];
let player = { x: Math.floor(COLS/2), y: 2, isAlive: true, shield: false };
let score = 0;
let highScore = localStorage.getItem('diamond_high_score') || 0;
UI_HIGH_SCORE.innerText = highScore;

let maxDepth = 0;
let cameraY = 0;
let targetCameraY = 0;
let shakeAmount = 0;

let tickCounter = 0;
const TICK_RATE = 15; // Slow down just a bit for creep combat parsing

// Particles
let particles = [];
let popups = [];

function init() {
    resize();
    updateDataUI();
    
    // Fill background for home screen
    for (let y = 0; y < Math.max(ROWS * 2, 40); y++) generateRow(y);
    
    window.addEventListener('resize', resize);
    window.addEventListener('keydown', handleKey);
    
    setupTouch(BTN_UP, 0, -1);
    setupTouch(BTN_DOWN, 0, 1);
    setupTouch(BTN_LEFT, -1, 0);
    setupTouch(BTN_RIGHT, 1, 0);
    
    BTN_RESTART_DEAD.addEventListener('click', startGame);
    BTN_RESTART_DEAD.addEventListener('touchstart', startGame);
    
    BTN_START.addEventListener('click', startGame);
    BTN_SHOP.addEventListener('click', openShop);
    BTN_CLOSE_SHOP.addEventListener('click', closeShop);
    
    BTN_PAUSE.addEventListener('click', togglePause);
    BTN_RESUME.addEventListener('click', togglePause);
    BTN_RESTART_PAUSE.addEventListener('click', startGame);
    BTN_MUTE.addEventListener('click', toggleMute);
    BTN_QUIT.addEventListener('click', quitToMenu);

    BTN_CREDITS.addEventListener('click', () => { START_MENU.classList.add('hidden'); CREDITS_MENU.classList.remove('hidden'); });
    BTN_CLOSE_CREDITS.addEventListener('click', () => { CREDITS_MENU.classList.add('hidden'); START_MENU.classList.remove('hidden'); });
    
    BTN_MAPS.addEventListener('click', () => { START_MENU.classList.add('hidden'); MAPS_MENU.classList.remove('hidden'); });
    BTN_CLOSE_MAPS.addEventListener('click', () => { MAPS_MENU.classList.add('hidden'); START_MENU.classList.remove('hidden'); });
    
    BTN_SETTINGS.addEventListener('click', () => { START_MENU.classList.add('hidden'); SETTINGS_MENU.classList.remove('hidden'); });
    BTN_CLOSE_SETTINGS.addEventListener('click', () => { SETTINGS_MENU.classList.add('hidden'); START_MENU.classList.remove('hidden'); });
    
    VOL_SLIDER.addEventListener('input', (e) => {
        let v = parseFloat(e.target.value);
        masterGain.gain.value = v;
    });

    BTN_RESET_SCORE.addEventListener('click', () => {
        if(confirm("Are you sure you want to reset your High Score?")) {
            highScore = 0;
            localStorage.setItem('diamond_high_score', 0);
            UI_HIGH_SCORE.innerText = highScore;
        }
    });

    requestAnimationFrame(gameLoop);
}

function updateDataUI() {
    UI_EMERALDS.innerText = emeralds;
    const w = WEAPONS.find(x => x.id === equippedWeapon);
    WEAPON_ICON.innerHTML = w ? w.icon : SVG_FIST;
    const svg = WEAPON_ICON.querySelector('svg');
    if(svg) { svg.style.width = '24px'; svg.style.height = '24px'; }
}

function saveData() {
    localStorage.setItem('diamond_emeralds', emeralds);
    localStorage.setItem('diamond_weapons', JSON.stringify(unlockedWeapons));
    localStorage.setItem('diamond_equipped', equippedWeapon);
    updateDataUI();
}

function openShop() {
    gameState = 'SHOP';
    START_MENU.classList.add('hidden');
    document.getElementById('ui').classList.add('hidden');
    document.getElementById('controls').classList.add('hidden');
    SHOP_SCREEN.classList.remove('hidden');
    renderShop();
}

function closeShop() {
    gameState = 'START';
    SHOP_SCREEN.classList.add('hidden');
    START_MENU.classList.remove('hidden');
    saveData();
}

function renderShop() {
    document.getElementById('shopBalance').innerText = emeralds;
    const container = document.getElementById('shopItemsContainer');
    container.innerHTML = '';
    
    WEAPONS.forEach(w => {
        const isUnlocked = unlockedWeapons.includes(w.id);
        const isEquipped = equippedWeapon === w.id;
        
        let btnHTML = '';
        if (isEquipped) {
            btnHTML = `<button disabled>Equipped</button>`;
        } else if (isUnlocked) {
            btnHTML = `<button onclick="equipWeapon('${w.id}')">Equip</button>`;
        } else {
            let disabled = emeralds >= w.cost ? '' : 'disabled';
            btnHTML = `<button onclick="buyWeapon('${w.id}')" ${disabled}>Buy 💎${w.cost}</button>`;
        }
        
        container.innerHTML += `
            <div class="shop-item ${isEquipped ? 'equipped' : ''}">
                <div style="width:40px; height:40px; padding-right:15px; flex-shrink:0;">${w.icon}</div>
                <div class="shop-item-info" style="flex-grow:1">
                    <div class="shop-item-name">${w.name}</div>
                    <div class="shop-item-desc">${w.desc}</div>
                </div>
                <div class="shop-item-action">
                    ${btnHTML}
                </div>
            </div>
        `;
    });
}

window.buyWeapon = function(id) {
    const w = WEAPONS.find(x => x.id === id);
    if (emeralds >= w.cost) {
        emeralds -= w.cost;
        unlockedWeapons.push(id);
        equippedWeapon = id;
        saveData();
        renderShop();
    }
}

window.equipWeapon = function(id) {
    equippedWeapon = id;
    saveData();
    renderShop();
}

function startGame() {
    grid = [];
    player = { 
        x: Math.floor(COLS/2), y: 2, 
        isAlive: true, shield: false,
        renderX: Math.floor(COLS/2) * TILE_SIZE, renderY: 2 * TILE_SIZE,
        walkTimer: 0, moving: false, direction: 1
    };
    score = 0;
    maxDepth = 0;
    cameraY = 0;
    targetCameraY = 0;
    shakeAmount = 0;
    particles = [];
    popups = [];
    
    updateDataUI();
    updateShieldUI();
    
    GAMEOVER_SCREEN.classList.add('hidden');
    START_MENU.classList.add('hidden');
    PAUSE_MENU.classList.add('hidden');
    SHOP_SCREEN.classList.add('hidden');
    
    document.getElementById('ui').classList.remove('hidden');
    document.getElementById('controls').classList.remove('hidden');
    
    UI_SCORE.innerText = "0";
    UI_DEPTH.innerText = "0";

    for (let y = 0; y < Math.max(ROWS * 2, 40); y++) {
        generateRow(y);
    }
    
    for(let y=0; y<5; y++) {
        for(let x=0; x<COLS; x++) {
            if (x === 0 || x === COLS-1) grid[y][x] = { type: WALL };
            else grid[y][x] = { type: EMPTY };
        }
    }
    grid[player.y][player.x] = { type: PLAYER };
    
    gameState = 'PLAYING';
    SoundManager.init();
}

function togglePause() {
    if (gameState === 'PLAYING') {
        gameState = 'PAUSED';
        PAUSE_MENU.classList.remove('hidden');
    } else if (gameState === 'PAUSED') {
        gameState = 'PLAYING';
        PAUSE_MENU.classList.add('hidden');
    }
}

function toggleMute() {
    isMuted = !isMuted;
    BTN_MUTE.innerText = isMuted ? "Unmute Music" : "Mute Music";
}

function quitToMenu() {
    gameState = 'START';
    PAUSE_MENU.classList.add('hidden');
    GAMEOVER_SCREEN.classList.add('hidden');
    document.getElementById('ui').classList.add('hidden');
    document.getElementById('controls').classList.add('hidden');
    START_MENU.classList.remove('hidden');
    SoundManager.stopBG();
    saveData();
}

function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    
    COLS = Math.max(9, Math.floor(window.innerWidth / 60)); 
    if(window.innerWidth < 600) COLS = 11;
    
    TILE_SIZE = Math.ceil(canvas.width / COLS);
    ROWS = Math.ceil(canvas.height / TILE_SIZE) + 2;
}

function setupTouch(elem, dx, dy) {
    const handler = (e) => {
        e.preventDefault();
        movePlayer(dx, dy);
    };
    elem.addEventListener('mousedown', handler);
    elem.addEventListener('touchstart', handler, {passive: false});
}

function handleKey(e) {
    if (e.key === 'p' || e.key === 'Escape') togglePause();
    if (gameState !== 'PLAYING') return;
    switch(e.key) {
        case 'ArrowUp': case 'w': movePlayer(0, -1); break;
        case 'ArrowDown': case 's': movePlayer(0, 1); break;
        case 'ArrowLeft': case 'a': movePlayer(-1, 0); break;
        case 'ArrowRight': case 'd': movePlayer(1, 0); break;
    }
}

function generateRow(y) {
    let row = [];
    for (let x = 0; x < COLS; x++) {
        if (x === 0 || x === COLS - 1) {
            row.push({ type: WALL });
        } else {
            let rand = Math.random();
            let type = DIRT;
            if (rand < 0.10) type = BOULDER;
            else if (rand < 0.14) type = DIAMOND;
            // Removed natural Emerald generation to make them rare
            else if (rand < 0.15) type = BOMB;
            else if (rand < 0.16 && y > 20) type = SHIELD;
            else if (rand < 0.19 && y > 10) type = TREASURE;
            else if (rand < 0.22 && y > 15) type = CREEP;
            else if (rand < 0.25 && y > 10) type = WALL;
            row.push({ type: type, isFalling: false });
        }
    }
    grid[y] = row;
}

function spawnParticles(x, y, color, count, speedMult = 1) {
    for(let i=0; i<count; i++) {
        particles.push({
            x: x * TILE_SIZE + TILE_SIZE/2,
            y: y * TILE_SIZE + TILE_SIZE/2,
            vx: (Math.random() - 0.5) * 10 * speedMult,
            vy: (Math.random() - 0.5) * 10 * speedMult,
            life: 1.0,
            color: color,
            size: Math.random() * 6 + 2
        });
    }
}

function spawnPopup(x, y, text, color) {
    popups.push({
        x: x * TILE_SIZE + TILE_SIZE/2,
        y: y * TILE_SIZE,
        vy: -2,
        life: 1.0,
        text, color
    });
}

function triggerExplosion(cx, cy) {
    shakeAmount = 20;
    SoundManager.sfxExplosion();
    for(let ey = cy - 1; ey <= cy + 1; ey++) {
        for(let ex = cx - 1; ex <= cx + 1; ex++) {
            if (ey >= 0 && ey < grid.length && ex > 0 && ex < COLS - 1) {
                if (grid[ey][ex] && grid[ey][ex].type !== EMPTY && grid[ey][ex].type !== PLAYER) {
                    if (grid[ey][ex].type === DIAMOND) score += 5;
                    grid[ey][ex] = { type: EMPTY };
                    spawnParticles(ex, ey, '#ef4444', 5, 2);
                    spawnParticles(ex, ey, '#f59e0b', 5, 1.5);
                }
            }
        }
    }
    updateScoreUI();
}

function updateScoreUI() {
    UI_SCORE.innerText = score;
    UI_SCORE_CONTAINER.classList.remove('bump');
    void UI_SCORE_CONTAINER.offsetWidth; 
    UI_SCORE_CONTAINER.classList.add('bump');
    
    if (score > highScore) {
        highScore = score;
        localStorage.setItem('diamond_high_score', highScore);
        UI_HIGH_SCORE.innerText = highScore;
    }
}

function updateShieldUI() {
    if (player.shield) SHIELD_ICON.classList.remove('hidden');
    else SHIELD_ICON.classList.add('hidden');
}

function killCreep(cx, cy) {
    score += 20;
    updateScoreUI();
    SoundManager.sfxHit();
    spawnParticles(cx, cy, '#ef4444', 15);
    spawnPopup(cx, cy, "SLAIN", '#ef4444');
    grid[cy][cx] = { type: EMPTY };
}

function checkWeaponAura() {
    if (equippedWeapon === 'sword' || equippedWeapon === 'blaster') {
        let r = equippedWeapon === 'blaster' ? 2 : 1;
        for(let cy = Math.max(0, player.y - r); cy <= player.y + r; cy++) {
            for(let cx = Math.max(1, player.x - r); cx < Math.min(COLS-1, player.x + r + 1); cx++) {
                if (grid[cy] && grid[cy][cx] && grid[cy][cx].type === CREEP) {
                    killCreep(cx, cy);
                }
            }
        }
    }
}

function movePlayer(dx, dy) {
    if (gameState !== 'PLAYING') return;
    
    if (dx !== 0) player.direction = Math.sign(dx);

    const nx = player.x + dx;
    const ny = player.y + dy;
    
    if (ny < 0 || nx <= 0 || nx >= COLS - 1) return;
    
    while (grid.length <= ny + ROWS) generateRow(grid.length);
    
    const targetCell = grid[ny][nx];
    
    if (targetCell.type === CREEP) {
        if (equippedWeapon !== 'fist') {
            killCreep(nx, ny);
            grid[player.y][player.x] = { type: EMPTY };
            player.x = nx; player.y = ny;
            grid[ny][nx] = { type: PLAYER };
            checkWeaponAura();
        } else {
            if (player.shield) {
                player.shield = false;
                updateShieldUI();
                killCreep(nx, ny);
            } else {
                gameOver();
            }
        }
        return;
    }
    
    if (targetCell.type === EMPTY || targetCell.type === DIRT || targetCell.type === DIAMOND || targetCell.type === EMERALD || targetCell.type === BOMB || targetCell.type === SHIELD || targetCell.type === TREASURE) {
        
        if (targetCell.type === DIRT) {
            spawnParticles(nx, ny, '#5c4333', 5);
        }
        else if (targetCell.type === DIAMOND) {
            score += 10;
            updateScoreUI();
            SoundManager.sfxCoin();
            spawnParticles(nx, ny, '#0ff', 10);
            spawnPopup(nx, ny, '+10', '#0ff');
        }
        else if (targetCell.type === EMERALD) {
            emeralds += 1;
            updateDataUI();
            SoundManager.sfxCoin();
            spawnParticles(nx, ny, '#10b981', 10);
            spawnPopup(nx, ny, '+1 💎', '#10b981');
        }
        else if (targetCell.type === TREASURE) {
            spawnParticles(nx, ny, '#fbbf24', 15);
            SoundManager.sfxCoin();
            if (Math.random() < 0.05) { // Only 5% chance now!
                emeralds += 5;
                spawnPopup(nx, ny, '+5 💎', '#10b981');
                updateDataUI();
            } else {
                score += 50;
                spawnPopup(nx, ny, '+50', '#0ff');
                updateScoreUI();
            }
        }
        else if (targetCell.type === BOMB) {
            triggerExplosion(nx, ny);
        }
        else if (targetCell.type === SHIELD) {
            player.shield = true;
            updateShieldUI();
            spawnParticles(nx, ny, '#3b82f6', 15);
            spawnPopup(nx, ny, 'SHIELD', '#3b82f6');
        }
        
        grid[player.y][player.x] = { type: EMPTY };
        player.x = nx;
        player.y = ny;
        grid[ny][nx] = { type: PLAYER };
        
        if (ny > maxDepth) {
            maxDepth = ny;
            UI_DEPTH.innerText = maxDepth;
        }
        
        checkWeaponAura();
        
    } else if (targetCell.type === BOULDER && dy === 0) {
        const bx = nx + dx;
        if (grid[ny][bx] && grid[ny][bx].type === EMPTY) {
            grid[ny][bx] = { type: BOULDER, isFalling: false };
            grid[ny][nx] = { type: PLAYER };
            grid[player.y][player.x] = { type: EMPTY };
            player.x = nx;
            player.y = ny;
            checkWeaponAura();
        }
    }
}

function updatePhysics() {
    const startY = Math.max(0, player.y - ROWS);
    const endY = player.y + ROWS;

    for (let y = startY; y <= endY; y++) {
         if (!grid[y]) continue;
         for (let x = 1; x < COLS - 1; x++) {
             if (grid[y][x] && grid[y][x].type !== EMPTY) {
                  grid[y][x].scanned = false; // reset flags
             }
         }
    }

    for (let y = endY; y >= startY; y--) {
        if (!grid[y]) continue;
        for (let x = 1; x < COLS - 1; x++) {
            const cell = grid[y][x];
            
            if (cell.type === BOULDER || cell.type === DIAMOND || cell.type === EMERALD || cell.type === BOMB) {
                let below = grid[y+1] ? grid[y+1][x] : null;
                
                if (below && below.type === EMPTY) {
                    grid[y+1][x] = { type: cell.type, isFalling: true };
                    grid[y][x] = { type: EMPTY };
                } else if (below && below.type === PLAYER && cell.isFalling) {
                    if (player.shield) {
                        player.shield = false;
                        updateShieldUI();
                        grid[y][x] = { type: EMPTY };
                        spawnParticles(x, y+1, '#3b82f6', 20, 2); 
                        shakeAmount = 15;
                    } else {
                        grid[y+1][x] = { type: cell.type, isFalling: false };
                        grid[y][x] = { type: EMPTY };
                        gameOver();
                    }
                } else if (below && (below.type === BOULDER || below.type === DIAMOND || below.type === WALL || below.type === BOMB || below.type === EMERALD || below.type === TREASURE)) {
                    let left = grid[y][x-1];
                    let right = grid[y][x+1];
                    let belowLeft = grid[y+1] ? grid[y+1][x-1] : null;
                    let belowRight = grid[y+1] ? grid[y+1][x+1] : null;
                    
                    if (left && left.type === EMPTY && belowLeft && belowLeft.type === EMPTY) {
                        grid[y][x-1] = { type: cell.type, isFalling: true };
                        grid[y][x] = { type: EMPTY };
                    } else if (right && right.type === EMPTY && belowRight && belowRight.type === EMPTY) {
                        grid[y][x+1] = { type: cell.type, isFalling: true };
                        grid[y][x] = { type: EMPTY };
                    } else {
                        cell.isFalling = false;
                        if (cell.type === BOMB && cell.isFalling) {
                             cell.isFalling = false;
                             triggerExplosion(x, y);
                        }
                    }
                } else {
                    cell.isFalling = false;
                }
            } 
            else if (cell.type === CREEP && !cell.scanned) {
                // Creep movement AI
                let dirs = [[0,1], [0,-1], [1,0], [-1,0]];
                dirs.sort(() => Math.random() - 0.5);
                let moved = false;
                
                for(let [dx, dy] of dirs) {
                    let nx = x + dx;
                    let ny = y + dy;
                    if (grid[ny] && grid[ny][nx]) {
                        if (grid[ny][nx].type === EMPTY) {
                            grid[ny][nx] = { type: CREEP, scanned: true };
                            grid[y][x] = { type: EMPTY };
                            moved = true;
                            // Check if they moved into aura range
                            if (equippedWeapon === 'sword' && Math.abs(nx-player.x)<=1 && Math.abs(ny-player.y)<=1) killCreep(nx, ny);
                            else if (equippedWeapon === 'blaster' && Math.abs(nx-player.x)<=2 && Math.abs(ny-player.y)<=2) killCreep(nx, ny);
                            break;
                        } else if (grid[ny][nx].type === PLAYER) {
                            // Hit player
                            if (equippedWeapon !== 'fist') {
                                killCreep(x, y);
                            } else if (player.shield) {
                                player.shield = false;
                                updateShieldUI();
                                killCreep(x, y);
                            } else {
                                gameOver();
                            }
                            moved = true;
                            break;
                        }
                    }
                }
                if(!moved) cell.scanned = true;
            }
        }
    }
}

function gameOver() {
    if (gameState !== 'PLAYING') return;
    gameState = 'GAMEOVER';
    player.isAlive = false;
    GAMEOVER_SCREEN.classList.remove('hidden');
    FINAL_SCORE.innerText = score;
    shakeAmount = 30; // Massive shake
    SoundManager.sfxDeath();
    SoundManager.stopBG();
    saveData();
}

function gameLoop() {
    if (gameState === 'PLAYING') {
        tickCounter++;
        if (tickCounter >= TICK_RATE) {
             updatePhysics();
             tickCounter = 0;
        }
        
        // Smooth player movement interpolation
        let targetX = player.x * TILE_SIZE;
        let targetY = player.y * TILE_SIZE;
        let dx = targetX - player.renderX;
        let dy = targetY - player.renderY;
        if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
            player.renderX += dx * 0.3;
            player.renderY += dy * 0.3;
            player.walkTimer += 0.4;
            player.moving = true;
        } else {
            player.renderX = targetX;
            player.renderY = targetY;
            player.moving = false;
        }
        
        for (let i = particles.length - 1; i >= 0; i--) {
            let p = particles[i];
            p.x += p.vx;
            p.y += p.vy;
            p.life -= 0.05;
            if (p.life <= 0) particles.splice(i, 1);
        }
        
        for (let i = popups.length - 1; i >= 0; i--) {
            let p = popups[i];
            p.y += p.vy;
            p.life -= 0.03;
            if (p.life <= 0) popups.splice(i, 1);
        }
        
        if (shakeAmount > 0) shakeAmount *= 0.9;
        if (shakeAmount < 0.5) shakeAmount = 0;
    }
    
    draw();
    requestAnimationFrame(gameLoop);
}

function draw() {
    targetCameraY = (player.y * TILE_SIZE) - (canvas.height / 2) + (TILE_SIZE / 2);
    if (targetCameraY < 0) targetCameraY = 0;
    
    cameraY += (targetCameraY - cameraY) * 0.1;
    
    ctx.clearRect(0, 0, canvas.width, canvas.height); 
    
    ctx.save();
    
    let sx = (Math.random() - 0.5) * shakeAmount;
    let sy = (Math.random() - 0.5) * shakeAmount;
    ctx.translate(sx, -Math.round(cameraY) + sy);
    
    const startRow = Math.max(0, Math.floor(cameraY / TILE_SIZE) - 1);
    const endRow = Math.min(grid.length, startRow + ROWS + 2);
    
    for (let y = startRow; y < endRow; y++) {
        for (let x = 0; x < COLS; x++) {
            const cell = grid[y][x];
            if (!cell || cell.type === EMPTY || cell.type === PLAYER) continue;
            
            const px = Math.round(x * TILE_SIZE);
            const py = Math.round(y * TILE_SIZE);
            const img = ASSETS[cell.type];
            
            if (img && img.complete) {
                ctx.drawImage(img, px, py, TILE_SIZE, TILE_SIZE);
            }
        }
    }
    
    // Draw the procedural animated player
    if (player.isAlive && gameState !== 'GAMEOVER') {
        drawPlayerBody(ctx, player.renderX, player.renderY, TILE_SIZE, player.walkTimer, player.moving, player.direction, player.shield);
    }
    
    for (let p of particles) {
        ctx.globalAlpha = p.life;
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x, p.y, p.size, p.size);
    }
    ctx.globalAlpha = 1.0;
    
    ctx.font = '700 20px Outfit';
    ctx.textAlign = 'center';
    for (let p of popups) {
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        ctx.shadowColor = 'rgba(0,0,0,0.8)';
        ctx.shadowBlur = 4;
        ctx.fillText(p.text, p.x, p.y);
    }
    ctx.globalAlpha = 1.0;
    ctx.shadowBlur = 0;
    
    ctx.restore();
}

function drawPlayerBody(ctx, px, py, size, time, isMoving,  direction = 1, hasShield = false) {
    ctx.save();
    // Center of the player block
    let cx = px + size / 2;
    let cy = py + size / 2;
    
    ctx.translate(cx, cy);
    if (direction < 0) ctx.scale(-1, 1);
    
    // Smooth breathing or bobbing when walking
    let bob = isMoving ? Math.abs(Math.sin(time)) * 4 : Math.sin(Date.now()*0.005) * 1;
    ctx.translate(0, -bob);
    
    // Walk Cycle Angles
    let legSwing = isMoving ? Math.sin(time) * 30 : 0; // degrees
    let armSwing = isMoving ? Math.sin(time + Math.PI) * 30 : 0;
    
    let rad = Math.PI/180;
    
    // Background Arm (Left Arm)
    ctx.save();
    ctx.translate(0, -2);
    ctx.rotate((armSwing) * rad);
    ctx.fillStyle = "#1e3a8a"; // dark blue sleeve
    ctx.fillRect(-3, 0, 6, 12);
    ctx.fillStyle = "#fcd34d"; // hand
    ctx.beginPath(); ctx.arc(0, 14, 3, 0, Math.PI*2); ctx.fill();
    ctx.restore();
    
    // Background Leg (Left Leg)
    ctx.save();
    ctx.translate(-3, 8);
    ctx.rotate((legSwing) * rad);
    ctx.fillStyle = "#1e3a8a";
    ctx.fillRect(-3, 0, 6, 12);
    ctx.fillStyle = "#451a03"; // boot
    ctx.fillRect(-5, 10, 8, 4);
    ctx.restore();

    // Torso
    ctx.fillStyle = "#2563eb";
    ctx.fillRect(-10, -8, 20, 18);
    // Belt
    ctx.fillStyle = "#111";
    ctx.fillRect(-10, 8, 20, 3);
    ctx.fillStyle = "#fef08a"; // buckle
    ctx.fillRect(-3, 7, 6, 5);
    
    // Head with Helmet
    ctx.save();
    ctx.translate(0, -10);
    // face
    ctx.fillStyle = "#fcd34d";
    ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI*2); ctx.fill();
    // eye
    ctx.fillStyle = "#111";
    ctx.beginPath(); ctx.arc(4, -1, 1.5, 0, Math.PI*2); ctx.fill();
    // helmet dome
    ctx.fillStyle = "#f59e0b";
    ctx.beginPath(); ctx.arc(0, -2, 9, Math.PI, 0); ctx.fill();
    // helmet brim
    ctx.fillStyle = "#d97706";
    ctx.fillRect(-12, -4, 24, 3);
    // light
    ctx.fillStyle = "#333";
    ctx.fillRect(8, -8, 4, 6);
    ctx.fillStyle = "#fef08a";
    ctx.beginPath(); ctx.arc(12, -6, 2, 0, Math.PI*2); ctx.fill();
    ctx.restore();
    
    // Foreground Leg (Right Leg)
    ctx.save();
    ctx.translate(3, 8);
    ctx.rotate((-legSwing) * rad);
    ctx.fillStyle = "#1e3a8a";
    ctx.fillRect(-3, 0, 6, 12);
    ctx.fillStyle = "#451a03"; 
    ctx.fillRect(-2, 10, 8, 4);
    ctx.restore();
    
    // Foreground Arm (Right Arm holding Weapon)
    ctx.save();
    ctx.translate(2, -2);
    // If we have a weapon, we angle the arm forward!
    let activeArmAngle = (equippedWeapon !== 'fist') ? -45 : -armSwing; 
    ctx.rotate(activeArmAngle * rad);
    ctx.fillStyle = "#1e3a8a";
    ctx.fillRect(-3, 0, 6, 12);
    ctx.fillStyle = "#fcd34d"; 
    ctx.beginPath(); ctx.arc(0, 14, 3, 0, Math.PI*2); ctx.fill();
    
    // Draw Weapon attached to hand
    if (ASSETS[equippedWeapon] && ASSETS[equippedWeapon].complete) {
        ctx.translate(0, 14); // Move to hand
        // Adjust angle so weapon points forward
        ctx.rotate(45 * rad); 
        // Draw the SVG
        ctx.drawImage(ASSETS[equippedWeapon], -8, -24, 24, 24);
    }
    ctx.restore();
    
    ctx.restore();
    
    // Shield overlay
    if (hasShield) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, size * 0.6, 0, Math.PI*2);
        ctx.fillStyle = 'rgba(59, 130, 246, 0.3)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(147, 197, 253, 0.8)';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
    }
}

init();
