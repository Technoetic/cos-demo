import { cache } from './api.js';
import { icon, modal, notify, choice, esc } from './ui.js';
import { vehicle, kindName, station } from './terminal.js';
import { run } from './run.js';

export class Dispatch {
  constructor(root, scene, signal) {
    this.el = root;
    this.scene = scene;
    this.sim = run.sim;
    const draft = cache.read('draft');
    this.kind = draft?.kind === 'out' ? 'out' : 'in';
    this.chosen = draft?.cell;
    this.raw = draft?.raw ?? '';
    this.dirty = !!draft?.dirty;
    this.el.innerHTML = `<div class="heading"><h2>${icon('send',19)}작업 지시</h2>
      ${draft?.dirty ? '<small class="restored">입력 복원됨</small>' : ''}
      <button type="button" class="text-btn" data-act="clear">${icon('reset',14)}초기화</button></div>
      <form class="order">
      <div class="kind segmented"><button type="button" data-kind="in">${icon('in',17)}입고</button><button type="button" data-kind="out">${icon('out',17)}불출</button></div>
      <div class="field"><label for="cargo-code">화물 번호</label>
        <div class="code-box">${icon('cube',18)}<input id="cargo-code" name="cargo" maxlength="16" autocapitalize="characters" spellcheck="false" autocomplete="off" placeholder="예) ULD-8215">
          <button type="button" data-act="suggest" aria-label="화물 번호 자동 생성" title="화물 번호 자동 생성">${icon('refresh',16)}</button></div>
      </div>
      <div class="field"><label for="dock">작업장</label><select id="dock"></select></div>
      <div class="field"><label for="cell">목적지</label><select id="cell"></select></div>
      <div class="assigned"><span>${icon('car',17)} 담당 운반차</span><strong></strong></div>
      <p class="form-error" role="alert" hidden></p>
      <button type="submit" class="primary"></button>
      </form>`;
    const get = q => root.querySelector(q);
    this.field = get('input');
    this.dock = get('#dock');
    this.slots = get('#cell');
    this.submit = get('[type=submit]');
    this.error = get('.form-error');
    this.field.oninput = () => {
      this.dirty = true;
      this.raw = this.field.value;
      this.error.hidden = true;
      this.persist();
    };
    root.onclick = e => {
      const el = e.target.closest('button');
      if (!el) return;
      if (el.dataset.kind) {
        if (this.kind !== el.dataset.kind) this.choose(el.dataset.kind);
      } else if (el.dataset.act === 'clear') {
        this.raw=''; this.dirty=false; this.choose('in');
        cache.write('draft',null);
      } else if (el.dataset.act === 'suggest') {
        this.sim.data.serial++;
        this.raw=''; this.dirty=false;
        this.sync();
        this.persist();
        run.save();
      }
    };
    this.dock.onchange = () => {
      const candidates=this.sim.available(this.kind,Number(this.dock.value));
      this.choose(this.kind, (candidates.find(c=>c.zone===this.scene.zone) ?? candidates[0])?.id);
    };
    this.slots.onchange = () => this.choose(this.kind,this.slots.value);
    root.addEventListener('change',e=>{
      if(e.target.tagName==='SELECT' && this.scene.zone && this.chosen && this.scene.zone!==this.chosen[0]) {
        document.querySelector('[data-zone="'+this.chosen[0]+'"]')?.click();
      }
    });
    get('form').onsubmit = e => { e.preventDefault(); this.send(); };
    signal.addEventListener('abort', () => { this.sim.data.hold = null; });
    this.sync();
  }
  persist() {
    if (!cache.write('draft',{kind:this.kind,cell:this.chosen,raw:this.raw,dirty:this.dirty})) notify('이 브라우저에서는 입력을 보관할 수 없습니다.',true);
  }
  pick(c) {
    const j = this.sim.reserved(c.id);
    if (j) {
      modal('배정된 보관 칸', `<p><strong>${c.id}</strong> · ${esc(j.cargo)}</p><p>${vehicle(j.lane)}에 ${kindName(j.kind)} 작업이 배정되어 있습니다. 작업 이력에서 진행 상황을 볼 수 있습니다.</p><a class="quiet" href="#/history">작업 이력 보기</a>`);
      return;
    }
    this.choose(c.cargo ? 'out' : 'in',c.id);
    if (matchMedia('(max-width: 920px)').matches) this.el.scrollIntoView({block:'nearest'});
  }
  choose(kind,cell) {
    this.kind = kind;
    this.chosen = cell;
    this.error.hidden = true;
    this.sync();
    this.persist();
  }
  sync() {
    const inbound = this.kind==='in';
    const available = this.sim.available(this.kind);
    const region = available.filter(c => c.zone===this.scene.zone);
    const target = available.find(c => c.id===this.chosen) ??
      region.find(c => !this.sim.fault(c.lane)) ?? region[0] ??
      available.find(c => !this.sim.fault(c.lane)) ?? available[0];
    this.chosen = target?.id;
    this.sim.data.hold = this.chosen ?? null;
    const lane = target?.lane;
    const value = inbound ? (this.dirty ? this.raw : this.sim.suggest()) : target?.cargo || '';
    if (this.field.value !== value) this.field.value = value;
    this.field.readOnly = !inbound;
    this.el.querySelector('[data-act=suggest]').hidden = !inbound;
    for (const button of this.el.querySelectorAll('[data-kind]')) button.setAttribute('aria-pressed',String(this.kind===button.dataset.kind));
    this.el.querySelector('label[for=dock]').textContent = inbound ? '출발 작업장' : '도착 작업장';
    const outside = this.scene.zone && target && target.zone!==this.scene.zone;
    this.el.querySelector('label[for=cell]').textContent = (inbound ? '보관 위치' : '불출 위치') + (outside ? ' · '+target.zone+'구역 선택됨' : '');
    const html = [0,1].map(i => {
      const ok = available.some(c => c.lane===i);
      return `<option value="${i}"${ok?'':' disabled'}${lane===i?' selected':''}>${station(i)} · ${i ? '동측':'서측'} 작업장${ok?'':' (선택 불가)'}</option>`;
    }).join('');
    if (html !== this.dockHTML) { this.dock.innerHTML = html; this.dockHTML = html; }
    if (target) this.dock.value = String(lane);
    const items = available.filter(c=>c.lane===lane).map(c => choice(c.id, c.id + '  ·  ' + (inbound ? c.zone+'구역 '+(c.col%4+1)+'열 '+c.level+'단' : c.cargo), target.id)).join('');
    if (this.slotHTML!==items) { this.slots.innerHTML = items || '<option>선택 가능한 칸이 없습니다</option>'; this.slotHTML=items; }
    this.slots.disabled = this.dock.disabled = !target;
    const fault = target && this.sim.fault(lane);
    const car = this.el.querySelector('.assigned strong');
    car.textContent = target ? vehicle(lane) + (fault ? ' · 정지' : '') : '—';
    car.className = fault ? 'red' : lane ? 'sky' : 'orange';
    this.submit.disabled = !target || !!fault;
    if (this.submit.dataset.kind !== this.kind || this.submit.dataset.fault !== String(!!fault)) {
      this.submit.innerHTML = fault ? '알람 해제 후 지시 가능' : icon('send',18) + kindName(this.kind)+' 작업 지시';
      this.submit.dataset.kind=this.kind;
      this.submit.dataset.fault=String(!!fault);
    }
    this.scene.sync(this.chosen);
  }
  send() {
    try {
      const cargo = this.field.value.trim().toUpperCase();
      const id = this.sim.submit({kind:this.kind, cell:this.chosen, cargo});
      const waiting = this.sim.data.queue.some(t=>t.id===id);
      if (this.kind==='in') { this.dirty=false; this.raw=''; }
      this.chosen = undefined;
      this.el.querySelector('.restored')?.remove();
      this.error.hidden = true;
      this.sync();
      if (this.dirty) this.persist(); else cache.write('draft',null);
      run.commit(cargo + ' ' + kindName(this.kind) + (waiting ? ' 작업을 대기열에 추가했습니다.' : ' 작업을 배정했습니다.') + (this.sim.data.paused ? ' 재생을 눌러 진행하세요.' : ''));
    } catch (err) {
      this.error.textContent = err.message;
      this.error.hidden = false;
      this.field.focus();
    }
  }
}
