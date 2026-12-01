import type { GameEffect } from './effect-events.ts';

export type EffectLevel = 'auto' | 'light' | 'full' | 'off';
type Point = { x: number; y: number };
const palette = ['#d94e3d', '#288b79', '#c08b29', '#647cc0'];

export class GameEffects {
  level: EffectLevel = 'auto';
  sound = true;
  private audio: AudioContext | null = null;

  constructor() {
    try {
      const saved = JSON.parse(localStorage.getItem('redmarble-effects') ?? '{}');
      if (['auto', 'light', 'full', 'off'].includes(saved.level)) this.level = saved.level;
      this.sound = saved.sound !== false;
    } catch { /* Storage can be unavailable in private browsing. */ }
    this.sync();
  }
  get motionEnabled() { return this.level !== 'off' && !matchMedia('(prefers-reduced-motion: reduce)').matches; }
  get light() { return this.level === 'light' || (this.level === 'auto' && matchMedia('(max-width: 767px)').matches); }
  sync() {
    document.body.dataset.effects = this.level;
    try { localStorage.setItem('redmarble-effects', JSON.stringify({ level: this.level, sound: this.sound })); } catch {}
    if (!this.motionEnabled) this.clear();
  }
  clear() { document.querySelectorAll('.fx-layer').forEach(node => node.remove()); }
  unlock() {
    if (!this.sound) return;
    try {
      this.audio ??= new AudioContext();
      if (this.audio.state === 'suspended') void this.audio.resume().catch(() => {});
    } catch { /* Audio is optional; unsupported browsers still play the game. */ }
  }
  playSound(kind: string) {
    if (!this.sound || !this.audio || this.audio.state !== 'running' || document.hidden) return;
    const notes = kind === 'warning' ? [740, 520, 740] : kind === 'disaster' ? [165, 130, 98] : kind === 'victory' ? [523, 659, 784, 1047] : kind === 'land' ? [180, 110] : kind === 'island' ? [330, 220] : kind === 'rent' ? [660, 440] : [523, 784];
    try {
      notes.forEach((frequency, i) => {
        const oscillator = this.audio!.createOscillator();
        const gain = this.audio!.createGain();
        const time = this.audio!.currentTime + i * .085;
        oscillator.type = 'sine';
        oscillator.frequency.value = frequency;
        gain.gain.setValueAtTime(0, time);
        gain.gain.linearRampToValueAtTime(.045, time + .012);
        gain.gain.exponentialRampToValueAtTime(.001, time + .16);
        oscillator.connect(gain).connect(this.audio!.destination);
        oscillator.start(time);
        oscillator.stop(time + .18);
        oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
      });
    } catch {}
  }
  private point(selector: string): Point {
    const rect = document.querySelector(selector)?.getBoundingClientRect();
    return {
      x: Math.max(24, Math.min(innerWidth - 24, rect ? rect.left + rect.width / 2 : innerWidth / 2)),
      y: Math.max(32, Math.min(innerHeight - 32, rect ? rect.top + rect.height / 2 : innerHeight / 2)),
    };
  }
  private layer() {
    const layer = document.createElement('div');
    layer.className = 'fx-layer';
    layer.setAttribute('aria-hidden', 'true');
    // A manual popover paints above modal dialogs without taking focus.
    layer.setAttribute('popover', 'manual');
    document.body.append(layer);
    try { layer.showPopover(); } catch { layer.removeAttribute('popover'); }
    window.setTimeout(() => layer.remove(), 1800);
    return layer;
  }
  private sprite(layer: HTMLElement, text: string, point: Point, color: string, frames: Keyframe[], duration = 900, delay = 0, className = '') {
    const node = document.createElement('span');
    node.className = `fx-sprite ${className}`;
    node.textContent = text;
    node.style.left = `${point.x}px`;
    node.style.top = `${point.y}px`;
    node.style.color = color;
    layer.append(node);
    if (typeof node.animate === 'function') {
      node.animate(frames, { duration, delay, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'both' });
    }
  }
  private burst(layer: HTMLElement, point: Point, color: string, count: number) {
    for (let i = 0; i < count; i++) {
      const angle = i / count * Math.PI * 2;
      const distance = this.light ? 35 : 65;
      this.sprite(layer, i % 2 ? '✦' : '●', point, color, [
        { opacity: 0, transform: 'translate(-50%,-50%) scale(.2)' },
        { opacity: 1, offset: .18 },
        { opacity: 0, transform: `translate(calc(-50% + ${Math.cos(angle) * distance}px),calc(-50% + ${Math.sin(angle) * distance}px)) scale(.5)` },
      ], 750, i * 10, 'fx-particle');
    }
  }
  captureLandmarks() {
    const points = new Map<number, Point>();
    document.querySelectorAll<HTMLElement>('.landmark-badge[data-landmark]').forEach(icon => {
      const rect = icon.getBoundingClientRect();
      points.set(Number(icon.dataset.landmark), { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
    });
    return points;
  }
  play(effects: GameEffect[], landmarkPoints = new Map<number, Point>()) {
    for (const effect of effects) {
      this.playSound(effect.type);
      if (!this.motionEnabled || document.hidden) continue;
      const layer = this.layer();
      const player = effect.type === 'rent' ? effect.to : effect.type === 'disaster' ? 0 : effect.player;
      const color = palette[player] ?? palette[0];
      if (effect.type === 'festival-start' || effect.type === 'festival-arrival') {
        const positions = effect.type === 'festival-start' ? effect.positions : [effect.position];
        for (const position of positions) {
          const point = this.point(`.tile[data-position="${position}"]`);
          this.burst(layer, point, '#e2b743', this.light ? 8 : 16);
          this.burst(layer, { x: point.x, y: point.y - 12 }, '#d94e70', this.light ? 5 : 10);
        }
        if (effect.type === 'festival-start') this.sprite(layer, '🎉 세계 축제!', this.point('.board-center'), '#b77d18', [{ opacity: 0, transform: 'translate(-50%,-50%) scale(.7)' }, { opacity: 1, transform: 'translate(-50%,-50%) scale(1.1)', offset: .25 }, { opacity: 0, transform: 'translate(-50%,-100%) scale(1)' }], 1300, 0, 'fx-label');
      } else if (effect.type === 'disaster') {
        for (const { position } of effect.targets) {
          const point = landmarkPoints.get(position) ?? this.point(`.tile[data-position="${position}"]`);
          this.sprite(layer, '🏛️', point, '#687077', [
            { opacity: 1, transform: 'translate(-50%,-50%) rotate(0deg)' },
            { opacity: 1, transform: 'translate(-60%,-48%) rotate(-12deg)', offset: .2 },
            { opacity: .8, transform: 'translate(-40%,-35%) rotate(15deg)', offset: .45 },
            { opacity: 0, transform: 'translate(-50%,20px) rotate(-25deg) scale(.2)' },
          ], 1000, 0, 'fx-collapse');
          for (let i = 0; i < (this.light ? 5 : 10); i++) {
            this.sprite(layer, i % 3 ? '▰' : '☁', point, i % 3 ? '#687077' : '#c4c8cb', [
              { opacity: 0, transform: 'translate(-50%,-50%) scale(.3)' },
              { opacity: .9, offset: .25 },
              { opacity: 0, transform: `translate(${Math.cos(i * 2.4) * (this.light ? 30 : 50)}px,${i % 3 ? 40 : -30}px) rotate(${i * 37}deg) scale(${i % 3 ? .4 : 1.8})` },
            ], 1100, 120 + i * 20, 'fx-debris');
          }
          document.querySelector(`.tile[data-position="${position}"]`)?.animate([
            { transform: 'translateX(0)' }, { transform: 'translateX(-3px)' },
            { transform: 'translateX(3px)' }, { transform: 'translateX(-2px)' }, { transform: 'translateX(0)' },
          ], { duration: 380 });
        }
      } else if (effect.type === 'rent') {
        const from = this.point(`.player-row[data-player="${effect.from}"]`);
        const to = this.point(`.player-row[data-player="${effect.to}"]`);
        for (let i = 0; i < (this.light ? 4 : 8); i++) {
          this.sprite(layer, '🪙', from, color, [
            { opacity: 0, transform: 'translate(-50%,-50%) scale(.6)' },
            { opacity: 1, transform: `translate(${(to.x - from.x) / 2 - 40}px,${(to.y - from.y) / 2 - 50}px) scale(1.1)`, offset: .45 },
            { opacity: 0, transform: `translate(${to.x - from.x}px,${to.y - from.y}px) scale(.5)` },
          ], 700, i * 55);
        }
        this.sprite(layer, `+${effect.amount}만`, to, '#1765c1', [{ opacity: 0, transform: 'translate(-50%,0)' }, { opacity: 1, offset: .2 }, { opacity: 0, transform: 'translate(-50%,-48px)' }], 1100, 200, 'fx-label');
      } else if (effect.type === 'victory') {
        for (let i = 0; i < (this.light ? 24 : 60); i++) {
          const x = (i + .5) / (this.light ? 24 : 60) * innerWidth;
          this.sprite(layer, i % 3 ? '▰' : '✦', { x, y: -25 }, i % 2 ? color : '#e4b94a', [
            { opacity: 0, transform: 'rotate(0deg)' }, { opacity: 1, offset: .1 },
            { opacity: 0, transform: `translate(${Math.sin(i) * 90}px,${innerHeight * .9}px) rotate(${i * 71}deg)` },
          ], 1400, i % 6 * 45, 'fx-confetti');
        }
        document.querySelector('.victory .trophy')?.animate([{ transform: 'scale(.5) rotate(-12deg)' }, { transform: 'scale(1.15) rotate(5deg)', offset: .65 }, { transform: 'scale(1) rotate(0)' }], { duration: 650 });
      } else {
        const point = effect.type === 'bonus' ? this.point(`.tile.active`) : this.point(`.tile[data-position="${effect.position}"]`);
        if (effect.type === 'purchase') {
          this.sprite(layer, '구매 완료 ✓', point, color, [{ opacity: 0, transform: 'translate(-50%,-50%) scale(1.8) rotate(-15deg)' }, { opacity: 1, transform: 'translate(-50%,-50%) scale(1) rotate(-8deg)', offset: .35 }, { opacity: 0, transform: 'translate(-50%,-75%) scale(1)' }], 1100, 0, 'fx-stamp');
          const tile = document.querySelector(`.tile[data-position="${effect.position}"]`);
          tile?.animate([{ boxShadow: `inset 0 0 0 30px ${color}99` }, { boxShadow: `inset 0 0 0 0px ${color}00` }], { duration: 700 });
          this.burst(layer, point, color, this.light ? 6 : 12);
        } else if (effect.type === 'landmark') {
          const icon = document.querySelector(`.tile[data-position="${effect.position}"] .landmark-badge`);
          icon?.animate([{ opacity: 0, transform: 'translateY(24px) scale(.3)' }, { opacity: 1, transform: 'translateY(-4px) scale(1.2)', offset: .7 }, { opacity: 1, transform: 'none' }], { duration: 650, composite: 'add' });
          this.burst(layer, { x: point.x, y: point.y - 10 }, '#d7aa38', this.light ? 7 : 14);
        } else if (effect.type === 'bonus') {
          this.sprite(layer, `+${effect.amount}만 원`, point, '#b78016', [{ opacity: 0, transform: 'translate(-50%,0) scale(.7)' }, { opacity: 1, transform: 'translate(-50%,-24px) scale(1.1)', offset: .25 }, { opacity: 0, transform: 'translate(-50%,-80px) scale(1)' }], 1100, 0, 'fx-label');
          this.burst(layer, point, '#e2b743', this.light ? 8 : 16);
        } else {
          const target = document.querySelector('#island-escape .event-icon, #island-notice .event-icon');
          const center = target ? this.point('#island-escape .event-icon, #island-notice .event-icon') : point;
          for (let i = 0; i < 5; i++) {
            const x = (i - 2) * 15;
            this.sprite(layer, '┃', { x: center.x + x, y: center.y }, '#657179', effect.type === 'escape' ? [
              { opacity: 1, transform: 'translate(-50%,-50%)' }, { opacity: 0, transform: `translate(${x * 2}px,-65px) rotate(${x}deg)` },
            ] : [{ opacity: 0, transform: 'translate(-50%,-90px)' }, { opacity: 1, transform: 'translate(-50%,-50%)', offset: .4 }, { opacity: 0, transform: 'translate(-50%,-50%)' }], 1000, i * 30, 'fx-bars');
          }
          if (effect.type === 'escape') this.burst(layer, center, '#e2b743', this.light ? 8 : 16);
        }
      }
    }
  }
  revealCard(dialog: HTMLDialogElement) {
    this.playSound('card');
    if (!this.motionEnabled) return;
    const deck = document.querySelector<HTMLElement>('.variable-deck');
    // Measure the resting dialog, before its entry transform affects the bounds.
    dialog.style.animation = 'none';
    const target = dialog.getBoundingClientRect();
    const source = deck?.getBoundingClientRect();
    if (source && source.bottom > 0 && source.top < innerHeight && source.right > 0 && source.left < innerWidth) {
      dialog.style.setProperty('--card-origin-x', `${source.left + source.width / 2 - target.left - target.width / 2}px`);
      dialog.style.setProperty('--card-origin-y', `${source.top + source.height / 2 - target.top - target.height / 2}px`);
      dialog.style.setProperty('--card-origin-scale-x', String(source.width / target.width));
      dialog.style.setProperty('--card-origin-scale-y', String(source.height / target.height));
    }
    dialog.style.removeProperty('animation');
    dialog.classList.add('card-reveal');
    deck?.classList.add('deck-drawing');
    dialog.inert = true;
    window.setTimeout(() => {
      deck?.classList.remove('deck-drawing');
      if (dialog.isConnected) {
        dialog.classList.replace('card-reveal', 'card-revealed');
        dialog.inert = false;
      }
    }, 850);
  }
}
