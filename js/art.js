/* Artwork lives in images/ as ordinary picture files. This module only places them on the page.
   To change a picture, replace the file with one of the same name (SVG or PNG — for PNG, change the path below).
   Icons come from tools/art_source.js, Bubu from tools/bubu_poses.js, lotuses and backdrops are cut-out pictures. */
const Art = (() => {
  const IMG = 'images/';
  const FILE = location.protocol === 'file:'; // masks need http(s); from disk icons show as plain pictures
  const abs = src => new URL(src, document.baseURI).href; // url() in a CSS variable would resolve against css/

  /* Line icons: coloured with the surrounding text colour (CSS mask over the picture). */
  function icon(name, cls = '') {
    const src = `${IMG}icons/${name}.svg`;
    if (FILE) return `<img class="ic ${cls}" src="${src}" alt="" aria-hidden="true">`;
    return `<i class="ic ${cls}" style="--i:url('${abs(src)}')" aria-hidden="true"></i>`;
  }

  /** Bubu the cat-bun. Moods: happy, calm, sleep, wow, oops, think, love, proud, confused, celebrate.
      Activities: read, study, listen, water. Outfits: spring, summer, autumn, winter. */
  const bubu = (mood = 'happy', cls = '') => `<img class="bubu bubu-${mood} ${cls}" src="${IMG}bubu/bubu-${mood}.svg" alt="" aria-hidden="true" draggable="false">`;
  /** The outfit for the time of year. */
  const season = (d = new Date()) => ['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter'][d.getMonth()];

  /** The lotus of a lesson: level 0 (seed) … 5 (open flower). 步步生蓮: a lotus for every step. */
  const plant = (level = 0, cls = '') => {
    const L = Math.max(0, Math.min(5, Math.round(level)));
    return `<img class="plant plant-${L} ${cls}" src="${IMG}lotus/lotus-${L}.webp" alt="" aria-hidden="true" loading="lazy" draggable="false">`;
  };
  /** A specimen: the lotus on its pink plate, as on a collector's sheet. */
  const plate = (level = 0, cls = '') => `<span class="plate plate-${Math.max(0, Math.min(5, Math.round(level)))} ${cls}">${plant(level)}</span>`;
  /** Little things that hang and shine: knot, beads, star, heart. */
  const charm = (name, cls = '') => `<img class="charm charm-${name} ${cls}" src="${IMG}charms/${name}.webp" alt="" aria-hidden="true" draggable="false">`;

  /** Red seal stamp at the end of a session. */
  const SEALS = { '好': 'hao', '棒': 'bang', '加': 'jia', '完': 'wan' };
  const seal = (char = '好', cls = '') => `<img class="seal ${cls}" src="${IMG}seals/seal-${SEALS[char] || 'hao'}.png" alt="${char}">`;

  /** Cut-out lotuses for decoration: an open flower, a bud, or the whole bouquet. */
  const lotus = (cls = '', kind = 'lotus-5') => `<img class="lotus ${cls}" src="${IMG}lotus/${kind}.webp" alt="" aria-hidden="true" draggable="false">`;
  const lantern = (lit = true) => lit ? `<img class="ic lantern-lit" src="${IMG}decor/lantern-lit.svg" alt="" aria-hidden="true">` : icon('lantern');

  /** Tone contour, coloured by its tone class. */
  const toneShape = t => FILE
    ? `<img class="tone-shape t${t}" src="${IMG}tones/tone-${t}.svg" alt="">`
    : `<i class="tone-shape t${t}" style="--i:url('${abs(`${IMG}tones/tone-${t}.svg`)}')" aria-hidden="true"></i>`;

  /* The ladder: five specimen plates, from a seed to an open flower, rising like steps.
     Each shows how many words stand on that step; Bubu sits on the highest step you have reached. */
  function ladder(counts, names) {
    const stage = [0, 1, 2, 3, 5];
    let top = -1;
    counts.forEach((c, i) => { if (c > 0) top = i; });
    const mood = top < 0 ? 'sleep' : top === 4 ? 'proud' : 'happy';
    return `<div class="ladder" role="img" aria-label="${names.map((nm, i) => `${nm}: ${counts[i]}`).join(', ')}">${counts.map((c, i) => `
      <div class="lad s${i}" style="--i:${i}">${i === Math.max(top, 0) ? `<img class="lad-bubu" src="${IMG}bubu/bubu-${mood}.svg" alt="">` : ''}
        <span class="plate plate-${stage[i]}"><i>#0${i + 1}</i>${plant(stage[i])}</span>
        <b>${c}</b><small>${names[i]}</small></div>`).join('')}</div>`;
  }

  /** Petals drifting down after a right answer or at the end of a session. */
  function petals(n = 14) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const box = document.createElement('div');
    box.className = 'petal-rain';
    box.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < n; i++) {
      const el = document.createElement('img');
      const size = 16 + Math.random() * 18;
      el.src = `${IMG}petals/petal-${(i % 4) + 1}.webp`;
      el.alt = '';
      el.style.cssText = `left:${Math.random() * 100}%;width:${size}px;animation-delay:${Math.random() * 0.9}s;animation-duration:${2.6 + Math.random() * 1.8}s;--dx:${(Math.random() - 0.5) * 160}px;--rot:${(Math.random() - 0.5) * 720}deg`;
      box.append(el);
    }
    document.body.append(box);
    setTimeout(() => box.remove(), 5200);
  }

  const STEP_ICONS = ['seed', 'eye', 'ear', 'bulb', 'brush'];
  return { icon, bubu, season, plant, plate, charm, seal, lotus, lantern, toneShape, ladder, petals, STEP_ICONS };
})();
