/* Kart Rush — corrida 3D com fallback pseudo-3D e tela dividida */
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const canvas3D = document.getElementById('game3dCanvas');
let renderer3D = null;
let scene3D = null;
let cameras3D = [];
let trackCurve3D = null;
let worldGroup3D = null;
let threeReady = false;
let itemBoxMeshes3D = [];
let bananaMeshes3D = [];
let shellMeshes3D = [];

function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    if (renderer3D) renderer3D.setSize(window.innerWidth, window.innerHeight, false);
}
window.addEventListener('resize', resize);
resize();
window.addEventListener('blur', () => { keys = {}; });


const P1_COLOR = '#00ccff';
const P2_COLOR = '#ff00aa';
const MAX_GEAR = 4;
const GEAR_TOP = [0, 1.8, 3.2, 4.6, 6.0];
const GEAR_ACCEL = [0, 0.12, 0.10, 0.08, 0.06];
const ITEM_ICON = {
    banana: '🍌', rocket: '🚀', shell: '🐢', oil: '🛢️',
    bolt: '⚡', mushroom: '🍄', star: '⭐', bomb: '💣', none: '—'
};

// Catálogo de carros (stats relativas)
const CARS = {
    classic: { name: 'Clássico', cost: 0, accel: 1.0, top: 1.0, handle: 1.0 },
    speedy:  { name: 'Veloz',    cost: 0, accel: 0.9, top: 1.15, handle: 0.9 },
    tank:    { name: 'Tanque',   cost: 150, accel: 0.75, top: 0.95, handle: 1.2 },
    drift:   { name: 'Drift',    cost: 200, accel: 1.05, top: 1.0, handle: 1.25 },
    bolt:    { name: 'Raio',     cost: 300, accel: 1.2, top: 1.1, handle: 0.85 },
    shadow:  { name: 'Sombra',   cost: 400, accel: 1.1, top: 1.2, handle: 1.05 }
};

const MAPS = {
    circuit: {
        name: 'Circuito Clássico',
        sky: ['#0a0a2e', '#1a1040'],
        grass: ['#1f7a1f', '#196619'],
        road: ['#444450', '#3a3a48'],
        rumble: ['#ee2222', '#ffffff'],
        curveScale: 1.0
    },
    desert: {
        name: 'Deserto Seco',
        sky: ['#3a2010', '#c4a35a'],
        grass: ['#c2a15a', '#a88b3f'],
        road: ['#8b7355', '#7a6548'],
        rumble: ['#d4a017', '#fff0c0'],
        curveScale: 0.85
    },
    snow: {
        name: 'Pista de Gelo',
        sky: ['#c8d8f0', '#e8f0ff'],
        grass: ['#d0e0f0', '#b8cce0'],
        road: ['#e8eef8', '#d0d8e8'],
        rumble: ['#3366cc', '#ffffff'],
        curveScale: 1.15,
        slip: 1.25
    },
    night: {
        name: 'Cidade Noturna',
        sky: ['#050510', '#1a1030'],
        grass: ['#0a2010', '#081808'],
        road: ['#2a2a38', '#222230'],
        rumble: ['#00ccff', '#ff00aa'],
        curveScale: 1.0
    },
    volcano: {
        name: 'Vulcão',
        sky: ['#1a0500', '#4a1500'],
        grass: ['#3a1510', '#2a1008'],
        road: ['#3a3030', '#2a2020'],
        rumble: ['#ff4400', '#ffaa00'],
        curveScale: 1.2
    },
    alpine: {
        name: 'Alpes',
        sky: ['#6a90c8', '#d8e8ff'],
        grass: ['#3d6b3a', '#2f5530'],
        road: ['#5a5a68', '#484858'],
        rumble: ['#ffffff', '#cc2222'],
        curveScale: 1.55,
        hills: 1.8
    },
    canyon: {
        name: 'Cânion',
        sky: ['#c45a20', '#f0c080'],
        grass: ['#8a5a30', '#6e4624'],
        road: ['#6a5040', '#584030'],
        rumble: ['#ff8800', '#ffffff'],
        curveScale: 1.7,
        hills: 2.2
    },
    storm: {
        name: 'Tempestade',
        sky: ['#0a1020', '#1a2848'],
        grass: ['#142018', '#0e1812'],
        road: ['#2a3040', '#1e2434'],
        rumble: ['#4488ff', '#ffee00'],
        curveScale: 1.9,
        hills: 2.5,
        slip: 1.15
    }
};


// Pista: segmentos com curva (estilo OutRun / MK)
const SEG_LEN = 200;
const TRACK_SEGS = 400;
let segments = [];

let players = [];
let bananas = [];
let shells = [];
let itemBoxes = [];
let totalLaps = 3;
let isTest = false;
let gameRunning = false;
let countdownActive = false;
let keys = {};
let raceStartTime = 0;
let matchSubmitted = false;
let p1Name = 'P1';
let p2Name = 'P2';

let roomCfg = {
    laps: 3,
    speedClass: 100,
    items: true,
    gearsManual: true,
    collision: true,
    test: false,
    map: 'circuit',
    carP1: 'classic',
    carP2: 'classic',
    colorP1: '#00ccff',
    colorP2: '#ff00aa',
    wheelColorP1: '#202434',
    wheelColorP2: '#202434',
    nitroColorP1: '#00ccff',
    nitroColorP2: '#ff00aa',
    vehicleMode: 'car'
};

const lobbyScreen = document.getElementById('lobbyScreen');
const countdownEl = document.getElementById('countdown');
const countNum = document.getElementById('countNum');
const gameOverEl = document.getElementById('gameOver');
const hud = document.getElementById('hud');
const lobbyError = document.getElementById('lobbyError');
const selP1 = document.getElementById('selP1');
const selP2 = document.getElementById('selP2');
const nameP1 = document.getElementById('nameP1');
const nameP2 = document.getElementById('nameP2');

document.addEventListener('keydown', (e) => {
    if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' ','Shift','Control'].includes(e.key)) e.preventDefault();
    const wasDown = !!keys[e.code];
    keys[e.code] = true;
    // Marcha / item no pressionamento (edge)
    if (gameRunning && !countdownActive && !wasDown) {
        if (e.code === 'KeyF') shiftGear(0, 1);
        if (e.code === 'KeyQ') shiftGear(0, -1);
        if (e.code === 'KeyM') shiftGear(1, 1);
        if (e.code === 'KeyN') shiftGear(1, -1);
        if (e.code === 'KeyE') useItem(0);
        if (e.code === 'ShiftRight' || e.code === 'ShiftLeft') useItem(1);
    }
});
document.addEventListener('keyup', (e) => {
    keys[e.code] = false;
});
window.addEventListener('blur', () => { keys = {}; });

/* ---- Gamepad (joystick) ----
 * Pad 0 = Jogador 1, Pad 1 = Jogador 2
 * Eixo 0: direção | Botão 0/RT: acelerar | Botão 1/LT: frear
 * Botão 2 (X/Square): item | Botão 5/RB: drift | Botão 4/LB: marcha+
 */

/* Clone PS: face buttons são NÚMEROS 1–4 (no lugar de □ × ○ △)
 * R2 → acelerar | L2 → frear
 * Nº 1 → item | Nº 2 → acelerar (alt) | Nº 3 → frear (alt) | Nº 4 → marcha ↑
 * R1/L1 → drift | Select/Start → marcha ↓ | stick/D-pad → direção
 */

/* Controles gamepad
 * R2 (botão 7) = acelerar | L2 (botão 6) = frear
 * Nº 1 (índice 0) = item | Nº 4 (índice 3) = marcha ↑
 * R1/L1 = drift | analógico / D-pad = direção
 */
function btnPressed(gp, i) {
    const b = gp.buttons && gp.buttons[i];
    if (!b) return false;
    return !!(b.pressed || (typeof b.value === 'number' && b.value > 0.45));
}
function btnValue(gp, i) {
    const b = gp.buttons && gp.buttons[i];
    if (!b) return 0;
    if (typeof b.value === 'number') return b.value;
    return b.pressed ? 1 : 0;
}

const padIgnoreUntilRelease = [{}, {}];

function readPad(index) {
    try {
        const pads = navigator.getGamepads ? navigator.getGamepads() : [];
        const gp = pads[index];
        if (!gp || !gp.connected) return null;
        const dead = 0.28;
        const ign = padIgnoreUntilRelease[index] || {};

        function live(i) {
            if (ign[i]) {
                if (!btnPressed(gp, i) && btnValue(gp, i) < 0.2) delete ign[i];
                else return false;
            }
            return btnPressed(gp, i);
        }
        function liveVal(i) {
            if (ign[i]) {
                if (btnValue(gp, i) < 0.2) delete ign[i];
                else return 0;
            }
            return btnValue(gp, i);
        }

        // Direção
        let axisX = Number(gp.axes[0]) || 0;
        if (Math.abs(axisX) < dead) axisX = 0;
        if (live(14) || live(12)) axisX = -1;
        if (live(15) || live(13)) axisX = 1;

        // Acelerar: R2 (7) — principal. Fallback: botão 2 (índice 1)
        let accel = liveVal(7) > 0.12 || live(7) || live(1);
        // Frear: L2 (6). Fallback: botão 3 (índice 2)
        let brake = liveVal(6) > 0.12 || live(6) || live(2);

        // Item: botão 1 | Marcha: botão 4
        const item = live(0);
        const gearUp = live(3);
        const gearDown = live(8) || live(9);
        // Drift: R1 / L1
        const drift = live(5) || live(4);

        return { axisX, accel, brake, item, drift, gearUp, gearDown };
    } catch (err) {
        return null;
    }
}

let padItemLatch = [false, false];
let padGearLatch = [false, false];

function pollGamepads() {
    if (!gameRunning || countdownActive) return;
    for (let i = 0; i < 2; i++) {
        const pad = readPad(i);
        if (!pad) continue;
        if (pad.item && !padItemLatch[i]) useItem(i);
        padItemLatch[i] = !!pad.item;
        if (pad.gearUp && !padGearLatch[i]) shiftGear(i, 1);
        if (pad.gearDown && !padGearLatch[i]) shiftGear(i, -1);
        padGearLatch[i] = !!(pad.gearUp || pad.gearDown);
    }
}

window.addEventListener('gamepadconnected', (e) => {
    console.log('[Kart Rush] Gamepad conectado:', e.gamepad.id, 'idx', e.gamepad.index);
    const ign = {};
    (e.gamepad.buttons || []).forEach((b, i) => {
        if (b && (b.pressed || (b.value || 0) > 0.25)) ign[i] = true;
    });
    if (e.gamepad.index < 2) padIgnoreUntilRelease[e.gamepad.index] = ign;
});
window.addEventListener('gamepaddisconnected', (e) => {
    if (e.gamepad.index < 2) padIgnoreUntilRelease[e.gamepad.index] = {};
});




// Lobby selects

let garageState = { coins: 0, unlocked: Object.keys(CARS), guest: true };

function fillCarSelects() {
    const testOn = document.getElementById('cfgTest') && document.getElementById('cfgTest').value === 'on';
    const unlocked = testOn ? Object.keys(CARS) : (garageState.unlocked || ['classic', 'speedy']);
    ['carP1', 'carP2'].forEach(id => {
        const sel = document.getElementById(id);
        if (!sel) return;
        const cur = sel.value;
        sel.innerHTML = '';
        unlocked.forEach(cid => {
            const c = CARS[cid];
            if (!c) return;
            const o = document.createElement('option');
            o.value = cid;
            o.textContent = c.name + ' (A' + c.accel + ' V' + c.top + ' H' + c.handle + ')';
            sel.appendChild(o);
        });
        if (cur && unlocked.includes(cur)) sel.value = cur;
    });
}

