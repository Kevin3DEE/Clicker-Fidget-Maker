// Surface patterns. Each takes a position in repeats (u along the surface, v up it) and gives a height from 0 to 1.
const fr = x => x - Math.floor(x), dome = x => Math.sqrt(Math.max(0, 1 - x * x)), clamp = x => Math.max(0, Math.min(1, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
// distance to the edge of a heart that stands on its point at 0,0 and is about 1.1 tall; negative inside
const heart = (x, y) => {
  x = Math.abs(x); if (x + y > 1) return Math.hypot(x - .25, y - .75) - Math.SQRT2 / 4;
  const m = Math.max(x + y, 0) / 2; return Math.min(Math.hypot(x, y - 1), Math.hypot(x - m, y - m)) * Math.sign(x - y);
};
// distance to the edge of a five-pointed star of radius r round 0,0; negative inside
const star = (x, y, r) => {
  const A = .809016994, B = -.587785252; x = Math.abs(x);
  let t = 2 * Math.max(A * x + B * y, 0); x -= t * A; y -= t * B; t = 2 * Math.max(-A * x + B * y, 0); x += t * A; y -= t * B; x = Math.abs(x); y -= r;
  const k = .48, bx = -B * k, by = A * k - 1, h = Math.max(0, Math.min(r, (x * bx + y * by) / (bx * bx + by * by))); return Math.hypot(x - bx * h, y - by * h) * Math.sign(y * bx - x * by);
};
export const PATTERNS = {
  waves: ['Waves', (u, v) => .5 + .5 * Math.cos(2 * Math.PI * (u + .28 * Math.sin(Math.PI * v)))],
  ripples: ['Ripples', (u, v) => .5 + .5 * Math.cos(2 * Math.PI * v)],
  columns: ['Columns', u => dome(2 * fr(u) - 1)],
  spiral: ['Spiral', (u, v) => dome(2 * fr(u + v * .6) - 1)],
  diamonds: ['Diamonds', (u, v) => { const a = Math.abs(2 * fr(u + v * .6) - 1), b = Math.abs(2 * fr(u - v * .6) - 1); return clamp(1.35 * (1 - Math.max(a, b))); }],
  knit: ['Knitted', (u, v) => {
    const x = 2 * fr(u) - 1, a = (Math.abs(x) - .5) / .5, y = 2 * fr(v * 1.35 - Math.abs(x) * .75) - 1;   // two leaning strands make each V
    return Math.sqrt(Math.max(0, 1 - a * a)) * (.25 + .75 * dome(y));
  }],
  honeycomb: ['Honeycomb', (u, v) => {
    const h = Math.sqrt(3) / 2, d = (cx, cy) => { const x = Math.abs(u - cx), y = Math.abs(v - cy); return .5 - Math.max(x, x * .5 + y * h); };
    const r = Math.round(v / h); let best = -1; for (let j = r - 1; j <= r + 1; j++) { const o = j & 1 ? .5 : 0; best = Math.max(best, d(Math.round(u - o) + o, j * h)); }
    return smooth(.03, .13, best);
  }],
  bricks: ['Bricks', (u, v) => { const row = v / .5, y = fr(row), x = fr(u + (Math.floor(row) & 1 ? .5 : 0)); return smooth(.03, .09, Math.min(x, 1 - x)) * smooth(.06, .18, Math.min(y, 1 - y)); }],
  dots: ['Dots', (u, v) => { const h = Math.sqrt(3) / 2, r = Math.round(v / h); let b = 9; for (let j = r - 1; j <= r + 1; j++) { const o = j & 1 ? .5 : 0; b = Math.min(b, Math.hypot(u - Math.round(u - o) - o, v - j * h)); } return dome(b / .36); }],
  hearts: ['Hearts', (u, v) => {
    const row = .86, k = .66, r = Math.round(v / row); let d = 9;
    for (let j = r - 1; j <= r + 1; j++) { const o = j & 1 ? .5 : 0; d = Math.min(d, heart((u - Math.round(u - o) - o) / k, (v - j * row) / k + .55)); }
    return clamp(-d / .075) * .88 + smooth(.05, .3, -d) * .12;      // crisp sides, nearly flat top
  }],
  stars: ['Stars', (u, v) => {
    const row = .86, r = Math.round(v / row); let d = 9;
    for (let j = r - 1; j <= r + 1; j++) { const o = j & 1 ? .5 : 0; d = Math.min(d, star(u - Math.round(u - o) - o, v - j * row, .43)); }
    return clamp(-d / .05) * .88 + smooth(.03, .16, -d) * .12;
  }],
  scales: ['Fish scales', (u, v) => {       // each row overlaps the one below; a scale stands out most at its rounded tip
    let j = Math.floor(v / .5) + 1, o = j & 1 ? .5 : 0, x = u - Math.round(u - o) - o, y = j * .5 - v, edge = .5 - Math.hypot(x, y);
    if (edge <= 0) { j--; y -= .5; edge = .5; }
    return (.22 + .78 * (y + .5)) * smooth(0, .11, edge);
  }],
  basket: ['Basket', (u, v) => {            // pairs of reeds going over and under each other
    const a = 2 * fr(u * 2) - 1, b = 2 * fr(v * 2) - 1, flat = (Math.floor(u * 2) + Math.floor(v * 2)) & 1, [along, across] = flat ? [a, b] : [b, a], reed = 2 * fr(across + 1) - 1;
    return Math.sqrt(Math.max(0, 1 - reed * reed)) * (.3 + .7 * Math.cos(along * 1.35));
  }],
  zigzag: ['Zigzag', (u, v) => dome(2 * fr(v * 1.5 - Math.abs(2 * fr(u) - 1) * .75) - 1)]
};
const ramp = (z, a, b, w) => smooth(0, 1, (z - a) / w) * smooth(0, 1, (b - z) / w);
const stepFor = o => o.name === 'hearts' || o.name === 'stars' ? Math.max(.28, Math.min(.5, o.size / 24)) : Math.max(.32, Math.min(.8, o.size / (o.name === 'scales' ? 20 : o.name === 'basket' ? 16 : 11)));

export function makeTexture(M) {
  const { Manifold, Mesh, keep } = M;

  // A textured skin for an upright wall: outline is one closed loop, counter-clockwise. The caller cuts out its middle.
  function wall(outline, z0, z1, o) {
    const f = PATTERNS[o.name][1], step = stepFor(o), src = [], pts = [], h = z1 - z0; if (h < 2) return null;
    for (const p of outline) { const q = src.at(-1); if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > .1) src.push(p); }
    // evenly spaced points all the way round, so the pattern comes out equally crisp everywhere
    const legs = src.map((a, i) => { const b = src[(i + 1) % src.length]; return Math.hypot(b[0] - a[0], b[1] - a[1]); }), total = legs.reduce((a, l) => a + l, 0), count = Math.max(12, Math.round(total / step));
    for (let k = 0, i = 0, gone = 0; k < count; k++) { const want = total * k / count; while (i < src.length - 1 && gone + legs[i] < want) gone += legs[i++]; const a = src[i], b = src[(i + 1) % src.length], f = Math.min(1, (want - gone) / (legs[i] || 1)); pts.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]); }
    const N = pts.length, len = new Float64Array(N); let L = 0;
    for (let i = 0; i < N; i++) { len[i] = L; const b = pts[(i + 1) % N]; L += Math.hypot(b[0] - pts[i][0], b[1] - pts[i][1]); }
    // outward directions, evened out round corners
    let nor = pts.map((p, i) => { const a = pts[(i + N - 1) % N], b = pts[(i + 1) % N], x = b[1] - a[1], y = a[0] - b[0], l = Math.hypot(x, y) || 1; return [x / l, y / l]; });
    for (let k = 0; k < 2; k++) nor = nor.map((n, i) => { const a = nor[(i + N - 1) % N], b = nor[(i + 1) % N], x = a[0] + 2 * n[0] + b[0], y = a[1] + 2 * n[1] + b[1], l = Math.hypot(x, y) || 1; return [x / l, y / l]; });
    // how far each point can move before it meets the wall opposite, as in the cleft of a heart
    const clear = (x, y) => { let d = 1e9; for (let i = 0; i < src.length; i++) { const [x1, y1] = src[i], [x2, y2] = src[(i + 1) % src.length], dx = x2 - x1, dy = y2 - y1, t = clamp(((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy)); d = Math.min(d, Math.hypot(x1 + t * dx - x, y1 + t * dy - y)); } return d; };
    let room = pts.map((p, i) => { let t = o.depth; for (let k = 0; k < 6 && clear(p[0] + nor[i][0] * t, p[1] + nor[i][1] * t) < t * .93; k++) t *= .6; return t; });
    for (let k = 0; k < 4; k++) room = room.map((r, i) => Math.min(r, (room[(i + N - 1) % N] + 2 * r + room[(i + 1) % N]) / 4));
    const reps = Math.max(2, Math.round(L / o.size)), at = new Map(pts.map((p, i) => [p[0].toFixed(4) + ',' + p[1].toFixed(4), i])), fade = Math.min(1.4, h / 5);
    const solid = Manifold.extrude([pts], h, Math.max(2, Math.ceil(h / step)) - 1);
    return solid.warpBatch(v => {
      for (let i = 0; i < v.length; i += 3) {
        const j = at.get(v[i].toFixed(4) + ',' + v[i + 1].toFixed(4)); if (j !== undefined) { const d = .03 + room[j] * f(len[j] / L * reps, v[i + 2] / o.size) * ramp(v[i + 2], 0, h, fade); v[i] += nor[j][0] * d; v[i + 1] += nor[j][1] * d; }
        v[i + 2] += z0;
      }
    });
  }

  // An upright wall whose top edge curves inwards by e.
  function round(outline, h, e) {
    const src = [], pts = [], steps = 8; if (h <= e + .5) return null;
    for (const p of outline) { const q = src.at(-1); if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > .06) src.push(p); }
    if (src.length < 8 && src.length < 3) return null;
    for (let i = 0; i < src.length; i++) { const a = src[i], b = src[(i + 1) % src.length], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1)); for (let k = 0; k < n; k++) pts.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); }
    const N = pts.length, at = new Map(pts.map((p, i) => [p[0].toFixed(4) + ',' + p[1].toFixed(4), i]));
    let nor = pts.map((p, i) => { const a = pts[(i + N - 1) % N], b = pts[(i + 1) % N], x = b[1] - a[1], y = a[0] - b[0], l = Math.hypot(x, y) || 1; return [x / l, y / l]; });
    for (let k = 0; k < 2; k++) nor = nor.map((n, i) => { const a = nor[(i + N - 1) % N], b = nor[(i + 1) % N], x = a[0] + 2 * n[0] + b[0], y = a[1] + 2 * n[1] + b[1], l = Math.hypot(x, y) || 1; return [x / l, y / l]; });
    const clear = (x, y, cap) => { let d = cap; for (let i = 0; i < src.length; i++) { const [x1, y1] = src[i], [x2, y2] = src[(i + 1) % src.length]; if (Math.min(x1, x2) - x > d || x - Math.max(x1, x2) > d || Math.min(y1, y2) - y > d || y - Math.max(y1, y2) > d) continue; const dx = x2 - x1, dy = y2 - y1, t = clamp(((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy)); d = Math.min(d, Math.hypot(x1 + t * dx - x, y1 + t * dy - y)); } return d; };
    let room = pts.map((p, i) => { let t = e; for (let k = 0; k < 7 && clear(p[0] - nor[i][0] * t, p[1] - nor[i][1] * t, t) < t * .95; k++) t *= .7; return t; });
    for (let k = 0; k < 6; k++) room = room.map((r, i) => Math.min(r, (room[(i + N - 1) % N] + 2 * r + room[(i + 1) % N]) / 4));
    const last = steps + 1;         // rings: the foot, the curve, and a straight stub that is sliced off for a clean top
    return Manifold.extrude([pts], last, steps).warpBatch(v => {
      for (let i = 0; i < v.length; i += 3) {
        const j = at.get(v[i].toFixed(4) + ',' + v[i + 1].toFixed(4)), r = Math.round(v[i + 2]); if (!r) { v[i + 2] = 0; continue; }
        const a = Math.min(r - 1, steps - 1) / (steps - 1) * 1.4, d = j === undefined ? 0 : room[j] * (1 - Math.cos(a));
        if (j !== undefined) { v[i] -= nor[j][0] * d; v[i + 1] -= nor[j][1] * d; }
        v[i + 2] = r === last ? h + 1 : h - e + e * Math.sin(a);
      }
    }).trimByPlane([0, 0, -1], -h);
  }

  // The same patterns on any model: its surface is split finely and pushed out where it faces sideways.
  function wrap(solid, loop, H, o) {
    const f = PATTERNS[o.name][1], area = solid.surfaceArea(), step = Math.max(stepFor(o), Math.sqrt(area / 42000));
    const g = solid.refineToLength(step).getMesh(), n = g.numProp, P = g.vertProperties, T = g.triVerts, V = P.length / n, pos = new Float32Array(V * 3); let nor = new Float64Array(V * 3);
    for (let i = 0; i < V; i++) for (let k = 0; k < 3; k++) pos[i * 3 + k] = P[i * n + k];
    const same = Uint32Array.from({ length: V }, (_, i) => i); g.mergeFromVert?.forEach((a, i) => { same[a] = g.mergeToVert[i]; });
    for (let t = 0; t < T.length; t += 3) {
      const [a, b, c] = [T[t] * 3, T[t + 1] * 3, T[t + 2] * 3], u = [0, 1, 2].map(k => pos[b + k] - pos[a + k]), w = [0, 1, 2].map(k => pos[c + k] - pos[a + k]);
      const x = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; for (const v of [T[t], T[t + 1], T[t + 2]]) for (let k = 0; k < 3; k++) nor[same[v] * 3 + k] += x[k];
    }
    // even out the directions over a couple of millimetres, so that narrow grooves move as one and never fold over
    let dir = nor; for (let i = 0; i < V; i++) { const k = i * 3, l = Math.hypot(dir[k], dir[k + 1], dir[k + 2]) || 1; dir[k] /= l; dir[k + 1] /= l; dir[k + 2] /= l; }
    for (let pass = 0; pass < 14; pass++) {
      const next = new Float64Array(V * 3), cnt = new Float64Array(V);
      for (let t = 0; t < T.length; t += 3) for (let e = 0; e < 3; e++) { const a = same[T[t + e]], b = same[T[t + (e + 1) % 3]], w = 1; for (let k = 0; k < 3; k++) next[a * 3 + k] += dir[b * 3 + k] * w; cnt[a] += w; }
      for (let i = 0; i < V; i++) if (cnt[i]) for (let k = 0; k < 3; k++) next[i * 3 + k] = next[i * 3 + k] / cnt[i] * .7 + dir[i * 3 + k] * .3;
      dir = next;
    }
    nor = dir;
    // distance round the model by compass direction, from its outline
    const B = 360, rad = new Float64Array(B), run = new Float64Array(B + 1);
    for (let i = 0; i < loop.length; i++) { const a = loop[i], b = loop[(i + 1) % loop.length], s = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .3)); for (let k = 0; k < s; k++) { const x = a[0] + (b[0] - a[0]) * k / s, y = a[1] + (b[1] - a[1]) * k / s, j = Math.floor(fr(Math.atan2(y, x) / 2 / Math.PI) * B) % B; rad[j] = Math.max(rad[j], Math.hypot(x, y)); } }
    for (let j = 0; j < B; j++) if (!rad[j]) rad[j] = rad[(j + B - 1) % B] || 1;
    for (let j = 0; j < B; j++) { const a = rad[j], b = rad[(j + 1) % B], t = 2 * Math.PI / B; run[j + 1] = run[j] + Math.sqrt(a * a + b * b - 2 * a * b * Math.cos(t)); }
    const reps = Math.max(2, Math.round(run[B] / o.size)), out = new Float32Array(V * 3);
    for (let i = 0; i < V; i++) {
      const s = same[i] * 3, l = Math.max(.35, Math.hypot(nor[s], nor[s + 1], nor[s + 2])), x = pos[s], y = pos[s + 1], z = pos[s + 2], N = [nor[s] / l, nor[s + 1] / l, nor[s + 2] / l];
      const q = fr(Math.atan2(y, x) / 2 / Math.PI) * B, j = Math.min(B - 1, Math.floor(q)), u = (run[j] + (run[j + 1] - run[j]) * (q - j)) / run[B] * reps;
      const d = o.depth * f(u, z / o.size) * smooth(.3, .75, Math.hypot(N[0], N[1])) * smooth(.2, 1.6, z);
      for (let k = 0; k < 3; k++) out[i * 3 + k] = pos[s + k] + N[k] * d;
    }
    return keep(new Manifold(new Mesh({ numProp: 3, vertProperties: out, triVerts: new Uint32Array(T), mergeFromVert: g.mergeFromVert, mergeToVert: g.mergeToVert })));
  }
  return { wall, wrap, round };
}

// a small shaded picture of a pattern, for its button
export function swatch(canvas, name, ink) {
  const w = canvas.width, h = canvas.height, x = canvas.getContext('2d'), im = x.createImageData(w, h), f = name === 'none' ? () => 0 : PATTERNS[name][1], c = [1, 3, 5].map(i => parseInt(ink.slice(i, i + 2), 16));
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const s = 36, a = f(i / s, (h - j) / s), g = (f((i + 1.5) / s, (h - j) / s) - a) * 2.2 + (a - f(i / s, (h - j - 1.5) / s)) * -2.2, k = Math.max(.35, Math.min(1.5, .82 + a * .25 - g)), q = (j * w + i) * 4; for (let n = 0; n < 3; n++) im.data[q + n] = Math.min(255, c[n] * k + (k > 1 ? (k - 1) * 110 : 0)); im.data[q + 3] = 255; }
  x.putImageData(im, 0, 0);
}
