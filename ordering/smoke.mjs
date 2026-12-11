import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { Readable } from 'node:stream'
process.env.NURTURE_DEMO = '1'
process.env.NURTURE_MENU = new URL('./cutso-menu.json',import.meta.url).pathname.replace(/^\/(?=[A-Za-z]:)/,'')
const {handleRequest} = await import('./server.mjs')
async function call(url, {data, staff=false, status=200, raw=false} = {}) {
  const req = Readable.from(data ? [Buffer.from(JSON.stringify(data))] : [])
  Object.assign(req,{url, method:data?'POST':'GET', headers:{}})
  if (data) req.headers['content-type']='application/json'
  if (staff) req.headers.authorization='Basic '+Buffer.from('staff:demo').toString('base64')
  const res = {
    setHeader() {},
    writeHead(code) { this.code=code; this.headersSent=true },
    end(payload) { this.payload=payload }
  }
  await handleRequest(req,res)
  assert.equal(res.code,status,res.payload)
  return raw ? String(res.payload) : JSON.parse(res.payload)
}
assert.equal((await call('/health')).ok,true)
await call('/api/staff/orders',{status:401})
await call('/api/menu?table=P4&key=invalid',{status:403})
const tables=(await call('/api/staff/orders',{staff:true})).tables
const tableQuery=new URL(tables[0].link,'http://localhost').search
const {menu}=await call('/api/public-menu')
assert.equal(menu.length,204)
const dish=menu.find(x=>x.name==='Kaapi Latte')
assert.equal((await call('/api/menu'+tableQuery)).table,'P4')
const data={requestId:randomUUID(),note:'Less sugar ~ please',items:[{id:dish.id,quantity:2,price:1}]}
const order=await call('/api/orders'+tableQuery,{data,status:201})
assert.equal(order.total,19000)
assert.equal((await call('/api/orders'+tableQuery,{data})).id,order.id)
assert.equal((await call('/api/staff/orders',{staff:true})).orders.length,1)
const action='/api/staff/orders/'+order.id
const tracking='/api/orders/'+order.id
await call(action,{data:{status:'served'},staff:true,status:409})
await call(action,{staff:true,status:409})
await call(action,{data:{status:'accepted'},status:401})
await call(action,{data:{status:'accepted'},staff:true})
assert.equal((await call(tracking)).status,'accepted')
assert.equal((await call(action,{staff:true})).items[0].note,data.note)
await call(action,{status:401})
await call(action,{data:{status:'declined'},staff:true,status:409})
await call(action,{data:{status:'served'},staff:true})
assert.equal((await call(tracking)).status,'served')
console.log('PASS: table links, staff authorization, server pricing, duplicate prevention and guest status updates')

const schedule=await call('/api/courts')
const tomorrow=await call('/api/courts?date='+schedule.dates[1])
const court=tomorrow.courts[0]
const slot=court.slots[0]
const request={court:court.id,starts:slot.starts,requestId:randomUUID()}
const booking=await call('/api/court-bookings',{data:request,status:201})
assert.equal((await call('/api/court-bookings',{data:request})).id,booking.id)
const contender={...request,requestId:randomUUID()}
await call('/api/court-bookings',{data:contender,status:409})
assert.ok(!(await call('/api/courts?date='+tomorrow.date)).courts[0].slots.some(x=>x.starts===slot.starts))
await call('/api/staff/courts',{status:401})
const path='/api/staff/courts/'+booking.id
await call(path,{data:{status:'confirmed'},staff:true})
assert.equal((await call('/api/court-bookings/'+booking.id)).status,'confirmed')
await call(path,{data:{status:'cancelled'},staff:true})
const replacement=await call('/api/court-bookings',{data:contender,status:201})
await call('/api/staff/courts/'+replacement.id,{data:{status:'declined'},staff:true})
assert.ok((await call('/api/courts?date='+tomorrow.date)).courts[0].slots.some(x=>x.starts===slot.starts))
console.log('PASS: slot availability, duplicate prevention, staff confirmation, cancellation and decline')

assert.match(await call('/',{raw:true}),/Cutso Social/)
assert.match(await call('/order',{raw:true}),/Search menu/)
assert.match(await call('/staff',{staff:true,raw:true}),/Table QR cards/)
assert.match(await call('/staff/billing',{staff:true,raw:true}),/Add to table bill/)
await call('/staff/billing',{status:401})
assert.match(await call('/assets/qrcode.js',{raw:true}),/qrcode/)
const assets = ['home.html','index.html','courts.html','billing.html']
for (const file of assets) {
  const page=readFileSync(new URL(file,import.meta.url),'utf8')
  for (const [,script] of page.matchAll(/<script>([\s\S]*?)<\/script>/g)) new vm.Script(script)
}
const elements = Object.fromEntries(['tillNotice','counter','bringOrder'].map(id=>[id,{}]))
const local = new Map()
const context = vm.createContext({
  window:{addEventListener(){}},document:{getElementById:id=>elements[id]},localStorage:{
    getItem:key=>local.get(key)||null,setItem:(key,value)=>local.set(key,value)
  },
  location:{search:'?order='+order.id}, navigator:{},URLSearchParams,AbortSignal,
  fetch:async path=>({ok:true,json:()=>call(path,{staff:true})}),
})
const posScript=await call('/staff/pos.js',{staff:true,raw:true})
const billingScript=await call('/staff/billing.js',{staff:true,raw:true})
vm.runInContext(posScript,context)
context.window.NurturePOS.renderBilling=()=>{}
await vm.runInContext(billingScript,context)
await elements.bringOrder.onclick()
await elements.bringOrder.onclick()
const till=context.window.NurturePOS.loadPos({id:'cutso-social'})
assert.equal(till.open['T:P4'].items.length,1)
assert.equal(till.open['T:P4'].items[0].qty,2)
assert.equal(till.open['T:P4'].items[0].price,95)
assert.equal(till.open['T:P4'].items[0].note,data.note)
console.log('PASS: integrated Cutso pages, menu, staff protection and one-time transfer to billing')
