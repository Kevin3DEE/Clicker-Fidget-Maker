import { makeTexture } from './texture.js';
// Geometry core for the clicker maker. Units are millimetres, Z is up.
// Everything here is plain data in, plain data out, so it can be tested without a page.

export const SW = {            // Cherry MX style switch, measured from the top of the plate
  above: 6.6,                  // plate to top of housing
  stem: 3.6,                   // stem above housing
  travel: 4,
  below: 9,                    // room for housing bottom and pins
  recess: 2.2,                 // plate sits this far below the seam
  gap: 4.4                     // seam to underside of the button, at rest
};
export const BODY_MIN = SW.recess + SW.below + 1.2;  // 12.4
// "make" chooses between a clicker and a plain piece without a switch. Either can also be a can opener, a keychain and a magnet.
export const plain = p => !!p.make && p.make !== 'clicker';
const tidy = p => plain(p) ? { ...p, style: 'solid', role: 'whole', btnShape: 'match', count: 1, lift: 0 } : p;
export const slotTop = p => p.opener && (plain(p) || p.style !== 'plunger') ? p.openLip + p.openH : 0;     // can opener slot under the switch
export const magDeep = p => p.magnet && (plain(p) || p.style !== 'plunger') ? p.magT + .2 : 0;     // magnet pockets, open underneath
const baseTop = p => Math.max(slotTop(p), magDeep(p));
export const bodyMin = p => BODY_MIN + (baseTop(p) ? baseTop(p) + .2 : 0);
// ways to set out n points one step apart: rows at two angles, a ring, blocks, and a square with one in the middle
function layouts(n, kind) {
  if (n === 1) return [[[0, 0]]];
  const row = Array.from({ length: n }, (_, i) => i - (n - 1) / 2), out = [], any = kind === 'auto';
  if (any || kind === 'row') out.push(row.map(x => [x, 0]));
  if (any || kind === 'column') out.push(row.map(y => [0, y]));
  if ((any || kind === 'ring') && n > 2) for (const t of [90, 90 + 180 / n, 0, 180 / n]) out.push(row.map((_, i) => { const a = (t + i * 360 / n) * Math.PI / 180, r = .5 / Math.sin(Math.PI / n); return [Math.cos(a) * r, Math.sin(a) * r]; }));
  if (kind === 'ring' && n === 2) out.push([[-.5, 0], [.5, 0]]);
  if (any && n > 3) {
    for (let c = 2; c <= n / 2; c++) if (n % c === 0) for (const k of [1, 1.5, 2, 3]) { const r = n / c; for (const [a, b] of [[k, 1], [1, k]]) out.push(row.map((_, i) => [(i % c - (c - 1) / 2) * a, (Math.floor(i / c) - (r - 1) / 2) * b])); }
    if (n === 5) out.push([[0, 0], ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(v => v.map(q => q * Math.SQRT1_2))]);
  }
  return out;
}
export const BTN_MIN = 6;
export const SINK = SW.gap + 6;   // rim height above the switch seat on models: the gap plus 6 mm of guidance
const sunk = p => p.style === 'split' && p.seat === 'in';
const shaped = p => p.style === 'split' && !!p.btnShape && p.btnShape !== 'match';
export const switches = p => p.style === 'plunger' ? 1 : Math.max(1, p.count || 1);
export const minPitch = p => shaped(p) ? Math.max(19.05, Math.max(minWidth(p.btnShape), p.btnW) + 2 * p.slack + 1.6) : 19.05;
export function spots(p) {
  const n = switches(p), d = Math.max(minPitch(p), p.pitch || 0), cols = p.layout === 'column' ? 1 : p.layout === 'grid' ? Math.ceil(Math.sqrt(n)) : n, rows = Math.ceil(n / cols);
  return Array.from({ length: n }, (_, i) => { const r = Math.floor(i / cols), inRow = r === rows - 1 ? n - r * cols : cols; return [(i % cols - (inRow - 1) / 2) * d, ((rows - 1) / 2 - r) * d]; });
}
export const minWidth = shape => shape === 'circle' ? 23.5 : 19;   // smallest button that still covers the switch

/* ---------- picture to polygons ---------- */

export function contours(field, w, h, level = .5) {
  const W = w + 2, H = h + 2, f = new Float32Array(W * H);
  for (let y = 0; y < h; y++) f.set(field.subarray(y * w, y * w + w), (y + 1) * W + 1);
  const next = new Map(), pts = new Map();
  const T = (x, y) => (y * W + x) * 2, L = (x, y) => (y * W + x) * 2 + 1;
  const put = (k, x, y, a, b, vert) => {
    if (pts.has(k)) return;
    const t = Math.min(.999, Math.max(.001, (level - a) / (b - a)));
    pts.set(k, vert ? [x - 1, y + t - 1] : [x + t - 1, y - 1]);
  };
  const table = { 1: 'LT', 14: 'TL', 2: 'TR', 13: 'RT', 4: 'RB', 11: 'BR', 8: 'BL', 7: 'LB', 3: 'LR', 12: 'RL', 6: 'TB', 9: 'BT', 5: 'LTRB', 10: 'TRBL' };
  for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) {
    const i = y * W + x, a = f[i], b = f[i + 1], c = f[i + W + 1], d = f[i + W];
    const s = table[(a > level) | (b > level) << 1 | (c > level) << 2 | (d > level) << 3];
    if (!s) continue;
    const key = { T: T(x, y), L: L(x, y), R: L(x + 1, y), B: T(x, y + 1) };
    for (let j = 0; j < s.length; j += 2) next.set(key[s[j]], key[s[j + 1]]);
    for (const e of s) {
      if (e === 'T') put(key.T, x, y, a, b, false);
      if (e === 'B') put(key.B, x, y + 1, d, c, false);
      if (e === 'L') put(key.L, x, y, a, d, true);
      if (e === 'R') put(key.R, x + 1, y, b, c, true);
    }
  }
  const out = [];
  while (next.size) {
    const start = next.keys().next().value, loop = [];
    let k = start;
    while (next.has(k)) { loop.push(pts.get(k)); const n = next.get(k); next.delete(k); k = n; }
    if (loop.length > 5) out.push(loop);
  }
  return out;
}

// Gaussian-like blur of any strength: three box passes with fractional edges, so the cost doesn't grow with the size
function blur(mask, w, h, sigma) {
  let a = Float32Array.from(mask), b = new Float32Array(w * h);
  if (sigma < .2) return a;
  const R = (Math.sqrt(4 * sigma * sigma + 1) - 1) / 2, r = Math.floor(R), f = R - r, norm = 1 / (2 * R + 1);
  const line = (src, dst, from, step, len) => {
    const at = i => i < 0 || i >= len ? 0 : src[from + i * step]; let sum = 0; for (let i = -r; i <= r; i++) sum += at(i);
    for (let i = 0; i < len; i++) { dst[from + i * step] = (sum + f * (at(i - r - 1) + at(i + r + 1))) * norm; sum += at(i + r + 1) - at(i - r); }
  };
  for (let p = 0; p < 3; p++) { for (let y = 0; y < h; y++) line(a, b, y * w, 1, w); for (let x = 0; x < w; x++) line(b, a, x, w, h); }
  return a;
}
const loopArea = p => { let a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += p[j][0] * p[i][1] - p[i][0] * p[j][1]; return Math.abs(a / 2); };

const lab = (r, g, b) => {     // OKLab, scaled so 1 is roughly one RGB step
  const l = v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; };
  r = l(r); g = l(g); b = l(b);
  const L = Math.cbrt(.4122 * r + .5363 * g + .0515 * b), M = Math.cbrt(.2119 * r + .6807 * g + .1074 * b), S = Math.cbrt(.0883 * r + .2817 * g + .63 * b);
  return [255 * (.2105 * L + .7936 * M - .0041 * S), 255 * (1.978 * L - 2.4286 * M + .4506 * S), 255 * (.0259 * L + .7828 * M - .8087 * S)];
};
const hex = c => '#' + c.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');

