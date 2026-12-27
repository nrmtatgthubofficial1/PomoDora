import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'rooms.json');

const PORT = Number(process.env.PORT || 4173);
const IS_DEV = process.argv.includes('--dev');
const MAX_PAYLOAD_BYTES = 256 * 1024;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
};

const VALID_INTERFACES = new Set(['diorama', 'minimal', 'dashboard', 'companion', 'split']);
const VALID_WORLDS = new Set([
  'sea-to-summit',
  'surface-to-abyss',
  'basecamp-to-orbit',
  'volcano-caldera',
  'canyon-to-mesa',
  'dolomites-peaks',
  'cloud-archipelago',
  'glacier-aurora',
  'bamboo-sanctuary',
]);
const VALID_USERS = new Set(['userA', 'userB']);
const VALID_DEVICE_CLASSES = new Set(['desktop', 'tablet', 'mobile']);

function sanitizeRoomId(raw) {
  const cleaned = String(raw || 'SUMMIT-101')
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '')
    .slice(0, 24);
  return cleaned || 'SUMMIT-101';
}

function clampStr(raw, max = 120, fallback = '') {
  if (typeof raw !== 'string') return fallback;
  return raw.slice(0, max);
}

function createDefaultTimerConfig() {
  return {
    presetId: 'classic-summit',
    focusMinutes: 50,
    breakMinutes: 10,
    rounds: 3,
    preStartSeconds: 5,
    includeFinalBreak: true,
    autoAdvance: true,
  };
}

function createDefaultTimer(updatedBy = 'system') {
  return {
    status: 'ready',
    config: createDefaultTimerConfig(),
    elapsedMs: 0,
    startedAtMs: null,
    rev: 1,
    updatedBy,
    updatedAtMs: Date.now(),
  };
}

function createDefaultUsers() {
  return {
    userA: {
      id: 'userA',
      name: 'Explorer',
      initials: 'EX',
      accent: 'summit-gold',
      statusText: 'Deep focus expedition',
      defaultInterface: 'diorama',
      deviceInterfaces: {
        desktop: 'diorama',
        tablet: 'dashboard',
        mobile: 'companion',
      },
      worldId: 'sea-to-summit',
      clockStyle: 'thin-sans',
      hudPosition: 'top-left',
      showMapLabels: true,
      showPartnerOrb: true,
      receivePings: true,
      breathingGuide: true,
    },
    userB: {
      id: 'userB',
      name: 'Voyager',
      initials: 'VY',
      accent: 'glacier-teal',
      statusText: 'Climbing steadily',
      defaultInterface: 'minimal',
      deviceInterfaces: {
        desktop: 'split',
        tablet: 'diorama',
        mobile: 'companion',
      },
      worldId: 'sea-to-summit',
      clockStyle: 'serif',
      hudPosition: 'top-left',
      showMapLabels: true,
      showPartnerOrb: true,
      receivePings: true,
      breathingGuide: true,
    },
  };
}

function createRoomState(roomId) {
  const now = Date.now();
  return {
    roomId,
    roomName: roomId === 'SUMMIT-101' ? 'Sea to Summit Basecamp' : `Expedition ${roomId}`,
    syncMode: 'shared',
    sharedWorldId: 'sea-to-summit',
    sharedTimer: createDefaultTimer('system'),
    userTimers: {
      userA: createDefaultTimer('userA'),
      userB: createDefaultTimer('userB'),
    },
    users: createDefaultUsers(),
    devices: [],
    tasks: [
      {
        id: 'seed-1',
        text: 'Pick your #1 deep-work goal for Leg 1',
        done: false,
        scope: 'shared',
        legIndex: 0,
        createdAtMs: now,
      },
      {
        id: 'seed-2',
        text: 'Push past the valley up to the West Ridge',
        done: false,
        scope: 'userA',
        legIndex: 1,
        createdAtMs: now + 1,
      },
      {
        id: 'seed-3',
        text: 'Review notes & wrap up cleanly at the Summit',
        done: false,
        scope: 'shared',
        legIndex: 2,
        createdAtMs: now + 2,
      },
    ],
    notes: {
      shared: '',
      userA: '',
      userB: '',
    },
    journal: [],
    rev: 1,
    updatedAtMs: now,
  };
}