function renderGarage() {
    const el = document.getElementById('garageList');
    const coinsEl = document.getElementById('coinsVal');
    if (coinsEl) coinsEl.textContent = garageState.guest ? '∞ (convidado/teste)' : garageState.coins;
    if (!el) return;
    const testOn = document.getElementById('cfgTest') && document.getElementById('cfgTest').value === 'on';
    el.innerHTML = '';
    Object.keys(CARS).forEach(cid => {
        const c = CARS[cid];
        const owned = testOn || garageState.guest || (garageState.unlocked || []).includes(cid);
        const card = document.createElement('div');
        card.className = 'garage-card' + (owned ? ' owned' : '');
        card.innerHTML = '<b>' + c.name + '</b><div class="stat">Acel ' + c.accel + ' · Topo ' + c.top + ' · Curva ' + c.handle +
            '</div><div class="stat">' + (c.cost ? (c.cost + ' 💰') : 'Grátis') + '</div>';
        const btn = document.createElement('button');
        if (owned) {
            btn.textContent = 'Possui';
            btn.disabled = true;
        } else {
            btn.textContent = 'Comprar';
            btn.onclick = () => unlockCar(cid);
        }
        card.appendChild(btn);
        el.appendChild(card);
    });
    fillCarSelects();
}

function loadGarage() {
    fetch('/api/garage').then(r => r.json()).then(data => {
        garageState = {
            coins: data.coins || 0,
            unlocked: data.unlocked || ['classic', 'speedy'],
            guest: !!data.guest
        };
        renderGarage();
    }).catch(() => renderGarage());
}

function unlockCar(carId) {
    const testOn = document.getElementById('cfgTest') && document.getElementById('cfgTest').value === 'on';
    if (testOn) { renderGarage(); return; }
    fetch('/api/unlock_car', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ car_id: carId })
    }).then(r => r.json()).then(data => {
        if (data.ok) {
            garageState.coins = data.coins;
            garageState.unlocked = data.unlocked;
            renderGarage();
        } else if (data.reason === 'no_coins') {
            lobbyError.style.display = 'block';
            lobbyError.textContent = 'Moedas insuficientes (' + data.coins + ').';
        }
    });
}


// Estado de contas vinculadas APENAS para a partida atual (nunca logado automaticamente)
let matchAccounts = {
    p1: null, // nome da conta autenticada/vinculada ao P1 nesta partida
    p2: null  // nome da conta autenticada/vinculada ao P2 nesta partida
};

function setupMatchAccountUI() {
    if (!lobbyScreen || document.getElementById('matchAccountPanel')) return;
    const panel = document.createElement('div');
    panel.id = 'matchAccountPanel';
    panel.style.cssText = 'margin:12px 0;padding:12px;border-radius:10px;background:rgba(10,18,40,0.85);border:1px solid rgba(0,204,255,0.35);color:#fff;font-size:13px;';
    panel.innerHTML = `
        <div style="font-weight:bold;color:#00ccff;margin-bottom:8px;">🔐 Contas da Partida (Obrigatório para entrar no Ranking)</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
            <div style="padding:8px;border-radius:8px;background:rgba(0,204,255,0.08);border:1px solid rgba(0,204,255,0.25);">
                <div style="font-weight:bold;color:#00ccff;margin-bottom:4px;">Jogador 1</div>
                <div id="p1AccStatus" style="font-size:12px;color:#ffcc66;margin-bottom:6px;">Sem conta (Convidado — fora do ranking)</div>
                <input id="p1AccUser" type="text" placeholder="Usuário P1" style="width:100%;margin-bottom:4px;padding:5px;border-radius:5px;border:1px solid #334;background:#0b1224;color:#fff;">
                <input id="p1AccPass" type="password" placeholder="Senha P1" style="width:100%;margin-bottom:6px;padding:5px;border-radius:5px;border:1px solid #334;background:#0b1224;color:#fff;">
                <div style="display:flex;gap:4px;">
                    <button type="button" id="btnP1UseAcc" style="flex:1;padding:5px;cursor:pointer;background:#00ccff;color:#001;font-weight:bold;border:none;border-radius:5px;">Usar Conta</button>
                    <button type="button" id="btnP1RegAcc" style="flex:1;padding:5px;cursor:pointer;background:#223355;color:#fff;border:1px solid #00ccff;border-radius:5px;">Criar Conta</button>
                    <button type="button" id="btnP1ClearAcc" style="padding:5px 8px;cursor:pointer;background:#331822;color:#ff8899;border:none;border-radius:5px;" title="Sair da conta">✕</button>
                </div>
            </div>
            <div style="padding:8px;border-radius:8px;background:rgba(255,0,170,0.08);border:1px solid rgba(255,0,170,0.25);">
                <div style="font-weight:bold;color:#ff00aa;margin-bottom:4px;">Jogador 2</div>
                <div id="p2AccStatus" style="font-size:12px;color:#ffcc66;margin-bottom:6px;">Sem conta (Convidado — fora do ranking)</div>
                <input id="p2AccUser" type="text" placeholder="Usuário P2" style="width:100%;margin-bottom:4px;padding:5px;border-radius:5px;border:1px solid #334;background:#0b1224;color:#fff;">
                <input id="p2AccPass" type="password" placeholder="Senha P2" style="width:100%;margin-bottom:6px;padding:5px;border-radius:5px;border:1px solid #334;background:#0b1224;color:#fff;">
                <div style="display:flex;gap:4px;">
                    <button type="button" id="btnP2UseAcc" style="flex:1;padding:5px;cursor:pointer;background:#ff00aa;color:#fff;font-weight:bold;border:none;border-radius:5px;">Usar Conta</button>
                    <button type="button" id="btnP2RegAcc" style="flex:1;padding:5px;cursor:pointer;background:#3a1835;color:#fff;border:1px solid #ff00aa;border-radius:5px;">Criar Conta</button>
                    <button type="button" id="btnP2ClearAcc" style="padding:5px 8px;cursor:pointer;background:#331822;color:#ff8899;border:none;border-radius:5px;" title="Sair da conta">✕</button>
                </div>
            </div>
        </div>
    `;
    const startBtn = document.getElementById('btnStartRoom');
    if (startBtn && startBtn.parentNode) {
        startBtn.parentNode.insertBefore(panel, startBtn);
    } else {
        lobbyScreen.appendChild(panel);
    }

    document.getElementById('btnP1UseAcc').addEventListener('click', () => authMatchAccount(0, false));
    document.getElementById('btnP1RegAcc').addEventListener('click', () => authMatchAccount(0, true));
    document.getElementById('btnP1ClearAcc').addEventListener('click', () => clearMatchAccount(0));

    document.getElementById('btnP2UseAcc').addEventListener('click', () => authMatchAccount(1, false));
    document.getElementById('btnP2RegAcc').addEventListener('click', () => authMatchAccount(1, true));
    document.getElementById('btnP2ClearAcc').addEventListener('click', () => clearMatchAccount(1));
}

function updateMatchAccountUI() {
    [0, 1].forEach(idx => {
        const key = idx === 0 ? 'p1' : 'p2';
        const acc = matchAccounts[key];
        const statusEl = document.getElementById(key + 'AccStatus');
        const nameInput = idx === 0 ? nameP1 : nameP2;
        const selInput = idx === 0 ? selP1 : selP2;
        if (statusEl) {
            if (acc) {
                statusEl.textContent = '✅ Conta ativa: ' + acc + ' (Vale Ranking)';
                statusEl.style.color = '#44ff88';
            } else {
                statusEl.textContent = 'Sem conta (Convidado — fora do ranking)';
                statusEl.style.color = '#ffcc66';
            }
        }
        if (acc) {
            if (nameInput) { nameInput.value = acc; nameInput.readOnly = true; }
            if (selInput) { selInput.value = acc; selInput.disabled = true; }
        } else {
            if (nameInput) { nameInput.readOnly = false; }
            if (selInput) { selInput.value = ''; selInput.disabled = false; }
        }
    });
}

function clearMatchAccount(idx) {
    const key = idx === 0 ? 'p1' : 'p2';
    matchAccounts[key] = null;
    const nameInput = idx === 0 ? nameP1 : nameP2;
    if (nameInput) nameInput.value = '';
    updateMatchAccountUI();
}

function authMatchAccount(idx, isRegister) {
    const key = idx === 0 ? 'p1' : 'p2';
    const otherKey = idx === 0 ? 'p2' : 'p1';
    const userEl = document.getElementById(key + 'AccUser');
    const passEl = document.getElementById(key + 'AccPass');
    const username = ((userEl && userEl.value) || '').trim();
    const password = ((passEl && passEl.value) || '').trim();

    if (!username || !password) {
        lobbyError.style.display = 'block';
        lobbyError.textContent = 'Preencha usuário e senha para o Jogador ' + (idx + 1) + '.';
        return;
    }
    if (matchAccounts[otherKey] && matchAccounts[otherKey].toLowerCase() === username.toLowerCase()) {
        lobbyError.style.display = 'block';
        lobbyError.textContent = 'Essa conta já está sendo usada pelo outro jogador nesta partida.';
        return;
    }

    const endpoint = isRegister ? '/api/match_register' : '/api/match_login';
    fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
    }).then(r => r.json()).then(data => {
        if (data.ok) {
            lobbyError.style.display = 'none';
            matchAccounts[key] = data.username || username;
            if (passEl) passEl.value = '';
            loadPlayers();
            updateMatchAccountUI();
        } else {
            lobbyError.style.display = 'block';
            lobbyError.textContent = data.error || (isRegister ? 'Não foi possível criar a conta.' : 'Usuário ou senha inválidos.');
        }
    }).catch(() => {
        lobbyError.style.display = 'block';
        lobbyError.textContent = 'Erro de conexão com o servidor ao autenticar conta.';
    });
}

function loadPlayers() {
    fetch('/api/players').then(r => r.json()).then(data => {
        [selP1, selP2].forEach((sel, idx) => {
            if (!sel) return;
            const acc = idx === 0 ? matchAccounts.p1 : matchAccounts.p2;
            sel.innerHTML = '<option value="">— jogar sem conta (convidado) —</option>';
            (data.players || []).forEach(u => {
                const o = document.createElement('option');
                o.value = u;
                o.textContent = u;
                sel.appendChild(o);
            });
            sel.value = acc || '';
        });
    }).catch(() => {});
}

// Garante que nenhuma conta venha preenchida/logada automaticamente ao abrir
if (nameP1) nameP1.value = '';
if (nameP2) nameP2.value = '';
setupMatchAccountUI();
updateMatchAccountUI();
loadPlayers();
loadGarage();
if (document.getElementById("cfgTest")) document.getElementById("cfgTest").addEventListener("change", renderGarage);