// img: {data,width,height}. o: {bg:'auto'|'keep', tol, colors, shape:'follow'|'round'|'circle'}
export function traceImage(img, o) {
  const { data, width: w, height: h } = img, n = w * h, fg = new Uint8Array(n).fill(1);
  let clear = 0;
  for (let i = 0; i < n; i++) if (data[i * 4 + 3] < 128) clear++;
  const hasAlpha = clear > n * .01;
  let note = '';
  // how far edges are evened out, in pixels: more for small pictures that had to be enlarged, less for lettering, which is sharp to begin with
  const long = Math.max(w, h), sigma = (long / 800 * (.5 + (o.smooth ?? 3) * .85) + (Math.min(9, img.up || 1) - 1) * .95) * (img.sharp ? .4 : 1), speck = (long * .006) ** 2;
  const trace = field => contours(field, w, h).filter(l => loopArea(l) > speck);
  if (hasAlpha) for (let i = 0; i < n; i++) fg[i] = data[i * 4 + 3] >= 128 ? 1 : 0;
  else if (o.bg !== 'keep') {
    const edge = [];
    for (let x = 0; x < w; x++) edge.push(x, (h - 1) * w + x);
    for (let y = 1; y < h - 1; y++) edge.push(y * w, y * w + w - 1);
    const med = c => edge.map(i => data[i * 4 + c]).sort((a, b) => a - b)[edge.length >> 1];
    const B = [med(0), med(1), med(2)], t2 = o.tol * o.tol * 3;
    const near = i => (data[i * 4] - B[0]) ** 2 + (data[i * 4 + 1] - B[1]) ** 2 + (data[i * 4 + 2] - B[2]) ** 2 <= t2;
    const q = edge.filter(near);
    for (const i of q) fg[i] = 0;
    while (q.length) {
      const i = q.pop(), x = i % w;
      for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w])
        if (j >= 0 && j < n && fg[j] && near(j)) { fg[j] = 0; q.push(j); }
    }
    let left = 0; for (const v of fg) left += v;
    if (left < n * .01) { fg.fill(1); note = 'Nothing was left after removing the background, so the whole picture is used. Lower the background setting.'; }
  }
  let polys;
  if (o.shape === 'follow') polys = trace(blur(hasAlpha ? Float32Array.from(fg, (_, i) => data[i * 4 + 3] / 255) : fg, w, h, sigma));
  else {
    const cx = w / 2, cy = h / 2, p = [];
    if (o.shape === 'circle') {
      const r = Math.min(w, h) / 2;
      for (let i = 0; i < 96; i++) p.push([cx + r * Math.cos(i * Math.PI / 48), cy + r * Math.sin(i * Math.PI / 48)]);
    } else {
      const r = Math.min(w, h) * .16;
      for (const [sx, sy, a] of [[1, 1, 0], [-1, 1, 90], [-1, -1, 180], [1, -1, 270]]) for (let i = 0; i <= 12; i++) {
        const t = (a + i * 7.5) * Math.PI / 180;
        p.push([cx + sx * (w / 2 - r) + r * Math.cos(t), cy + sy * (h / 2 - r) + r * Math.sin(t)]);
      }
    }
    polys = [p];
  }
  // colours
  const px = [], K = o.colors;
  for (let i = 0; i < n; i++) if (fg[i]) px.push(i);
  const L = new Float32Array(n * 3);
  for (const i of px) L.set(lab(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]), i * 3);
  const regions = [];
  if (px.length && K > 0) {
    const step = Math.max(1, Math.floor(px.length / 8000)), s = px.filter((_, i) => i % step === 0);
    const d2 = (i, c) => (L[i * 3] - c[0]) ** 2 + (L[i * 3 + 1] - c[1]) ** 2 * 2 + (L[i * 3 + 2] - c[2]) ** 2 * 2;
    const at = i => [L[i * 3], L[i * 3 + 1], L[i * 3 + 2]];
    const m = [0, 1, 2].map(c => s.reduce((a, i) => a + L[i * 3 + c], 0) / s.length);
    let C = [at(s.reduce((a, i) => d2(i, m) < d2(a, m) ? i : a, s[0]))];
    // farthest first, weighted so that a few stray pixels do not win a colour
    while (C.length < K) {
      const dist = s.map(i => Math.min(...C.map(c => d2(i, c))));
      const order = dist.map((d, i) => [d, i]).sort((a, b) => b[0] - a[0]);
      const pick = order[Math.floor(order.length * .015)];
      if (pick[0] < 60) break;
      C.push(at(s[pick[1]]));
    }
    const near = i => { let b = 0, bd = 1e12; C.forEach((c, k) => { const d = d2(i, c); if (d < bd) { bd = d; b = k; } }); return b; };
    for (let it = 0; it < 12; it++) {
      const sum = C.map(() => [0, 0, 0, 0]);
      for (const i of s) { const t = sum[near(i)]; t[0] += L[i * 3]; t[1] += L[i * 3 + 1]; t[2] += L[i * 3 + 2]; t[3]++; }
      C = C.map((c, k) => sum[k][3] ? sum[k].slice(0, 3).map(v => v / sum[k][3]) : c);
    }
    const id = new Int8Array(n).fill(-1);
    for (const i of px) id[i] = near(i);
    // Every colour, and the empty background, gets a soft map. A colour's edge runs where it draws level with its strongest
    // neighbour, so two colours share exactly one smooth line, and the thin blended fringe between them disappears.
    const soft = C.map((_, k) => blur(Uint8Array.from(id, v => v === k ? 1 : 0), w, h, sigma)); soft.push(blur(Uint8Array.from(fg, v => 1 - v), w, h, sigma));
    const best = new Float32Array(n), next = new Float32Array(n), who = new Int8Array(n).fill(-1);
    soft.forEach((f, k) => { for (let i = 0; i < n; i++) { const v = f[i]; if (v > best[i]) { next[i] = best[i]; best[i] = v; who[i] = k; } else if (v > next[i]) next[i] = v; } });
    C.forEach((c, k) => {
      const field = new Float32Array(n), rgb = [0, 0, 0]; let cnt = 0, seen = 0;
      for (let i = 0; i < n; i++) { field[i] = .5 + (soft[k][i] - (who[i] === k ? next[i] : best[i])) / 2; if (who[i] === k) seen++; if (id[i] === k) { cnt++; for (let j = 0; j < 3; j++) rgb[j] += data[i * 4 + j]; } }
      if (seen < n * .0008) return;
      const p = trace(field);
      if (p.length) regions.push({ color: hex(rgb.map(v => v / cnt)), light: c[0], area: seen, polys: p });
    });
    regions.sort((a, b) => b.light - a.light);     // lightest first, darkest on top when stepped
  }
  const flip = ps => ps.map(p => p.map(([x, y]) => [x, h - y]));
  return { kind: 'flat', outline: flip(polys), regions: regions.map(r => ({ color: r.color, polys: flip(r.polys) })), note };
}

/* ---------- solids ---------- */

