import {DatabaseSync} from 'node:sqlite'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import worker from '../dist/server/index.js'
const sqlite=new DatabaseSync(':memory:')
sqlite.exec(fs.readFileSync('drizzle/0000_huntboard.sql','utf8'))
const DB={prepare(sql){
 const stmt=sqlite.prepare(sql)
 const wrap=(...args)=>({bind:wrap,first:()=>stmt.get(...args),all:()=>({results:stmt.all(...args)}),run:()=>({meta:stmt.run(...args)})})
 return wrap()
}}
const email='sample@example.org', env={DB,HUNTBOARD_DEFAULTS:JSON.stringify({email,name:'Sample',target:20,role:'SDE',salary:10})}
const req=(path,body,user=email)=>worker.fetch(new Request('https://example.org'+path,{method:body?'POST':'GET',headers:{...(user?{'oai-authenticated-user-id':'user','oai-authenticated-user-email':user}:{}),'Content-Type':'application/json','X-Huntboard':'1'},body:body?JSON.stringify(body):undefined}),env)
const api=async body=>(await req('/api/board',body)).json()
const rpc=async (name,args,user)=>{const r=await (await req('/mcp',{jsonrpc:'2.0',method:'tools/call',params:{name,arguments:args},id:1},user)).json();const msg=r.result.content[0].text;return r.result.isError?msg:JSON.parse(msg)}
for(const user of ['', 'other@example.org']){
 assert.equal((await req('/api/board',undefined,user)).status,403)
 assert.equal((await req('/app.js',undefined,user)).status,403)
 assert.ok(!(await (await req('/',undefined,user)).text()).includes(email))
 assert.match(await rpc('huntboard_status',{},user),/owner/)
 assert.match(await rpc('huntboard_log',{jobs:[{}]},user),/owner/)
}
const date='2025-01-01'
const entry={company:'Example',role:'SDE',loc:'Noida',sub:'Pending confirmation',sent:date,url:'https://example.org/jobs/1?utm_source=listing',notes:'awaiting receipt'}
const log=jobs=>rpc('huntboard_log',{jobs})
const status=()=>rpc('huntboard_status',{date})
const first=(await log([entry])).results[0].job
assert.equal((await status()).confirmedOnDay,0)
assert.match(await log([{...entry,url:'https://example.org/jobs/1',role:'Engineer'}]),/duplicate/)
assert.match(await log([{id:first.id,revision:first.revision,sub:'Confirmed',sent:date}]),/evidence/)
const updated=(await log([{id:first.id,revision:first.revision,sub:'Confirmed',sent:date,notes:'Confirmed by sample employer'}])).results[0].job
assert.equal((await status()).confirmedOnDay,1)
assert.equal((await api()).jobs.length,1)
assert.equal(updated.stage,'Applied')
assert.ok(updated.notes.includes(entry.notes))
assert.ok((await api({action:'save',job:first})).error)
const next=await api({action:'save',job:{...updated,stage:'Interview'}})
assert.equal(next.jobs[0].stage,'Interview')
assert.equal((await status()).confirmedOnDay,1)
assert.equal((await status()).jobs[0].stage,'Interview')
const saved=await api({action:'profile',p:{...next.p,role:'General SDE'}})
assert.equal(saved.p.role,'General SDE')
assert.ok((await api({action:'profile',p:next.p})).error)
assert.equal((await api({action:'delete',id:first.id,revision:next.jobs[0].revision})).jobs.length,0)
assert.equal((await log(Array.from({length:20},(_,i)=>({...entry,company:'Demo '+i,url:'',sub:'Blocked'})))).results.filter(r=>r.saved).length,20)
assert.equal((await status()).confirmedOnDay,0)
console.log('Huntboard access, editor, status, duplicate, conflict, date and batch tests passed.')