if (selP1) {
    selP1.addEventListener('change', () => {
        if (selP1.value) {
            const uEl = document.getElementById('p1AccUser');
            if (uEl) uEl.value = selP1.value;
            selP1.value = matchAccounts.p1 || '';
            lobbyError.style.display = 'block';
            lobbyError.textContent = 'Digite a senha de ' + (uEl ? uEl.value : 'conta') + ' e clique em "Usar Conta" para vincular ao Jogador 1.';
        }
    });
}
if (selP2) {
    selP2.addEventListener('change', () => {
        if (selP2.value) {
            const uEl = document.getElementById('p2AccUser');
            if (uEl) uEl.value = selP2.value;
            selP2.value = matchAccounts.p2 || '';
            lobbyError.style.display = 'block';
            lobbyError.textContent = 'Digite a senha de ' + (uEl ? uEl.value : 'conta') + ' e clique em "Usar Conta" para vincular ao Jogador 2.';
        }
    });
}

function resolveNames() {
    const a = (matchAccounts.p1 || (nameP1 && nameP1.value) || '').trim() || 'Jogador 1';
    const b = (matchAccounts.p2 || (nameP2 && nameP2.value) || '').trim() || 'Jogador 2';
    if (a.toLowerCase() === b.toLowerCase()) {
        lobbyError.style.display = 'block';
        lobbyError.textContent = 'Os dois jogadores precisam de nomes diferentes.';
        return null;
    }
    lobbyError.style.display = 'none';
    return [a.slice(0, 16), b.slice(0, 16)];
}

// Config da sala


function readRoomConfig() {
    const laps = parseInt(document.getElementById('cfgLaps').value, 10);
    roomCfg.laps = Math.max(1, Math.min(15, isNaN(laps) ? 3 : laps));
    roomCfg.speedClass = parseInt(document.getElementById('cfgSpeed').value, 10) || 100;
    roomCfg.items = document.getElementById('cfgItems').value === 'on';
    roomCfg.gearsManual = document.getElementById('cfgGears').value === 'on';
    roomCfg.collision = document.getElementById('cfgCollision').value === 'on';
    roomCfg.test = document.getElementById('cfgTest').value === 'on';
    roomCfg.map = document.getElementById('cfgMap').value || 'circuit';
    roomCfg.carP1 = document.getElementById('carP1').value || 'classic';
    roomCfg.carP2 = document.getElementById('carP2').value || 'classic';
    roomCfg.colorP1 = document.getElementById('colorP1').value || '#00ccff';
    roomCfg.colorP2 = document.getElementById('colorP2').value || '#ff00aa';
    roomCfg.wheelColorP1 = document.getElementById('wheelColorP1').value || '#202434';
    roomCfg.wheelColorP2 = document.getElementById('wheelColorP2').value || '#202434';
    roomCfg.nitroColorP1 = document.getElementById('nitroColorP1').value || roomCfg.colorP1;
    roomCfg.nitroColorP2 = document.getElementById('nitroColorP2').value || roomCfg.colorP2;
    const veh = document.getElementById('cfgVehicle');
    roomCfg.vehicleMode = veh ? veh.value : 'car';
}

function applyPreset(laps, test) {
    document.getElementById('cfgLaps').value = laps;
    document.getElementById('cfgTest').value = test ? 'on' : 'off';
    if (test) {
        document.getElementById('cfgSpeed').value = '100';
        document.getElementById('cfgItems').value = 'on';
    }
}

document.getElementById('btnStartRoom').addEventListener('click', () => beginFromRoom());
document.getElementById('btnPreset3').addEventListener('click', () => applyPreset(3, false));
document.getElementById('btnPreset5').addEventListener('click', () => applyPreset(5, false));
document.getElementById('btnPresetTest').addEventListener('click', () => applyPreset(1, true));
document.getElementById('btnRestart').addEventListener('click', () => {
    if (countdownTimer) clearInterval(countdownTimer);
    gameRunning = false;
    countdownActive = false;
    gameOverEl.classList.add('hidden');
    countdownEl.classList.add('hidden');
    hud.classList.remove('visible-hud');
    hud.classList.add('hidden-hud');
    // Desvincula as contas ao encerrar a partida para exigir uso explícito na próxima
    matchAccounts.p1 = null;
    matchAccounts.p2 = null;
    if (nameP1) nameP1.value = '';
    if (nameP2) nameP2.value = '';
    updateMatchAccountUI();
    lobbyScreen.classList.remove('hidden');
    loadPlayers();
    loadGarage();
});

function beginFromRoom() {
    const names = resolveNames();
    if (!names) return;
    readRoomConfig();
    p1Name = names[0];
    p2Name = names[1];
    totalLaps = roomCfg.laps;
    isTest = roomCfg.test;
    lobbyScreen.classList.add('hidden');
    startRace();
}

function buildTrack() {
    segments = [];
    const map = MAPS[roomCfg.map] || MAPS.circuit;
    const cs = (map.curveScale || 1);
    const hillMul = map.hills || 1;

    // Circuitos estilo F1: waypoints em loop FECHADO simples (nunca se cruzam).
    // Coordenadas relativas; o traçado passa pelos pontos na ordem e fecha.
    const LAYOUTS = {
        // retângulo alongado + chicanes (tipo Interlagos / Barcelona simplificado)
        circuit: [
            [0.00, 0.00], [0.22, 0.02], [0.40, 0.00], [0.55, 0.08],
            [0.70, 0.02], [0.88, 0.10], [1.00, 0.28], [0.95, 0.48],
            [0.80, 0.58], [0.62, 0.52], [0.48, 0.62], [0.32, 0.55],
            [0.18, 0.68], [0.05, 0.55], [0.00, 0.35], [0.02, 0.15]
        ],
        // deserto: oval longo com hairpin
        desert: [
            [0.00, 0.20], [0.25, 0.05], [0.55, 0.00], [0.85, 0.10],
            [1.00, 0.35], [0.90, 0.60], [0.65, 0.70], [0.40, 0.65],
            [0.20, 0.75], [0.00, 0.55], [0.05, 0.35]
        ],
        // gelo: mais curvas fechadas, ainda sem cruzar
        snow: [
            [0.05, 0.10], [0.30, 0.00], [0.55, 0.08], [0.75, 0.00],
            [0.95, 0.15], [1.00, 0.40], [0.85, 0.55], [0.70, 0.45],
            [0.55, 0.60], [0.40, 0.48], [0.25, 0.65], [0.08, 0.55],
            [0.00, 0.30]
        ],
        // cidade noturna: retângulo com esses
        night: [
            [0.00, 0.00], [0.35, 0.00], [0.55, 0.12], [0.80, 0.05],
            [1.00, 0.20], [0.95, 0.45], [0.75, 0.55], [0.55, 0.45],
            [0.40, 0.60], [0.20, 0.50], [0.00, 0.55], [0.05, 0.25]
        ],
        // vulcão: forma de rim com reentrância suave
        volcano: [
            [0.10, 0.00], [0.40, 0.05], [0.70, 0.00], [0.95, 0.20],
            [1.00, 0.50], [0.80, 0.70], [0.55, 0.60], [0.35, 0.75],
            [0.10, 0.65], [0.00, 0.35], [0.05, 0.15]
        ],
        // alpes: circuito montanhoso alongado
        alpine: [
            [0.00, 0.25], [0.15, 0.05], [0.40, 0.00], [0.60, 0.12],
            [0.80, 0.02], [1.00, 0.18], [0.95, 0.40], [0.85, 0.55],
            [0.70, 0.45], [0.55, 0.65], [0.35, 0.55], [0.20, 0.70],
            [0.05, 0.55], [0.00, 0.40]
        ],
        // cânion: S-largo sem cruzamento (forma de feijão)
        canyon: [
            [0.00, 0.35], [0.15, 0.10], [0.40, 0.00], [0.65, 0.08],
            [0.90, 0.00], [1.00, 0.25], [0.90, 0.50], [0.70, 0.60],
            [0.50, 0.50], [0.30, 0.70], [0.10, 0.60], [0.00, 0.45]
        ],
        // tempestade: circuito técnico denso
        storm: [
            [0.05, 0.05], [0.25, 0.00], [0.45, 0.10], [0.65, 0.00],
            [0.85, 0.08], [1.00, 0.25], [0.92, 0.45], [0.78, 0.55],
            [0.60, 0.45], [0.48, 0.60], [0.32, 0.50], [0.18, 0.65],
            [0.00, 0.50], [0.00, 0.25]
        ]
    };

    const key = roomCfg.map in LAYOUTS ? roomCfg.map : 'circuit';
    let pts = LAYOUTS[key].map(p => ({ x: p[0], z: p[1] }));

    // Catmull-Rom fechado em 2D → pontos densos ao longo do circuito
    function catmull(p0, p1, p2, p3, t) {
        const t2 = t * t, t3 = t2 * t;
        return {
            x: 0.5 * ((2 * p1.x) + (-p0.x + p2.x) * t + (2*p0.x - 5*p1.x + 4*p2.x - p3.x) * t2 + (-p0.x + 3*p1.x - 3*p2.x + p3.x) * t3),
            z: 0.5 * ((2 * p1.z) + (-p0.z + p2.z) * t + (2*p0.z - 5*p1.z + 4*p2.z - p3.z) * t2 + (-p0.z + 3*p1.z - 3*p2.z + p3.z) * t3)
        };
    }
    const n = pts.length;
    const dense = [];
    const stepsPer = Math.max(8, Math.ceil(TRACK_SEGS / n));
    for (let i = 0; i < n; i++) {
        const p0 = pts[(i - 1 + n) % n];
        const p1 = pts[i];
        const p2 = pts[(i + 1) % n];
        const p3 = pts[(i + 2) % n];
        for (let s = 0; s < stepsPer; s++) {
            dense.push(catmull(p0, p1, p2, p3, s / stepsPer));
        }
    }
    // reamostra para exatamente TRACK_SEGS pontos por comprimento de arco
    const lengths = [0];
    for (let i = 1; i < dense.length; i++) {
        const dx = dense[i].x - dense[i - 1].x;
        const dz = dense[i].z - dense[i - 1].z;
        lengths.push(lengths[i - 1] + Math.hypot(dx, dz));
    }
    const totalLen = lengths[lengths.length - 1] || 1;
    const path = [];
    for (let i = 0; i < TRACK_SEGS; i++) {
        const target = (i / TRACK_SEGS) * totalLen;
        let j = 1;
        while (j < lengths.length - 1 && lengths[j] < target) j++;
        const a = lengths[j - 1], b = lengths[j];
        const u = b > a ? (target - a) / (b - a) : 0;
        path.push({
            x: dense[j - 1].x + (dense[j].x - dense[j - 1].x) * u,
            z: dense[j - 1].z + (dense[j].z - dense[j - 1].z) * u
        });
    }

    // centraliza e normaliza
    let cx = 0, cz = 0;
    path.forEach(p => { cx += p.x; cz += p.z; });
    cx /= path.length; cz /= path.length;
    let maxR = 0.001;
    path.forEach(p => {
        p.x -= cx; p.z -= cz;
        maxR = Math.max(maxR, Math.hypot(p.x, p.z));
    });
    path.forEach(p => { p.x /= maxR; p.z /= maxR; });

    // ângulos e curvatura a partir do caminho (sem auto-cruzamento)
    const angles = [];
    for (let i = 0; i < TRACK_SEGS; i++) {
        const a = path[i];
        const b = path[(i + 1) % TRACK_SEGS];
        angles.push(Math.atan2(b.x - a.x, b.z - a.z));
    }
    for (let i = 0; i < TRACK_SEGS; i++) {
        let dAng = angles[i] - angles[(i - 1 + TRACK_SEGS) % TRACK_SEGS];
        while (dAng > Math.PI) dAng -= Math.PI * 2;
        while (dAng < -Math.PI) dAng += Math.PI * 2;
        // curva suave limitada
        let curve = dAng * 2.2 * cs;
        curve = Math.max(-2.4, Math.min(2.4, curve));
        const t = i / TRACK_SEGS;
        let y = Math.sin(t * Math.PI * 2) * 6 * hillMul + Math.sin(t * Math.PI * 4) * 3 * hillMul;
        if (roomCfg.vehicleMode === 'moto') {
            y += Math.sin(t * Math.PI * 6) * 10 * hillMul;
            if ((i % 55) > 48) y += 18 * hillMul;
        }
        segments.push({
            index: i,
            curve,
            y,
            pathX: path[i].x,
            pathZ: path[i].z,
            pathAng: angles[i],
            sprites: []
        });
    }

    itemBoxes = [];
    for (let n = 0; n < 12; n++) {
        const seg = Math.floor((n + 0.5) * (TRACK_SEGS / 12)) % TRACK_SEGS;
        itemBoxes.push({
            seg, offset: (n % 2 === 0 ? -0.35 : 0.35),
            active: true, respawn: 0
        });
    }
}

