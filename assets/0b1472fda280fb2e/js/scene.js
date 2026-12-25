import { esc } from './ui.js';
import { defs, floor, rack, crane } from './steel.js';
import { pathFor, clamp, vehicle, kindName } from './terminal.js';

const starts = [138, 486, 834];
const coords = c => [starts[Math.floor(c.col / 4)] + (c.col % 4) * 76, 338 - (c.level-1) * 62];
const smooth = t => t*t*(3-2*t);
function mix(a,b,t) {
  const f = smooth(clamp(t));
  return a.map((v,i) => v + (b[i] - v)*f);
}

function place(c) {
  const [x,y] = coords(c);
  const color = (c.col * 3 + c.level) % 3 === 0 ? 1 : 0;
  return `<g transform="translate(${x} ${y})">
    <use href="#bay"/><use id="unit-${c.id}" href="#cargo${color}" />
    <rect class="lamp" x="14" y="3" width="8" height="2.4" rx="1"/>
  </g>`;
}
function hit(c) {
  const [x,y] = coords(c);
  return `<g class="slot" transform="translate(${x} ${y})" data-cell="${c.id}" role="button" tabindex="${c.col===0 && c.level===4 ? 0 : -1}">
    <rect x="-35" y="-54" rx="2" width="70" height="54"/>
    <path d="M-32-40v-11h12m40 0h12v11m0 25v11H20m-40 0h-12v-11"/>
    <path class="target" d="M0-35v16m-8-8H8"/>
  </g>`;
}
export class Scene {
  constructor(root, sim, pick) {
    this.root = root;
    this.sim = sim;
    this.pick = pick;
    const cells = sim.data.cells;
    this.positions = new Map(cells.map(c => [c.id,coords(c)]));
    this.positions.set('WS-01',[52,338]);
    this.positions.set('WS-02',[1148,338]);
    root.innerHTML = `<svg viewBox="0 0 1200 467" class="diagram" role="group" aria-label="선반 48칸과 두 운반차. 방향키로 이동하고 Enter로 칸 선택" text-anchor="middle">
      ${defs()}<clipPath id="zoneclip"><rect width="1200" height="467"/></clipPath>
      <g class="world" clip-path="url(#zoneclip)">${floor()}${starts.map((x,i)=>rack('ABC'[i],x)).join('')}
      ${cells.map(place).join('')}
      <path class="route run0"/><path class="route run1"/>
      ${crane(0)}${crane(1)}
      ${cells.map(hit).join('')}
    </g><g class="levels"></g></svg><div class="zone-info"></div><div class="tip" role="tooltip" hidden></div>`;
    this.svg = root.querySelector('svg');
    this.tip = root.querySelector('.tip');
    this.detail = root.querySelector('.zone-info');
    this.detail.onclick = event => {
      const button=event.target.closest('[data-position]');
      if(button) pick(sim.find(button.dataset.position));
    };
    this.slots = cells.map(c => {
      const slot = root.querySelector(`[data-cell="${c.id}"]`);
      const unit = root.querySelector('#unit-'+c.id);
      slot.onclick = () => pick(c);
      slot.onpointerenter = e => { if(e.pointerType !== 'touch') this.explain(c,slot); };
      slot.onpointerleave = slot.onblur = () => { this.tip.hidden = true; };
      slot.onfocus = () => { if (slot.matches(':focus-visible')) this.explain(c,slot); };
      slot.onkeydown = e => this.keyboard(e, c, pick);
      return { slot, unit, lamp: unit.nextElementSibling };
    });
    this.cars = [0,1].map(i => {
      const g = root.querySelector('#car'+i);
      return { g, lift:g.querySelector('.lift'), load:g.querySelector('.load'), led:g.querySelector('.signal'),
        trail:root.querySelector('.run'+i), sign:g.querySelector('text').parentNode };
    });
  }
  keyboard(e, c, pick) {
    if (e.key==='Enter' || e.key===' ') { e.preventDefault(); pick(c); return; }
    const dir = {ArrowUp:[0,1],ArrowDown:[0,-1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];
    if (!dir) return;
    e.preventDefault();
    const index = this.sim.data.cells.findIndex(t => t.col===c.col+dir[0] && t.level===c.level+dir[1] && (!this.zone || t.zone===this.zone));
    if (index>=0) {
      this.svg.querySelector('[tabindex="0"]')?.setAttribute('tabindex','-1');
      this.slots[index].slot.setAttribute('tabindex','0');
      this.slots[index].slot.focus();
    }
  }
  explain(c, slot) {
    const job = this.sim.reserved(c.id);
    const rect = slot.getBoundingClientRect(), base = this.root.getBoundingClientRect();
    const text = job ? vehicle(job.lane)+' '+kindName(job.kind) + ' 배정' : (c.cargo || '빈칸');
    this.tip.textContent = c.id + '   ·   ' + text;
    this.tip.hidden = false;
    this.tip.style.left = Math.min(Math.max(96,rect.left-base.left+rect.width/2),base.width-96) + 'px';
    this.tip.style.top = Math.max(3,rect.top-base.top-36) + 'px';
  }
  zoom(zone) {
    this.zone = zone;
    const center = (starts['ABC'.indexOf(zone)] ?? 0)+114;
    const clip=this.svg.querySelector('#zoneclip rect');
    clip.setAttribute('x',zone ? center-171 : 0);
    clip.setAttribute('width',zone ? 342 : 1200);
    this.svg.querySelector('.levels').innerHTML= zone ? [4,3,2,1].map((n,i)=>`<text x="${center-174}" y="${121+62*i}" fill="#91a2b8" font-size="12">${n}F</text>`).join('') : '';
    this.slots.forEach(({slot},i)=>slot.setAttribute('aria-hidden',String(!!zone && this.sim.data.cells[i].zone!==zone)));
    this.sync(this.selected);
    this.svg.setAttribute('viewBox', zone ? `${center-192} 0 384 467` : '0 0 1200 467');
    this.root.classList.toggle('zoomed',!!zone);
    this.tip.hidden = true;
    this.svg.querySelector('[tabindex="0"]')?.setAttribute('tabindex','-1');
    this.slots[this.sim.data.cells.findIndex(c => (!zone || c.zone===zone) && c.level===4)].slot.setAttribute('tabindex','0');
  }
  matrix(pending) {
    if (!this.zone) return;
    const cells=this.sim.data.cells.filter(c=>c.zone===this.zone).sort((a,b)=>b.level-a.level||a.col-b.col);
    const n=cells.filter(c=>c.cargo).length;
    const matrix=`<div class="matrix-head"><b>${this.zone}구역 화물 배치</b><span>보관 ${n} / 16칸</span></div>
      <div class="matrix">${cells.map(c=>{
        const j=pending.get(c.id);
        return `<button class="${j?'busy':c.cargo?'filled':''}" data-position="${c.id}" aria-pressed="${this.selected===c.id}">
          <small>${c.id}</small><b>${j?kindName(j.kind)+' 배정':esc(c.cargo||'빈칸')}</b></button>`;
      }).join('')}</div>`;
    if(this.prev===matrix)return;
    const focus=this.detail.contains(document.activeElement) ? document.activeElement.dataset.position : null;
    this.detail.innerHTML=matrix;
    if(focus) this.detail.querySelector(`[data-position="${focus}"]`)?.focus({preventScroll:true});
    this.prev=matrix;
  }
  sync(selected) {
    this.selected=selected;
    const d = this.sim.data;
    const pending = new Map(this.sim.pending.map(j => [j.cell,j]));
    this.matrix(pending);
    d.cells.forEach((c,i) => {
      const {slot, unit, lamp} = this.slots[i];
      const job = pending.get(c.id);
      const visible = job && job.p >= .92 ? job.kind === 'in' : (c.cargo && !(job?.kind==='out' && job.p>=.31));
      unit.setAttribute('visibility', visible ? 'visible' : 'hidden');
      lamp.setAttribute('fill',visible ? '#4ce9c1' : '#294154');
      slot.classList.toggle('busy', Boolean(job));
      slot.classList.toggle('picked', selected === c.id);
      slot.classList.toggle('empty', !c.cargo);
      slot.setAttribute('aria-pressed',String(selected === c.id));
      slot.setAttribute('aria-label',c.id+' '+(c.cargo || '빈칸')+(job ? ' 배정됨' : ''));
    });
    this.draw();
  }
  draw() {
    this.sim.data.lanes.forEach((car,i) => {
      const {g,lift,load,led,trail,sign} = this.cars[i];
      const job = car.job, fault = this.sim.fault(i);
      let [x,y] = this.positions.get(car.at);
      if (job) {
        const [a,b] = pathFor(job.kind,job.cell,i).map(id => this.positions.get(id));
        const p = job.p;
        const destination = p < .19 ? a : b;
        const from = this.positions.get(job.from);
        x = p < .19 ? mix(from,a,p/.19)[0] : mix(a,b,(p-.31)/.36)[0];
        y = p < .19 ? mix(from,a,p/.19)[1] : mix(a,b,(p-.38)/.36)[1];
        const scale = Math.min(clamp((p-.19)/.12),clamp((.92-p)/.14));
        load.setAttribute('transform',`translate(0 ${(1-scale)*-4}) scale(${.88+scale*.15})`);
        load.setAttribute('visibility',p > .235 && p < .92 ? 'visible' : 'hidden');
        trail.setAttribute('d',`M${x} 385H${destination[0]}V${destination[1]-23}`);
      } else {
        load.setAttribute('visibility','hidden');
        trail.setAttribute('d','');
      }
      led.setAttribute('fill',fault ? '#ff4a52' : '#52ffb7');
      g.classList.toggle('broken',!!fault);
      const scaleX=.81+.19*clamp((Math.abs(x-600)-38)/17);
      g.setAttribute('transform',`translate(${x} 0) scale(${scaleX} 1)`);
      g.style.visibility=this.zone && Math.abs(starts['ABC'.indexOf(this.zone)]+114-x)>154 ? 'hidden' : '';
      lift.setAttribute('transform',`translate(0 ${y})`);
      const dx = i===0 ? Math.min(90,Math.max(0,142-x)) : Math.max(-90,Math.min(0,1058-x));
      sign.setAttribute('transform',`translate(${dx} 434)`);
    });
  }
}