export function makeEngine(M) {
  const { Manifold, CrossSection, Mesh } = M;
  let pool = [];
  const isObj = r => r && typeof r === 'object' && typeof r.delete === 'function';
  const keep = r => { if (isObj(r)) pool.push(r); else if (Array.isArray(r)) r.forEach(x => isObj(x) && pool.push(x)); return r; };
  for (const cls of [Manifold, CrossSection]) {
    const inst = Object.getOwnPropertyNames(cls.prototype).includes('translate') ? cls.prototype : Object.getPrototypeOf(cls.prototype);   // where the real methods live
    for (const [o, names] of [[inst, null], [cls, ['cube', 'cylinder', 'sphere', 'union', 'hull', 'extrude', 'revolve', 'levelSet', 'square', 'circle', 'evenOdd', 'nonZero', 'difference', 'intersection']]]) {
      for (const k of names || Object.getOwnPropertyNames(o)) {
        const d = Object.getOwnPropertyDescriptor(o, k);
        if (!d || typeof d.value !== 'function' || !d.writable || ['constructor', 'delete', 'isDeleted', 'deleteLater', 'clone', 'isAliasOf'].includes(k)) continue;
        const f = d.value; o[k] = function (...a) { return keep(f.apply(this, a)); };
      }
    }
  }
  const skin = makeTexture({ Manifold, Mesh, keep });
  const sweep = (held = []) => { const s = new Set(held); for (const p of pool) if (!s.has(p)) try { p.isDeleted?.() || p.delete(); } catch { } pool = []; };

  const cs = (p, rule) => rule === 'NonZero' ? CrossSection.nonZero(p) : CrossSection.evenOdd(p);
  const sq = (w, l = w, r = 0) => r ? CrossSection.square([w - 2 * r, l - 2 * r], true).offset(r, 'Round', 2, 24) : CrossSection.square([w, l], true);
  const circ = d => CrossSection.circle(d / 2, 48);
  const ex = (c, z0, z1) => c.extrude(z1 - z0).translate([0, 0, z0]);
  const uni = a => a.length === 1 ? a[0] : Manifold.union(a);
  const face = (p, w = Math.max(minWidth(p.btnShape), p.btnW)) => p.btnShape === 'circle' ? CrossSection.circle(w / 2, 96) : sq(w, w, p.btnShape === 'round' ? w * .2 : .6);
  const soft = p => shaped(p) && p.btnShape !== 'square';   // these need the switch cavity's corners rounded too
  const solidOnly = c => cs(c.toPolygons().filter(p => { let a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += p[j][0] * p[i][1] - p[i][0] * p[j][1]; return a > 0; }), 'NonZero');
  const rnd = v => Math.round(v * 10) / 10;

  const cross = f => sq(4.05 + f, 1.2 + f).add(sq(1.2 + f, 4.05 + f));
  // hole for the switch; z = 0 is the seam, "up" is how far to clear above it
  const socket = (f, up) => uni([ex(sq(16 + f), -SW.recess, Math.max(up, .5)), ex(sq(14 + f), -SW.recess - 1.6, -SW.recess + .1), ex(sq(15), -SW.recess - SW.below, -SW.recess - 1.5)]);
  const post = (f, h) => ex(circ(5.5), 0, h).subtract(ex(cross(f), -1, 4.2));

  /* models */
  function meshToSolid(pos, detail = 130) {
    const n = pos.length / 3, box = { min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9] };
    for (let i = 0; i < pos.length; i++) { const v = pos[i], a = i % 3; if (!isFinite(v)) throw Error('This model has broken coordinates in it.'); if (v < box.min[a]) box.min[a] = v; if (v > box.max[a]) box.max[a] = v; }
    const span = Math.max(...[0, 1, 2].map(a => box.max[a] - box.min[a]));
    if (!(span > 0)) throw Error('This model is empty.');
    const s = 100 / span, q = new Float32Array(pos.length), mid = [0, 1, 2].map(a => (box.min[a] + box.max[a]) / 2);
    for (let i = 0; i < pos.length; i++) q[i] = (pos[i] - mid[i % 3]) * s;
    const map = new Map(), verts = [], tri = new Uint32Array(n);
    for (let i = 0; i < n; i++) {
      const k = Math.round(q[i * 3] * 5e3) + ',' + Math.round(q[i * 3 + 1] * 5e3) + ',' + Math.round(q[i * 3 + 2] * 5e3);
      let v = map.get(k); if (v === undefined) { v = verts.length / 3; map.set(k, v); verts.push(q[i * 3], q[i * 3 + 1], q[i * 3 + 2]); }
      tri[i] = v;
    }
    const T = []; for (let i = 0; i < n; i += 3) if (tri[i] !== tri[i + 1] && tri[i + 1] !== tri[i + 2] && tri[i] !== tri[i + 2]) T.push(tri[i], tri[i + 1], tri[i + 2]);
    let vol = 0;
    const P = i => [verts[i * 3], verts[i * 3 + 1], verts[i * 3 + 2]];
    for (let i = 0; i < T.length; i += 3) { const a = P(T[i]), b = P(T[i + 1]), c = P(T[i + 2]); vol += a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]); }
    if (vol < 0) for (let i = 0; i < T.length; i += 3) [T[i], T[i + 1]] = [T[i + 1], T[i]];
    try {
      const m = new Mesh({ numProp: 3, vertProperties: new Float32Array(verts), triVerts: new Uint32Array(T) });
      m.merge();
      const r = keep(new Manifold(m));
      if (!r.isEmpty() && r.volume() > 1) return { solid: r, repaired: false };
    } catch { }
    return { solid: remesh(verts, T, detail), repaired: true };
  }

  // Rebuild a leaky mesh: vote inside/outside along three axes, then wrap a smooth surface round it.
  function remesh(v, T, N) {
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (let i = 0; i < v.length; i++) { lo[i % 3] = Math.min(lo[i % 3], v[i]); hi[i % 3] = Math.max(hi[i % 3], v[i]); }
    const c = 100 / N, org = lo.map(x => x - 2.5 * c), D = lo.map((x, a) => Math.ceil((hi[a] - x) / c) + 5), [nx, ny, nz] = D, stride = [1, nx, nx * ny];
    const occ = new Float32Array(nx * ny * nz);
    for (let ax = 0; ax < 3; ax++) {
      const u = (ax + 1) % 3, w = (ax + 2) % 3, col = new Map(), j1 = .00137, j2 = .00219;
      for (let t = 0; t < T.length; t += 3) {
        const A = T[t] * 3, B = T[t + 1] * 3, C = T[t + 2] * 3;
        const g = (i, a, j) => (v[i + a] - org[a]) / c - .5 + j;
        const au = g(A, u, j1), aw = g(A, w, j2), bu = g(B, u, j1), bw = g(B, w, j2), cu = g(C, u, j1), cw = g(C, w, j2);
        const det = (bu - au) * (cw - aw) - (cu - au) * (bw - aw); if (!det) continue;
        for (let p = Math.max(0, Math.ceil(Math.min(au, bu, cu))); p <= Math.max(au, bu, cu) && p < D[u]; p++) for (let q = Math.max(0, Math.ceil(Math.min(aw, bw, cw))); q <= Math.max(aw, bw, cw) && q < D[w]; q++) {
          const s = ((p - au) * (cw - aw) - (cu - au) * (q - aw)) / det, r = ((bu - au) * (q - aw) - (p - au) * (bw - aw)) / det;
          if (s < 0 || r < 0 || s + r > 1) continue;
          const z = g(A, ax, 0) * (1 - s - r) + g(B, ax, 0) * s + g(C, ax, 0) * r, k = p * 4096 + q;
          col.has(k) ? col.get(k).push(z) : col.set(k, [z]);
        }
      }
      for (const [k, zs] of col) {
        zs.sort((a, b) => a - b);
        if (zs.length % 2) continue;
        const b = ((k / 4096) | 0) * stride[u] + (k % 4096) * stride[w];
        for (let i = 0; i < zs.length; i += 2) for (let z = Math.max(0, Math.ceil(zs[i])); z <= zs[i + 1] && z < D[ax]; z++) occ[b + z * stride[ax]]++;
      }
    }
    let a = occ.map(x => x >= 2 ? 1 : 0);
    for (const s of stride) { const b = new Float32Array(a.length); for (let i = s; i < a.length - s; i++) b[i] = (a[i - s] + 2 * a[i] + a[i + s]) / 4; a = b; }
    const f = p => {
      const x = (p[0] - org[0]) / c - .5, y = (p[1] - org[1]) / c - .5, z = (p[2] - org[2]) / c - .5;
      const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
      if (i < 0 || j < 0 || k < 0 || i >= nx - 1 || j >= ny - 1 || k >= nz - 1) return -.5;
      const fx = x - i, fy = y - j, fz = z - k, o = i + j * nx + k * nx * ny, m = (s, t, e) => s + (t - s) * e;
      return m(m(m(a[o], a[o + 1], fx), m(a[o + nx], a[o + nx + 1], fx), fy), m(m(a[o + nx * ny], a[o + nx * ny + 1], fx), m(a[o + nx * ny + nx], a[o + nx * ny + nx + 1], fx), fy), fz) - .5;
    };
    const r = Manifold.levelSet(f, { min: org, max: org.map((x, i) => x + D[i] * c) }, c * 1.1);
    if (r.isEmpty() || r.volume() < 50) throw Error('This model has no closed volume, only loose surfaces, so it can’t become a solid. Try exporting it as a watertight STL.');
    return r.simplify ? r.simplify(.06) : r;
  }

  const revolve = (pts, seg = 96) => cs([pts], 'NonZero').revolve(seg);
  function demo(name) {
    if (name === 'barrel') {
      const p = [[0, 0]], R = z => 19 + 6 * (1 - ((z - 25) / 25) ** 2);
      for (let z = 0; z <= 50; z += 1.25) p.push([R(z), z]);
      p.push([0, 50]);
      let b = revolve(p);
      const hoops = [7, 17, 33, 43].map(z => revolve([[R(z) - 2, z - 1.7], [R(z - 1.7) + .9, z - 1.7], [R(z + 1.7) + .9, z + 1.7], [R(z) - 2, z + 1.7]]));
      const cuts = []; for (let i = 0; i < 16; i++) cuts.push(ex(sq(1, .9).translate([26, 0]).add(sq(8, .9).translate([24, 0])), -1, 60).rotate([0, 0, i * 22.5]));
      const core = revolve(p.map(([r, z]) => [Math.max(0, r - .7), z]));
      const top = ex(circ(33), 48.8, 51);
      return uni([b.subtract(uni(cuts)).add(core), ...hoops]).subtract(top);
    }
    // bottle with a cork, for the deep plunger
    const p = [[0, 0], [15.4, 0], [16.5, 1.2], [16.5, 48]];
    for (let i = 1; i <= 14; i++) { const t = i / 14, e = t * t * (3 - 2 * t); p.push([16.5 - 9.3 * e, 48 + 17 * t]); }
    p.push([7.2, 82], [8.3, 82.6], [8.3, 86.4], [7.2, 87], [7.2, 90], [6.2, 90], [6.6, 102], [6, 103], [0, 103]);
    return revolve(p);
  }

  /* placement helpers */
  function roomiest(c) {       // centre of the biggest circle that fits
    if (c.isEmpty()) return [0, 0, 0];
    const E = []; for (const q of c.toPolygons()) for (let i = 0, j = q.length - 1; i < q.length; j = i++) E.push([q[j][0], q[j][1], q[i][0], q[i][1]]);
    const depth = (x, y) => {  // distance to the edge, negative outside
      let d = 1e12, inside = false;
      for (const [x1, y1, x2, y2] of E) {
        if (y1 > y !== y2 > y && x < (x2 - x1) * (y - y1) / (y2 - y1) + x1) inside = !inside;
        const dx = x2 - x1, dy = y2 - y1, t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy || 1)));
        d = Math.min(d, (x1 + t * dx - x) ** 2 + (y1 + t * dy - y) ** 2);
      }
      return inside ? Math.sqrt(d) : -Math.sqrt(d);
    };
    const b = c.bounds(); let w = b.max[0] - b.min[0], h = b.max[1] - b.min[1], best = [(b.min[0] + b.max[0]) / 2, (b.min[1] + b.max[1]) / 2, 0]; best[2] = depth(best[0], best[1]);
    for (let pass = 0; pass < 6; pass++) {
      const [cx, cy] = best;
      for (let i = -7; i <= 7; i++) for (let j = -7; j <= 7; j++) { const x = cx + i / 14 * w, y = cy + j / 14 * h, d = depth(x, y); if (d > best[2] + 1e-3) best = [x, y, d]; }
      w /= 4; h /= 4;
    }
    return best;
  }
  const outside = (need, have) => { const a = need.area(); return a ? need.subtract(have).area() / a : 0; };

  function flatShape(src, p) {
    const art = cs(src.outline), b = art.bounds(), w = Math.max(b.max[0] - b.min[0], b.max[1] - b.min[1]);
    const wrap = sunk(p) && !shaped(p) ? p.rim + p.slack : 0, s = Math.max(4, p.size - 2 * (p.margin + wrap)) / w, mid = [(b.min[0] + b.max[0]) / 2, (b.min[1] + b.max[1]) / 2];
    const tf = c => c.translate([-mid[0], -mid[1]]).scale([s, s]).simplify(.015);
    const g = p.bridge;
    let o = tf(art).offset(p.margin + g, 'Round', 2, 32); if (g) o = o.offset(-g, 'Round', 2, 32);
    o = solidOnly(o).simplify(.02);
    const parts = o.decompose().sort((a, c) => c.area() - a.area());
    const lost = parts.slice(1).reduce((a, c) => a + c.area(), 0) / o.area();
    return { outline: parts[0], hull: wrap ? solidOnly(parts[0].offset(wrap, 'Round', 2, 32)) : parts[0], tf, lost };
  }
  const orient = (src, p) => {
    let m = src.solid.rotate(p.rot), b = m.boundingBox();
    const s = p.size / Math.max(...[0, 1, 2].map(a => b.max[a] - b.min[a]));
    m = m.translate([-(b.min[0] + b.max[0]) / 2, -(b.min[1] + b.max[1]) / 2, -b.min[2]]).scale(s);
    let H = (b.max[2] - b.min[2]) * s, trim = 0;
    if (baseTop(p) && p.role !== 'button') {     // the can opener and magnets need a flat base with some width: shave a rounded bottom, never add to it
      const span = z => { const c = m.slice(z); if (c.isEmpty()) return 0; const k = c.bounds(); return Math.min(k.max[0] - k.min[0], k.max[1] - k.min[1]); };
      const goal = Math.min(30, .9 * Math.max(...[.1, .2, .3, .4, .5].map(f => span(H * f))));
      const disc = z => { const c = m.slice(z); return c.isEmpty() ? [0, 0, 0] : roomiest(c); }, wide = slotTop(p) ? .9 * Math.max(...[.2, .35, .5].map(f => disc(H * f)[2])) : 0;
      // the slot also needs a broad patch near the middle, or a much broader one off to a side
      const broad = z => { const [x, y, r] = disc(z); return r >= Math.min(wide, Math.hypot(x, y) < p.size * .1 ? 14.5 : Math.max(14.5, p.size * .25)); };
      while (trim < H * .35 && (span(trim + .3) < goal || (wide && !broad(trim + .3)))) trim += H / 50;
      if (trim) { m = m.trimByPlane([0, 0, 1], trim).translate([0, 0, -trim]); H -= trim; }
    }
    return { m, H, trim };
  };
  // Models with the button inside: the part of the cross-section, floor to rim, that leaves a full wall round it.
  const sunkCore = (m, H, zr, p, lift = 0) => {
    const S = SINK - lift;
    let c = null; for (let i = 0; i <= 5; i++) { const x = m.slice(Math.min(H - .05, zr - S + .05 + (S - .1) * i / 5)); c = c ? c.intersect(x) : x; }
    const d = solidOnly(c).offset(-p.rim - p.slack, 'Round', 2, 32).decompose().sort((a, b) => b.area() - a.area()); return d[0] || null;
  };
  // How far the switch can move down (negative) and up from its usual seat before something gets too thin.
  const liftRange = (p, seat, up) => [Math.min(0, Math.ceil((bodyMin(p) - seat) * 2 - .01) / 2), Math.max(0, Math.floor(up * 2 + .01) / 2)];
  const solidLift = (H, p, c) => sunk(p) ? liftRange(p, c - SINK, Math.min(3, H - c + p.proud)) : liftRange(p, c, p.style === 'keycap' ? H - c : Math.min(1.5, H - c - BTN_MIN));
  const hold = (p, [lo, hi]) => Math.max(lo, Math.min(hi, p.lift || 0));
  // An uploaded model used as the button. A base with the model's own outline fills in under its widest level,
  // so that it slides in the rim and has somewhere to hold the switch post.
  const asCap = (src, p) => src.kind === 'solid' && p.role === 'button';
  const capShape = (src, p) => {
    const { m, H } = orient(src, p), all = solidOnly(m.project()).decompose().sort((a, b) => b.area() - a.area()), sil = all[0].simplify(.02);
    const n = 30, areas = Array.from({ length: n }, (_, i) => m.slice(H * (i + .5) / n).area()), top = Math.max(...areas) * .97;
    const first = areas.findIndex(a => a >= top), last = areas.findLastIndex(a => a >= top);
    const wrap = p.rim + p.slack, b = sil.bounds(), w = b.max[0] - b.min[0], l = b.max[1] - b.min[1], mid = [(b.min[0] + b.max[0]) / 2, (b.min[1] + b.max[1]) / 2];
    let hull;
    if (p.bodyShape === 'circle') { let r = 0; for (const q of sil.toPolygons()) for (const v of q) r = Math.max(r, Math.hypot(v[0] - mid[0], v[1] - mid[1])); hull = CrossSection.circle(r + wrap, 128).translate(mid); }
    else if (p.bodyShape === 'round') hull = CrossSection.square([w, l], true).translate(mid).offset(wrap, 'Round', 2, 48);
    else hull = solidOnly(sil.offset(wrap, 'Round', 2, 48));
    return { m, H, sil, hull, wide: first ? H * (first + .5) / n : 0, shoulder: last === n - 1 ? H : H * (last + .5) / n };
  };
  const extents = (src, rot = [0, 0, 0]) => { const b = src.solid.rotate(rot).boundingBox(); sweep([src.solid]); return [0, 1, 2].map(a => b.max[a] - b.min[a]); };
  const cutOf = (H, p) => {
    if (sunk(p)) return Math.max(Math.min(bodyMin(p) + SINK, H), Math.min(H, p.cut * H));
    const lo = p.style === 'plunger' ? p.deep + 2 : bodyMin(p), hi = H - (p.style === 'keycap' ? 0 : p.style === 'plunger' ? 4 : BTN_MIN);
    return Math.max(Math.min(lo, H - 1), Math.min(hi, p.cut * H));
  };
  // where several switches go, measured from the middle of the group
  const each = (p, c) => { const at = spots(p); return at.length === 1 ? c : CrossSection.union(at.map(o => c.translate(o))); };

  // A button with its own shape can sit somewhere other than right over the switch. bx, by is its middle; empty means it follows the switch.
  const ownSpot = p => shaped(p) && p.bx != null && p.by != null, btnAt = p => ownSpot(p) ? [p.bx, p.by] : [p.x, p.y];
  // the middle of the part of the body that the button sits in
  function middle(src, p) {
    let c; if (src.kind === 'flat') c = flatShape(src, p).hull; else if (asCap(src, p)) c = capShape(src, p).hull; else { const { m, H } = orient(src, p), z = cutOf(H, p); c = (sunk(p) && sunkCore(m, H, z, p)) || solidOnly(m.slice(Math.min(H - .05, z))); }
    const b = c.isEmpty() ? null : c.bounds(), out = b ? [0, 1].map(a => Math.round((b.min[a] + b.max[a]) * 5) / 10) : [0, 0]; sweep(src.solid ? [src.solid] : []); return out;
  }

  // Finds a place for the switch and the smallest size that holds it.
  function fit(src, p, grow = true, most = 160) {
    if (plain(p)) return { size: p.size, x: 0, y: 0, ok: true };       // no switch to make room for
    p = { ...p }; let fits = false;
    for (let i = 0; i < 40; i++) {
      let body, btn, at;
      const flat = src.kind === 'flat', place = c => c.rotate(p.angle).translate([p.x, p.y]), placeB = c => c.rotate(p.angle).translate(btnAt(p));
      const need = each(p, sq(flat && p.style === 'keycap' && p.lift < 0 ? 21 : 18.6)); let ok;
      if (flat) { const o = flatShape(src, p); body = o.hull; btn = o.outline; }
      else if (asCap(src, p)) { const o = capShape(src, p); body = o.hull; btn = o.sil; }
      else {
        const { m, H } = orient(src, p), c = cutOf(H, p), all = zs => zs.map(z => m.slice(Math.min(H - .05, Math.max(.05, z)))).reduce((a, x) => a.intersect(x));
        if (p.style === 'plunger') { body = all([.6, p.deep / 2, p.deep]); btn = all([p.deep + 1, (p.deep + c) / 2, c - .1, c + .1]); }
        else if (sunk(p)) { const v = hold(p, solidLift(H, p, c)), q = c - SINK + v; body = all([q - 12, q - 6, q - .1]); btn = sunkCore(m, H, c, p, v) || sq(.1); }
        else { const q = c + hold(p, solidLift(H, p, c)); body = all([q - 12, q - 6, q - .1, Math.max(q, c) - .1]); btn = p.style === 'split' ? all([c + .1, c + 3, c + 5.2]) : body; }
        ok = H >= (p.style === 'plunger' ? p.deep + 6.5 : sunk(p) ? bodyMin(p) + SINK : p.style === 'split' ? bodyMin(p) + BTN_MIN : bodyMin(p));
      }
      const both = p.style === 'plunger' ? body : body.intersect(btn), holder = flat || asCap(src, p) ? both : btn;
      const want = shaped(p) && sunk(p) ? each(p, flat ? face(p).offset(p.rim + p.slack, 'Round', 2, 32) : face(p)) : need;
      const suits = () => p.style === 'plunger'
        ? outside(place(sq(17.8)), body) < .004 && outside(circ(9.6).translate([p.x, p.y]), btn) < .01
        : ownSpot(p) ? outside(place(need), body) < .004 && outside(place(need), placeB(each(p, face(p)))) < .004
        : outside(place(want), holder) < .004 && outside(place(need), body) < .004;
      // the middle first, then the middle one way only, and the roomiest spot last
      if (ownSpot(p)) {       // the button stays where it was put, and the switch goes under it, as near its middle as the body allows
        const B = [p.bx, p.by], far = Math.max(0, (p.btnW - 18.6) / 2), near = [[0, 0]]; for (let r = .5; r <= far * 1.42 + .01; r += .5) for (let k = 0; k < 16; k++) near.push([Math.cos(k * Math.PI / 8) * r, Math.sin(k * Math.PI / 8) * r]);
        let found = false; for (const [x, y] of near) { p.x = rnd(B[0] + x); p.y = rnd(B[1] + y); if (found = suits()) break; } if (!found) [p.x, p.y] = B;
        fits = found && outside(placeB(want), holder) < .004 && ok !== false; if (fits || !grow || p.size >= most) break; p.size = Math.min(160, Math.ceil(p.size * 1.05)); continue;
      }
      at = roomiest(both); let fine = false;
      for (const [x, y] of p.mid ? [[0, 0], [0, at[1]]] : [[0, 0], [0, at[1]], [at[0], 0], [at[0], at[1]]]) { p.x = rnd(x); p.y = rnd(y); if (fine = suits()) break; }
      fits = fine && ok !== false; if (fits || !grow || p.size >= most) break;
      p.size = Math.min(160, Math.ceil(p.size * 1.05));
    }
    sweep(src.solid ? [src.solid] : []);
    return { size: p.size, x: p.x, y: p.y, ok: fits };
  }

  // Highest rim that still leaves room for the switch, so the least of the button shows.
  function rimHeight(src, p) {
    let best = p.cut;
    for (let c = 1; c >= .4; c -= .05) {
      const q = { ...p, cut: c }, { m, H } = orient(src, q), zr = cutOf(H, q), core = sunkCore(m, H, zr, q);
      const at = core && roomiest(core), n = each(p, shaped(p) ? face(p) : sq(18.6)).rotate(p.angle); if (at && (ownSpot(p) ? [btnAt(p)] : [[0, 0], [at[0], at[1]]]).some(o => outside(n.translate(o), core) < .004)) { best = c; break; }
    }
    sweep([src.solid]); return Math.round(best * 200) / 200;
  }

  // Rounded edge as one smooth curve; the stepped version below is the fallback for outlines too tight to curve cleanly
  const bevelled = (o, h, e, top) => {
    if (e <= 0) return ex(o, 0, h);
    const curved = o.decompose().map(part => { const want = part.area() * h, m = part.toPolygons().length === 1 && skin.round(part.toPolygons()[0], h, e); return m && m.volume() > want * .85 && m.volume() < want * 1.002 && m.decompose().length === 1 ? m : null; });
    if (curved.length && curved.every(Boolean)) { const m = uni(curved); return top ? m : m.mirror([0, 0, 1]).translate([0, 0, h]); }
    const n = 4, a = [ex(o, 0, h - e)];
    for (let i = 1; i <= n; i++) { const t = i / n, c = o.offset(-e * (1 - Math.sqrt(1 - t * t)) * .98, 'Round', 2, 24); if (!c.isEmpty()) a.push(ex(c, h - e - .01, h - e + e * t)); }
    const m = uni(a); return top ? m : m.mirror([0, 0, 1]).translate([0, 0, h]);
  };

  function build(src, p) {
    p = tidy(p); const whole = p.style === 'solid'; let thick = null;
    const shell = (need, z0, z1, solid) => { const b = ex(need, z0, z1); return b.subtract(solid).volume() / b.volume(); };
    const tex = p.tex && p.tex !== 'none' ? { name: p.tex, size: p.texSize, depth: p.texDepth } : null;
    // adds a textured layer to the outside of an upright wall, leaving its middle alone
    const dress = (solid, outline, z0, z1) => {
      if (!tex) return solid;
      for (const part of outline.decompose()) {
        const loop = part.toPolygons().sort((a, b) => b.length - a.length)[0], w = loop && skin.wall(loop, z0, z1, tex); if (!w) continue;
        const mid = part.offset(-.7, 'Round', 2, 24); solid = solid.add(mid.isEmpty() ? w : w.subtract(ex(mid, z0 - 1, z1 + 1)));
      }
      return solid;
    };
    const dressModel = (m, H) => {
      if (!tex) return m;
      const loops = solidOnly(m.slice(H * .5)).decompose().sort((a, b) => b.area() - a.area()), loop = (loops[0] || solidOnly(m.project())).toPolygons()[0];
      return skin.wrap(m, loop, H, tex);
    };
    const issues = [], parts = [], f = p.fit, say = (text, fix) => issues.push({ text, fix });
    const at = m => m.rotate([0, 0, p.angle]).translate([p.x, p.y, 0]), at2 = c => c.rotate(p.angle).translate([p.x, p.y]), atB = c => c.rotate(p.angle).translate(btnAt(p));
    let below, above = null, cut, H, art = [], topZ, tall = 0, seat, range, tooWide = null, shows = null, rimTop = 0, rimInfo = null;
    // A rim height of your own moves only the wall round the button. It is measured from the switch's usual level, so moving the switch leaves it alone.
    const ownRim = (usual, v, hi, top, floor) => { const lo = Math.ceil((v + SW.gap + 2) * 2) / 2, max = Math.max(lo, hi), h = p.rimH == null ? usual : Math.max(lo, Math.min(max, p.rimH)); rimTop = floor + h; rimInfo = { h, lo, hi: max, sticks: top - rimTop }; return h - v; };
    if (src.kind === 'flat') {
      const fs = flatShape(src, p), { hull, tf, lost } = fs, outline = shaped(p) ? atB(each(p, face(p))) : fs.outline;
      if (shaped(p) && sunk(p)) { const fits = w => outside(atB(each({ ...p, btnW: w }, face(p, w).offset(p.rim + p.slack, 'Round', 2, 32))), hull) < .006; if (!fits(p.btnW)) tooWide = fits; }
      let rimZ = cut;
      if (lost > .01) say('Some pieces of the picture don’t touch the main shape and were left off. More border or a bigger bridge joins them.', { margin: Math.min(8, p.margin + 1.5), bridge: Math.min(6, p.bridge + 1.5), refit: true });
      if (whole) {
        const least = Math.max(2, Math.ceil(Math.max(slotTop(p) && slotTop(p) + 1.6, magDeep(p) && magDeep(p) + 1) * 2) / 2), h = Math.max(least, p.thick ?? (slotTop(p) ? least + 2 : 4)), half = h / 2; thick = { h, least };
        p = { ...p, edge: Math.max(0, Math.min(p.edge, half - .55)) };
        H = cut = seat = topZ = rimZ = tall = h; below = bevelled(hull, half, p.edge, false).add(bevelled(hull, h - half, p.edge, true).translate([0, 0, half]));
        below = dress(below, hull, p.edge + .3, h - p.edge - .3);
      } else {
      cut = Math.max(p.bodyH, bodyMin(p)); let bh = Math.max(p.btnH, BTN_MIN);
      range = liftRange(p, cut, p.style === 'keycap' ? 0 : sunk(p) ? bh - BTN_MIN : Math.min(1.5, bh - BTN_MIN));
      const v = hold(p, range); if (sunk(p)) { cut += v; bh -= v; }
      seat = sunk(p) ? cut : cut + v; below = bevelled(hull, cut, p.edge, p.style === 'keycap');
      if (p.style === 'keycap') { H = cut; } else { above = bevelled(outline, bh, p.edge, true).translate([0, 0, cut]); H = cut + bh; }
      if (sunk(p)) {
        const top = H + SW.gap, usual = SW.gap + (H - cut) + v - Math.min(p.proud, H - cut - 2), rimH = ownRim(usual, v, Math.floor((top - cut + v + 3) * 2) / 2, top, cut - v);
        below = below.add(bevelled(hull, rimH, Math.min(p.edge, p.rim * .5), true).translate([0, 0, cut])).subtract(ex(outline.offset(p.slack, 'Round', 2, 32), cut, cut + rimH + 1));
        rimZ = cut + rimH;
      } else rimZ = cut;
      below = dress(below, hull, p.edge + .3, rimZ - (sunk(p) ? Math.min(p.edge, p.rim * .5) : p.style === 'keycap' ? p.edge : 0) - .3);
      if (above && !sunk(p)) above = dress(above, outline, cut + .3, H - p.edge - .3);
      topZ = H;
      }
      if (p.relief !== 'none') {
        const inset = c => p.edge > 0 ? c.offset(-p.edge, 'Round', 2, 24) : c;
        // with its own button shape, the picture runs across the body and the button alike
        const tops = whole || p.style === 'keycap' ? [['body', inset(outline), topZ]] : shaped(p) ? spots(p).map((o, i) => ['button', inset(atB(face(p).translate(o))), topZ, i]) : [['button', inset(outline), topZ, 0]];
        if (shaped(p)) tops.push(['body', (sunk(p) ? inset(hull) : hull).subtract(outline.offset(p.slack + .3, 'Round', 2, 32)), rimZ]);
        for (const [host, inner, z, key] of tops) {
          let used = null;
          src.regions.forEach((r, i) => {
            let c = tf(cs(r.polys)).offset(.03, 'Round', 2, 12).intersect(inner);
            if (used) c = c.subtract(used);
            c = c.offset(-.12, 'Round', 2, 12).offset(.12, 'Round', 2, 12);     // drop slivers a nozzle can't print
            if (c.isEmpty()) return;
            used = used ? used.add(c) : c;
            art.push({ i, color: r.color, c, h: p.relief === 'stepped' ? p.reliefH * (i + 1) : p.reliefH, host, z, key });
          });
        }
      }
    } else if (asCap(src, p)) {
      const o = capShape(src, p), most = Math.max(1, Math.floor((o.H - o.wide) * 2) / 2);
      const show = Math.max(.5, Math.min(most, p.show ?? 5)); shows = { show, most };
      const make = sk => { const h = sk + o.wide, m = o.m.translate([0, 0, sk]); return h > .05 ? m.add(ex(o.sil, 0, h)) : m; };
      let base = Math.max(0, 5 - (o.H - show));                       // at least 5 mm of button stays in the rim
      if (shell(at2(each(p, sq(18.6))), .01, 5.4, make(base)) > .004) base = Math.max(base, 6 - o.wide);
      const full = Math.max(p.bodyH, bodyMin(p)); range = liftRange(p, full, 0); const v = hold(p, range), sk = base - v;
      cut = seat = full + v; above = make(sk).translate([0, 0, cut]); H = cut + sk + o.H; topZ = H;
      const rimH = ownRim(SW.gap + sk + v + o.H - show, v, Math.floor((SW.gap + sk + v + o.H + 3) * 2) / 2, cut + SW.gap + sk + o.H, full);
      below = bevelled(o.hull, cut, p.edge, false).add(bevelled(o.hull, rimH, Math.min(p.edge, p.rim * .5), true).translate([0, 0, cut])).subtract(ex(o.sil.offset(p.slack, 'Round', 2, 48), cut, cut + rimH + 1));
      below = dress(below, o.hull, p.edge + .3, cut + rimH - Math.min(p.edge, p.rim * .5) - .3);
    } else {
      const o = orient(src, p); H = o.H; cut = whole ? H : cutOf(H, p); range = whole ? null : solidLift(H, p, cut); const v = whole ? 0 : hold(p, range); seat = cut + v;
      if (whole) { below = dressModel(o.m, H); tall = H; }
      else if (sunk(p)) {
        const zr = cut, core = sunkCore(o.m, H, zr, p, v); cut = seat = zr - SINK + v;
        if (H < bodyMin(p) + SINK || !core) { say('There isn’t enough room for the button to sit inside. Make it bigger.', { refit: true }); }
        let c = core || sq(1);
        if (shaped(p) && core) { const fits = w => outside(atB(each({ ...p, btnW: w }, face(p, w))), core) < .006; c = atB(each(p, face(p))); if (!fits(p.btnW)) tooWide = fits; }
        above = o.m.intersect(ex(c, -1, H + 1)).translate([0, 0, p.proud - SW.gap]).trimByPlane([0, 0, 1], cut);
        const dm = dressModel(o.m, H); ownRim(SINK, v, SINK, H + p.proud, cut - v); below = (tex || rimTop < H - .05 ? dm.trimByPlane([0, 0, -1], -rimTop) : dm).subtract(ex(c.offset(p.slack, 'Round', 2, 32), cut, H + 1));
        tall = H + p.proud;
      } else if (p.style === 'keycap') below = dressModel(o.m, H); else { [above, below] = dressModel(o.m, H).splitByPlane([0, 0, 1], cut); if (tex && (p.style === 'plunger' || shaped(p))) above = o.m.trimByPlane([0, 0, 1], cut); if (shaped(p)) above = above.intersect(ex(atB(each(p, face(p))), cut - 1, H + 1)); }
      topZ = H;
    }
    if (tooWide) {
      let w = p.btnW; while (w > minWidth(p.btnShape) && !tooWide(w)) w -= .5;
      const ok = tooWide(w); say(ownSpot(p) ? 'The button is too wide to sit there.' : 'The button is too wide for the body.', ok ? { btnW: Math.max(w, minWidth(p.btnShape)) } : { refit: true });
    }
    const big = H + 60;

    // Pull-tab opener: a slot in the base, open at one edge. The tab slides in over a thin lip, and tilting the clicker lifts it.
    let mouth = null, slotCut = null; const trimmed = src.kind === 'solid' && !asCap(src, p) ? orient(src, p).trim : 0;
    if (slotTop(p)) {
      const top = slotTop(p), upright = src.kind === 'flat' || asCap(src, p), foot = below.slice(upright ? p.edge + .35 : .4);
      // How far the clicker must tip before its lip gets under a pull tab without the base hitting the can: a rim 24 to 30 mm
      // from the middle, standing 4.3 mm above the lid, with the end of the tab 14.5 mm from the middle. 0 if it never does.
      const tiltFor = (c, end) => {
        const pts = []; for (const q of c.toPolygons()) q.forEach((v, i) => { const u = q[(i + 1) % q.length], n = Math.max(1, Math.ceil(Math.hypot(u[0] - v[0], u[1] - v[1]) / 1.5)); for (let k = 0; k < n; k++) pts.push([end - v[0] - (u[0] - v[0]) * k / n, v[1] + (u[1] - v[1]) * k / n]); });
        for (let g = 10; g <= 52; g++) { const S = Math.sin(g * Math.PI / 180), K = Math.cos(g * Math.PI / 180); if (pts.every(([d, y]) => { const r = Math.hypot(14.5 + d * K, y); return r < 23.7 || r > 30 || d * S >= 4.4; })) return g; }
        return 0;
      };
      // the base as seen in one direction: its edge, and its width a little way in
      const look = deg => {
        const c = foot.rotate(-deg), e = c.isEmpty() ? null : c.bounds(); if (!e) return { deg, room: 0, end: 0, len: 0 };
        const strip = c.intersect(CrossSection.square([400, 10], true)), k = strip.isEmpty() ? e : strip.bounds(), end = k.max[0], line = c.intersect(CrossSection.square([.2, 400], true).translate([end - 4, 0]));
        let lo = 0, hi = 0; if (!line.isEmpty()) for (const part of line.decompose()) { const q = part.bounds(); if (q.min[1] <= 1 && q.max[1] >= -1) { lo = q.min[1]; hi = q.max[1]; } }
        return { deg, room: 2 * Math.min(-lo, hi), end, len: end - k.min[0], tilt: tiltFor(tex ? c.offset(tex.depth, 'Round', 2, 16) : c, end) };
      };
      const least = Math.min(17, p.openW), full = o => o.room >= p.openW + 1.6 && o.len >= 14, fits = o => o.room >= least + 1.6 && o.len >= 14, any = () => true;
      const best = () => {       // straight sides first, and one that gets past the can's rim if there is one
        const free = a => !p.ring || Math.abs(((a - p.ringAngle) % 360 + 540) % 360 - 180) >= 60, four = [270, 0, 180, 90].filter(free).map(look), all = [...four, ...Array.from({ length: 24 }, (_, i) => i * 15).filter(free).map(look)], roomy = l => l.reduce((a, o) => !a || o.room > a.room + .5 ? o : a, null);
        return four.find(o => full(o) && o.tilt) || roomy(four.filter(o => fits(o) && o.tilt)) || all.find(o => full(o) && o.tilt) || roomy(all.filter(o => fits(o) && o.tilt)) || four.filter(full).sort((a, b) => a.room - b.room)[0] || roomy(all.filter(fits)) || roomy(all);
      };
      const o = p.openAngle === null ? best() : look(p.openAngle), w = Math.min(p.openW, Math.max(least, Math.floor((o.room - 1.6) * 2) / 2)), deep = Math.max(6, Math.min(p.openD, o.len - 3.5)), lip = p.openLip, tip = Math.min(.3, lip), { end } = o;
      if (!fits(o)) say('The base is too narrow here for the can opener slot.', p.openAngle !== null && fits(best()) ? { openAngle: null } : { size: Math.min(160, Math.ceil(p.size * 1.12)), refit: true });
      // rounded bottom edges would thin the lip away, so the edge stays square just at the slot, level with the wall above it
      if (upright) below = below.add(ex(foot.rotate(-o.deg).intersect(CrossSection.square([deep + 3, w + 3]).translate([end - deep - 3, -(w + 3) / 2])), 0, p.edge + .4).rotate([0, 0, o.deg]));
      const side = [[end + 20, top], [end + 20, tip], [end, tip], [end - 3, lip], [end - deep, lip]], r = Math.min(p.openH, deep / 2) * .98;
      for (let i = 0; i <= 8; i++) { const t = i / 8 * Math.PI / 2; side.push([end - deep + r * (1 - Math.cos(t)), top - r + r * Math.sin(t)]); }
      const plan = CrossSection.square([deep + 20 - 4, w - 4]).translate([end - deep + 2, -w / 2 + 2]).offset(2, 'Round', 2, 24);
      const prism = cs([side], 'NonZero').extrude(w + 2).rotate([90, 0, 0]).translate([0, w / 2 + 1, 0]);
      slotCut = prism.intersect(ex(plan, -1, top + 1)).rotate([0, 0, o.deg]); below = below.subtract(slotCut);
      mouth = { angle: o.deg, width: w, deep, end, reaches: !!o.tilt, trimmed };
    }

    // Magnets: round pockets open underneath, kept clear of the walls, the can opener slot and each other
    const magnets = []; let magAt = null;
    if (magDeep(p)) {
      const deep = magDeep(p), r = (p.magD + p.magFit) / 2, n = p.magN, wall = 1.2, step = p.magD + p.magFit + wall;
      let area = null; for (const z of [.05, deep / 2, deep + .8, ...(mouth ? [p.openLip + .15] : [])]) { const c = below.slice(z); area = area ? area.intersect(c) : c; }
      const c0 = area.isEmpty() ? null : area.bounds(), free = area.offset(-(r + wall), 'Round', 2, 32).simplify(.04), loops = free.isEmpty() ? [] : free.toPolygons();
      const clear = (x, y) => { let q = false; for (const l of loops) for (let i = 0, j = l.length - 1; i < l.length; j = i++) if ((l[i][1] > y) !== (l[j][1] > y) && x < (l[j][0] - l[i][0]) * (y - l[i][1]) / (l[j][1] - l[i][1]) + l[i][0]) q = !q; return q; };
      if (loops.length) {
        const b = free.bounds(), span = Math.hypot(b.max[0] - b.min[0], b.max[1] - b.min[1]), G = 12, mids = [[0, 0], [(c0.min[0] + c0.max[0]) / 2, (c0.min[1] + c0.max[1]) / 2], roomiest(area).slice(0, 2)];
        for (let i = 0; i <= G; i++) for (let j = 0; j <= G; j++) mids.push([b.min[0] + (b.max[0] - b.min[0]) * i / G, b.min[1] + (b.max[1] - b.min[1]) * j / G]);
        // Spread wide, but not at the cost of sitting far off centre
        const search = (kind, own) => {
          let best = null;
          for (const pts of layouts(n, kind)) for (const m of mids) {
            const off = Math.hypot(...m), ok = d => pts.every(q => clear(m[0] + q[0] * d, m[1] + q[1] * d)); let d = 0;
            if (n === 1) { if (!ok(0)) continue; }
            else if (own) { d = own; if (!ok(d)) continue; }
            else { const most = span, beat = best ? best.score + off : step; if (beat > most) continue; for (d = most; d >= Math.max(step, beat); d -= .5) if (ok(d)) break; if (d < Math.max(step, beat)) { d = step; if (best || !ok(d)) continue; } }
            const score = (own ? 0 : d) - off; if (!best || score > best.score + 1e-6) best = { score, d, at: pts.map(q => [m[0] + q[0] * d, m[1] + q[1] * d]) };
          }
          return best;
        };
        magAt = search(p.magLayout, p.magPitch && Math.max(step, p.magPitch));
        if (!magAt && (p.magPitch || p.magLayout !== 'auto') && search('auto', 0)) { say('The magnets don’t fit set out like that.', { magLayout: 'auto', magPitch: null }); magAt = search('auto', 0); }
      }
      if (!magAt) say(n > 1 ? `There isn’t room underneath for ${n} magnets this size.` : 'There isn’t room underneath for a magnet this size.', { size: Math.min(160, Math.ceil(p.size * 1.08)), refit: true });
      else for (const [x, y] of magAt.at) magnets.push({ x, y, r: p.magD / 2, h: p.magT });
    }

    // key ring loop: flat on the bed, level with the underside, so it prints without supports. Goes on before the switch is cut out.
    if (p.ring) {
      const deepTab = thick ? Math.min(3.6, thick.h) : 3.6, t = p.ringAngle * Math.PI / 180, d = [Math.cos(t), Math.sin(t)];
      const reach = (z, w) => { let r = 0; const c = below.slice(Math.min(z, H - .1)).intersect(sq(400, w).translate([200, 0]).rotate(p.ringAngle)); if (!c.isEmpty()) for (const q of c.toPolygons()) for (const v of q) r = Math.max(r, v[0] * d[0] + v[1] * d[1]); return r; };
      // it takes root in the base, and its hole sits clear of whatever bulges out above it
      const foot = reach(1.6, .4), R = Math.max(foot, ...[.4, 1.6, 2.8, 3.8, 5.5, 7.5].filter(z => z < cut).map(z => reach(z, 4.6))), spot = r => circ(8.6).translate([d[0] * r, d[1] * r]), C = [d[0] * (R + 2.6), d[1] * (R + 2.6)];
      if (mouth) { const m = mouth.angle * Math.PI / 180, along = C[0] * Math.cos(m) + C[1] * Math.sin(m), across = -C[0] * Math.sin(m) + C[1] * Math.cos(m); if (along + 4.3 > mouth.end - 5 && Math.abs(across) < mouth.width / 2 + 6) say('The key ring loop is in the way of the can opener.', { ringAngle: (mouth.angle + 180) % 360 }); }
      below = below.add(ex(CrossSection.hull([spot(R + 2.6), spot(Math.max(0, foot - 3))]), 0, deepTab)).subtract(ex(circ(4.6).translate(C), -1, deepTab + .1));
      if (slotCut) below = below.subtract(slotCut);
    }
    if (magnets.length) {       // a small bevel at the opening helps the magnet in
      const r = (p.magD + p.magFit) / 2, one = revolve([[0, -1], [r + .4, -1], [r + .4, 0], [r, .4], [r, magDeep(p)], [0, magDeep(p)]], 64);
      below = below.subtract(uni(magnets.map(m => one.translate([m.x, m.y, 0]))));
    }

    const placeCS = w => at2(each(p, sq(w)));
    const row = m => uni(spots(p).map(o => m.translate([o[0], o[1], 0])));
    const switches = [];

    if (whole) { /* nothing to assemble */ }
    else if (p.style === 'plunger') {
      const zt = p.deep, bt = cut + SW.gap;
      if (shell(placeCS(17.8), .3, zt + .8, below) > .006) { say('The switch chamber breaks through the side of the body.', { refit: true }); }
      if (cut - zt > .5 && shell(circ(9.4).translate([p.x, p.y]), zt, cut, below) > .02) say('The shaft breaks through the neck.', { refit: true });
      below = below.subtract(at(uni([ex(sq(16 + f), -1, zt), ex(circ(7.8), zt - .1, big)])));
      const pegH = Math.max(1.5, Math.min(6, H - cut - 1.5));
      if (above) {
        if (shell(circ(7.4).translate([p.x, p.y]), cut, cut + pegH, above) > .02) say('The button is too thin for the shaft. Move the cut or make it bigger.', { refit: true });
        above = above.subtract(at(ex(circ(5 + 2 * f), cut - 1, cut + pegH)));
      }
      const shaft = uni([post(f, 4.7), ex(circ(7), 4.6, Math.max(5, bt - zt)), ex(circ(5), 4.6, Math.max(5, bt - zt) + pegH - .4)]);
      parts.push({ id: 'shaft', name: 'Shaft', group: 'button', color: 'shaft', solid: at(shaft).translate([0, 0, zt]), print: 0 });
      const ph = zt - 11.8;
      parts.push({ id: 'plug', name: 'Bottom plug', group: 'body', color: 'body', solid: at(ex(sq(15.8), 0, ph).subtract(ex(sq(11), ph - 4.2, ph + 1))), print: 0 });
      switches.push({ x: p.x, y: p.y, z: zt - SW.above });
    } else {
      if (shell(placeCS(18), seat - SW.recess - SW.below - .8, (p.style === 'keycap' ? seat : cut) - .01, below) > .006) say('The switch pokes through the side of the body.', { refit: true });
      if (p.style === 'split') {
        const v = seat - cut, room = 4.6 + v > .5 ? 4.6 + v : 0, len = Math.max(4.8, room - v + .2);
        if (above && shell(room ? (soft(p) ? at2(each(p, sq(18.6, 18.6, 3.5))) : placeCS(18.6)) : at2(each(p, circ(9))), cut + .01, cut + Math.max(room, 2) + .8, above) > .006) v > 0 || (sunk(p) && p.lift > 0) ? say('The switch is too high for the button above it.', { lift: 0 }) : say('The button is too small to cover the switch.', { refit: true });
        if (!sunk(p) && H - cut < BTN_MIN - .05) say('There isn’t enough height for both halves. Make it bigger.', { refit: true });
        if (room) above = above.subtract(at(row(ex(sq(16.6, 16.6, soft(p) ? 2.5 : 0), -1, room))).translate([0, 0, cut]));
        above = above.add(at(row(len > 5.2 ? post(f, 4.7).add(ex(circ(7), 4.6, len)) : post(f, len))).translate([0, 0, seat]));
        below = below.subtract(at(row(socket(f, Math.max(.5, cut - seat + .5)))).translate([0, 0, seat]));
      } else {
        if (src.kind === 'flat' && cut - p.edge - .01 > seat + .1 && shell(placeCS(20.8), seat, cut - p.edge - .01, below) > .006) say('The keycap well breaks through the side.', { refit: true });
        below = below.subtract(at(row(socket(f, big))).translate([0, 0, seat])).subtract(at(ex(each(p, sq(19.6, 19.6, .8)), 0, big)).translate([0, 0, seat]));
      }
      const all = spots(p), t = p.angle * Math.PI / 180;
      for (let i = 0; i < all.length; i++) {
        const [ox, oy] = all[i], x = p.x + ox * Math.cos(t) - oy * Math.sin(t), y = p.y + ox * Math.sin(t) + oy * Math.cos(t);
        switches.push({ x, y, z: seat - SW.recess, key: p.style === 'keycap' || shaped(p) ? i : 0 });
        if (p.style === 'keycap') {
          const r = (w, z) => ex(sq(w, w, 1.6), z, z + .01);
          const cap = Manifold.hull([r(18, 0), r(17.8, 1), r(15.4, 8.4)]).subtract(Manifold.sphere(40, 128).translate([0, 0, 47.4])).subtract(Manifold.hull([ex(sq(16.2), -.01, 0), ex(sq(14.4), 4.59, 4.6)])).add(post(f, 5));
          parts.push({ id: 'cap' + i, name: all.length > 1 ? 'Keycap ' + (i + 1) : 'Keycap', group: 'button', key: i, color: 'button', solid: cap.rotate([0, 0, p.angle]).translate([x, y, seat]), print: seat });
        }
      }
    }

    const artParts = [];
    for (const a of art) {
      const inlay = p.relief === 'inlay', host = a.host, z0 = inlay ? a.z - a.h : a.z;
      let m = ex(a.c, z0, z0 + a.h);
      if (p.style === 'keycap') m = m.subtract(at(ex(each(p, sq(19.6, 19.6, .8)), -a.h - 1, 20)).translate([0, 0, topZ]));
      if (m.isEmpty()) continue;
      if (inlay) { if (host === 'body') below = below.subtract(m); else above = above.subtract(m); }
      artParts.push({ id: 'art' + a.i + (shaped(p) ? host + (a.key || '') : ''), key: a.key, name: 'Colour ' + (a.i + 1), group: host, art: a.i, color: a.color, solid: m, print: host === 'body' ? 0 : p.style === 'split' ? Math.min(cut, seat) : cut });
    }
    if (tex) {      // drop crumbs a deep pattern can leave in tight corners
      const clean = m => { const all = m.decompose(), big = all.filter(x => x.volume() > 5); return big.length && big.length < all.length ? uni(big) : m; };
      below = clean(below); if (above) above = clean(above);
    }
    parts.unshift({ id: 'body', name: 'Body', group: 'body', color: 'body', solid: below, print: 0 });
    if (above) {
      const all = spots(p), z = p.style === 'split' ? Math.min(cut, seat) : cut, one = { group: 'button', color: 'button', print: z };
      if (shaped(p) && all.length > 1) parts.splice(1, 0, ...all.map((o, i) => ({ ...one, id: 'button' + (i || ''), name: 'Button ' + (i + 1), key: i, solid: above.intersect(ex(atB(face(p).offset(p.tex && p.tex !== 'none' ? p.texDepth + .2 : .1, 'Round', 2, 32).translate(o)), -5, big)) })));
      else parts.splice(1, 0, { ...one, id: 'button', name: 'Button', solid: above });
    }
    parts.push(...artParts);

    const loose = below.decompose().filter(x => x.volume() > 1).length;
    if (loose > 1 && !issues.length) say('The body has come apart into separate pieces. Make it bigger or add border.', { refit: true });

    if (ownSpot(p)) for (const i of issues) if (/button is too|switch pokes/.test(i.text) && i.fix?.refit) i.fix = { bx: null, by: null };      // moved too far: let it go back to a spot that works
    const out = parts.filter(x => !x.solid.isEmpty()).map(({ solid, ...r }) => {
      const g = solid.getMesh(), n = g.numProp, vp = n === 3 ? new Float32Array(g.vertProperties) : Float32Array.from({ length: g.vertProperties.length / n * 3 }, (_, i) => g.vertProperties[((i / 3) | 0) * n + i % 3]);
      return { ...r, pos: vp, idx: new Uint32Array(g.triVerts), volume: solid.volume() };
    });
    const bb = below.boundingBox();
    const res = { parts: out, switches, issues, cut, H, range, thick, shows, rim: rimInfo, mouth, magnets, magPitch: magAt ? magAt.d : 0, post: p.style === 'split' ? Math.max(0, cut - seat) : 0, gap: SW.gap, dims: [bb.max[0] - bb.min[0], bb.max[1] - bb.min[1], (p.style === 'keycap' ? Math.max(H, seat + SW.gap + 7.6) : Math.max(rimTop, tall || H + SW.gap))].map(rnd) };
    sweep(src.solid ? [src.solid] : []);
    return res;
  }

  return {
    build, fit, rimHeight, extents, middle,
    fromMesh(pos, detail) { const r = meshToSolid(pos, detail); sweep([r.solid]); return { kind: 'solid', ...r }; },
    fromDemo(n) { const s = demo(n); s.volume(); sweep([s]); return { kind: 'solid', solid: s, repaired: false }; },
    drop(src) { try { src?.solid?.delete(); } catch { } }
  };
}