function trackLen() { return TRACK_SEGS * SEG_LEN; }

function shiftGear(idx, dir) {
    const p = players[idx];
    if (!p || p.finished) return;
    const next = p.gear + dir;
    if (next < 1 || next > MAX_GEAR) return;
    // Subir marcha cedo demais só reduz um pouco a velocidade, mas permite a troca
    if (dir > 0 && p.speed < GEAR_TOP[p.gear] * 0.35 && p.gear >= 1) {
        p.speed *= 0.9;
    }
    p.gear = next;
    if (p.speed > GEAR_TOP[p.gear] * 1.05) p.speed = GEAR_TOP[p.gear] * 0.98;
}

function useItem(idx) {
    const p = players[idx];
    if (!p || !p.item || p.finished || p.stunned > 0) return;
    if (!roomCfg.items) return;
    const item = p.item;
    p.item = null;
    if (item === 'banana') {
        bananas.push({ z: p.z - 40, x: p.x, life: 600, type: 'banana' });
    } else if (item === 'oil') {
        bananas.push({ z: p.z - 35, x: p.x, life: 700, type: 'oil' });
    } else if (item === 'rocket' || item === 'mushroom') {
        p.boost = item === 'rocket' ? 90 : 55;
        p.speed = GEAR_TOP[MAX_GEAR] * (item === 'rocket' ? 1.25 : 1.1) * ((p.car && p.car.top) || 1);
    } else if (item === 'star') {
        p.invincible = 180;
        p.boost = 60;
    } else if (item === 'bolt') {
        const rival = players[1 - idx];
        if (rival && !rival.finished && rival.invincible <= 0) {
            rival.stunned = 55;
            rival.speed *= 0.2;
        }
    } else if (item === 'bomb') {
        const rival = players[1 - idx];
        shells.push({
            z: p.z + 20, x: p.x, target: rival ? rival.id : -1,
            spd: 5, life: 150, owner: p.id, type: 'bomb'
        });
    } else if (item === 'shell') {
        const rival = players[1 - idx];
        shells.push({
            z: p.z + 30, x: p.x,
            target: rival ? rival.id : -1,
            spd: 8, life: 200, owner: p.id, type: 'shell'
        });
    }
}

function loop() {
    if (!gameRunning) return;
    update();
    draw();
    requestAnimationFrame(loop);
}

function update() {
    const len = trackLen();
    pollGamepads();

    players.forEach((p, idx) => {
        if (p.finished) return;
        if (p.stunned > 0) { p.stunned--; p.speed *= 0.92; return; }

        let accel = false, brake = false, left = false, right = false, driftBtn = false;

        // Teclado
        if (idx === 0) {
            accel = !!keys['KeyW'];
            brake = !!keys['KeyS'];
            left = !!keys['KeyA'];
            right = !!keys['KeyD'];
            driftBtn = !!keys['Space'];
        } else {
            accel = !!keys['ArrowUp'];
            brake = !!keys['ArrowDown'];
            left = !!keys['ArrowLeft'];
            right = !!keys['ArrowRight'];
            driftBtn = !!(keys['ControlLeft'] || keys['ControlRight']);
        }

        // Gamepad (pad 0 = P1, pad 1 = P2)
        const pad = readPad(idx);
        if (pad) {
            if (pad.accel) accel = true;
            if (pad.brake) brake = true;
            if (pad.axisX < -0.28) { left = true; right = false; }
            if (pad.axisX > 0.28) { right = true; left = false; }
            if (pad.drift) driftBtn = true;
        }

        p.steerInput = (left && !right) ? -1 : (right && !left) ? 1 : 0;

        const classMul = roomCfg.speedClass === 50 ? 0.7 : roomCfg.speedClass === 150 ? 1.35 : 1.0;
        const carTop = (p.car && p.car.top) || 1;
        const carAcc = (p.car && p.car.accel) || 1;
        const motoMul = roomCfg.vehicleMode === 'moto' ? 1.08 : 1;
        const top = GEAR_TOP[p.gear] * (p.boost > 0 ? 1.4 : 1) * classMul * carTop * motoMul * (isTest ? 1.1 : 1);
        const acc = GEAR_ACCEL[p.gear] * (p.boost > 0 ? 1.3 : 1) * classMul * carAcc * motoMul;
        p.rpm = Math.min(1, Math.abs(p.speed) / (GEAR_TOP[p.gear] || 1));

        if (!roomCfg.gearsManual && accel && p.rpm > 0.92 && p.gear < MAX_GEAR) p.gear++;
        if (!roomCfg.gearsManual && !accel && p.speed < GEAR_TOP[Math.max(1, p.gear - 1)] * 0.5 && p.gear > 1) p.gear--;

        // Drift
        const canDrift = driftBtn && p.speed > 1.4 && (left || right) && (p.airborne || 0) <= 0;
        if (canDrift) {
            p.drifting = true;
            p.driftMeter = Math.min(100, (p.driftMeter || 0) + 1.6);
            p.speed *= 0.995;
        } else {
            if (p.drifting && (p.driftMeter || 0) >= 30) {
                const power = p.driftMeter >= 70 ? 1.35 : 1.18;
                p.boost = Math.max(p.boost, p.driftMeter >= 70 ? 55 : 32);
                p.speed = Math.min(top * power, p.speed * power);
            }
            p.drifting = false;
            p.driftMeter = Math.max(0, (p.driftMeter || 0) - 2.8);
        }

        // Só acelera com comando explícito (sem "correr sozinho")
        if (accel) p.speed = Math.min(top, p.speed + acc);
        if (brake) p.speed = Math.max(0, p.speed - 0.28);
        if (!accel && !brake) p.speed *= 0.98;
        if (p.speed < 0.03) p.speed = 0;
        if (p.boost > 0) p.boost--;

        const segIdx = Math.floor(p.z / SEG_LEN) % TRACK_SEGS;
        const seg = segments[segIdx];

        // Direção suave e sem puxar sozinha
        const mapSlip = (MAPS[roomCfg.map] && MAPS[roomCfg.map].slip) || 1;
        const driftSteer = p.drifting ? 1.25 : 1;
        const steer = 0.022 * (0.85 + p.speed * 0.08) * ((p.car && p.car.handle) || 1) / Math.max(0.65, mapSlip) * driftSteer;
        if (left) p.x -= steer;
        if (right) p.x += steer;
        if (p.drifting) {
            if (left) p.x += steer * 0.25;
            if (right) p.x -= steer * 0.25;
        }
        if (p.invincible > 0) p.invincible--;
        p.x = Math.max(-1.15, Math.min(1.15, p.x));

        if (Math.abs(p.x) > 0.95) p.speed *= 0.93;

        // Moto: saltos
        const prevSeg = segments[Math.floor((p.prevZ || p.z) / SEG_LEN) % TRACK_SEGS];
        if (roomCfg.vehicleMode === 'moto' && seg && prevSeg) {
            const slope = (seg.y - prevSeg.y);
            if ((p.airborne || 0) <= 0) {
                if (slope > 6 && p.speed > 2.8) {
                    p.airborne = Math.min(40, 12 + slope * 0.8 + p.speed * 2);
                    p.airVy = 2.2 + p.speed * 0.15;
                }
                if (slope < -4) p.speed = Math.min(top * 1.15, p.speed + 0.04);
            }
        }
        if ((p.airborne || 0) > 0) {
            p.airborne--;
            p.airVy = (p.airVy || 0) - 0.12;
            p.speed *= 0.998;
            if (p.airborne <= 0) {
                if ((p.airVy || 0) < -3) p.speed *= 0.85;
                p.airVy = 0;
            }
        }

        p.prevZ = p.z;
        p.z += p.speed * 4.5;

        if (p.z >= len) {
            p.z -= len;
            p.lap++;
            if (p.lap > totalLaps) {
                p.finished = true;
                p.finishTime = Date.now() - raceStartTime;
                p.lap = totalLaps;
            }
        }
    });

    // Colisão reduz a velocidade, mas não altera a direção/lane do outro jogador.
    // Isso evita que uma batida lateral pareça um comando de direção compartilhado.
    if (roomCfg.collision) {
        const a = players[0], b = players[1];
        if (!a.finished && !b.finished) {
            let dz = Math.abs(a.z - b.z);
            if (dz > len / 2) dz = len - dz;
            if (dz < 28 && Math.abs(a.x - b.x) < 0.24) {
                a.speed *= 0.96;
                b.speed *= 0.96;
            }
        }
    }

    // item boxes
    itemBoxes.forEach(box => {
        if (!box.active) {
            box.respawn--;
            if (box.respawn <= 0) box.active = true;
            return;
        }
        const boxZ = box.seg * SEG_LEN;
        if (!roomCfg.items) return;
        players.forEach(p => {
            if (p.finished || p.item) return;
            let dz = Math.abs(p.z - boxZ);
            if (dz > trackLen() / 2) dz = trackLen() - dz;
            if (dz < 30 && Math.abs(p.x - box.offset) < 0.3) {
                box.active = false;
                box.respawn = isTest ? 100 : 220;
                const pool = ['banana','rocket','shell','oil','bolt','mushroom','star','bomb'];
                p.item = pool[Math.floor(Math.random() * pool.length)];
            }
        });
    });

    // bananas
    for (let i = bananas.length - 1; i >= 0; i--) {
        const bn = bananas[i];
        bn.life--;
        if (bn.life <= 0) { bananas.splice(i, 1); continue; }
        players.forEach(p => {
            if (p.finished || p.stunned > 0 || p.invincible > 0) return;
            if (Math.abs(p.z - bn.z) < 25 && Math.abs(p.x - bn.x) < 0.22) {
                p.stunned = bn.type === 'oil' ? 55 : 40;
                p.speed *= bn.type === 'oil' ? 0.15 : 0.3;
                if (bn.type === 'oil') p.x += (Math.random() - 0.5) * 0.4;
                bananas.splice(i, 1);
            }
        });
    }

    // shells
    for (let i = shells.length - 1; i >= 0; i--) {
        const sh = shells[i];
        sh.life--;
        const target = players[sh.target];
        if (target && !target.finished) {
            // homing leve
            sh.x += (target.x - sh.x) * 0.08;
            sh.z += sh.spd * 4;
            if (sh.z > trackLen()) sh.z -= trackLen();
            if (target.invincible > 0) { /* ignore */ }
            else if (Math.abs(sh.z - target.z) < 30 && Math.abs(sh.x - target.x) < 0.25) {
                target.stunned = sh.type === 'bomb' ? 70 : 50;
                target.speed = 0;
                if (sh.type === 'bomb') target.x += (Math.random() - 0.5) * 0.5;
                shells.splice(i, 1);
                continue;
            }
        } else {
            sh.z += sh.spd * 4;
        }
        if (sh.life <= 0) shells.splice(i, 1);
    }

    updateHUD();

    const done = players.filter(p => p.finished);
    if (done.length >= 1) {
        const winner = done.reduce((x, y) => x.finishTime <= y.finishTime ? x : y);
        endRace(winner);
    }
}

