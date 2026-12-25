// Two independent lanes, one work station per lane. All coordinates and identifiers are fictional.
export const station = lane => 'WS-0' + (lane + 1);
export const vehicle = lane => 'ETV-0' + (lane + 1);
export const kindName = kind => kind === 'in' ? '입고' : '불출';
export const cargoId = num => 'ULD-' + String(num).padStart(4, '0');
export const steps = ['차량 호출', '화물 인수', '이송 중', '위치 확인', '화물 인계', 'LOS 기록'];
export const phase = p => [0.19, 0.31, 0.67, 0.78, 0.92, 1.01].findIndex(edge => p < edge);
export const duration = 24;
export const pathFor = (kind, cell, lane) => kind === 'in' ? [station(lane), cell] : [cell, station(lane)];
export const clamp = x => Math.min(1, Math.max(0, x));

function init(seed, now) {
  const cells = [];
  let serial = seed.firstCargo;
  seed.occupied.forEach((mask, col) => {
    const zone = seed.zones[Math.floor(col / 4)];
    for (let level = 1; level <= 4; level++) {
      const cargo = mask[level - 1] === '1' ? cargoId(serial++) : null;
      cells.push({ id: zone + '-0' + (col % 4 + 1) + '-' + level, zone, col, level, lane: Number(col >= 6),
        cargo, since: cargo ? now - (serial % 41 + 5) * 60_000 : null });
    }
  });
  const log = cells.filter(c => c.cargo).map((c, i) => ({
    id: i + 1, lane: c.lane, kind: 'in', cargo: c.cargo, cell: c.id, at: c.since - 24000, end: c.since, source: 'sample'
  }));
  cells.filter(c => !c.cargo).slice(0, 12).forEach((c, i) => {
    const end = now - (i * 3 + 2) * 60000;
    const cargo = cargoId(8051 + i);
    log.push({ id: log.length + 1, lane: c.lane, kind: 'in', cargo, cell: c.id, at: end-84000, end: end-60000, source: 'sample' });
    log.push({ id: log.length + 1, lane: c.lane, kind: 'out', cargo, cell: c.id, at: end-24000, end, source: 'sample' });
  });
  log.sort((a, b) => b.end - a.end);
  return { schema: seed.schema, cells, log, counter: log.length, serial: seed.nextCargo, auto: true,
    total: { in: serial - seed.firstCargo + 12, out: 12 }, speed: 1, paused: false, hold: null, queue: [],
    lanes: [0, 1].map(i => ({ at: i ? 'B-04-2' : station(i), job: null, wait: 0, cycle: i * 5 })),
    alerts: [{ id: 1, lane: 1, start: now-306000, resolved: now-298000, ack: null }] };
}

