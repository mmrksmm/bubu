/* Draws every Bubu: the same face and body as the original mascot (see art_source.js),
   with new poses, props and seasonal outfits, cut out like a sticker with a white edge.
   Usage: node tools/bubu_poses.js   (writes images/bubu/bubu-*.svg) */
const fs = require('fs');
const path = require('path');
const OUT = path.join(__dirname, '..', 'images', 'bubu');
const INK = '#4a4048';

const CSS = `.b-body,.b-ear{fill:#fffaf1;stroke:${INK};stroke-width:2.6;stroke-linejoin:round}.b-inner{fill:#f9c6dc}.b-belly{stroke:#f1d9c4;stroke-width:2.2;stroke-linecap:round}.b-cheek{fill:#f6a3c0;opacity:.8}.b-face,.b-paw,.ln{stroke:${INK};stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round}.b-ink{fill:${INK};stroke:none}.b-shine{fill:#fff;stroke:none}.b-mouth{fill:#e0789c;stroke:${INK};stroke-width:2.2}.b-sprout path:first-child{stroke:#6f9142;stroke-width:2.6;stroke-linecap:round}.b-leaf{fill:#c3dc8b;stroke:#648539;stroke-width:1.8;stroke-linejoin:round}.hand{fill:#fffaf1;stroke:${INK};stroke-width:2.4;stroke-linejoin:round}.pr{stroke:${INK};stroke-width:2.2;stroke-linejoin:round;stroke-linecap:round}.edge{fill:#fff;stroke:#fff;stroke-width:9;stroke-linejoin:round;stroke-linecap:round}`;

const EYES = {
  happy: '<path d="M42 61c2.6-4.2 7-4.2 9.4 0M68.6 61c2.6-4.2 7-4.2 9.4 0" fill="none"/>',
  calm: '<ellipse cx="46.6" cy="61" rx="3.3" ry="4.2" class="b-ink"/><ellipse cx="73.4" cy="61" rx="3.3" ry="4.2" class="b-ink"/><circle cx="47.8" cy="59.4" r="1.2" class="b-shine"/><circle cx="74.6" cy="59.4" r="1.2" class="b-shine"/>',
  sleep: '<path d="M41.6 62c3 2 7 2 10 0M68.4 62c3 2 7 2 10 0" fill="none"/>',
  wow: '<circle cx="46.6" cy="60.6" r="4.4" class="b-ink"/><circle cx="73.4" cy="60.6" r="4.4" class="b-ink"/><circle cx="48" cy="59" r="1.5" class="b-shine"/><circle cx="74.8" cy="59" r="1.5" class="b-shine"/>',
  oops: '<path d="M42 58.6l8.2 3.4M42 64.6l8.2-2.6M78 58.6l-8.2 3.4M78 64.6l-8.2-2.6" fill="none"/>',
  up: '<ellipse cx="48" cy="58.8" rx="3" ry="3.9" class="b-ink"/><ellipse cx="74.6" cy="58.8" rx="3" ry="3.9" class="b-ink"/><circle cx="49" cy="57.4" r="1.1" class="b-shine"/><circle cx="75.6" cy="57.4" r="1.1" class="b-shine"/>',
  down: '<path d="M42.4 60.4c2.6 3.6 6.4 3.6 8.6 0M69 60.4c2.6 3.6 6.4 3.6 8.6 0" fill="none"/><path d="M43 63l-1.6 1.6M77 63l1.6 1.6" fill="none" stroke-width="1.8"/>',
  odd: '<ellipse cx="46.6" cy="61" rx="3.3" ry="4.2" class="b-ink"/><circle cx="47.8" cy="59.4" r="1.2" class="b-shine"/><path d="M69 62.4c2.8-2.6 6.4-2.6 9 0" fill="none"/><path d="M41 52.4c2.6-2.4 6-2.8 9-1.4" fill="none" stroke-width="2"/>',
  love: '<path d="M46.6 65.4c-3.6-2.6-5.4-4.6-5-7 .5-2.2 3.4-2.6 5-.2 1.6-2.4 4.5-2 5 .2.4 2.4-1.4 4.4-5 7zM73.4 65.4c-3.6-2.6-5.4-4.6-5-7 .5-2.2 3.4-2.6 5-.2 1.6-2.4 4.5-2 5 .2.4 2.4-1.4 4.4-5 7z" fill="#e0609a" stroke="none"/>',
};
const MOUTH = {
  cat: '<path d="M53.6 69.4c1.8 4.2 5.2 4.6 6.4 1 1.2 3.6 4.6 3.2 6.4-1" fill="none"/>',
  small: '<path d="M55 69.6c1.6 3 3.8 3.2 5 .6 1.2 2.6 3.4 2.4 5-.6" fill="none"/>',
  open: '<path class="b-mouth" d="M53.4 69.6h13.2c-.4 5.2-3 7.8-6.6 7.8s-6.2-2.6-6.6-7.8z"/>',
  o: '<ellipse cx="60" cy="72" rx="3.4" ry="4" class="b-mouth"/>',
  sad: '<path d="M54.4 72.4c3.6-2.6 7.6-2.6 11.2 0" fill="none"/>',
  sleep: '<path d="M56.6 70.6c2.2 1.6 4.6 1.6 6.8 0" fill="none"/>',
  wave: '<path d="M52.6 71.4c1.8-2 3.4-2 5 0s3.2 2 5 0 3.2-2 4.8 0" fill="none"/>',
};
const D = {
  body: 'M18.4 71.6C17 47.4 36 26.4 60.2 26.4c24 0 42.6 20.6 41.4 45-1 18.4-17.4 28.8-41.6 28.8-24.4 0-40.6-10.4-41.6-28.6z',
  earL: 'M31.6 40.2c-1.8-7.8-1.6-15 .6-21 5.2 2.4 10.6 6.8 14.6 11.4',
  earR: 'M88.4 40.2c1.8-7.8 1.6-15-.6-21-5.2 2.4-10.6 6.8-14.6 11.4',
  leaf1: 'M60.4 13.6c-4.4-5.4-10.6-6.6-15-4.4 3 5 8.6 6.6 15 4.4z',
  leaf2: 'M60.8 12.8c3.4-5.6 9.4-7.4 14.2-5.6-2.6 5.2-8 7.4-14.2 5.6z',
  armsUp: 'M27 66c-6-4-9-11-7-15 2.6-1.4 7 3 9.6 8.6M93 66c6-4 9-11 7-15-2.6-1.4-7 3-9.6 8.6',
};

