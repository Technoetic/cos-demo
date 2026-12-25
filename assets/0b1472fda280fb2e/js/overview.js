import { icon, status, esc, action, modal, notify } from './ui.js';
import { vehicle, station, steps, phase, kindName, pathFor } from './terminal.js';
import { Scene } from './scene.js';
import { Dispatch } from './dispatch.js';
import { run } from './run.js';
import { cache } from './api.js';
import { jobDetail, rowFor, tableHead } from './records.js';

const tiles = [
  ['car','가동 운반차','mint'], ['layers','보관 점유율','sky'],
  ['in','입고 완료','mint'], ['out','불출 완료','violet'], ['bell','미확인 알람','orange']
];

function metrics(d) {
  const qty = d.cells.filter(c=>c.cargo).length;
  const ratio = Math.round(qty/d.cells.length*100);
  const live = d.paused ? 0 : d.lanes.filter((c,i)=>c.job && !run.sim.fault(i)).length;
  const values = [
    [live, '/ 2 대'], [ratio+'%', qty+' / '+d.cells.length+' 칸'],
    [d.total.in,'건'], [d.total.out,'건'], [d.alerts.filter(a=>!a.ack).length,'건']
  ];
  return tiles.map(([type,title,color],i) => {
    const [n,unit] = values[i];
    const tag = i ? 'a' : 'div';
    return `<${tag} class="metric" ${i ? `href="#/${['','cargo','history','history','alarms'][i]}" data-metric="${i}"` : ''}>
      <span class="metric-icon ${color}">${icon(type,23)}</span>
      <div><span>${title}</span><div class="value"><b class="${n===0?'zero':''}">${n}</b><small>${unit}</small></div></div>
      ${i===1 ? `<progress value="${qty}" max="48" aria-label="보관 점유율"></progress>` : ''}
    </${tag}>`;
  }).join('');
}

