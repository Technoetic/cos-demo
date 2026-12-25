const KEY = 'cos-demo:v1:';
export const cache = {
  read(key) {
    try { return JSON.parse(sessionStorage.getItem(KEY + key)); } catch { return null; }
  },
  write(key, value) {
    try {
      if (value === null) sessionStorage.removeItem(KEY + key);
      else sessionStorage.setItem(KEY + key, JSON.stringify(value));
      return true;
    } catch { return false; }
  }
};

export class Api {
  async load(signal) {
    const url = new URL('../data/terminal.json', import.meta.url);
    const response = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]) });
    if (!response.ok) throw new Error('설비 정보를 받지 못했습니다.');
    const seed = await response.json();
    if (!seed.occupied?.length) return null;
    if (seed.schema !== 1 || seed.occupied.length !== 12 || seed.occupied.some(s => !/^[01]{4}$/.test(s))) throw new Error('설비 정보 형식이 잘못되었습니다.');
    return seed;
  }
  async version() {
    const url = new URL('./version.json', location.href);
    url.searchParams.set('check', Date.now());
    const res = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(5000) });
    if (res.ok) return (await res.json()).buildId;
  }
}
