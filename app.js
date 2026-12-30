import { FONTS } from './fonts.js';
import { PATTERNS, swatch } from './texture.js';
import { makeEngine, traceImage, stl, zip, threeMF, SW, minWidth, minPitch, bodyMin, plain as isPlain } from './engine.js';
const $ = i => document.getElementById(i), wait = $('wait');
const fail = (t, e) => { console.error(e); wait.hidden = false; wait.textContent = t; };
let THREE, Orbit, toCreased;
try {
  THREE = await import('three');
  ({ OrbitControls: Orbit } = await import('three/addons/controls/OrbitControls.js'));
  ({ toCreasedNormals: toCreased } = await import('three/addons/utils/BufferGeometryUtils.js'));
} catch (e) { fail('The 3D viewer didn’t load. Check your connection and reload.', e); throw e; }
let engine;
try {
  const [{ default: Module }, { default: b64 }] = await Promise.all([import('./manifold.js'), import('./manifold-wasm.js')]);
  const M = await Module({ wasmBinary: Uint8Array.from(atob(b64), c => c.charCodeAt(0)) }); M.setup(); engine = makeEngine(M);
} catch (e) { fail('The shape engine couldn’t start in this browser. Try a recent Chrome, Edge, Firefox or Safari.', e); throw e; }

/* ---------- state ---------- */
const BASE = {
  style: 'split', size: 48, margin: 2, bridge: 1.5, bodyH: 13, btnH: 8, edge: 1, relief: 'stepped', reliefH: .6, bg: 'auto', tol: 28, smooth: 3, colors: 4, shape: 'follow',
  v: 3, make: 'clicker', thick: null, font: 'rubik', letter: null, count: 1, layout: 'row', pitch: 0, angle: 0, x: 0, y: 0, bx: null, by: null, auto: true, fit: .1, rot: [0, 0, 0], cut: .65, deep: 18, tex: 'none', texSize: 6, texDepth: .8, ring: false, magnet: false, magD: 6, magT: 2, magN: 2, magLayout: 'auto', magPitch: null, magFit: .3, ringAngle: 90, opener: false, openAngle: null, openW: 22.5, openD: 22, openH: 2.4, openLip: 1,
  cBody: '#1f50e6', cBtn: '#fff6e0', cShaft: '#1b1a17', art: {}, role: 'whole', bodyShape: 'match', show: null, rimH: null, lift: 0, btnShape: 'match', btnW: 26, seat: 'in', proud: 5, rim: 2, slack: .4
};
let p = structuredClone(BASE), source = null, raw = null, img = null, origin = null, res = null, past = [], future = [], clicks = 0;
const SPREAD = ['count', 'layout', 'pitch'], TRACE = ['bg', 'tol', 'smooth', 'colors', 'shape'], PLACE = ['make', 'magnet', 'magT', 'style', 'size', 'margin', 'bridge', 'angle', 'font', 'letter', ...SPREAD, 'cut', 'deep', 'rot', 'role', 'lift', 'btnShape', 'btnW', 'seat', 'rim', 'slack', 'opener', 'openH', 'openLip', ...TRACE];

const STARTERS = [
  ['cat', 'Cat', {}], ['barrel', 'Barrel', { size: 50, cut: .72, cBody: '#9a5a2c', cBtn: '#c98544' }],
  ['bottle', 'Cork bottle', { style: 'plunger', size: 103, cut: .874, cBody: '#1f6b45', cBtn: '#d9a566' }], ['text', 'Your text', { margin: 3, colors: 1, bridge: 3, relief: 'raised', reliefH: 1.2, cBody: '#e23d3d', cBtn: '#e23d3d' }]];

/* ---------- controls ---------- */
const isWords = () => origin?.demo === 'text', flat = () => source?.kind === 'flat', solid = () => source?.kind === 'solid';
const R = (k, l, min, max, step, o = {}) => ({ t: 'range', k, l, min, max, step, u: 'mm', x: 1, ...o }), S = (k, l, opts, o = {}) => ({ t: 'seg', k, l, opts, ...o });
const slotNote = () => { const m = res?.mouth; return !m ? '' : (m.width < p.openW ? ` It’s ${m.width} mm wide here, the most that fits this side.` : '') + (m.trimmed ? ' The rounded bottom was cut flat to make room for it.' : '') + (m.reaches ? '' : ' This side is wide and flat, so the can’s rim may get in the way. A narrower or rounder side works better.'); };
const plain = () => isPlain(p), slotted = () => p.opener && (plain() || p.style !== 'plunger');
const movable = () => !plain() && p.style === 'split' && p.btnShape !== 'match' && !cap(), ownSpot = () => movable() && p.bx != null;
const cap = () => !plain() && solid() && p.role === 'button', inside = () => !plain() && p.style === 'split' && p.seat === 'in', yes = [[false, 'Off'], [true, 'On']];
const KINDS = [['clicker', 'Clicker'], ['opener', 'Can opener'], ['ring', 'Keychain'], ['magnet', 'Magnet']], has = k => k === 'clicker' ? !plain() : !!p[k]; let kindNote = '';
const magnetic = () => p.magnet && (plain() || p.style !== 'plunger');
// heading, controls, when it applies, which category it lives in
const UI = [
  ['Your words', [
    { t: 'text', k: 'text', l: 'Text', when: () => origin?.demo === 'text' },
    { t: 'font', k: 'font', l: 'Font', when: isWords },
    R('letter', 'Letter size', 3, 60, .5, { when: isWords })], null, 'shape'],
  ['', [
    S('shape', 'Outline', [['follow', 'Follow shape'], ['round', 'Rounded'], ['circle', 'Circle']], { when: flat }),
    S('bg', 'Background', [['auto', 'Remove'], ['keep', 'Keep']], { when: () => flat() && origin?.demo !== 'text' && p.shape === 'follow' && !img?.alpha }),
    R('tol', 'How much background to remove', 4, 90, 1, { u: '', whole: true, when: () => flat() && p.shape === 'follow' && p.bg === 'auto' && !img?.alpha }),
    S('role', 'Use this model as', [['whole', 'Whole clicker'], ['button', 'The button']], { when: () => solid() && !plain(), note: () => p.role === 'button' ? 'A body is made to fit around your model.' : 'The model is split into a body and a button.' }),
    S('bodyShape', 'Body around it', [['match', 'Follow model'], ['round', 'Rounded box'], ['circle', 'Circle']], { when: () => cap() }),
    { t: 'turn', l: 'Turn the model', when: solid }], null, 'shape'],
  ['Size', [
    R('size', 'Longest side', 20, 160, 1, { note: () => cap() ? 'This is the model. The body adds its rim around it.' : '' }),
    R('margin', 'Border', 0, 30, .5, { when: flat }),
    R('thick', 'Thickness', 2, 30, .5, { when: () => plain() && flat() }),
    R('bodyH', 'Body depth', 12.5, 45, .5, { when: () => !plain() && (flat() || cap()) }),
    R('btnH', 'Button depth', 6, 25, .5, { when: () => !plain() && flat() && p.style === 'split' })], null, 'shape'],
  ['Clean up', [
    R('smooth', 'Smoothness', 0, 10, 1, { u: '', when: flat }),
    R('bridge', 'Bridge gaps', 0, 6, .5, { when: flat }),
    R('edge', 'Rounded edges', 0, 2, .25, { when: () => flat() || cap() })], null, 'shape'],
  ['', [
    S('style', 'How it clicks', [['split', 'Top presses'], ['keycap', 'Keycaps'], ['plunger', 'Deep plunger']], { when: () => !cap(), note: () => (p.wasStyle ? 'Deep plunger loads its switch from below, so it can’t share the base with a can opener or magnets. ' : '') + ({ split: 'The top slice of your shape is the button.', keycap: 'Your shape holds the switch. Use the printed caps or your own keycaps.', plunger: 'The switch hides inside the body and a shaft reaches up to a small button, like a cork.' })[p.style] }),
    S('seat', 'Where the button sits', [['top', 'On top'], ['in', 'Inside the body']], { when: () => p.style === 'split' && !cap(), note: () => p.seat === 'in' ? 'A rim around the button hides the switch.' : 'You can see the switch in the gap.' }),
    R('cut', 'Where it splits', .1, 1, .005, { u: '%', x: 100, when: () => solid() && !cap() })], () => !plain(), 'button'],
  ['', [
    S('btnShape', 'Button shape', [['match', 'Match body'], ['square', 'Square'], ['round', 'Rounded'], ['circle', 'Circle']], { when: () => p.style === 'split' && !cap(), note: () => p.btnShape === 'match' ? 'The button fills the whole top, so there’s nowhere to move it. Pick another shape to place it yourself.' : flat() ? 'The body keeps its outline and the picture runs across both.' : p.seat === 'in' ? 'The body keeps its shape around the button.' : 'The top slice is trimmed to this shape.' }),
    R('btnW', 'Button width', 19, 70, .5, { when: () => p.style === 'split' && p.btnShape !== 'match' }),
    R('proud', 'How far it sticks out', -3, 8, .5, { when: () => inside() && !cap() }),
    R('show', 'How far it sticks out', -3, 40, .5, { when: () => cap(), note: 'The rest of the model sits down inside the rim.' })], () => !plain(), 'button'],
  ['Where the button goes', [
    { t: 'btn', l: 'Centre the button', id: 'midbtn' },
    { t: 'btn', l: 'Drag it in the preview', id: 'grab' },
    R('bx', 'Left or right', -40, 40, .5, { note: () => 'Minus is left, plus is right.' }),
    R('by', 'Forward or back', -40, 40, .5, { note: () => 'Minus is forward, plus is back.' + (movable() && Math.hypot(p.x - (p.bx ?? p.x), p.y - (p.by ?? p.y)) > .3 ? ' The switch sits a little to one side, because it doesn’t fit right under the middle.' : ' The switch moves with it.') })], () => movable(), 'button'],
  ['Rim around it', [
    R('rimH', 'Rim height', 5, 60, .5, { when: inside, note: () => solid() && !cap() ? 'It can’t go higher than your model’s own wall.' : 'The button stays put, so a higher rim leaves less of it showing.' }),
    R('rim', 'Rim thickness', 1.2, 5, .2, { when: inside }),
    R('slack', 'Gap around the button', .2, 1, .05, { when: inside })], () => !plain(), 'button'],
  ['', [
    S('count', 'Number of switches', [1, 2, 3, 4, 5, 6].map(n => [n, '' + n]), { when: () => p.style !== 'plunger', note: () => p.count < 2 || p.style === 'keycap' ? '' : p.btnShape === 'match' || cap() ? 'One button rests on all of them. Pick another button shape to give each its own.' : 'Each switch gets its own button.' }),
    S('layout', 'Arrange them in', [['row', 'A row'], ['column', 'A column'], ['grid', 'A grid']], { when: () => p.count > 1 && p.style !== 'plunger' }),
    R('pitch', 'Space between switches', 19, 70, .5, { when: () => p.count > 1 && p.style !== 'plunger', note: 'Measured middle to middle.' })], () => !plain(), 'switch'],
  ['Position', [
    R('x', 'Move switch left or right', -40, 40, .5, { note: 'Minus is left, plus is right.' }),
    R('y', 'Move switch forward or back', -40, 40, .5, { note: 'Minus is forward, plus is back.' }),
    R('lift', 'Move switch up or down', -40, 40, .5, { when: () => p.style !== 'plunger', note: () => 'Minus is down, plus is up. ' + (res?.post > .3 ? 'The button’s post gets longer to reach the switch.' : cap() ? 'A deeper body gives it more room to move.' : flat() ? 'A deeper body or button gives it more room to move.' : '') }),
    R('deep', 'Move switch up or down', 17, 60, .5, { when: () => p.style === 'plunger', note: 'Measured from the bottom.' }),
    R('angle', 'Turn the switch', 0, 90, 5, { u: '°' }),
    { t: 'btn', l: 'Centre the switch', id: 'midsw' },
    { t: 'btn', l: 'Find the best spot', id: 'centre', when: () => !p.auto || ownSpot() }], () => !plain(), 'switch'],
  ['Fit', [
    R('fit', 'Looseness of the fit', 0, .4, .05)], () => !plain(), 'switch'],
  ['', [
    S('relief', 'Finish', [['stepped', 'Steps'], ['raised', 'Raised'], ['inlay', 'Flush'], ['none', 'None']], { note: () => ({ stepped: 'Each colour sits higher than the last, so it reads in one filament too.', raised: 'All colours stand the same height above the button.', inlay: 'Colours are set level with the surface. Needs a multi-colour printer.', none: 'A plain top.' })[p.relief] }),
    R('colors', 'Colours', 1, 8, 1, { u: '', whole: true, when: () => p.relief !== 'none' && origin?.demo !== 'text' }),
    R('reliefH', 'Layer height of each colour', .2, 2, .2, { when: () => p.relief !== 'none' })], flat, 'picture'],
  ['', [
    { t: 'tex', k: 'tex' },
    R('texSize', 'Pattern size', 3, 20, .5, { when: () => p.tex !== 'none' }),
    R('texDepth', 'Pattern depth', .3, 2, .1, { when: () => p.tex !== 'none' })], null, 'texture'],
  ['', [
    { t: 'schemes' },
    { t: 'colors' }], null, 'colour'],
  ['', [
    { t: 'kinds', k: 'make', l: 'Pick one or more', note: () => kindNote }], null, 'extras'],
  ['Can opener', [
    R('openAngle', 'Slot position', 0, 355, 5, { u: '°', note: () => 'Slide the slot over the pull tab, then tilt to lift it.' + slotNote() }),
    R('openW', 'Slot width', 14, 32, .5),
    R('openD', 'Slot depth', 8, 32, .5),
    R('openH', 'Slot height', 1.6, 4, .1),
    R('openLip', 'Lip thickness', .6, 2, .1)], slotted, 'extras'],
  ['Keychain', [
    R('ringAngle', 'Loop position', 0, 355, 5, { u: '°' })], () => p.ring, 'extras'],
  ['Magnets', [
    S('magSize', 'Common sizes, in mm', ['5x2', '6x2', '6x3', '8x3', '10x2', '10x3', '12x3', '20x3'].map(v => [v, v.replace('x', ' × ')]), { many: true, get: () => p.magD + 'x' + p.magT, note: 'Round magnets, width × thickness. Set any other size below.' }),
    R('magD', 'Magnet width', 2, 30, .1),
    R('magT', 'Magnet thickness', 1, 10, .1),
    R('magN', 'Number of magnets', 1, 12, 1, { u: '', whole: true }),
    S('magLayout', 'Arrange them in', [['auto', 'Best fit'], ['row', 'A row'], ['column', 'A column'], ['ring', 'A ring']], { when: () => p.magN > 1 }),
    R('magPitch', 'Space between magnets', 4, 100, .5, { when: () => p.magN > 1, note: 'Measured middle to middle.' }),
    R('magFit', 'Gap around the magnet', 0, 1, .05, { note: 'Pockets are open underneath, so the magnets sit level with the bottom.' })], magnetic, 'extras']];