const petal = (x, y, r, s = 1, c = '#f7a8cf') => `<path transform="translate(${x} ${y}) rotate(${r}) scale(${s})" d="M0 7C-5 4-6-2-3-7 0-10 3-8 4-5c2 4 1 9-4 12z" fill="${c}" stroke="#d56aa4" stroke-width="1.3" stroke-linejoin="round"/>`;
const star = (x, y, s = 1, c = '#f7a8cf', k = '#cf5f9c') => `<path transform="translate(${x} ${y}) scale(${s})" d="M0-7.4c1.2 0 1.8 3.8 2.9 4.6 1.1.7 4.8.2 5.1 1.4.4 1.1-2.9 2.9-3.3 4.2-.4 1.3 1.4 4.5.4 5.2-1 .7-3.7-1.9-5.1-1.9s-4.1 2.6-5.1 1.9c-1-.7.8-3.9.4-5.2C-5.1 1.5-8.4-.3-8-1.4c.3-1.2 4-.7 5.1-1.4C-1.8-3.6-1.2-7.4 0-7.4z" fill="${c}" stroke="${k}" stroke-width="1.4" stroke-linejoin="round"/>`;
/** A small lotus flower, drawn around its base point. */
const lotus = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})" stroke="#c9528f" stroke-width="1.5" stroke-linejoin="round"><path d="M0 0c-8 1-15-2-17-8 6-2 13 0 17 8z" fill="#f9bcd9"/><path d="M0 0c8 1 15-2 17-8-6-2-13 0-17 8z" fill="#f9bcd9"/><path d="M0 0c-7-3-11-9-10-16 6 1 10 7 10 16z" fill="#f7a8cf"/><path d="M0 0c7-3 11-9 10-16-6 1-10 7-10 16z" fill="#f7a8cf"/><path d="M0 0c-5-5-6-13 0-20 6 7 5 15 0 20z" fill="#fcd3e6"/></g>`;

