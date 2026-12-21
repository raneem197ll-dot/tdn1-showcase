import * as THREE from 'three';
import { RECEPTION_PANELS, TAGS } from './content.js';

const W = 1280, H = 720, GOLD = '#c5a664', INK = '#ece8df', MUTE = '#8d9094';

/** An in-world display: a canvas texture on a plane, drawn at ~10fps while active. */
export class Screen {
  constructor(index) {
    this.index = index; this.act = 0; this.target = 0; this.lang = 'ar'; this.last = -1; this.t0 = Math.random() * 10;
    this.canvas = document.createElement('canvas'); this.canvas.width = W; this.canvas.height = H;
    this.ctx = this.canvas.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.canvas); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8;
    this.mat = new THREE.MeshBasicMaterial({ map: this.tex, toneMapped: false });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 4.05), this.mat);
    this.draw(0);
  }

  setLang(l) { this.lang = l; this.last = -1; }

  update(t, dt) {
    this.act += (this.target - this.act) * Math.min(1, dt * 1.6);
    const b = 0.18 + this.act * 0.82; this.mat.color.setScalar(b);
    if (this.act > 0.02 && t - this.last > 0.09) { this.draw(t); this.last = t; }
    else if (this.last < 0) { this.draw(t); this.last = t; }
  }

  draw(t) {
    const g = this.ctx, p = RECEPTION_PANELS[this.lang][this.index], rtl = this.lang === 'ar', a = this.act;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#0a0b0d'; g.fillRect(0, 0, W, H);
    const grd = g.createRadialGradient(rtl ? 300 : 980, 200, 20, W / 2, H / 2, 900);
    grd.addColorStop(0, 'rgba(197,166,100,.10)'); grd.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = grd; g.fillRect(0, 0, W, H);
    // hairline frame ticks
    g.strokeStyle = 'rgba(236,232,223,.12)'; g.lineWidth = 1;
    g.strokeRect(36.5, 36.5, W - 73, H - 73);

    // artwork zone
    const ax = rtl ? 80 : W - 560, aw = 480, ay = 120, ah = 480;
    g.save(); g.beginPath(); g.rect(ax, ay, aw, ah); g.clip();
    this.art(g, t, ax, ay, aw, ah, a);
    g.restore();

    // text
    const x = rtl ? W - 90 : 90; g.textAlign = rtl ? 'right' : 'left'; g.direction = rtl ? 'rtl' : 'ltr';
    g.fillStyle = GOLD; g.font = '400 26px "Plex Mono", monospace'; g.direction = 'ltr'; g.fillText(p.k + ' / 04', x, 110); g.direction = rtl ? 'rtl' : 'ltr';
    g.fillStyle = INK; g.font = `300 ${rtl ? 150 : 128}px "Plex Arabic", sans-serif`; g.fillText(p.t, x, 330);
    g.fillStyle = MUTE; g.font = '300 40px "Plex Arabic", sans-serif'; g.fillText(p.s, x, 400);
    // tag chip
    const tag = TAGS[p.tag][this.lang]; g.font = '400 24px "Plex Mono", monospace';
    const tw = g.measureText(tag).width + 36, tx = rtl ? x - tw : x;
    g.strokeStyle = GOLD; g.lineWidth = 1.5; g.strokeRect(tx + 0.5, 600.5, tw, 44);
    g.fillStyle = GOLD; g.textAlign = 'center'; g.fillText(tag, tx + tw / 2, 631);
    this.tex.needsUpdate = true;
  }

  art(g, t, x, y, w, h, a) {
    g.lineWidth = 1.4; const k = this.index;
    if (k === 0) { // field contours
      for (let i = 0; i < 26; i++) {
        g.beginPath();
        for (let px = 0; px <= w; px += 10) {
          const yy = y + (i / 25) * h + Math.sin(px * 0.018 + i * 0.5 + t * 0.15) * 16 + Math.sin(px * 0.007 - i * 0.2 + t * 0.07) * 28;
          px ? g.lineTo(x + px, yy) : g.moveTo(x + px, yy);
        }
        g.strokeStyle = `rgba(236,232,223,${0.08 + (i % 5 === 0 ? 0.28 : 0.08) * (0.4 + a)})`; g.stroke();
      }
      g.fillStyle = GOLD; g.beginPath(); g.arc(x + w * 0.62, y + h * 0.5, 6, 0, 7); g.fill();
    } else if (k === 1) { // procedure flow
      const pts = [[0.15, 0.2], [0.55, 0.28], [0.3, 0.52], [0.72, 0.62], [0.5, 0.86]].map(([u, v]) => [x + u * w, y + v * h]);
      g.strokeStyle = 'rgba(236,232,223,.35)'; g.beginPath(); pts.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py))); g.stroke();
      pts.forEach(([px, py], i) => { g.strokeStyle = INK; g.fillStyle = '#0a0b0d'; g.beginPath(); g.arc(px, py, 20, 0, 7); g.fill(); g.stroke(); g.fillStyle = MUTE; g.font = '400 16px "Plex Mono"'; g.textAlign = 'center'; g.fillText(String(i + 1), px, py + 5); });
      const u = (t * 0.18) % 1, seg = u * (pts.length - 1), i0 = Math.floor(seg), f = seg - i0, A = pts[i0], B = pts[Math.min(i0 + 1, pts.length - 1)];
      g.fillStyle = GOLD; g.beginPath(); g.arc(A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f, 7, 0, 7); g.fill();
    } else if (k === 2) { // registration rings (abstract, not an emblem)
      const cx = x + w / 2, cy = y + h / 2;
      for (let i = 1; i <= 5; i++) { g.strokeStyle = `rgba(236,232,223,${0.1 + i * 0.05})`; g.beginPath(); g.arc(cx, cy, i * 40, 0, 7); g.stroke(); }
      for (let i = 0; i < 60; i++) { const an = (i / 60) * 6.283 + t * 0.05, r0 = 212, r1 = i % 5 ? 222 : 236; g.strokeStyle = 'rgba(197,166,100,.7)'; g.beginPath(); g.moveTo(cx + Math.cos(an) * r0, cy + Math.sin(an) * r0); g.lineTo(cx + Math.cos(an) * r1, cy + Math.sin(an) * r1); g.stroke(); }
      g.strokeStyle = GOLD; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, 120, -1.2 + t * 0.2, 0.6 + t * 0.2); g.stroke();
    } else { // stage 1 of 6
      const bw = (w - 5 * 14) / 6;
      for (let i = 0; i < 6; i++) {
        const bx = x + i * (bw + 14), by = y + h * 0.5 - 40;
        g.strokeStyle = i === 0 ? GOLD : 'rgba(236,232,223,.28)'; g.strokeRect(bx + 0.5, by + 0.5, bw, 80);
        if (i === 0) { g.fillStyle = 'rgba(197,166,100,.35)'; g.fillRect(bx + 1, by + 1, bw - 1, 79); }
        g.fillStyle = i === 0 ? INK : MUTE; g.font = '400 18px "Plex Mono"'; g.textAlign = 'center'; g.fillText('0' + (i + 1), bx + bw / 2, by + 48);
      }
    }
  }
}

/** Small label texture (gate numerals etc.). */
export function labelTexture(text, { size = 220, color = '#ece8df', font = '"Plex Mono"', w = 512, h = 256 } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  g.fillStyle = color; g.font = `400 ${size}px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 8);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
