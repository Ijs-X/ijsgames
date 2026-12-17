'use strict';
// ============================================================================
// LUMI — motor dos feixes de luz (usado pelo jogo e pelo gerador de fases)
// Direções: 0 = direita, 1 = baixo, 2 = esquerda, 3 = cima
// Cores como máscara de bits: R=1, G=2, B=4 (amarelo=3, ciano=6, magenta=5, branco=7)
// ============================================================================
const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];
const COLOR_NAMES = { 1: 'vermelho', 2: 'verde', 3: 'amarelo', 4: 'azul', 5: 'magenta', 6: 'ciano', 7: 'branco' };
// espelho "/" (o=0) e "\" (o=1)
function reflect(d, o) { return o === 0 ? 3 - d : d ^ 1; }

function cloneGrid(g) { return g.map((row) => row.map((c) => (c ? Object.assign({}, c) : null))); }

// Traça todos os feixes. Retorna segmentos (para desenhar) e quanto de cor cada alvo recebeu.
function trace(level, grid) {
  const W = level.w, H = level.h;
  const segs = [], hits = {}, visited = new Set();
  const queue = [];
  const portals = {};
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const c = grid[y][x];
    if (!c) continue;
    if (c.t === 'src') queue.push({ x, y, d: c.d, m: c.c, fromSrc: true });
    if (c.t === 'por') (portals[c.id] = portals[c.id] || []).push({ x, y });
  }
  let guard = 0;
  while (queue.length && guard++ < 4000) {
    const b = queue.shift();
    let { x, y, d, m } = b;
    let sx = x, sy = y;          // início do segmento atual
    let steps = 0;
    for (;;) {
      const key = x + ',' + y + ',' + d + ',' + m;
      if (visited.has(key)) { segs.push({ x1: sx, y1: sy, x2: x, y2: y, m, end: 'loop' }); break; }
      visited.add(key);
      const nx = x + DX[d], ny = y + DY[d];
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) { segs.push({ x1: sx, y1: sy, x2: x + DX[d] * 0.5, y2: y + DY[d] * 0.5, m, end: 'out' }); break; }
      const c = grid[ny][nx];
      x = nx; y = ny; steps++;
      if (!c || c.t === 'gap') continue;
      if (c.t === 'wall' || c.t === 'src') { segs.push({ x1: sx, y1: sy, x2: x - DX[d] * 0.5, y2: y - DY[d] * 0.5, m, end: 'wall' }); break; }
      if (c.t === 'tgt') {
        segs.push({ x1: sx, y1: sy, x2: x, y2: y, m, end: 'tgt' });
        const k = x + ',' + y; hits[k] = (hits[k] || 0) | m; break;
      }
      if (c.t === 'mir') {
        segs.push({ x1: sx, y1: sy, x2: x, y2: y, m });
        d = reflect(d, c.o); sx = x; sy = y; continue;
      }
      if (c.t === 'spl') {
        segs.push({ x1: sx, y1: sy, x2: x, y2: y, m });
        queue.push({ x, y, d: reflect(d, c.o), m });
        sx = x; sy = y; continue;
      }
      if (c.t === 'fil') {
        const nm = m & c.c;
        segs.push({ x1: sx, y1: sy, x2: x, y2: y, m });
        if (!nm) break;
        m = nm; sx = x; sy = y; continue;
      }
      if (c.t === 'por') {
        segs.push({ x1: sx, y1: sy, x2: x, y2: y, m, end: 'por' });
        const pair = (portals[c.id] || []).find((p) => p.x !== x || p.y !== y);
        if (!pair) break;
        x = pair.x; y = pair.y; sx = x; sy = y; continue;
      }
    }
  }
  // estado dos alvos
  const targets = [];
  let allLit = true;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const c = grid[y][x];
    if (c && c.t === 'tgt') {
      const got = hits[x + ',' + y] || 0;
      const lit = got === c.need;
      targets.push({ x, y, need: c.need, got, lit });
      if (!lit) allLit = false;
    }
  }
  return { segs, targets, solved: allLit && targets.length > 0 };
}

// Células por onde a luz passa e onde dá para colocar peça
function beamCells(level, grid, segs) {
  const cells = new Set();
  for (const s of segs) {
    const x1 = Math.round(s.x1), y1 = Math.round(s.y1), x2 = Math.round(s.x2), y2 = Math.round(s.y2);
    const dx = Math.sign(x2 - x1), dy = Math.sign(y2 - y1);
    let x = x1, y = y1, n = 0;
    while (n++ < 40) {
      if (x >= 0 && y >= 0 && x < level.w && y < level.h && !grid[y][x]) cells.add(x + ',' + y);
      if (x === x2 && y === y2) break;
      x += dx; y += dy;
    }
  }
  return [...cells].map((k) => k.split(',').map(Number));
}

// Peças do inventário -> variações que dá para colocar
const PIECE_VARIANTS = {
  mir: [{ t: 'mir', o: 0 }, { t: 'mir', o: 1 }],
  spl: [{ t: 'spl', o: 0 }, { t: 'spl', o: 1 }],
  filR: [{ t: 'fil', c: 1 }], filG: [{ t: 'fil', c: 2 }], filB: [{ t: 'fil', c: 4 }],
};

// Solucionador: tenta colocar as peças do inventário só onde a luz passa
function solve(level, opts = {}) {
  const maxNodes = opts.maxNodes || 200000;
  let nodes = 0;
  const base = cloneGrid(level.grid);
  const rot = [];
  for (let y = 0; y < level.h; y++) for (let x = 0; x < level.w; x++) { const c = base[y][x]; if (c && c.rot) rot.push(c); }
  const inv = Object.assign({}, level.inv || {});
  const seen = new Set();
  let best = null;
  function key(grid) { let s = ''; for (const row of grid) for (const c of row) s += c ? (c.t[0] + (c.o ?? '') + (c.c ?? '')) : '.'; return s; }
  function dfs(grid, inv, placed) {
    if (++nodes > maxNodes) return false;
    const r = trace(level, grid);
    if (r.solved) { best = placed.slice(); return true; }
    const left = Object.keys(inv).filter((k) => inv[k] > 0);
    if (!left.length) return false;
    const k0 = key(grid); if (seen.has(k0)) return false; seen.add(k0);
    for (const [x, y] of beamCells(level, grid, r.segs)) {
      for (const type of left) for (const v of PIECE_VARIANTS[type]) {
        grid[y][x] = Object.assign({ placed: true, kind: type }, v); inv[type]--; placed.push({ x, y, kind: type, o: v.o });
        const ok = dfs(grid, inv, placed);
        grid[y][x] = null; inv[type]++; placed.pop();
        if (ok) return true;
      }
    }
    return false;
  }
  // combinações dos espelhos giráveis
  const combos = 1 << rot.length;
  for (let m = 0; m < combos && !best; m++) {
    rot.forEach((c, i) => { c.o = (m >> i) & 1; });
    seen.clear();
    if (dfs(base, inv, [])) { best = { pieces: best, rot: rot.map((c) => c.o) }; break; }
  }
  return { solution: best, nodes };
}

if (typeof module !== 'undefined') module.exports = { DX, DY, reflect, trace, solve, cloneGrid, beamCells, PIECE_VARIANTS, COLOR_NAMES };
