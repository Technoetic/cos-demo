import { cache } from './api.js';
import { Terminal } from './terminal.js';
import { notify } from './ui.js';

export const run = {
  sim: null,
  start(seed) {
    if (this.sim) return;
    this.seed = seed;
    const saved = cache.read('state');
    this.sim = new Terminal(seed, saved?.schema === 1 ? saved : null);
    this.tick();
  },
  save() {
    if (!this.sim) return true;
    const saved = cache.write('state',this.sim.data);
    if (!saved && !this.warned) {
      notify('탭 저장소가 차단되어 새로 열면 초기 상태로 돌아갑니다.',true);
      this.warned = true;
    }
    return saved;
  },
  commit(message) {
    this.save();
    this.paint(true);
    if (message) notify(message);
  },
  reset() {
    this.sim = new Terminal(this.seed);
    for (const key of ['draft','history','cargo','alarms']) cache.write(key,null);
    this.save();
  },
  tick() {
    let prev = performance.now(), savedAt = prev;
    // Visible windows can receive just one animation frame a second when occluded.
    // Account for elapsed time in small steps so the clock and queues agree.
    const tick = () => {
      const now = performance.now();
      if (document.hidden || now-prev < 32) return;
      let dt = Math.min((now-prev)/1000, 2);
      prev = now;
      if (this.sim.data.paused) return;
      let changed = false;
      while (dt>0) {
        const slice = Math.min(dt, .1);
        if (this.sim.advance(slice)) changed = true;
        dt -= slice;
      }
      if (changed || now-savedAt >= 2000) {
        this.save();
        savedAt = now;
      }
      this.paint(changed);
    };
    const frame = () => {tick();requestAnimationFrame(frame);};
    requestAnimationFrame(frame);
    setInterval(tick, 300);
    document.addEventListener('visibilitychange', () => {
      prev = performance.now();
      if (document.hidden) this.save();
    });
    addEventListener('pagehide', () => this.save());
  }
};