function getTotalDurationMs(config) {
  const pre = Math.max(0, Number(config.preStartSeconds || 0)) * 1000;
  const focus = Math.max(1, Number(config.focusMinutes || 50)) * 60 * 1000;
  const brk = Math.max(0, Number(config.breakMinutes || 10)) * 60 * 1000;
  const rounds = Math.max(1, Math.min(8, Number(config.rounds || 3)));
  const breakCount = config.includeFinalBreak ? rounds : Math.max(0, rounds - 1);
  return pre + rounds * focus + breakCount * brk;
}

function applyTimerAction(timer, action, payload = {}, actor = 'unknown') {
  const now = Date.now();
  const totalMs = getTotalDurationMs(timer.config);
  const currentElapsed =
    timer.status === 'running' && timer.startedAtMs
      ? Math.min(totalMs, timer.elapsedMs + Math.max(0, now - timer.startedAtMs))
      : timer.elapsedMs;

  if (action === 'start') {
    if (currentElapsed >= totalMs) {
      timer.elapsedMs = 0;
    } else {
      timer.elapsedMs = currentElapsed;
    }
    timer.status = 'running';
    timer.startedAtMs = now;
  } else if (action === 'pause') {
    if (timer.status === 'running') {
      timer.elapsedMs = currentElapsed;
      timer.startedAtMs = null;
      timer.status = currentElapsed >= totalMs ? 'completed' : 'paused';
    }
  } else if (action === 'toggle') {
    if (timer.status === 'running') {
      timer.elapsedMs = currentElapsed;
      timer.startedAtMs = null;
      timer.status = currentElapsed >= totalMs ? 'completed' : 'paused';
    } else {
      timer.elapsedMs = currentElapsed >= totalMs ? 0 : currentElapsed;
      timer.startedAtMs = now;
      timer.status = 'running';
    }
  } else if (action === 'reset') {
    timer.status = 'ready';
    timer.elapsedMs = 0;
    timer.startedAtMs = null;
  } else if (action === 'seek') {
    const targetMs = Math.max(0, Math.min(totalMs, Number(payload.elapsedMs || 0)));
    timer.elapsedMs = targetMs;
    if (targetMs >= totalMs) {
      timer.status = 'completed';
      timer.startedAtMs = null;
    } else if (timer.status === 'running') {
      timer.startedAtMs = now;
    } else if (targetMs === 0) {
      timer.status = 'ready';
      timer.startedAtMs = null;
    } else {
      timer.status = 'paused';
      timer.startedAtMs = null;
    }
  } else if (action === 'skip') {
    const pre = Math.max(0, Number(timer.config.preStartSeconds || 0)) * 1000;
    const focus = Math.max(1, Number(timer.config.focusMinutes || 50)) * 60 * 1000;
    const brk = Math.max(0, Number(timer.config.breakMinutes || 10)) * 60 * 1000;
    const rounds = Math.max(1, Math.min(8, Number(timer.config.rounds || 3)));
    const boundaries = [];
    let cursor = 0;
    if (pre > 0) {
      cursor += pre;
      boundaries.push(cursor);
    }
    for (let i = 0; i < rounds; i++) {
      cursor += focus;
      boundaries.push(cursor);
      if (brk > 0 && (i < rounds - 1 || timer.config.includeFinalBreak)) {
        cursor += brk;
        boundaries.push(cursor);
      }
    }
    const next = boundaries.find((b) => b > currentElapsed + 300);
    if (next === undefined || next >= totalMs) {
      timer.elapsedMs = totalMs;
      timer.status = 'completed';
      timer.startedAtMs = null;
    } else {
      timer.elapsedMs = next;
      if (timer.status === 'running') {
        timer.startedAtMs = now;
      } else {
        timer.status = 'paused';
        timer.startedAtMs = null;
      }
    }
  } else if (action === 'configure' && payload.config) {
    const c = payload.config;
    timer.config = {
      presetId: clampStr(c.presetId, 40, 'custom'),
      focusMinutes: Math.max(1, Math.min(180, Math.round(Number(c.focusMinutes || 50)))),
      breakMinutes: Math.max(0, Math.min(60, Math.round(Number(c.breakMinutes || 10)))),
      rounds: Math.max(1, Math.min(8, Math.round(Number(c.rounds || 3)))),
      preStartSeconds: Math.max(0, Math.min(60, Math.round(Number(c.preStartSeconds ?? 5)))),
      includeFinalBreak: Boolean(c.includeFinalBreak),
      autoAdvance: c.autoAdvance !== false,
    };
    timer.status = 'ready';
    timer.elapsedMs = 0;
    timer.startedAtMs = null;
  } else if (action === 'complete') {
    timer.elapsedMs = totalMs;
    timer.status = 'completed';
    timer.startedAtMs = null;
  }

  timer.rev += 1;
  timer.updatedBy = actor;
  timer.updatedAtMs = now;
}

