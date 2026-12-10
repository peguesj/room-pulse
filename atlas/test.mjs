import { chromium } from 'playwright'
import { fileURLToPath } from 'node:url'
import { mkdir, writeFile } from 'node:fs/promises'

const root = new URL('../', import.meta.url)
const evidence = new URL('evidence/atlas/', root)
await mkdir(evidence, { recursive: true })
const browser = await chromium.launch({headless:true, executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'})
const report={schema:'room-pulse.atlas-browser/1',observedAt:new Date().toISOString(),checks:[],network:[],errors:[]}
async function run(name,fn){try{await fn();report.checks.push({name,status:'passed'})}catch(e){report.checks.push({name,status:'failed',error:e.message});report.errors.push(e.stack)}}

await run('mounted five-surface workbench',async()=>{
 const page=await browser.newPage({viewport:{width:1440,height:1000}});page.on('pageerror',e=>report.errors.push(e.message));
 await page.goto('http://127.0.0.1:4173/atlas/standalone.html',{waitUntil:'domcontentloaded'});
 const refs=await page.evaluate(()=>{const ids=new Set(__atlas.screens.map(s=>s.id));return {duplicateScreens:__atlas.screens.length-ids.size,unresolvedActions:__atlas.screens.flatMap(s=>s.actions.filter(a=>!ids.has(a.to)).map(a=>a.to)),unresolvedJourneys:__atlas.journeys.flatMap(j=>[...j.steps,...j.branch.frames,j.branch.returnTo].filter(Boolean).filter(id=>!ids.has(id)))}});if(refs.duplicateScreens||refs.unresolvedActions.length||refs.unresolvedJourneys.length)throw new Error(`reference integrity failed ${JSON.stringify(refs)}`)
 for(const [label,title] of [['Screens','Screen library'],['Journeys','User journeys'],['UI kit','Component kit'],['Roles / access','Roles and access'],['Coverage','Coverage and handoff']]){await page.getByRole('button',{name:label,exact:true}).click();if(await page.locator('#page-title').textContent()!==title)throw new Error(`${label} did not mount`)}
 await page.screenshot({path:fileURLToPath(new URL('atlas-wide.png',evidence)),fullPage:true});await page.close()
})
await run('library search, hotspot, export and context',async()=>{
 const page=await browser.newPage({acceptDownloads:true});await page.goto('http://127.0.0.1:4173/atlas/standalone.html');
 const input=page.getByLabel('Search screens');await input.fill('not-a-screen');if(!(await page.getByText('No screens match.').isVisible()))throw new Error('empty search missing');await page.getByRole('button',{name:'Clear search'}).click();
 await page.getByRole('button',{name:/Participant · Ready/}).click();await page.getByRole('button',{name:'Reading view'}).click();if(!(await page.getByText('Authorized facts').isVisible()))throw new Error('reading view failed');await page.getByRole('button',{name:'Reading view'}).click();await page.getByRole('button',{name:'Choose Spark'}).click();if(!page.url().includes('screen=participant-submitting'))throw new Error('hotspot failed');
 await page.getByRole('button',{name:/Participant · Ready/}).click();const popupPromise=page.waitForEvent('popup');await page.getByRole('button',{name:'Expand'}).click();const popup=await popupPromise;await popup.waitForLoadState();if(await popup.locator('svg').count()!==1)throw new Error('expanded canvas missing');await popup.close();
 const download=page.waitForEvent('download');await page.getByRole('button',{name:'Export editable SVG'}).click();if(!(await download).suggestedFilename().endsWith('.svg'))throw new Error('SVG export failed');await page.close()
})
await run('deep link, history, branch and denied authority',async()=>{
 const page=await browser.newPage();await page.goto('http://127.0.0.1:4173/atlas/standalone.html?page=journeys&journey=audience-pulse&step=participant-reconnect&screen=participant-reconnect&device=mobile&persona=participant&theme=venue&variant=instrument');
 if(await page.locator('.step.active[data-step="participant-reconnect"]').count()!==1)throw new Error('branch deep link failed');await page.getByRole('button',{name:/Recover to Participant · Submitting/}).click();if(await page.locator('.step.active[data-step="participant-submitting"]').count()!==1)throw new Error('branch recovery failed');await page.getByRole('button',{name:'Roles / access'}).click();await page.getByRole('button',{name:'Preview denied state'}).click();if(!(await page.locator('.inspector').getByText('Host · Access denied',{exact:true}).isVisible()))throw new Error('negative fixture failed');await page.goBack();if(!(await page.getByText('Capability matrix').isVisible()))throw new Error('history restoration failed');await page.close()
})
await run('mobile and keyboard',async()=>{const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});await page.goto('http://127.0.0.1:4173/atlas/standalone.html');await page.keyboard.press('Tab');const tag=await page.evaluate(()=>document.activeElement?.tagName);if(!tag)throw new Error('focus missing');if(await page.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth))throw new Error('horizontal overflow');await page.screenshot({path:fileURLToPath(new URL('atlas-mobile.png',evidence)),fullPage:true});await page.close()})
await run('cold file offline load',async()=>{const page=await browser.newPage();page.on('request',r=>{if(!r.url().startsWith('file:')&&!r.url().startsWith('data:'))report.network.push(r.url())});await page.goto(new URL('standalone.html',import.meta.url).href,{waitUntil:'load'});if(!(await page.getByText('Screen library',{exact:true}).isVisible()))throw new Error('file load missing');await page.getByRole('button',{name:'Coverage'}).click();if(!(await page.getByText('Coverage and handoff',{exact:true}).isVisible()))throw new Error('offline interaction failed');await page.close()})
await browser.close();if(report.network.length)report.errors.push(`External requests: ${report.network.join(', ')}`);await writeFile(new URL('browser-checks.json',evidence),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));if(report.errors.length||report.checks.some(c=>c.status==='failed'))process.exitCode=1