/** pose: { eyes, mouth, arms, over, extra, noPaws, noSprout, tilt } */
const POSES = {
  happy: { eyes: 'happy', mouth: 'cat' },
  calm: { eyes: 'calm', mouth: 'small' },
  wow: { eyes: 'wow', mouth: 'o', arms: true, extra: '<g fill="none" stroke="#f08fc0" stroke-width="2.8" stroke-linecap="round"><path d="M14 32l2.4 5M8 42l5.4 1.4M106 32l-2.4 5M112 42l-5.4 1.4"/></g>' },
  oops: { eyes: 'oops', mouth: 'sad', extra: `<path d="M98 40c-2.6 3.8-3.8 6-1.6 7.8 1.8 1.4 4 .4 4.2-1.8.2-1.8-.8-3.4-2.6-6z" fill="#bfe9ee" class="pr"/>` },
  think: { eyes: 'up', mouth: 'small', extra: `<g fill="#fffaf1" stroke="${INK}" stroke-width="1.8"><circle cx="98" cy="38" r="2.2"/><circle cx="105" cy="29" r="3"/><circle cx="112" cy="17" r="4.2"/></g>`, over: `<path class="hand" d="M70 80c3-4 9-4 10.6-.6 1 3-1.8 6.4-6 6.2-3.6-.2-6-2.8-4.6-5.6z"/>` },
  sleep: {
    eyes: 'sleep', mouth: 'sleep', noPaws: true,
    extra: '<g fill="none" stroke="#8fb9d6" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M96 30h7l-7 7h7"/><path d="M108 16h5.4l-5.4 5.4h5.4"/></g>',
    over: `<path d="M15 82c6-8 18-6 26-4 12 3 26 3 38 0 8-2 20-4 26 4 2.6 13-13 24-45 24S12.400 95 15 82z" fill="#cfe59a" stroke="#648539" stroke-width="2.4" stroke-linejoin="round"/><path d="M60 104c-1-8-1-14 0-22M60 104C48 96 36 90 22 88M60 104c12-8 24-14 38-16M60 104c-8-8-14-15-18-22M60 104c8-8 14-15 18-22" fill="none" stroke="#8db257" stroke-width="1.6" stroke-linecap="round"/>`,
  },
  read: {
    eyes: 'down', mouth: 'small', noPaws: true,
    over: `<path d="M60 87c-9-6-23-7-35-3l1.600 23c11-3 24-2 33.400 3 9.400-5 22.400-6 33.400-3l1.600-23c-12-4-26-3-35 3z" fill="#7fd6da" class="pr"/><path d="M60 86c-8.600-5.600-21-6.400-32-3.200l1.400 20.200c10.400-2.400 22-1.400 30.600 3 8.600-4.400 20.200-5.400 30.600-3L92 82.800c-11-3.200-23.400-2.400-32 3.200z" fill="#fff" class="pr"/><path d="M60 86v20" class="pr" fill="none"/><path d="M35 89.600c6-1 12-.6 18 1.600M35.400 95c6-1 12-.6 17.600 1.600M67 91.200c6-2.200 12-2.600 18-1.600M67 96.600c5.600-2.200 11.600-2.600 17.600-1.600" fill="none" stroke="#f3a6cc" stroke-width="2" stroke-linecap="round"/><path class="hand" d="M22 92c1-5 8-6.600 10-2.400 1.600 3.600-1.400 7.600-5.400 7.400-3.200-.2-5.200-2.400-4.600-5zM98 92c-1-5-8-6.600-10-2.400-1.600 3.600 1.400 7.600 5.400 7.400 3.200-.2 5.200-2.400 4.600-5z"/>`,
  },
  study: {
    eyes: 'calm', mouth: 'small', noPaws: true,
    over: `<path d="M24 90l58-3 5 21-60 3z" fill="#fff" class="pr"/><path d="M34 98c4-2 8-2 11 0M40 94c-.6 5-2 9-4.600 12M52 95.400c4-1 8-1 11 0M57.400 93c.4 4 .2 8-.6 12" fill="none" stroke="${INK}" stroke-width="2.300" stroke-linecap="round"/><path d="M83 93l20-40" stroke="#c98fb0" stroke-width="5" stroke-linecap="round"/><path d="M83 93l20-40" fill="none" stroke="${INK}" stroke-width="1" opacity=".25"/><path d="M85.600 86.600l4.600 2.400-6.600 10.600c-1.400-2-1.400-5 2-13z" fill="${INK}"/><path class="hand" d="M86 76c3.400-4.600 10-3.600 11.200.8.800 3.800-2.600 7.200-6.800 6.600-3.800-.4-6.200-4-4.400-7.400z"/><path class="hand" d="M24 90c.6-5 7.400-6.800 9.800-2.800 1.800 3.400-.8 7.600-4.800 7.600-3.200 0-5.400-2-5-4.800z"/>`,
  },
  celebrate: {
    eyes: 'happy', mouth: 'open', arms: true,
    extra: petal(12, 22, -30, 1) + petal(108, 24, 40, 1.1, '#fcd3e6') + petal(24, 8, 15, .8, '#fcd3e6') + petal(94, 8, -20, .8) + star(6, 46, .62, '#d6ea92', '#7fa042') + star(114, 48, .62, '#9fe0e3', '#3f9ca3'),
  },
  proud: { eyes: 'happy', mouth: 'open', over: star(60, 88, 1.15), extra: '<g fill="none" stroke="#f08fc0" stroke-width="2.600" stroke-linecap="round"><path d="M14 34l3 4.400M106 34l-3 4.400"/></g>' },
  love: { eyes: 'love', mouth: 'cat', extra: `<path d="M102 34c-5-3.600-7.400-6.200-6.800-9.200.8-3 4.600-3.400 6.800-.4 2.200-3 6-2.600 6.800.4.6 3-1.800 5.600-6.800 9.200z" fill="#f7a8cf" stroke="#cf5f9c" stroke-width="1.600" stroke-linejoin="round"/>` },
  confused: { eyes: 'odd', mouth: 'wave', tilt: 1, extra: '<path d="M97 26c.4-5 8.400-6 10-1.400 1.400 4.200-4.600 5-4.800 9.400" fill="none" stroke="#d94a94" stroke-width="3" stroke-linecap="round"/><circle cx="102.300" cy="40" r="1.900" fill="#d94a94"/>' },
  listen: {
    eyes: 'happy', mouth: 'small',
    over: `<path d="M23 60C22 34 40 22 60 22s38 12 37 38" fill="none" stroke="#7fd6da" stroke-width="5" stroke-linecap="round"/><rect x="15" y="54" width="13" height="22" rx="6.500" fill="#f7a8cf" class="pr"/><rect x="92" y="54" width="13" height="22" rx="6.500" fill="#f7a8cf" class="pr"/>`,
    extra: '<g fill="none" stroke="#d94a94" stroke-width="2.400" stroke-linecap="round" stroke-linejoin="round"><path d="M104 30V17l8-2v12"/><ellipse cx="101.600" cy="30.600" rx="2.600" ry="2" fill="#d94a94"/><ellipse cx="109.600" cy="27.600" rx="2.600" ry="2" fill="#d94a94"/></g>',
  },
  water: {
    eyes: 'happy', mouth: 'small', noPaws: true,
    over: `<path d="M78 82h22c1.200 0 2 .8 2 2v17c0 1.800-1.200 3-3 3H80c-1.800 0-3-1.200-3-3V84c0-1.200.4-2 1-2z" fill="#9fe0e3" class="pr"/><path d="M102 88l11-9M110 76l6 6" class="pr" fill="none"/><path d="M82 82c0-7 14-7 14 0" class="pr" fill="none"/><path class="hand" d="M70 88c1-5 8-6.600 10-2.400 1.600 3.600-1.400 7.600-5.400 7.400-3.200-.2-5.200-2.400-4.600-5z"/><g fill="#bfe9ee" stroke="#4aa7ad" stroke-width="1.300"><circle cx="117" cy="90" r="2"/><circle cx="113" cy="97" r="1.700"/></g>`,
  },
  spring: { eyes: 'happy', mouth: 'cat', over: lotus(86, 33, .86) },
  summer: {
    eyes: 'happy', mouth: 'open',
    over: `<path d="M22 37c2-16 18-27 38-27s36 11 38 27c-6 5-12-1-18 2-7 3.400-13-1-20 1-7-2-13 2.400-20-1-6-3-12 3-18-2z" fill="#cfe59a" stroke="#648539" stroke-width="2.600" stroke-linejoin="round"/><path d="M60 11v27M60 11C48 18 40 26 34 37M60 11c12 7 20 15 26 26M60 11C44 14 32 22 25 33M60 11c16 3 28 11 35 22" fill="none" stroke="#8db257" stroke-width="1.600" stroke-linecap="round"/><path d="M60 11c.4-3 2-6 5-7" fill="none" stroke="#648539" stroke-width="2.800" stroke-linecap="round"/>`,
  },
  autumn: {
    eyes: 'calm', mouth: 'small', noPaws: true,
    over: `<ellipse cx="60" cy="92" rx="15" ry="9.600" fill="#f2c987" class="pr"/><ellipse cx="60" cy="89.600" rx="10" ry="5.400" fill="none" stroke="#b9812f" stroke-width="1.800"/><path d="M60 85.600v8M55.600 89.600h8.800" stroke="#b9812f" stroke-width="1.800" stroke-linecap="round"/><path class="hand" d="M40 92c0-5 6.600-7 9.200-3.200 2 3.200-.4 7.400-4.400 7.600-3 .2-5-1.800-4.800-4.400zM80 92c0-5-6.600-7-9.200-3.200-2 3.200.4 7.400 4.400 7.600 3 .2 5-1.800 4.800-4.400z"/>`,
    extra: `<path d="M104 26l3-6 3 6 6.600-1-3.600 5.600 4 5-7-.6-1.600 7-3.400-6.200-6.400 2.200 3-6-5-4.200z" fill="#f0b58c" stroke="#b86f43" stroke-width="1.500" stroke-linejoin="round"/>`,
  },
  winter: {
    eyes: 'happy', mouth: 'cat', noPaws: true,
    over: `<path d="M22 78c10 8 24 11 38 11s28-3 38-11c3 3 4.600 7 3.600 10.600C92 97 76 100.600 60 100.600S28 97 18.400 88.600C17.400 85 19 81 22 78z" fill="#f7a8cf" class="pr"/><path d="M34 85l-1.600 9M48 88.600l-.8 9.400M62 89.200v9.600M76 87.600l1.400 9M89 83.600l2.600 8" stroke="#fff" stroke-width="3" stroke-linecap="round"/><path d="M78 94c5 2 9 1 13-1l3 15c-4.600 2.600-9.400 2.600-13 1z" fill="#f48fc0" class="pr"/><path d="M84.600 101l6.400-1" stroke="#fff" stroke-width="2.600" stroke-linecap="round"/>`,
    extra: '<g stroke="#7cc3dd" stroke-width="2" stroke-linecap="round" fill="none"><path d="M106 18v12M100.800 21l10.400 6M111.200 21l-10.400 6"/><path d="M12 24v8M8.600 26l6.800 4M15.400 26l-6.800 4"/></g>',
  },
};