const all = UI.flatMap(g => g[1]);
const TIPS = {
  font: 'The style of the letters. You can also load a font file of your own.', letter: 'How tall a capital letter is. The clicker grows or gets a thicker border to suit.', layout: 'How the switches are lined up.', pitch: 'How far apart the switches are. More space makes a bigger clicker.',
  make: 'Turn on everything you want it to be. Any mix works.', thick: 'How thick the piece is, not counting the raised picture.',
  text: 'The words on your design. Press Enter for a new line.', role: 'Choose whether your model becomes the entire clicker or just the part you press.', bodyShape: 'The outline of the body made around your model.', turn: 'Rotates the model a quarter turn each press.',
  shape: 'The outline of the clicker, seen from above.', bg: 'Cuts away the plain area around your picture, or keeps it.', smooth: 'Evens out jagged edges in the picture. Raise it for rough or tiny pictures, lower it to keep fine detail and sharp corners.', tol: 'Higher removes more shades near the background colour. Lower it if parts of the picture vanish.',
  size: 'The longest measurement of your design. Everything scales with it, except the switch.', margin: 'Adds a plain edge around the picture. More makes the clicker sturdier.', bridge: 'Joins loose pieces and fills narrow slots. Raise it if letters or parts are separate.', edge: 'Softens the sharp outer edges.',
  bodyH: 'How tall the bottom part is. The switch sits inside it.', btnH: 'How tall the part you press is.',
  style: 'Which part you press, and where the switch goes.', seat: 'On top leaves a gap where the switch shows. Inside hides it behind a rim.', btnShape: 'The outline of the part you press.', btnW: 'How wide the button is, side to side.',
  proud: 'How much of the button shows above the rim.', show: 'How much of your model shows above the rim.', rimH: 'How tall the wall around the button is. Lower shows more of the button, higher hides more.', rim: 'How thick the wall around the button is. Thicker is stronger.', slack: 'The space between button and rim. Raise it if the button rubs, lower it if it wobbles.',
  count: 'How many switches the clicker holds. It grows to fit them.', cut: 'How far up the model the body ends and the button begins.', x: 'Slides the switch sideways inside the body.', y: 'Slides the switch towards you or away from you.', lift: 'Raises or lowers the switch inside the model.', deep: 'How high the top of the switch sits inside the body.',
  angle: 'Rotates the switch and its socket.', centre: 'Puts the switch back in the roomiest spot.', midsw: 'Puts the switch in the middle of the clicker.', midbtn: 'Puts the button in the middle of the clicker.', grab: 'Then drag the button to where you want it. Press this again when you’re done.', bx: 'Slides the button sideways. The switch goes with it.', by: 'Slides the button towards you or away from you. The switch goes with it.', relief: 'How the picture’s colours stand on the surface.', colors: 'How many colours the picture is reduced to. Fewer is easier to print.', reliefH: 'How thick each colour is. Use a multiple of your printer’s layer height.',
  tex: 'A raised pattern around the outside walls. The top and the button’s moving gap stay smooth.', texSize: 'How big each repeat is. Smaller packs in more detail.', texDepth: 'How far the pattern stands out. It adds this much to each side of the clicker.',
openAngle: 'Which side the slot opens on. 0° is the right side, 270° is the front.', openW: 'How wide the slot is. It needs to be wider than the pull tab.', openD: 'How far the slot goes in under the clicker.', openH: 'The gap the pull tab slides into.', openLip: 'The thin part that goes under the tab. Thinner slips in more easily, thicker is stronger.',
  magSize: 'Pick the size printed on your magnets’ packet.', magD: 'How wide each round magnet is.', magT: 'How thick each magnet is. The base gets thicker to hold it.', magN: 'How many magnets go underneath. More magnets hold harder.', magLayout: 'How the magnets are lined up. Best fit spreads them as wide as your shape allows.', magPitch: 'How far apart the magnets are. Wider stops it from spinning or tipping.', magFit: 'Extra width in each pocket. Raise it if magnets won’t go in, lower it if they fall out.',
  ringAngle: 'Where around the edge the loop goes. 0° is the right side, 90° is the back.', fit: 'Extra room for the switch and the button post. Raise it if parts are too tight, lower it if they’re loose.'
}, CHOICES = {
  'style.split': 'The top of your design is the button.', 'style.keycap': 'Your design holds the switch and you press a keycap.', 'style.plunger': 'The switch hides deep inside, with a shaft up to a small button, like a cork.',
  'relief.stepped': 'Each colour sits higher than the last. Works with one filament.', 'relief.raised': 'All colours stand the same height above the surface.', 'relief.inlay': 'Colours sit level with the surface. Needs a multi-colour printer.', 'relief.none': 'A plain top with no picture.',
'make.clicker': 'Has a keyboard switch and a button you press. Turn it off for a simple solid piece.', 'make.opener': 'Cuts a slot in the bottom edge that lifts the pull tab on a drink can.', 'make.ring': 'Adds a loop for a key ring, level with the bottom so it prints flat on the bed.', 'make.magnet': 'Adds round pockets underneath for magnets.',
  'role.whole': 'Your model is split into a body and a button.', 'role.button': 'Your model is what you press, and a body is made around it.'
}, PARTS = { cBody: 'Colour of the bottom part.', cBtn: 'Colour of the part you press.', cShaft: 'Colour of the shaft between switch and button.' },
  ACTIONS = { explode: 'Spreads the parts out so you can see each one.', slice: 'Cuts it open to show the inside.', under: 'Shows the bottom of the clicker. You can also drag the view upwards.', view: 'Returns to the starting angle.', x3mf: 'One file with every part and its colours. Best for most slicers.', xstl: 'Each part as its own file, without colours.', xfit: 'A tiny body and keycap to check your switch fits before a full print.', reset: 'Puts every setting back to how this design started.' };
