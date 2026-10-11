#!/usr/bin/env node
// A pretend friend for testing online play on a single device (dev tool, not shipped).
//
//   node tools/friend-bot.mjs join <6-digit code>   join a room created in the app
//   node tools/friend-bot.mjs host                  create a room and print its code
//
// Options via environment: API (default http://localhost:8080), RT (default ws://localhost:8085/ws/v1),
// DELAY_MS between moves (default 800). Requires Node 22+ (built-in fetch and WebSocket).
const API = process.env.API ?? 'http://localhost:8080';
const RT = process.env.RT ?? 'ws://localhost:8085/ws/v1';
const DELAY_MS = Number(process.env.DELAY_MS ?? 800);
const QUICK = {
  players: 2,
  tokensPerPlayer: 2,
  entryRolls: [6],
  extraTurnOnSix: true,
  forfeitAfterConsecutiveSixes: 3,
  extraTurnOnCapture: true,
  extraTurnOnHome: true,
  safeSquares: [0, 8, 13, 21, 26, 34, 39, 47],
  endCondition: 'firstFinisher',
  teams: false,
};

const [mode, code] = process.argv.slice(2);
if (!(mode === 'host' || (mode === 'join' && /^\d{6}$/.test(code ?? '')))) {
  console.error('usage: friend-bot.mjs host | friend-bot.mjs join <6-digit code>');
  process.exit(2);
}

const response = await fetch(`${API}/api/v1/auth/guest`, { method: 'POST' });
if (!response.ok) {
  console.error(`guest sign-in failed: HTTP ${response.status}`);
  process.exit(1);
}
const { accessToken } = await response.json();
const ws = new WebSocket(RT, { headers: { Authorization: `Bearer ${accessToken}` } });
const send = (type, payload, extra = {}) =>
  ws.send(JSON.stringify({ type, version: 1, ...extra, payload }));

ws.onopen = () => {
  if (mode === 'host') {
    send('room.create', { game: 'ludo', config: QUICK });
  } else {
    send('room.join', { code });
  }
};

ws.onmessage = event => {
  const message = JSON.parse(event.data);
  const body = message.payload ?? {};
  if (message.type === 'room.created') {
    console.log(`room code: ${body.code}  (enter it in the app: Play with a friend → Join)`);
  } else if (message.type === 'error') {
    console.error(`server error: ${body.code} ${body.message}`);
    if (body.code !== 'STALE_SEQ') process.exit(1);
  } else if (message.type === 'match.update') {
    for (const e of body.events ?? []) console.log('  event', JSON.stringify(e));
    if (body.over) {
      const winner = body.state.finished[0];
      console.log(winner === body.you ? 'friend-bot won' : 'you won!');
      ws.close();
      return;
    }
    const legal = body.legal ?? [];
    if (legal.length > 0) {
      const move = legal[legal.length - 1];
      setTimeout(() => send('match.move', { move }, { matchId: body.matchId, seq: body.seq }), DELAY_MS);
    }
  }
};

ws.onclose = () => process.exit(0);
ws.onerror = () => {
  console.error(`cannot reach ${RT}; is realtime-app running?`);
  process.exit(1);
};