// Persistent room store
const rooms = new Map();
/** @type {Map<string, Map<string, { ws: import('ws').WebSocket, meta: any }>>} */
const roomClients = new Map();

function loadRoomsFromDisk() {
  try {
    if (!fs.existsSync(DATA_FILE)) return;
    const raw = fs.readFileSync(DATA_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      for (const [id, state] of Object.entries(parsed)) {
        if (state && typeof state === 'object') {
          state.devices = []; // ephemeral live presence
          rooms.set(sanitizeRoomId(id), state);
        }
      }
    }
    console.log(`[store] Loaded ${rooms.size} room(s) from disk.`);
  } catch (err) {
    console.warn('[store] Failed to load rooms.json:', err.message);
  }
}

let saveTimer = null;
function scheduleSave() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      const serializable = {};
      for (const [id, state] of rooms.entries()) {
        serializable[id] = { ...state, devices: [] };
      }
      const tmp = `${DATA_FILE}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(serializable, null, 2), 'utf-8');
      fs.renameSync(tmp, DATA_FILE);
    } catch (err) {
      console.warn('[store] Failed to persist rooms.json:', err.message);
    }
  }, 700);
}

function getOrCreateRoom(roomId) {
  const id = sanitizeRoomId(roomId);
  if (!rooms.has(id)) {
    rooms.set(id, createRoomState(id));
    scheduleSave();
  }
  return rooms.get(id);
}

function getLiveDevices(roomId) {
  const clients = roomClients.get(roomId);
  if (!clients) return [];
  return Array.from(clients.values()).map((entry) => entry.meta);
}

function getRoomPayload(roomId) {
  const room = getOrCreateRoom(roomId);
  return {
    ...room,
    devices: getLiveDevices(roomId),
  };
}

function broadcast(roomId, message, excludeWs = null) {
  const clients = roomClients.get(roomId);
  if (!clients) return;
  const serialized = JSON.stringify({ ...message, serverNow: Date.now() });
  for (const { ws } of clients.values()) {
    if (ws !== excludeWs && ws.readyState === 1) {
      ws.send(serialized);
    }
  }
}

function broadcastRoomState(roomId) {
  const room = getRoomPayload(roomId);
  broadcast(roomId, { type: 'room:state', room });
}

function getLanIps() {
  const nets = os.networkInterfaces();
  const ips = [];
  for (const iface of Object.values(nets)) {
    if (!iface) continue;
    for (const info of iface) {
      if (info.family === 'IPv4' && !info.internal) {
        ips.push(info.address);
      }
    }
  }
  // Prefer private LAN ranges first
  ips.sort((a, b) => {
    const score = (ip) =>
      ip.startsWith('192.168.') ? 0 : ip.startsWith('10.') ? 1 : ip.startsWith('172.') ? 2 : 3;
    return score(a) - score(b);
  });
  return ips;
}

function getTotalClients() {
  let count = 0;
  for (const clients of roomClients.values()) {
    count += clients.size;
  }
  return count;
}

function buildPairingInfo() {
  const lanIps = getLanIps();
  const port = PORT;
  const urls = lanIps.map((ip) => `http://${ip}:${port}`);
  if (urls.length === 0) urls.push(`http://localhost:${port}`);
  return {
    port,
    lanIps,
    urls,
    clientsCount: getTotalClients(),
    roomsCount: rooms.size,
    uptimeSec: Math.floor(process.uptime()),
    online: true,
  };
}