/* ---------- categories ---------- */
const svg = d => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const TABS = [
  ['start', 'Start', 'Bring your own picture or 3D model, or play with an example.', 'M12 4v11M7.5 8.5L12 4l4.500 4.500M4 15v5h16v-5'],
  ['shape', 'Shape', 'The outline of your clicker, and how big it is.', 'M12 3l8 4.600v8.800L12 21l-8-4.600V7.600z'],
  ['button', 'Button', 'The part you press.', 'M5 13h14v7H5zM8 13V8h8v5M12 2v3M6.500 3.500l1.500 2M17.500 3.500l-1.500 2', () => !plain()],
  ['switch', 'Switch', 'The keyboard switches inside, and where they sit.', 'M4 4h16v16H4zM12 8v8M8 12h8', () => !plain()],
  ['picture', 'Picture', 'How your picture stands on top.', 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.500 9h.01', () => flat()],
  ['texture', 'Texture', 'A raised pattern round the outside.', 'M4 4h16v16H4zM4 12L12 4M4 20L20 4M12 20l8-8'],
  ['colour', 'Colour', 'Pick a ready-made pair, or choose each part yourself.', 'M12 3c4 5 6.500 8 6.500 11.500a6.500 6.500 0 0 1-13 0C5.500 11 8 8 12 3z'],
  ['extras', 'Extras', 'Make it more than a clicker. Mix as many as you like.', 'M12 4v16M4 12h16'],
  ['print', 'Print', 'Save the files for your slicer.', 'M12 3v11M7.500 10L12 14.500 16.500 10M4 16v4h16v-4']];
let tab = 'start'; const open = () => TABS.filter(t => !t[4] || t[4]());
$('rail').innerHTML = TABS.map(t => `<button role="tab" id="tab-${t[0]}" data-tab="${t[0]}" aria-controls="panel">${svg(t[3])}<span>${t[1]}</span></button>`).join('');
let sliding = false; function goTab(t) { tab = t; sliding = false; hideTip(); paint(); $('panel').scrollTop = 0; $('tab-' + t).scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
$('rail').onclick = e => { const b = e.target.closest('[data-tab]'); if (b) goTab(b.dataset.tab); };
$('next').onclick = () => { const o = open(); goTab(o[o.findIndex(t => t[0] === tab) + 1][0]); };
// little pictures for the choices that are easier to see than to read
const PIC = {
  'style.split': 'M4 13h16v7H4zM4 10V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v4z', 'style.keycap': 'M3 14h18v6H3zM8 14l1.500-8h5L16 14', 'style.plunger': 'M7 21V12l3-4V5h4v3l3 4v9zM10 5V2h4v3',
  'seat.top': 'M4 14h16v6H4zM6 11h12V6H6z', 'seat.in': 'M4 9v11h16V9h-3v6H7V9zM9.500 12h5V5h-5z',
  'btnShape.match': 'M12 20C4 14 3 10 4.500 7 6.500 4 10 4.500 12 8c2-3.500 5.500-4 7.500-1C21 10 20 14 12 20z', 'btnShape.square': 'M5 5h14v14H5z', 'btnShape.round': 'M9 5h6a4 4 0 0 1 4 4v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4V9a4 4 0 0 1 4-4z', 'btnShape.circle': 'M12 4a8 8 0 1 0 0 16a8 8 0 0 0 0-16z',
  'shape.follow': 'M12 20C4 14 3 10 4.500 7 6.500 4 10 4.500 12 8c2-3.500 5.500-4 7.500-1C21 10 20 14 12 20z', 'shape.round': 'M9 5h6a4 4 0 0 1 4 4v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4V9a4 4 0 0 1 4-4z', 'shape.circle': 'M12 4a8 8 0 1 0 0 16a8 8 0 0 0 0-16z',
  'relief.stepped': 'M3 20h18v-4h-5v-4h-5V8H6v8H3z', 'relief.raised': 'M3 20h18v-5h-4V9H7v6H3z', 'relief.inlay': 'M3 20h18V9H3zM8 9v5h8V9', 'relief.none': 'M3 20h18V11H3z',
  clicker: 'M5 13h14v7H5zM8 13V7h8v6', opener: 'M7 4h10l1 3v11l-1 3H7l-1-3V7zM6 7h12M10 4.500h4', ring: 'M12 9a6 6 0 1 0 0 12a6 6 0 0 0 0-12zM12 9V7a2.500 2.500 0 1 0-2.500-2.500', magnet: 'M6 4v8a6 6 0 0 0 12 0V4h-4v8a2 2 0 0 1-4 0V4zM6 8h4M14 8h4'
};
const SCHEMES = [['Blue raspberry', '#1f50e6', '#fff6e0'], ['Cherry', '#d92b3a', '#fff6e0'], ['Bubblegum', '#ff7fb0', '#fff0f5'], ['Lime soda', '#8fd11f', '#fffbe6'], ['Orange pop', '#ff7a1a', '#fff0d6'], ['Grape', '#6a3fb5', '#ffd84d'], ['Midnight', '#1b1a17', '#ff5a3c'], ['Mint chip', '#7fdcc0', '#4a2f22'], ['Cola', '#5a2a1c', '#e9d7b8'], ['Lemon ice', '#ffd21f', '#1f50e6'], ['Seafoam', '#0f8f8c', '#fff6e0'], ['Snow', '#f4f2ea', '#b9bec8']];
const STARTPIC = {
  cat: '<path fill="#8f9bb0" d="M20 44L22 14 42 26h16L78 14l2 30c4 26-10 42-30 42S16 70 20 44z"/><path fill="#f2a3a8" d="M27 34l1-11 10 8zM73 34l-1-11-10 8z"/><g fill="#23232b"><ellipse cx="36" cy="50" rx="5" ry="7"/><ellipse cx="64" cy="50" rx="5" ry="7"/></g><ellipse cx="42" cy="66" rx="11" ry="9" fill="#fff6e8"/><ellipse cx="58" cy="66" rx="11" ry="9" fill="#fff6e8"/><path fill="#f2a3a8" d="M45 58h10l-5 6z"/><path d="M50 64v4c-2 5-7 5-9 2M50 68c2 5 7 5 9 2" fill="none" stroke="#23232b" stroke-width="2.500" stroke-linecap="round"/>',
  barrel: '<path fill="#9a5a2c" d="M26 14h48c9 22 9 50 0 72H26c-9-22-9-50 0-72z"/><path fill="#b87339" d="M42 14h16c3 24 3 48 0 72H42c-3-24-3-48 0-72z"/><path d="M34 14c-6 24-6 48 0 72M66 14c6 24 6 48 0 72" fill="none" stroke="#6e3d1b" stroke-width="2"/><path fill="#3b3a40" d="M22 27h56l1.500 8h-59zM20.500 65h59L78 73H22z"/>',
  bottle: '<path fill="#1f6b45" d="M42 22h16v18c0 6 11 9 11 20v27H31V60c0-11 11-14 11-20z"/><path fill="#d9a566" d="M43 8h14v14H43z"/><path fill="#fff6e0" d="M31 60h38v16H31z"/><path fill="#d92b3a" d="M50 74l-6-5.500c-2-3 3-6 6-2.500 3-3.500 8-.500 6 2.500z"/><path fill="#2f8a5c" d="M35 60c0-8 8-10 10-18v18z"/>',
  text: '<rect x="10" y="22" width="80" height="58" rx="14" fill="#a92525"/><rect x="10" y="16" width="80" height="58" rx="14" fill="#e23d3d"/><path d="M28 60L38 30l10 30M31.500 50h13M58 60V30h8c10 0 10 13 1 14 12 0 12 16 0 16z" fill="none" stroke="#fff6e0" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/>' };
$('ctl').innerHTML = UI.map(([h, cs], g) => `<section data-g="${g}">${h ? `<h3>${h}</h3>` : ''}` + cs.map((c, i) => {
  const id = 'c-' + (c.k || c.id || c.t), note = c.note ? `<small id="${id}-n"></small>` : '';
  return `<div class="c" data-c="${g}.${i}">` + ({
    range: () => `<div class="num"><label for="${id}">${c.l}</label><span><input type="number" id="n-${c.k}" inputmode="${c.min < 0 ? 'text' : 'decimal'}" step="${+(c.step * c.x).toFixed(3)}" aria-label="${c.l}${c.u ? ', ' + ({ mm: 'millimetres', '°': 'degrees', '%': 'percent' })[c.u] : ''}"><i>${c.u}</i></span><button class="rs" id="r-${c.k}" data-r="${c.k}" title="Back to default" aria-label="Reset ${c.l} to default"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12a7 7 0 1 0 2.4-5.3M5 4v4.5h4.5"/></svg></button></div><input type="range" id="${id}" min="${c.min}" max="${c.max}" step="${c.step}"><small class="hint" id="h-${c.k}" role="status"></small>`,
    kinds: () => `<div class="l" id="${id}-l">${c.l}</div><div class="kinds" role="group" aria-labelledby="${id}-l">${KINDS.map(k => `<button data-kind="${k[0]}">${svg(PIC[k[0]])}${k[1]}<i aria-hidden="true"><svg viewBox="0 0 16 16"><path d="M3 8.5l3.5 3.5L13 4.5"/></svg></i></button>`).join('')}</div>`,
    seg: () => `<div class="l" id="${id}-l">${c.l}</div><div class="seg${c.many ? ' many' : ''}${PIC[c.k + '.' + c.opts[0][0]] ? ' pics' : ''}" role="group" aria-labelledby="${id}-l">${c.opts.map((o, j) => `<button data-k="${c.k}" data-j="${j}">${PIC[c.k + '.' + o[0]] ? svg(PIC[c.k + '.' + o[0]]) : ''}${o[1]}</button>`).join('')}</div>`,
    font: () => `<div class="l">${c.l}</div><div class="fonts" role="group" aria-label="Font">${FONTS.map(f => `<button data-font="${f[0]}" style="font-family:'CM ${f[0]}',Rubik;font-weight:${f[2]}">${f[1]}</button>`).join('')}<button data-font="own" style="font-family:'CM own'" hidden></button></div><input type="file" id="fontfile" accept=".ttf,.otf,.woff,.woff2"><label class="b" for="fontfile">Use your own font file</label><small class="hint" id="fonthint" role="status"></small>`,
    tex: () => `<div class="tex" role="group" aria-label="Outside texture">${[['none', ['None']], ...Object.entries(PATTERNS)].map(([k, v]) => `<button data-tex="${k}"><canvas width="92" height="52" aria-hidden="true"></canvas>${v[0]}</button>`).join('')}</div>`,
    text: () => `<label for="${id}">${c.l}</label><textarea id="${id}" rows="2" maxlength="60"></textarea>`,
    turn: () => `<div class="l">${c.l}</div><div class="seg"><button data-turn="0">Tip forward</button><button data-turn="1">Tip sideways</button><button data-turn="2">Spin</button></div>`,
    btn: () => `<button class="b" id="${id}">${c.l}</button>`, colors: () => '<div class="l">Each part</div><div class="sw" id="sw"></div>',
    schemes: () => `<div class="l">Ready-made pairs</div><div class="sch">${SCHEMES.map((s, i) => `<button data-scheme="${i}"><svg viewBox="0 0 64 44" aria-hidden="true"><rect x="6" y="20" width="52" height="22" rx="7" fill="${s[1]}"/><rect x="14" y="5" width="36" height="20" rx="6" fill="${s[2]}"/><path d="M14 19v1a6 6 0 0 0 6 6h24a6 6 0 0 0 6-6v-1a6 6 0 0 1-6 5H20a6 6 0 0 1-6-5z" opacity=".22"/></svg>${s[0]}</button>`).join('')}</div>`
  })[c.t]() + note + '</div>';
}).join('') + '</section>').join('');
$('starters').innerHTML = STARTERS.map(s => `<button data-s="${s[0]}"><svg viewBox="0 0 100 100" aria-hidden="true">${STARTPIC[s[0]]}</svg>${s[1]}</button>`).join('');

function paint() {
  const now = open(); if (!now.some(t => t[0] === tab)) tab = 'extras'; const at = now.findIndex(t => t[0] === tab), T = now[at], nx = now[at + 1];
  TABS.forEach(t => { const b = $('tab-' + t[0]); b.hidden = !now.includes(t); b.setAttribute('aria-selected', t[0] === tab); });
  $('ttl').textContent = T[1]; $('lead').textContent = T[2]; $('start').hidden = tab !== 'start'; $('save').hidden = tab !== 'print'; $('next').hidden = !nx; $('nextname').textContent = nx ? 'Next: ' + nx[1].toLowerCase() : '';
  document.querySelectorAll('#starters button').forEach(b => b.setAttribute('aria-pressed', b.dataset.s === origin?.demo));
  UI.forEach(([, cs, when, home], g) => {
    document.querySelector(`[data-g="${g}"]`).hidden = home !== tab || (when ? !when() : false) || !cs.some(c => !c.when || c.when());
    cs.forEach((c, i) => {
      const el = document.querySelector(`[data-c="${g}.${i}"]`), id = 'c-' + (c.k || c.id || c.t); el.hidden = c.when ? !c.when() : false;
      if (c.k === 'lift' && res?.range) { $(id).min = res.range[0]; $(id).max = res.range[1]; $(id).disabled = res.range[0] === res.range[1]; }
      if (c.k === 'thick' && res?.thick) $(id).min = res.thick.least;
      if (c.k === 'bodyH') $(id).min = Math.ceil(bodyMin(p) * 2) / 2;
      if (c.k === 'pitch') $(id).min = Math.ceil(minPitch(p) * 2) / 2;
      if (c.k === 'btnW') $(id).min = minWidth(p.btnShape);
      if (c.k === 'deep' && res) $(id).max = Math.max(17, Math.min(60, Math.floor(res.H - 6.5)));
      if (c.k === 'show' && res?.shows) $(id).max = Math.max(res.shows.most, res.rim?.sticks ?? 0);
      if (c.k === 'proud') $(id).min = linked() ? -3 : .5;
      if (c.k === 'proud') $(id).max = Math.max(8, res?.rim?.sticks ?? 0);
      if (c.k === 'rimH' && res?.rim) { $(id).min = res.rim.lo; $(id).max = res.rim.hi; }
      if (c.t === 'range') { const v = shown(c.k); if (+$(id).value !== v) $(id).value = v;
        const n = $('n-' + c.k); n.min = +($(id).min * c.x).toFixed(3); n.max = +($(id).max * c.x).toFixed(3); n.disabled = $(id).disabled;
        if (!n.dataset.typing) n.value = +(v * c.x).toFixed(2);
        $('r-' + c.k).disabled = atDefault(c.k); }
      if (c.t === 'seg') el.querySelectorAll('button').forEach(b => { const v = c.opts[b.dataset.j][0]; b.setAttribute('aria-pressed', v === (c.get ? c.get() : p[c.k])); if (v === 'plunger') b.hidden = flat() || p.opener || p.magnet; });
      if (c.t === 'kinds') el.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', has(b.dataset.kind)));
      if (c.k === 'magPitch') $(id).min = Math.ceil((p.magD + p.magFit + 1.2) * 2) / 2;
      if (c.t === 'font') { el.querySelectorAll('[data-font]').forEach(b => { b.setAttribute('aria-pressed', b.dataset.font === p.font); if (b.dataset.font === 'own') { b.hidden = !ownFont; b.textContent = ownFont?.name || ''; } }); }
      if (c.t === 'tex') el.querySelectorAll('button').forEach(b => { b.setAttribute('aria-pressed', b.dataset.tex === p.tex); const v = b.firstChild; if (v.dataset.c !== p.cBody) { v.dataset.c = p.cBody; swatch(v, b.dataset.tex, p.cBody); } });
      if (c.t === 'text' && $(id) !== document.activeElement) $(id).value = p.text ?? '';
      if (c.note) $(id + '-n').textContent = typeof c.note === 'function' ? c.note() : c.note;
    });
  });
  const sw = [['cBody', plain() ? 'Base' : 'Body', p.cBody]]; if (!plain()) sw.push(['cBtn', p.style === 'keycap' ? 'Keycaps' : 'Button', p.cBtn]);
  if (!plain() && p.style === 'plunger') sw.push(['cShaft', 'Shaft', p.cShaft]);
  if (flat() && p.relief !== 'none') source.regions.forEach((r, i) => sw.push(['art' + i, 'Top ' + (i + 1), p.art[i] || r.color]));
  document.querySelectorAll('[data-scheme]').forEach(b => { const s = SCHEMES[b.dataset.scheme]; b.setAttribute('aria-pressed', s[1] === p.cBody && s[2] === p.cBtn); });
  if (!movable()) sliding = false; $('c-grab').setAttribute('aria-pressed', sliding); $('c-grab').textContent = sliding ? 'Drag the button, then press here when done' : 'Drag it in the preview'; document.getElementById('cv').classList.toggle('grab', sliding);
  const box = $('sw'), key = sw.map(s => s[0] + s[1]).join();
  if (box.dataset.key !== key) { box.dataset.key = key; box.innerHTML = sw.map(s => `<label>` + `<input type="color" id="k-${s[0]}">${s[1]}</label>`).join(''); }
  sw.forEach(s => { $('k-' + s[0]).value = s[2]; });
  for (const id of ['count', 'explode', 'xfit']) $(id).hidden = plain();
  $('undo').disabled = !past.length; $('redo').disabled = !future.length;
}
// what each number goes back to: what this design was fitted to, then its example's own settings, then the general default
const letterNow = () => { const c = isWords() && img?.cap, w = c && source?.outline && spanOf(source); return w ? c * (p.size - 2 * (p.margin + wrapOf())) / w : 10; };
const wrapOf = () => inside() && p.btnShape === 'match' ? p.rim + p.slack : 0;
const spanOf = src => { if (!src.span) { const lo = [1e9, 1e9], hi = [-1e9, -1e9]; for (const q of src.outline) for (const v of q) for (const a of [0, 1]) { lo[a] = Math.min(lo[a], v[a]); hi[a] = Math.max(hi[a], v[a]); } src.span = Math.max(hi[0] - lo[0], hi[1] - lo[1]); } return src.span; };
const linked = () => !solid() || cap();
const near = v => Math.round(v * 100) / 100;
const shown = k => k === 'rimH' ? p.rimH ?? near(res?.rim?.h ?? 10) : (k === 'proud' || k === 'show') && res?.rim && p.rimH !== null && linked() ? near(res.rim.sticks) : k === 'show' ? p.show ?? res?.shows?.show ?? 0 : k === 'letter' ? p.letter ?? letterNow() : k === 'bx' ? p.bx ?? p.x : k === 'by' ? p.by ?? p.y : k === 'pitch' ? Math.max(p.pitch, minPitch(p)) : k === 'openAngle' ? p.openAngle ?? res?.mouth?.angle ?? 270 : k === 'magPitch' ? Math.max(p.magPitch ?? near(res?.magPitch || 0), Math.ceil((p.magD + p.magFit + 1.2) * 2) / 2) : k === 'thick' ? p.thick ?? res?.thick?.h ?? 4 : k === 'bodyH' ? Math.max(p.bodyH, Math.ceil(bodyMin(p) * 2) / 2) : p[k];
const usual = k => k === 'bx' || k === 'by' || k === 'show' || k === 'rimH' || k === 'thick' || k === 'magPitch' || k === 'letter' || k === 'openAngle' ? null : k === 'pitch' ? 0 : k === 'texSize' && ['hearts', 'stars', 'basket'].includes(p.tex) ? 9 : p.def?.[k] ?? STARTERS.find(s => s[0] === origin?.demo)?.[2][k] ?? (k === 'size' && solid() ? 60 : BASE[k]);
const atDefault = k => origin?.demo === 'text' && k === 'size' ? !p.mySize : origin?.demo === 'text' && k === 'margin' ? !p.myMargin : k === 'bx' || k === 'by' ? p.bx == null : k === 'x' || k === 'y' ? p.auto : k === 'proud' ? (p.rimH === null || !linked()) && p.proud === usual('proud') : k === 'show' ? p.rimH === null && p.show === null : k === 'letter' || k === 'openAngle' || k === 'rimH' || k === 'thick' || k === 'magPitch' ? p[k] === null : k === 'pitch' ? !p.pitch : Math.abs(p[k] - usual(k)) < 1e-6;
function resetOne(k) {
  delete $('n-' + k).dataset.typing; $('h-' + k).textContent = '';
  if (k === 'x' || k === 'y') { const at = engine.fit(source, p, false), other = k === 'x' ? 'y' : 'x'; p[k] = at[k]; if (Math.abs(p[other] - at[other]) < .05) p.auto = true; paint(); schedule(0); remember(); }
  else { const text = origin?.demo === 'text' && (k === 'size' || k === 'margin'); if (text) { p[k === 'size' ? 'mySize' : 'myMargin'] = false; if (k === 'size') p.letter = null; if (p.mySize) set(k, usual(k)); else { need.text = { border: !p.myMargin }; need.grow = need.place = true; p.lines = null; img = drawText(p.text); retrace(); schedule(0); remember(); } p[k === 'size' ? 'mySize' : 'myMargin'] = false; } else set(k, usual(k)); }
  $('n-' + k).focus();
}
function typed(el) {
  const k = el.id.slice(2), c = all.find(c => c.k === k && c.t === 'range'), hint = $('h-' + k); delete el.dataset.typing; hint.textContent = '';
  let v = el.valueAsNumber; if (!isFinite(v)) { paint(); return; }
  if (c.whole) v = Math.round(v);
  const lo = +el.min, hi = +el.max, u = c.u === 'mm' ? ' mm' : c.u;
  if (v < lo) { v = lo; hint.textContent = `${lo}${u} is the lowest this can go right now.`; } else if (v > hi) { v = hi; hint.textContent = `${hi}${u} is the highest this can go right now.`; }
  set(k, +(v / c.x).toFixed(5)); paint();
}
const color = q => q.art !== undefined ? (p.art[q.art] || q.color) : { body: p.cBody, button: p.cBtn, shaft: p.cShaft }[q.color];

/* ---------- history and changes ---------- */
let last = JSON.stringify(p), hTimer;
function remember() { clearTimeout(hTimer); hTimer = setTimeout(() => { const s = JSON.stringify(p); if (s !== last) { past.push(last); if (past.length > 60) past.shift(); future = []; last = s; paint(); } store(); }, 450); }
function go(from, to) { clearTimeout(hTimer); const cur = JSON.stringify(p); if (cur !== last) { past.push(last); future.length = 0; last = cur; } if (!from.length) return; to.push(last); last = from.pop(); p = JSON.parse(last); if (origin?.demo === 'text') img = drawText(p.lines ?? p.text); retrace(); schedule(0); store(); paint(); }
// Deep plunger loads its switch from below, so a slot or magnets need another way to press. It comes back when they go.
function shareBase() {
  const busy = p.opener || p.magnet;
  if (busy && !plain() && p.style === 'plunger') { p.wasStyle = { size: p.size, def: p.def, cut: p.cut }; p.style = 'split'; p.cut = BASE.cut; p.seat = 'in'; p.lift = 0; }
  else if (!busy && p.wasStyle) { p.style = 'plunger'; p.size = p.wasStyle.size; p.def = p.wasStyle.def; p.cut = p.wasStyle.cut; delete p.wasStyle; }
}
function kind(k) {
  const v = !has(k); kindNote = '';
  if (!v && KINDS.filter(o => has(o[0])).length === 1) { kindNote = 'Turn on something else first, then you can turn this off.'; return paint(); }
  k === 'clicker' ? set('make', v ? 'clicker' : 'plain') : set(k, v);
}
// put the middle of the button at [x, y], or let it follow the switch again
function moveBtn(at) { const lim = v => Math.max(-40, Math.min(40, Math.round(v * 2) / 2)); [p.bx, p.by] = at ? at.map(lim) : [null, null]; p.auto = true; need.place = true; paint(); schedule(110); remember(); }
function set(k, v) {
  if (k === 'bx' || k === 'by') return moveBtn(v === null ? null : k === 'bx' ? [v, shown('by')] : [shown('bx'), v]);
  if (k === 'magSize') { const [d, t] = v.split('x').map(Number); p.magT = t; return set('magD', d); }
  if (k === 'text' && !v.trim()) { p.text = v; clearTimeout(bTimer); issues([{ text: plain() ? 'Type a word to get started.' : 'Type a word to make your clicker.' }]); return; }
  const isText = origin?.demo === 'text'; if (k === 'size') { p.mySize = true; p.letter = null; } if (k === 'letter') p.mySize = false; if (k === 'margin') p.myMargin = true;
  const border = !p.myMargin, autoSize = isText && !p.mySize;   // text keeps fitting itself until you set a size
  const sizeWasUsual = atDefault('size'), texWasUsual = atDefault('texSize'), was = inside(); p[k] = v;
  if (k === 'tex' && texWasUsual) p.texSize = usual('texSize');      // these need a bit more room to read as shapes
  if (k === 'style') delete p.wasStyle; if (k === 'style' || k === 'seat') p.lift = 0; shareBase(); const is = inside();
  if (k === 'x' || k === 'y') p.auto = false;
  if ((k === 'proud' && linked()) || k === 'show' || k === 'role' || k === 'btnShape') p.rimH = null;      // how far the button sticks out and the rim height are two ways to set the same edge
  if (['make', 'opener', 'magnet', 'magD', 'magT', 'magN', 'magFit'].includes(k)) {     // what goes in the base settles the size, unless you set one yourself
    const back = !p.wasStyle && p.style === 'plunger' && !plain();      // just returned to its own size
    if (sizeWasUsual && !back) p.size = STARTERS.find(s => s[0] === origin?.demo)?.[2].size ?? (solid() ? cap() ? 40 : 60 : BASE.size);
    if (sizeWasUsual) need.resize = need.grow = need.slot = true; else if (v && (k === 'opener' || k === 'magnet')) need.grow = need.slot = true;
    if (k === 'make') { p.thick = null; need.grow = need.frame = true; if (plain() && apartTo) $('explode').click(); }
    if (solid() && is) need.rim = true;
  }
  if (isText && ['text', 'font', 'shape', 'letter'].includes(k) && (slotted() || magnetic())) need.slot = true;
  if (k === 'role') { if (v === 'button') { p.whole = { rot: p.rot, size: p.size, cut: p.cut, style: p.style, seat: p.seat, btnShape: p.btnShape }; asButton(source); } else { Object.assign(p, p.whole || {}); delete p.whole; } p.lift = 0; need.grow = need.frame = true; }
  if (solid() && was !== is && k !== 'role') { if (is) { p.cutTop = p.cut; need.rim = true; } else { p.cut = p.cutTop ?? BASE.cut; p.def = { ...p.def, cut: p.cut }; } }
  if (k === 'btnShape') { p.btnW = Math.max(p.btnW, minWidth(v)); need.trim = v !== 'match'; }
  if ((k === 'rot' || k === 'btnShape') && is) need.rim = true;
  if (isText && ['text', 'font', 'shape'].includes(k)) { p.lines = k === 'text' ? null : p.lines; img = drawText(p.lines ?? p.text); }
  if (k === 'colors' || k === 'bg' || k === 'tol') p.art = {};
  if (TRACE.includes(k) || k === 'text' || k === 'font') retrace();
  need.place ||= PLACE.includes(k) || k === 'text';
  if (autoSize && need.place && !['x', 'y'].includes(k)) { if (border) p.margin = 3; if (p.lines) { p.lines = null; img = drawText(p.text); retrace(); } p.def = { ...p.def, size: p.size }; need.grow = true; need.text = { border }; } else if (isText && ['text', 'font', 'shape', ...SPREAD].includes(k)) need.grow = true;
  if (!isText && (SPREAD.includes(k) || (k === 'btnShape' && p.count > 1))) {
    if (sizeWasUsual) { p.size = p.def?.one ?? p.size; need.resize = true; }
    need.grow = true; if (solid() && is) need.rim = true;
  } paint(); schedule(k === 'text' ? 260 : k === 'style' || k === 'ring' || k === 'opener' || k === 'magnet' || k === 'magLayout' || k === 'seat' || k === 'tex' || k === 'make' || k === 'btnShape' ? 0 : 110); remember();
}
// a model used as a button starts lying flat, at a size that suits a clicker
function asButton(src) {
  Object.assign(p, { style: 'split', seat: 'in', btnShape: 'match', size: 40, show: null });
  const e = engine.extents(src, p.rot), thin = e.indexOf(Math.min(...e)); if (thin < 2 && e[thin] < e[2] * .7 && p.rot.every(r => !r)) p.rot = thin === 1 ? [-90, 0, 0] : [0, -90, 0];
}
const need = { trim: false, rim: false, place: false, grow: false, frame: false }; let bTimer;
function schedule(ms = 0) { clearTimeout(bTimer); bTimer = setTimeout(() => { $('busy').hidden = false; setTimeout(rebuild, 16); }, ms); }
const place = ({ size, x, y }) => Object.assign(p, { size, x, y });
// Words come in all proportions. Try thicker borders and, for long phrases, more lines, and keep the handiest size that holds the switch.
function fitText(freeBorder) {
  const cost = f => f.size + f.margin * 4 + Math.abs(f.y) * 6;        // small, slim border, switch in the middle
  const at = (src, margin, size, grow, most) => ({ margin, src, ...engine.fit(src, { ...p, margin, size, mid: true }, grow, most) });
  if (p.letter) {                 // letters stay the size you chose: thicken the border until the switch fits
    p.lines = null; img = drawText(p.text); source = traceImage(img, p); let got = null, spare = null;
    for (const m of freeBorder ? Array.from({ length: 55 }, (_, i) => 3 + i * .5) : [p.margin]) { got = at(source, m, Math.min(160, p.letter / img.cap * spanOf(source) + 2 * (m + wrapOf())), false); if (got.ok && Math.abs(got.y) < 2) break; if (got.ok) spare ||= got; }
    if (!got.ok || Math.abs(got.y) >= 2) got = spare || got;
    p.margin = got.margin; place(got.ok ? got : { ...got, ...engine.fit(source, { ...p, margin: got.margin, size: got.size }, false), size: got.size }); p.auto = true;
    const top = Math.round(letterNow() * 10) / 10; if (p.letter > top + .1) { p.letter = top; $('h-letter').textContent = `${top} mm is the biggest that keeps this text within 160 mm.`; } p.def = { ...p.def, size: p.size, ...(freeBorder ? { margin: p.margin } : {}) }; note('Type your own words below'); return true;
  }
  const best = (src, most) => (freeBorder ? [3, 4, 5, 6, 7, 8] : [p.margin]).map(margin => at(src, margin, BASE.size, true, most)).filter(f => f.ok).sort((a, b) => cost(a) - cost(b))[0];
  const words = p.text.trim().split(/\s+/), trace = t => traceImage(drawText(t), p);
  p.lines = null; let got = best(source, 70);
  if (!got && !p.text.trim().includes('\n')) {
    for (let n = 2; n <= 4; n++) {
      const longest = Math.max(...words.map(w => w.length)), target = Math.max(longest > 14 ? 0 : longest, Math.ceil(p.text.trim().length / n)), out = [];
      for (const w of words.flatMap(w => w.length > target ? w.match(new RegExp(`.{1,${target}}`, 'gu')) : [w])) out.length && (out.at(-1) + ' ' + w).length <= target ? out.push(out.pop() + ' ' + w) : out.push(w);
      const lines = out.join('\n'), f = best(trace(lines), 70); if (f && (!got || cost(f) < cost(got))) got = { ...f, lines };
    }
  }
  got ||= best(source, 160); if (!got) return false;
  p.margin = got.margin; place(got); if (got.lines) { p.lines = got.lines; img = drawText(got.lines); source = got.src; }
  p.def = { ...p.def, size: p.size, ...(freeBorder ? { margin: p.margin } : {}) }; p.auto = true;
  note(got.lines ? 'Split over ' + got.lines.split('\n').length + ' lines to keep it a handy size. Press Enter in the text to choose your own.' : 'Type your own words below');
  return true;
}
function rebuild() {
  if (!source) return;
  try {
    const grew = need.grow, words = need.text, fresh = need.frame || need.resize, rim = need.rim && solid() && inside() && !cap(); need.rim = false;
    const trim = need.trim; need.trim = false;
    if (rim) {
      p.cut = engine.rimHeight(source, p);
      if (trim) {                     // a slightly narrower button is better than one that needs a much lower rim
        const least = minWidth(p.btnShape), top = engine.rimHeight(source, { ...p, btnW: least }); let w = p.btnW;
        while (w > least && p.cut < top) { w = Math.max(least, w - 1); p.cut = engine.rimHeight(source, { ...p, btnW: w }); }
        if (w < p.btnW) p.btnW = Math.max(least, w - 1);
      }
    }
    if (words && fitText(words.border)) need.grow = need.place = false;
    if (need.grow || (need.place && p.auto)) { place(engine.fit(source, p, need.grow)); if (need.grow) p.auto = true; }
    if (rim) { p.cut = engine.rimHeight(source, p); if (p.auto) place(engine.fit(source, p, false)); }
    const framed = need.frame; need.place = need.grow = need.frame = need.text = need.resize = false;
    if (rim || trim || (fresh && grew)) p.def = { ...p.def, ...(fresh && grew ? { size: p.size, ...(p.count === 1 ? { one: p.size } : {}) } : {}), ...(solid() ? { cut: p.cut } : {}), btnW: p.btnW };
    const wasSpan = res && Math.max(...res.dims);
    res = engine.build(source, p);
    const less = trim && res.issues.find(i => i.fix?.btnW)?.fix.btnW; if (less) { p.btnW = less; p.def.btnW = less; res = engine.build(source, p); }
    const settled = need.slot && { size: p.size, x: p.x, y: p.y, cut: p.cut };
    for (let i = 0; need.slot && i < 10; i++) {      // turning the can opener on settles its own size
      const f = res.issues.find(i => /can opener|magnet/.test(i.text))?.fix; if (!f) break;
      const { refit, ...rest } = f; Object.assign(p, rest); if (refit) place(engine.fit(source, p, true)); if (rim) { p.cut = engine.rimHeight(source, p); if (p.auto) place(engine.fit(source, p, false)); } res = engine.build(source, p);
    }
    const stuck = settled && res.issues.find(i => i.fix?.refit && /can opener|magnet/.test(i.text));
    if (stuck) { Object.assign(p, settled); res = engine.build(source, p); const n = res.issues.findIndex(i => /can opener|magnet/.test(i.text)); if (n >= 0) res.issues[n] = { text: res.issues[n].text + (solid() ? ' Try turning the model so a wider, flatter side faces down.' : ' Try fewer or smaller ones, or a simpler outline.') }; }
    need.slot = false; if (fresh && grew) p.def.size = p.size;
    if (res.range) p.lift = Math.max(res.range[0], Math.min(res.range[1], p.lift)); if (res.rim && p.rimH !== null) p.rimH = Math.max(res.rim.lo, Math.min(res.rim.hi, p.rimH)); show(); if (framed || (wasSpan && (words || grew) && Math.abs(Math.max(...res.dims) / wasSpan - 1) > .15)) frame(); wait.hidden = true; if (!past.length && framed) { last = JSON.stringify(p); store(); }
  } catch (e) { console.error(e); issues([{ text: 'These settings don’t make a solid shape. Undo the last change, or make it bigger.' }]); }
  $('busy').hidden = true; paint();
}
function issues(list) {
  $('say').replaceChildren(...(list.length ? list : [null]).slice(0, 2).map(i => {
    const e = document.createElement('p'); e.className = i ? 'bad' : 'ok'; e.append(i ? i.text : plain() ? 'Ready to print.' : 'The switch fits. Ready to print.');
    if (i?.fix) { const b = document.createElement('button'); b.className = 'b'; b.textContent = 'Fix'; b.onclick = () => { const { refit, ...rest } = i.fix; Object.assign(p, rest); if (refit) { need.grow = true; need.slot = slotted() || magnetic(); if (origin.demo === 'text') { p.mySize = false; if (p.letter) p.myMargin = false; need.text = { border: !p.myMargin }; } } else need.place = true; schedule(); remember(); }; e.append(b); }
    return e;
  }));
}

/* ---------- preview ---------- */
const cv = $('cv'), renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.localClippingEnabled = true;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1, 1, 2000); cam.up.set(0, 0, 1);
scene.add(new THREE.HemisphereLight(0xffffff, 0xc9a96a, 1.7));
const sun = new THREE.DirectionalLight(0xffffff, 2.6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .15; scene.add(sun, sun.target);
const fill = new THREE.DirectionalLight(0xffffff, .5); fill.position.set(80, -90, 30); scene.add(fill);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(2000, 2000), new THREE.ShadowMaterial({ opacity: .22 })); floor.receiveShadow = true; scene.add(floor);
const orbit = new Orbit(cam, cv); orbit.enableDamping = true; orbit.enablePan = false;  orbit.addEventListener('change', () => { dirty = true; $('under').setAttribute('aria-pressed', cam.position.z < orbit.target.z - 1); });
const lamp = new THREE.DirectionalLight(0xffffff, 0); cam.add(lamp); scene.add(cam); lamp.position.set(-.4, .6, 1); lamp.target.position.set(0, 0, -1); cam.add(lamp.target);   // lights the bottom when you look up at it
const root = new THREE.Group(); scene.add(root);
const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
let movers = [], dirty = true, apart = 0, apartTo = 0, sliced = false;
const clip = () => sliced ? [plane] : [];
const mat = c => new THREE.MeshStandardMaterial({ color: c, roughness: .5, side: THREE.DoubleSide, clippingPlanes: clip(), clipShadows: true });
function switchMesh(s) {
  const g = new THREE.Group(), box = (w, l, h, z, c) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, l, h), mat(c)); m.position.z = z + h / 2; m.castShadow = true; return m; };
  const top = new THREE.Mesh(new THREE.CylinderGeometry(7.8, 10.1, 5.6, 4, 1), mat('#2c2c33')); top.rotation.set(Math.PI / 2, 0, 0); top.geometry.rotateY(Math.PI / 4); top.position.z = 3.8;
  g.add(box(15.6, 15.6, 1, 0, '#2c2c33'), top, box(13.9, 13.9, 5, -5, '#3a3a42'), box(4, 4, 3.3, -8.3, '#3a3a42'));
  g.position.set(s.x, s.y, s.z); g.rotation.z = p.angle * Math.PI / 180;
  const stem = new THREE.Group(), c = '#2f7be0';
  stem.add(box(4, 1.15, 3.6, 6.6, c), box(1.15, 4, 3.6, 6.6, c), box(6, 5, 4, 2.55, c)); stem.position.copy(g.position); stem.rotation.copy(g.rotation);
  return [g, stem];
}
function show() {
  root.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); root.clear();
  const old = movers; movers = [];
  const mover = (key, o, rest, ex) => { movers.push({ key, o, rest, ex, z: o.position.z, y: 0, v: 0, down: old.find(m => m.key === key)?.down || false }); root.add(o); };
  const spread = p.style === 'plunger' ? 1 : .75, buttons = new Map();
  for (const q of res.parts) {
    let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(q.pos, 3)); g.setIndex(new THREE.BufferAttribute(q.idx, 1));
    if (q.idx.length < 6e5) g = toCreased(g, .6); else g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat(color(q))); m.castShadow = m.receiveShadow = true; m.userData = { q };
    if (q.id === 'shaft') { const o = new THREE.Group(); o.add(m); mover(0, o, 0, 22); }
    else if (q.id === 'plug') { const o = new THREE.Group(); o.add(m); mover('plug', o, 0, -18); }
    else if (q.group === 'button') { const k = q.key || 0; if (!buttons.has(k)) buttons.set(k, new THREE.Group()); buttons.get(k).add(m); }
    else root.add(m);
  }
  for (const [k, o] of buttons) mover(k, o, res.gap, 34 * spread);
  res.switches.forEach((s, i) => { const [h, st] = switchMesh(s), e = p.style === 'plunger' ? 0 : 17 * spread; mover('sw' + i, h, 0, e); mover(s.key ?? i, st, 0, e); });
  for (const m of res.magnets) { const o = new THREE.Mesh(new THREE.CylinderGeometry(m.r, m.r, m.h, 48), mat('#b9bec8')); o.material.roughness = .3; o.rotation.x = Math.PI / 2; o.position.set(m.x, m.y, m.h / 2 + .1); root.add(o); }
  plane.constant = -p.y; issues(res.issues); facts(); dirty = true;
}
function frame(under = $('under').getAttribute('aria-pressed') === 'true') {
  const [w, l, h0] = res.dims, h = h0 + apartTo * (p.style === 'plunger' ? 46 : 26), r = Math.hypot(w, l, h) / 2, a = cv.clientWidth / cv.clientHeight, d = r / Math.sin(16 * Math.PI / 180) * Math.max(1, .95 / a) * 1.12, tall = h > w * 1.3;
  orbit.target.set(0, 0, h * .46); cam.position.set(d * .32, -d * (tall ? .9 : .68), h * .46 + d * (under ? -.72 : tall ? .3 : .66)); cam.near = d / 50; cam.far = d * 10; cam.updateProjectionMatrix();
  sun.position.set(-r * 1.4, -r * .9, r * 3.4); const c = sun.shadow.camera, q = r * 2.4; c.left = c.bottom = -q; c.right = c.top = q; c.far = r * 9; c.updateProjectionMatrix(); orbit.minDistance = d * .25; orbit.maxDistance = d * 3; orbit.update(); dirty = true;
}
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches; let t0 = performance.now();
function loop(t) {
  requestAnimationFrame(loop); const dt = Math.min(.033, (t - t0) / 1000); t0 = t; orbit.update();
  if (Math.abs(apart - apartTo) > .001) { apart = calm ? apartTo : apart + (apartTo - apart) * Math.min(1, dt * 9); dirty = true; }
  const lift = apart * (p.style === 'plunger' ? 18 : 0); if (root.position.z !== lift) root.position.z = lift;
  for (const m of movers) {
    const to = m.down ? -SW.travel : 0;
    if (Math.abs(m.y - to) + Math.abs(m.v) > .002) { for (let i = 0; i < 8; i++) { m.v += ((to - m.y) * 2600 - m.v * 74) * dt / 8; m.y = Math.min(1, Math.max(-SW.travel, m.y + m.v * dt / 8)); } dirty = true; if (Math.abs(m.y - to) < .01 && Math.abs(m.v) < 1) { m.y = to; m.v = 0; } }
    m.o.position.z = m.z + m.rest + m.y + m.ex * apart;
  }
  if (dirty) { dirty = false; lamp.intensity = 2.2 * Math.max(0, Math.min(1, (orbit.target.z - cam.position.z) / cam.position.distanceTo(orbit.target) * 2)); renderer.render(scene, cam); }
}
new ResizeObserver(() => { const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); dirty = true; }).observe($('stage'));