function updateHUD() {
    players.forEach((p, i) => {
        const lapEl = document.getElementById(i === 0 ? 'lapP1' : 'lapP2');
        const gearEl = document.getElementById(i === 0 ? 'gearP1' : 'gearP2');
        const itemEl = document.getElementById(i === 0 ? 'itemP1' : 'itemP2');
        if (lapEl) lapEl.textContent = p.lap;
        if (gearEl) {
            gearEl.textContent = p.gear + 'ª';
            gearEl.style.color = p.rpm > 0.9 ? '#ff3355' : '#ffee00';
        }
        if (itemEl) itemEl.textContent = ITEM_ICON[p.item || 'none'];
    });
}

function endRace(winner) {
    if (!gameRunning) return;
    gameRunning = false;
    const timeMs = winner.finishTime || (Date.now() - raceStartTime);
    const secs = Math.floor(timeMs / 1000);
    document.getElementById('finalTime').textContent =
        Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0');
    document.getElementById('finalWinner').textContent = winner.name + (isTest ? ' (teste)' : '');
    document.getElementById('gameOverTitle').textContent = '🏁 Chegada!';
    document.getElementById('gameOverMsg').textContent =
        winner.name + ' venceu!' + (isTest ? ' (modo teste — não salva)' : '');
    gameOverEl.classList.remove('hidden');
    submitRace(winner, timeMs);
}

function submitRace(winner, timeMs) {
    if (matchSubmitted) return;
    matchSubmitted = true;
    const st = document.getElementById('saveStatus');
    if (isTest) { st.textContent = '(Modo teste — não salva)'; return; }

    // Só entra no ranking se o jogador vencedor estiver usando uma conta vinculada na partida
    if (!winner.account) {
        st.textContent = '⚠️ Vitória não entrou no ranking (jogador jogou sem conta na partida).';
        return;
    }

    fetch('/api/submit_race', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            winner_name: winner.account,
            winner_account: winner.account,
            p1_name: players[0].name,
            p2_name: players[1].name,
            p1_account: players[0].account,
            p2_account: players[1].account,
            time_ms: timeMs,
            is_test: false
        })
    }).then(r => r.json()).then(data => {
        if (data.ranked) st.textContent = '✅ Vitória de ' + data.winner + ' salva no ranking! Wins: ' + data.wins;
        else if (data.reason === 'winner_not_registered' || data.reason === 'no_match_account')
            st.textContent = '⚠️ Conta não vinculada na partida — ranking não atualizado';
        else st.textContent = '(Não ranqueado: ' + (data.reason || '') + ')';

        // Recompensa de moedas para a conta vencedora da partida
        fetch('/api/reward_coins', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ is_test: false, won: true, account: winner.account })
        }).then(r => r.json()).then(rw => {
            if (rw.ok) st.textContent += ' · +' + rw.gained + ' 💰 (total ' + rw.coins + ')';
        }).catch(() => {});
    }).catch(() => { st.textContent = '(Erro ao salvar)'; });
}

/* ========== Kart Rush 3D: circuito, karts e câmeras independentes ========== */
function init3DRenderer() {
    if (!window.THREE || !canvas3D) return;
    try {
        renderer3D = new THREE.WebGLRenderer({ canvas: canvas3D, antialias: true, powerPreference: 'high-performance' });
        renderer3D.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
        renderer3D.setSize(window.innerWidth, window.innerHeight, false);
        renderer3D.shadowMap.enabled = true;
        renderer3D.shadowMap.type = THREE.PCFSoftShadowMap;
        renderer3D.outputColorSpace = THREE.SRGBColorSpace;
        renderer3D.toneMapping = THREE.ACESFilmicToneMapping;
        renderer3D.toneMappingExposure = 1.15;
        renderer3D.autoClear = false;
        scene3D = new THREE.Scene();
        cameras3D = [0, 1].map(() => {
            const camera = new THREE.PerspectiveCamera(68, window.innerWidth / Math.max(1, window.innerHeight / 2), 0.1, 700);
            camera.position.set(0, 8, -18);
            camera.userData.ready = false;
            return camera;
        });
        threeReady = true;
        document.body.classList.add('three-ready');
    } catch (err) {
        console.warn('Renderização 3D indisponível; usando visual alternativo.', err);
        renderer3D = null;
        threeReady = false;
    }
}

function makeTrackCurve3D() {
    // Usa o layout 2D real gerado em buildTrack (pathX/pathZ), não um círculo.
    const points = [];
    const scale = 120;
    const step = Math.max(1, Math.floor(TRACK_SEGS / 48));
    for (let i = 0; i < TRACK_SEGS; i += step) {
        const s = segments[i];
        const y = (s.y || 0) * 0.12;
        points.push(new THREE.Vector3(s.pathX * scale, y, s.pathZ * scale));
    }
    // garante fechamento
    if (points.length > 2) {
        points.push(points[0].clone());
    }
    return new THREE.CatmullRomCurve3(points, true, 'catmullrom', 0.35);
}

function makeRibbonGeometry(curve, width, samples, yOffset = 0) {
    const positions = [];
    const uvs = [];
    const indices = [];
    for (let i = 0; i <= samples; i++) {
        const t = i / samples;
        const center = curve.getPointAt(t);
        const tangent = curve.getTangentAt(t).setY(0).normalize();
        const side = new THREE.Vector3(tangent.z, 0, -tangent.x).normalize();
        const left = center.clone().addScaledVector(side, -width / 2);
        const right = center.clone().addScaledVector(side, width / 2);
        positions.push(left.x, yOffset, left.z, right.x, yOffset, right.z);
        uvs.push(0, t * 30, 1, t * 30);
        if (i < samples) {
            const a = i * 2;
            indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
        }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
}

function addBoxAtTrack(group, curve, t, lateral, y, width, height, depth, material) {
    const center = curve.getPointAt(((t % 1) + 1) % 1);
    const tangent = curve.getTangentAt(((t % 1) + 1) % 1).setY(0).normalize();
    const side = new THREE.Vector3(tangent.z, 0, -tangent.x).normalize();
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
    mesh.position.copy(center).addScaledVector(side, lateral);
    mesh.position.y += y;
    mesh.rotation.y = Math.atan2(tangent.x, tangent.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
}

function createTree3D(themeKey, scale = 1) {
    const group = new THREE.Group();
    const trunkMat = new THREE.MeshStandardMaterial({ color: themeKey === 'snow' ? 0x554334 : 0x5b3825, roughness: 1 });
    const green = themeKey === 'desert' ? 0x4b8c4c : themeKey === 'snow' ? 0x1e6558 : themeKey === 'volcano' ? 0x3d3938 : 0x176b3a;
    const leafMat = new THREE.MeshStandardMaterial({ color: green, roughness: 0.85 });
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * scale, 0.34 * scale, 2.1 * scale, 7), trunkMat);
    trunk.position.y = 1.05 * scale;
    trunk.castShadow = true;
    group.add(trunk);
    if (themeKey === 'desert') {
        const cactus = new THREE.Mesh(new THREE.CylinderGeometry(0.25 * scale, 0.32 * scale, 2.8 * scale, 8), leafMat);
        cactus.position.y = 2.2 * scale;
        group.add(cactus);
        const armA = new THREE.Mesh(new THREE.BoxGeometry(1.1 * scale, 0.28 * scale, 0.28 * scale), leafMat);
        armA.position.set(0.45 * scale, 1.8 * scale, 0);
        group.add(armA);
        const armB = armA.clone();
        armB.position.set(-0.45 * scale, 2.35 * scale, 0);
        group.add(armB);
    } else if (themeKey === 'snow') {
        [2.0, 1.45, 0.95].forEach((r, i) => {
            const cone = new THREE.Mesh(new THREE.ConeGeometry(r * scale, 2.2 * scale, 8), leafMat);
            cone.position.y = (1.7 + i * 1.05) * scale;
            cone.castShadow = true;
            group.add(cone);
        });
    } else if (themeKey === 'volcano') {
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.5 * scale, 0), new THREE.MeshStandardMaterial({ color: 0x37302d, roughness: 1 }));
        rock.position.y = 1.4 * scale;
        rock.scale.y = 1.5;
        group.add(rock);
    } else {
        const crown = new THREE.Mesh(new THREE.SphereGeometry(1.5 * scale, 10, 8), leafMat);
        crown.position.y = 2.65 * scale;
        crown.scale.y = 1.25;
        crown.castShadow = true;
        group.add(crown);
    }
    return group;
}

function createCityBuilding3D(index) {
    const group = new THREE.Group();
    const h = 7 + (index % 5) * 3;
    const mat = new THREE.MeshStandardMaterial({
        color: [0x202a43, 0x292342, 0x1d3546, 0x35254a][index % 4],
        roughness: 0.82,
        emissive: 0x11162d,
        emissiveIntensity: 0.35
    });
    const building = new THREE.Mesh(new THREE.BoxGeometry(5, h, 5), mat);
    building.position.y = h / 2;
    group.add(building);
    const windowMat = new THREE.MeshBasicMaterial({ color: index % 2 ? 0x00ccff : 0xffb347 });
    const windowBand = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.16, 0.06), windowMat);
    windowBand.position.set(0, Math.min(h - 1, 3.2 + (index % 3) * 1.8), 2.53);
    group.add(windowBand);
    return group;
}

