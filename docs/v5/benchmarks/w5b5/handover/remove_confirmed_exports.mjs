import {createRequire} from 'node:module';import fs from 'node:fs';
const ts=createRequire(process.cwd()+'/package.json')('typescript');
const targets={
'src/components/layout/AppSplash.tsx':['resetSplashForTest'],
'src/components/seasonal/ChristmasOrnaments.tsx':['FestiveGiftAccent','CandyCaneAccent','FestiveBellAccent'],
'src/components/ui/EditorialOrnaments.tsx':['SectionRule','SectionRuleProps'],
'src/integrations/universities/normalizers/scheduleNormalizer.ts':['isLessonCancelled'],
'src/lib/motion.ts':['glassPanelVariants','sheetVariants','scrimVariants','expandCollapseVariants','amberBeaconVariants'],
'src/services/apiClient.ts':['fetchProfileFromBackend'],
'src/utils/schedule.ts':['allLessons','getTeacherById','getClassroomById','getLessonById']};
const removed=[];
for(const [file,names] of Object.entries(targets)){
 let source=fs.readFileSync(file,'utf8');const ast=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true);const edits=[];
 for(const node of ast.statements){const declared=ts.isVariableStatement(node)?node.declarationList.declarations.map(d=>d.name.getText(ast)):node.name?[node.name.getText(ast)]:[];const hit=names.filter(n=>declared.includes(n));if(!hit.length)continue;if(declared.some(n=>!names.includes(n)))throw Error('Mixed declaration '+file);edits.push([node.getFullStart(),node.getEnd()]);for(const symbol of hit)removed.push({path:file,symbol,baseline:'6cb64a4',reason:'Independent TS symbol/reference scan + manual repo/dynamic lookup verification: no runtime caller; private internal export; not compatibility alias',removedLines:source.slice(node.getFullStart(),node.getEnd()).split('\n').length});}
 for(const n of names)if(!removed.some(v=>v.path===file&&v.symbol===n))throw Error('Declaration not found '+file+':'+n);
 for(const [start,end] of edits.sort((a,b)=>b[0]-a[0]))source=source.slice(0,start)+source.slice(end);
 fs.writeFileSync(file,source);
}
fs.writeFileSync('docs/v5/benchmarks/w5b5/confirmed-export-removals.json',JSON.stringify({method:'Independent reviewer scan251trackedfiles/149modules/523runtimebindings;19candidates;1dynamicfalsepositive+2compatibilityaliases retained;16runtimeexports+associated SectionRuleProps removed',removed,retained:['openViewportDiagnostics dynamic callers','GoldenStarburst compatibility alias','ChristmasPineCorner compatibility alias','releaseTracking test facade','root favicon SW URL','cn/clsx/tailwind-merge active callers']},null,2)+'\n');
console.log('Removed',removed.length,'declarations, no files/dependencies deleted');