function serveStatic(req, res, pathname) {
  const safePath = path.normalize(pathname).replace(/^(\.\.[/\\])+/, '');
  let filePath = path.join(DIST_DIR, safePath === '/' ? 'index.html' : safePath);

  if (!filePath.startsWith(DIST_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    // SPA fallback for client routes
    const fallback = path.join(DIST_DIR, 'index.html');
    if (fs.existsSync(fallback)) {
      filePath = fallback;
    } else {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Frontend build not found. Run "npm run build" first, or use "npm run dev".');
      return;
    }
  }

  const ext = path.extname(filePath).toLowerCase();
  const mime = MIME_TYPES[ext] || 'application/octet-stream';
  const noCache = ext === '.html' || path.basename(filePath) === 'sw.js' || ext === '.webmanifest';
  res.writeHead(200, {
    'Content-Type': mime,
    'Cache-Control': noCache ? 'no-cache' : 'public, max-age=86400',
  });
  fs.createReadStream(filePath).pipe(res);
}

loadRoomsFromDisk();
getOrCreateRoom('SUMMIT-101');

const server = http.createServer((req, res) => {
  const parsedUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const pathname = parsedUrl.pathname;

  if (pathname.startsWith('/api/')) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    if (pathname === '/api/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, serverNow: Date.now() }));
      return;
    }

    if (pathname === '/api/info') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(buildPairingInfo()));
      return;
    }

    if (pathname.startsWith('/api/rooms/')) {
      const roomId = sanitizeRoomId(pathname.slice('/api/rooms/'.length));
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ room: getRoomPayload(roomId), serverNow: Date.now() }));
      return;
    }

    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Not found' }));
    return;
  }

  serveStatic(req, res, pathname);
});

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: MAX_PAYLOAD_BYTES });

