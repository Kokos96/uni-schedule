import {createRequire} from 'node:module';
import fs from 'node:fs';
const {build}=createRequire(process.cwd()+'/package.json')('esbuild');
const out='/mnt/c/Users/lev68/Documents/Codex/2026-11-30/project-handover-antigravity-codex-this-is/work/w5b5/attendance';fs.mkdirSync(out,{recursive:true});fs.writeFileSync(out+'/index.html','<!doctype html><script src="/fixture.js"></script>');
await build({entryPoints:['tests/browser/attendanceSync.ts'],bundle:true,outfile:out+'/fixture.js',format:'iife',define:{'import.meta.env':JSON.stringify({VITE_API_BASE_URL:'http://127.0.0.1:4287'})}});
