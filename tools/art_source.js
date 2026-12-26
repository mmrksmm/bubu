/* Source of the artwork in images/. Run tools/export_art.js to regenerate the files. */
const Art = (() => {
  // 24×24 line icons. Paths are drawn slightly uneven on purpose, like ink on paper.
  const P = {
    sun: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.8v2.4M12 18.9v2.3M4.6 4.9l1.7 1.6M17.8 17.6l1.6 1.6M2.9 12.2h2.4M18.8 11.9h2.3M4.8 19.3l1.6-1.7M17.6 6.3l1.7-1.6"/>',
    cards: '<path d="M7.5 5.2c3.4-.3 7.4-.2 10.6.1.9.1 1.4.7 1.4 1.6l-.2 11c0 .9-.6 1.5-1.5 1.5-3.3.2-7 .2-10.3 0-.9 0-1.5-.7-1.5-1.6L6 6.8c0-.9.6-1.5 1.5-1.6z"/><path d="M3.6 8.3l.1 9.9c0 1.6 1 2.6 2.6 2.7l9.2.1"/>',
    book: '<path d="M3.2 5.6c2.9-.9 5.9-.7 8.8 1.1v13c-2.9-1.6-5.8-1.9-8.8-1z"/><path d="M20.8 5.6c-2.9-.9-5.9-.7-8.8 1.1v13c2.9-1.6 5.8-1.9 8.8-1z"/>',
    stairs: '<path d="M3 20.5h4.6v-4.4h4.3v-4.5h4.4V7.2h4.6"/><path d="M3.2 20.6l17.4-.1"/><circle cx="18.6" cy="4.2" r="1.4"/>',
    sliders: '<path d="M4 7.2h9.2M17.6 7h2.6M4 16.9h3.1M11.4 17.1h8.7"/><circle cx="15.3" cy="7.1" r="2.1"/><circle cx="9.3" cy="17" r="2.1"/>',
    plus: '<path d="M12 5.1c.1 4.6 0 9.2-.1 13.8M5.2 12.1c4.5-.2 9.1-.1 13.6 0"/>',
    close: '<path d="M6.3 6.2c3.9 3.8 7.6 7.7 11.4 11.6M17.8 6.1c-3.8 4-7.7 7.8-11.6 11.6"/>',
    back: '<path d="M10.2 5.6c-2 2.1-4 4.2-6.1 6.3 2 2.2 4 4.3 6.2 6.4M4.4 12c5.2-.2 10.4-.1 15.5.1"/>',
    next: '<path d="M13.8 5.6c2 2.1 4 4.2 6.1 6.3-2 2.2-4 4.3-6.2 6.4M19.6 12c-5.2-.2-10.4-.1-15.5.1"/>',
    chevron: '<path d="M9.2 5.8c2.1 2 4.2 4.1 6.2 6.2-2 2.1-4.1 4.2-6.2 6.3"/>',
    search: '<circle cx="10.6" cy="10.4" r="6.1"/><path d="M15.2 15c1.8 1.7 3.5 3.5 5.2 5.3"/>',
    speaker: '<path d="M3.8 9.3l3.6-.1 4.8-4v13.6l-4.8-4-3.6.1z"/><path d="M15.6 9c1.2 1.8 1.2 4.1 0 5.9M18.2 6.5c2.5 3.3 2.5 7.7 0 11"/>',
    snail: '<path d="M3 17.6c4.6.4 10.3.4 16.2-.1 1.2-.1 1.9-1 1.8-2.1"/><path d="M8.3 17.3c-2.6-1.1-3.4-4.6-1.6-6.9 1.8-2.3 5.6-2.4 7.4-.2 1.5 1.9.8 4.8-1.4 5.3-1.8.4-3.1-1.1-2.5-2.6.4-1 1.6-1.2 2.1-.4"/><path d="M17.6 15.4l1.2-5.5M20.9 15.3l.1-5"/><circle cx="18.8" cy="9.4" r=".6"/><circle cx="21" cy="9.3" r=".6"/>',
    check: '<path d="M4.6 12.8c1.6 1.6 3.3 3.3 4.9 5 3.3-4 6.6-7.9 10-11.8"/>',
    cross: '<path d="M6.3 6.2c3.9 3.8 7.6 7.7 11.4 11.6M17.8 6.1c-3.8 4-7.7 7.8-11.6 11.6"/>',
    trash: '<path d="M4.4 6.6c5-.3 10.1-.3 15.2 0M9.4 6.4l.4-2.3h4.4l.4 2.3M6.2 6.8l1 12.4c.1.9.7 1.5 1.6 1.5h6.5c.9 0 1.5-.6 1.6-1.5l1-12.4M10.2 10.4l.2 6.8M13.8 10.4l-.2 6.8"/>',
    pencil: '<path d="M4.3 19.8l.8-4.1L15.9 4.9c.8-.8 2-.8 2.8 0l.5.5c.8.8.8 2 0 2.8L8.4 19z"/><path d="M13.7 7.1l3.3 3.3M4.3 19.8l4.1-.8"/>',
    snow: '<path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M9.6 4.6L12 6.4l2.4-1.8M9.6 19.4l2.4-1.8 2.4 1.8M4.6 10.6l2.8-.5-.9-2.8M17.5 18l-.9-2.8 2.8-.5M19.4 10.6l-2.8-.5.9-2.8M6.5 18l.9-2.8-2.8-.5"/>',
    clock: '<circle cx="12" cy="12.4" r="8.3"/><path d="M12 7.3c0 1.8.1 3.6 0 5.4l3.3 2"/>',
    download: '<path d="M12 3.6c.1 4.6.1 9 0 13.2M7.4 12.6c1.5 1.4 3.1 2.9 4.6 4.3 1.5-1.4 3-2.9 4.5-4.4M4.4 20.3c5 .2 10 .2 15.2 0"/>',
    upload: '<path d="M12 16.8c.1-4.6.1-9 0-13.2M7.4 7.8c1.5-1.4 3.1-2.9 4.6-4.3 1.5 1.4 3 2.9 4.5 4.4M4.4 20.3c5 .2 10 .2 15.2 0"/>',
    shuffle: '<path d="M3.5 7.2c3.1-.2 5.4.4 7.1 2.6l3 3.9c1.7 2.2 3.6 2.9 6.6 2.8M3.5 16.6c3.1.2 5-.4 6.5-2.3M14 9.4c1.5-1.8 3.4-2.4 6.2-2.3M17.6 4.6l2.8 2.5-2.7 2.6M17.6 14l2.8 2.5-2.7 2.6"/>',
    flip: '<path d="M4.6 10.2c.9-3.7 4.2-6 7.9-5.8 2.6.1 4.7 1.4 6 3.5M19.4 13.8c-.9 3.7-4.2 6-7.9 5.8-2.6-.1-4.7-1.4-6-3.5"/><path d="M19 4.4l.1 3.8-3.7.2M5 19.6l-.1-3.8 3.7-.2"/>',
    puzzle: '<path d="M4.2 8.4h3.9a2.5 2.5 0 1 1 3.8 0h4v4a2.5 2.5 0 1 1 0 3.8v4H4.2z"/>',
    twins: '<rect x="3" y="5.2" width="9.2" height="11.8" rx="2.4" transform="rotate(-6 7.6 11)"/><rect x="11.6" y="7" width="9.2" height="11.8" rx="2.4" transform="rotate(7 16.2 13)"/><path d="M6.5 10.5h2.8M15 12.5l2.9.3"/>',
    bandage: '<path d="M4.6 14.4L14.4 4.6c1.5-1.5 3.6-1.5 5 0s1.5 3.5 0 5l-9.8 9.8c-1.5 1.5-3.6 1.5-5 0s-1.5-3.6 0-5z"/><path d="M9.4 9.6l5 5"/><circle cx="11.2" cy="12.6" r=".5"/><circle cx="12.7" cy="11.2" r=".5"/>',
    scroll: '<path d="M6.4 4.3h11.1c1.2 0 2 .9 2 2v.8h-2.6M6.4 4.3c-1.2 0-2 .9-2 2.1s.8 2 2 2h1.1v10.3c0 1 .8 1.8 1.8 1.8h8.8c1.1 0 1.9-.8 1.9-1.9v-1.4"/><path d="M10.4 11.2h5.2M10.4 14.6h3.6"/>',
    list: '<path d="M8.6 6.4c3.8-.1 7.6-.1 11.4 0M8.6 12c3.8-.1 7.6-.1 11.4 0M8.6 17.6c3.8-.1 7.6-.1 11.4 0"/><circle cx="4.6" cy="6.4" r=".9"/><circle cx="4.6" cy="12" r=".9"/><circle cx="4.6" cy="17.6" r=".9"/>',
    lantern: '<path d="M9.6 3.4h4.8M12 3.4v2"/><path d="M7.2 6.4c3.2-1.3 6.4-1.3 9.6 0 1.5 3.4 1.5 7.3 0 10.7-3.2 1.3-6.4 1.3-9.6 0-1.5-3.4-1.5-7.3 0-10.7z"/><path d="M12 5.6c-1.4 3.9-1.4 8 0 12M9.6 20.6l.4-2.4M12 21.2v-3M14.4 20.6l-.4-2.4"/>',
    star: '<path d="M12 3.6l2.5 5.3 5.7.7-4.2 4 1.1 5.7L12 16.5l-5.1 2.8L8 13.6 3.8 9.6l5.7-.7z"/>',
    ear: '<path d="M7.4 9.2c0-3.6 2.4-5.9 5.4-5.9 3.2 0 5.5 2.4 5.5 5.6 0 2.6-1.3 3.8-2.6 5-1.1 1-1.4 1.9-1.6 3.3-.3 2.1-1.8 3.4-3.6 3.4-1.4 0-2.6-.7-3.2-1.9"/><path d="M10.4 9.6c0-1.7 1.1-2.9 2.6-2.9s2.5 1.1 2.5 2.5c0 1.6-1.6 1.9-1.8 3.4"/>',
    eye: '<path d="M2.6 12.2c2.3-4 5.6-6.1 9.4-6.1s7.1 2.1 9.4 6c-2.3 3.8-5.6 5.8-9.4 5.8s-7.1-2-9.4-5.7z"/><circle cx="12" cy="12" r="2.9"/>',
    brush: '<path d="M19.6 3.6c-3 2.6-5.9 5.4-8.4 8.6l1.6 1.5c3.2-2.6 5.8-5.6 8-8.9.4-.6.2-1.2-.4-1.5z"/><path d="M11 12.4c-2.2-.1-3.8 1.2-4.1 3.5-.2 1.4-.9 2.5-2.6 3.1 3.8 1.6 8.1.9 8.4-2.7l-.1-2.3"/>',
    seed: '<path d="M12 20.4c-3.6 0-6-2.5-6-5.7 0-3.6 3-7.6 6-10.4 3 2.8 6 6.8 6 10.4 0 3.2-2.4 5.7-6 5.7z"/><path d="M12 9.6c-.6 2.9-.6 5.8 0 8.6"/>',
    sprout: '<path d="M12 21v-9"/><path d="M12 12.4c-.4-3.4-2.8-5.5-7.3-5.3.1 4 2.6 5.9 7.3 5.3zM12 10.4c.2-3.6 2.6-5.9 7.4-6-.1 4.3-2.7 6.4-7.4 6z"/>',
    flower: '<circle cx="12" cy="9.4" r="2"/><path d="M12 7.4c-1.3-3.6 3-4.6 3.2-1.5M14 9c3.4-1.6 4.8 2.6 1.6 3M13.4 11.2c1.9 3.2-2 4.9-2.8 1.6M10.4 10.6c-3.5 1.3-4.5-3-1.2-3.1M10.2 8c-1.6-3.2 2.4-4.6 2.8-1.2"/><path d="M12 13.4c0 2.6-.1 5.2 0 7.6M12 17.6c1.6-1.5 3.3-1.8 5-1.3"/>',
    calendar: '<rect x="3.8" y="5.4" width="16.4" height="14.6" rx="2.6"/><path d="M3.9 9.9h16.2M8.2 3.4v3.6M15.8 3.4v3.6"/><circle cx="8.6" cy="14" r=".7"/><circle cx="12" cy="14" r=".7"/><circle cx="15.4" cy="14" r=".7"/>',
    sparkle: '<path d="M12 3.4c.6 4.4 2.2 6.6 6.6 7.4-4.4.8-6 3-6.6 7.4-.6-4.4-2.2-6.6-6.6-7.4 4.4-.8 6-3 6.6-7.4z"/><path d="M19 3.6v3.2M17.4 5.2h3.2"/>',
    bulb: '<path d="M9 17.2c0-2-3.4-3.6-3.4-7.6 0-3.7 2.9-6.2 6.4-6.2s6.4 2.5 6.4 6.2c0 4-3.4 5.6-3.4 7.6z"/><path d="M9.4 20.4h5.2M12 13.6v-3.4l-1.6-1.2M12 10.2l1.6-1.2"/>',
    dots: '<circle cx="5.6" cy="12" r="1.3"/><circle cx="12" cy="12.2" r="1.3"/><circle cx="18.4" cy="11.9" r="1.3"/>',
    moon: '<path d="M19.6 14.6c-1 .4-2 .6-3.2.6-4.5 0-8-3.5-8-8 0-1.2.2-2.3.7-3.3-3.4 1.2-5.7 4.3-5.7 8 0 4.7 3.8 8.4 8.5 8.4 3.5 0 6.5-2.2 7.7-5.7z"/>',
    hand: '<path d="M8.6 12.4V5.6c0-.9.7-1.6 1.6-1.6s1.5.7 1.5 1.6v5.2-6.4c0-.9.7-1.5 1.6-1.5s1.5.6 1.5 1.5v6.6-4.9c0-.9.7-1.5 1.5-1.5.9 0 1.6.6 1.6 1.5v8.6c0 4-2.6 6.7-6.3 6.7-2.6 0-4.3-1.1-5.7-3.3l-2.3-3.7c-.5-.8-.3-1.7.4-2.2.7-.4 1.6-.3 2.1.4z"/>',
    play: '<path d="M7.6 5.2c4 2.1 8 4.4 11.8 6.8-3.8 2.4-7.8 4.7-11.8 6.8-.2-4.5-.2-9.1 0-13.6z"/>',
    pause: '<path d="M8.4 5.6v12.8M15.6 5.6v12.8"/>',
    pot: '<path d="M5.4 11.6h13.2l-1.8 8.4c-.2.7-.7 1.1-1.4 1.1H8.6c-.7 0-1.2-.4-1.4-1.1z"/><path d="M4.6 9.2h14.8v2.4H4.6zM12 9V5.4M12 6.6c1.2-1.9 2.8-2.6 4.8-2.4-.4 2-1.9 3-4.8 2.4z"/>',
    info: '<circle cx="12" cy="12" r="8.6"/><path d="M12 10.8v5.8M11.9 7.6v.2"/>',
    gift: '<rect x="4" y="9" width="16" height="11.4" rx="1.6"/><path d="M3.4 9h17.2M12 9v11.4M12 8.8c-1.5-3.5-5.6-4.6-6-2.4-.3 1.8 3 2.4 6 2.4zM12 8.8c1.5-3.5 5.6-4.6 6-2.4.3 1.8-3 2.4-6 2.4z"/>',
    target: '<circle cx="12" cy="12" r="8.4"/><circle cx="12" cy="12" r="4.6"/><circle cx="12" cy="12" r="1.1"/>',
  };

  function icon(name, cls = '') {
    return `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${P[name] || ''}</svg>`;
  }

  /* ---------- Bubu, the mascot: a round cat-bun with a sprout ---------- */
  function bubu(mood = 'happy', cls = '') {
    const eyes = {
      happy: '<path d="M42 61c2.6-4.2 7-4.2 9.4 0M68.6 61c2.6-4.2 7-4.2 9.4 0" fill="none"/>',
      calm: '<ellipse cx="46.6" cy="61" rx="3.3" ry="4.2" class="b-ink"/><ellipse cx="73.4" cy="61" rx="3.3" ry="4.2" class="b-ink"/><circle cx="47.8" cy="59.4" r="1.2" class="b-shine"/><circle cx="74.6" cy="59.4" r="1.2" class="b-shine"/>',
      sleep: '<path d="M41.6 62c3 2 7 2 10 0M68.4 62c3 2 7 2 10 0" fill="none"/>',
      wow: '<circle cx="46.6" cy="60.6" r="4.4" class="b-ink"/><circle cx="73.4" cy="60.6" r="4.4" class="b-ink"/><circle cx="48" cy="59" r="1.5" class="b-shine"/><circle cx="74.8" cy="59" r="1.5" class="b-shine"/>',
      oops: '<path d="M42 58.6l8.2 3.4M42 64.6l8.2-2.6M78 58.6l-8.2 3.4M78 64.6l-8.2-2.6" fill="none"/>',
      think: '<ellipse cx="48" cy="58.8" rx="3" ry="3.9" class="b-ink"/><ellipse cx="74.6" cy="58.8" rx="3" ry="3.9" class="b-ink"/><circle cx="49" cy="57.4" r="1.1" class="b-shine"/><circle cx="75.6" cy="57.4" r="1.1" class="b-shine"/>',
    }[mood] || '';
    const mouth = {
      happy: '<path d="M53.6 69.4c1.8 4.2 5.2 4.6 6.4 1 1.2 3.6 4.6 3.2 6.4-1" fill="none"/>',
      wow: '<ellipse cx="60" cy="72" rx="3.4" ry="4" class="b-mouth"/>',
      oops: '<path d="M54.4 72.4c3.6-2.6 7.6-2.6 11.2 0" fill="none"/>',
      sleep: '<path d="M56.6 70.6c2.2 1.6 4.6 1.6 6.8 0" fill="none"/>',
    }[mood] || '<path d="M55 69.6c1.6 3 3.8 3.2 5 .6 1.2 2.6 3.4 2.4 5-.6" fill="none"/>';
    const extra = {
      sleep: '<g class="b-zz" fill="none"><path d="M88 30h7l-7 7h7"/><path d="M99 18h5l-5 5h5"/></g>',
      oops: '<path class="b-drop" d="M92 42c-2.4 3.4-3.4 5.4-1.4 7 1.6 1.2 3.6.4 3.8-1.6.2-1.6-.8-3.2-2.4-5.4z"/>',
      wow: '<g class="b-spark" fill="none"><path d="M18 30l2 5M14 40l5 1M100 26l-2 5M106 36l-5 1"/></g>',
      think: '<g class="b-dots"><circle cx="96" cy="38" r="2.2"/><circle cx="103" cy="30" r="3"/><circle cx="111" cy="20" r="3.8"/></g>',
    }[mood] || '';
    const arms = mood === 'wow'
      ? '<path class="b-body" d="M27 66c-6-4-9-11-7-15 2.6-1.4 7 3 9.6 8.6M93 66c6-4 9-11 7-15-2.6-1.4-7 3-9.6 8.6"/>'
      : '';
    return `<svg class="bubu bubu-${mood} ${cls}" viewBox="0 0 120 112" aria-hidden="true">
      <g class="b-sprout"><path d="M60 24c-.4-5-.2-9 .6-12.6" fill="none"/>
        <path class="b-leaf" d="M60.4 13.6c-4.4-5.4-10.6-6.6-15-4.4 3 5 8.6 6.6 15 4.4z"/>
        <path class="b-leaf" d="M60.8 12.8c3.4-5.6 9.4-7.4 14.2-5.6-2.6 5.2-8 7.4-14.2 5.6z"/></g>
      ${arms}
      <path class="b-ear" d="M31.6 40.2c-1.8-7.8-1.6-15 .6-21 5.2 2.4 10.6 6.8 14.6 11.4"/>
      <path class="b-ear" d="M88.4 40.2c1.8-7.8 1.6-15-.6-21-5.2 2.4-10.6 6.8-14.6 11.4"/>
      <path class="b-inner" d="M34.6 33.4c-.6-3.8-.4-7.4.6-10.4 2.4 1.4 4.8 3.4 6.6 5.6z"/>
      <path class="b-inner" d="M85.4 33.4c.6-3.8.4-7.4-.6-10.4-2.4 1.4-4.8 3.4-6.6 5.6z"/>
      <path class="b-body" d="M18.4 71.6C17 47.4 36 26.4 60.2 26.4c24 0 42.6 20.6 41.4 45-1 18.4-17.4 28.8-41.6 28.8-24.4 0-40.6-10.4-41.6-28.6z"/>
      <path class="b-belly" d="M41 88.6c5.6 4.4 12 6.2 19 6.2s13.4-1.8 19-6.2" fill="none"/>
      <ellipse class="b-cheek" cx="37.4" cy="71.4" rx="6.4" ry="4"/>
      <ellipse class="b-cheek" cx="82.6" cy="71.4" rx="6.4" ry="4"/>
      <g class="b-face">${eyes}${mouth}</g>
      <path class="b-paw" d="M44 99.6c-.4-4.6 7.4-5.4 8.6-.8M67.4 98.8c1.2-4.6 9-3.8 8.6.8" fill="none"/>
      ${extra}
    </svg>`;
  }

  /* ---------- plant in a pot: level 0..5 ---------- */
  function plant(level = 0, cls = '') {
    const L = Math.max(0, Math.min(5, Math.round(level)));
    const stem = [
      '<ellipse class="p-seed" cx="32" cy="38.4" rx="3" ry="2.2"/>',
      '<path class="p-stem" d="M32 42c0-3 0-5.6.2-8"/><path class="p-leaf" d="M32.2 35c-3.8-.4-6-2.4-6.4-5.4 3.6-.2 6 1.6 6.4 5.4zM32.2 34.4c3.4-.8 5.4-3 5.4-6-3.4.2-5.4 2.4-5.4 6z"/>',
      '<path class="p-stem" d="M32 42c-.2-6 0-12 .4-17"/><path class="p-leaf" d="M32.2 36.4c-4.6-.2-7.4-2.8-7.8-6.4 4.4-.2 7.4 2 7.8 6.4zM32.4 31.4c4.2-.8 6.8-3.6 6.8-7.4-4.2.2-6.8 3-6.8 7.4zM32.4 26c-2.6-1.2-3.8-3.6-3.4-6.2 2.8.8 3.8 3.2 3.4 6.2z"/>',
      '<path class="p-stem" d="M32 42c-.2-7 .2-14 .8-20M32.4 33c3-2.4 5.8-3.4 8.6-3"/><path class="p-leaf" d="M32.2 37.6c-5-.2-8.2-3-8.6-7 4.8-.2 8.2 2.2 8.6 7zM40.6 30c3.6-1.4 5.4-4.2 5-7.8-3.6 1-5.4 4-5 7.8zM32.6 27c-4.2-.4-6.6-3-6.8-6.4 4 0 6.6 2.2 6.8 6.4zM32.9 22.6c3.2-1.4 4.8-4 4.4-7.2-3.2 1-4.8 3.6-4.4 7.2z"/>',
      '<path class="p-stem" d="M32 42c-.2-8 .2-16 .8-23M32.4 33c3-2.4 5.8-3.4 8.6-3"/><path class="p-leaf" d="M32.2 37.6c-5-.2-8.2-3-8.6-7 4.8-.2 8.2 2.2 8.6 7zM40.6 30c3.6-1.4 5.4-4.2 5-7.8-3.6 1-5.4 4-5 7.8zM32.6 27c-4.2-.4-6.6-3-6.8-6.4 4 0 6.6 2.2 6.8 6.4z"/><path class="p-bud" d="M32.8 19.6c-2.6-1.6-2.8-5.4 0-8 2.8 2.6 2.6 6.4 0 8z"/>',
      '<path class="p-stem" d="M32 42c-.2-8 .2-16 .8-23M32.4 33c3-2.4 5.8-3.4 8.6-3"/><path class="p-leaf" d="M32.2 37.6c-5-.2-8.2-3-8.6-7 4.8-.2 8.2 2.2 8.6 7zM40.6 30c3.6-1.4 5.4-4.2 5-7.8-3.6 1-5.4 4-5 7.8zM32.6 27c-4.2-.4-6.6-3-6.8-6.4 4 0 6.6 2.2 6.8 6.4z"/>' +
        // plum blossom 梅花: five round petals
        '<g class="p-flower">' + [0, 72, 144, 216, 288].map(a => `<circle cx="${(32.8 + 4.6 * Math.sin(a * Math.PI / 180)).toFixed(1)}" cy="${(15 - 4.6 * Math.cos(a * Math.PI / 180)).toFixed(1)}" r="3.6"/>`).join('') +
        '</g><circle class="p-heart" cx="32.8" cy="15" r="2"/>',
    ][L];
    return `<svg class="plant plant-${L} ${cls}" viewBox="0 0 64 64" aria-hidden="true">
      <path class="p-soil" d="M15 40.8c5.8-2.6 28.2-2.6 34 0z"/>
      ${stem}
      <path class="p-pot" d="M13.6 43.6h36.8l-3.6 15.2c-.4 1.4-1.4 2.2-2.8 2.2H20c-1.4 0-2.4-.8-2.8-2.2z"/>
      <path class="p-rim" d="M11.8 40.4h40.4v5.2H11.8z"/>
      <path class="p-dot" d="M24 51.6h.1M32 53.2h.1M40 51.6h.1"/>
    </svg>`;
  }

  /* ---------- seal stamp 印章 ---------- */
  function seal(char = '好', cls = '') {
    return `<svg class="seal ${cls}" viewBox="0 0 80 80" aria-hidden="true">
      <defs><filter id="rough-${char.codePointAt(0)}"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="3.2"/></filter></defs>
      <g filter="url(#rough-${char.codePointAt(0)})">
        <rect x="6" y="6" width="68" height="68" rx="10" class="seal-bg"/>
        <rect x="11.5" y="11.5" width="57" height="57" rx="6" class="seal-line"/>
        <text x="40" y="54" text-anchor="middle" class="seal-text">${char}</text>
      </g>
    </svg>`;
  }

  /* ---------- the ladder: five steps with counts ---------- */
  const STEP_ICONS = ['seed', 'eye', 'ear', 'bulb', 'brush'];
  function ladder(counts, names) {
    const W = 340, n = 5, sw = W / n, base = 150;
    let steps = '';
    for (let i = 0; i < n; i++) {
      const h = 40 + i * 24;
      const x = i * sw, y = base - h;
      steps += `<g class="lad-step s${i}">
        <path class="lad-block" d="M${x + 3} ${base}V${y + 6}c0-2.4 1.6-4 4-4h${sw - 8}c2.4 0 4 1.6 4 4V${base}z"/>
        <text class="lad-count" x="${x + sw / 2}" y="${y + 29}" text-anchor="middle">${counts[i]}</text>
        <text class="lad-name" x="${x + sw / 2}" y="${base + 18}" text-anchor="middle">${names[i]}</text>
      </g>`;
    }
    // Bubu sits on the highest step that has words
    let top = 0;
    counts.forEach((c, i) => { if (c > 0) top = i; });
    const bw = 44, bx = top * sw + sw / 2 - bw / 2, by = base - (40 + top * 24) - bw * 112 / 120 + 3;
    const art = bubu(counts.some(c => c) ? 'happy' : 'sleep', 'lad-bubu')
      .replace('<svg ', `<svg x="${bx}" y="${by}" width="${bw}" height="${bw * 112 / 120}" `);
    return `<svg class="ladder-art" viewBox="0 ${base - 40 - 4 * 24 - 50} ${W} ${4 * 24 + 40 + 50 + 26}" role="img" aria-label="${names.map((nm, i) => `${nm}: ${counts[i]}`).join(', ')}">
      <path class="lad-ground" d="M0 ${base + 1}h${W}"/>
      ${steps}${art}
    </svg>`;
  }

  /* ---------- tone contour (for the tone exercise) ---------- */
  function toneShape(t) {
    const d = { 1: 'M4 6h16', 2: 'M4 18L20 5', 3: 'M4 9c3 7 6 9 8 9s4-3 8-12', 4: 'M4 5l16 13', 5: 'M10 12h.1' }[t];
    return `<svg class="tone-shape t${t}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="${t === 5 ? 5 : 2.6}" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
  }

  /* ---------- decorative squiggles ---------- */
  const squiggle = `<svg class="squiggle" viewBox="0 0 160 28" aria-hidden="true">
    <path class="sq-stem" d="M8 16C40 8 70 22 80 15s36-12 72-2" fill="none"/>
    ${[[26, 12, -30], [44, 13, 30], [104, 10, -30], [122, 9, 25], [140, 12, -20]].map(([x, y, a]) =>
      `<path class="sq-leaf" d="M0 0c4-5 11-6 15-1-4 5-11 5-15 1z" transform="translate(${x} ${y}) rotate(${a})"/>`).join('')}
    <g transform="translate(80 14)">${[0, 72, 144, 216, 288].map(a => `<ellipse class="sq-pet" cx="0" cy="-4.6" rx="3.6" ry="4.4" transform="rotate(${a})"/>`).join('')}<circle class="sq-heart" r="2"/></g>
  </svg>`;

  /* ---------- peony: layered ruffled petals with sage leaves ---------- */
  function peony(cls = '', seed = 1) {
    const petal = 'M0 0C-15-7-21-29-10-38c4-3 7 2 10-2 3 4 6-1 10 2 11 9 5 31-10 38z';
    const ring = (n, scale, rot, klass) => Array.from({ length: n }, (_, i) =>
      `<path class="${klass}" d="${petal}" transform="rotate(${rot + (360 / n) * i + ((i * 37 * seed) % 9) - 4}) scale(${(scale * (0.92 + ((i * 13 * seed) % 9) / 60)).toFixed(2)})"/>`).join('');
    return `<svg class="peony ${cls}" viewBox="-70 -70 140 140" aria-hidden="true">
      <g class="pe-leaves">
        <path d="M-6 30C-30 40-52 34-62 18c18-6 40-4 56 12z"/><path class="pe-vein" d="M-58 19c16 2 34 6 52 11"/>
        <path d="M14 26c18 18 38 22 52 12-10-16-30-22-52-12z"/><path class="pe-vein" d="M62 37C46 34 30 31 16 27"/>
        <path d="M-20-24c-20-14-42-14-54 0 16 10 36 12 54 0z"/><path class="pe-vein" d="M-70-23c16 0 32 0 50-1"/>
      </g>
      <g class="pe-outer">${ring(6, 1.25, 10, 'pe-p1')}</g>
      <g class="pe-mid">${ring(5, 0.92, 40, 'pe-p2')}</g>
      <g class="pe-in">${ring(5, 0.6, 5, 'pe-p3')}</g>
      <path class="pe-heart" d="M-7 1c-3-6 2-11 7-10 5-1 10 4 7 10-2 5-12 5-14 0z"/>
      <path class="pe-curl" d="M-9-4c2-5 6-5 8-2M2-6c3-3 7-1 7 2M-4 3c2 2 6 2 8 0" fill="none"/>
    </svg>`;
  }

  /* ---------- little plum blossom ---------- */
  function blossom(cls = '') {
    return `<svg class="blossom ${cls}" viewBox="-12 -12 24 24" aria-hidden="true">${[0, 72, 144, 216, 288].map(a =>
      `<ellipse cx="0" cy="-6" rx="4.6" ry="5.6" transform="rotate(${a})"/>`).join('')}<circle r="2.6" class="bl-heart"/></svg>`;
  }

  /* ---------- dappled leaf shadows for the background (komorebi) ---------- */
  function leafShadow() {
    let rnd = 7;
    const r = () => ((rnd = (rnd * 9301 + 49297) % 233280) / 233280);
    const branch = (x0, y0, x1, y1, n, size) => {
      let out = `<path d="M${x0} ${y0}Q${(x0 + x1) / 2 + 60} ${(y0 + y1) / 2 - 40} ${x1} ${y1}" stroke-width="${size / 7}" fill="none" stroke="currentColor"/>`;
      for (let i = 1; i <= n; i++) {
        const t = i / (n + 1);
        const x = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * ((x0 + x1) / 2 + 60) + t * t * x1;
        const y = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * ((y0 + y1) / 2 - 40) + t * t * y1;
        const side = i % 2 ? 1 : -1;
        const ang = Math.atan2(y1 - y0, x1 - x0) * 180 / Math.PI + side * (40 + r() * 30);
        const L = size * (0.75 + r() * 0.5);
        out += `<path d="M0 0C${L * 0.3} ${-L * 0.32} ${L * 0.8} ${-L * 0.3} ${L} 0C${L * 0.8} ${L * 0.3} ${L * 0.3} ${L * 0.32} 0 0z" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${ang.toFixed(1)})"/>`;
      }
      return out;
    };
    return `<svg viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMid slice" fill="currentColor">
      <g class="ks-a">${branch(1080, -60, 560, 420, 16, 70)}${branch(940, 120, 700, 620, 10, 56)}</g>
      <g class="ks-b">${branch(-80, 640, 380, 1080, 13, 64)}${branch(-60, 380, 220, 700, 8, 50)}</g>
    </svg>`;
  }

  /* ---------- petals drifting down (celebration) ---------- */
  function petals(n = 14) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const box = document.createElement('div');
    box.className = 'petal-rain';
    box.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < n; i++) {
      const el = document.createElement('i');
      const size = 10 + Math.random() * 12;
      el.style.cssText = `left:${Math.random() * 100}%;width:${size}px;height:${size * 1.15}px;animation-delay:${Math.random() * 0.9}s;animation-duration:${2.6 + Math.random() * 1.8}s;--dx:${(Math.random() - 0.5) * 160}px;--rot:${(Math.random() - 0.5) * 720}deg`;
      el.className = ['pt-a', 'pt-b', 'pt-c'][i % 3];
      box.append(el);
    }
    document.body.append(box);
    setTimeout(() => box.remove(), 5200);
  }

  return { P, icon, bubu, plant, seal, ladder, toneShape, squiggle, peony, blossom, leafShadow, petals, STEP_ICONS };
})();

if (typeof module !== "undefined") module.exports = Art;