wss.on('connection', (ws) => {
  let currentRoomId = null;
  let currentDeviceId = null;
  let alive = true;
  let lastPingSentAt = Date.now();

  ws.on('pong', () => {
    alive = true;
    if (currentRoomId && currentDeviceId) {
      const clients = roomClients.get(currentRoomId);
      const entry = clients?.get(currentDeviceId);
      if (entry) {
        entry.meta.pingMs = Math.max(1, Date.now() - lastPingSentAt);
        entry.meta.lastSeenMs = Date.now();
      }
    }
  });

  const detach = () => {
    if (!currentRoomId || !currentDeviceId) return;
    const clients = roomClients.get(currentRoomId);
    if (clients && clients.get(currentDeviceId)?.ws === ws) {
      clients.delete(currentDeviceId);
      if (clients.size === 0) roomClients.delete(currentRoomId);
      broadcastRoomState(currentRoomId);
    }
    currentRoomId = null;
    currentDeviceId = null;
  };

  ws.on('message', (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw.toString('utf-8'));
    } catch {
      return;
    }
    if (!msg || typeof msg !== 'object') return;

    if (msg.type === 'ping') {
      ws.send(JSON.stringify({ type: 'pong', clientTime: msg.clientTime, serverNow: Date.now() }));
      if (currentRoomId && currentDeviceId) {
        const entry = roomClients.get(currentRoomId)?.get(currentDeviceId);
        if (entry) entry.meta.lastSeenMs = Date.now();
      }
      return;
    }

    if (msg.type === 'join') {
      detach();
      const roomId = sanitizeRoomId(msg.roomId);
      const deviceId = clampStr(msg.deviceId, 64, `dev-${Math.random().toString(36).slice(2, 10)}`);
      const userId = VALID_USERS.has(msg.userId) ? msg.userId : 'userA';
      const deviceClass = VALID_DEVICE_CLASSES.has(msg.deviceClass) ? msg.deviceClass : 'desktop';
      const room = getOrCreateRoom(roomId);
      const user = room.users[userId];
      const pinnedInterface =
        msg.pinnedInterface && VALID_INTERFACES.has(msg.pinnedInterface) ? msg.pinnedInterface : null;
      const activeInterface =
        msg.activeInterface && VALID_INTERFACES.has(msg.activeInterface)
          ? msg.activeInterface
          : pinnedInterface || user.deviceInterfaces[deviceClass] || user.defaultInterface;

      currentRoomId = roomId;
      currentDeviceId = deviceId;

      if (!roomClients.has(roomId)) roomClients.set(roomId, new Map());
      roomClients.get(roomId).set(deviceId, {
        ws,
        meta: {
          deviceId,
          userId,
          deviceName: clampStr(msg.deviceName, 48, deviceClass === 'mobile' ? 'Phone' : 'Laptop'),
          deviceClass,
          activeInterface,
          pinnedInterface,
          connectedAtMs: Date.now(),
          lastSeenMs: Date.now(),
          pingMs: 0,
          browserLabel: clampStr(msg.browserLabel, 40, 'App'),
        },
      });

      ws.send(
        JSON.stringify({
          type: 'joined',
          room: getRoomPayload(roomId),
          deviceId,
          serverNow: Date.now(),
        })
      );
      broadcastRoomState(roomId);
      return;
    }

    if (!currentRoomId || !currentDeviceId) return;
    const room = getOrCreateRoom(currentRoomId);
    const clients = roomClients.get(currentRoomId);
    const selfEntry = clients?.get(currentDeviceId);
    if (!selfEntry) return;
    selfEntry.meta.lastSeenMs = Date.now();

    switch (msg.type) {
      case 'device:update': {
        if (typeof msg.deviceName === 'string') {
          selfEntry.meta.deviceName = clampStr(msg.deviceName, 48, selfEntry.meta.deviceName);
        }
        if (VALID_USERS.has(msg.userId)) {
          selfEntry.meta.userId = msg.userId;
        }
        if (VALID_DEVICE_CLASSES.has(msg.deviceClass)) {
          selfEntry.meta.deviceClass = msg.deviceClass;
        }
        if (msg.pinnedInterface === null) {
          selfEntry.meta.pinnedInterface = null;
        } else if (VALID_INTERFACES.has(msg.pinnedInterface)) {
          selfEntry.meta.pinnedInterface = msg.pinnedInterface;
        }
        if (VALID_INTERFACES.has(msg.activeInterface)) {
          selfEntry.meta.activeInterface = msg.activeInterface;
        }
        broadcastRoomState(currentRoomId);
        break;
      }

      case 'device:set_interface': {
        const target = clients?.get(msg.targetDeviceId);
        if (target && VALID_INTERFACES.has(msg.interfaceMode)) {
          target.meta.pinnedInterface = msg.interfaceMode;
          target.meta.activeInterface = msg.interfaceMode;
          if (target.ws.readyState === 1) {
            target.ws.send(
              JSON.stringify({
                type: 'device:interface_assigned',
                interfaceMode: msg.interfaceMode,
                fromName: clampStr(room.users[selfEntry.meta.userId]?.name, 32, 'Partner'),
                serverNow: Date.now(),
              })
            );
          }
          broadcastRoomState(currentRoomId);
        }
        break;
      }

      case 'device:set_user': {
        const target = clients?.get(msg.targetDeviceId);
        if (target && VALID_USERS.has(msg.userId)) {
          target.meta.userId = msg.userId;
          const user = room.users[msg.userId];
          if (!target.meta.pinnedInterface) {
            target.meta.activeInterface = user.deviceInterfaces[target.meta.deviceClass] || user.defaultInterface;
          }
          if (target.ws.readyState === 1) {
            target.ws.send(
              JSON.stringify({
                type: 'device:user_assigned',
                userId: msg.userId,
                serverNow: Date.now(),
              })
            );
          }
          broadcastRoomState(currentRoomId);
        }
        break;
      }

      case 'room:update_meta': {
        if (typeof msg.roomName === 'string') {
          room.roomName = clampStr(msg.roomName, 60, room.roomName);
        }
        if (msg.syncMode === 'shared' || msg.syncMode === 'independent') {
          room.syncMode = msg.syncMode;
        }
        if (VALID_WORLDS.has(msg.sharedWorldId)) {
          room.sharedWorldId = msg.sharedWorldId;
        }
        room.rev += 1;
        room.updatedAtMs = Date.now();
        scheduleSave();
        broadcastRoomState(currentRoomId);
        break;
      }

      case 'user:update': {
        const uid = VALID_USERS.has(msg.userId) ? msg.userId : selfEntry.meta.userId;
        const user = room.users[uid];
        const p = msg.patch || {};
        if (typeof p.name === 'string' && p.name.trim()) {
          user.name = clampStr(p.name.trim(), 28, user.name);
          user.initials = user.name
            .split(/\s+/)
            .map((w) => w[0])
            .join('')
            .slice(0, 2)
            .toUpperCase();
        }
        if (typeof p.initials === 'string' && p.initials.trim()) {
          user.initials = clampStr(p.initials.trim().toUpperCase(), 3, user.initials);
        }
        if (typeof p.accent === 'string') user.accent = clampStr(p.accent, 24, user.accent);
        if (typeof p.statusText === 'string') user.statusText = clampStr(p.statusText, 64, '');
        if (VALID_INTERFACES.has(p.defaultInterface)) user.defaultInterface = p.defaultInterface;
        if (p.deviceInterfaces && typeof p.deviceInterfaces === 'object') {
          for (const dc of ['desktop', 'tablet', 'mobile']) {
            if (VALID_INTERFACES.has(p.deviceInterfaces[dc])) {
              user.deviceInterfaces[dc] = p.deviceInterfaces[dc];
            }
          }
        }
        if (VALID_WORLDS.has(p.worldId)) user.worldId = p.worldId;
        if (['thin-sans', 'serif', 'mono', 'rounded'].includes(p.clockStyle)) user.clockStyle = p.clockStyle;
        if (['top-left', 'top-right', 'center', 'bottom-left'].includes(p.hudPosition)) user.hudPosition = p.hudPosition;
        if (typeof p.showMapLabels === 'boolean') user.showMapLabels = p.showMapLabels;
        if (typeof p.showPartnerOrb === 'boolean') user.showPartnerOrb = p.showPartnerOrb;
        if (typeof p.receivePings === 'boolean') user.receivePings = p.receivePings;
        if (typeof p.breathingGuide === 'boolean') user.breathingGuide = p.breathingGuide;

        // Reflect default device interface change on connected non-pinned devices of this user
        for (const entry of clients.values()) {
          if (entry.meta.userId === uid && !entry.meta.pinnedInterface) {
            entry.meta.activeInterface = user.deviceInterfaces[entry.meta.deviceClass] || user.defaultInterface;
          }
        }

        room.rev += 1;
        room.updatedAtMs = Date.now();
        scheduleSave();
        broadcastRoomState(currentRoomId);
        break;
      }

      case 'timer:action': {
        const target =
          msg.target === 'userA' || msg.target === 'userB' || msg.target === 'shared'
            ? msg.target
            : room.syncMode === 'shared'
              ? 'shared'
              : selfEntry.meta.userId;
        const timerObj = target === 'shared' ? room.sharedTimer : room.userTimers[target];
        const actorName = room.users[selfEntry.meta.userId]?.name || selfEntry.meta.deviceName;
        applyTimerAction(timerObj, msg.action, msg.payload || {}, actorName);
        room.rev += 1;
        room.updatedAtMs = Date.now();
        scheduleSave();
        broadcastRoomState(currentRoomId);
        break;
      }

      case 'tasks:set': {
        if (Array.isArray(msg.tasks)) {
          room.tasks = msg.tasks.slice(0, 120).map((t) => ({
            id: clampStr(t.id, 48, `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`),
            text: clampStr(t.text, 160, ''),
            done: Boolean(t.done),
            scope: t.scope === 'userA' || t.scope === 'userB' ? t.scope : 'shared',
            legIndex: Number.isFinite(Number(t.legIndex)) ? Math.max(-1, Math.min(7, Number(t.legIndex))) : -1,
            createdAtMs: Number(t.createdAtMs) || Date.now(),
          }));
          room.rev += 1;
          room.updatedAtMs = Date.now();
          scheduleSave();
          broadcastRoomState(currentRoomId);
        }
        break;
      }

      case 'notes:update': {
        const scope = msg.scope === 'userA' || msg.scope === 'userB' ? msg.scope : 'shared';
        room.notes[scope] = clampStr(msg.content, 50000, '');
        room.rev += 1;
        room.updatedAtMs = Date.now();
        scheduleSave();
        broadcast(currentRoomId, { type: 'notes:updated', scope, content: room.notes[scope], rev: room.rev }, ws);
        break;
      }

      case 'journal:add': {
        const e = msg.entry;
        if (e && typeof e === 'object') {
          const entry = {
            id: clampStr(e.id, 48, `j-${Date.now()}`),
            userId: e.userId === 'userA' || e.userId === 'userB' ? e.userId : 'both',
            worldId: VALID_WORLDS.has(e.worldId) ? e.worldId : 'sea-to-summit',
            presetName: clampStr(e.presetName, 40, 'Classic Summit'),
            focusMinutes: Math.max(1, Math.min(600, Number(e.focusMinutes || 50))),
            roundsCompleted: Math.max(1, Math.min(20, Number(e.roundsCompleted || 1))),
            peakElevation: Math.max(0, Number(e.peakElevation || 0)),
            metricUnit: clampStr(e.metricUnit, 8, 'M'),
            note: clampStr(e.note, 500, ''),
            completedAtMs: Number(e.completedAtMs) || Date.now(),
          };
          room.journal.unshift(entry);
          room.journal = room.journal.slice(0, 200);
          room.rev += 1;
          room.updatedAtMs = Date.now();
          scheduleSave();
          broadcastRoomState(currentRoomId);
        }
        break;
      }

      case 'ping:send': {
        const sender = room.users[selfEntry.meta.userId];
        const ping = {
          id: `p-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          fromUserId: selfEntry.meta.userId,
          fromName: sender?.name || 'Partner',
          toUserId: msg.toUserId === 'userA' || msg.toUserId === 'userB' ? msg.toUserId : 'all',
          kind: ['wave', 'cheer', 'break', 'focus', 'summit'].includes(msg.kind) ? msg.kind : 'wave',
          text: clampStr(msg.text, 80, ''),
          color: clampStr(msg.color, 24, '#e6b85c'),
          createdAtMs: Date.now(),
        };
        broadcast(currentRoomId, { type: 'ping:received', ping });
        break;
      }

      default:
        break;
    }
  });

  ws.on('close', detach);
  ws.on('error', detach);
});

const heartbeat = setInterval(() => {
  for (const [roomId, clients] of roomClients.entries()) {
    for (const [deviceId, entry] of clients.entries()) {
      if (Date.now() - entry.meta.lastSeenMs > 70000) {
        try {
          entry.ws.terminate();
        } catch {
          // ignore
        }
        clients.delete(deviceId);
        broadcastRoomState(roomId);
      } else if (entry.ws.readyState === 1) {
        entry.ws.ping();
      }
    }
  }
  const now = Date.now();
  // Keep timestamp fresh for RTT estimate on next pong
  // (simple ping/pong is handled by client-initiated `ping` messages too)
  void now;
}, 25000);

wss.on('close', () => clearInterval(heartbeat));

server.listen(PORT, '0.0.0.0', () => {
  const info = buildPairingInfo();
  console.log('');
  console.log('  PomoDora — 4K Diorama Pomodoro by NRMT');
  console.log('  --------------------------------------');
  console.log(`  Local:   http://localhost:${PORT}`);
  for (const u of info.urls) {
    console.log(`  Network: ${u}  (Open on phone / 2nd device)`);
  }
  if (IS_DEV) {
    console.log('  Mode:    Development API + WebSocket server');
  }
  console.log('');
});
