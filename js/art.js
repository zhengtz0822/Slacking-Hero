/* ============================================================
   摸鱼勇者 · 像素美术
   所有角色 / 怪物 / 场景均由代码逐像素绘制
   ============================================================ */

(function () {
  "use strict";

  const D = window.MOYU_DATA;
  const OUT = "#0e0d16";
  const OUT2 = "#191725";
  const SKIN = "#ffd7bb";
  const SKIN2 = "#eeb298";
  const SKIN3 = "#d68d7d";
  const WHITE = "#fbf3df";
  const EYE_DARK = "#2a2130";
  const BLUSH = "#ff9c9c";

  const cache = new Map();

  /* ---------------- low-level helpers ---------------- */

  function make(w, h) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const x = c.getContext("2d");
    x.imageSmoothingEnabled = false;
    return c;
  }

  function R(x, px, py, w, h, col) {
    x.fillStyle = col;
    x.fillRect(px | 0, py | 0, w | 0, h | 0);
  }

  function P(x, pts, col) {
    x.fillStyle = col;
    x.beginPath();
    x.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) x.lineTo(pts[i][0], pts[i][1]);
    x.closePath();
    x.fill();
  }

  function circle(x, cx, cy, r, col) {
    x.fillStyle = col;
    const rr = Math.max(0, Math.floor(r));
    for (let y = -rr; y <= rr; y++) {
      const w = Math.floor(Math.sqrt(rr * rr - y * y));
      if (w >= 0) x.fillRect((cx - w) | 0, (cy + y) | 0, w * 2 + 1, 1);
    }
  }

  function ring(x, cx, cy, r, col) {
    x.fillStyle = col;
    const rr = Math.max(0, Math.floor(r));
    for (let y = -rr; y <= rr; y++) {
      const w = Math.floor(Math.sqrt(rr * rr - y * y));
      if (w < 0) continue;
      x.fillRect((cx - w) | 0, (cy + y) | 0, 1, 1);
      x.fillRect((cx + w) | 0, (cy + y) | 0, 1, 1);
      if (Math.abs(y) === rr) x.fillRect((cx - w) | 0, (cy + y) | 0, w * 2 + 1, 1);
    }
  }

  function dither(x, px, py, w, h, col, step) {
    x.fillStyle = col;
    const s = step || 2;
    for (let yy = 0; yy < h; yy++) {
      for (let xx = (yy % s); xx < w; xx += s) {
        x.fillRect((px + xx) | 0, (py + yy) | 0, 1, 1);
      }
    }
  }

  function seedRand(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function withAlpha(hex, a) {
    const h = hex.replace("#", "");
    const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  }

  /* ---------------- shared face pieces ---------------- */

  function faceShape(x) {
    P(x, [[22, 24], [24, 20], [30, 17], [50, 17], [57, 21], [58, 32], [57, 45], [53, 54], [46, 59], [34, 59], [27, 54], [23, 45]], OUT);
    P(x, [[25, 25], [27, 21], [32, 19], [48, 19], [54, 22], [55, 32], [54, 44], [50, 51], [45, 56], [35, 56], [29, 51], [26, 44]], SKIN);
    // cheek shading - keep the middle of the face clean
    P(x, [[52, 30], [56, 35], [55, 44], [51, 51], [46, 56], [41, 56], [48, 51], [52, 44], [53, 34]], SKIN2);
    dither(x, 28, 52, 5, 4, withAlpha(SKIN2, 0.55), 2);
    dither(x, 49, 52, 5, 4, withAlpha(SKIN2, 0.45), 2);
    R(x, 36, 57, 9, 1, withAlpha(SKIN3, 0.55));
    // ears
    R(x, 19, 36, 5, 11, OUT);
    R(x, 20, 37, 4, 9, SKIN2);
    R(x, 21, 40, 2, 4, SKIN3);
    R(x, 56, 36, 5, 11, OUT);
    R(x, 56, 37, 4, 9, SKIN2);
    R(x, 57, 40, 2, 4, SKIN3);
  }

  function eye(x, ex, ey, opts) {
    const o = opts || {};
    const w = o.w || 7;
    const h = o.h || 8;
    const iris = o.iris || "#f0b24a";
    const irisDark = o.irisDark || "#8d5a1c";
    R(x, ex - 1, ey - 1, w + 2, h + 2, OUT);
    R(x, ex, ey, w, h, WHITE);
    const ix = ex + Math.floor(w / 2) - 2;
    const iy = ey + (o.lid ? 2 : 1);
    R(x, ix, iy, 4, h - (o.lid ? 3 : 2), irisDark);
    R(x, ix + 1, iy, 2, h - (o.lid ? 3 : 2), iris);
    R(x, ix + 2, iy + 1, 1, 3, EYE_DARK);
    R(x, ix, iy + 1, 1, 2, "#ffffff");
    if (!o.lid) R(x, ix + 3, iy + h - 4, 1, 1, "#ffe9be");
    // upper lash
    R(x, ex - 1, ey - 1, w + 2, o.lid ? 3 : 2, o.lash || OUT);
    R(x, ex - 1, ey + (o.lid ? 2 : 1), 1, 1, o.lash || OUT);
    R(x, ex + w, ey + (o.lid ? 2 : 1), 1, 1, o.lash || OUT);
    // lower lash hint
    if (o.lower) R(x, ex + 1, ey + h, w - 2, 1, withAlpha(OUT, 0.5));
    if (o.tired) {
      R(x, ex, ey + h + 2, w, 1, withAlpha("#8c5a66", 0.7));
      R(x, ex + 1, ey + h + 3, w - 2, 1, withAlpha("#8c5a66", 0.35));
    }
  }

  function brows(x, y, w, col, tilt, gap) {
    R(x, 28, y, w, 1, col);
    R(x, 28, y + 1, 3, 1, withAlpha(col, 0.45));
    R(x, 52 - w, y + (tilt || 0), w, 1, col);
    if (gap) R(x, 49, y + (tilt || 0), 2, 1, withAlpha(col, 0));
  }

  function mouthSmirk(x) {
    R(x, 43, 51, 5, 1, "#7c3e46");
    R(x, 47, 50, 2, 1, "#7c3e46");
    R(x, 42, 53, 5, 1, withAlpha("#c96d70", 0.35));
  }

  function mouthGrin(x) {
    P(x, [[40, 49], [48, 49], [47, 54], [43, 55], [39, 53]], "#6e3039");
    R(x, 41, 50, 5, 1, "#fff6e5");
    R(x, 42, 52, 4, 1, "#d7626a");
    R(x, 38, 48, 2, 1, "#7c3e46");
    R(x, 49, 48, 2, 1, "#7c3e46");
  }

  function mouthFlat(x) {
    R(x, 42, 51, 6, 1, "#6f4148");
    R(x, 47, 50, 1, 1, "#6f4148");
    R(x, 45, 53, 3, 1, withAlpha("#b77777", 0.35));
  }

  function mouthClosedSmile(x) {
    R(x, 40, 50, 2, 1, "#7c3e46");
    R(x, 42, 51, 6, 1, "#7c3e46");
    R(x, 48, 50, 2, 1, "#7c3e46");
    R(x, 42, 53, 5, 1, withAlpha("#d87b80", 0.3));
  }

  function glasses(x, col, thick) {
    const t = thick || 1;
    // left / right lens
    for (let i = 0; i < t; i++) {
      R(x, 25 + i, 33 + i, 13 - i * 2, 1, col);
      R(x, 25 + i, 45 - i, 13 - i * 2, 1, col);
      R(x, 25 + i, 34 + i, 1, 11 - i * 2, col);
      R(x, 37 - i, 34 + i, 1, 11 - i * 2, col);
      R(x, 43 + i, 33 + i, 13 - i * 2, 1, col);
      R(x, 43 + i, 45 - i, 13 - i * 2, 1, col);
      R(x, 43 + i, 34 + i, 1, 11 - i * 2, col);
      R(x, 55 - i, 34 + i, 1, 11 - i * 2, col);
    }
    R(x, 38, 37, 5, 1, col);
    R(x, 22, 35, 3, 1, col);
    R(x, 56, 35, 3, 1, col);
    // glint
    R(x, 47, 36, 3, 1, withAlpha("#ffffff", 0.55));
    R(x, 46, 37, 1, 2, withAlpha("#ffffff", 0.4));
  }

  function bgPortrait(x, ch) {
    const g = x.createLinearGradient(0, 0, 0, 96);
    g.addColorStop(0, "#1c2035");
    g.addColorStop(0.6, "#141725");
    g.addColorStop(1, "#0b0d16");
    R(x, 0, 0, 80, 96, g);
    // corner diagonals
    x.save();
    x.globalAlpha = 0.1;
    x.fillStyle = ch.color;
    for (let i = -96; i < 96; i += 8) {
      P(x, [[i, 0], [i + 4, 0], [i + 4 + 96, 96], [i + 96, 96]], ch.color);
    }
    x.restore();
    // halo
    x.save();
    x.globalAlpha = 0.16;
    circle(x, 40, 37, 29, ch.color);
    x.globalAlpha = 0.35;
    ring(x, 40, 37, 29, ch.color);
    ring(x, 40, 37, 25, withAlpha(ch.color2, 0.35));
    x.restore();
    // halftone dots
    x.save();
    x.globalAlpha = 0.2;
    for (let yy = 4; yy < 96; yy += 6) {
      for (let xx = 4; xx < 80; xx += 6) {
        if ((xx + yy) % 12 === 0) R(x, xx, yy, 1, 1, ch.color);
      }
    }
    x.restore();
    // floor shadow band
    R(x, 0, 88, 80, 8, withAlpha("#05060c", 0.55));
    R(x, 0, 87, 80, 1, withAlpha(ch.color, 0.24));
    // sparkles
    R(x, 9, 14, 1, 5, withAlpha("#fff6d6", 0.65));
    R(x, 7, 16, 5, 1, withAlpha("#fff6d6", 0.65));
    R(x, 67, 24, 1, 3, withAlpha(ch.color, 0.7));
    R(x, 66, 25, 3, 1, withAlpha(ch.color, 0.7));
    R(x, 12, 62, 2, 2, withAlpha(ch.color2, 0.5));
  }

  /* ============================================================
     易公子
     ============================================================ */

  function drawYiPortrait(x, mood) {
    const hair = "#1b3d44";
    const hairHi = "#2f6d69";
    const hairDark = "#10282e";
    const vest = "#1e4a4a";
    const vestDark = "#153838";
    const gold = "#e7bd62";

    // back hair
    P(x, [[18, 55], [16, 34], [19, 19], [29, 9], [47, 7], [58, 11], [63, 23], [64, 42], [61, 55], [55, 60], [51, 52], [48, 58], [44, 48], [31, 48], [27, 59], [22, 57]], OUT);
    P(x, [[20, 53], [18, 33], [21, 20], [30, 11], [46, 9], [56, 13], [61, 24], [62, 42], [59, 54], [54, 58], [52, 50], [47, 56], [44, 46], [32, 46], [28, 57], [23, 55]], hairDark);
    // hair highlight strokes
    P(x, [[27, 13], [39, 11], [52, 16], [56, 22], [46, 17], [34, 17]], hairHi);

    // shoulders / shirt
    P(x, [[6, 96], [7, 79], [15, 69], [26, 63], [38, 61], [50, 62], [65, 68], [73, 78], [74, 96]], OUT);
    P(x, [[9, 96], [10, 80], [17, 72], [29, 66], [39, 64], [51, 66], [63, 71], [70, 80], [71, 96]], WHITE);
    // vest
    P(x, [[11, 96], [12, 81], [20, 72], [30, 69], [31, 96]], vest);
    P(x, [[63, 96], [62, 81], [55, 72], [47, 69], [46, 96]], vest);
    P(x, [[14, 96], [15, 83], [23, 76], [26, 96]], vestDark);
    P(x, [[60, 96], [59, 83], [53, 76], [50, 96]], vestDark);
    // lapels
    P(x, [[27, 68], [35, 73], [37, 81], [31, 96], [29, 96], [30, 76]], "#f2dfbe");
    P(x, [[49, 68], [42, 73], [40, 81], [45, 96], [47, 96], [46, 76]], "#f2dfbe");
    // tie
    P(x, [[39, 70], [43, 70], [43, 76], [41, 81], [39, 76]], gold);
    P(x, [[38, 67], [44, 67], [43, 70], [39, 70]], "#b78c35");
    R(x, 40, 78, 2, 10, "#c99c43");
    R(x, 39, 75, 4, 1, "#8f6a23");
    // badge
    R(x, 22, 82, 5, 6, gold);
    R(x, 23, 83, 3, 1, "#8f6a23");
    R(x, 23, 85, 3, 1, "#8f6a23");
    // neck
    R(x, 35, 55, 10, 12, OUT);
    R(x, 37, 55, 7, 10, SKIN2);
    R(x, 37, 55, 7, 3, SKIN3);
    // face
    faceShape(x);
    // closed half-lidded eyes
    eye(x, 28, 36, { w: 7, h: 7, iris: "#e8ae45", irisDark: "#8b5a1b", lid: true, lower: true });
    eye(x, 45, 36, { w: 7, h: 7, iris: "#e8ae45", irisDark: "#8b5a1b", lid: true, lower: true });
    brows(x, 32, 6, hairDark, 0, true);
    // nose + mouth
    R(x, 47, 45, 1, 2, SKIN3);
    mouthSmirk(x);
    // blush
    dither(x, 26, 47, 6, 3, withAlpha(BLUSH, 0.34), 2);
    dither(x, 49, 47, 6, 3, withAlpha(BLUSH, 0.3), 2);
    // glasses
    glasses(x, "#e6c26b", 1);
    R(x, 35, 36, 1, 1, withAlpha("#ffffff", 0.9));
    // front hair - neat side part
    P(x, [[19, 31], [21, 18], [28, 11], [39, 9], [51, 12], [60, 20], [62, 32], [58, 28], [54, 23], [50, 29], [46, 21], [41, 27], [37, 21], [33, 30], [29, 24], [26, 33], [22, 28]], OUT);
    P(x, [[21, 29], [23, 19], [30, 13], [40, 11], [51, 14], [58, 21], [59, 28], [55, 25], [52, 21], [48, 26], [45, 19], [40, 25], [36, 19], [32, 28], [28, 22], [25, 30], [22, 26]], hair);
    P(x, [[25, 21], [33, 14], [44, 13], [53, 17], [55, 20], [45, 16], [35, 17], [29, 20]], hairHi);
    P(x, [[50, 24], [55, 25], [59, 30], [58, 35], [54, 30]], hairDark);
    P(x, [[24, 25], [27, 31], [28, 36], [25, 34], [22, 30]], hairDark);
    // sideburn
    R(x, 18, 33, 3, 10, hairDark);
    R(x, 58, 32, 3, 10, hairDark);
    // clipboard
    R(x, 54, 79, 21, 15, OUT);
    R(x, 55, 80, 19, 13, "#9b6b3f");
    R(x, 57, 81, 15, 11, "#f4e7c8");
    R(x, 58, 82, 13, 1, "#48b8d0");
    // tiny process blueprint on the page
    R(x, 59, 85, 3, 2, "#4a9fae");
    R(x, 64, 85, 3, 2, "#4a9fae");
    R(x, 69, 85, 2, 2, "#4a9fae");
    R(x, 62, 85, 2, 1, "#9d947f");
    R(x, 67, 85, 2, 1, "#9d947f");
    R(x, 59, 88, 10, 1, "#c0b08f");
    R(x, 59, 90, 7, 1, "#c0b08f");
    R(x, 61, 78, 8, 3, "#d6d3cf");
    R(x, 60, 78, 1, 2, OUT);
    R(x, 69, 78, 1, 2, OUT);
    // hand
    R(x, 52, 82, 6, 6, OUT);
    R(x, 52, 82, 5, 5, SKIN);
    R(x, 55, 83, 2, 2, SKIN2);
    // foreground sparkle
    R(x, 15, 18, 1, 3, "#fff1b8");
    R(x, 14, 19, 3, 1, "#fff1b8");
  }

  /* ============================================================
     瑞哥儿
     ============================================================ */

  function drawRuiPortrait(x, mood) {
    const hair = "#b85f3c";
    const hairHi = "#e08557";
    const hairDark = "#7d3a2a";
    const hood = "#e25f4b";
    const hoodDark = "#a83a32";
    const teal = "#58d8c3";

    // spiky back hair
    P(x, [[16, 50], [13, 30], [16, 16], [24, 8], [31, 12], [38, 5], [45, 10], [54, 7], [61, 15], [65, 29], [63, 45], [58, 56], [52, 50], [47, 58], [42, 49], [32, 55], [26, 48]], OUT);
    P(x, [[19, 47], [16, 30], [19, 17], [25, 11], [31, 15], [38, 9], [44, 13], [53, 10], [58, 17], [62, 29], [60, 43], [56, 52], [52, 47], [47, 55], [42, 46], [33, 52], [28, 46]], hairDark);
    P(x, [[24, 16], [31, 10], [37, 14], [44, 9], [52, 13], [57, 21], [50, 17], [43, 18], [37, 16], [30, 19]], hair);
    // ahoge
    R(x, 39, 6, 1, 5, hairDark);
    R(x, 40, 4, 3, 1, hairDark);
    R(x, 42, 5, 2, 1, hairHi);

    // hoodie body
    P(x, [[5, 96], [6, 78], [15, 67], [27, 61], [40, 59], [53, 61], [66, 67], [75, 78], [76, 96]], OUT);
    P(x, [[8, 96], [9, 80], [18, 70], [29, 64], [40, 62], [52, 64], [63, 70], [72, 80], [73, 96]], hood);
    // extra chubby torso width + belly
    P(x, [[2, 96], [3, 83], [8, 75], [16, 70], [17, 96]], OUT);
    P(x, [[4, 96], [5, 84], [10, 77], [16, 73], [16, 96]], hood);
    P(x, [[78, 96], [77, 83], [72, 75], [64, 70], [63, 96]], OUT);
    P(x, [[76, 96], [75, 84], [70, 77], [64, 73], [64, 96]], hood);
    P(x, [[15, 84], [21, 88], [35, 90], [52, 89], [62, 86], [66, 96], [12, 96]], hoodDark);
    R(x, 18, 89, 44, 1, withAlpha(hood, 0.55));
    R(x, 22, 92, 34, 1, withAlpha("#f3e6cf", 0.18));
    // hood behind neck
    P(x, [[18, 68], [24, 59], [38, 56], [53, 58], [60, 67], [53, 72], [39, 74], [25, 71]], hoodDark);
    P(x, [[20, 68], [26, 62], [39, 59], [52, 61], [57, 67], [49, 69], [38, 71], [27, 69]], "#f1d4b4");
    // drawstrings
    R(x, 31, 73, 1, 12, "#f3e6cf");
    R(x, 47, 73, 1, 12, "#f3e6cf");
    R(x, 30, 84, 3, 2, "#d8c7ab");
    R(x, 46, 84, 3, 2, "#d8c7ab");
    // zipper
    R(x, 39, 73, 1, 23, "#8c2f2d");
    R(x, 38, 78, 3, 1, "#f0c48f");
    // chest badges
    R(x, 54, 78, 7, 9, "#317c8f");
    R(x, 55, 79, 5, 7, "#e7f5f3");
    R(x, 56, 80, 3, 2, "#ffcf5c");
    R(x, 24, 79, 6, 8, "#f5d06d");
    R(x, 25, 80, 4, 1, "#8f6a23");
    R(x, 25, 82, 4, 1, "#8f6a23");
    R(x, 25, 84, 2, 1, "#8f6a23");
    // sticker on hoodie
    R(x, 58, 86, 5, 5, "#7fd8ca");
    R(x, 59, 87, 3, 1, "#123b3e");
    R(x, 59, 89, 2, 1, "#123b3e");
    // neck
    R(x, 35, 54, 10, 12, OUT);
    R(x, 37, 54, 7, 10, SKIN2);
    R(x, 37, 54, 7, 3, SKIN3);
    // face
    faceShape(x);
    // big tired eyes
    eye(x, 27, 35, { w: 8, h: 9, iris: "#ff9d4d", irisDark: "#b54f27", lower: true, tired: true });
    eye(x, 45, 35, { w: 8, h: 9, iris: "#ff9d4d", irisDark: "#b54f27", lower: true, tired: true });
    brows(x, 31, 6, hairDark, 1, true);
    // nose / grin
    R(x, 47, 45, 1, 2, SKIN3);
    mouthGrin(x);
    // bandage
    R(x, 30, 45, 5, 3, "#f4dfc2");
    R(x, 32, 45, 1, 3, "#d8b894");
    R(x, 30, 46, 5, 1, "#d8b894");
    // blush
    dither(x, 25, 48, 6, 3, withAlpha(BLUSH, 0.36), 2);
    dither(x, 50, 48, 6, 3, withAlpha(BLUSH, 0.3), 2);
    // chubby cheeks + double chin
    P(x, [[19, 40], [23, 38], [24, 49], [22, 54], [18, 48]], OUT);
    P(x, [[20, 41], [22, 40], [22, 48], [21, 52], [19, 47]], SKIN2);
    P(x, [[57, 40], [61, 42], [62, 49], [59, 54], [56, 50]], OUT);
    P(x, [[57, 42], [59, 43], [60, 49], [58, 52], [56, 49]], SKIN2);
    P(x, [[30, 54], [50, 54], [49, 61], [42, 64], [33, 62], [29, 58]], OUT);
    P(x, [[32, 55], [48, 55], [46, 60], [41, 62], [35, 61], [31, 57]], SKIN2);
    R(x, 34, 59, 15, 1, withAlpha(SKIN3, 0.55));
    // glasses (warm tortoise frames, blue-light lens)
    glasses(x, "#b98a4f", 1);
    R(x, 47, 36, 3, 1, "rgba(180,235,255,.7)");
    R(x, 46, 37, 1, 2, "rgba(180,235,255,.5)");
    // front messy bangs
    P(x, [[17, 31], [19, 17], [28, 9], [40, 7], [52, 10], [61, 19], [63, 31], [57, 27], [54, 20], [49, 28], [44, 19], [39, 27], [34, 18], [30, 29], [25, 23], [23, 34], [20, 28]], OUT);
    P(x, [[20, 29], [22, 18], [30, 11], [41, 9], [51, 12], [58, 19], [60, 29], [55, 26], [52, 20], [48, 27], [44, 18], [39, 26], [34, 17], [30, 28], [26, 21], [24, 32], [21, 26]], hair);
    P(x, [[25, 20], [33, 13], [43, 10], [52, 14], [56, 20], [46, 15], [36, 16], [30, 22]], hairHi);
    P(x, [[19, 31], [23, 35], [22, 41], [19, 37]], hairDark);
    R(x, 58, 34, 2, 8, hairDark);
    // fitness headband, because "最近在健身"
    R(x, 23, 24, 34, 3, "#2f7f86");
    R(x, 23, 24, 34, 1, "#7ee0d5");
    R(x, 45, 25, 8, 1, "#f2ead8");
    R(x, 25, 26, 4, 1, "#9ff1e4");
    R(x, 58, 24, 1, 1, "#f2ead8");
    // sweat drops
    R(x, 64, 32, 1, 3, "#9fe8f2");
    R(x, 65, 35, 1, 1, "#9fe8f2");
    R(x, 17, 32, 1, 2, "#9fe8f2");
    // headphones around neck
    P(x, [[12, 67], [16, 62], [63, 62], [68, 67], [65, 71], [61, 65], [18, 65], [15, 71]], "#23263a");
    R(x, 54, 63, 12, 9, "#23263a");
    R(x, 56, 65, 8, 5, "#3a405e");
    R(x, 58, 66, 4, 3, teal);
    R(x, 13, 64, 10, 11, "#23263a");
    R(x, 15, 65, 6, 8, "#3a405e");
    R(x, 16, 67, 4, 4, teal);
    R(x, 14, 64, 8, 1, "#565d7c");
    // laptop bottom left
    R(x, 5, 82, 24, 13, OUT);
    R(x, 7, 83, 21, 9, "#3b4160");
    R(x, 9, 84, 17, 6, "#65d7c7");
    R(x, 11, 85, 3, 1, "#1e5e58");
    R(x, 11, 87, 8, 1, "#1e5e58");
    R(x, 4, 92, 26, 3, "#272c42");
    // hand on laptop
    R(x, 28, 83, 4, 4, SKIN2);
    R(x, 27, 86, 6, 2, SKIN3);
    // smartwatch / gym wristband
    R(x, 27, 86, 6, 2, "#2f7f86");
    R(x, 29, 86, 2, 1, "#7ee0d5");
    // spark
    R(x, 67, 14, 1, 4, "#ffe6a7");
    R(x, 65, 16, 5, 1, "#ffe6a7");
  }

  /* ============================================================
     吉哥
     ============================================================ */

  function drawJiPortrait(x, mood) {
    const hair = "#24232e";
    const hairHi = "#4a485c";
    const hairDark = "#15151d";
    const purple = "#4b3b6b";
    const purpleDark = "#302646";
    const green = "#7fd8a5";

    // back hair / undercut
    P(x, [[18, 48], [16, 30], [19, 17], [28, 9], [45, 7], [58, 11], [63, 22], [64, 40], [61, 52], [57, 58], [53, 50], [47, 56], [31, 54], [24, 58], [20, 52]], OUT);
    P(x, [[20, 47], [18, 30], [21, 19], [29, 11], [45, 9], [56, 13], [60, 23], [61, 39], [58, 51], [54, 55], [52, 47], [47, 53], [32, 51], [26, 55], [22, 50]], hairDark);
    // undercut sides
    P(x, [[18, 36], [22, 31], [23, 45], [21, 53], [17, 45]], "#3a3544");
    P(x, [[58, 35], [62, 40], [62, 50], [58, 55], [56, 45]], "#3a3544");
    // gray temple streak
    R(x, 56, 24, 2, 9, "#777286");
    R(x, 57, 27, 1, 5, "#9a94a8");
    // hair top highlight
    P(x, [[26, 16], [39, 11], [52, 15], [56, 20], [45, 16], [34, 17], [29, 20]], "#4b485d");

    // shoulders - utility jacket
    P(x, [[5, 96], [6, 77], [15, 67], [27, 61], [40, 59], [53, 61], [66, 67], [75, 78], [76, 96]], OUT);
    P(x, [[8, 96], [9, 79], [18, 70], [29, 64], [40, 62], [52, 64], [63, 70], [72, 80], [73, 96]], purple);
    // middle-aged paunch: wider torso and a rounded belly
    P(x, [[2, 96], [3, 82], [8, 74], [16, 69], [17, 96]], OUT);
    P(x, [[4, 96], [5, 83], [10, 76], [16, 72], [16, 96]], purple);
    P(x, [[78, 96], [77, 82], [72, 74], [64, 69], [63, 96]], OUT);
    P(x, [[76, 96], [75, 83], [70, 76], [64, 72], [64, 96]], purple);
    P(x, [[14, 82], [20, 88], [34, 91], [51, 90], [61, 86], [66, 96], [10, 96]], purpleDark);
    R(x, 18, 88, 44, 1, withAlpha(purple, 0.55));
    R(x, 21, 92, 38, 1, withAlpha("#c7b3dd", 0.16));
    // high collar
    P(x, [[27, 65], [33, 59], [47, 59], [53, 65], [45, 73], [34, 73]], purpleDark);
    P(x, [[31, 64], [40, 69], [48, 64], [46, 71], [34, 71]], "#262033");
    // zipper
    R(x, 39, 72, 1, 24, "#8671a8");
    R(x, 38, 76, 3, 1, "#c7b3dd");
    // pockets
    R(x, 17, 81, 15, 3, purpleDark);
    R(x, 19, 84, 11, 1, "#261e36");
    R(x, 51, 81, 14, 3, purpleDark);
    R(x, 52, 84, 11, 1, "#261e36");
    // green lanyard
    P(x, [[31, 66], [33, 72], [40, 88], [38, 78], [36, 67]], green);
    P(x, [[49, 66], [47, 72], [41, 88], [43, 78], [45, 67]], "#5aa57e");
    R(x, 37, 86, 7, 9, "#e9e2cf");
    R(x, 38, 87, 5, 1, "#83a99a");
    R(x, 38, 89, 5, 1, "#83a99a");
    R(x, 38, 91, 3, 1, "#83a99a");
    // armband "总管" coded as red band with two white marks
    R(x, 64, 77, 8, 6, "#a83445");
    R(x, 65, 79, 2, 2, "#f1e8d3");
    R(x, 68, 79, 2, 2, "#f1e8d3");
    R(x, 64, 77, 8, 1, "#d75a68");
    // tool belt
    R(x, 8, 92, 64, 4, "#2b2420");
    R(x, 16, 90, 7, 5, "#8a6a45");
    R(x, 17, 91, 5, 3, "#d7b16e");
    R(x, 56, 90, 9, 5, "#6c727e");
    R(x, 58, 91, 5, 2, "#c4cbd3");
    // neck
    R(x, 35, 54, 10, 12, OUT);
    R(x, 37, 54, 7, 10, SKIN2);
    R(x, 37, 54, 7, 3, SKIN3);
    // face
    faceShape(x);
    // middle-aged jowls and chubby cheeks
    P(x, [[19, 40], [23, 38], [24, 49], [22, 55], [18, 48]], OUT);
    P(x, [[20, 41], [22, 40], [22, 48], [21, 53], [19, 47]], SKIN2);
    P(x, [[57, 40], [61, 42], [62, 49], [59, 55], [56, 50]], OUT);
    P(x, [[57, 42], [59, 43], [60, 49], [58, 53], [56, 49]], SKIN2);
    // deadpan green eyes - no glasses, just narrow middle-aged eyes
    R(x, 27, 36, 7, 5, WHITE);
    R(x, 29, 37, 3, 3, "#7fbf8a");
    R(x, 30, 37, 1, 2, EYE_DARK);
    R(x, 29, 37, 1, 1, "#d8ffdf");
    R(x, 27, 35, 7, 1, hairDark);
    R(x, 27, 40, 7, 1, withAlpha(SKIN3, 0.35));
    R(x, 45, 36, 7, 5, WHITE);
    R(x, 47, 37, 3, 3, "#7fbf8a");
    R(x, 48, 37, 1, 2, EYE_DARK);
    R(x, 47, 37, 1, 1, "#d8ffdf");
    R(x, 45, 35, 7, 1, hairDark);
    R(x, 45, 40, 7, 1, withAlpha(SKIN3, 0.35));
    brows(x, 32, 6, hairDark, 0, true);
    R(x, 47, 45, 1, 2, SKIN3);
    mouthFlat(x);
    // age lines: forehead, crow's feet, nasolabial
    R(x, 32, 28, 16, 1, withAlpha(SKIN3, 0.35));
    R(x, 35, 31, 10, 1, withAlpha(SKIN3, 0.28));
    R(x, 24, 38, 2, 1, withAlpha(SKIN3, 0.55));
    R(x, 24, 40, 1, 1, withAlpha(SKIN3, 0.4));
    R(x, 56, 38, 2, 1, withAlpha(SKIN3, 0.55));
    R(x, 56, 40, 1, 1, withAlpha(SKIN3, 0.4));
    R(x, 41, 47, 1, 4, withAlpha(SKIN3, 0.45));
    R(x, 47, 47, 1, 4, withAlpha(SKIN3, 0.4));
    // light stubble on the jawline only
    x.save();
    x.globalAlpha = 0.32;
    for (let yy = 52; yy < 56; yy += 2) {
      for (let xx = 30; xx < 36; xx += 2) R(x, xx, yy, 1, 1, "#6e5a58");
      for (let xx = 45; xx < 51; xx += 2) R(x, xx, yy, 1, 1, "#6e5a58");
    }
    R(x, 37, 55, 7, 1, "rgba(110,90,88,.3)");
    x.restore();
    // double chin
    P(x, [[29, 54], [51, 54], [49, 61], [42, 65], [33, 62], [29, 58]], OUT);
    P(x, [[31, 55], [49, 55], [47, 60], [42, 62], [35, 61], [31, 57]], SKIN2);
    R(x, 34, 59, 14, 1, withAlpha(SKIN3, 0.5));
    // slicked-back hair with a high forehead (no glasses)
    P(x, [[18, 32], [19, 20], [25, 9], [38, 4], [52, 6], [61, 16], [63, 30], [58, 23], [53, 20], [49, 24], [44, 20], [39, 25], [34, 21], [29, 25], [26, 21], [23, 27], [21, 34]], OUT);
    P(x, [[21, 30], [22, 20], [28, 12], [39, 7], [51, 9], [59, 18], [60, 29], [56, 23], [52, 21], [48, 25], [43, 21], [38, 26], [33, 22], [28, 26], [25, 22], [23, 28], [22, 33]], hair);
    // comb-back streaks, rising toward the back of the head
    R(x, 27, 18, 4, 1, hairHi);
    R(x, 30, 16, 5, 1, hairHi);
    R(x, 34, 14, 6, 1, hairHi);
    R(x, 39, 11, 7, 1, hairHi);
    R(x, 46, 10, 6, 1, hairHi);
    R(x, 24, 22, 10, 1, "#5d5a70");
    R(x, 47, 17, 9, 1, "#5d5a70");
    R(x, 33, 8, 9, 1, "#67647a");
    R(x, 40, 6, 7, 1, "#77738a");
    // sideburns / gray temples
    R(x, 18, 26, 4, 11, "#25232e");
    R(x, 57, 26, 4, 11, "#25232e");
    R(x, 19, 30, 2, 6, "#777286");
    R(x, 58, 29, 2, 7, "#8d889c");
    R(x, 59, 31, 1, 4, "#aaa4b6");
    // coffee mug bottom right
    R(x, 60, 84, 13, 11, OUT);
    R(x, 61, 85, 11, 9, "#f2ead8");
    R(x, 63, 87, 7, 5, "#6b3f2a");
    R(x, 65, 88, 4, 3, "#8b5636");
    R(x, 72, 87, 3, 5, "#e4d7c1");
    R(x, 74, 88, 1, 3, "#0e0d16");
    R(x, 63, 82, 1, 3, "#d8d3ca");
    R(x, 67, 80, 1, 4, "#d8d3ca");
    R(x, 70, 82, 1, 2, "#d8d3ca");
    // wrench over shoulder
    R(x, 7, 58, 4, 22, "#8c95a4");
    R(x, 6, 56, 6, 5, "#b8c2ce");
    R(x, 8, 61, 2, 18, "#6d7583");
    R(x, 3, 54, 7, 4, "#6d7583");
    R(x, 4, 55, 5, 1, "#c8d0da");
    // hand
    R(x, 8, 74, 7, 8, OUT);
    R(x, 8, 74, 6, 7, SKIN);
    R(x, 9, 76, 4, 1, SKIN2);
    // spark
    R(x, 13, 13, 1, 4, withAlpha(green, 0.8));
    R(x, 11, 15, 5, 1, withAlpha(green, 0.8));
  }

  function drawPengPortrait(x, mood) {
    const hair = "#211a28";
    const hairHi = "#4b3b50";
    const suit = "#3d3348";
    const suit2 = "#292231";
    const shirt = "#f2e4c6";
    const tie = "#c44550";
    const gold = "#ffd166";

    // 身后若隐若现的“大哥”法相
    x.save();
    x.globalAlpha = 0.16;
    P(x, [[52, 94], [55, 62], [60, 54], [66, 52], [72, 54], [77, 62], [80, 94]], "#120e18");
    R(x, 58, 34, 17, 20, "#120e18");
    R(x, 61, 41, 5, 3, "#ffd166");
    R(x, 68, 41, 5, 3, "#ffd166");
    x.globalAlpha = 0.28;
    R(x, 59, 32, 15, 3, "#4f3a2a");
    x.restore();

    // 肩膀和西装
    P(x, [[3, 96], [5, 75], [14, 65], [27, 59], [40, 58], [54, 60], [67, 66], [76, 76], [78, 96]], OUT);
    P(x, [[7, 96], [8, 78], [17, 68], [29, 62], [40, 61], [52, 63], [64, 69], [73, 79], [74, 96]], suit);
    // 中年发福的肚子
    P(x, [[2, 96], [3, 82], [8, 76], [15, 73], [16, 96]], OUT);
    P(x, [[4, 96], [5, 84], [10, 78], [15, 75], [15, 96]], suit2);
    P(x, [[79, 96], [77, 83], [72, 77], [65, 74], [64, 96]], OUT);
    P(x, [[77, 96], [75, 84], [70, 79], [65, 76], [65, 96]], suit2);
    // 衬衫、领带
    P(x, [[30, 63], [36, 59], [44, 59], [50, 63], [46, 74], [34, 74]], shirt);
    P(x, [[38, 66], [42, 66], [43, 78], [40, 85], [37, 78]], tie);
    R(x, 39, 63, 2, 4, "#8e2636");
    // 西装翻领
    P(x, [[28, 62], [35, 68], [37, 78], [24, 72], [22, 64]], suit2);
    P(x, [[52, 62], [45, 68], [43, 78], [56, 72], [58, 64]], suit2);
    // 金色工牌
    R(x, 57, 78, 12, 9, "#0e0d16");
    R(x, 58, 79, 10, 7, gold);
    R(x, 60, 81, 6, 1, "#6b4a12");
    R(x, 60, 83, 4, 1, "#6b4a12");
    // 手臂
    P(x, [[8, 70], [2, 78], [5, 92], [12, 84]], suit2);
    P(x, [[70, 70], [78, 80], [75, 92], [67, 84]], suit2);
    // 手和 SKILL 督办板
    R(x, 52, 68, 22, 22, OUT);
    R(x, 53, 69, 20, 20, "#d8c7a4");
    R(x, 54, 70, 18, 2, "#c44550");
    R(x, 56, 74, 13, 1, "#8d826c");
    R(x, 56, 77, 10, 1, "#8d826c");
    R(x, 56, 80, 12, 1, "#8d826c");
    R(x, 56, 83, 7, 1, "#8d826c");
    R(x, 50, 66, 7, 5, "#ffd166");
    R(x, 51, 67, 5, 1, "#8f5e19");
    R(x, 54, 87, 10, 3, "#f2e8d1");
    R(x, 55, 88, 8, 1, "#c44550");
    R(x, 49, 84, 7, 6, OUT);
    R(x, 49, 84, 6, 5, SKIN);
    R(x, 50, 86, 3, 1, SKIN2);

    // 脖子
    R(x, 34, 54, 12, 12, OUT);
    R(x, 36, 54, 8, 10, SKIN2);
    R(x, 36, 54, 8, 3, SKIN3);
    // 脸
    faceShape(x);
    // 胖脸和双下巴
    P(x, [[18, 40], [23, 38], [25, 50], [22, 58], [17, 49]], OUT);
    P(x, [[19, 41], [22, 40], [23, 49], [21, 56], [18, 48]], SKIN2);
    P(x, [[58, 40], [62, 42], [63, 50], [60, 58], [56, 50]], OUT);
    P(x, [[58, 42], [60, 43], [61, 50], [59, 56], [56, 49]], SKIN2);
    P(x, [[27, 54], [54, 54], [51, 63], [42, 67], [32, 64], [27, 58]], OUT);
    P(x, [[30, 55], [51, 55], [48, 61], [42, 64], [34, 63], [30, 58]], SKIN2);
    R(x, 34, 60, 14, 1, withAlpha(SKIN3, 0.55));
    // 眼睛（眼镜后面）
    R(x, 27, 37, 7, 4, WHITE);
    R(x, 45, 37, 7, 4, WHITE);
    R(x, 29, 38, 3, 3, EYE_DARK);
    R(x, 47, 38, 3, 3, EYE_DARK);
    R(x, 29, 38, 1, 1, "#ffffff");
    R(x, 47, 38, 1, 1, "#ffffff");
    // 金色细框眼镜
    R(x, 24, 34, 13, 1, gold);
    R(x, 24, 42, 13, 1, gold);
    R(x, 24, 34, 1, 9, gold);
    R(x, 36, 34, 1, 9, gold);
    R(x, 43, 34, 13, 1, gold);
    R(x, 43, 42, 13, 1, gold);
    R(x, 43, 34, 1, 9, gold);
    R(x, 55, 34, 1, 9, gold);
    R(x, 37, 37, 6, 1, gold);
    R(x, 25, 35, 3, 1, withAlpha("#ffffff", 0.7));
    R(x, 44, 35, 3, 1, withAlpha("#ffffff", 0.7));
    // 鼻子和笑
    R(x, 39, 45, 2, 3, SKIN3);
    P(x, [[34, 49], [40, 52], [46, 49], [43, 52], [37, 52]], "#8a4a50");
    R(x, 37, 48, 6, 1, withAlpha("#f2c3a2", 0.7));
    // 短黑发
    P(x, [[20, 30], [21, 19], [27, 10], [39, 6], [52, 8], [60, 16], [62, 29], [57, 22], [53, 20], [49, 24], [44, 19], [39, 23], [34, 19], [29, 24], [25, 21], [22, 28]], OUT);
    P(x, [[23, 28], [24, 19], [29, 12], [39, 9], [50, 10], [57, 17], [59, 27], [55, 21], [51, 20], [47, 24], [43, 20], [38, 24], [33, 20], [28, 25], [25, 22], [24, 27]], hair);
    R(x, 28, 14, 8, 1, hairHi);
    R(x, 36, 11, 9, 1, hairHi);
    R(x, 45, 12, 7, 1, hairHi);
    R(x, 23, 26, 4, 8, "#2a2331");
    R(x, 57, 26, 4, 8, "#2a2331");
    // 脸上小疤 / 疲惫
    R(x, 22, 43, 2, 1, withAlpha(SKIN3, 0.5));
    R(x, 56, 44, 2, 1, withAlpha(SKIN3, 0.5));

    // 曾经瘦过的旧照片（左下）
    R(x, 2, 76, 19, 17, OUT);
    R(x, 3, 77, 17, 15, "#efe3c8");
    R(x, 7, 80, 3, 3, "#cfc0a0");
    R(x, 5, 85, 7, 2, "#cfc0a0");
    R(x, 12, 82, 2, 6, "#a89d88");
    R(x, 14, 83, 3, 1, "#a89d88");
    R(x, 6, 84, 3, 1, "#8b8474");
    R(x, 3, 91, 17, 1, "#8d8272");
    // 金色闪光
    R(x, 72, 22, 1, 4, withAlpha(gold, 0.8));
    R(x, 70, 24, 5, 1, withAlpha(gold, 0.8));
  }

  function drawBinPortrait(x, mood) {
    const hair = "#241b20";
    const hairHi = "#4d3940";
    const skin = SKIN;
    const tank = "#f4eee2";
    const tank2 = "#d8cfc0";
    const shirt = "#3d6fa8";
    const shirt2 = "#2a4d78";
    const blue = "#6ba8ff";
    const gold = "#ffd166";

    // 肩背：健身后的宽肩
    P(x, [[4, 96], [6, 75], [16, 65], [28, 60], [40, 59], [52, 60], [64, 65], [74, 75], [76, 96]], OUT);
    P(x, [[8, 96], [9, 78], [18, 68], [29, 63], [40, 62], [51, 63], [62, 68], [71, 78], [72, 96]], shirt);
    // 敞开的衬衫和白色背心
    P(x, [[27, 63], [34, 60], [46, 60], [53, 63], [56, 96], [24, 96]], tank);
    P(x, [[30, 64], [40, 67], [50, 64], [52, 96], [28, 96]], tank2);
    P(x, [[27, 63], [24, 72], [20, 96], [12, 96], [17, 69]], shirt2);
    P(x, [[53, 63], [56, 72], [60, 96], [68, 96], [63, 69]], shirt2);
    // 胸肌线条（T恤下的训练成果）
    P(x, [[30, 72], [39, 76], [49, 72], [47, 80], [40, 83], [33, 80]], "#e9e0d0");
    R(x, 39, 76, 2, 7, "#cfc5b5");
    R(x, 33, 84, 14, 1, "#cfc5b5");
    // 背心肩带
    R(x, 29, 63, 4, 8, tank);
    R(x, 47, 63, 4, 8, tank);
    // 毛巾搭在脖子上
    P(x, [[26, 58], [31, 52], [49, 52], [55, 58], [51, 64], [30, 64]], "#c9d4dd");
    P(x, [[29, 58], [33, 55], [47, 55], [52, 58], [48, 61], [32, 61]], "#e7edf2");
    // 一个很小的 B 胸标
    R(x, 45, 74, 7, 7, "#141827");
    R(x, 46, 75, 5, 5, blue);
    R(x, 47, 76, 1, 3, "#fff1e8");
    R(x, 48, 76, 2, 1, "#fff1e8");
    R(x, 48, 78, 2, 1, "#fff1e8");
    // 手臂
    P(x, [[8, 70], [2, 80], [5, 95], [14, 87]], skin);
    P(x, [[72, 70], [78, 80], [75, 95], [66, 87]], skin);
    R(x, 6, 72, 6, 12, skin);
    R(x, 68, 72, 6, 12, skin);
    R(x, 7, 83, 5, 3, SKIN2);
    R(x, 68, 83, 5, 3, SKIN2);
    // 婚戒
    R(x, 68, 86, 5, 1, "#e8b64c");
    R(x, 69, 87, 3, 1, "#fff1b8");
    // 脖子
    R(x, 34, 53, 12, 11, OUT);
    R(x, 36, 53, 8, 9, SKIN2);
    R(x, 36, 53, 8, 3, SKIN3);
    // 脸
    faceShape(x);
    // 年轻的下颌线
    R(x, 24, 44, 2, 7, withAlpha(SKIN3, 0.35));
    R(x, 54, 44, 2, 7, withAlpha(SKIN3, 0.3));
    // 眼睛
    R(x, 27, 37, 7, 5, WHITE);
    R(x, 45, 37, 7, 5, WHITE);
    R(x, 29, 38, 3, 3, EYE_DARK);
    R(x, 47, 38, 3, 3, EYE_DARK);
    R(x, 29, 38, 1, 1, "#ffffff");
    R(x, 47, 38, 1, 1, "#ffffff");
    R(x, 27, 36, 7, 1, "#3a2b30");
    R(x, 45, 36, 7, 1, "#3a2b30");
    // 鼻梁和笑
    R(x, 39, 43, 2, 5, SKIN3);
    R(x, 39, 48, 3, 1, withAlpha(SKIN3, 0.55));
    mouthGrin(x);
    R(x, 32, 46, 2, 1, withAlpha(BLUSH, 0.28));
    R(x, 46, 46, 2, 1, withAlpha(BLUSH, 0.28));
    // 汗水
    R(x, 55, 30, 1, 3, "#9fe8f2");
    R(x, 56, 34, 1, 2, "#9fe8f2");
    R(x, 22, 33, 1, 2, "#9fe8f2");
    // 短黑发，微微竖起
    P(x, [[20, 31], [20, 20], [25, 11], [34, 6], [46, 6], [55, 10], [61, 19], [62, 30], [57, 24], [53, 20], [49, 25], [45, 19], [40, 25], [36, 19], [31, 25], [27, 21], [23, 29]], OUT);
    P(x, [[23, 29], [23, 20], [27, 13], [35, 9], [45, 9], [53, 13], [58, 20], [59, 28], [55, 23], [51, 20], [47, 25], [43, 20], [38, 25], [34, 21], [29, 26], [26, 23], [25, 28]], hair);
    R(x, 29, 14, 8, 1, hairHi);
    R(x, 37, 11, 7, 1, hairHi);
    R(x, 46, 13, 6, 1, hairHi);
    // 发际线两侧
    R(x, 22, 23, 3, 8, "#2d2228");
    R(x, 58, 23, 3, 8, "#2d2228");
    // 耳朵
    R(x, 20, 38, 3, 7, OUT);
    R(x, 21, 39, 2, 5, SKIN2);
    R(x, 58, 38, 3, 7, OUT);
    R(x, 58, 39, 2, 5, SKIN2);

    // 左下 Java 咖啡杯
    R(x, 4, 78, 18, 16, OUT);
    R(x, 5, 79, 16, 14, "#2b2b36");
    R(x, 6, 80, 14, 12, "#f2e8d1");
    R(x, 8, 82, 5, 2, "#c44550");
    R(x, 8, 86, 9, 1, "#8d826c");
    R(x, 8, 89, 6, 1, "#8d826c");
    R(x, 20, 83, 4, 6, "#d8cbb5");
    R(x, 7, 75, 1, 4, "#d8d3ca");
    R(x, 11, 73, 1, 5, "#d8d3ca");
    // 右下哑铃
    R(x, 62, 84, 16, 3, "#aab4c2");
    R(x, 59, 81, 5, 9, "#6d7583");
    R(x, 76, 81, 5, 9, "#6d7583");
    R(x, 60, 82, 3, 3, "#d8e0e8");
    R(x, 77, 82, 3, 3, "#d8e0e8");
    // 金色闪光
    R(x, 68, 18, 1, 4, withAlpha(gold, 0.8));
    R(x, 66, 20, 5, 1, withAlpha(gold, 0.8));
  }

  function drawTianPortrait(x, mood) {
    const hair = "#2a2330";
    const hairHi = "#4c4058";
    const skin = SKIN;
    const shirt = "#3b3352";
    const shirt2 = "#2a243c";
    const tee = "#1f2438";
    const purple = "#b388ff";
    const teal = "#7ee0d5";

    // 背景神经网络
    x.save();
    x.globalAlpha = 0.18;
    const nodes = [[10, 18], [18, 28], [8, 38], [70, 20], [62, 32], [73, 44], [15, 52], [66, 56]];
    x.strokeStyle = purple;
    x.lineWidth = 1;
    for (const n of nodes) {
      x.beginPath();
      x.arc(n[0], n[1], 1.5, 0, Math.PI * 2);
      x.stroke();
    }
    x.beginPath();
    x.moveTo(10, 18); x.lineTo(18, 28); x.lineTo(8, 38); x.lineTo(15, 52);
    x.moveTo(70, 20); x.lineTo(62, 32); x.lineTo(73, 44); x.lineTo(66, 56);
    x.moveTo(18, 28); x.lineTo(62, 32);
    x.stroke();
    x.restore();

    // 肩膀和发福的身体
    P(x, [[2, 96], [4, 74], [14, 64], [27, 59], [40, 58], [54, 59], [67, 64], [77, 74], [79, 96]], OUT);
    P(x, [[6, 96], [7, 77], [17, 67], [29, 62], [40, 61], [52, 62], [64, 67], [74, 77], [75, 96]], shirt);
    // 肚子
    P(x, [[1, 96], [2, 82], [7, 76], [14, 73], [15, 96]], OUT);
    P(x, [[3, 96], [4, 84], [9, 78], [14, 76], [14, 96]], shirt2);
    P(x, [[80, 96], [78, 83], [73, 77], [66, 74], [65, 96]], OUT);
    P(x, [[78, 96], [76, 85], [71, 79], [66, 77], [66, 96]], shirt2);
    // 黑色 T 恤 + AI 胸标
    P(x, [[28, 62], [34, 59], [47, 59], [53, 62], [55, 96], [26, 96]], tee);
    R(x, 46, 74, 11, 8, "#0b0c14");
    R(x, 47, 75, 9, 6, teal);
    R(x, 49, 77, 1, 2, "#10121e");
    R(x, 51, 77, 1, 2, "#10121e");
    R(x, 53, 77, 1, 2, "#10121e");
    // 敞开的外套
    P(x, [[28, 61], [23, 69], [18, 96], [9, 96], [16, 68]], shirt2);
    P(x, [[52, 61], [57, 69], [62, 96], [71, 96], [64, 68]], shirt2);
    // 工牌
    P(x, [[36, 62], [38, 70], [40, 89], [42, 70], [44, 62]], "#8d7aa8");
    R(x, 35, 87, 10, 8, "#f2e8d1");
    R(x, 37, 89, 6, 1, "#6d5f86");
    R(x, 37, 91, 4, 1, "#6d5f86");
    // 手臂
    P(x, [[8, 70], [1, 80], [4, 95], [13, 86]], shirt2);
    P(x, [[72, 70], [79, 80], [76, 95], [67, 86]], shirt2);
    R(x, 5, 82, 6, 6, SKIN);
    R(x, 69, 82, 6, 6, SKIN);
    // 婚戒
    R(x, 70, 86, 4, 1, "#e8b64c");
    // 手机：相册界面
    R(x, 8, 78, 18, 15, OUT);
    R(x, 9, 79, 16, 13, "#101828");
    R(x, 10, 80, 14, 3, "#7ee0d5");
    R(x, 10, 84, 4, 4, "#ff9bbd");
    R(x, 15, 84, 4, 4, "#b388ff");
    R(x, 20, 84, 3, 4, "#ffd166");
    R(x, 10, 89, 4, 2, "#6fc7ff");
    R(x, 15, 89, 4, 2, "#7ee0d5");
    R(x, 21, 80, 2, 2, "#ff5d73");
    // 手
    R(x, 24, 84, 5, 6, SKIN2);
    // 能量饮料
    R(x, 60, 82, 8, 12, OUT);
    R(x, 61, 83, 6, 10, "#3a2a52");
    R(x, 62, 85, 4, 1, "#b388ff");
    R(x, 62, 87, 4, 1, "#7ee0d5");
    R(x, 62, 90, 3, 1, "#8d7aa8");
    // 脖子
    R(x, 34, 52, 12, 12, OUT);
    R(x, 36, 52, 8, 10, SKIN2);
    R(x, 36, 52, 8, 3, SKIN3);
    // 脸
    faceShape(x);
    // 中年发福的圆脸、双下巴
    P(x, [[18, 40], [23, 38], [25, 50], [22, 57], [17, 48]], OUT);
    P(x, [[19, 41], [22, 40], [23, 49], [21, 56], [18, 47]], SKIN2);
    P(x, [[58, 40], [62, 42], [63, 50], [60, 57], [56, 49]], OUT);
    P(x, [[58, 42], [60, 43], [61, 50], [59, 56], [56, 48]], SKIN2);
    P(x, [[27, 53], [54, 53], [51, 62], [42, 66], [32, 63], [27, 57]], OUT);
    P(x, [[30, 54], [51, 54], [48, 60], [42, 63], [34, 62], [30, 57]], SKIN2);
    R(x, 34, 59, 14, 1, withAlpha(SKIN3, 0.55));
    // 小眼睛 + 黑眼圈
    R(x, 27, 37, 7, 4, WHITE);
    R(x, 45, 37, 7, 4, WHITE);
    R(x, 29, 38, 3, 3, EYE_DARK);
    R(x, 47, 38, 3, 3, EYE_DARK);
    R(x, 29, 38, 1, 1, "#ffffff");
    R(x, 47, 38, 1, 1, "#ffffff");
    R(x, 26, 41, 8, 1, withAlpha("#5a4a66", 0.5));
    R(x, 44, 41, 8, 1, withAlpha("#5a4a66", 0.5));
    brows(x, 32, 7, hair, 0, true);
    // 心虚的笑 + 汗
    mouthGrin(x);
    R(x, 55, 29, 1, 3, "#9fe8f2");
    R(x, 56, 33, 1, 2, "#9fe8f2");
    R(x, 22, 32, 1, 2, "#9fe8f2");
    // 中年短发，发际线后移
    P(x, [[20, 31], [21, 19], [27, 10], [39, 6], [51, 8], [59, 17], [61, 30], [57, 23], [53, 20], [49, 24], [45, 19], [40, 24], [36, 19], [31, 25], [27, 21], [23, 29]], OUT);
    P(x, [[23, 29], [24, 19], [29, 12], [39, 9], [50, 11], [57, 18], [59, 28], [55, 22], [51, 20], [47, 24], [43, 20], [38, 25], [34, 21], [29, 26], [26, 22], [25, 28]], hair);
    // 高额头
    R(x, 30, 12, 16, 3, SKIN2);
    dither(x, 31, 13, 14, 5, withAlpha(SKIN3, 0.3), 2);
    R(x, 29, 15, 8, 1, hairHi);
    R(x, 43, 16, 7, 1, hairHi);
    R(x, 22, 24, 3, 7, "#2a2330");
    R(x, 58, 24, 3, 7, "#2a2330");
    // 胡茬
    x.save();
    x.globalAlpha = 0.3;
    for (let yy = 50; yy < 55; yy += 2) {
      for (let xx = 30; xx < 36; xx += 2) R(x, xx, yy, 1, 1, "#6e5a58");
      for (let xx = 45; xx < 51; xx += 2) R(x, xx, yy, 1, 1, "#6e5a58");
    }
    x.restore();
    // 眼镜？不戴，给个数据眼镜框在额头？保持无眼镜
    // 闪光
    R(x, 70, 22, 1, 4, withAlpha(purple, 0.8));
    R(x, 68, 24, 5, 1, withAlpha(purple, 0.8));
  }

  function portraitRaw(charId, mood) {
    const key = "portrait:" + charId + ":" + (mood || "normal");
    if (cache.has(key)) return cache.get(key);
    const ch = D.CHARS[charId];
    const c = make(80, 96);
    const x = c.getContext("2d");
    x.imageSmoothingEnabled = false;
    bgPortrait(x, ch);
    if (charId === "yi") drawYiPortrait(x, mood);
    else if (charId === "rui") drawRuiPortrait(x, mood);
    else if (charId === "ji") drawJiPortrait(x, mood);
    else if (charId === "peng") drawPengPortrait(x, mood);
    else if (charId === "bin") drawBinPortrait(x, mood);
    else drawTianPortrait(x, mood);
    // mood overlay for happy: close eyes + bigger smile handled cheaply
    if (mood === "happy") {
      // pixel sparkles and a warm rim
      x.save();
      x.globalAlpha = 0.55;
      R(x, 10, 12, 1, 6, "#fff1b8");
      R(x, 7, 15, 7, 1, "#fff1b8");
      R(x, 68, 56, 1, 5, "#fff1b8");
      R(x, 66, 58, 5, 1, "#fff1b8");
      x.restore();
    }
    if (mood === "hurt") {
      x.save();
      x.globalAlpha = 0.25;
      R(x, 0, 0, 80, 96, "#6b1626");
      x.restore();
    }
    cache.set(key, c);
    return c;
  }

  function paintPortrait(canvas, charId, mood) {
    if (!canvas) return;
    const src = portraitRaw(charId, mood);
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const scale = Math.max(1, Math.floor(Math.min(canvas.width / 80, canvas.height / 96)));
    const w = 80 * scale;
    const h = 96 * scale;
    const ox = Math.floor((canvas.width - w) / 2);
    const oy = Math.floor((canvas.height - h) / 2);
    ctx.fillStyle = "#0b0d16";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(src, ox, oy, w, h);
  }

  /* ============================================================
     局内小人
     ============================================================ */

  function spriteRaw(charId, frame) {
    const key = "sprite:" + charId + ":" + (frame || 0);
    if (cache.has(key)) return cache.get(key);
    const c = make(32, 40);
    const x = c.getContext("2d");
    x.imageSmoothingEnabled = false;
    const f = frame || 0;
    const bob = f === 1 ? -1 : f === 2 ? 0 : 0;
    const step = f === 1 ? 1 : f === 2 ? -1 : 0;

    if (charId === "yi") {
      const hair = "#1d4349", hi = "#32777a", skin = SKIN, outfit = "#235252", outfit2 = "#173b3b", gold = "#e7bd62";
      // legs
      R(x, 11, 32 + (step > 0 ? 0 : 0), 4, 7, OUT);
      R(x, 17, 32 + (step < 0 ? 0 : 0), 4, 7, OUT);
      R(x, 12, 32, 3, 6 - (step > 0 ? 1 : 0), "#2a2c3d");
      R(x, 17, 32, 3, 6 - (step < 0 ? 1 : 0), "#2a2c3d");
      R(x, 11, 37, 5, 2, "#101019");
      R(x, 17, 37, 5, 2, "#101019");
      // body
      R(x, 9, 21 + bob, 14, 12, OUT);
      R(x, 10, 22 + bob, 12, 10, outfit);
      R(x, 11, 22 + bob, 4, 9, outfit2);
      R(x, 16, 22 + bob, 5, 9, outfit);
      // shirt + tie
      R(x, 14, 22 + bob, 4, 3, "#f0e0c4");
      R(x, 15, 25 + bob, 2, 7, gold);
      // arms
      R(x, 7, 23 + bob, 3, 7, outfit2);
      R(x, 22, 23 + bob, 3, 7, outfit2);
      R(x, 8, 29 + bob, 3, 2, skin);
      R(x, 21, 29 + bob, 3, 2, skin);
      // clipboard
      R(x, 23, 27 + bob, 6, 8, OUT);
      R(x, 24, 28 + bob, 4, 6, "#a17345");
      R(x, 25, 29 + bob, 2, 4, "#f2e4c6");
      R(x, 25, 29 + bob, 2, 1, "#48b8d0");
      // head
      R(x, 8, 6 + bob, 16, 16, OUT);
      R(x, 9, 7 + bob, 14, 14, skin);
      // hair back
      P(x, [[7, 15 + bob], [8, 6 + bob], [13, 3 + bob], [23, 3 + bob], [26, 8 + bob], [25, 17 + bob], [22, 13 + bob], [10, 13 + bob], [9, 18 + bob]], hair);
      // face
      R(x, 11, 12 + bob, 2, 3, EYE_DARK);
      R(x, 19, 12 + bob, 2, 3, EYE_DARK);
      R(x, 11, 12 + bob, 1, 1, "#ffffff");
      R(x, 19, 12 + bob, 1, 1, "#ffffff");
      R(x, 14, 17 + bob, 4, 1, "#9c5a5f");
      // bangs
      P(x, [[8, 10 + bob], [9, 6 + bob], [14, 4 + bob], [22, 4 + bob], [25, 7 + bob], [25, 11 + bob], [21, 8 + bob], [18, 11 + bob], [15, 8 + bob], [12, 11 + bob], [10, 8 + bob]], hair);
      R(x, 11, 5 + bob, 6, 1, hi);
      // glasses
      R(x, 10, 11 + bob, 4, 1, gold);
      R(x, 18, 11 + bob, 4, 1, gold);
      R(x, 10, 14 + bob, 1, 1, gold);
      R(x, 21, 14 + bob, 1, 1, gold);
      R(x, 14, 12 + bob, 4, 1, gold);
    } else if (charId === "rui") {
      const hair = "#b85f3c", hi = "#e08557", skin = SKIN, hood = "#e25f4b", hood2 = "#a83a32", teal = "#58d8c3";
      // legs
      R(x, 11, 32, 4, 7, OUT);
      R(x, 17, 32, 4, 7, OUT);
      R(x, 12, 32, 3, 6 - (step > 0 ? 1 : 0), "#2d3044");
      R(x, 17, 32, 3, 6 - (step < 0 ? 1 : 0), "#2d3044");
      R(x, 11, 37, 5, 2, "#101019");
      R(x, 17, 37, 5, 2, "#101019");
      // wider hoodie body + belly
      R(x, 7, 21 + bob, 18, 12, OUT);
      R(x, 8, 22 + bob, 16, 10, hood);
      R(x, 9, 24 + bob, 4, 8, hood2);
      R(x, 19, 22 + bob, 5, 10, hood);
      R(x, 8, 29 + bob, 16, 3, hood2);
      R(x, 10, 30 + bob, 11, 1, hood);
      // hood
      R(x, 10, 20 + bob, 12, 3, hood2);
      R(x, 12, 19 + bob, 8, 2, "#f1d4b4");
      // strings
      R(x, 13, 22 + bob, 1, 6, "#f3e6cf");
      R(x, 18, 22 + bob, 1, 6, "#f3e6cf");
      // arms
      R(x, 5, 23 + bob, 3, 7, hood2);
      R(x, 24, 23 + bob, 3, 7, hood2);
      R(x, 6, 29 + bob, 3, 2, skin);
      R(x, 23, 29 + bob, 3, 2, skin);
      // head (wider, chubby cheeks)
      R(x, 7, 6 + bob, 18, 16, OUT);
      R(x, 8, 7 + bob, 16, 14, skin);
      R(x, 8, 15 + bob, 2, 3, SKIN2);
      R(x, 22, 15 + bob, 2, 3, SKIN2);
      // spiky hair
      P(x, [[6, 16 + bob], [7, 6 + bob], [11, 2 + bob], [16, 4 + bob], [20, 1 + bob], [25, 5 + bob], [27, 12 + bob], [24, 10 + bob], [22, 14 + bob], [19, 8 + bob], [16, 13 + bob], [13, 8 + bob], [10, 14 + bob], [8, 18 + bob]], hair);
      R(x, 17, 2 + bob, 1, 4, hair);
      R(x, 18, 1 + bob, 3, 1, hair);
      R(x, 12, 5 + bob, 7, 1, hi);
      // fitness headband
      R(x, 9, 8 + bob, 14, 2, "#2f7f86");
      R(x, 9, 8 + bob, 14, 1, "#7ee0d5");
      // eyes + glasses + grin
      R(x, 10, 12 + bob, 2, 3, EYE_DARK);
      R(x, 19, 12 + bob, 2, 3, EYE_DARK);
      R(x, 10, 12 + bob, 1, 1, "#ffffff");
      R(x, 19, 12 + bob, 1, 1, "#ffffff");
      R(x, 9, 11 + bob, 5, 1, "#6b4a2f");
      R(x, 18, 11 + bob, 5, 1, "#6b4a2f");
      R(x, 9, 15 + bob, 1, 1, "#6b4a2f");
      R(x, 22, 15 + bob, 1, 1, "#6b4a2f");
      R(x, 14, 12 + bob, 4, 1, "#6b4a2f");
      R(x, 14, 16 + bob, 4, 2, "#7a3038");
      R(x, 15, 16 + bob, 2, 1, "#fff4df");
      // sweat drop
      R(x, 25, 12 + bob, 1, 2, "#9fe8f2");
      // headphones at neck
      R(x, 7, 19 + bob, 4, 3, "#26293d");
      R(x, 21, 19 + bob, 4, 3, "#26293d");
      R(x, 8, 20 + bob, 2, 1, teal);
      R(x, 22, 20 + bob, 2, 1, teal);
      // wristband
      R(x, 23, 29 + bob, 3, 1, "#2f7f86");
      // laptop
      R(x, 23, 28 + bob, 7, 5, OUT);
      R(x, 24, 29 + bob, 5, 3, "#3b4160");
      R(x, 25, 30 + bob, 4, 2, "#65d7c7");
    } else if (charId === "peng") {
      const hair = "#211a28", hi = "#4b3b50", skin = SKIN, suit = "#3d3348", suit2 = "#292231", shirt = "#f2e4c6", gold = "#ffd166", red = "#c44550";
      // legs
      R(x, 10, 32, 5, 7, OUT);
      R(x, 17, 32, 5, 7, OUT);
      R(x, 11, 32, 4, 6 - (step > 0 ? 1 : 0), "#25202d");
      R(x, 17, 32, 4, 6 - (step < 0 ? 1 : 0), "#25202d");
      R(x, 10, 37, 6, 2, "#101019");
      R(x, 17, 37, 6, 2, "#101019");
      // 发福的身体
      R(x, 5, 20 + bob, 22, 13, OUT);
      R(x, 6, 21 + bob, 20, 11, suit);
      R(x, 7, 22 + bob, 5, 9, suit2);
      R(x, 20, 22 + bob, 5, 9, suit2);
      R(x, 7, 29 + bob, 18, 3, suit2);
      R(x, 9, 30 + bob, 13, 1, "#584866");
      // 衬衫 + 领带
      R(x, 13, 21 + bob, 6, 4, shirt);
      R(x, 15, 24 + bob, 2, 7, red);
      R(x, 15, 23 + bob, 2, 2, "#8e2636");
      // 手臂
      R(x, 4, 23 + bob, 3, 7, suit2);
      R(x, 25, 23 + bob, 3, 7, suit2);
      R(x, 5, 29 + bob, 3, 2, skin);
      R(x, 24, 29 + bob, 3, 2, skin);
      // 工牌
      R(x, 20, 26 + bob, 4, 4, gold);
      R(x, 21, 27 + bob, 2, 1, "#6b4a12");
      // 头（胖脸）
      R(x, 6, 5 + bob, 20, 17, OUT);
      R(x, 7, 6 + bob, 18, 15, skin);
      R(x, 7, 15 + bob, 2, 3, SKIN2);
      R(x, 23, 15 + bob, 2, 3, SKIN2);
      R(x, 9, 19 + bob, 14, 2, SKIN2);
      // 短黑发
      P(x, [[6, 14 + bob], [7, 5 + bob], [12, 2 + bob], [21, 2 + bob], [26, 6 + bob], [27, 13 + bob], [23, 10 + bob], [19, 7 + bob], [15, 10 + bob], [11, 7 + bob], [8, 12 + bob]], hair);
      R(x, 12, 4 + bob, 8, 1, hi);
      R(x, 8, 10 + bob, 2, 4, "#2a2331");
      R(x, 22, 10 + bob, 2, 4, "#2a2331");
      // 眼睛 + 金色细框眼镜
      R(x, 9, 11 + bob, 3, 3, EYE_DARK);
      R(x, 20, 11 + bob, 3, 3, EYE_DARK);
      R(x, 9, 11 + bob, 1, 1, "#ffffff");
      R(x, 20, 11 + bob, 1, 1, "#ffffff");
      R(x, 8, 10 + bob, 5, 1, gold);
      R(x, 8, 14 + bob, 5, 1, gold);
      R(x, 8, 10 + bob, 1, 5, gold);
      R(x, 12, 10 + bob, 1, 5, gold);
      R(x, 19, 10 + bob, 5, 1, gold);
      R(x, 19, 14 + bob, 5, 1, gold);
      R(x, 19, 10 + bob, 1, 5, gold);
      R(x, 23, 10 + bob, 1, 5, gold);
      R(x, 13, 12 + bob, 6, 1, gold);
      // 笑容 + 双下巴
      R(x, 14, 17 + bob, 5, 1, "#8a4a50");
      R(x, 15, 18 + bob, 3, 1, "#8a4a50");
      R(x, 12, 19 + bob, 9, 1, withAlpha(SKIN3, 0.55));
      // SKILL 督办板
      R(x, 23, 26 + bob, 8, 9, OUT);
      R(x, 24, 27 + bob, 6, 7, "#d8c7a4");
      R(x, 25, 28 + bob, 4, 1, red);
      R(x, 25, 30 + bob, 3, 1, "#8d826c");
      R(x, 25, 32 + bob, 4, 1, "#8d826c");
      R(x, 22, 25 + bob, 4, 2, gold);
    } else if (charId === "bin") {
      const hair = "#241b20", hairHi = "#4d3940", skin = SKIN, tank = "#f4eee2", tank2 = "#d8cfc0", shirt = "#3d6fa8", shirt2 = "#2a4d78", blue = "#6ba8ff";
      // 腿
      R(x, 10, 31, 5, 8, OUT);
      R(x, 17, 31, 5, 8, OUT);
      R(x, 11, 31, 4, 6 - (step > 0 ? 1 : 0), "#2a4d78");
      R(x, 17, 31, 4, 6 - (step < 0 ? 1 : 0), "#2a4d78");
      R(x, 10, 37, 6, 3, "#f4eee2");
      R(x, 17, 37, 6, 3, "#f4eee2");
      R(x, 10, 39, 6, 1, "#101019");
      R(x, 17, 39, 6, 1, "#101019");
      // 宽肩 + 背心
      R(x, 5, 20 + bob, 22, 13, OUT);
      R(x, 6, 21 + bob, 20, 11, shirt);
      R(x, 9, 21 + bob, 14, 11, tank);
      R(x, 11, 22 + bob, 10, 3, tank2);
      R(x, 9, 21 + bob, 14, 1, "#fffaf0");
      // 胸肌和腹肌
      R(x, 12, 26 + bob, 8, 1, "#d8cfc0");
      R(x, 15, 27 + bob, 2, 4, tank2);
      R(x, 13, 29 + bob, 6, 1, "#d8cfc0");
      // 敞开的衬衫边
      R(x, 6, 21 + bob, 3, 9, shirt2);
      R(x, 23, 21 + bob, 3, 9, shirt2);
      // 手臂（肱二头肌）
      R(x, 4, 23 + bob, 4, 6, skin);
      R(x, 24, 23 + bob, 4, 6, skin);
      R(x, 4, 22 + bob, 4, 2, "#ffd7bb");
      R(x, 24, 22 + bob, 4, 2, "#ffd7bb");
      R(x, 5, 29 + bob, 3, 2, SKIN2);
      R(x, 24, 29 + bob, 3, 2, SKIN2);
      // 毛巾
      R(x, 10, 19 + bob, 12, 2, "#c9d4dd");
      R(x, 11, 20 + bob, 10, 1, "#e7edf2");
      // 头
      R(x, 7, 5 + bob, 18, 16, OUT);
      R(x, 8, 6 + bob, 16, 14, skin);
      // 短黑发
      P(x, [[6, 15 + bob], [7, 6 + bob], [12, 2 + bob], [20, 2 + bob], [26, 6 + bob], [27, 13 + bob], [23, 9 + bob], [19, 7 + bob], [15, 10 + bob], [11, 7 + bob], [8, 12 + bob]], hair);
      R(x, 12, 4 + bob, 7, 1, hairHi);
      R(x, 8, 10 + bob, 2, 4, "#2d2228");
      R(x, 22, 10 + bob, 2, 4, "#2d2228");
      // 眼睛 + 自信笑
      R(x, 10, 11 + bob, 2, 3, EYE_DARK);
      R(x, 20, 11 + bob, 2, 3, EYE_DARK);
      R(x, 10, 11 + bob, 1, 1, "#ffffff");
      R(x, 20, 11 + bob, 1, 1, "#ffffff");
      R(x, 9, 10 + bob, 4, 1, "#3a2b30");
      R(x, 19, 10 + bob, 4, 1, "#3a2b30");
      R(x, 13, 16 + bob, 6, 1, "#8a4a50");
      R(x, 14, 17 + bob, 3, 1, "#8a4a50");
      // 汗滴 + B 胸标
      R(x, 25, 12 + bob, 1, 2, "#9fe8f2");
      R(x, 7, 29 + bob, 3, 3, blue);
      R(x, 8, 30 + bob, 1, 1, "#fff1e8");
      // 哑铃
      R(x, 25, 29 + bob, 6, 2, "#aab4c2");
      R(x, 24, 27 + bob, 3, 6, "#6d7583");
      R(x, 30, 27 + bob, 3, 6, "#6d7583");
    } else if (charId === "tian") {
      const hair = "#2a2330", hairHi = "#4c4058", skin = SKIN, shirt = "#3b3352", shirt2 = "#2a243c", tee = "#1f2438", purple = "#b388ff", teal = "#7ee0d5";
      // 腿
      R(x, 10, 32, 5, 7, OUT);
      R(x, 17, 32, 5, 7, OUT);
      R(x, 11, 32, 4, 6 - (step > 0 ? 1 : 0), "#25202d");
      R(x, 17, 32, 4, 6 - (step < 0 ? 1 : 0), "#25202d");
      R(x, 10, 37, 6, 2, "#101019");
      R(x, 17, 37, 6, 2, "#101019");
      // 发福身体 + 外套
      R(x, 5, 20 + bob, 22, 13, OUT);
      R(x, 6, 21 + bob, 20, 11, shirt);
      R(x, 9, 21 + bob, 14, 11, tee);
      R(x, 7, 29 + bob, 18, 3, shirt2);
      // AI 胸标
      R(x, 17, 25 + bob, 5, 4, teal);
      R(x, 18, 26 + bob, 1, 1, "#10121e");
      R(x, 20, 26 + bob, 1, 1, "#10121e");
      R(x, 19, 27 + bob, 2, 1, "#10121e");
      // 工牌
      P(x, [[13, 21 + bob], [14, 26 + bob], [15, 31 + bob], [16, 26 + bob]], purple);
      R(x, 14, 28 + bob, 3, 3, "#f2e8d1");
      // 手臂
      R(x, 4, 23 + bob, 3, 7, shirt2);
      R(x, 25, 23 + bob, 3, 7, shirt2);
      R(x, 5, 29 + bob, 3, 2, skin);
      R(x, 24, 29 + bob, 3, 2, skin);
      // 头（圆脸）
      R(x, 6, 5 + bob, 20, 17, OUT);
      R(x, 7, 6 + bob, 18, 15, skin);
      R(x, 7, 15 + bob, 2, 3, SKIN2);
      R(x, 23, 15 + bob, 2, 3, SKIN2);
      R(x, 9, 19 + bob, 14, 2, SKIN2);
      // 后移的发际线 + 中年短发
      P(x, [[6, 14 + bob], [8, 7 + bob], [14, 4 + bob], [23, 5 + bob], [26, 9 + bob], [27, 15 + bob], [23, 10 + bob], [19, 8 + bob], [15, 9 + bob], [11, 8 + bob], [8, 12 + bob]], hair);
      R(x, 12, 8 + bob, 9, 2, skin); // 高额头
      R(x, 9, 12 + bob, 2, 4, hair);
      R(x, 23, 12 + bob, 2, 4, hair);
      R(x, 13, 5 + bob, 7, 1, hairHi);
      // 眼睛 + 心虚笑
      R(x, 9, 12 + bob, 3, 2, EYE_DARK);
      R(x, 19, 12 + bob, 3, 2, EYE_DARK);
      R(x, 9, 12 + bob, 1, 1, "#ffffff");
      R(x, 19, 12 + bob, 1, 1, "#ffffff");
      R(x, 8, 11 + bob, 4, 1, hair);
      R(x, 19, 11 + bob, 4, 1, hair);
      R(x, 13, 17 + bob, 6, 1, "#8a4a50");
      R(x, 14, 18 + bob, 3, 1, "#8a4a50");
      R(x, 24, 13 + bob, 1, 2, "#9fe8f2");
      // 手机相册
      R(x, 24, 26 + bob, 7, 8, OUT);
      R(x, 25, 27 + bob, 5, 6, "#101828");
      R(x, 26, 28 + bob, 2, 2, "#ff9bbd");
      R(x, 28, 28 + bob, 1, 2, "#b388ff");
      R(x, 26, 31 + bob, 3, 1, teal);
      // 婚戒
      R(x, 24, 31 + bob, 3, 1, "#e8b64c");
    } else {
      const hair = "#252430", hi = "#555266", skin = SKIN, coat = "#4d3d6e", coat2 = "#322849", green = "#7fd8a5";
      // legs
      R(x, 11, 32, 4, 7, OUT);
      R(x, 17, 32, 4, 7, OUT);
      R(x, 12, 32, 3, 6 - (step > 0 ? 1 : 0), "#26252f");
      R(x, 17, 32, 3, 6 - (step < 0 ? 1 : 0), "#26252f");
      R(x, 11, 37, 5, 2, "#101019");
      R(x, 17, 37, 5, 2, "#101019");
      // wider middle-aged body + belly
      R(x, 7, 21 + bob, 18, 12, OUT);
      R(x, 8, 22 + bob, 16, 10, coat);
      R(x, 9, 22 + bob, 4, 9, coat2);
      R(x, 18, 22 + bob, 6, 9, coat);
      R(x, 8, 29 + bob, 16, 3, coat2);
      R(x, 10, 30 + bob, 11, 1, "#5d4b7d");
      // collar + zipper
      R(x, 12, 21 + bob, 8, 2, coat2);
      R(x, 15, 23 + bob, 2, 8, green);
      // arms
      R(x, 5, 23 + bob, 3, 7, coat2);
      R(x, 24, 23 + bob, 3, 7, coat2);
      R(x, 6, 29 + bob, 3, 2, skin);
      R(x, 23, 29 + bob, 3, 2, skin);
      // head (wider, chubby cheeks)
      R(x, 7, 6 + bob, 18, 16, OUT);
      R(x, 8, 7 + bob, 16, 14, skin);
      R(x, 8, 15 + bob, 2, 3, SKIN2);
      R(x, 22, 15 + bob, 2, 3, SKIN2);
      // slicked-back hair, high forehead
      P(x, [[6, 12 + bob], [7, 5 + bob], [12, 3 + bob], [22, 3 + bob], [26, 7 + bob], [27, 12 + bob], [23, 9 + bob], [20, 7 + bob], [16, 9 + bob], [12, 7 + bob], [9, 12 + bob]], hair);
      R(x, 10, 4 + bob, 8, 1, hi);
      R(x, 8, 12 + bob, 2, 6, "#32303d");
      R(x, 23, 12 + bob, 2, 6, "#32303d");
      R(x, 8, 15 + bob, 1, 3, "#777286");
      R(x, 24, 15 + bob, 1, 3, "#8d889c");
      // eyes, no glasses
      R(x, 10, 12 + bob, 2, 2, "#7fbf8a");
      R(x, 19, 12 + bob, 2, 2, "#7fbf8a");
      R(x, 10, 12 + bob, 1, 1, "#d8ffdf");
      R(x, 19, 12 + bob, 1, 1, "#d8ffdf");
      R(x, 14, 17 + bob, 4, 1, "#8a5b5e");
      // stubble / age
      R(x, 12, 19 + bob, 1, 1, "#6e5a58");
      R(x, 16, 20 + bob, 1, 1, "#6e5a58");
      R(x, 20, 19 + bob, 1, 1, "#6e5a58");
      // wrench
      R(x, 24, 24 + bob, 2, 9, "#aab4c2");
      R(x, 23, 23 + bob, 4, 3, "#7e8796");
      R(x, 24, 32 + bob, 3, 2, "#6d7583");
      // mug
      R(x, 5, 30 + bob, 5, 5, "#f2ead8");
      R(x, 6, 30 + bob, 3, 1, "#6b3f2a");
      R(x, 10, 31 + bob, 2, 2, "#e4d7c1");
      R(x, 6, 28 + bob, 1, 2, "#d8d3ca");
    }

    // rim light
    x.save();
    x.globalAlpha = 0.28;
    R(x, 8, 5 + bob, 17, 1, "#fff5d8");
    R(x, 8, 6 + bob, 1, 10, "#fff5d8");
    x.restore();
    cache.set(key, c);
    return c;
  }

  /* ============================================================
     怪物
     ============================================================ */

  function enemyRaw(type, frame) {
    const key = "enemy:" + type + ":" + (frame || 0);
    if (cache.has(key)) return cache.get(key);
    const et = D.ENEMY_TYPES[type] || D.ENEMY_TYPES.bug;
    const big = type === "elite" ? 1 : 0;
    const boss = type === "boss" || type === "okr";
    const W = boss ? 80 : big ? 48 : 32;
    const H = boss ? 80 : big ? 48 : 32;
    const c = make(W, H);
    const x = c.getContext("2d");
    x.imageSmoothingEnabled = false;
    const f = frame || 0;
    const flap = f === 1 ? -2 : 0;

    if (type === "bug") {
      // paper wings
      P(x, [[11, 12], [3, 8 + flap], [2, 17], [10, 18]], "#e9dfc3");
      R(x, 3, 9 + flap, 8, 1, "#fff8e6");
      P(x, [[21, 12], [29, 8 + flap], [30, 17], [22, 18]], "#e9dfc3");
      R(x, 22, 9 + flap, 7, 1, "#fff8e6");
      // legs
      R(x, 9, 24, 2, 5, OUT);
      R(x, 15, 24, 2, 5, OUT);
      R(x, 21, 24, 2, 5, OUT);
      R(x, 8, 27, 3, 1, "#7e5aa8");
      R(x, 21, 27, 3, 1, "#7e5aa8");
      // body
      circle(x, 16, 18, 9, OUT);
      circle(x, 16, 18, 8, "#8a64c4");
      circle(x, 13, 16, 4, "#a982e0");
      R(x, 10, 21, 12, 3, "#6f4ea8");
      // head
      circle(x, 16, 11, 6, OUT);
      circle(x, 16, 11, 5, "#a982e0");
      R(x, 12, 9, 2, 3, OUT);
      R(x, 18, 9, 2, 3, OUT);
      R(x, 12, 9, 1, 1, "#ff6b78");
      R(x, 19, 9, 1, 1, "#ff6b78");
      // antenna
      R(x, 13, 4, 1, 3, OUT);
      R(x, 11, 3, 2, 1, OUT);
      R(x, 19, 4, 1, 3, OUT);
      R(x, 20, 3, 2, 1, OUT);
      // "new" sticky
      R(x, 20, 17, 7, 6, "#ffd166");
      R(x, 21, 18, 3, 1, "#8f5e19");
      R(x, 21, 20, 4, 1, "#8f5e19");
      // shine
      R(x, 12, 12, 2, 1, "#d9c4ff");
    } else if (type === "bat") {
      const w = 9;
      P(x, [[11, 13], [2, 8 + flap], [1, 18], [10, 19]], "#7d3147");
      P(x, [[21, 13], [30, 8 + flap], [31, 18], [22, 19]], "#7d3147");
      R(x, 2, 10 + flap, 8, 2, "#a84a5f");
      R(x, 2, 13 + flap, 5, 2, "#a84a5f");
      R(x, 23, 10 + flap, 7, 2, "#a84a5f");
      R(x, 25, 13 + flap, 5, 2, "#a84a5f");
      // envelope body
      R(x, 10, 11, 12, 11, OUT);
      R(x, 11, 12, 10, 9, "#f1e5c9");
      P(x, [[11, 12], [16, 17], [21, 12]], "#d9c8a7");
      R(x, 16, 16, 1, 2, "#b8a483");
      // eyes
      R(x, 13, 14, 2, 2, OUT);
      R(x, 18, 14, 2, 2, OUT);
      R(x, 13, 14, 1, 1, "#ff6b78");
      R(x, 19, 14, 1, 1, "#ff6b78");
      // badge
      R(x, 23, 18, 6, 6, "#ff5d73");
      R(x, 24, 19, 4, 1, "#fff1e8");
      R(x, 24, 21, 3, 1, "#fff1e8");
      R(x, 24, 20, 1, 1, "#fff1e8");
    } else if (type === "ghost") {
      // wavy sheet
      P(x, [[8, 25], [7, 10], [12, 4], [21, 3], [26, 9], [26, 20], [24, 25], [22, 22], [20, 27], [17, 23], [14, 28], [11, 24]], OUT);
      P(x, [[9, 24], [9, 11], [13, 6], [20, 5], [24, 10], [24, 21], [23, 23], [21, 20], [19, 24], [17, 21], [14, 25], [12, 22]], "#cfe9e4");
      R(x, 11, 7, 10, 2, "#f4fffb");
      // tie
      P(x, [[16, 14], [19, 14], [19, 19], [17, 22], [15, 19]], "#2f5960");
      R(x, 15, 14, 2, 2, "#24454a");
      // eyes
      R(x, 12, 11, 3, 4, OUT);
      R(x, 20, 11, 3, 4, OUT);
      R(x, 13, 12, 1, 2, "#7ee0d5");
      R(x, 21, 12, 1, 2, "#7ee0d5");
      // mouth
      R(x, 16, 19, 3, 2, "#3b6d70");
      // remote
      R(x, 23, 17, 4, 7, "#323846");
      R(x, 24, 18, 2, 1, "#ff6b78");
      R(x, 24, 20, 2, 1, "#7ee0d5");
    } else if (type === "printer") {
      // shadow
      R(x, 5, 27, 23, 3, "#0b0b12");
      // body
      R(x, 5, 11, 22, 17, OUT);
      R(x, 6, 12, 20, 15, "#cfc6b2");
      R(x, 6, 12, 20, 4, "#e7dfcd");
      R(x, 8, 16, 16, 7, "#31323e");
      // face
      R(x, 9, 17, 3, 2, "#ff6b78");
      R(x, 20, 17, 3, 2, "#ff6b78");
      R(x, 11, 21, 10, 1, "#ff6b78");
      R(x, 9, 20, 2, 1, "#ff6b78");
      R(x, 21, 20, 2, 1, "#ff6b78");
      // paper
      R(x, 10, 5, 12, 7, "#f8efd8");
      R(x, 11, 6, 10, 1, "#b8b3a6");
      R(x, 11, 8, 8, 1, "#b8b3a6");
      R(x, 11, 10, 10, 1, "#b8b3a6");
      // paper tongue
      R(x, 12, 24, 8, 6, "#f8efd8");
      R(x, 13, 25, 6, 1, "#b8b3a6");
      R(x, 13, 27, 4, 1, "#b8b3a6");
      // wheels
      R(x, 7, 28, 4, 3, "#262633");
      R(x, 21, 28, 4, 3, "#262633");
      R(x, 8, 29, 2, 1, "#5c6073");
      R(x, 22, 29, 2, 1, "#5c6073");
      // light
      R(x, 24, 13, 1, 2, "#65ffb0");
    } else if (type === "zombie") {
      // arms
      R(x, 3, 17, 8, 3, OUT);
      R(x, 4, 18, 6, 2, "#d8a37f");
      R(x, 21, 17, 8, 3, OUT);
      R(x, 22, 18, 6, 2, "#d8a37f");
      // cup body
      P(x, [[10, 11], [22, 11], [24, 26], [8, 26]], OUT);
      P(x, [[11, 12], [21, 12], [22, 24], [10, 24]], "#e8dcc4");
      R(x, 11, 17, 10, 4, "#b97d4f");
      R(x, 12, 18, 8, 2, "#8f5634");
      // lid
      R(x, 8, 8, 16, 4, OUT);
      R(x, 9, 9, 14, 2, "#cfc4ad");
      R(x, 14, 6, 4, 3, "#a89d88");
      // eyes
      R(x, 12, 13, 3, 2, OUT);
      R(x, 18, 13, 3, 2, OUT);
      R(x, 12, 13, 1, 1, "#ff6b78");
      R(x, 19, 13, 1, 1, "#ff6b78");
      R(x, 15, 21, 3, 2, "#6e4b3a");
      // steam
      R(x, 14, 2, 1, 3, "#b9d8cf");
      R(x, 18, 1, 1, 4, "#b9d8cf");
      R(x, 21, 3, 1, 2, "#b9d8cf");
      // stains
      R(x, 12, 22, 2, 1, "#a66a42");
      R(x, 18, 23, 1, 1, "#a66a42");
    } else if (type === "exploder") {
      // wings
      P(x, [[11, 12], [4, 8 + flap], [3, 16], [10, 17]], "#f0c9b2");
      P(x, [[21, 12], [28, 8 + flap], [29, 16], [22, 17]], "#f0c9b2");
      // body
      circle(x, 16, 18, 9, OUT);
      circle(x, 16, 18, 8, "#d94a4f");
      circle(x, 14, 16, 3, "#f06c62");
      R(x, 9, 21, 14, 3, "#a82e3a");
      // eyes
      R(x, 11, 15, 3, 3, OUT);
      R(x, 19, 16, 3, 3, OUT);
      R(x, 12, 16, 1, 1, "#ffe6a7");
      R(x, 20, 17, 1, 1, "#ffe6a7");
      // bomb
      circle(x, 16, 18, 4, "#3a2b33");
      R(x, 16, 13, 1, 2, "#8f6a45");
      R(x, 17, 11, 2, 2, "#ffcf5c");
      R(x, 19, 10, 1, 1, "#fff1b8");
      // warning
      R(x, 23, 21, 5, 5, "#ffd166");
      R(x, 25, 22, 1, 2, "#3a2b33");
      R(x, 25, 24, 1, 1, "#3a2b33");
    } else if (type === "elite") {
      // big humanoid - 背锅侠
      // shadow
      R(x, 8, 43, 32, 4, "#080810");
      // legs
      R(x, 15, 34, 7, 9, OUT);
      R(x, 27, 34, 7, 9, OUT);
      R(x, 16, 35, 5, 8, "#1e2735");
      R(x, 28, 35, 5, 8, "#1e2735");
      R(x, 14, 42, 9, 3, "#0d1018");
      R(x, 26, 42, 9, 3, "#0d1018");
      // body
      P(x, [[10, 43], [11, 24], [17, 18], [31, 18], [37, 24], [38, 43]], OUT);
      P(x, [[12, 42], [13, 25], [18, 20], [30, 20], [35, 25], [36, 42]], "#3b4a5e");
      R(x, 19, 20, 10, 4, "#e3d8bd");
      R(x, 22, 24, 4, 16, "#1c2533");
      // tie
      P(x, [[23, 23], [26, 23], [26, 29], [24, 33], [22, 29]], "#c44550");
      // arms
      P(x, [[12, 24], [7, 29], [9, 35], [13, 32]], OUT);
      P(x, [[36, 24], [41, 29], [39, 35], [35, 32]], OUT);
      R(x, 8, 29, 4, 7, "#2b3747");
      R(x, 37, 29, 4, 7, "#2b3747");
      // head
      R(x, 15, 7, 18, 15, OUT);
      R(x, 16, 8, 16, 13, "#d8a27f");
      // hair
      P(x, [[13, 10], [15, 5], [23, 3], [32, 5], [34, 11], [30, 9], [26, 13], [22, 8], [18, 13], [15, 9]], "#26212c");
      // eyes angry
      R(x, 18, 12, 4, 2, OUT);
      R(x, 27, 12, 4, 2, OUT);
      R(x, 19, 12, 2, 1, "#ff6b5c");
      R(x, 28, 12, 2, 1, "#ff6b5c");
      P(x, [[17, 10], [22, 11]], "#26212c");
      P(x, [[31, 10], [26, 11]], "#26212c");
      R(x, 23, 17, 4, 2, "#6e3039");
      // wok on back
      circle(x, 38, 25, 10, OUT);
      circle(x, 38, 25, 9, "#4b4f5b");
      circle(x, 38, 25, 7, "#2f333d");
      R(x, 31, 18, 13, 2, "#666b78");
      // papers
      R(x, 5, 16, 7, 9, "#f2e8d1");
      R(x, 6, 18, 5, 1, "#b0a88f");
      R(x, 6, 20, 4, 1, "#b0a88f");
      R(x, 6, 22, 5, 1, "#b0a88f");
      R(x, 42, 34, 5, 7, "#f2e8d1");
      R(x, 43, 36, 3, 1, "#b0a88f");
      // label
      R(x, 19, 0, 11, 3, "#ff5d73");
      R(x, 20, 1, 9, 1, "#fff1e8");
    } else if (boss) {
      // 周报吞噬者 / OKR 吞星者
      const okr = type === "okr";
      const bodyFill = okr ? "#3b2c4d" : "#d9cdb3";
      const layerA = okr ? "#2a1f3a" : "#c9bda4";
      const layerB = okr ? "#4b3762" : "#eee4cd";
      const lineA = okr ? "#7d6295" : "#a99e85";
      const lineB = okr ? "#9c7fb8" : "#b8ad95";
      const faceFill = okr ? "#150f1e" : "#1b1822";
      const eyeFill = okr ? "#ffd166" : "#ff5d73";
      const pupil = okr ? "#fff1b8" : "#ffe6a7";
      const tieFill = okr ? "#c44550" : "#8e2636";
      R(x, 12, 68, 56, 8, "#07070d");
      // tentacles
      for (let i = 0; i < 5; i++) {
        const tx = 12 + i * 12;
        P(x, [[tx, 58], [tx - 5, 72 + (i % 2) * 4], [tx + 2, 78], [tx + 7, 68]], okr ? "#2a1430" : "#261f2a");
        R(x, tx - 2, 68, 5, 2, okr ? "#6b2b45" : "#4a3848");
      }
      // body stack of reports
      P(x, [[14, 60], [12, 34], [20, 16], [42, 10], [61, 20], [68, 40], [64, 62]], OUT);
      P(x, [[17, 58], [15, 35], [22, 19], [42, 13], [58, 22], [64, 40], [60, 59]], bodyFill);
      // paper layers
      for (let i = 0; i < 5; i++) {
        const yy = 22 + i * 7;
        R(x, 19 + (i % 2) * 2, yy, 40 - i * 2, 6, i % 2 ? layerA : layerB);
        R(x, 22, yy + 2, 12, 1, lineA);
        R(x, 22, yy + 4, 20, 1, lineB);
      }
      // face
      R(x, 27, 24, 28, 22, faceFill);
      R(x, 31, 30, 7, 5, eyeFill);
      R(x, 45, 30, 7, 5, eyeFill);
      R(x, 33, 32, 3, 1, pupil);
      R(x, 47, 32, 3, 1, pupil);
      P(x, [[31, 40], [37, 44], [43, 40], [49, 44], [53, 39], [47, 49], [37, 49]], "#6e1f2c");
      R(x, 34, 41, 4, 1, "#fff1e8");
      R(x, 44, 41, 4, 1, "#fff1e8");
      R(x, 38, 46, 5, 2, "#b33645");
      // tie
      P(x, [[39, 50], [43, 50], [43, 58], [41, 64], [39, 58]], tieFill);
      // crown
      P(x, [[26, 15], [28, 4], [33, 10], [38, 2], [43, 10], [49, 4], [52, 15]], "#ffd166");
      P(x, [[29, 13], [30, 8], [34, 12], [38, 7], [42, 12], [48, 8], [49, 13]], "#ffb84c");
      R(x, 38, 11, 2, 2, okr ? "#fff1b8" : "#ff6b78");
      // KPI / OKR stamp
      R(x, 50, 52, 13, 8, okr ? "#7a1f63" : "#a83242");
      R(x, 52, 54, 9, 1, "#ffd7d7");
      R(x, 52, 56, 6, 1, "#ffd7d7");
      // paper shreds
      R(x, 5, 28, 6, 8, "#f2e8d1");
      R(x, 6, 30, 4, 1, "#b0a88f");
      R(x, 67, 46, 6, 8, "#f2e8d1");
      R(x, 68, 48, 4, 1, "#b0a88f");
      // energy / OKR ring
      R(x, 24, 8, 1, 4, "#ffd166");
      R(x, 22, 10, 5, 1, "#ffd166");
      if (okr) {
        R(x, 14, 20, 2, 2, "#ffd166");
        R(x, 62, 26, 2, 2, "#ff6b78");
        R(x, 10, 46, 2, 2, "#ffd166");
        R(x, 66, 54, 2, 2, "#ff6b78");
      }
    }

    cache.set(key, c);
    return c;
  }

  /* ============================================================
     办公场景
     ============================================================ */

  const WORLD = { w: 2400, h: 1600 };

  function drawDesk(x, px, py, w, h, seed, pal, variant) {
    const r = seedRand(seed);
    // shadow
    R(x, px + 8, py + 10, w + 6, h, "rgba(4,5,10,.28)");
    // top
    R(x, px - 2, py - 2, w + 4, h + 4, "#0b0c13");
    R(x, px, py, w, h, variant === 1 ? "#5b4a3e" : variant === 2 ? "#3f4d5c" : "#6b5747");
    R(x, px + 2, py + 2, w - 4, 4, "rgba(255,255,255,.08)");
    R(x, px + 2, py + h - 7, w - 4, 5, "rgba(0,0,0,.22)");
    // legs
    R(x, px + 5, py + h, 5, 10, "#1a1820");
    R(x, px + w - 10, py + h, 5, 10, "#1a1820");
    // monitor
    const mw = Math.min(58, w * 0.44);
    const mx = px + 12;
    const my = py + 10;
    R(x, mx - 2, my - 2, mw + 4, 34, "#0a0b12");
    R(x, mx, my, mw, 30, "#1e2634");
    R(x, mx + 2, my + 2, mw - 4, 25, r() > 0.4 ? "#2c5a63" : "#3b3458");
    // code lines
    for (let i = 0; i < 5; i++) {
      R(x, mx + 4, my + 5 + i * 4, 4 + Math.floor(r() * (mw - 14)), 1, i % 2 ? "#7ee0c8" : "#88a6d8");
    }
    R(x, mx + mw / 2 - 4, my + 30, 8, 6, "#11131c");
    R(x, mx + mw / 2 - 10, my + 36, 20, 2, "#0a0b12");
    // keyboard
    R(x, px + 14, py + h - 22, 42, 10, "#20222d");
    for (let i = 0; i < 4; i++) for (let j = 0; j < 9; j++) R(x, px + 16 + j * 4, py + h - 20 + i * 2, 3, 1, "#3b4052");
    // mouse
    R(x, px + 62, py + h - 20, 6, 8, "#2b2e3c");
    R(x, px + 64, py + h - 19, 2, 3, "#4d5369");
    // mug
    const mx2 = px + w - 30;
    R(x, mx2, py + 9, 8, 8, "#e7dfcc");
    R(x, mx2, py + 9, 8, 2, "#8f5a37");
    R(x, mx2 + 8, py + 11, 3, 4, "#d3c9b4");
    R(x, mx2 + 2, py + 6, 1, 3, "rgba(210,230,225,.35)");
    // papers
    if (r() > 0.35) {
      ctxPaper(x, px + 8 + Math.floor(r() * (w - 30)), py + h - 40, r);
    }
    // sticky notes
    if (r() > 0.5) {
      R(x, px + w - 22, py + 18, 8, 8, r() > 0.5 ? "#ffd166" : "#ff9eb1");
      R(x, px + w - 20, py + 20, 4, 1, "#6b5132");
      R(x, px + w - 20, py + 22, 3, 1, "#6b5132");
    }
  }

  function ctxPaper(x, px, py, r) {
    R(x, px, py, 12, 15, "#e9dfc5");
    R(x, px + 2, py + 2, 8, 1, "#b3a98f");
    R(x, px + 2, py + 5, 6, 1, "#b3a98f");
    R(x, px + 2, py + 8, 8, 1, "#b3a98f");
    R(x, px + 2, py + 11, 4, 1, "#b3a98f");
  }

  function drawPlant(x, px, py, s, seed) {
    const r = seedRand(seed);
    R(x, px + 6, py + 22, 18, 10, "#2a2528");
    R(x, px + 8, py + 24, 14, 6, "#3d3332");
    R(x, px + 10, py + 26, 10, 2, "#56463d");
    for (let i = 0; i < 9; i++) {
      const a = -1.2 + i * 0.28 + r() * 0.15;
      const len = 12 + r() * 13;
      const ex = px + 15 + Math.cos(a) * len;
      const ey = py + 22 + Math.sin(a) * len;
      P(x, [[px + 15, py + 23], [ex - 3, ey - 2], [ex, ey + 2], [px + 15, py + 24]], i % 3 === 0 ? "#3c7a63" : "#2f6655");
      P(x, [[px + 15, py + 23], [ex - 2, ey - 1], [ex + 1, ey]], "#58a07d");
    }
  }

  function drawCabinet(x, px, py, w, h, pal) {
    R(x, px + 4, py + 5, w + 4, h, "rgba(0,0,0,.25)");
    R(x, px, py, w, h, "#0a0b12");
    R(x, px + 1, py + 1, w - 2, h - 2, pal.prop);
    for (let i = 1; i < 4; i++) {
      R(x, px + 3, py + i * (h / 4), w - 6, 1, "#151722");
      R(x, px + w / 2 - 5, py + i * (h / 4) - 5, 10, 2, "#8b93a8");
    }
    R(x, px + 3, py + 3, w - 6, 2, "rgba(255,255,255,.08)");
  }

  function drawServer(x, px, py, pal) {
    R(x, px + 4, py + 6, 36, 72, "rgba(0,0,0,.3)");
    R(x, px, py, 34, 72, "#0a0b12");
    R(x, px + 2, py + 2, 30, 68, "#232a3a");
    for (let i = 0; i < 8; i++) {
      R(x, px + 4, py + 5 + i * 8, 26, 6, "#151a26");
      R(x, px + 5, py + 6 + i * 8, 3, 1, i % 3 === 0 ? "#ff6b78" : "#65ffb0");
      R(x, px + 9, py + 6 + i * 8, 18, 1, "#2f3a50");
      for (let j = 0; j < 3; j++) R(x, px + 9 + j * 6, py + 9 + i * 8, 4, 1, "#3e4b66");
    }
  }

  function drawWhiteboard(x, px, py, pal) {
    R(x, px + 5, py + 5, 104, 66, "rgba(0,0,0,.25)");
    R(x, px, py, 100, 64, "#0b0c13");
    R(x, px + 2, py + 2, 96, 60, "#d7d9d0");
    R(x, px + 6, py + 6, 36, 4, "#4f6a8a");
    for (let i = 0; i < 5; i++) {
      R(x, px + 8, py + 16 + i * 7, 20 + (i * 13) % 50, 2, i % 2 ? "#c05858" : "#4f6a8a");
    }
    P(x, [[px + 60, py + 14], [px + 78, py + 26], [px + 66, py + 36]], "#4f6a8a");
    P(x, [[px + 60, py + 14], [px + 78, py + 26], [px + 66, py + 36]], "rgba(79,106,138,.3)");
    R(x, px + 60, py + 40, 22, 1, "#4f6a8a");
    R(x, px + 60, py + 44, 16, 1, "#c05858");
    // legs
    R(x, px + 4, py + 64, 3, 12, "#20222c");
    R(x, px + 92, py + 64, 3, 12, "#20222c");
  }

  function drawCooler(x, px, py) {
    R(x, px + 5, py + 8, 22, 50, "rgba(0,0,0,.25)");
    R(x, px, py, 22, 52, "#0a0b12");
    R(x, px + 2, py + 2, 18, 48, "#d8dee3");
    R(x, px + 2, py + 2, 18, 18, "#8fd2e3");
    R(x, px + 4, py + 4, 14, 14, "#4a9dc2");
    R(x, px + 6, py + 6, 5, 6, "rgba(255,255,255,.4)");
    R(x, px + 7, py + 22, 8, 3, "#374151");
    R(x, px + 8, py + 27, 6, 1, "#7ee0d5");
    R(x, px + 3, py + 34, 16, 12, "#b8c0c8");
  }

  function drawMeetingTable(x, px, py, w, h, pal) {
    R(x, px + 8, py + 10, w, h, "rgba(0,0,0,.25)");
    R(x, px, py, w, h, "#0a0b12");
    R(x, px + 3, py + 3, w - 6, h - 6, "#6b5747");
    R(x, px + 8, py + 8, w - 16, h - 16, "#7b654f");
    R(x, px + 10, py + 10, w - 20, 2, "rgba(255,255,255,.08)");
    // chairs
    for (let i = 0; i < 4; i++) {
      R(x, px + 10 + i * ((w - 30) / 3), py - 12, 18, 10, "#2b2d3b");
      R(x, px + 10 + i * ((w - 30) / 3), py + h + 3, 18, 10, "#2b2d3b");
    }
    // items
    R(x, px + w / 2 - 12, py + 12, 14, 9, "#e9dfc5");
    R(x, px + w / 2 - 10, py + 14, 10, 1, "#b3a98f");
    R(x, px + w / 2 - 10, py + 16, 6, 1, "#b3a98f");
    R(x, px + 18, py + 18, 6, 6, "#e7dfcc");
    R(x, px + w - 30, py + h - 24, 8, 8, "#e7dfcc");
  }

  function drawCone(x, px, py) {
    P(x, [[px, py + 16], [px + 8, py], [px + 16, py + 16]], "#0a0b12");
    P(x, [[px + 2, py + 15], [px + 8, py + 2], [px + 14, py + 15]], "#f08a4b");
    R(x, px + 4, py + 10, 9, 2, "#f6e7cf");
    R(x, px + 1, py + 15, 15, 3, "#332a28");
  }

  function drawBugJar(x, px, py) {
    R(x, px + 2, py + 8, 22, 30, "rgba(0,0,0,.22)");
    R(x, px, py, 22, 32, "#0a0b12");
    R(x, px + 2, py + 2, 18, 28, "#b8e0d6");
    R(x, px + 4, py + 4, 14, 24, "rgba(126,224,197,.22)");
    R(x, px + 3, py + 1, 16, 3, "#7b8798");
    R(x, px + 7, py + 16, 4, 3, "#7b3e9c");
    R(x, px + 12, py + 20, 3, 2, "#7b3e9c");
    R(x, px + 6, py + 10, 1, 6, "rgba(255,255,255,.4)");
  }

  function buildBackground(floor) {
    const pal = floor.palette;
    const key = "bg:" + floor.id;
    if (cache.has(key)) return cache.get(key);
    const c = make(WORLD.w, WORLD.h);
    const x = c.getContext("2d");
    x.imageSmoothingEnabled = false;
    const rnd = seedRand(floor.id * 731 + 19);

    // base floor
    R(x, 0, 0, WORLD.w, WORLD.h, pal.floor);
    // tiles
    const tile = 80;
    for (let ty = 0; ty < WORLD.h / tile; ty++) {
      for (let tx = 0; tx < WORLD.w / tile; tx++) {
        const odd = (tx + ty) % 2 === 0;
        R(x, tx * tile, ty * tile, tile, tile, odd ? pal.floor : pal.floor2);
        if (rnd() < 0.14) {
          R(x, tx * tile + 4, ty * tile + 4, 4, 4, withAlpha(pal.accent, 0.07));
          R(x, tx * tile + 8, ty * tile + 4, 4, 4, withAlpha(pal.accent2, 0.05));
        }
        R(x, tx * tile, ty * tile, tile, 1, "rgba(0,0,0,.12)");
        R(x, tx * tile, ty * tile, 1, tile, "rgba(255,255,255,.018)");
      }
    }
    // large stains
    for (let i = 0; i < 26; i++) {
      const px = 80 + rnd() * (WORLD.w - 160);
      const py = 80 + rnd() * (WORLD.h - 160);
      const rad = 8 + rnd() * 34;
      x.save();
      x.globalAlpha = 0.06 + rnd() * 0.08;
      circle(x, px, py, rad, i % 3 ? "#05060b" : pal.accent);
      x.restore();
    }
    // border walls
    const wall = 44;
    R(x, 0, 0, WORLD.w, wall, pal.wall);
    R(x, 0, WORLD.h - wall, WORLD.w, wall, pal.wall);
    R(x, 0, 0, wall, WORLD.h, pal.wall);
    R(x, WORLD.w - wall, 0, wall, WORLD.h, pal.wall);
    R(x, 0, wall - 8, WORLD.w, 8, pal.wall2);
    R(x, 0, WORLD.h - wall, WORLD.w, 8, pal.wall2);
    R(x, wall - 8, 0, 8, WORLD.h, pal.wall2);
    R(x, WORLD.w - wall, 0, 8, WORLD.h, pal.wall2);
    // wall trim / hazard
    for (let i = 0; i < WORLD.w; i += 46) {
      R(x, i, wall - 12, 24, 4, withAlpha(pal.accent, 0.16));
      R(x, i, WORLD.h - wall + 8, 24, 4, withAlpha(pal.accent, 0.12));
    }
    for (let i = 0; i < WORLD.h; i += 46) {
      R(x, wall - 12, i, 4, 24, withAlpha(pal.accent, 0.14));
      R(x, WORLD.w - wall + 8, i, 4, 24, withAlpha(pal.accent, 0.12));
    }
    // top wall windows / signage blocks
    for (let i = 0; i < 5; i++) {
      const wx = 250 + i * 400;
      R(x, wx, 10, 220, 26, "#0d1622");
      R(x, wx + 4, 14, 212, 18, "#1d3d55");
      for (let j = 0; j < 10; j++) {
        R(x, wx + 8 + j * 20, 16 + (j % 3) * 4, 12, 2, withAlpha(pal.light, 0.35));
      }
      R(x, wx + 108, 14, 4, 18, "#0d1622");
    }
    // neon sign blobs
    for (let i = 0; i < 4; i++) {
      const nx = 150 + i * 620;
      R(x, nx, 55, 54, 3, withAlpha(pal.neon, 0.45));
      R(x, nx + 8, 60, 38, 2, withAlpha(pal.neon, 0.2));
    }

    // central rug
    const rw = 860, rh = 560;
    const rx = (WORLD.w - rw) / 2, ry = (WORLD.h - rh) / 2;
    R(x, rx - 8, ry - 8, rw + 16, rh + 16, "rgba(0,0,0,.25)");
    R(x, rx, ry, rw, rh, pal.rug);
    R(x, rx + 6, ry + 6, rw - 12, rh - 12, withAlpha("#000000", 0.14));
    R(x, rx + 14, ry + 14, rw - 28, rh - 28, "rgba(255,255,255,.025)");
    // rug border pattern
    for (let i = 0; i < rw; i += 34) {
      R(x, rx + i, ry + 18, 18, 4, withAlpha(pal.accent, 0.22));
      R(x, rx + i, ry + rh - 22, 18, 4, withAlpha(pal.accent, 0.16));
    }
    for (let i = 0; i < rh; i += 34) {
      R(x, rx + 18, ry + i, 4, 18, withAlpha(pal.accent, 0.2));
      R(x, rx + rw - 22, ry + i, 4, 18, withAlpha(pal.accent, 0.16));
    }
    // rug center emblem - fish
    const cx = rx + rw / 2, cy = ry + rh / 2;
    x.save();
    x.globalAlpha = 0.1;
    circle(x, cx, cy, 150, pal.accent);
    x.restore();
    x.save();
    x.globalAlpha = 0.2;
    // fish body
    P(x, [[cx - 80, cy], [cx - 30, cy - 34], [cx + 44, cy - 26], [cx + 74, cy], [cx + 44, cy + 26], [cx - 30, cy + 34]], pal.accent);
    P(x, [[cx - 82, cy], [cx - 112, cy - 28], [cx - 106, cy], [cx - 112, cy + 28]], pal.accent2);
    // scales
    for (let i = 0; i < 5; i++) R(x, cx - 28 + i * 20, cy - 12, 10, 2, pal.rug);
    R(x, cx + 42, cy - 8, 6, 6, pal.rug);
    x.restore();

    // rug weave / inner diamond pattern (subtle, keeps the floor from reading as a flat void)
    x.save();
    x.globalAlpha = 0.07;
    for (let yy = ry + 34; yy < ry + rh - 30; yy += 26) {
      for (let xx = rx + 34; xx < rx + rw - 30; xx += 26) {
        R(x, xx, yy, 12, 1, pal.accent);
        R(x, xx + 6, yy - 5, 1, 11, pal.accent);
      }
    }
    x.restore();
    x.save();
    x.globalAlpha = 0.13;
    x.strokeStyle = pal.accent;
    x.lineWidth = 2;
    x.strokeRect(rx + 30, ry + 30, rw - 60, rh - 60);
    x.globalAlpha = 0.08;
    x.strokeRect(rx + 50, ry + 50, rw - 100, rh - 100);
    x.restore();

    // desks & props ring
    const deskSpots = [
      [150, 170], [520, 150], [900, 165], [1280, 145], [1660, 170], [2040, 170],
      [160, 520], [150, 930], [150, 1320],
      [2070, 500], [2080, 910], [2060, 1310],
      [470, 1330], [850, 1340], [1230, 1340], [1610, 1330], [1950, 1340]
    ];
    for (let i = 0; i < deskSpots.length; i++) {
      const p = deskSpots[i];
      if (p[0] < 250 || p[0] > WORLD.w - 430) {
        drawDesk(x, p[0], p[1], 150, 70, floor.id * 100 + i, pal, i % 3);
      } else {
        drawDesk(x, p[0], p[1], 150, 70, floor.id * 100 + i, pal, i % 3);
      }
    }

    // floor-specific props
    if (floor.id === 1) {
      // paper piles everywhere
      for (let i = 0; i < 26; i++) {
        const px = 200 + rnd() * (WORLD.w - 400);
        const py = 250 + rnd() * (WORLD.h - 500);
        if (Math.abs(px - WORLD.w / 2) < 300 && Math.abs(py - WORLD.h / 2) < 220) continue;
        ctxPaper(x, px, py, rnd);
      }
      for (let i = 0; i < 8; i++) drawPlant(x, 260 + i * 240, 240 + (i % 2) * 30, 1, i + 3);
      drawCooler(x, 340, 760);
      drawCooler(x, 2040, 1080);
      drawWhiteboard(x, 690, 1000, pal);
      // sticky notes on floor
      for (let i = 0; i < 30; i++) {
        const px = 160 + rnd() * (WORLD.w - 320), py = 200 + rnd() * (WORLD.h - 400);
        if (Math.abs(px - cx) < 200 && Math.abs(py - cy) < 160) continue;
        R(x, px, py, 8, 8, rnd() > 0.5 ? "#ffd166" : "#ff9eb1");
        R(x, px + 2, py + 2, 3, 1, "rgba(0,0,0,.3)");
      }
    } else if (floor.id === 2) {
      for (let i = 0; i < 8; i++) drawServer(x, 260 + i * 250, 120, pal);
      drawWhiteboard(x, 560, 900, pal);
      drawWhiteboard(x, 1580, 980, pal);
      drawCooler(x, 1950, 600);
      // cables
      x.save();
      x.strokeStyle = "rgba(90,220,200,.18)";
      x.lineWidth = 3;
      for (let i = 0; i < 6; i++) {
        x.beginPath();
        x.moveTo(220 + i * 60, WORLD.h - 70);
        x.bezierCurveTo(500 + i * 80, WORLD.h - 220, 800 + i * 60, WORLD.h - 40, 1100 + i * 70, WORLD.h - 110);
        x.stroke();
      }
      x.restore();
      for (let i = 0; i < 12; i++) drawCone(x, 280 + i * 160, 1260 + (i % 3) * 60);
    } else if (floor.id === 3) {
      for (let i = 0; i < 10; i++) drawBugJar(x, 280 + i * 190, 230 + (i % 2) * 40);
      for (let i = 0; i < 8; i++) drawCone(x, 350 + i * 220, 1180 + (i % 2) * 60);
      drawWhiteboard(x, 900, 1020, pal);
      drawCooler(x, 330, 700);
      // hazard stripes
      for (let i = 0; i < 20; i++) {
        P(x, [[180 + i * 30, 1440], [200 + i * 30, 1440], [220 + i * 30, 1460], [200 + i * 30, 1460]], "rgba(255,209,102,.1)");
      }
    } else if (floor.id === 4) {
      drawMeetingTable(x, 300, 760, 300, 110, pal);
      drawMeetingTable(x, 1800, 760, 300, 110, pal);
      drawMeetingTable(x, 1000, 250, 360, 100, pal);
      drawWhiteboard(x, 760, 1110, pal);
      drawWhiteboard(x, 1560, 1110, pal);
      drawPlant(x, 980, 1150, 1, 42);
      drawPlant(x, 1400, 1120, 1, 43);
      drawCooler(x, 2100, 1000);
    } else {
      drawMeetingTable(x, 300, 820, 320, 110, pal);
      drawWhiteboard(x, 1650, 1010, pal);
      drawPlant(x, 1120, 1160, 1, 55);
      drawPlant(x, 1280, 1180, 1, 56);
      drawCooler(x, 2000, 630);
      // gold floor accents
      for (let i = 0; i < 24; i++) {
        const px = 160 + rnd() * (WORLD.w - 320), py = 200 + rnd() * (WORLD.h - 400);
        if (Math.abs(px - cx) < 420 && Math.abs(py - cy) < 300) continue;
        R(x, px, py, 2, 8, "rgba(255,209,102,.12)");
        R(x, px - 3, py + 3, 8, 2, "rgba(255,209,102,.1)");
      }
      // skyline mural on bottom/right walls
      for (let i = 0; i < 16; i++) {
        const bx = 160 + i * 140;
        R(x, bx, 1530, 90, 20, "rgba(10,15,25,.5)");
        R(x, bx + 6, 1522, 14, 8, "rgba(255,209,102,.12)");
      }
    }

    // shared interior furniture: desks just outside the rug so the arena has depth
    const innerDesks = [
      [520, 590, 0],
      [1760, 610, 1],
      [530, 1010, 2],
      [1750, 1000, 0]
    ];
    for (let i = 0; i < innerDesks.length; i++) {
      const [dx, dy, dv] = innerDesks[i];
      drawDesk(x, dx, dy, 150, 68, floor.id * 59 + i * 13, pal, dv);
    }
    // plants and a cooler create recognizable office landmarks around the play space
    drawPlant(x, 690, 560, 1, floor.id * 11 + 1);
    drawPlant(x, 1640, 1050, 1, floor.id * 11 + 2);
    drawPlant(x, 690, 1060, 1, floor.id * 11 + 3);
    if (floor.id !== 4) drawCooler(x, 1690, 520);

    // scattered papers / sticky notes / tape marks inside the rug
    for (let i = 0; i < 30; i++) {
      const px = rx + 70 + rnd() * (rw - 140);
      const py = ry + 65 + rnd() * (rh - 130);
      if (Math.abs(px - cx) < 190 && Math.abs(py - cy) < 120) continue;
      if (rnd() < 0.55) {
        ctxPaper(x, px, py, rnd);
        x.save();
        x.globalAlpha = 0.35;
        x.translate(px + 6, py + 7);
        x.rotate(-0.2 + rnd() * 0.4);
        R(x, 0, 0, 20, 13, pal.accent);
        x.restore();
      } else if (rnd() < 0.7) {
        R(x, px, py, 8, 8, rnd() > 0.5 ? "#ffd166" : "#ff9eb1");
        R(x, px + 2, py + 2, 4, 1, "rgba(40,30,20,.4)");
        R(x, px + 2, py + 4, 3, 1, "rgba(40,30,20,.3)");
      }
    }
    // coffee rings and drag marks
    for (let i = 0; i < 10; i++) {
      const px = rx + 100 + rnd() * (rw - 200);
      const py = ry + 90 + rnd() * (rh - 180);
      if (Math.abs(px - cx) < 160 && Math.abs(py - cy) < 100) continue;
      x.save();
      x.globalAlpha = 0.1;
      x.strokeStyle = "#1a1014";
      x.lineWidth = 2;
      x.beginPath();
      x.arc(px, py, 9 + rnd() * 5, 0, Math.PI * 2);
      x.stroke();
      x.restore();
    }
    // faint cable / tape routes
    x.save();
    x.globalAlpha = 0.08;
    x.strokeStyle = pal.accent2;
    x.lineWidth = 3;
    x.setLineDash([12, 8]);
    x.beginPath();
    x.moveTo(rx + 30, ry + rh * 0.72);
    x.lineTo(rx + rw * 0.4, ry + rh * 0.78);
    x.lineTo(rx + rw * 0.62, ry + rh * 0.68);
    x.lineTo(rx + rw - 30, ry + rh * 0.74);
    x.stroke();
    x.restore();

    // shadow of the ceiling / perspective light bands
    x.save();
    x.globalAlpha = 0.055;
    P(x, [[170, 0], [520, 0], [940, WORLD.h], [540, WORLD.h]], pal.light);
    P(x, [[1100, 0], [1320, 0], [1800, WORLD.h], [1520, WORLD.h]], pal.light);
    x.restore();

    // lighting pools
    for (let i = 0; i < 5; i++) {
      const lx = 300 + i * 460;
      const ly = 330 + (i % 2) * 640;
      const g = x.createRadialGradient(lx, ly, 20, lx, ly, 260);
      g.addColorStop(0, withAlpha(pal.light, 0.1));
      g.addColorStop(1, "rgba(0,0,0,0)");
      x.fillStyle = g;
      x.fillRect(lx - 280, ly - 280, 560, 560);
    }

    // ambient dark corners
    const vg = x.createRadialGradient(WORLD.w / 2, WORLD.h / 2, 200, WORLD.w / 2, WORLD.h / 2, 1300);
    vg.addColorStop(0, "rgba(0,0,0,0)");
    vg.addColorStop(1, "rgba(2,3,8,.55)");
    x.fillStyle = vg;
    x.fillRect(0, 0, WORLD.w, WORLD.h);

    const result = { canvas: c, palette: pal, floor: floor, world: WORLD };
    cache.set(key, result);
    return result;
  }

  /* ============================================================
     标题场景
     ============================================================ */

  function buildTitleBackground() {
    if (cache.has("titlebg")) return cache.get("titlebg");
    const W = 1600, H = 900;
    const c = make(W, H);
    const x = c.getContext("2d");
    x.imageSmoothingEnabled = false;
    const rnd = seedRand(20260707);

    // sky
    const sky = x.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, "#080b16");
    sky.addColorStop(0.45, "#1a1c33");
    sky.addColorStop(0.62, "#3a2b42");
    sky.addColorStop(1, "#171422");
    R(x, 0, 0, W, H, sky);

    // stars
    for (let i = 0; i < 70; i++) {
      const sx = rnd() * W, sy = rnd() * H * 0.55;
      const s = rnd() > 0.85 ? 2 : 1;
      R(x, sx, sy, s, s, `rgba(255,241,184,${0.15 + rnd() * 0.55})`);
    }
    // moon
    circle(x, 1210, 180, 92, "rgba(255,231,170,.07)");
    circle(x, 1210, 180, 64, "#f5e6b8");
    circle(x, 1192, 164, 54, "#fdf4d8");
    x.save();
    x.globalAlpha = 0.35;
    circle(x, 1250, 206, 44, "#e7d29c");
    x.restore();

    // window frame / city
    R(x, 640, 0, 960, 610, "#080b14");
    R(x, 650, 0, 940, 600, "#121a2a");
    // city
    for (let i = 0; i < 20; i++) {
      const bx = 660 + i * 48;
      const bh = 90 + rnd() * 250;
      R(x, bx, 600 - bh, 44, bh, i % 3 === 0 ? "#0c1420" : "#101827");
      for (let wy = 0; wy < bh - 20; wy += 16) {
        for (let wx = 0; wx < 34; wx += 12) {
          if (rnd() > 0.62) R(x, bx + 5 + wx, 600 - bh + 10 + wy, 5, 5, rnd() > 0.7 ? "#ffd166" : "#65b8c8");
        }
      }
    }
    // skyline glow
    const cityGlow = x.createLinearGradient(0, 380, 0, 620);
    cityGlow.addColorStop(0, "rgba(255,124,140,0)");
    cityGlow.addColorStop(0.7, "rgba(255,124,140,.1)");
    cityGlow.addColorStop(1, "rgba(255,190,120,.08)");
    R(x, 640, 350, 960, 270, cityGlow);
    // window mullions
    for (let i = 0; i <= 4; i++) R(x, 640 + i * 240 - 8, 0, 14, 610, "#070a12");
    R(x, 640, 300, 960, 12, "#070a12");
    R(x, 640, 606, 960, 18, "#05070d");
    // reflection
    x.save();
    x.globalAlpha = 0.06;
    P(x, [[700, 0], [900, 0], [700, 610], [560, 610]], "#d6e7ff");
    x.restore();

    // left wall
    R(x, 0, 0, 660, 640, "#121320");
    const wallG = x.createLinearGradient(0, 0, 660, 640);
    wallG.addColorStop(0, "#1b1b2c");
    wallG.addColorStop(1, "#0c0e18");
    R(x, 0, 0, 660, 640, wallG);
    // wall panels
    for (let i = 0; i < 4; i++) {
      R(x, 40 + i * 150, 90, 120, 430, "rgba(255,255,255,.025)");
      R(x, 40 + i * 150, 90, 2, 430, "rgba(255,255,255,.05)");
      R(x, 40 + i * 150, 90, 120, 2, "rgba(255,255,255,.05)");
    }
    // neon strips
    R(x, 70, 530, 460, 4, "rgba(255,107,120,.5)");
    R(x, 70, 534, 300, 1, "rgba(255,107,120,.2)");
    R(x, 70, 70, 4, 460, "rgba(72,224,200,.22)");
    // poster
    R(x, 90, 150, 170, 220, "#0a0c14");
    R(x, 96, 156, 158, 208, "#20263d");
    R(x, 108, 172, 80, 8, "#f8efd8");
    R(x, 108, 187, 124, 4, "#ff6b78");
    R(x, 108, 198, 100, 4, "#48e0c8");
    P(x, [[150, 250], [208, 250], [180, 310]], "#ffd166");
    R(x, 130, 320, 100, 3, "#39415d");
    R(x, 130, 330, 70, 3, "#39415d");
    // clock
    circle(x, 410, 195, 45, "#0a0c14");
    circle(x, 410, 195, 40, "#e9dfc5");
    circle(x, 410, 195, 34, "#d4c8ad");
    R(x, 408, 172, 3, 25, "#20222d");
    R(x, 410, 193, 22, 3, "#20222d");
    R(x, 408, 192, 5, 5, "#ff6b78");
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      R(x, 410 + Math.cos(a) * 30, 195 + Math.sin(a) * 30, 2, 2, "#6d624f");
    }
    // sign
    R(x, 280, 420, 300, 60, "#0a0c14");
    R(x, 284, 424, 292, 52, "#191d2e");
    R(x, 300, 438, 180, 6, "#ff6b78");
    R(x, 300, 452, 220, 4, "#ffd166");
    R(x, 300, 462, 120, 3, "#48e0c8");

    // floor
    const floorY = 610;
    R(x, 0, floorY, W, H - floorY, "#17141f");
    const fg = x.createLinearGradient(0, floorY, 0, H);
    fg.addColorStop(0, "#211b2a");
    fg.addColorStop(1, "#0d0b13");
    R(x, 0, floorY, W, H - floorY, fg);
    // perspective floor lines
    x.save();
    x.strokeStyle = "rgba(255,255,255,.05)";
    x.lineWidth = 2;
    for (let i = -10; i < 20; i++) {
      x.beginPath();
      x.moveTo(800 + i * 80, floorY);
      x.lineTo(800 + i * 190, H);
      x.stroke();
    }
    for (let i = 0; i < 8; i++) {
      const yy = floorY + Math.pow(i / 8, 1.7) * (H - floorY);
      x.beginPath();
      x.moveTo(0, yy);
      x.lineTo(W, yy);
      x.stroke();
    }
    x.restore();
    // stage platform / rug
    R(x, 820, 700, 660, 170, "rgba(0,0,0,.3)");
    R(x, 850, 720, 600, 130, "#2c2436");
    R(x, 870, 736, 560, 100, "#392d43");
    for (let i = 0; i < 10; i++) R(x, 890 + i * 52, 760, 24, 3, "rgba(255,209,102,.14)");
    // spotlight pools
    for (let i = 0; i < 3; i++) {
      const lx = 940 + i * 170;
      const lg = x.createRadialGradient(lx, 780, 10, lx, 780, 170);
      lg.addColorStop(0, "rgba(255,209,102,.13)");
      lg.addColorStop(1, "rgba(255,209,102,0)");
      x.fillStyle = lg;
      x.fillRect(lx - 180, 600, 360, 300);
    }
    // desk silhouette left bottom
    R(x, -40, 740, 420, 160, "#0a0910");
    R(x, 20, 770, 300, 30, "#16121d");
    R(x, 40, 800, 12, 100, "#08070d");
    R(x, 280, 800, 12, 100, "#08070d");
    // plant silhouette right
    R(x, 1510, 740, 22, 90, "#0b0910");
    for (let i = 0; i < 8; i++) {
      const a = -2.2 + i * 0.28;
      P(x, [[1520, 750], [1520 + Math.cos(a) * 80, 750 + Math.sin(a) * 80 - 30], [1530 + Math.cos(a) * 86, 755 + Math.sin(a) * 80 - 20]], "#0b0910");
    }
    // particles static
    for (let i = 0; i < 22; i++) {
      const px = 500 + rnd() * 1000, py = 100 + rnd() * 650;
      R(x, px, py, 2, 1, "rgba(248,239,216,.2)");
    }
    // vignette
    const vg = x.createRadialGradient(900, 480, 200, 900, 480, 900);
    vg.addColorStop(0, "rgba(0,0,0,0)");
    vg.addColorStop(1, "rgba(2,3,8,.72)");
    x.fillStyle = vg;
    x.fillRect(0, 0, W, H);

    const res = { canvas: c, w: W, h: H };
    cache.set("titlebg", res);
    return res;
  }

  /* ---------------- effects helpers ---------------- */

  function drawPaper(x, px, py, angle, scale, col) {
    x.save();
    x.translate(px, py);
    x.rotate(angle);
    const s = scale || 1;
    R(x, -7 * s, -5 * s, 14 * s, 10 * s, "#f4ead2");
    R(x, -5 * s, -3 * s, 8 * s, 1 * s, col || "#c14a55");
    R(x, -5 * s, 0, 10 * s, 1 * s, "#a99e85");
    R(x, -5 * s, 2 * s, 6 * s, 1 * s, "#a99e85");
    x.restore();
  }

  function drawStamp(x, px, py, s, col, text) {
    x.save();
    x.translate(px, py);
    x.rotate(-0.08);
    x.strokeStyle = col || "#c23a4a";
    x.lineWidth = Math.max(1, 2 * s);
    x.strokeRect(-15 * s, -8 * s, 30 * s, 16 * s);
    x.globalAlpha = 0.8;
    if (text) {
      x.fillStyle = col || "#c23a4a";
      x.font = `${Math.max(6, 7 * s)}px "Ark Pixel", monospace`;
      x.textAlign = "center";
      x.textBaseline = "middle";
      x.fillText(text, 0, 1);
    }
    x.restore();
  }

  const Art = {
    make,
    R,
    P,
    circle,
    ring,
    dither,
    seedRand,
    withAlpha,
    palette: { OUT, OUT2, SKIN, SKIN2, SKIN3, WHITE, EYE_DARK, BLUSH },
    portrait: portraitRaw,
    paintPortrait,
    sprite: spriteRaw,
    enemy: enemyRaw,
    buildBackground,
    buildTitleBackground,
    drawPaper,
    drawStamp,
    WORLD
  };

  window.MOYU_ART = Art;
})();