function createFinishGate3D(group) {
    const t = 0;
    const point = trackCurve3D.getPointAt(t);
    const tangent = trackCurve3D.getTangentAt(t).setY(0).normalize();
    const side = new THREE.Vector3(tangent.z, 0, -tangent.x).normalize();
    const gate = new THREE.Group();
    gate.position.copy(point);
    gate.rotation.y = Math.atan2(tangent.x, tangent.z);
    const white = new THREE.MeshStandardMaterial({ color: 0xf1f5ff, metalness: 0.35, roughness: 0.45 });
    const cyan = new THREE.MeshStandardMaterial({ color: 0x00ccff, emissive: 0x003344, metalness: 0.4 });
    const postGeo = new THREE.BoxGeometry(0.8, 7, 0.8);
    const leftPost = new THREE.Mesh(postGeo, white);
    leftPost.position.set(-14.5, 3.5, 0);
    const rightPost = new THREE.Mesh(postGeo, white);
    rightPost.position.set(14.5, 3.5, 0);
    const beam = new THREE.Mesh(new THREE.BoxGeometry(30, 0.75, 1), cyan);
    beam.position.y = 7;
    gate.add(leftPost, rightPost, beam);
    const signCanvas = document.createElement('canvas');
    signCanvas.width = 512; signCanvas.height = 128;
    const signCtx = signCanvas.getContext('2d');
    signCtx.fillStyle = '#071323'; signCtx.fillRect(0, 0, 512, 128);
    signCtx.strokeStyle = '#00ccff'; signCtx.lineWidth = 8; signCtx.strokeRect(5, 5, 502, 118);
    signCtx.fillStyle = '#ffffff'; signCtx.font = 'bold 68px Arial'; signCtx.textAlign = 'center'; signCtx.textBaseline = 'middle';
    signCtx.fillText('CHEGADA', 256, 65);
    const texture = new THREE.CanvasTexture(signCanvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(10, 2.5), new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide }));
    sign.position.set(0, 7, 0.56);
    gate.add(sign);
    gate.traverse(obj => { if (obj.isMesh) { obj.castShadow = true; obj.receiveShadow = true; } });
    group.add(gate);

    // Faixa quadriculada no asfalto, posicionada exatamente no ponto de fechar a volta.
    const tileMatA = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
    const tileMatB = new THREE.MeshStandardMaterial({ color: 0x121522, roughness: 0.9 });
    for (let col = 0; col < 14; col++) {
        for (let row = 0; row < 2; row++) {
            const tile = new THREE.Mesh(new THREE.BoxGeometry(26 / 14, 0.055, 0.95), (col + row) % 2 ? tileMatA : tileMatB);
            tile.position.set(-13.0 + (col + 0.5) * (26 / 14), 0.15, (row - 0.5) * 0.95);
            tile.receiveShadow = true;
            gate.add(tile);
        }
    }
    return { gate, side };
}

function createKart3D(player) {
    const kart = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: player.color, metalness: 0.28, roughness: 0.36 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x151827, metalness: 0.2, roughness: 0.7 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xd8e1f5, metalness: 0.65, roughness: 0.3 });
    const wheelMat = new THREE.MeshStandardMaterial({ color: player.wheelColor || '#202434', roughness: 0.9 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xb8c5d8, metalness: 0.8, roughness: 0.25 });
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.48, 2.55), bodyMat);
    chassis.position.y = 0.73;
    chassis.castShadow = true;
    kart.add(chassis);
    const nose = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.35, 0.78), bodyMat);
    nose.position.set(0, 0.83, 1.52);
    nose.castShadow = true;
    kart.add(nose);
    const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.16, 0.25), trimMat);
    frontBumper.position.set(0, 0.52, 1.93);
    kart.add(frontBumper);
    const cockpit = new THREE.Mesh(new THREE.SphereGeometry(0.62, 16, 12), darkMat);
    cockpit.position.set(0, 1.05, -0.1);
    cockpit.scale.set(0.82, 0.52, 0.95);
    cockpit.castShadow = true;
    kart.add(cockpit);
    const driverHelmet = new THREE.Mesh(new THREE.SphereGeometry(0.35, 14, 12), new THREE.MeshStandardMaterial({ color: 0xf1f4ff, roughness: 0.38 }));
    driverHelmet.position.set(0, 1.3, -0.05);
    kart.add(driverHelmet);
    const spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.16, 0.35), trimMat);
    spoiler.position.set(0, 1.06, -1.24);
    kart.add(spoiler);
    const wheelGroups = [];
    [[-0.9, 0.38, 0.78], [0.9, 0.38, 0.78], [-0.9, 0.38, -0.83], [0.9, 0.38, -0.83]].forEach((pos, index) => {
        const wheelGroup = new THREE.Group();
        wheelGroup.position.set(pos[0], pos[1], pos[2]);
        const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.39, 0.28, 18), wheelMat);
        tire.rotation.z = Math.PI / 2;
        tire.castShadow = true;
        wheelGroup.add(tire);
        const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.3, 14), rimMat);
        rim.rotation.z = Math.PI / 2;
        wheelGroup.add(rim);
        kart.add(wheelGroup);
        if (index < 2) wheelGroups.push(wheelGroup);
    });
    const nitroMat = new THREE.MeshBasicMaterial({ color: player.nitroColor || player.color, transparent: true, opacity: 0.9 });
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.31, 1.15, 12), nitroMat);
    flame.rotation.x = -Math.PI / 2;
    flame.position.set(0, 0.62, -1.8);
    flame.visible = false;
    kart.add(flame);
    kart.userData.frontWheels = wheelGroups;
    kart.userData.flame = flame;
    kart.userData.bodyMaterial = bodyMat;
    return kart;
}

function setup3DWorld() {
    if (!threeReady || !scene3D) return;
    if (worldGroup3D) {
        scene3D.remove(worldGroup3D);
        worldGroup3D.traverse(obj => {
            if (obj.geometry) obj.geometry.dispose();
            if (obj.material) (Array.isArray(obj.material) ? obj.material : [obj.material]).forEach(m => m.dispose && m.dispose());
        });
    }
    worldGroup3D = new THREE.Group();
    scene3D.add(worldGroup3D);
    trackCurve3D = makeTrackCurve3D();
    const theme = MAPS[roomCfg.map] || MAPS.circuit;
    scene3D.background = new THREE.Color(theme.sky[0]);
    scene3D.fog = new THREE.Fog(new THREE.Color(theme.sky[1]), 145, 430);
    const ambient = new THREE.HemisphereLight(0xc9ddff, roomCfg.map === 'desert' ? 0x806039 : 0x243b30, 1.55);
    worldGroup3D.add(ambient);
    const sun = new THREE.DirectionalLight(roomCfg.map === 'night' ? 0x8bbdff : 0xfff1d8, roomCfg.map === 'night' ? 1.25 : 2.1);
    sun.position.set(-90, 150, 70);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -210; sun.shadow.camera.right = 210;
    sun.shadow.camera.top = 210; sun.shadow.camera.bottom = -210;
    worldGroup3D.add(sun);

    const groundColor = theme.grass[1] || theme.grass[0];
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(700, 700), new THREE.MeshStandardMaterial({ color: groundColor, roughness: 1 }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.22;
    ground.receiveShadow = true;
    worldGroup3D.add(ground);

    const shoulderMat = new THREE.MeshStandardMaterial({ color: roomCfg.map === 'snow' ? 0x9fb6ce : 0x3d4148, roughness: 0.95 });
    const roadMat = new THREE.MeshStandardMaterial({ color: theme.road[0], roughness: 0.92, metalness: 0.02 });
    const shoulder = new THREE.Mesh(makeRibbonGeometry(trackCurve3D, 31, 720, 0.0), shoulderMat);
    shoulder.receiveShadow = true;
    worldGroup3D.add(shoulder);
    const road = new THREE.Mesh(makeRibbonGeometry(trackCurve3D, 26, 720, 0.075), roadMat);
    road.receiveShadow = true;
    road.castShadow = false;
    worldGroup3D.add(road);

    const rumbleA = new THREE.MeshStandardMaterial({ color: theme.rumble[0], roughness: 0.8 });
    const rumbleB = new THREE.MeshStandardMaterial({ color: theme.rumble[1], roughness: 0.8 });
    const edgeGeo = new THREE.BoxGeometry(0.8, 0.16, 2.7);
    const laneGeo = new THREE.BoxGeometry(0.18, 0.035, 3.6);
    const laneMat = new THREE.MeshStandardMaterial({ color: roomCfg.map === 'night' ? 0x8beaff : 0xffefaa, emissive: roomCfg.map === 'night' ? 0x113344 : 0x332200, roughness: 0.8 });
    for (let i = 0; i < 180; i++) {
        const t = i / 180;
        const center = trackCurve3D.getPointAt(t);
        const tangent = trackCurve3D.getTangentAt(t).setY(0).normalize();
        const side = new THREE.Vector3(tangent.z, 0, -tangent.x).normalize();
        [-1, 1].forEach(sign => {
            const edge = new THREE.Mesh(edgeGeo, i % 2 ? rumbleA : rumbleB);
            edge.position.copy(center).addScaledVector(side, sign * 13.2);
            edge.position.y = 0.17;
            edge.rotation.y = Math.atan2(tangent.x, tangent.z);
            edge.receiveShadow = true;
            worldGroup3D.add(edge);
        });
        if (i % 8 === 0) {
            const stripe = new THREE.Mesh(laneGeo, laneMat);
            stripe.position.copy(center);
            stripe.position.y = 0.17;
            stripe.rotation.y = Math.atan2(tangent.x, tangent.z);
            worldGroup3D.add(stripe);
        }
    }

    // Cenário muda conforme o mapa selecionado.
    for (let i = 0; i < 54; i++) {
        const t = (i + 0.3) / 54;
        const center = trackCurve3D.getPointAt(t);
        const tangent = trackCurve3D.getTangentAt(t).setY(0).normalize();
        const side = new THREE.Vector3(tangent.z, 0, -tangent.x).normalize();
        [-1, 1].forEach(sign => {
            const lateral = sign * (22.5 + (i % 4) * 3.8);
            const pos = center.clone().addScaledVector(side, lateral);
            if (roomCfg.map === 'night') {
                const building = createCityBuilding3D(i + (sign > 0 ? 1 : 0));
                building.position.copy(pos);
                building.rotation.y = (i % 6) * 0.12;
                worldGroup3D.add(building);
            } else {
                const scenery = createTree3D(roomCfg.map, 0.85 + (i % 3) * 0.18);
                scenery.position.copy(pos);
                scenery.rotation.y = i * 0.7;
                worldGroup3D.add(scenery);
            }
        });
    }
    if (roomCfg.map === 'volcano') {
        const lavaMat = new THREE.MeshStandardMaterial({ color: 0x4a1710, emissive: 0xff3200, emissiveIntensity: 0.28, roughness: 1 });
        for (let i = 0; i < 9; i++) {
            const a = i / 9 * Math.PI * 2;
            const mountain = new THREE.Mesh(new THREE.ConeGeometry(15 + (i % 3) * 5, 34 + (i % 4) * 7, 7), lavaMat);
            mountain.position.set(Math.sin(a) * 205, 15, Math.cos(a) * 220);
            mountain.castShadow = true;
            worldGroup3D.add(mountain);
        }
    }

    const finish = createFinishGate3D(worldGroup3D);
    itemBoxMeshes3D = [];
    itemBoxes.forEach(box => {
        const group = new THREE.Group();
        const boxMat = new THREE.MeshStandardMaterial({ color: 0xffdb35, emissive: 0x8c5b00, emissiveIntensity: 0.75, metalness: 0.2, roughness: 0.3 });
        const cube = new THREE.Mesh(new THREE.BoxGeometry(1.65, 1.65, 1.65), boxMat);
        cube.castShadow = true;
        group.add(cube);
        const marker = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.07, 8, 18), new THREE.MeshBasicMaterial({ color: 0xffffff }));
        marker.position.z = 0.84;
        group.add(marker);
        const point = trackCurve3D.getPointAt(box.seg / TRACK_SEGS);
        const tangent = trackCurve3D.getTangentAt(box.seg / TRACK_SEGS).setY(0).normalize();
        const side = new THREE.Vector3(tangent.z, 0, -tangent.x).normalize();
        const rightSide = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
        group.position.copy(point).addScaledVector(rightSide, box.offset * 9.5);
        group.position.y = 1.5;
        worldGroup3D.add(group);
        itemBoxMeshes3D.push({ mesh: group, box });
    });

    players.forEach(player => {
        player.mesh3D = createKart3D(player);
        worldGroup3D.add(player.mesh3D);
    });
    bananaMeshes3D = [];
    shellMeshes3D = [];
    cameras3D.forEach(camera => { camera.userData.ready = false; });
}

