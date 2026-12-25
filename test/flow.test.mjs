import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Terminal, vehicle, duration, phase, pathFor } from '../src/js/terminal.js';
const seed = JSON.parse(readFileSync(new URL('../src/data/terminal.json',import.meta.url)));
const setup = () => {
  const sim = new Terminal(seed);
  sim.data.auto=false;
  return sim;
};
test('demo begins with a valid inbound and a stored outbound',()=>{
  const t=setup();
  assert.equal(t.data.cells.length,48);
  assert.equal(t.pending.length,2);
  for(const j of t.pending) {
    assert.equal(t.find(j.cell).cargo,j.kind==='in'?null:j.cargo);
    assert.equal(typeof j.cargo, 'string');
    assert.equal(t.find(j.cell).lane,j.lane);
  }
});
test('one inbound then one outbound only changes its own position and ledger once',()=>{
  const t=setup();
  t.advance(duration);
  const totals={...t.data.total};
  const pos=t.available('in')[0], cell=pos.id;
  const cargo='DEMO-021';
  const id=t.submit({kind:'in',cell,cargo});
  assert.equal(pos.cargo,null);
  t.advance(duration*.9);
  assert.equal(pos.cargo,null);
  assert.ok(phase(t.data.lanes[pos.lane].job.p) >= 4);
  const resumed=new Terminal(seed,JSON.parse(JSON.stringify(t.data)));
  resumed.advance(4);
  assert.equal(resumed.find(cell).cargo,cargo);
  assert.equal(resumed.data.log.filter(j=>j.id===id).length,1);
  assert.throws(()=>resumed.submit({kind:'in',cell,cargo:'OTHER'}));
  assert.throws(()=>resumed.submit({kind:'out',cell,cargo:'OTHER'}));
  resumed.submit({kind:'out',cell,cargo});
  assert.equal(resumed.find(cell).cargo,cargo);
  resumed.advance(duration);
  resumed.advance(duration);
  assert.equal(resumed.find(cell).cargo,null);
  assert.deepEqual(resumed.data.total,{in:totals.in+1,out:totals.out+1});
});
test('reject duplicates, unsafe and malformed labels, double booking and invalid cells',()=>{
  const t=setup();
  const a=t.available('in',0)[0].id, b=t.available('in',1)[0].id;
  for(const cargo of ['','a','A/B','=', '=1*2','🏁','<a>', 'A'.repeat(17),t.pending[0].cargo,t.available('out')[0].cargo]) {
    assert.throws(()=>t.submit({kind:'in',cargo,cell:a}));
  }
  t.submit({kind:'in',cargo:'HOLD-88',cell:a});
  assert.throws(()=>t.submit({kind:'in',cargo:'HOLD-88',cell:b}));
  assert.throws(()=>t.submit({kind:'in',cargo:'SECOND',cell:a}));
  assert.throws(()=>t.submit({kind:'in',cargo:'SECOND',cell:'D-09-99'}));
  assert.throws(()=>t.submit({kind:'x',cargo:'UNKNOWN',cell:b}));
});
test('each lane dequeues in order, only waiting items may be cancelled',()=>{
  const t=setup();
  const q=t.available('in',0).slice(0,3).map((c,i)=>t.submit({kind:'in',cargo:'ORD-'+i,cell:c.id}));
  assert.equal(t.data.queue.length,3);
  t.cancel(q[1]);
  assert.ok(t.data.log[0].cancelled);
  assert.throws(()=>t.cancel(q[1]));
  t.advance(duration);
  assert.equal(t.pending[0].id,q[0]);
  assert.throws(()=>t.cancel(q[0]));
  t.advance(duration);
  assert.equal(t.pending[0].id,q[2]);
  assert.equal(t.data.lanes[1].job,null);
  assert.equal(t.data.cells.filter(c=>c.cargo==='ORD-1').length,0);
});
test('fault, acknowledgement, release and time scale are independent',()=>{
  const t=setup();
  const [a,b]=t.data.lanes;
  const p=a.job.p;
  t.alarm(0);
  t.fault(0).ack=Date.now();
  t.advance(1);
  assert.equal(a.job.p,p);
  assert.ok(b.job.p>.52);
  assert.throws(()=>t.submit({kind:'in',cell:t.available('in',0)[0].id,cargo:'BLOCKED'}));
  t.alarm(0);
  t.data.paused=true;
  t.advance(8);
  assert.equal(a.job.p,p);
  t.data.paused=false;
  t.data.speed=2;
  t.advance(duration/16);
  assert.equal(a.job.p,p+.125);
});
test('automatic cycle balances stock across 1,000+ transfers and bounds history',()=>{
  const t=new Terminal(seed);
  t.data.hold=t.available('in')[0].id;
  for(let i=0;i<19000;i++) {
    if (!t.advance(1))continue;
    const cargo=t.data.cells.filter(c=>c.cargo).map(c=>c.cargo);
    assert.equal(cargo.length,new Set(cargo).size);
    assert.equal(t.data.total.in-t.data.total.out,cargo.length);
    assert.equal(t.find(t.data.hold).cargo,null);
    for(const j of t.pending) {
      assert.equal(t.find(j.cell).lane,j.lane);
      assert.ok(pathFor(j.kind,j.cell,j.lane).includes(j.cell));
      assert.match(vehicle(j.lane),/^ETV-0[12]$/);
    }
  }
  assert.ok(t.data.counter>1000);
  assert.equal(t.data.log.length,300);
});
