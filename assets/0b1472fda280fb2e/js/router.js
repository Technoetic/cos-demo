import { icon } from './ui.js';

const build = document.querySelector('meta[name="webapp-build"]').content;
const outlet = document.querySelector('main');
export class Router {
  constructor(api, routes, prepare, persist) {
    this.api = api;
    this.routes = routes;
    this.prepare = prepare;
    this.persist = persist;
    this.latest = build;
    this.sent = 0;
    this.received = 0;
  }
  start() {
    addEventListener('hashchange', () => this.show(true));
    addEventListener('pageshow', () => this.ask());
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) this.ask();
    });
    document.querySelector('.skip').onclick = e => { e.preventDefault(); outlet.focus(); };
    this.show(false);
  }
  async ask() {
    const serial = ++this.sent;
    try {
      const id = await this.api.version();
      if (serial <= this.received || !/^[a-f0-9]{16}$/.test(id)) return;
      this.received = serial;
      this.latest = id;
      document.querySelector('#update').textContent = id === build ? '' : '다음 화면에서 새 버전을 엽니다.';
    } catch { /* A version service outage must not stop the simulation. */ }
  }
  async show(changing) {
    this.active?.abort();
    this.active = new AbortController();
    const { signal } = this.active;
    const key = location.hash.slice(1) || '/';
    const route = this.routes.get(key);
    this.screen = null;
    document.querySelector('dialog').close();
    document.body.classList.remove('expanded');
    document.title = (route?.title ?? '화면 없음') + ' · COS';
    document.querySelectorAll('nav a').forEach(a => {
      if (a.hash === '#' + key) a.setAttribute('aria-current','page');
      else a.removeAttribute('aria-current');
    });
    const pending = changing ? Promise.race([this.ask(), new Promise(done => setTimeout(done, 280))]) : null;
    if (!changing) this.ask();
    const wait = setTimeout(() => this.message('설비 정보를 불러오는 중…'), 170);
    signal.addEventListener('abort', () => clearTimeout(wait), {once: true});
    let seed, failed;
    try { if (route) seed = await this.api.load(signal); }
    catch { failed = true; }
    if (changing) await pending;
    clearTimeout(wait);
    if (signal.aborted) return;
    if (changing && this.latest !== build && this.persist()) {
      location.reload();
      return;
    }
    if (!route) this.message('요청한 화면을 찾을 수 없습니다.', '돌아가기');
    else if (failed) this.message('설비 정보를 불러오지 못했습니다.', '다시 시도');
    else if (!seed) this.message('표시할 설비가 없습니다.', '다시 시도');
    else {
      try {
        this.prepare(seed);
        this.screen = new route.Screen(outlet, signal);
        this.screen.render();
      } catch (error) {
        console.error(error);
        this.screen = null;
        this.message('관제 화면을 열지 못했습니다.', '다시 시도');
      }
    }
    outlet.focus({preventScroll: true});
    window.scrollTo(0,0);
  }
  message(text, button) {
    outlet.innerHTML = `<section class="notice" role="${button ? 'alert' : 'status'}">${icon(button ? 'alarm' : 'activity',32)}<h1>${text}</h1>${button ? `<button class="quiet">${button}</button>` : ''}</section>`;
    if (button) outlet.querySelector('button').onclick = () => {
      if (button === '돌아가기') location.hash = '/';
      else this.show(true);
    };
  }
}
