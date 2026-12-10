import {createRequire} from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
const {build}=createRequire(process.cwd()+'/package.json')('esbuild');
const out='/mnt/c/Users/lev68/Documents/Codex/2026-11-30/project-handover-antigravity-codex-this-is/work/w5b5/live-cache';
fs.mkdirSync(out,{recursive:true});
for(const variant of ['before','after']) {
  await build({entryPoints:['tests/browser/liveCache.tsx'],bundle:true,write:true,outfile:path.join(out,variant+'.js'),format:'iife',define:{'process.env.NODE_ENV':'"production"','import.meta.env':'{}'},plugins:variant==='before'?[{name:'frozen-hook-baseline',setup(b){b.onLoad({filter:/src\/hooks\/(useScheduleSource|useAcademicCalendar)\.ts$/},args=>({contents:execFileSync('git',['show','311c43d:'+path.relative(process.cwd(),args.path)],{encoding:'utf8'}),loader:'ts',resolveDir:path.dirname(args.path)}));}}]:[]});
}
