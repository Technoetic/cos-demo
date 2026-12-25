import { Api, cache } from './api.js';
import { Router } from './router.js';
import { icon, time, action, modal } from './ui.js';
import { run } from './run.js';
import { Overview } from './overview.js';
import { History, Inventory, Alarms, trackJob } from './records.js';

const routes = new Map([
  ['/', { title:'통합 관제', symbol:'grid', Screen:Overview }],
  ['/cargo', { title:'화물 현황', symbol:'cube', Screen:Inventory }],
  ['/history', { title:'작업 이력', symbol:'history', Screen:History }],
  ['/alarms', { title:'알람 관리', symbol:'bell', Screen:Alarms }]
]);

const logo = new URL('../logo.svg',import.meta.url).href;
const top = document.getElementById('top');
top.innerHTML = `<div class="top-inner">
  <a class="brand" href="#/" aria-label="COS 통합 관제"><img width="33" height="33" src="${logo}" alt=""><b>COS</b><span>설비 통합관제 시스템</span></a>
  <nav aria-label="관제 메뉴">${[...routes].map(([path,r])=>`<a href="#${path}">${icon(r.symbol,18)}${r.title}${path==='/alarms'?'<em hidden></em>':''}</a>`).join('')}</nav>
  <div class="header-tools"><button data-act="settings" class="sim-switch" title="시뮬레이션 설정"><i></i>시뮬레이션 ${icon('down',14)}</button>
    <time aria-label="현재 시각"></time>${action('help','help','사용 안내')}</div>
</div>`;
const badge = top.querySelector('em');
const clock = top.querySelector('time');
const simButton=top.querySelector('.sim-switch');
function showClock() { clock.textContent=time(Date.now()); }
showClock(); setInterval(showClock,1000);

function showHelp() {
  modal('COS 사용 안내', `<p>가상의 항공 화물터미널을 관제합니다. 이 탭에서만 동작하며 실제 설비나 물류 시스템으로 명령을 보내지 않습니다.</p>
    <ol class="guide"><li><b>입고</b> 빈칸을 선택하고 화물 번호를 확인한 뒤 입고 작업을 지시합니다.</li>
    <li><b>불출</b> 보관 중인 화물을 눌러 작업장으로 꺼냅니다. 각 운반차는 담당 구역에서 순서대로 움직입니다.</li>
    <li><b>결과 확인</b> 작업 이력에서 화물 번호를 눌러 모의 화물관리 시스템(LOS)에 기록됐는지 확인합니다.</li>
    <li><b>알람 체험</b> 알람 관리에서 위치 센서 지연을 재현하고 해제해 보세요. 확인은 읽음 표시만 합니다.</li></ol>
    <p>상단 시뮬레이션 메뉴에서 자동 작업을 끄거나 예시 데이터로 되돌릴 수 있습니다.</p>
    <small>COS · 데모 v${document.querySelector('meta[name=application-version]').content}</small>`);
}
const router=new Router(new Api(),routes,seed=>{
  run.start(seed);
  run.paint(true);
},()=>run.save());
function showSettings() {
  const d=run.sim.data;
  modal('시뮬레이션 설정', `<p>샘플 화물만 사용하는 데모입니다. 진행 기록과 입력한 값은 현재 탭에 보관합니다.</p>
    <div class="setting"><span><b>자동 작업 생성</b><small>운반차가 비면 다음 작업을 배정합니다.</small></span>
      <button role="switch" aria-label="자동 작업 생성" aria-checked="${d.auto}" id="auto"></button></div>
    <div class="setting"><span><b>시뮬레이션</b><small>두 운반차의 동작을 함께 제어합니다.</small></span>
      <button class="quiet" id="toggle">${d.paused?'재생':'일시정지'}</button></div>
    <button id="reset" class="quiet full">${icon('reset',16)} 데모 데이터 초기화</button>`);
  document.getElementById('auto').onclick = e=>{
    d.auto=!d.auto;
    e.currentTarget.setAttribute('aria-checked',String(d.auto));
    run.commit(d.auto?'자동 작업 생성을 시작했습니다.':'이미 등록한 작업만 마무리합니다.');
  };
  document.getElementById('toggle').onclick = e=>{
    d.paused=!d.paused;
    e.currentTarget.textContent=d.paused?'재생':'일시정지';
    run.commit();
  };
  document.getElementById('reset').onclick = ()=>{
    document.querySelector('dialog').close();
    modal('데모 데이터 초기화','<p>이 탭의 작업, 입력한 화물 번호, 알람 이력을 지우고 처음 예시로 돌아갑니다.</p>','초기화',()=>{
      run.reset();cache.write('zoom',null);
      if(location.hash==='#/') router.show(false);
      else location.hash='/';
    });
  };
}
top.onclick=e=>{
  const act=e.target.closest('button')?.dataset.act;
  if(act==='help')showHelp();
  if(act==='settings' && run.sim)showSettings();
};
run.paint = changed=>{
  if(changed) {
    trackJob();
    const d=run.sim.data;
    const n=d.alerts.filter(a=>!a.ack).length;
    badge.hidden=!n;
    badge.textContent=n;
    simButton.classList.toggle('idle',d.paused);
    simButton.title=d.paused?'일시정지 중 · 시뮬레이션 설정':'시뮬레이션 설정';
  }
  router.screen?.tick(changed);
};
router.start();
