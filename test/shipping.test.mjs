import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import fs from 'node:fs';
import { build } from '../build.mjs';
import { serve } from '../server.mjs';

test('static build, HTTP validation, rollback and subpath-friendly links', async t => {
  const root=fs.mkdtempSync(join(tmpdir(),'cos-test-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const dist=join(root,'dist');
  fs.cpSync('src',join(root,'src'),{recursive:true});
  fs.copyFileSync('package.json',join(root,'package.json'));
  const first=build(root,dist);
  const server=createServer((req,res)=>serve(dist,req,res));
  await new Promise(done=>server.listen(0,'127.0.0.1',done));
  t.after(()=>new Promise(done=>server.close(done)));
  const get=(route,opts)=>fetch('http://127.0.0.1:'+server.address().port+route,opts);
  const page=await get('/');
  assert.equal(page.status,200);
  const html=await page.text();
  assert.match(html,new RegExp('webapp-build" content="'+first));
  assert.doesNotMatch(html,/__BUILD__|__VERSION__|src="\/|href="\/|<style/);
  const ver=await get('/version.json');
  assert.equal((await ver.json()).buildId,first);
  for(const response of [page,ver]) {
    assert.equal(response.headers.get('cache-control'),'no-cache');
    assert.ok(response.headers.get('etag'));
    const validated=await fetch(response.url,{headers:{'If-None-Match':response.headers.get('etag')}});
    assert.equal(validated.status,304);
  }
  const old='/assets/'+first+'/js/main.js';
  const app=await get(old);
  assert.equal(app.status,200);
  assert.match(app.headers.get('cache-control'),/immutable/);
  for(const missing of ['/api/nonesuch','/assets/missing.js','/package.json','/src/js/main.js','/nonexistent']) assert.equal((await get(missing)).status,404);
  const source=join(root,'src','css','base.css');
  const css=fs.readFileSync(source);
  fs.appendFileSync(source,'\n/* new release */');
  const second=build(root,dist);
  assert.notEqual(first,second);
  assert.equal((await (await get('/version.json')).json()).buildId,second);
  assert.equal((await get(old)).status,200);
  fs.writeFileSync(source,css);
  assert.equal(build(root,dist),first);
  assert.equal((await get('/assets/'+second+'/js/main.js')).status,200);
});