function draw(p) {
  const sprout = p.noSprout ? '' : `<g class="b-sprout"${p.tilt ? ' transform="rotate(14 60 26)"' : ''}><path d="M60 24c-.4-5-.2-9 .6-12.6" fill="none"/><path class="b-leaf" d="${D.leaf1}"/><path class="b-leaf" d="${D.leaf2}"/></g>`;
  // The sticker edge: the whole drawing (body, scarf, props) is blurred and cut at a threshold,
  // so the white border keeps the same width all round and its corners stay round.
  const edge = `<defs><filter id="edge" x="-12%" y="-12%" width="124%" height="124%" color-interpolation-filters="sRGB">
<feGaussianBlur in="SourceAlpha" stdDeviation="3.2" result="b"/>
<feComponentTransfer in="b" result="m"><feFuncA type="linear" slope="16" intercept="-0.3"/></feComponentTransfer>
<feFlood flood-color="#ffffff"/><feComposite in2="m" operator="in" result="w"/>
<feMerge><feMergeNode in="w"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-10 -10 140 132"><style>${CSS}</style>
${edge}
<g filter="url(#edge)">
${sprout}
${p.arms ? `<path class="b-body" d="${D.armsUp}"/>` : ''}
<path class="b-ear" d="${D.earL}"/><path class="b-ear" d="${D.earR}"/>
<path class="b-inner" d="M34.6 33.4c-.6-3.8-.4-7.4.6-10.4 2.4 1.4 4.8 3.4 6.6 5.6z"/><path class="b-inner" d="M85.4 33.4c.6-3.800.4-7.400-.6-10.400-2.400 1.400-4.800 3.400-6.600 5.600z"/>
<path class="b-body" d="${D.body}"/>
<path class="b-belly" d="M41 88.6c5.6 4.4 12 6.2 19 6.2s13.4-1.8 19-6.2" fill="none"/>
<ellipse class="b-cheek" cx="37.4" cy="71.4" rx="6.4" ry="4"/><ellipse class="b-cheek" cx="82.6" cy="71.4" rx="6.4" ry="4"/>
<g class="b-face">${EYES[p.eyes]}${MOUTH[p.mouth]}</g>
${p.noPaws ? '' : '<path class="b-paw" d="M44 99.6c-.4-4.6 7.4-5.4 8.6-.8M67.4 98.8c1.2-4.6 9-3.8 8.6.8" fill="none"/>'}
${p.over || ''}
${p.extra || ''}
</g>
</svg>
`;
}

for (const [name, p] of Object.entries(POSES)) fs.writeFileSync(path.join(OUT, `bubu-${name}.svg`), draw(p));
console.log(`${Object.keys(POSES).length} Bubus drawn`);