function getTrackFrame3D(z, lateral = 0) {
    const len = trackLen();
    const t = (((z % len) + len) % len) / len;
    const point = trackCurve3D.getPointAt(t);
    const tangent = trackCurve3D.getTangentAt(t).setY(0).normalize();
    const side = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
    point.addScaledVector(side, lateral);
    return { point, tangent, side };
}

function placeDynamicMesh3D(mesh, z, lane, height = 0.5) {
    if (!mesh || !trackCurve3D) return;
    const frame = getTrackFrame3D(z, lane * 9.5);
    mesh.position.copy(frame.point);
    mesh.position.y += height;
    mesh.rotation.y = Math.atan2(frame.tangent.x, frame.tangent.z);
}

function createTrapMesh3D(type) {
    const group = new THREE.Group();
    if (type === 'oil') {
        const oil = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.62, 0.18, 18), new THREE.MeshStandardMaterial({ color: 0x080b13, metalness: 0.35, roughness: 0.2 }));
        group.add(oil);
    } else {
        const banana = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.13, 8, 16, Math.PI * 1.35), new THREE.MeshStandardMaterial({ color: 0xffdf22, roughness: 0.55 }));
        banana.rotation.x = Math.PI / 2;
        banana.rotation.z = 0.5;
        group.add(banana);
    }
    return group;
}

function updateEntityMeshes3D(items, pool, type) {
    while (pool.length < items.length) {
        const mesh = type === 'shell'
            ? new THREE.Mesh(new THREE.SphereGeometry(0.55, 14, 10), new THREE.MeshStandardMaterial({ color: 0x31d96b, roughness: 0.38 }))
            : createTrapMesh3D(items[pool.length].type);
        worldGroup3D.add(mesh);
        pool.push(mesh);
    }
    pool.forEach((mesh, index) => {
        const item = items[index];
        mesh.visible = !!item;
        if (!item) return;
        placeDynamicMesh3D(mesh, item.z, item.x, type === 'shell' ? 0.65 : 0.2);
    });
}

function update3DObjects() {
    if (!threeReady || !trackCurve3D) return;
    players.forEach(player => {
        if (!player.mesh3D) return;
        const frame = getTrackFrame3D(player.z, player.x * 9.5);
        player.mesh3D.position.copy(frame.point);
        player.mesh3D.position.y = 0.13;
        player.mesh3D.rotation.y = Math.atan2(frame.tangent.x, frame.tangent.z);
        player.mesh3D.userData.frontWheels.forEach(wheel => { wheel.rotation.y = -player.steerInput * 0.32; });
        player.mesh3D.userData.flame.visible = player.boost > 0;
        player.mesh3D.userData.flame.scale.setScalar(player.boost > 0 ? 0.85 + Math.sin(Date.now() * 0.025) * 0.16 : 0.01);
        player.mesh3D.visible = player.stunned <= 0 || Math.floor(Date.now() / 90) % 2 === 0;
    });
    itemBoxMeshes3D.forEach(({ mesh, box }) => {
        mesh.visible = box.active && roomCfg.items;
        mesh.rotation.y += 0.018;
        mesh.position.y = 1.5 + Math.sin(Date.now() * 0.002 + box.seg) * 0.12;
    });
    updateEntityMeshes3D(bananas, bananaMeshes3D, 'banana');
    updateEntityMeshes3D(shells, shellMeshes3D, 'shell');
}

function draw3D() {
    if (!renderer3D || !scene3D || !trackCurve3D) return;
    update3DObjects();
    const width = window.innerWidth;
    const height = window.innerHeight;
    const topHeight = Math.floor(height / 2);
    const bottomHeight = height - topHeight;
    players.forEach((player, index) => {
        const camera = cameras3D[index];
        const frame = getTrackFrame3D(player.z, player.x * 9.5);
        const carPos = player.mesh3D ? player.mesh3D.position : frame.point;
        const cameraTarget = carPos.clone().addScaledVector(frame.tangent, 10);
        cameraTarget.y += 1.3;
        const cameraDesired = carPos.clone().addScaledVector(frame.tangent, -15);
        cameraDesired.y += 7.2;
        cameraDesired.addScaledVector(frame.side, -player.x * 0.7);
        if (!camera.userData.ready) {
            camera.position.copy(cameraDesired);
            camera.userData.ready = true;
        } else {
            camera.position.lerp(cameraDesired, 0.12);
        }
        camera.lookAt(cameraTarget);
        camera.aspect = width / (index === 0 ? topHeight : bottomHeight);
        camera.updateProjectionMatrix();
        if (index === 0) {
            renderer3D.setViewport(0, bottomHeight, width, topHeight);
            renderer3D.setScissor(0, bottomHeight, width, topHeight);
        } else {
            renderer3D.setViewport(0, 0, width, bottomHeight);
            renderer3D.setScissor(0, 0, width, bottomHeight);
        }
        renderer3D.setScissorTest(true);
        renderer3D.clear(true, true, true);
        renderer3D.render(scene3D, camera);
    });
    renderer3D.setScissorTest(false);
}

function drawOneMinimap(canvasId, playerIndex) {
    const mini = document.getElementById(canvasId);
    if (!mini || players.length < 2 || !segments.length) return;
    const mctx = mini.getContext('2d');
    const w = mini.width, h = mini.height;
    mctx.clearRect(0, 0, w, h);
    mctx.fillStyle = 'rgba(4, 9, 24, 0.96)';
    mctx.fillRect(0, 0, w, h);

    const pad = 16;
    const sx = (w - pad * 2) / 2;
    const sy = (h - pad * 2) / 2;
    const ox = w / 2;
    const oy = h / 2 + 4;

    // traçado real da pista
    mctx.beginPath();
    for (let i = 0; i < TRACK_SEGS; i++) {
        const s = segments[i];
        const x = ox + s.pathX * sx;
        const y = oy + s.pathZ * sy;
        if (i === 0) mctx.moveTo(x, y);
        else mctx.lineTo(x, y);
    }
    mctx.closePath();
    mctx.strokeStyle = '#6a7a98';
    mctx.lineWidth = 11;
    mctx.stroke();
    mctx.strokeStyle = roomCfg.map === 'night' ? '#5ddfff' : '#c8d0e0';
    mctx.lineWidth = 1.4;
    mctx.setLineDash([3, 4]);
    mctx.stroke();
    mctx.setLineDash([]);

    // linha de chegada no segmento 0
    const fin = segments[0];
    const fx = ox + fin.pathX * sx;
    const fy = oy + fin.pathZ * sy;
    mctx.fillStyle = '#fff';
    mctx.fillRect(fx - 5, fy - 5, 10, 10);
    mctx.fillStyle = '#ffffff';
    mctx.font = '8px Arial';
    mctx.textAlign = 'center';
    mctx.fillText('CHEGADA', ox, 10);

    players.forEach((player, index) => {
        const si = Math.floor(player.z / SEG_LEN) % TRACK_SEGS;
        const s = segments[si] || segments[0];
        const x = ox + s.pathX * sx + player.x * 6;
        const y = oy + s.pathZ * sy;
        const color = player.color || (index === 0 ? P1_COLOR : P2_COLOR);
        mctx.beginPath();
        mctx.arc(x, y, index === playerIndex ? 5.2 : 4.1, 0, Math.PI * 2);
        mctx.fillStyle = color;
        mctx.fill();
        mctx.lineWidth = index === playerIndex ? 2 : 1;
        mctx.strokeStyle = '#ffffff';
        mctx.stroke();
        if (index === playerIndex) {
            mctx.beginPath();
            mctx.arc(x, y, 8, 0, Math.PI * 2);
            mctx.strokeStyle = color;
            mctx.globalAlpha = 0.65;
            mctx.stroke();
            mctx.globalAlpha = 1;
        }
    });
    const own = players[playerIndex];
    const lapLabel = document.getElementById(playerIndex === 0 ? 'miniLapP1' : 'miniLapP2');
    if (lapLabel) lapLabel.textContent = `P${playerIndex + 1} · VOLTA ${Math.min(own.lap, totalLaps)}/${totalLaps}`;
}

function drawMinimaps() {
    if (!players || players.length < 2) return;
    drawOneMinimap('miniMapP1', 0);
    drawOneMinimap('miniMapP2', 1);
}

init3DRenderer();

/* ========== Desenho pseudo-3D split-screen ========== */
function draw() {
    if (threeReady && scene3D && trackCurve3D) {
        draw3D();
        drawMinimaps();
        return;
    }
    const W = canvas.width;
    const H = canvas.height;
    ctx.fillStyle = '#050510';
    ctx.fillRect(0, 0, W, H);

    // metade superior = P1, inferior = P2
    const h1 = Math.floor(H / 2);
    drawView(players[0], 0, 0, W, h1);
    drawView(players[1], 0, h1, W, H - h1);

    // linha divisória
    ctx.fillStyle = '#00ccff';
    ctx.fillRect(0, h1 - 2, W, 4);
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.font = 'bold 14px Orbitron, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = P1_COLOR;
    ctx.fillText(p1Name, 12, 24);
    ctx.fillStyle = P2_COLOR;
    ctx.fillText(p2Name, 12, h1 + 24);
    drawMinimaps();
}