/* ---------- pressing ---------- */
function press(key, down) {
  let changed = false; for (const m of movers) if (m.key === key && m.down !== down) { m.down = down; changed = true; } if (!changed) return;
  if (down) { $('n').textContent = (++clicks).toLocaleString(); if (!calm) { const c = $('count'); c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump'); } navigator.vibrate?.(8); clearTimeout(press.t); press.t = setTimeout(store, 800); }
}
const ray = new THREE.Raycaster(), held = new Map();
const hit = e => {
  const b = cv.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), cam);
  const h = ray.intersectObjects(root.children, true).find(x => !sliced || plane.distanceToPoint(x.point) >= 0); if (!h) return null;
  let o = h.object; while (o.parent !== root) o = o.parent; const m = movers.find(m => m.o === o); return m && typeof m.key === 'number' ? m.key : null;
};
// dragging the button to a new place: it slides on a level plane through the point you took hold of
let pull = null; const level = (e, z) => { const b = cv.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), cam); const t = (z - ray.ray.origin.z) / ray.ray.direction.z; return t > 0 ? [ray.ray.origin.x + ray.ray.direction.x * t, ray.ray.origin.y + ray.ray.direction.y * t] : null; };
cv.addEventListener('pointermove', e => { if (!pull) return; const q = level(e, pull.z); if (!q) return; pull.by = [q[0] - pull.from[0], q[1] - pull.from[1]]; for (const m of movers) if (typeof m.key === 'number') { m.o.position.x = m.x0 + pull.by[0]; m.o.position.y = m.y0 + pull.by[1]; } dirty = true; });
const letGo = () => { if (!pull) return; const d = pull.by; pull = null; if (d) moveBtn([shown('bx') + d[0], shown('by') + d[1]]); };
addEventListener('pointerup', letGo); addEventListener('pointercancel', letGo);
cv.addEventListener('pointerdown', e => { const k = hit(e); if (k === null) return; e.stopImmediatePropagation(); cv.setPointerCapture(e.pointerId);
  if (sliding) { const h = ray.intersectObjects(root.children, true)[0]; pull = { z: h.point.z, from: [h.point.x, h.point.y] }; for (const m of movers) { m.x0 = m.o.position.x; m.y0 = m.o.position.y; } return; } held.set(e.pointerId, k); press(k, true); pop(e); }, true);
