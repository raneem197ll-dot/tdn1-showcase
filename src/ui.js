import * as THREE from 'three';
import { UI, CHAPTERS, TAGS } from './content.js';

const $ = (id) => document.getElementById(id);
const ICON = {
  prev: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
  next: '<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M8 5l11 7-11 7z"/></svg>',
  pause: '<svg viewBox="0 0 24 24"><path d="M8 5v14M16 5v14"/></svg>',
  replay: '<svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 1 0 3-6.2M4 4v5h5"/></svg>',
  soundOn: '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 0 1 0 7"/></svg>',
  soundOff: '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9zM17 9l4 6M21 9l-4 6"/></svg>',
  full: '<svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
  hide: '<svg viewBox="0 0 24 24"><path d="M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6z"/><circle cx="12" cy="12" r="2.5"/></svg>',
};

export function createUI(state, cb) {
  const el = {
    intro: $('intro'), hud: $('hud'), fail: $('fail'), enter: $('enterBtn'), load: $('loadFill'),
    chTitle: $('chTitle'), chN: $('chN'), chH: $('chH'), chS: $('chS'),
    subs: $('subs'), subTag: $('subTag'), subText: $('subText'), rail: $('rail'),
    hs: $('hotspots'), panel: $('panel'), panelTag: $('panelTag'), panelT: $('panelT'), panelB: $('panelB'),
    risk: $('riskBoard'), riskList: $('riskList'), riskH: $('riskH'), riskNote: $('riskNote'),
    flight: $('flightHud'), camSeg: $('camSeg'), flightNote: $('flightNote'), flightKeys: $('flightKeys'),
    recap: $('recap'), recapList: $('recapList'), mark: $('revealMark'), toast: $('toast'), keys: $('keysHint'), flash: $('flash'),
    bar: $('bar'), bPlay: $('bPlay'), bSound: $('bSound'),
  };
  const L = () => UI[state.lang];
  const touch = matchMedia('(pointer:coarse)').matches;
  let hotspots = [], toastT = 0, panelCur = null;

  // ---- icon buttons
  const setIcon = (id, svg) => ($(id).innerHTML = svg);
  setIcon('bPrev', ICON.prev); setIcon('bNext', ICON.next); setIcon('bReplay', ICON.replay); setIcon('bFull', ICON.full); setIcon('bHide', ICON.hide);

  // ---- segmented groups
  const seg = (host, items, current, onPick, role = 'radio') => {
    host.innerHTML = '';
    items.forEach(([key, label]) => {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.setAttribute('role', role); b.setAttribute('aria-checked', String(key === current));
      b.onclick = () => { onPick(key); seg(host, items, key, onPick, role); }; host.appendChild(b);
    });
  };

  function buildIntro() {
    const l = L();
    $('introKicker').textContent = l.introKicker; $('introLead').textContent = l.introLead;
    $('lblMode').textContent = l.mode; $('lblSound').textContent = l.sound; $('lblQ').textContent = l.quality;
    seg($('modeSeg'), Object.entries(l.modes), state.mode, (k) => { cb.setMode(k); $('modeHint').textContent = l.modeHint[k]; });
    $('modeHint').textContent = l.modeHint[state.mode];
    seg($('soundSeg'), [[false, l.soundOff], [true, l.soundOn]], state.sound, (k) => cb.setSound(k));
    seg($('qualSeg'), Object.entries(l.qualities), state.quality, (k) => cb.setQuality(k));
    $('enterLbl').textContent = state.ready ? l.enter : '…';
    $('introLang').textContent = l.lang;
  }

  function buildBar() {
    const l = L(), playing = state.playing;
    const b = (id, t) => ($(id).setAttribute('aria-label', t), ($(id).title = t));
    b('bPrev', l.prev); b('bNext', l.next); b('bReplay', l.replay); b('bFull', l.fullscreen); b('bHide', l.hideUi);
    el.bPlay.innerHTML = playing ? ICON.pause : ICON.play; b('bPlay', playing ? l.pause : l.play);
    el.bSound.innerHTML = state.sound ? ICON.soundOn : ICON.soundOff; b('bSound', l.sound); $('bVol').setAttribute('aria-label', l.volume);
    $('bVoice').textContent = l.voice; $('bVoice').setAttribute('aria-pressed', String(state.voice)); $('bVoice').title = l.voiceNote;
    $('bSubs').textContent = l.subtitles; $('bSubs').setAttribute('aria-pressed', String(state.subs));
    $('bQual').textContent = l.qualities[state.quality]; $('bQual').title = l.quality;
    $('bLang').textContent = l.lang; $('bWalk').textContent = state.lang === 'ar' ? 'تجوّل حر' : 'Free roam'; $('bWalk').setAttribute('aria-pressed', String(!!state.walking)); $('bWalk').style.display = state.mode === 'executive' ? 'none' : ''; $('bMode').textContent = l.modes[state.mode]; $('bMode').title = l.mode;
    $('modeNow').textContent = `${l.modeNow} · ${l.modes[state.mode]}`;
    // presenter controls vs executive
    const ex = state.mode === 'executive';
    $('bPrev').style.display = $('bNext').style.display = ex ? 'none' : '';
    el.keys.hidden = state.mode !== 'presenter' || state.uiHidden; el.keys.textContent = l.presenterKeys.replace('← →', state.lang === 'ar' ? '→ ←' : '← →');
  }

  function buildRail() {
    el.rail.innerHTML = '';
    CHAPTERS.forEach((c, i) => {
      const b = document.createElement('button'); b.type = 'button'; b.innerHTML = `<i></i><span>${String(i + 1).padStart(2, '0')} ${c[state.lang].title}</span>`;
      b.setAttribute('aria-label', `${c[state.lang].n}: ${c[state.lang].title}`); b.onclick = () => cb.goto(i); el.rail.appendChild(b);
    });
    updateRail();
  }
  function updateRail() {
    [...el.rail.children].forEach((b, i) => { b.setAttribute('aria-current', String(i === state.chapter)); b.classList.toggle('seen', state.seen.has(i)); });
  }

  function applyLang() {
    const l = state.lang, h = document.documentElement; h.lang = l; h.dir = l === 'ar' ? 'rtl' : 'ltr'; document.title = l === 'ar' ? 'TDN-1 — تجربة عرض تفاعلية' : 'TDN-1 — Interactive Showcase';
    buildIntro(); buildBar(); buildRail();
    el.flightNote.textContent = l === 'ar' ? UI.ar.flightNote : UI.en.flightNote;
    el.flightKeys.textContent = touch ? L().flightTouch : L().flightKeys;
    seg(el.camSeg, Object.entries(L().flightCams), state.cam, (k) => cb.cam(k));
    $('riskH').textContent = state.lang === 'ar' ? 'حالة المخاطر بحسب صاحب المبادرة' : 'Risk status, per the initiator';
    $('riskNote').textContent = state.lang === 'ar' ? 'المسؤولية المؤسسية لا تعني انعدام المخاطر. وتسجيل المبادرة ليس اعتمادًا تشغيليًا.' : 'Institutional responsibility does not mean absence of risk. Registration is not operational approval.';
    el.riskList.innerHTML = CHAPTERS[4].risks.map((r) => `<li><span>${r[state.lang]}</span><span class="mono">${TAGS[r.st][state.lang]}</span></li>`).join('');
    el.chN.textContent && cb.refreshTitle?.();
    $('panelX').setAttribute('aria-label', L().close);
    if (panelCur) showPanel(panelCur.refresh());
    hotspots.forEach((h) => cb.refreshHotspot?.(h));
  }

  function titleIn(ch) {
    const c = ch[state.lang]; el.chN.textContent = c.n; el.chS.textContent = c.sub;
    el.chH.innerHTML = ''; c.title.split(' ').forEach((w, i) => { const o = document.createElement('span'); o.className = 'w'; const n = document.createElement('span'); n.textContent = w; n.style.setProperty('--i', i); o.appendChild(n); el.chH.appendChild(o); if (i < c.title.split(' ').length - 1) el.chH.appendChild(document.createTextNode(' ')); });
    el.chTitle.classList.remove('on'); void el.chTitle.offsetWidth; el.chTitle.classList.add('on');
  }
  const titleOut = () => el.chTitle.classList.remove('on');

  function showLine(line) {
    if (!line) { el.subTag.textContent = ''; el.subText.textContent = ''; el.subs.classList.add('off'); return; }
    el.subs.classList.toggle('off', !state.subs); el.subTag.textContent = `[ ${TAGS[line.tag][state.lang]} ]`; el.subText.textContent = line[state.lang];
  }

  // ---- hotspots
  function setHotspots(items) {
    el.hs.innerHTML = ''; hotspots = items;
    items.forEach((h) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'hs' + (h.always && !touch ? ' lbl-always' : ''); b.innerHTML = `<i></i><b></b>`;
      b.querySelector('b').textContent = h.label(); b.setAttribute('aria-label', h.label());
      b.onclick = () => h.onClick?.(); b.onmouseenter = () => h.onHover?.(true); b.onmouseleave = () => h.onHover?.(false);
      b.onfocus = () => h.onHover?.(true); b.onblur = () => h.onHover?.(false);
      h.el = b; el.hs.appendChild(b);
    });
  }
  const v = new THREE.Vector3();
  function updateHotspots(camera, w, hgt) {
    for (const h of hotspots) {
      h.getWorld(v); const cam = camera.position; let alpha = h.visible === false ? 0 : 1;
      const d = v.distanceTo(cam); v.project(camera);
      if (v.z > 1 || v.z < -1 || Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.1) alpha = 0;
      if (h.center && alpha) { const a = h.getWorld(new THREE.Vector3()).sub(h.center), b = cam.clone().sub(h.center); if (a.dot(b) < -0.2 * a.length() * b.length()) alpha = 0.22; }
      h._sx = (v.x * 0.5 + 0.5) * w; h.el.style.transform = `translate3d(${(v.x * 0.5 + 0.5) * w}px,${(-v.y * 0.5 + 0.5) * hgt}px,0)`;
      h.el.classList.toggle('on', alpha > 0); h.el.style.opacity = alpha ? String(alpha) : ''; h.el.style.pointerEvents = alpha ? '' : 'none'; h.el.tabIndex = alpha ? 0 : -1;
      h.el.classList.toggle('act', !!h.active); h._d = d;
    }
  }
  const clearHotspots = () => { el.hs.innerHTML = ''; hotspots = []; };

  // ---- info panel
  function showPanel(p, hot) {
    panelCur = p; if (hot && hot._sx !== undefined) { const onLeft = hot._sx > innerWidth / 2; el.panel.classList.toggle('left', onLeft); el.risk.classList.toggle('flip', !onLeft); } el.panel.hidden = false; el.panel.style.animation = 'none'; void el.panel.offsetWidth; el.panel.style.animation = '';
    el.risk.classList.add('min'); el.panelTag.textContent = `[ ${TAGS[p.tag][state.lang]} ]`; el.panelT.textContent = p.title; el.panelB.textContent = p.body;
  }
  function hidePanel() { el.panel.hidden = true; panelCur = null; el.risk.classList.remove('min'); }

  function toast(msg, ms = 2600) { el.toast.textContent = msg; el.toast.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => (el.toast.hidden = true), ms); }

  // wordmark reveal (chapter 2 / final)
  function markIn(text = 'TDN-1') {
    el.mark.className = 'reveal-mark'; el.mark.innerHTML = [...text].map((c, i) => `<span style="--i:${i}">${c}</span>`).join(''); void el.mark.offsetWidth; el.mark.classList.add('on');
  }
  function markOut() { el.mark.classList.remove('on'); el.mark.classList.add('off'); }

  return { el, applyLang, buildBar, updateRail, titleIn, titleOut, showLine, setHotspots, updateHotspots, clearHotspots, showPanel, hidePanel, toast, markIn, markOut, ICON, seg, touch,
    get panelOpen() { return !el.panel.hidden; } };
}
