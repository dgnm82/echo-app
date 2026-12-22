#!/usr/bin/env node
// Wave 4.1 cross-Echo carry-over gate. Runs the Playwright phone test tools/test_carry_over.py.
// Needs a static server for this worktree (default http://localhost:8814/, override with CARRY_URL). If none answers, starts one on :8814.
const {spawn, spawnSync} = require('child_process');
const http = require('http');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const URL = process.env.CARRY_URL || 'http://localhost:8814/';
function up(u){return new Promise(res=>{const q=http.get(u,r=>{r.resume();res(r.statusCode===200)});q.on('error',()=>res(false));q.setTimeout(2000,()=>{q.destroy();res(false)})})}
(async()=>{
  let srv=null;
  if(!await up(URL)){
    const port=new URL(URL).port||'80';
    srv=spawn('python3',['-m','http.server',port],{cwd:ROOT,stdio:'ignore'});
    for(let i=0;i<20&&!(await up(URL));i++) await new Promise(r=>setTimeout(r,250));
  }
  const r=spawnSync('python3',[path.join(__dirname,'test_carry_over.py'),URL],{stdio:'inherit',cwd:ROOT});
  if(srv) srv.kill();
  if(r.status!==0){console.error('carry-over test FAILED');process.exit(1)}
})();