function pop(e) { if (calm) return; const s = document.createElement('div'), b = $('stage').getBoundingClientRect(); s.className = 'pop'; s.style.left = e.clientX - b.left + 'px'; s.style.top = e.clientY - b.top + 'px'; s.innerHTML = '<i></i>'.repeat(8); $('stage').append(s); setTimeout(() => s.remove(), 450); }
const up = e => { if (held.has(e.pointerId)) { press(held.get(e.pointerId), false); held.delete(e.pointerId); } };
addEventListener('pointerup', up); addEventListener('pointercancel', up);
cv.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && !e.buttons) cv.classList.toggle('hot', hit(e) !== null); });
const typing = e => /INPUT|TEXTAREA|BUTTON|SELECT/.test(e.target.tagName);
addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && e.target.tagName !== 'TEXTAREA') { e.preventDefault(); e.shiftKey ? go(future, past) : go(past, future); }
  if (/^[1-6]$/.test(e.key) && !e.repeat && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) press(e.key - 1, true);
  if (typing(e) || e.repeat) return; if (e.code === 'Space') { e.preventDefault(); press(0, true); }
});
addEventListener('keyup', e => { if (e.code === 'Space') press(0, false); if (/^[1-6]$/.test(e.key)) press(e.key - 1, false); });
addEventListener('blur', () => movers.forEach(m => m.down && press(m.key, false)));