function drawView(cam, ox, oy, w, h) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(ox, oy, w, h);
    ctx.clip();

    const mapTheme = MAPS[roomCfg.map] || MAPS.circuit;
    // céu
    const skyGrad = ctx.createLinearGradient(ox, oy, ox, oy + h * 0.45);
    skyGrad.addColorStop(0, mapTheme.sky[0]);
    skyGrad.addColorStop(1, mapTheme.sky[1]);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(ox, oy, w, h * 0.45);

    // estrelas no céu
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    for (let i = 0; i < 30; i++) {
        const sx = ox + ((i * 97 + cam.z * 0.02) % w);
        const sy = oy + (i * 37) % (h * 0.4);
        ctx.fillRect(sx, sy, 2, 2);
    }

    // chão base
    ctx.fillStyle = (MAPS[roomCfg.map] || MAPS.circuit).grass[0];
    ctx.fillRect(ox, oy + h * 0.45, w, h * 0.55);

    const camSeg = Math.floor(cam.z / SEG_LEN);
    const camY = 0;
    const horizon = oy + h * 0.42;

    // projetar segmentos à frente
    const N = 80;
    let x = 0, dx = 0;
    const projected = [];
    for (let n = 0; n < N; n++) {
        const segI = (camSeg + n) % TRACK_SEGS;
        const seg = segments[segI];
        const zWorld = (segI * SEG_LEN) - (cam.z % (TRACK_SEGS * SEG_LEN));
        let relZ = n * SEG_LEN - (cam.z % SEG_LEN);
        if (relZ <= 0) relZ += SEG_LEN;

        // perspectiva
        const scale = 1 / (relZ * 0.012 + 0.5);
        const y = horizon + scale * 180 + (seg.y - camY) * scale * 0.3;
        const roadW = scale * w * 0.92;
        x += dx;
        dx += seg.curve * 0.15;
        const cx = ox + w / 2 + x * scale * 40 - cam.x * roadW * 0.5;

        projected.push({ y, roadW, cx, scale, segI, relZ });
    }

    // desenhar do fundo para frente
    for (let n = projected.length - 1; n > 0; n--) {
        const p = projected[n];
        const p2 = projected[n - 1];
        if (p.y < horizon || p2.y > oy + h) continue;

        const th = MAPS[roomCfg.map] || MAPS.circuit;
        const grass1 = (Math.floor(p.segI / 2) % 2 === 0) ? th.grass[0] : th.grass[1];
        const rumble = (Math.floor(p.segI) % 2 === 0) ? th.rumble[0] : th.rumble[1];
        const road = (Math.floor(p.segI / 3) % 2 === 0) ? th.road[0] : th.road[1];

        // grama (faixa completa)
        ctx.fillStyle = grass1;
        const gy1 = Math.min(p.y, p2.y), gy2 = Math.max(p.y, p2.y);
        ctx.fillRect(ox, gy1, w, Math.max(1, gy2 - gy1));
        // acostamento
        polyRoad(p2.cx, p2.y, p2.roadW * 1.2, p.cx, p.y, p.roadW * 1.2, rumble);
        // pista
        polyRoad(p2.cx, p2.y, p2.roadW, p.cx, p.y, p.roadW, road);
        // linha central
        if (Math.floor(p.segI) % 4 < 2) {
            polyRoad(p2.cx, p2.y, p2.roadW * 0.05, p.cx, p.y, p.roadW * 0.05, '#ffff88');
        }
    }

    // sprites: item boxes, bananas, shells, rival
    const sprites = [];

    if (roomCfg.items) {
        itemBoxes.forEach(box => {
            if (!box.active) return;
            addSprite(sprites, cam, box.seg * SEG_LEN, box.offset, 'box', 1);
        });
    }
    // A linha de chegada aparece no horizonte quando o jogador se aproxima do fim da volta.
    addSprite(sprites, cam, 0, 0, 'finish', 1);
    bananas.forEach(bn => {
        const sp = { relZ: 0, x: bn.x, type: 'banana', scale: 0.8, icon: bn.type === 'oil' ? '🛢️' : '🍌' };
        let relZ = bn.z - cam.z;
        const len = trackLen();
        if (relZ < -len / 2) relZ += len;
        if (relZ > len / 2) relZ -= len;
        if (relZ >= 10) { sp.relZ = relZ; sprites.push(sp); }
    });
    shells.forEach(sh => addSprite(sprites, cam, sh.z, sh.x, 'shell', 0.8));

    players.forEach(pl => {
        if (pl.id === cam.id) return;
        addSprite(sprites, cam, pl.z, pl.x, 'kart', 1.2, pl);
    });

    // ordenar por distância (longe primeiro)
    sprites.sort((a, b) => b.relZ - a.relZ);
    sprites.forEach(sp => {
        if (sp.relZ < 20 || sp.relZ > 3500) return;
        const scale = 1 / (sp.relZ * 0.012 + 0.5);
        const roadW = scale * w * 0.92;
        // curva acumulada aproximada
        let curveX = 0;
        const steps = Math.min(80, Math.floor(sp.relZ / SEG_LEN));
        for (let s = 0; s < steps; s++) {
            const si = (Math.floor(cam.z / SEG_LEN) + s) % TRACK_SEGS;
            curveX += segments[si].curve * 0.15;
        }
        const cx = ox + w / 2 + curveX * scale * 40 - cam.x * roadW * 0.5 + sp.x * roadW * 0.5;
        const y = horizon + scale * 180;
        const sz = Math.max(6, 60 * scale);

        if (sp.type === 'box') {
            ctx.fillStyle = '#ffee00';
            ctx.fillRect(cx - sz / 2, y - sz, sz, sz);
            ctx.strokeStyle = '#fff';
            ctx.strokeRect(cx - sz / 2, y - sz, sz, sz);
            ctx.fillStyle = '#333';
            ctx.font = 'bold ' + Math.max(8, sz * 0.6) + 'px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('?', cx, y - sz * 0.25);
        } else if (sp.type === 'banana') {
            ctx.font = Math.max(12, sz) + 'px serif';
            ctx.textAlign = 'center';
            ctx.fillText(sp.icon || '🍌', cx, y);
        } else if (sp.type === 'shell') {
            ctx.fillStyle = '#44ff88';
            ctx.beginPath();
            ctx.arc(cx, y - sz / 3, sz / 3, 0, Math.PI * 2);
            ctx.fill();
        } else if (sp.type === 'finish') {
            const bandH = Math.max(3, sz * 0.18);
            const cells = 16;
            const cellW = roadW * 0.88 / cells;
            for (let c = 0; c < cells; c++) {
                ctx.fillStyle = c % 2 ? '#11131b' : '#ffffff';
                ctx.fillRect(cx - roadW * 0.44 + c * cellW, y - bandH, cellW + 1, bandH);
            }
            if (sp.relZ < 900) {
                ctx.fillStyle = '#ffffff';
                ctx.font = 'bold ' + Math.max(9, sz * 0.34) + 'px Orbitron, sans-serif';
                ctx.textAlign = 'center';
                ctx.fillText('CHEGADA', cx, y - bandH - Math.max(5, sz * 0.18));
            }
        } else if (sp.type === 'kart') {
            drawKartSprite(cx, y, sz, sp.player.color, sp.player.name, false, sp.player.wheelColor, sp.player.nitroColor, sp.player.boost > 0);
        }
    });

    // kart do jogador da câmera (fixo em baixo)
    drawKartSprite(ox + w / 2 + cam.x * 20, oy + h - 50, 50, cam.color, cam.name, true, cam.wheelColor, cam.nitroColor, cam.boost > 0);

    // RPM bar
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(ox + 12, oy + h - 28, 80, 8);
    ctx.fillStyle = cam.rpm > 0.9 ? '#ff3355' : cam.rpm > 0.7 ? '#ffee00' : '#00ccff';
    ctx.fillRect(ox + 12, oy + h - 28, 80 * cam.rpm, 8);
    ctx.fillStyle = '#fff';
    ctx.font = '11px Orbitron, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(cam.gear + 'ª', ox + 98, oy + h - 21);

    ctx.restore();
}

function addSprite(arr, cam, z, x, type, scale, player) {
    let relZ = z - cam.z;
    const len = trackLen();
    if (relZ < -len / 2) relZ += len;
    if (relZ > len / 2) relZ -= len;
    if (relZ < 10) return;
    arr.push({ relZ, x, type, scale, player });
}

function polyRoad(x1, y1, w1, x2, y2, w2, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x1 - w1 / 2, y1);
    ctx.lineTo(x1 + w1 / 2, y1);
    ctx.lineTo(x2 + w2 / 2, y2);
    ctx.lineTo(x2 - w2 / 2, y2);
    ctx.closePath();
    ctx.fill();
}

function drawKartSprite(cx, cy, sz, color, name, isSelf, wheelColor = '#222', nitroColor = color, isBoost = false) {
    ctx.save();
    ctx.translate(cx, cy);
    // corpo
    ctx.fillStyle = color;
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-sz * 0.35, -sz * 0.5, sz * 0.7, sz * 0.85, 6);
    ctx.fill();
    ctx.stroke();
    // cockpit
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(-sz * 0.18, -sz * 0.35, sz * 0.36, sz * 0.3);
    // rodas personalizadas
    ctx.fillStyle = wheelColor || '#222';
    ctx.fillRect(-sz * 0.42, -sz * 0.25, sz * 0.12, sz * 0.35);
    ctx.fillRect(sz * 0.3, -sz * 0.25, sz * 0.12, sz * 0.35);
    ctx.fillRect(-sz * 0.42, sz * 0.3, sz * 0.12, sz * 0.28);
    ctx.fillRect(sz * 0.3, sz * 0.3, sz * 0.12, sz * 0.28);
    if (isBoost) {
        ctx.fillStyle = nitroColor || color;
        ctx.globalAlpha = 0.9;
        ctx.beginPath();
        ctx.moveTo(-sz * 0.16, sz * 0.3);
        ctx.lineTo(0, sz * 0.78 + Math.random() * sz * 0.12);
        ctx.lineTo(sz * 0.16, sz * 0.3);
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = 1;
    }
    if (!isSelf) {
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(name, 0, -sz * 0.6);
    }
    ctx.restore();
}

if (!CanvasRenderingContext2D.prototype.roundRect) {
    CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
        this.moveTo(x + r, y);
        this.arcTo(x + w, y, x + w, y + h, r);
        this.arcTo(x + w, y + h, x, y + h, r);
        this.arcTo(x, y + h, x, y, r);
        this.arcTo(x, y, x + w, y, r);
        this.closePath();
    };
}


let countdownTimer = null;

function startRace() {
    if (countdownTimer) clearInterval(countdownTimer);
    matchSubmitted = false;
    bananas = [];
    shells = [];
    keys = {};

    buildTrack();

    const car1 = CARS[roomCfg.carP1] || CARS.classic;
    const car2 = CARS[roomCfg.carP2] || CARS.classic;

    players = [
        {
            id: 0,
            name: p1Name,
            account: matchAccounts.p1 || null,
            color: roomCfg.colorP1,
            wheelColor: roomCfg.wheelColorP1,
            nitroColor: roomCfg.nitroColorP1,
            car: car1,
            x: -0.35,
            z: 0,
            prevZ: 0,
            speed: 0,
            gear: 1,
            rpm: 0,
            lap: 1,
            item: null,
            boost: 0,
            stunned: 0,
            invincible: 0,
            drifting: false,
            driftMeter: 0,
            steerInput: 0,
            airborne: 0,
            airVy: 0,
            finished: false,
            finishTime: 0,
            mesh3D: null
        },
        {
            id: 1,
            name: p2Name,
            account: matchAccounts.p2 || null,
            color: roomCfg.colorP2,
            wheelColor: roomCfg.wheelColorP2,
            nitroColor: roomCfg.nitroColorP2,
            car: car2,
            x: 0.35,
            z: 0,
            prevZ: 0,
            speed: 0,
            gear: 1,
            rpm: 0,
            lap: 1,
            item: null,
            boost: 0,
            stunned: 0,
            invincible: 0,
            drifting: false,
            driftMeter: 0,
            steerInput: 0,
            airborne: 0,
            airVy: 0,
            finished: false,
            finishTime: 0,
            mesh3D: null
        }
    ];

    if (threeReady) {
        setup3DWorld();
    }

    document.getElementById('labelP1').textContent = p1Name;
    document.getElementById('labelP2').textContent = p2Name;
    document.getElementById('totalLaps').textContent = totalLaps;
    document.getElementById('totalLaps2').textContent = totalLaps;
    document.getElementById('hudMode').textContent = isTest ? 'MODO TESTE' : `${roomCfg.speedClass}CC`;
    document.getElementById('hudStatus').textContent = (MAPS[roomCfg.map] || MAPS.circuit).name;
    updateHUD();

    hud.classList.remove('hidden-hud');
    hud.classList.add('visible-hud');

    draw();

    countdownActive = true;
    gameRunning = true;
    let count = 3;
    countNum.textContent = count;
    countdownEl.classList.remove('hidden');

    countdownTimer = setInterval(() => {
        count--;
        if (count > 0) {
            countNum.textContent = count;
        } else if (count === 0) {
            countNum.textContent = 'JÁ!';
            countdownActive = false;
            raceStartTime = Date.now();
            requestAnimationFrame(loop);
        } else {
            clearInterval(countdownTimer);
            countdownTimer = null;
            countdownEl.classList.add('hidden');
        }
    }, 800);
}