function vehiclePanel(i) {
  return `<section class="panel vehicle lane${i}" id="v${i}">
    <div class="car-title"><span class="machine-icon">${icon('car',22)}</span><h3>${vehicle(i)}</h3>
      <span class="tag"></span><button class="more" aria-label="${vehicle(i)} 상세" data-vehicle="${i}">${icon('chevron',18)}</button></div>
    <div class="car-body"></div>
    <div class="progress-label"><span></span><b></b></div>
    <progress max="100" value="0" aria-label="${vehicle(i)} 작업 진행률"></progress>
  </section>`;
}
export class Overview {
  constructor(el, signal) {
    this.el = el;
    this.signal = signal;
    this.sim = run.sim;
  }
  render() {
    this.el.innerHTML = `<h1 class="sr">설비 통합 관제</h1>
      <section class="panel metrics" aria-label="터미널 현황"></section>
      <div class="workspace">
        <section class="panel monitor">
          <div class="heading map-head">
            <h2>설비 모니터링</h2>
            <div class="segmented zone" aria-label="보관 구역">${['','A','B','C'].map(z => `<button data-zone="${z}">${z? z+'구역':'전체'}</button>`).join('')}</div>
            <div class="tools">
              ${action('pause','pause','일시정지')}
              <label class="speed"><span class="sr">재생 속도</span><select aria-label="재생 속도">${[.5,1,2,4].map(v => `<option value="${v}">${v}×</option>`).join('')}</select>${icon('down',13)}</label>
              ${action('wide','wide','관제도 확대')}
            </div>
          </div>
          <div class="scene"></div>
          <footer class="map-foot">
            <div class="legend"><span><i></i>빈칸</span><span><i></i>보관 중</span><span><i></i>이송 중</span><span><i></i>선택 위치</span></div>
            <button data-act="map-help" class="text-btn">${icon('info',15)} 칸 선택 안내</button>
          </footer>
        </section>
        <section class="panel dispatch"></section>
        <div class="cars">${vehiclePanel(0)}${vehiclePanel(1)}</div>
        <section class="panel queue"><div class="heading"><h2>작업 대기열 <em></em></h2><a href="#/history" class="text-btn">전체 보기 ${icon('chevron',15)}</a></div><div class="queue-list"></div></section>
      </div>
      <section class="panel recent"><div class="heading"><h2>최근 작업</h2><a href="#/history" class="text-btn">작업 이력 ${icon('chevron',15)}</a></div>
        <div class="table-wrap"><table>${tableHead}<tbody></tbody></table></div></section>`;
    const get = q => this.el.querySelector(q);
    this.board = new Scene(get('.scene'),this.sim,c=>{
      if (document.body.classList.contains('expanded') && !this.sim.reserved(c.id)) this.expand(false);
      this.dispatch.pick(c);
    });
    this.dispatch = new Dispatch(get('.dispatch'),this.board,this.signal);
    this.vehicles = [0,1].map(i => {
      const panel = get('#v'+i);
      const find = q=>panel.querySelector(q);
      return {tag:find('.tag'), body:find('.car-body'), label:find('.progress-label span'), pct:find('.progress-label b'), bar:find('progress')};
    });
    this.metrics = get('.metrics');
    this.rows = get('tbody');
    this.queue = get('.queue-list');
    this.pause = get('[data-act=pause]');
    this.wide = get('[data-act=wide]');
    this.defaultZoom();
    this.signal.addEventListener('abort',()=>{document.getElementById('top').inert=false;});
    this.el.addEventListener('click',e=>this.click(e),{signal:this.signal});
    get('.speed select').value = this.sim.data.speed;
    get('.speed select').onchange = e => { this.sim.data.speed = Number(e.target.value); run.commit(); };
    document.addEventListener('keydown',e => {
      if (e.key==='Escape' && !document.querySelector('dialog').open) this.expand(false);
    }, {signal:this.signal});
    this.tick(true);
  }
  defaultZoom() {
    const chosen = cache.read('zoom');
    this.zoom(['','A','B','C'].includes(chosen) ? chosen : (matchMedia('(max-width: 600px)').matches ? 'A':''));
  }
  zoom(zone) {
    this.board.zoom(zone);
    if (zone && this.dispatch.chosen?.[0]!==zone) this.dispatch.choose(this.dispatch.kind);
    else this.dispatch.sync();
    this.el.querySelectorAll('[data-zone]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.zone===zone)));
  }
  expand(yes) {
    document.body.classList.toggle('expanded',yes);
    this.wide.setAttribute('aria-label', this.wide.title = yes?'관제도 축소':'관제도 확대');
    this.wide.innerHTML = icon(yes?'narrow':'wide');
    if (yes) this.wide.focus();
    this.el.querySelectorAll('.metrics,.dispatch,.cars,.queue,.recent').forEach(el=>el.inert=yes);
    document.getElementById('top').inert=yes;
  }
  click(e) {
    const btn = e.target.closest('button,a');
    if (!btn) return;
    const d = this.sim.data, b=btn.dataset;
    if (b.zone !== undefined) { this.zoom(b.zone); cache.write('zoom',b.zone); }
    if (b.metric && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
      const i = Number(b.metric);
      if (i===2 || i===3) cache.write('history',{filter:i===2?'in':'out',query:''});
      if (i===1) cache.write('cargo',{filter:'stored',query:''});
      if (i===4) cache.write('alarms',{filter:'all',query:''});
    }
    if (btn.closest('.queue') && btn.tagName==='A') cache.write('history',{filter:'active',query:''});
    if (btn.closest('.recent') && btn.tagName==='A') cache.write('history',null);
    if (b.act==='wide') this.expand(!document.body.classList.contains('expanded'));
    if (b.act==='pause') { d.paused = !d.paused; run.commit(d.paused ? '시뮬레이션을 일시정지했습니다.' : '시뮬레이션을 재생합니다.'); }
    if (b.act==='map-help') modal('선반에서 작업 선택',`<p>빈칸을 누르면 <b>입고</b>, 화물이 있는 칸을 누르면 <b>불출</b>이 선택됩니다. 작업 지시 버튼을 누르면 운반차에 배정됩니다.</p><p>예를 들어 <b>A-03-2</b>는 A구역 3열 2단입니다. 좌우 작업장이 담당하는 구역은 서로 다릅니다.</p><p>확대 화면은 Esc로 닫고, 키보드로는 방향키와 Enter를 사용하세요.</p>`);
    if (b.job) jobDetail(Number(b.job));
    if (b.vehicle !== undefined) {
      const i=Number(b.vehicle), item=d.lanes[i];
      if (item.job) jobDetail(item.job.id);
      else modal(vehicle(i),'배정 대기 중입니다. 현재 위치는 '+esc(item.at)+'입니다.');
    }
    if (b.cancel) modal('대기 작업 취소','<p>아직 시작하지 않은 이 지시를 취소할까요?</p>','작업 취소',()=>{
      try { this.sim.cancel(Number(b.cancel)); run.commit('지시를 취소했습니다.'); } catch (err) {notify(err.message,true);}
    });
  }
  sync() {
    const d=this.sim.data;
    const metricsHTML=metrics(d);
    if (this.prevMetrics!==metricsHTML) { this.metrics.innerHTML=metricsHTML; this.prevMetrics=metricsHTML; }
    const mode=d.paused?'재생':'일시정지';
    if (this.pause.title!==mode) {
      this.pause.innerHTML=icon(d.paused?'play':'pause');
      this.pause.setAttribute('aria-label',this.pause.title=mode);
    }
    this.el.classList.toggle('paused',d.paused);
    this.dispatch.sync();
    this.el.querySelector('.queue em').textContent = d.queue.length;
    const html=d.queue.map(j=>`<div class="queued"><button data-job="${j.id}"><span class="${j.kind==='in'?'mint':'violet'}">${kindName(j.kind)}</span><b>${esc(j.cargo)}</b><small>${j.cell}</small></button>
        <button data-cancel="${j.id}" title="대기 작업 취소" aria-label="${esc(j.cargo)} 취소">${icon('close',16)}</button></div>`).join('') ||
      `<div class="empty">${icon('list',23)}<span>대기 중인 작업이 없습니다.</span></div>`;
    if (html!==this.queueHTML) {this.queue.innerHTML=html; this.queueHTML=html;}
    const logs=[...this.sim.pending,...d.log].sort((a,b)=>b.at-a.at).slice(0,5).map(rowFor).join('');
    if (this.logs!==logs) {this.rows.innerHTML=logs;this.logs=logs;}
    d.lanes.forEach((car,i)=>{
      const v=this.vehicles[i], j=car.job, fault=this.sim.fault(i);
      v.tag.innerHTML=fault?status('알람','red'):d.paused?status('일시정지','orange'):j?status('가동 중','mint'):status('대기');
      const path=j?pathFor(j.kind,j.cell,i):[car.at,station(i)];
      v.body.innerHTML=j?`<span class="kind-tag ${j.kind==='in'?'mint':'violet'}">${kindName(j.kind)}</span>
        <b>${esc(j.cargo)}</b><span class="path">${path[0]} ${icon('right',15)} ${path[1]}</span>`:`<span>현재 위치</span> <b>${esc(car.at)}</b>`;
      v.label.textContent=fault?'센서 응답 대기':j?steps[phase(j.p)]:'배정 대기';
    });
  }
  tick(changed) {
    if (changed) this.sync();
    this.board.draw();
    this.sim.data.lanes.forEach((car,i)=>{
      const v=this.vehicles[i],pct=Math.floor((car.job?.p||0)*100);
      if(v.pct.textContent!==pct+'%') {
        v.pct.textContent=pct+'%';
        v.bar.value=pct;
      }
    });
  }
}