/* ---------- sources ---------- */
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };
const grab = (x, w, h) => { const d = x.getImageData(0, 0, w, h); let n = 0; for (let i = 3; i < d.data.length; i += 4) if (d.data[i] < 128) n++; d.alpha = n > w * h * .01; return d; };
function drawCat() {
  const [c, x] = canvas(800, 800), f = (col, fn) => { x.fillStyle = col; x.beginPath(); fn(); x.fill(); }, oval = (a, b, r, s, t = 0) => { x.moveTo(a + r, b); x.ellipse(a, b, r, s, t, 0, 7); };
  x.scale(2.5, 2.5);
  const ear = (s, k) => { const X = v => 160 + s * v; x.moveTo(X(118 - k), 150); x.quadraticCurveTo(X(136 - k * 1.2), 60 + k, X(112 - k * .7), 28 + k * 1.6); x.quadraticCurveTo(X(70 + k * .3), 40 + k, X(34 + k), 86); };
  for (const k of [1, -1]) f('#8f9bb0', () => ear(k, 0)); f('#8f9bb0', () => oval(160, 186, 134, 112));
  for (const k of [1, -1]) f('#f2a3a8', () => ear(k, 17)); f('#8f9bb0', () => oval(160, 196, 128, 100));
  f('#fff6e8', () => { oval(128, 226, 44, 36); oval(192, 226, 44, 36); });
  f('#23232b', () => { oval(98, 172, 17, 23); oval(222, 172, 17, 23); for (const v of [-1, 0, 1]) { x.moveTo(160 + v * 30 - 7, 84 - Math.abs(v) * -6); x.lineTo(160 + v * 30 + 7, 84 + Math.abs(v) * 6); x.lineTo(160 + v * 24, 126); } });
  f('#fff6e8', () => { oval(104, 163, 6, 7); oval(228, 163, 6, 7); }); f('#f2a3a8', () => { x.moveTo(141, 202); x.quadraticCurveTo(160, 194, 179, 202); x.quadraticCurveTo(172, 220, 160, 222); x.quadraticCurveTo(148, 220, 141, 202); });
  x.strokeStyle = '#23232b'; x.lineWidth = 7; x.lineCap = 'round'; x.beginPath(); x.moveTo(160, 224); x.quadraticCurveTo(156, 246, 134, 242); x.moveTo(160, 224); x.quadraticCurveTo(164, 246, 186, 242); x.stroke();
  return grab(x, 800, 800);
}
let ownFont = null;
const faces = Object.fromEntries(FONTS.map(([id, , w, b]) => { const f = new FontFace('CM ' + id, `url(data:font/woff2;base64,${b})`, { weight: '' + w }); document.fonts.add(f); return [id, f]; }));
async function useFont(own) {
  const f = new FontFace('CM own', own.data.slice(0)); await f.load(); for (const x of document.fonts) if (x.family.replace(/"/g, '') === 'CM own') document.fonts.delete(x); document.fonts.add(f); ownFont = own;
}
function drawText(t) {
  const lines = ((t || '').trim() || '?').split('\n').map(s => s.trim() || ' '), F = FONTS.find(f => f[0] === p.font), font = `${F ? F[2] : 'normal'} 100px "CM ${F || ownFont ? p.font : 'rubik'}", "CM rubik", system-ui, sans-serif`;
  let [c, x] = canvas(8, 8); x.font = font;
  const M = lines.map(l => x.measureText(l)), up = Math.max(30, ...M.map(m => m.actualBoundingBoxAscent)), dn = Math.max(0, ...M.map(m => m.actualBoundingBoxDescent)), step = up + dn + 9, half = Math.max(16, ...M.map(m => (m.actualBoundingBoxLeft + m.actualBoundingBoxRight) / 2)), cap = x.measureText('H').actualBoundingBoxAscent || 70;
  const tw = half * 2 + 24, th = step * lines.length - 9 + 24, side = Math.hypot(tw - 24, th - 24) + 24, round = p.shape === 'circle', w = round ? side : tw, h = round ? side : th, s = 640 * Math.min(2, Math.max(1, w / h / 2.5)) / Math.max(w, h);
  [c, x] = canvas(Math.ceil(w * s), Math.ceil(h * s)); x.scale(s, s); x.font = font; x.fillStyle = '#fff6e0';
  lines.forEach((l, i) => x.fillText(l, w / 2 + (M[i].actualBoundingBoxLeft - M[i].actualBoundingBoxRight) / 2, (h - th) / 2 + 12 + up + i * step));     // centred on the ink, not the spacing
  const g = grab(x, c.width, c.height); g.alpha = true; g.sharp = true; g.cap = cap * s; return g;
}
async function decode(blob, name) {
  const url = URL.createObjectURL(blob);
  try {
    const i = new Image(); i.src = url; await i.decode(); const W = i.naturalWidth || 512, H = i.naturalHeight || 512, s = 800 / Math.max(W, H), w = Math.max(8, Math.round(W * s)), h = Math.max(8, Math.round(H * s));
    let [c, x] = canvas(w, h); x.imageSmoothingQuality = 'high';
    if (s < .5) { const [c2, x2] = canvas(w * 2, h * 2); x2.imageSmoothingQuality = 'high'; x2.drawImage(i, 0, 0, w * 2, h * 2); x.drawImage(c2, 0, 0, w, h); } else x.drawImage(i, 0, 0, w, h);
    const g = grab(x, w, h); if (!/svg/.test(blob.type)) g.up = Math.max(1, s); return g;
  } catch { throw Error(/\.hei[cf]$/i.test(name) ? 'This browser can’t open HEIC photos. Save it as JPG or PNG first.' : 'That picture couldn’t be opened. PNG, JPG, WebP and SVG work best.'); } finally { URL.revokeObjectURL(url); }
}
const MODELS = { stl: [() => import('three/addons/loaders/STLLoader.js'), 0], ply: [() => import('three/addons/loaders/PLYLoader.js'), 0], obj: [() => import('three/addons/loaders/OBJLoader.js'), 1], '3mf': [() => import('three/addons/loaders/3MFLoader.js'), 0], glb: [() => import('three/addons/loaders/GLTFLoader.js'), 1] };
async function readModel(buf, ext) {
  const [get, yUp] = MODELS[ext], mod = await get(), L = new (mod[Object.keys(mod).find(k => /Loader$/.test(k))])();
  const r = ext === 'glb' ? (await new Promise((a, b) => L.parse(buf, '', a, b))).scene : ext === 'obj' ? L.parse(new TextDecoder().decode(buf)) : L.parse(buf), out = [], v = new THREE.Vector3();
  const add = (g, m) => { g = g.index ? g.toNonIndexed() : g; const a = g.attributes.position; if (!a) return; const flip = m && m.determinant() < 0; for (let i = 0; i < a.count; i++) { const j = flip ? i - i % 3 + 2 - i % 3 : i; v.fromBufferAttribute(a, j); if (m) v.applyMatrix4(m); out.push(yUp ? v.x : v.x, yUp ? -v.z : v.y, yUp ? v.y : v.z); } };
  if (r.isBufferGeometry) add(r); else { r.updateMatrixWorld(true); r.traverse(o => o.isMesh && add(o.geometry, o.matrixWorld)); }
  if (!out.length) throw Error('There’s no surface to use in that file.'); if (out.length > 9 * 1.2e6) throw Error('That model has over 1.2 million triangles. Simplify it first, then try again.');
  return new Float32Array(out);
}
function note(t, bad) { $('now').textContent = t; $('now').classList.toggle('bad', !!bad); }
function retrace() { if (img && source?.kind !== 'solid') { source = traceImage(img, p); note(source.note || origin.label, !!source.note); } }
function adopt(src, picture, org, saved) {
  engine.drop(source); source = src; img = picture; origin = org; past = []; future = [];
  const role = p.role, kept = Object.fromEntries(['make', 'opener', 'ring', 'magnet', 'magD', 'magT', 'magN', 'magFit'].map(k => [k, p[k]])), extra = org.demo ? STARTERS.find(s => s[0] === org.demo)[2] : {};
  p = saved ? { ...structuredClone(BASE), seat: 'top', ...saved } : { ...structuredClone(BASE), fit: p.fit, ...(org.demo === 'text' ? { text: 'CLICK\nME' } : {}), ...(src ? { size: 60 } : {}), ...extra };
  if (picture) { if (org.demo === 'text') img = drawText(p.lines ?? p.text); source = null; retrace(); } else note(src.repaired ? org.label + ' had gaps in its surface, so it was rebuilt as a solid. Very fine detail may be softer.' : org.label);
  if (!saved && src && !org.demo && role === 'button') { p.role = role; asButton(src); }
  if (saved && !(saved.v >= 2) && p.auto) { p.v = 3; p.lines = null; if (org.demo === 'text') { img = drawText(p.text); retrace(); if (!p.mySize) need.text = { border: !p.myMargin }; } need.place = true; }   // older designs: bring the switch to the middle
  if (saved && !(saved.v >= 3)) { p.v = 3; Object.assign(p, { openAngle: null, openW: BASE.openW }); }   // the first can opener was a tongue
  if (saved && !plain() && p.style === 'plunger') p.opener = p.magnet = false;
  if (!saved) { Object.assign(p, kept); shareBase(); need.slot = p.opener || p.magnet; }
  need.grow = !saved; need.frame = true; if (!saved && src && inside()) { p.cutTop = p.cut; need.rim = true; } last = JSON.stringify(p); paint(); schedule(); if (!saved) store();
}
async function openFile(file, saved) {
  const ext = file.name.split('.').pop().toLowerCase(), isImg = file.type.startsWith('image/') || /^(png|jpe?g|webp|gif|bmp|svg|avif|heic|heif)$/.test(ext);
  $('busy').hidden = false; note('Reading ' + file.name + '…');
  try {
    if (!isImg && !MODELS[ext]) throw Error(/^(step|stp|iges|f3d|blend|skp)$/.test(ext) ? 'CAD files like .' + ext + ' can’t be read here. Export it as STL or 3MF and use that.' : 'That file type can’t become a shape. Use a picture (PNG, JPG, WebP, SVG) or a model (STL, OBJ, 3MF, GLB, PLY).');
    const blob = ext === 'svg' && !file.type ? new Blob([file], { type: 'image/svg+xml' }) : file, org = { file, label: file.name };
    if (isImg) adopt(null, await decode(blob, file.name), org, saved);
    else { const buf = await file.arrayBuffer(); let pos; try { pos = await readModel(buf, ext); } catch (e) { console.error(e); throw /triangles|surface/.test(e.message) ? e : Error('That model couldn’t be read. It may be damaged or compressed. Try exporting it as STL.'); } adopt(engine.fromMesh(pos), null, org, saved); }
    return true;
  } catch (e) { console.error(e); note(e.message, true); $('busy').hidden = true; return false; }
}
function starter(n, saved) {
  const label = 'Example: ' + STARTERS.find(s => s[0] === n)[1].toLowerCase();
  if (n === 'cat') adopt(null, drawCat(), { demo: n, label }, saved); else if (n === 'text') adopt(null, drawText('CLICK\nME'), { demo: n, label: 'Type your own words below' }, saved); else adopt(engine.fromDemo(n), null, { demo: n, label }, saved);
}

/* ---------- kept in this browser ---------- */
const db = new Promise(ok => { try { const r = indexedDB.open('clicker-maker', 1); r.onupgradeneeded = () => r.result.createObjectStore('s'); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); } catch { ok(null); } });
async function store() { if (!origin) return; const d = await db; try { d?.transaction('s', 'readwrite').objectStore('s').put({ p, demo: origin.demo, file: origin.file && origin.file.size < 4e7 ? origin.file : null, name: origin.file?.name, clicks, ownFont }, 'now'); } catch { } }
const recall = async () => { const d = await db; if (!d) return null; return Promise.race([new Promise(ok => { try { const r = d.transaction('s').objectStore('s').get('now'); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); } catch { ok(null); } }), new Promise(ok => setTimeout(ok, 1500, null))]); };

