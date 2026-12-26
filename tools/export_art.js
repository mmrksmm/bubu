/* Exports every illustration from tools/art_source.js into standalone image files in images/.
   Usage: node tools/export_art.js            (SVG files)
          node tools/export_art.js --png      (also renders the seal stamps to PNG; needs Playwright) */
const fs = require('fs');
const path = require('path');
global.window = {};
const Art = require('./art_source.js');

const OUT = path.join(__dirname, '..', 'images');
const INK = '#2d3a47';
const BUBU_INK = '#4a4048';
const write = (rel, text) => {
  const file = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
};
/** Give an inline <svg> an xmlns, drop classes that only made sense on the page, add a style block. */
const standalone = (svg, css = '') => svg
  .replace(/<svg([^>]*?)\sclass="[^"]*"/, '<svg$1')
  .replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"')
  .replace(/aria-hidden="true"/, '')
  .replace(/>/, css ? `><style>${css}</style>` : '>')
  .replace(/\n\s+/g, '\n');

/* ---------- icons: single-colour line drawings ---------- */
for (const name of Object.keys(Art.P)) {
  write(`icons/${name}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${Art.P[name]}</svg>\n`);
}
// lit lantern for the streak (coloured)
write('decor/lantern-lit.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="#f7a3d0" stroke="#b02f74" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${Art.P.lantern.replace('<path d="M9.6 3.4h4.8M12 3.4v2"/>', '<path fill="none" d="M9.6 3.4h4.8M12 3.4v2"/>').replace('<path d="M12 5.6c-1.4', '<path fill="none" d="M12 5.6c-1.4')}</svg>\n`);

/* ---------- tone contours (coloured by CSS through a mask) ---------- */
for (const t of [1, 2, 3, 4, 5]) {
  write(`tones/tone-${t}.svg`, standalone(Art.toneShape(t)).replace(/currentColor/g, INK));
}

/* ---------- Bubu ---------- */
const bubuCss = `.b-body,.b-ear{fill:#fffaf1;stroke:${BUBU_INK};stroke-width:2.6;stroke-linejoin:round}.b-inner{fill:#f7c8d3}.b-belly{stroke:#f1d9c4;stroke-width:2.2;stroke-linecap:round}.b-cheek{fill:#f4a9b9;opacity:.8}.b-face,.b-paw{stroke:${BUBU_INK};stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round}.b-ink{fill:${BUBU_INK};stroke:none}.b-shine{fill:#fff;stroke:none}.b-mouth{fill:#d97a88;stroke:${BUBU_INK};stroke-width:2.2}.b-sprout path:first-child{stroke:#7d8d5c;stroke-width:2.6;stroke-linecap:round}.b-leaf{fill:#bccb98;stroke:#6f7f50;stroke-width:1.8;stroke-linejoin:round}.b-zz{stroke:#a9b7c6;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}.b-drop{fill:#d5e5f6;stroke:${BUBU_INK};stroke-width:1.8}.b-spark{stroke:#e8a5b2;stroke-width:2.8;stroke-linecap:round}.b-dots circle{fill:#fffaf1;stroke:${BUBU_INK};stroke-width:1.8}`;
// Bubu now comes from tools/bubu_poses.js (more poses); this old export is kept only as a reference
if (process.argv.includes('--old-bubu')) for (const mood of ['happy', 'calm', 'sleep', 'wow', 'oops', 'think']) {
  write(`bubu/bubu-${mood}.svg`, standalone(Art.bubu(mood), bubuCss));
}

/* ---------- plants ---------- */
const plantCss = '.p-pot{fill:#e2a99f;stroke:#b46a72;stroke-width:1.4;stroke-linejoin:round}.p-rim{fill:#ecbcb2;stroke:#b46a72;stroke-width:1.4;stroke-linejoin:round}.p-dot{stroke:#fff4ef;stroke-width:2.4;stroke-linecap:round}.p-soil{fill:#8b6a5c;stroke:#6f5248;stroke-width:1}.p-seed{fill:#c79a74;stroke:#8b6a5c;stroke-width:1}.p-stem{stroke:#7d8d5c;stroke-width:2;fill:none;stroke-linecap:round}.p-leaf{fill:#bccb98;stroke:#7d8d5c;stroke-width:1.1;stroke-linejoin:round}.p-bud{fill:#f4bccb;stroke:#b46a72;stroke-width:1.1}.p-flower circle{fill:#f9d0da;stroke:#c27b87;stroke-width:1.1}.p-heart{fill:#f2d48f;stroke:#b46a72;stroke-width:.9}';
for (let l = 0; l <= 5; l++) write(`plants/plant-${l}.svg`, standalone(Art.plant(l), plantCss));

/* ---------- flowers & decor ---------- */
const peonyCss = '.pe-leaves path{fill:#b9c59a;stroke:#7d8d5c;stroke-width:1.2;stroke-linejoin:round}.pe-leaves .pe-vein{fill:none;stroke:#8e9c6c;stroke-width:1;opacity:.7}.pe-p1{fill:#f6c2cf;stroke:#d98f9d;stroke-width:1.1}.pe-p2{fill:#f9d3dc;stroke:#d98f9d;stroke-width:1}.pe-p3{fill:#eeaab8;stroke:#c27b87;stroke-width:1}.pe-heart{fill:#e7a1ae;stroke:#b46a72;stroke-width:1}.pe-curl{stroke:#b46a72;stroke-width:1.1;stroke-linecap:round}';
[1, 2, 3].forEach(seed => write(`flowers/peony-${seed}.svg`, standalone(Art.peony('', seed), peonyCss)));
write('flowers/blossom.svg', standalone(Art.blossom(), 'ellipse{fill:#f9d6de;stroke:#d98f9d;stroke-width:.8}.bl-heart{fill:#f2d48f;stroke:#b46a72;stroke-width:.6}'));
write('flowers/sprig.svg', standalone(Art.squiggle, '.sq-stem{stroke:#8e9c6c;stroke-width:1.4;stroke-linecap:round}.sq-leaf{fill:#c5cfa9;stroke:#8e9c6c;stroke-width:.8}.sq-pet{fill:#f7c8d3;stroke:#d98f9d;stroke-width:.8}.sq-heart{fill:#b46a72}'));
write('decor/ornament.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 46 16"><path d="M2 10c10-5 22 3 34-3" stroke="#a8b58a" stroke-width="1.4" fill="none" stroke-linecap="round"/><path d="M12 8c2-4 7-4 9-1-3 3-7 3-9 1z" fill="#c5cfa9"/><path d="M24 9c2 3 6 4 9 1-2-3-6-3-9-1z" fill="#c5cfa9"/><g transform="translate(39 6)"><circle r="3.4" fill="#f7c8d3"/><circle r="1.3" fill="#b46a72"/></g></svg>\n`);
write('decor/leaf-shadows.svg', Art.leafShadow()
  .replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"')
  .replace('fill="currentColor">', 'fill="currentColor"><defs><filter id="soft" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="7"/></filter></defs><g filter="url(#soft)">')
  .replace('</svg>', '</g></svg>')
  .replace('fill="currentColor"', 'fill="#4a5560"').replace(/stroke="currentColor"/g, 'stroke="#4a5560"'));
write('decor/paper-grain.svg', `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="3" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .55 0 0 0 0 .42 0 0 0 0 .38 0 0 0 .075 0"/></filter><rect width="100%" height="100%" filter="url(#n)"/></svg>\n`);
const petals = [['#fbe0e7', '#f2b3c2'], ['#fff3f5', '#f7c8d3'], ['#f6c9d2', '#d98f9d']];
petals.forEach(([a, b], i) => write(`petals/petal-${i + 1}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 24"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><path d="M10 23C3 18 0 11 2 5 4 1 8 0 10 3c2-3 6-2 8 2 2 6-1 13-8 18z" fill="url(#g)"/><path d="M10 6c-.6 5-.4 10 0 14" stroke="${b}" stroke-width=".8" fill="none" opacity=".7"/></svg>\n`));

/* ---------- seal stamps: rendered to PNG so the calligraphy font is baked in ---------- */
const SEALS = { hao: '好', bang: '棒', jia: '加', wan: '完' };
if (process.argv.includes('--png')) {
  const { chromium } = require('playwright');
  (async () => {
    const b = await chromium.launch();
    const p = await b.newPage({ viewport: { width: 240, height: 240 }, deviceScaleFactor: 1 });
    for (const [name, ch] of Object.entries(SEALS)) {
      await p.setContent(`<html><head><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=LXGW+WenKai+TC&display=block">
        <style>html,body{margin:0;background:transparent}.seal-bg{fill:#b85f69}.seal-line{fill:none;stroke:#fff4ec;stroke-width:2.2}.seal-text{font:400 40px 'LXGW WenKai TC';fill:#fff4ec}svg{width:240px;height:240px;display:block}</style></head>
        <body>${Art.seal(ch)}</body></html>`);
      await p.evaluate(() => document.fonts.ready);
      await p.waitForTimeout(600);
      fs.mkdirSync(path.join(OUT, 'seals'), { recursive: true });
      await p.screenshot({ path: path.join(OUT, 'seals', `seal-${name}.png`), omitBackground: true });
    }
    await b.close();
    console.log('seals rendered');
  })();
}
console.log('images written to', OUT);