export class Terminal {
  constructor(seed, snapshot, now = Date.now()) {
    this.data = snapshot ?? init(seed, now);
    if (snapshot) return;
    this.submit({ kind: 'in', cell: 'A-03-3', cargo: 'ULD-8200' }, 'auto', now-12720);
    this.submit({ kind: 'out', cell: 'C-02-3', cargo: this.find('C-02-3').cargo }, 'auto', now-12480);
    this.data.lanes[0].job.p = .53;
    this.data.lanes[1].job.p = .52;
  }
  find(id) { return this.data.cells.find(c => c.id === id); }
  fault(lane) { return this.data.alerts.find(a => a.lane === lane && !a.resolved); }
  get pending() { return [...this.data.lanes.map(l => l.job).filter(Boolean), ...this.data.queue]; }
  reserved(id) { return this.pending.find(j => j.cell === id); }
  available(kind, lane) {
    const used = new Set(this.pending.map(j => j.cell));
    return this.data.cells.filter(c => (lane === undefined || c.lane === lane) && Boolean(c.cargo) === (kind === 'out') && !used.has(c.id));
  }
  cargoTaken(id) { return this.data.cells.some(c => c.cargo === id) || this.pending.some(j => j.cargo === id); }
  suggest() {
    while (this.cargoTaken(cargoId(this.data.serial))) this.data.serial++;
    return cargoId(this.data.serial);
  }
  validate({ kind, cell, cargo }) {
    const target = this.find(cell);
    if (!['in','out'].includes(kind) || !target) return '사용할 수 있는 위치를 선택하세요.';
    if (this.reserved(cell)) return '이미 지시가 등록된 위치입니다.';
    if (this.fault(target.lane)) return vehicle(target.lane) + '의 알람을 먼저 해제하세요.';
    if (kind === 'out') return target.cargo && target.cargo === cargo ? '' : '보관 중인 화물을 다시 선택하세요.';
    if (target.cargo) return '빈 보관 칸을 선택하세요.';
    if (!/^[A-Z0-9][A-Z0-9-]{2,15}$/.test(cargo)) return '영문, 숫자, 붙임표로 3~16자를 입력하세요.';
    if (this.cargoTaken(cargo)) return '이미 보관 중이거나 이송 예정인 화물입니다.';
    return '';
  }
  submit(order, source = 'user', now = Date.now()) {
    const error = this.validate(order);
    if (error) throw new Error(error);
    const d = this.data, lane = this.find(order.cell).lane;
    const job = { id: ++d.counter, kind: order.kind, cell: order.cell, cargo: order.cargo, lane, at: now, source };
    if (order.kind === 'in' && order.cargo === cargoId(d.serial)) d.serial++;
    d.queue.push(job);
    this.start(lane, now);
    return job.id;
  }
  start(lane, now) {
    const d = this.data, car = d.lanes[lane];
    if (car.job || this.fault(lane)) return;
    const i = d.queue.findIndex(j => j.lane === lane);
    if (i < 0) return;
    car.job = { ...d.queue.splice(i, 1)[0], from: car.at, started: now, p: 0 };
  }
  automatic(lane, now) {
    const d = this.data, car = d.lanes[lane];
    const options = this.available(car.cycle % 2 ? 'in' : 'out', lane).filter(c => c.id !== d.hold);
    car.cycle++;
    if (!options.length) { car.wait = 1; return; }
    const samples = options.filter(c => !c.cargo || d.log.find(j=>j.cell===c.id && !j.cancelled)?.source!=='user');
    const pool = samples.length ? samples : options;
    const c = pool[(car.cycle * 7 + lane) % pool.length];
    const cargo = c.cargo || this.suggest();
    this.submit({ kind: c.cargo ? 'out' : 'in', cargo, cell: c.id }, 'auto', now);
  }
  finish(car, now) {
    const d = this.data, j = car.job, c = this.find(j.cell);
    c.cargo = j.kind === 'in' ? j.cargo : null;
    c.since = c.cargo ? now : null;
    car.at = pathFor(j.kind, j.cell, j.lane)[1];
    car.job = null;
    car.wait = j.lane ? 4.8 : 2.4;
    d.total[j.kind]++;
    d.log.unshift({ ...j, end: now });
    if (d.log.length > 300) d.log.pop();
    this.start(j.lane, now);
  }
  advance(seconds, now = Date.now()) {
    const d = this.data;
    if (d.paused) return false;
    let changed = false;
    d.lanes.forEach((car, i) => {
      if (this.fault(i)) return;
      const dt = seconds * d.speed;
      if (car.job) {
        const before = phase(car.job.p);
        car.job.p = clamp(car.job.p + dt / duration);
        if (car.job.p >= 1) { this.finish(car, now); changed = true; }
        else if (phase(car.job.p) !== before) changed = true;
      } else if (d.auto && (car.wait -= dt) <= 0) {
        this.automatic(i, now);
        changed = true;
      }
    });
    return changed;
  }
  cancel(id) {
    const i = this.data.queue.findIndex(q => q.id === id);
    if (i < 0) throw new Error('대기 상태인 작업만 취소할 수 있습니다.');
    const [j] = this.data.queue.splice(i, 1);
    this.data.log.unshift({ ...j, end: Date.now(), cancelled: true });
    this.data.log.length = Math.min(300, this.data.log.length);
  }
  alarm(lane, now = Date.now()) {
    if (![0,1].includes(lane)) return;
    const alerts = this.data.alerts;
    const active = this.fault(lane);
    if (active) {
      active.resolved = now;
      active.ack ||= now;
      this.start(lane, now);
    } else {
      alerts.unshift({ id: (alerts[0]?.id ?? 0) + 1, lane, start: now, resolved: null, ack: null });
      const older = alerts.findLast(a => a.resolved && a.ack);
      if (alerts.length > 100 && older) alerts.splice(alerts.indexOf(older), 1);
    }
  }
}