/* ---------- saving files ---------- */
let dl = null; window.claude?.use?.('downloads').then(d => { dl = d; });
const tell = (t, bad) => { $('msg').textContent = t; $('msg').style.color = bad ? 'var(--bad)' : ''; };
async function save(filename, data) {
  if (!dl) { if (window.claude) return tell('Saving files isn’t available in this view. Open the page on claude.ai in a browser.', true); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data])); a.download = filename; a.click(); return tell('Saved ' + filename); }
  try { await dl.save({ filename, data }); tell('Saved ' + filename); } catch (e) { tell(e.code === 'declined' ? 'Not saved.' : e.code === 'rate_limited' ? 'A save is already open. Finish that one, then try again.' : 'That didn’t save. Open the page in a browser on a computer and try again.', e.code !== 'declined'); }
}
function pieces(r = res, col = color) {
  const seat = q => ({ name: q.name, color: col(q), pos: q.pos.map((v, i) => i % 3 === 2 ? v - q.print : v), idx: q.idx });
  const groups = { Body: [] }, rest = [], many = r.parts.filter(q => /^button/.test(q.id)).length > 1, btn = q => groups[many ? 'Button ' + ((q.key || 0) + 1) : 'Button'] ||= [];
  for (const q of r.parts) { if (q.id === 'body' || (q.art !== undefined && q.group === 'body')) groups.Body.push(seat(q)); else if (/^button/.test(q.id) || q.art !== undefined) btn(q).push(seat(q)); else { const m = seat(q); const z = m.pos.reduce((a, v, i) => i % 3 === 2 ? Math.min(a, v) : a, 1e9); for (let i = 2; i < m.pos.length; i += 3) m.pos[i] -= z; rest.push({ name: q.name, parts: [m] }); } }
  if (plain() && r === res) { const n = madeOf().join(' ').replace('-', ' '); return [{ name: n[0].toUpperCase() + n.slice(1), parts: groups.Body }]; }
  return [...Object.entries(groups).filter(g => g[1].length).map(([name, parts]) => ({ name, parts })), ...rest];
}
const madeOf = () => [['clicker', 'clicker'], ['ring', 'keychain'], ['opener', 'can-opener'], ['magnet', 'magnet']].filter(k => has(k[0])).map(k => k[1]);
const base = () => ((origin.file?.name.replace(/\.[^.]+$/, '') || origin.demo) + '-' + madeOf().join('-')).replace(/[^\p{L}\p{N} ._-]/gu, '').trim().slice(0, 60);
$('x3mf').onclick = () => res && save(base() + '.3mf', threeMF(pieces()));
$('xstl').onclick = () => res && save(base() + '-stl.zip', zip(pieces().map(g => ({ name: g.name.toLowerCase().replace(/ /g, '-') + '.stl', data: stl(g.parts) }))));
$('xfit').onclick = () => { const s = 100, r = engine.build({ kind: 'flat', outline: [[[0, 0], [s, 0], [s, s], [0, s]]], regions: [] }, { ...structuredClone(BASE), style: 'keycap', size: 22, margin: 1, bodyH: 12.5, edge: 0, relief: 'none', fit: p.fit }); save('fit-test-' + p.fit.toFixed(2) + '.3mf', threeMF(pieces(r))); };
function facts() {
  const vol = res.parts.reduce((a, q) => a + q.volume, 0) / 1000, rows = [['Finished size', res.dims.join(' × ') + ' mm'], ['Pieces', pieces().length], ['Filament, printed solid', 'about ' + Math.round(vol * 1.24) + ' g PLA'], ...(plain() ? [] : [['Switches', res.switches.length + ' MX style']]), ...(res.magnets.length ? [['Magnets', `${res.magnets.length} round, ${p.magD} × ${p.magT} mm`]] : [])];
  $('chips').innerHTML = [[res.dims.join(' × '), 'mm'], [Math.round(vol * 1.24) + ' g', 'filament'], [pieces().length, pieces().length === 1 ? 'piece' : 'pieces'], ...(plain() ? [] : [[res.switches.length, res.switches.length === 1 ? 'switch' : 'switches']])].map(r => `<div><b>${r[0]}</b>${r[1]}</div>`).join('');
  $('facts').innerHTML = rows.map(r => `<dt>${r[0]}</dt><dd>${r[1]}</dd>`).join('');
  const s = { split: [res.post > .3 ? 'Print the body as it sits. Turn on supports for the button, because its post sticks out underneath.' : 'Print both halves with the flat cut side of the button down.', (p.count > 1 ? 'Push each switch' : 'Push the switch') + ' into the body until its clips catch.', inside() ? 'Lower the button into the rim, line up the cross and press it on. It should slide freely.' : 'Line up the cross and press the button on.'], keycap: ['Print the body as it sits, and the caps open side down.', 'Push each switch into its hole until the clips catch.', 'Press on the printed caps, or any MX keycap.'], plunger: ['Print the shaft standing up with the cross at the bottom. Print the other pieces as they sit.', 'Slide the switch up into the body from below, stem first.', 'Push in the bottom plug. Add a drop of glue if it’s loose.', 'Drop the shaft down the neck onto the switch and glue the button to the top.'] }[p.style].slice(); if (plain()) s.splice(0, 9, ...(p.opener ? [] : ['Print it as it sits, flat on the bed.']), ...(p.ring ? ['Put a split ring through the loop.'] : []), ...(p.opener ? ['To open a can, slide the slot over the pull tab and tilt.'] : []));
  if (res.magnets.length) s.push('Press ' + (res.magnets.length > 1 ? 'a magnet into each pocket' : 'the magnet into the pocket') + ' underneath with a drop of glue so it can’t come loose. Magnets are dangerous if swallowed, so keep this away from young children.');
  $('steps').previousElementSibling.textContent = plain() ? 'How to use it' : 'Put it together';
  if (slotted()) s.unshift('Print ' + (plain() ? 'it' : 'the body') + ' with the underside flat on the bed and no supports inside the slot. The slot’s roof is short enough to bridge.');
  $('steps').innerHTML = s.map(t => `<li>${t}</li>`).join('');
}

