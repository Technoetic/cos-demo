import { cache } from './api.js';
import { icon, status, esc, modal, time, date, options } from './ui.js';
import { kindName, vehicle, pathFor, phase, steps } from './terminal.js';
import { run } from './run.js';

const path = j => pathFor(j.kind,j.cell,j.lane).map(esc).join(icon('right',15));
const tag = j => j.cancelled ? status('취소') : j.end ? status('완료','mint') :
  j.p===undefined ? status('대기','orange') : run.sim.fault(j.lane) ? status('알람','red') :
  run.sim.data.paused ? status('일시정지','orange') : status(steps[phase(j.p)],'sky');
const source = j => ({sample:'예시',auto:'자동',user:'직접'})[j.source];

export const tableHead = '<thead><tr><th>요청 시각</th><th>구분</th><th>화물 번호</th><th>이동 경로</th><th>담당 설비</th><th>상태</th><th>지시</th><th>상세</th></tr></thead>';
export function rowFor(j) {
  return `<tr><td>${time(j.at)}</td><td class="${j.kind==='in'?'mint':'violet'}">${kindName(j.kind)}</td>
    <td><button data-job="${j.id}" class="ref">${esc(j.cargo)}</button></td><td><span class="path">${path(j)}</span></td>
    <td>${vehicle(j.lane)}</td><td>${tag(j)}</td><td>${source(j)}</td>
    <td><button class="more" data-job="${j.id}" aria-label="작업 ${j.id} 상세">${icon('chevron',16)}</button></td></tr>`;
}
export function jobDetail(id) {
  const job=[...run.sim.pending,...run.sim.data.log].find(j=>j.id===id);
  if(!job) return;
  modal(kindName(job.kind)+' 작업 #'+id,`<div data-tracking="${id}"></div>`);
  trackJob();
}
export function trackJob() {
  const panel=document.querySelector('dialog[open] [data-tracking]');
  if(!panel)return;
  const j=[...run.sim.pending,...run.sim.data.log].find(job=>job.id===Number(panel.dataset.tracking));
  if(!j) {panel.textContent='기록 보관 범위를 벗어난 작업입니다.';return;}
  const end=j.end ? date(j.end)+' '+time(j.end) : '—';
  const step = j.cancelled ? -1 : j.end ? steps.length : j.p === undefined ? -1 : phase(j.p);
  const sent = j.end && !j.cancelled;
  const state = j.cancelled ? '이송 전 취소된 작업입니다.' : sent ? 'COS가 이송 결과를 모의 LOS에 기록했습니다.' :
    run.sim.fault(j.lane) ? '센서 응답을 기다립니다. 알람 관리에서 해제하면 이어집니다.' :
    j.p===undefined ? '먼저 배정된 작업을 마치면 이송을 시작합니다.' :
    run.sim.data.paused ? '시뮬레이션이 일시정지 상태입니다.' : [
      '관제 프로그램이 운반차에 출발 위치를 전달합니다.',
      '화물을 운반차의 받침대로 넘깁니다.',
      '운반차가 목적지로 이동하며 받침대 높이를 맞춥니다.',
      '센서로 정지 위치를 확인합니다.',
      '양쪽 롤러가 화물을 목적지로 옮깁니다.',
      '운반차와 지상 제어반이 COS에 처리 결과를 전달합니다.'
    ][step];
  panel.innerHTML = `<dl>
    <dt>화물 번호</dt><dd>${esc(j.cargo)}</dd><dt>지시 방식</dt><dd>${source(j)}</dd>
    <dt>이동 경로</dt><dd class="path">${path(j)}</dd><dt>운반차</dt><dd>${vehicle(j.lane)}</dd>
    <dt>요청 시각</dt><dd>${date(j.at)} ${time(j.at)}</dd><dt>종료 시각</dt><dd>${end}</dd>
    <dt>작업 상태</dt><dd>${tag(j)}</dd></dl>
    <ol class="steps">${steps.map((s,i)=>`<li class="${i<step?'mint':i===step?'orange':''}">${icon(i<step?'check':i===step?'activity':'clock',16)}${s}</li>`).join('')}</ol>
    <p role="status">${state}</p>`;
}
function setup(view, key, heading, lead, filters, buttons, columns, hint) {
  const saved=cache.read(key) || {};
  view.key=key;
  view.el.innerHTML=`<div class="page-head"><div><h1>${heading}</h1><p>${lead}</p></div><div class="extra">${buttons}</div></div>
    <section class="panel sheet">
      <div class="toolbar">
        <select aria-label="목록 필터">${options(filters,saved.filter||'all')}</select>
        <label class="search">${icon('search')}<input type="search" aria-label="목록 검색" placeholder="${hint}" maxlength="60" autocomplete="off"></label>
        <small class="result"></small>
      </div><div class="table-wrap"><table>${columns}<tbody></tbody></table></div>
      <div class="pager"><button class="square" data-page="-1" aria-label="이전 페이지">${icon('left')}</button><span></span><button class="square" data-page="1" aria-label="다음 페이지">${icon('right')}</button></div>
    </section>`;
  const el = view.el;
  const input = el.querySelector('input'), select=el.querySelector('select');
  input.value=saved.query||'';
  view.num=0;
  function draw() {
    view.filter=select.value;
    view.query=input.value.trim().toUpperCase();
    view.refresh();
  }
  select.onchange=input.oninput=()=>{
    view.num=0;
    cache.write(key,{filter:select.value,query:input.value});
    draw();
  };
  el.addEventListener('click',e=>{
    const b=e.target.closest('button');
    if(!b) return;
    if(b.dataset.page) {
      view.num += Number(b.dataset.page);draw();
    } else if (b.dataset.job) jobDetail(Number(b.dataset.job));
    else view.act?.(b.dataset);
  },{signal:view.signal});
  draw();
}
function results(view, items, draw) {
  const pages=Math.max(1,Math.ceil(items.length/12));
  view.num=Math.max(0,Math.min(view.num,pages-1));
  const get=q=>view.el.querySelector(q);
  const body=items.slice(view.num*12,view.num*12+12).map(draw).join('') || '<tr><td colspan="8" class="no-rows">조건에 맞는 항목이 없습니다.</td></tr>';
  if (view.prev!==body) {
    const old=document.activeElement;
    const focus=get('tbody').contains(old) ? [...get('tbody').querySelectorAll('button')].indexOf(old) : -1;
    get('tbody').innerHTML=body;
    if (focus>=0) get('tbody').querySelectorAll('button')[focus]?.focus({preventScroll:true});
    view.prev=body;
  }
  get('.result').textContent='총 '+items.length+'건';
  get('.pager span').textContent=(view.num+1)+' / '+pages;
  get('[data-page="-1"]').disabled=!view.num;
  get('[data-page="1"]').disabled=view.num>=pages-1;
}
export class History {
  constructor(el,signal) {this.el=el;this.signal=signal;}
  render() {
    setup(this,'history','작업 이력','최근 완료·취소 300건과 진행 중인 작업을 조회합니다.',
      [['all','모든 작업'],['user','직접 지시'],['active','이송·대기 중'],['in','입고'],['out','불출'],['done','완료'],['cancelled','취소']],
      '',tableHead,'화물 번호, 설비, 위치 검색');
  }
  refresh() {
    const items=[...run.sim.pending,...run.sim.data.log].filter(j=>{
      const flags={all:true,user:j.source==='user', active:!j.end,in:j.kind==='in',out:j.kind==='out',done:j.end&&!j.cancelled,cancelled:j.cancelled};
      return flags[this.filter] && [j.cargo,vehicle(j.lane),kindName(j.kind),...pathFor(j.kind,j.cell,j.lane)].join(' ').includes(this.query);
    }).sort((a,b)=>b.at-a.at || b.id-a.id);
    results(this,items,rowFor);
  }
  tick(c) { if (c) this.refresh(); }
}
export class Inventory {
  constructor(el,signal) {this.el=el;this.signal=signal;}
  render() {
    setup(this,'cargo','화물 현황','보관 위치에서 화물을 찾거나 빈칸을 선택해 관제 화면으로 이동합니다.',
      [['all','모든 위치'],['stored','보관 중'],['free','빈칸'],['busy','배정된 위치'],['A','A구역'],['B','B구역'],['C','C구역']],
      '', '<thead><tr><th>보관 위치</th><th>화물 번호</th><th>상태</th><th>담당 운반차</th><th>보관 시각</th><th>작업 선택</th></tr></thead>','화물 번호, 위치 검색');
  }
  refresh() {
    const pending = new Map(run.sim.pending.map(j=>[j.cell,j]));
    const items=run.sim.data.cells.filter(c=>{
      const j=pending.get(c.id), f=this.filter;
      const match=f==='all' || f===c.zone || (f==='busy'&&j) || (f==='stored'&&c.cargo) || (f==='free'&&!c.cargo&&!j);
      return match && [c.id,c.cargo,j?.cargo,vehicle(c.lane)].join(' ').includes(this.query);
    });
    results(this,items,c=>{
      const j=pending.get(c.id);
      return `<tr><td class="ref">${c.id}</td><td>${esc(c.cargo||j?.cargo||'—')}</td>
        <td>${j?status(kindName(j.kind)+' 배정','sky'):c.cargo?status('보관 중','mint'):status('빈칸')}</td><td>${vehicle(c.lane)}</td>
        <td>${c.since ? date(c.since)+' '+time(c.since) : '—'}</td><td>${j?
        `<button data-job="${j.id}" class="text-btn">작업 상세 ${icon('chevron',14)}</button>`:
        `<button class="small-btn" data-pick="${c.id}">${c.cargo?'불출':'입고'} 선택</button>`}</td></tr>`;
    });
  }
  act(b) {
    if(!b.pick)return;
    const c=run.sim.find(b.pick);
    const draft=cache.read('draft')||{};
    cache.write('draft',{...draft,kind:c.cargo?'out':'in',cell:c.id});
    cache.write('zoom',matchMedia('(max-width: 600px)').matches?c.zone:'');
    location.hash='/';
  }
  tick(c) {if (c) this.refresh();}
}
export class Alarms {
  constructor(el,signal) {this.el=el;this.signal=signal;}
  render() {
    setup(this,'alarms','알람 관리','센서 지연을 재현하면 해당 운반차만 정지합니다. 알람을 해제하면 작업이 이어집니다.',
      [['all','전체 알람'],['pending','미확인'],['on','발생 중'],['off','해제됨']],
      '<button class="quiet" data-ack="all">모두 확인</button><button class="primary" data-test="1">알람 시뮬레이션</button>',
      '<thead><tr><th>발생 시각</th><th>설비</th><th>알람 내용</th><th>상태</th><th>확인</th><th>해제</th></tr></thead>','설비, 알람 검색');
  }
  refresh() {
    const items=run.sim.data.alerts.filter(a=>{
      const flags={all:true,pending:!a.ack,on:!a.resolved,off:!!a.resolved};
      return flags[this.filter] && (vehicle(a.lane)+' 위치 센서 응답 지연').includes(this.query);
    });
    results(this,items,a=>`<tr><td>${date(a.start)} ${time(a.start)}</td><td>${vehicle(a.lane)}</td><td>위치 센서 응답 지연</td>
      <td>${a.resolved?status('해제됨','mint'):status('발생 중','red')}</td>
      <td>${a.ack?'확인 '+time(a.ack):`<button data-ack="${a.id}" class="small-btn">알람 확인</button>`}</td>
      <td>${a.resolved?time(a.resolved):`<button data-clear="${a.lane}" class="small-btn">해제 및 재개</button>`}</td></tr>`);
    this.el.querySelector('[data-ack=all]').disabled=run.sim.data.alerts.every(a=>a.ack);
    this.el.querySelector('[data-test]').disabled=!!(run.sim.fault(0)&&run.sim.fault(1));
  }
  act(b) {
    if(b.ack) {
      for(const a of run.sim.data.alerts) if(!a.ack && (b.ack==='all'||+b.ack===a.id)) a.ack=Date.now();
      run.commit('알람을 확인했습니다.');
    }
    if(b.clear!==undefined) {run.sim.alarm(+b.clear); run.commit(vehicle(+b.clear)+' 알람을 해제했습니다.');}
    if(b.test) {
      modal('알람 시뮬레이션',`<p>위치 센서의 응답이 늦어진 상황을 시연합니다. 해제할 때까지 선택한 운반차가 정지합니다.</p>
        <label class="field">대상 운반차<select id="test-car">${[0,1].filter(i=>!run.sim.fault(i)).map(i=>`<option value="${i}">${vehicle(i)}</option>`).join('')}</select></label>`,
        '알람 발생',()=>{
          const lane=+document.querySelector('#test-car').value;
          run.sim.alarm(lane); cache.write('alarms',null);
          this.el.querySelector('.toolbar input').value='';
          this.el.querySelector('.toolbar select').value=this.filter='all';this.query=''; this.num=0;
          run.commit(vehicle(lane)+' 센서 지연을 재현합니다.');
        });
    }
  }
  tick(c) { if (c) this.refresh(); }
}