/* ---------- files ---------- */

export function stl(list) {    // [{pos,idx}]
  const n = list.reduce((a, m) => a + m.idx.length / 3, 0), b = new ArrayBuffer(84 + n * 50), v = new DataView(b); v.setUint32(80, n, true);
  let o = 84;
  for (const { pos, idx } of list) for (let t = 0; t < idx.length; t += 3) {
    const P = [0, 1, 2].map(k => { const i = idx[t + k] * 3; return [pos[i], pos[i + 1], pos[i + 2]]; });
    const u = P[1].map((x, i) => x - P[0][i]), w = P[2].map((x, i) => x - P[0][i]);
    const N = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...N) || 1;
    for (const q of [N.map(x => x / l), ...P]) for (const x of q) { v.setFloat32(o, x, true); o += 4; }
    o += 2;
  }
  return new Uint8Array(b);
}

export function zip(files) {   // [{name,data:Uint8Array}] stored, no compression
  const tab = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  const crc = d => { let c = -1; for (let i = 0; i < d.length; i++) c = tab[(c ^ d[i]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
  const enc = new TextEncoder(), out = [], dir = []; let off = 0;
  for (const { name, data } of files) {
    const nm = enc.encode(name), h = new DataView(new ArrayBuffer(30)), c = crc(data);
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x800, true); h.setUint16(12, 0x21, true); h.setUint32(14, c, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, nm.length, true);
    const d = new DataView(new ArrayBuffer(46));
    d.setUint32(0, 0x02014b50, true); d.setUint16(4, 20, true); d.setUint16(6, 20, true); d.setUint16(8, 0x800, true); d.setUint16(14, 0x21, true); d.setUint32(16, c, true); d.setUint32(20, data.length, true); d.setUint32(24, data.length, true); d.setUint16(28, nm.length, true); d.setUint32(42, off, true);
    out.push(new Uint8Array(h.buffer), nm, data); dir.push(new Uint8Array(d.buffer), nm); off += 30 + nm.length + data.length;
  }
  const ds = dir.reduce((a, x) => a + x.length, 0), e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, ds, true); e.setUint32(16, off, true);
  const all = [...out, ...dir, new Uint8Array(e.buffer)], r = new Uint8Array(all.reduce((a, x) => a + x.length, 0)); let o = 0;
  for (const x of all) { r.set(x, o); o += x.length; }
  return r;
}

export function threeMF(items) {  // [{name, parts:[{name,color,pos,idx}]}], each item one printed piece
  const colors = [...new Set(items.flatMap(i => i.parts.map(p => p.color.toUpperCase())))], enc = new TextEncoder();
  let id = 2, x = 0; const objs = [], build = [], n = v => +v.toFixed(4);
  for (const it of items) {
    const ids = []; let lo = [1e9, 1e9], hi = [-1e9, -1e9];
    for (const p of it.parts) {
      const V = [], T = [];
      for (let i = 0; i < p.pos.length; i += 3) { V.push(`<vertex x="${n(p.pos[i])}" y="${n(p.pos[i + 1])}" z="${n(p.pos[i + 2])}"/>`); for (let a = 0; a < 2; a++) { lo[a] = Math.min(lo[a], p.pos[i + a]); hi[a] = Math.max(hi[a], p.pos[i + a]); } }
      for (let i = 0; i < p.idx.length; i += 3) T.push(`<triangle v1="${p.idx[i]}" v2="${p.idx[i + 1]}" v3="${p.idx[i + 2]}"/>`);
      objs.push(`<object id="${id}" type="model" name="${p.name}" pid="1" pindex="${colors.indexOf(p.color.toUpperCase())}"><mesh><vertices>${V.join('')}</vertices><triangles>${T.join('')}</triangles></mesh></object>`); ids.push(id++);
    }
    objs.push(`<object id="${id}" type="model" name="${it.name}"><components>${ids.map(i => `<component objectid="${i}"/>`).join('')}</components></object>`);
    build.push(`<item objectid="${id++}" transform="1 0 0 0 1 0 0 0 1 ${n(x - lo[0] + 5)} ${n(-lo[1] + 5)} 0"/>`); x += hi[0] - lo[0] + 6;
  }
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><resources><basematerials id="1">${colors.map((c, i) => `<base name="Colour ${i + 1}" displaycolor="${c}"/>`).join('')}</basematerials>${objs.join('')}</resources><build>${build.join('')}</build></model>`;
  return zip([
    { name: '[Content_Types].xml', data: enc.encode('<?xml version="1.0" encoding="UTF-8"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>') },
    { name: '_rels/.rels', data: enc.encode('<?xml version="1.0" encoding="UTF-8"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>') },
    { name: '3D/3dmodel.model', data: enc.encode(xml) }]);
}