/* ---------- hover explanations ---------- */
const tip = $('tip'); let tipFor = null, tipTimer;
const tipText = t => {
  if (!t?.closest) return null;
  const act = t.closest('button[id]'); if (act && ACTIONS[act.id]) return [ACTIONS[act.id], act];
  const sw = t.closest('.sw label'); if (sw) { const k = sw.firstElementChild.id.slice(2); return [PARTS[k] || 'Changes this colour of the picture.', sw]; }
  const row = t.closest('.c'); if (!row || t.closest('.rs')) return null;
  const [g, i] = row.dataset.c.split('.'), c = UI[g][1][i], b = t.closest('.seg button');
  if (b?.dataset.k) { const x = CHOICES[c.k + '.' + c.opts[b.dataset.j][0]]; if (x) return [x, b]; }
  const kb = t.closest('.kinds button'); if (kb) return [CHOICES['make.' + kb.dataset.kind], kb];
  const x = TIPS[c.k || c.id || c.t]; return x ? [x, row] : null;
};
function hideTip() { clearTimeout(tipTimer); tipFor = null; tip.hidden = true; }
function showTip(t, wait) {
  const f = tipText(t); if (!f) return hideTip(); if (f[1] === tipFor) return;
  const open = !tip.hidden; clearTimeout(tipTimer); tipFor = f[1];
  tipTimer = setTimeout(() => {
    tip.textContent = f[0]; tip.hidden = false;
    const r = f[1].getBoundingClientRect(), P = $('panel').getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight, side = innerWidth - P.right > w + 20 && $('panel').contains(f[1]);
    const x = side ? P.right + 12 : Math.max(8, Math.min(innerWidth - w - 8, r.left)), y = side ? r.top + Math.min(r.height, 44) / 2 - h / 2 : r.top - h - 8 > 0 ? r.top - h - 8 : r.bottom + 8;
    tip.style.left = x + 'px'; tip.style.top = Math.max(8, Math.min(innerHeight - h - 8, y)) + 'px';
  }, open ? 60 : wait);
}
addEventListener('pointerover', e => { if (e.pointerType === 'mouse' && !e.buttons) showTip(e.target, 300); });
document.documentElement.addEventListener('pointerleave', hideTip);
addEventListener('focusin', e => { if (e.target.matches(':focus-visible') && !e.target.matches('.num input,textarea')) showTip(e.target, 300); }); addEventListener('focusout', hideTip);
addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') { if (!e.target.closest?.('.c')) hideTip(); } else if (e.target.closest?.('.c label, .c .l')) { hideTip(); showTip(e.target, 0); } else hideTip(); });
let mouse = null, still; addEventListener('pointermove', e => { mouse = e.pointerType === 'mouse' ? [e.clientX, e.clientY] : null; });
$('panel').addEventListener('scroll', () => { hideTip(); clearTimeout(still); if (mouse) still = setTimeout(() => showTip(document.elementFromPoint(...mouse), 120), 180); }); addEventListener('keydown', e => { if (e.key === 'Escape') hideTip(); });
UI.forEach(([, cs], g) => cs.forEach((c, i) => { const x = TIPS[c.k || c.id || c.t]; if (x) document.querySelectorAll(`[data-c="${g}.${i}"] :is(input[type=range],textarea,[role=group])`).forEach(e => e.setAttribute('aria-description', x)); }));

/* ---------- wiring ---------- */
function recolour() { root.traverse(o => { const q = o.userData.q; if (q) o.material.color.set(color(q)); }); dirty = true; remember(); }
$('ctl').addEventListener('change', e => { if (e.target.type === 'number') typed(e.target); });
$('ctl').addEventListener('focusout', e => { if (e.target.dataset.typing) typed(e.target); });
$('ctl').addEventListener('input', e => {
  const id = e.target.id;
  if (e.target.type === 'number') { e.target.dataset.typing = 1; return; }
  if (e.target.type === 'range') $('h-' + id.slice(2)).textContent = '';
  if (id.startsWith('k-')) { const k = id.slice(2); if (k.startsWith('art')) p.art[k.slice(3)] = e.target.value; else p[k] = e.target.value; recolour(); }
  else if (id.startsWith('c-')) set(id.slice(2), e.target.type === 'range' ? +e.target.value : e.target.value);
});
$('ctl').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.kind) kind(b.dataset.kind);
  if (b.dataset.scheme) { const [, body, btn] = SCHEMES[b.dataset.scheme]; p.cBody = body; p.cBtn = btn; if (isWords()) { const v = parseInt(btn.slice(1), 16), light = (v >> 16) * .3 + (v >> 8 & 255) * .59 + (v & 255) * .11 > 150; p.art = { 0: light ? body : '#fff6e0' }; } recolour(); paint(); }
  if (b.dataset.font) set('font', b.dataset.font);
  if (b.dataset.tex) set('tex', b.dataset.tex);
  if (b.dataset.r) resetOne(b.dataset.r);
  if (b.dataset.k) set(b.dataset.k, all.find(c => c.k === b.dataset.k).opts[b.dataset.j][0]);
  if (b.dataset.turn) { const M4 = new THREE.Matrix4(), ax = [[1, 0, 0], [0, 1, 0], [0, 0, 1]][b.dataset.turn], r = p.rot.map(v => v * Math.PI / 180); M4.makeRotationAxis(new THREE.Vector3(...ax), Math.PI / 2).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...r, 'ZYX'))); const u = new THREE.Euler().setFromRotationMatrix(M4, 'ZYX'); need.frame = true; p.auto = true; set('rot', [u.x, u.y, u.z].map(v => Math.round(v * 2 / Math.PI) * 90)); }
  if (b.id === 'c-midbtn') moveBtn(engine.middle(source, p));
  if (b.id === 'c-grab') { sliding = !sliding; paint(); }
  if (b.id === 'c-midsw') { const [x, y] = engine.middle(source, p); Object.assign(p, { x, y, auto: false }); paint(); schedule(); remember(); }
  if (b.id === 'c-centre') { p.bx = p.by = null; p.auto = true; need.place = true; schedule(); remember(); }
});
$('starters').onclick = e => { const b = e.target.closest('button'); if (!b) return; starter(b.dataset.s); if (b.dataset.s === 'text') goTab('shape'); };
$('file').onchange = e => { const f = e.target.files[0]; if (f) openFile(f); e.target.value = ''; };
$('fontfile').onchange = async e => {
  const f = e.target.files[0], hint = $('fonthint'); e.target.value = ''; if (!f) return; hint.textContent = '';
  try { await useFont({ name: f.name.replace(/\.[^.]+$/, '').slice(0, 24), data: await f.arrayBuffer() }); set('font', 'own'); store(); } catch { hint.textContent = 'That font couldn’t be read. TTF, OTF, WOFF and WOFF2 files work.'; }
};
const files = e => [...e.dataTransfer?.types || []].includes('Files');
addEventListener('dragover', e => { if (files(e)) { e.preventDefault(); $('drop').hidden = false; } });
addEventListener('dragleave', e => { if (!e.relatedTarget) $('drop').hidden = true; });
addEventListener('drop', e => { if (files(e)) { e.preventDefault(); $('drop').hidden = true; if (e.dataTransfer.files[0]) openFile(e.dataTransfer.files[0]); } });
addEventListener('paste', e => { const f = e.clipboardData?.files[0]; if (f) { e.preventDefault(); openFile(f); } });
const flip = (id, fn) => $(id).onclick = e => { const v = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', v); fn(v); };
flip('explode', v => { apartTo = v ? 1 : 0; if (res) frame(); });
flip('slice', v => { sliced = v; root.traverse(o => { if (o.material) { o.material.clippingPlanes = clip(); o.material.needsUpdate = true; } }); dirty = true; });
$('view').onclick = () => res && frame(false); $('under').onclick = e => res && frame(e.currentTarget.getAttribute('aria-pressed') !== 'true'); $('undo').onclick = () => go(past, future); $('redo').onclick = () => go(future, past);
$('reset').onclick = () => { if (!source) return; const old = last, t = p.text, f0 = p.font, ex = origin.demo ? STARTERS.find(s => s[0] === origin.demo)[2] : {}; p = { ...structuredClone(BASE), ...(solid() ? { size: 60 } : {}), ...ex, text: t, make: p.make, opener: p.opener, ring: p.ring, magnet: p.magnet }; shareBase(); need.slot = p.opener || p.magnet; if (origin.demo === 'text') { p.font = f0; img = drawText(t); need.text = { border: true }; } retrace(); need.grow = need.frame = true; if (solid() && inside()) { p.cutTop = p.cut; need.rim = true; } schedule(); past.push(old); last = ''; remember(); };

const s = await recall();
if (s?.ownFont) await useFont(s.ownFont).catch(() => { });
if (s) { clicks = s.clicks || 0; $('n').textContent = clicks.toLocaleString(); }
await Promise.race([Promise.all(Object.values(faces).map(f => f.load())), new Promise(r => setTimeout(r, 1500))]).catch(() => { });
if (!(s?.file && await openFile(new File([s.file], s.name, { type: s.file.type }), s.p))) starter(s?.demo || 'cat', s?.demo ? s.p : null);
requestAnimationFrame(loop);
if (location.hostname === '127.0.0.1') window.__t = { get p() { return p; }, get res() { return res; }, pieces, threeMF, set, openFile, starter };
