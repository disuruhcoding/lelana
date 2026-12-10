/* =========================================================
   LELANA — Ilustrasi pemandangan berlapis (SVG prosedural)
   Setiap destinasi digambar menjadi 4–5 lapisan dengan "kedalaman"
   berbeda. Saat kartu dimiringkan, lapisan bergerak dengan kecepatan
   berbeda sehingga muncul efek 3D (parallax).
   ========================================================= */
(function () {
  const W = 400, H = 620;   // area gambar; yang terlihat diatur oleh viewBox (VB)
  const VB = "0 70 400 500";

  const PAL = {
    dawn:   { sky: ["#f1b39c", "#fde6c8"], sun: "#fff4e0", far: "#dba39b", mid: "#a06f7a", near: "#3f2e45", water: ["#ecbfa9", "#7d6b8c"], sand: "#f3d6b8" },
    day:    { sky: ["#79c2d3", "#e8f3e9"], sun: "#fffbea", far: "#a3cdc1", mid: "#3f8f7f", near: "#15443b", water: ["#46b8b8", "#0d5866"], sand: "#f2e2bd" },
    sunset: { sky: ["#ee8546", "#fbd48f"], sun: "#fff2c7", far: "#dc7a4e", mid: "#9e3f35", near: "#3a1b20", water: ["#f2a660", "#7a3030"], sand: "#f0c48e" },
    dusk:   { sky: ["#4a3f73", "#eaa38b"], sun: "#ffd9b2", far: "#917199", mid: "#4f4069", near: "#1e1a33", water: ["#aa819b", "#2c2747"], sand: "#d9b3a3" },
    mist:   { sky: ["#c4d4cc", "#f0f1e7"], sun: "#ffffff", far: "#b6c6bc", mid: "#7f9a8c", near: "#2b4a3e", water: ["#a3c4b9", "#4c7266"], sand: "#e6dcc2" },
    night:  { sky: ["#0d1730", "#2e3e68"], sun: "#eef2ff", far: "#2c3a5e", mid: "#1b2442", near: "#0a0f21", water: ["#29a3b8", "#0b2d3c"], sand: "#3a3f55" }
  };

  // Angka acak yang selalu sama untuk seed yang sama
  function rng(seed) {
    let h = 2166136261;
    for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    return () => { h += 0x6d2b79f5; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  // Punggung bukit halus
  function ridge(r, base, amp, n, bottom = H) {
    const pts = [];
    for (let i = 0; i <= n; i++) pts.push([(-20 + (W + 40) * i / n), base - r() * amp]);
    let d = `M-20,${bottom} L${pts[0][0]},${pts[0][1]}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const [x1, y1] = pts[i], [x2, y2] = pts[i + 1];
      d += ` Q${x1 + (x2 - x1) * .5},${(y1 < y2 ? y1 : y2) - amp * .15} ${(x1 + x2) / 2},${(y1 + y2) / 2}`;
    }
    const last = pts[pts.length - 1];
    return d + ` L${last[0]},${last[1]} L${W + 20},${bottom} Z`;
  }

  const svg = (inner, defs = "") =>
    `<svg viewBox="${VB}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${defs ? `<defs>${defs}</defs>` : ""}${inner}</svg>`;
  const grad = (id, a, b, vertical = true) =>
    `<linearGradient id="${id}" x1="0" y1="0" x2="${vertical ? 0 : 1}" y2="${vertical ? 1 : 0}"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;

  function water(id, p, y, waves = true) {
    let s = `<rect x="-20" y="${y}" width="${W + 40}" height="${H - y + 20}" fill="url(#${id}w)"/>`;
    if (waves) for (let i = 0; i < 9; i++) {
      const yy = y + 12 + i * i * 2.4, x = (i * 67) % 300;
      s += `<path d="M${x},${yy} h${40 + i * 6}" stroke="#fff" stroke-opacity="${.35 - i * .03}" stroke-width="${1 + i * .25}" stroke-linecap="round"/>`;
    }
    return s;
  }
  const palm = (x, y, s, c) => `<g transform="translate(${x},${y}) scale(${s})" fill="${c}">
      <path d="M0,0 C4,-40 10,-80 22,-120 l5,1 C16,-80 10,-40 6,0Z"/>
      <path d="M24,-120 c-30,-8 -50,4 -62,20 c18,-10 38,-14 62,-16z"/><path d="M24,-120 c30,-10 52,0 64,18 c-20,-10 -40,-12 -62,-14z"/>
      <path d="M24,-121 c-8,-24 -30,-34 -50,-30 c20,4 36,14 48,32z"/><path d="M24,-121 c12,-22 34,-28 52,-22 c-20,2 -36,10 -50,24z"/>
      <path d="M24,-119 c-20,4 -34,24 -36,44 c8,-18 20,-32 38,-42z"/><path d="M25,-119 c22,6 32,26 32,46 c-6,-18 -18,-32 -34,-44z"/></g>`;
  const tree = (x, y, s, c) => `<path d="M${x},${y} l${-9 * s},0 l${9 * s},${-34 * s} l${9 * s},${34 * s}z" fill="${c}"/>`;

  /* ---------- Motif: lapisan mid & near untuk tiap jenis tempat ---------- */
  const MOTIF = {
    karst(p, r) {
      const wy = 340; let mid = "", refl = "";
      [[70, 90, 120], [170, 60, 80], [250, 110, 150], [345, 80, 105], [120, 40, 50]].forEach(([x, w, h]) => {
        const path = `M${x - w / 2},${wy} C${x - w / 2 - 6},${wy - h * .5} ${x - w * .75},${wy - h} ${x},${wy - h} C${x + w * .75},${wy - h} ${x + w / 2 + 6},${wy - h * .5} ${x + w / 2},${wy} Z`;
        mid += `<path d="${path}" fill="${p.mid}"/><path d="${path}" fill="${p.near}" opacity=".18" transform="translate(${w * .1},0)"/>`;
        refl += `<path d="${path}" fill="${p.mid}" opacity=".22" transform="translate(0,${wy * 2}) scale(1,-1)"/>`;
      });
      return { mid: mid, near: water("k", p, wy) + refl + `<path d="M150,420 l60,0 l-8,10 l-46,0z" fill="${p.near}"/><path d="M178,420 v-26 l14,22z" fill="#fff" opacity=".85"/>` };
    },
    bay(p, r) {
      return {
        mid: `<rect x="-20" y="300" width="440" height="320" fill="url(#kw)"/><path d="M-20,330 C40,280 110,300 150,330 C190,355 230,300 300,290 C350,284 390,310 420,300 L420,620 L-20,620Z" fill="${p.mid}"/>
              <path d="M150,331 C175,346 205,340 222,322" stroke="${p.sand}" stroke-width="7" fill="none" stroke-linecap="round"/>`,
        near: `<path d="M-20,620 L-20,380 C60,350 120,390 190,420 C250,446 330,430 420,470 L420,620Z" fill="${p.near}"/>
               <path d="M40,372 C90,380 140,410 190,430" stroke="${p.sand}" stroke-width="2" stroke-dasharray="4 6" fill="none"/>`
      };
    },
    cliff(p, r) {
      return {
        mid: water("k", p, 320),
        near: `<path d="M420,140 C360,150 330,180 320,230 C312,270 290,300 250,322 C210,345 190,370 196,400 C202,440 250,470 240,620 L420,620Z" fill="${p.near}"/>
               
               <path d="M60,470 C110,440 170,450 196,470" stroke="${p.sand}" stroke-width="14" fill="none" stroke-linecap="round"/>`
      };
    },
    beach(p, r) {
      return {
        mid: water("k", p, 320) + `<path d="M260,318 q30,-30 70,-6 q20,-14 40,6z" fill="${p.far}"/>`,
        near: `<path d="M-20,620 L-20,420 C100,400 260,410 420,440 L420,620Z" fill="${p.sand}"/>
               <path d="M-20,420 C100,400 260,410 420,440" stroke="#fff" stroke-width="3" opacity=".6" fill="none"/>` +
              palm(40, 450, 1.3, p.near) + palm(330, 470, 1.6, p.near) + palm(370, 470, 1.1, p.near)
      };
    },
    boulders(p, r) {
      const rock = (x, y, rx, ry, c) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}"/><ellipse cx="${x - rx * .25}" cy="${y - ry * .35}" rx="${rx * .55}" ry="${ry * .4}" fill="#fff" opacity=".18"/>`;
      return {
        mid: water("k", p, 300) + rock(300, 318, 70, 50, "#b9a08b") + rock(360, 330, 50, 34, "#a88b78") + `<path d="M330,270 v-40 h6 v40z" fill="#fff"/><path d="M328,232 h10 l-5,-10z" fill="${p.mid}"/>`,
        near: `<path d="M-20,620 L-20,450 C120,430 260,440 420,470 L420,620Z" fill="${p.sand}"/>` + rock(70, 430, 100, 75, "#8f7563") + rock(150, 460, 70, 48, "#a3887a") + rock(10, 470, 60, 40, "#7a6253")
      };
    },
    island(p, r) {
      return {
        mid: `<path d="M120,320 C170,300 210,190 250,190 C290,190 330,300 380,320Z" fill="${p.mid}"/><path d="M226,200 C240,186 262,186 274,200 C262,196 240,196 226,200Z" fill="#fff" opacity=".4"/>`,
        near: water("k", p, 320) + `<path d="M40,410 l70,0 l-10,12 l-52,0z" fill="${p.near}"/><path d="M60,410 v-30 l18,28z" fill="#fff" opacity=".85"/>`
      };
    },
    stilts(p, r) {
      let huts = "";
      [[120, 280], [200, 270], [280, 285]].forEach(([x, y]) => {
        huts += `<rect x="${x - 26}" y="${y}" width="52" height="28" fill="${p.mid}"/><path d="M${x - 34},${y + 2} L${x},${y - 26} L${x + 34},${y + 2}Z" fill="${p.near}"/>`;
        for (let i = -20; i <= 20; i += 10) huts += `<rect x="${x + i}" y="${y + 28}" width="3" height="30" fill="${p.near}"/>`;
      });
      return {
        mid: water("k", p, 320) + huts + `<rect x="-20" y="330" width="440" height="4" fill="${p.near}"/>`,
        near: `<path d="M180,620 L210,334 L222,334 L260,620Z" fill="${p.near}" opacity=".85"/>
               <ellipse cx="110" cy="440" rx="22" ry="14" fill="${p.near}" opacity=".5"/><ellipse cx="96" cy="436" rx="7" ry="5" fill="${p.near}" opacity=".5"/>`
      };
    },
    reef(p, r) {
      let rays = "", coral = "", fish = "";
      for (let i = 0; i < 5; i++) rays += `<path d="M${60 + i * 80},120 L${20 + i * 90},620 L${70 + i * 90},620Z" fill="#fff" opacity=".07"/>`;
      const cols = ["#ff8a6b", "#ffc15e", "#f26d9c", "#ffe3a3"];
      for (let i = 0; i < 9; i++) {
        const x = 20 + i * 45 + r() * 20, h = 110 + r() * 90, c = cols[i % 4];
        coral += i % 2 ? `<path d="M${x},620 C${x - 30},${620 - h} ${x + 30},${620 - h} ${x},620Z" fill="${c}"/>` :
          `<path d="M${x},620 v-${h} M${x},${620 - h * .5} l-18,-22 M${x},${620 - h * .7} l16,-20" stroke="${c}" stroke-width="7" stroke-linecap="round"/>`;
      }
      for (let i = 0; i < 7; i++) {
        const x = 60 + r() * 300, y = 200 + r() * 180, s = .6 + r() * .8, c = cols[(i + 1) % 4];
        fish += `<g transform="translate(${x},${y}) scale(${s})" fill="${c}"><ellipse rx="16" ry="8"/><path d="M14,0 l14,-9 v18z"/><circle cx="-8" cy="-2" r="2" fill="#123"/></g>`;
      }
      return {
        mid: `<rect x="-20" y="120" width="440" height="420" fill="url(#kw)"/>${rays}<path d="M-20,120 Q100,112 200,120 T420,120" stroke="#fff" stroke-width="3" opacity=".6" fill="none"/>` + fish,
        near: `<path d="M-20,620 L-20,470 C80,450 300,455 420,480 L420,620Z" fill="${p.sand}"/>` + coral
      };
    },
    volcano(p, r) {
      return {
        mid: `<path d="M60,330 L170,200 C185,190 225,190 240,200 L350,330Z" fill="${p.mid}"/>
              <path d="M170,200 C190,212 220,212 240,200" stroke="${p.near}" stroke-width="5" fill="none"/>
              <g class="smoke"><ellipse cx="205" cy="170" rx="30" ry="18" fill="#fff" opacity=".55"/><ellipse cx="225" cy="140" rx="40" ry="22" fill="#fff" opacity=".4"/><ellipse cx="250" cy="105" rx="50" ry="26" fill="#fff" opacity=".25"/></g>
              <path d="M150,330 L190,236 C150,280 120,300 150,330Z" fill="#000" opacity=".12"/>
              <rect x="-20" y="325" width="440" height="320" fill="${p.sand}" opacity=".9"/>
              <path d="M-20,350 C100,340 300,345 420,360" stroke="#fff" opacity=".4" stroke-width="16" fill="none"/>`,
        near: `<path d="M-20,620 L-20,380 C60,370 100,400 160,420 C220,440 280,410 420,430 L420,620Z" fill="${p.near}"/>` +
              tree(30, 382, 1, p.near) + tree(50, 388, 1.3, p.near) + tree(390, 432, 1.4, p.near)
      };
    },
    blueflame(p, r) {
      return {
        mid: `<path d="M-20,620 L-20,260 C80,240 120,300 200,300 C280,300 330,230 420,250 L420,620Z" fill="${p.mid}"/>
              <ellipse cx="210" cy="345" rx="150" ry="30" fill="${p.water[0]}" opacity=".9"/>
              <g class="flame"><path d="M110,330 C100,300 120,290 116,262 C134,286 140,300 128,330Z" fill="#5fd3ff"/><path d="M114,330 C110,312 120,304 118,290 C128,304 130,314 124,330Z" fill="#d8f6ff"/>
              <path d="M300,320 C292,296 306,288 302,268 C318,290 320,300 312,320Z" fill="#5fd3ff" opacity=".9"/></g>
              <ellipse cx="120" cy="330" rx="40" ry="10" fill="#5fd3ff" opacity=".25"/>`,
        near: `<path d="M-20,620 L-20,400 C80,380 140,430 220,440 C300,450 360,410 420,420 L420,620Z" fill="${p.near}"/>
               <circle cx="150" cy="430" r="3" fill="#ffe8a3"/><circle cx="180" cy="436" r="3" fill="#ffe8a3"/><circle cx="210" cy="440" r="3" fill="#ffe8a3"/>`
      };
    },
    lake(p, r, d) {
      const lc = d.lake || p.water[0];
      let house = "";
      if (d.rumah) house = `<g transform="translate(300,428)" fill="${p.near}"><rect x="-30" y="-10" width="60" height="34"/><path d="M-50,-4 C-30,-24 -24,-60 -40,-74 C-10,-50 10,-50 40,-74 C24,-60 30,-24 50,-4Z"/><rect x="-26" y="24" width="4" height="22"/><rect x="22" y="24" width="4" height="22"/></g>`;
      return {
        mid: `<rect x="-20" y="320" width="440" height="320" fill="${lc}"/>
              <path d="M-20,320 h440" stroke="#fff" opacity=".5" stroke-width="2"/>
              <rect x="-20" y="320" width="440" height="60" fill="${p.mid}" opacity=".25"/>
              <path d="M40,350 h80 M210,370 h110 M120,395 h60" stroke="#fff" opacity=".45" stroke-width="2" stroke-linecap="round"/>`,
        near: `<path d="M-20,620 L-20,410 C60,400 120,430 200,450 C280,470 340,440 420,450 L420,620Z" fill="${p.near}"/>` +
              tree(20, 412, 1.6, p.near) + tree(48, 414, 2.1, p.near) + tree(80, 420, 1.4, p.near) + house
      };
    },
    tricolor(p, r) {
      return {
        mid: `<path d="M-20,620 L-20,300 C60,270 140,260 200,262 C260,264 340,270 420,300 L420,620Z" fill="${p.mid}"/>
              <ellipse cx="90" cy="320" rx="62" ry="18" fill="#3cc6b5"/><ellipse cx="210" cy="330" rx="56" ry="17" fill="#2f7d5a"/><ellipse cx="325" cy="318" rx="58" ry="17" fill="#3b2c2e"/>
              <ellipse cx="80" cy="314" rx="30" ry="4" fill="#fff" opacity=".35"/>`,
        near: `<path d="M-20,620 L-20,400 C60,380 160,420 240,410 C320,400 360,380 420,390 L420,620Z" fill="${p.near}"/>
               <path d="M250,410 l16,-30 h4 l-4,30z" fill="${p.near}"/><path d="M262,382 h20 v-10 h-20z" fill="${p.near}"/>`
      };
    },
    river(p, r) {
      let trees = "";
      for (let i = 0; i < 14; i++) {
        const x = (i * 33) % 440 - 10, y = 300 + (i % 3) * 8, s = 18 + r() * 16;
        trees += `<circle cx="${x}" cy="${y}" r="${s}" fill="${i % 2 ? p.mid : p.near}"/>`;
      }
      return {
        mid: trees + `<rect x="-20" y="310" width="440" height="40" fill="${p.mid}"/>`,
        near: `<path d="M-20,620 L-20,340 C100,330 300,336 420,345 L420,620Z" fill="${p.water[0]}"/>
               <path d="M60,380 h150" stroke="#fff" opacity=".4" stroke-width="2"/>
               <g transform="translate(220,400)" fill="${p.near}"><path d="M-80,0 h170 l-14,16 h-146z"/><rect x="-60" y="-26" width="110" height="26"/><path d="M-66,-26 h122 l-8,-10 h-106z"/><rect x="-50" y="-20" width="14" height="10" fill="#ffe3a3"/><rect x="-26" y="-20" width="14" height="10" fill="#ffe3a3"/></g>
               <path d="M-20,620 L-20,450 C40,440 80,460 120,620Z" fill="${p.near}"/>`
      };
    },
    stupa(p, r) {
      let bells = "";
      for (let i = 0; i < 7; i++) bells += `<path d="M${116 + i * 28},258 c0,-14 8,-20 10,-26 c2,6 10,12 10,26z" fill="${p.mid}"/>`;
      return {
        mid: `<g fill="${p.mid}"><rect x="70" y="320" width="260" height="22"/><rect x="88" y="298" width="224" height="22"/><rect x="104" y="278" width="192" height="20"/><rect x="118" y="258" width="164" height="20"/>
              <path d="M180,258 c0,-30 14,-40 20,-52 c6,12 20,22 20,52z"/><rect x="198" y="186" width="4" height="22"/></g>${bells}
              <g fill="#000" opacity=".1"><rect x="70" y="336" width="260" height="6"/><rect x="88" y="314" width="224" height="6"/></g>`,
        near: `<rect x="-20" y="330" width="440" height="30" fill="#fff" opacity=".35"/>
               <path d="M-20,620 L-20,380 C80,370 160,400 220,410 C300,422 360,396 420,400 L420,620Z" fill="${p.near}"/>` +
               palm(20, 420, 1, p.near) + palm(350, 440, 1.2, p.near)
      };
    },
    meru(p, r) {
      const spire = (x, b, h, w) => `<path d="M${x - w},${b} L${x - w * .8},${b - h * .4} L${x - w * .55},${b - h * .45} L${x - w * .45},${b - h * .7} L${x - w * .2},${b - h * .75} L${x},${b - h} L${x + w * .2},${b - h * .75} L${x + w * .45},${b - h * .7} L${x + w * .55},${b - h * .45} L${x + w * .8},${b - h * .4} L${x + w},${b}Z" fill="${p.mid}"/>`;
      return {
        mid: spire(200, 340, 200, 48) + spire(110, 340, 130, 34) + spire(290, 340, 130, 34) + spire(50, 340, 70, 20) + spire(350, 340, 70, 20) + `<rect x="-20" y="336" width="440" height="20" fill="${p.mid}"/>`,
        near: `<path d="M-20,620 L-20,400 C100,380 300,390 420,410 L420,620Z" fill="${p.near}"/>` + palm(0, 430, 1.3, p.near) + palm(370, 440, 1, p.near)
      };
    },
    terraces(p, r) {
      let t = "";
      for (let i = 0; i < 8; i++) {
        const y = 280 + i * 30;
        t += `<path d="M-20,${y + 40} C80,${y - 10} 160,${y + 20} 240,${y} C320,${y - 20} 380,${y + 10} 420,${y}" stroke="${i % 2 ? p.mid : p.far}" stroke-width="34" fill="none"/>
              <path d="M-20,${y + 23} C80,${y - 27} 160,${y + 3} 240,${y - 17} C320,${y - 37} 380,${y - 7} 420,${y - 17}" stroke="#fff" stroke-opacity=".35" stroke-width="2" fill="none"/>`;
      }
      return { mid: t, near: palm(40, 620, 1.6, p.near) + palm(340, 620, 1.9, p.near) };
    },
    tongkonan(p, r) {
      return {
        mid: `<rect x="-20" y="330" width="440" height="320" fill="${p.far}"/><path d="M-20,360 h440 M-20,390 h440" stroke="#fff" opacity=".3"/>`,
        near: `<g transform="translate(200,420)">
               <path d="M-150,-60 C-110,-80 -70,-74 0,-74 C70,-74 110,-80 150,-60 C120,-110 90,-150 60,-170 C30,-140 10,-130 0,-130 C-10,-130 -30,-140 -60,-170 C-90,-150 -120,-110 -150,-60Z" fill="${p.near}"/>
               <rect x="-70" y="-74" width="140" height="56" fill="#7a2f22"/><path d="M-70,-60 h140 M-70,-46 h140 M-70,-32 h140" stroke="#e8b04a" stroke-width="3"/>
               <rect x="-64" y="-18" width="8" height="60" fill="${p.near}"/><rect x="56" y="-18" width="8" height="60" fill="${p.near}"/><rect x="-4" y="-18" width="8" height="60" fill="${p.near}"/></g>
               <path d="M-20,620 L-20,460 h440 v60z" fill="${p.near}"/>`
      };
    },
    tower(p, r) {
      return {
        mid: `<path d="M-20,620 L-20,300 L60,290 L90,350 L300,350 L340,286 L420,300 L420,620Z" fill="${p.far}"/>
              <g transform="translate(200,0)" fill="${p.mid}"><rect x="-26" y="190" width="52" height="320"/><rect x="-32" y="180" width="64" height="16"/>
              <path d="M-36,182 C-30,160 -40,140 -50,128 C-20,140 -10,140 0,130 C10,140 20,140 50,128 C40,140 30,160 36,182Z"/>
              <circle cy="222" r="15" fill="#fff6dc"/><path d="M0,222 v-9 M0,222 h7" stroke="${p.near}" stroke-width="2"/></g>`,
        near: `<path d="M-20,620 L-20,410 h60 l30,-20 l30,20 h80 v-12 h40 v12 h100 l30,-20 l30,20 h60 v110z" fill="${p.near}"/>
               <path d="M60,410 C50,395 40,388 30,380 C50,386 60,388 70,390 C80,388 90,386 110,380 C100,388 90,395 80,410z" fill="${p.near}"/>`
      };
    },
    dome(p, r) {
      return {
        mid: `<g fill="${p.mid}"><rect x="-20" y="300" width="110" height="120"/><rect x="310" y="290" width="130" height="130"/><path d="M-20,300 l55,-26 l55,26z"/></g>
              <g fill="${p.mid}" opacity=".6">${[0, 1, 2, 3].map(i => `<rect x="${330 + i * 22}" y="310" width="10" height="20" fill="#fff"/>`).join("")}</g>`,
        near: `<g fill="${p.near}" transform="translate(200,0)"><rect x="-90" y="320" width="180" height="120"/><path d="M-62,320 C-62,250 62,250 62,320Z"/><rect x="-6" y="236" width="12" height="20"/><circle cy="232" r="7"/>
               <rect x="-110" y="270" width="26" height="50"/><rect x="84" y="270" width="26" height="50"/><path d="M-112,270 l15,-20 l15,20z M82,270 l15,-20 l15,20z"/>
               ${[-60, -30, 0, 30, 60].map(x => `<rect x="${x - 6}" y="340" width="12" height="34" fill="#ffd79b" opacity=".85"/>`).join("")}</g>
               <path d="M-20,440 h440 v80 h-440z" fill="${p.near}"/><path d="M40,440 v-80 M40,360 h12" stroke="${p.near}" stroke-width="4"/><circle cx="54" cy="364" r="6" fill="#ffd79b"/>`
      };
    }
  };

  /** Kembalikan array lapisan { depth, html } untuk satu destinasi */
  function layers(d) {
    const p = PAL[d.pal] || PAL.day, r = rng(d.id), id = "k";
    const m = (MOTIF[d.motif] || MOTIF.beach)(p, r, d);
    const night = d.pal === "night";
    const sunX = 90 + r() * 220, sunY = 110 + r() * 60;
    let stars = "";
    if (night) for (let i = 0; i < 60; i++) stars += `<circle cx="${r() * W}" cy="${r() * 260}" r="${r() * 1.4 + .3}" fill="#fff" opacity="${.4 + r() * .6}"/>`;
    const defs = grad(id + "s", p.sky[0], p.sky[1]) + grad(id + "w", p.water[0], p.water[1]) +
      `<radialGradient id="${id}g"><stop offset="0" stop-color="${p.sun}" stop-opacity=".9"/><stop offset="1" stop-color="${p.sun}" stop-opacity="0"/></radialGradient>`;
    const clouds = night ? "" : `<g class="clouds" fill="#fff" opacity=".55"><ellipse cx="${60 + r() * 100}" cy="${70 + r() * 40}" rx="46" ry="10"/><ellipse cx="${250 + r() * 100}" cy="${50 + r() * 50}" rx="60" ry="12"/></g>`;
    return [
      { depth: 0, html: svg(`<rect width="${W}" height="${H}" fill="url(#${id}s)"/>${stars}<circle cx="${sunX}" cy="${sunY}" r="90" fill="url(#${id}g)"/><circle cx="${sunX}" cy="${sunY}" r="${night ? 18 : 30}" fill="${p.sun}"/>`, defs) },
      { depth: .25, html: svg(clouds + `<path d="${ridge(r, 280, 70, 5)}" fill="${p.far}" opacity=".85"/>`) },
      { depth: .55, html: svg(m.mid, defs) },
      { depth: 1, html: svg(m.near, defs) }
    ];
  }

  /** Foto asli destinasi (lihat foto.js). Jika gagal dimuat, ilustrasi tetap tampil. */
  function fotoLayer(d) {
    const f = (window.FOTO || {})[d.id];
    if (!f) return "";
    return `<div class="layer photo" style="--depth:.3;z-index:5"><img src="${f.src}" alt="Foto ${d.nama}" loading="lazy" decoding="async"
      onload="this.parentNode.classList.add('ready')" onerror="this.parentNode.remove()"></div>`;
  }

  /** Bangun elemen pemandangan berlapis di dalam `el` */
  function render(el, d) {
    el.classList.add("scene");
    el.innerHTML = layers(d).map((l, i) =>
      `<div class="layer" style="--depth:${l.depth};z-index:${i}">${l.html.replace(/id="k(\w)"/g, `id="${d.id}-$1"`).replace(/url\(#k(\w)\)/g, `url(#${d.id}-$1)`)}</div>`).join("") +
      fotoLayer(d) + `<div class="glare"></div>`;
    return el;
  }

  window.LelanaArt = { render, PAL };
})();
