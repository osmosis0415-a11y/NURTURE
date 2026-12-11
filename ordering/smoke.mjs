import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { Readable } from 'node:stream'
process.env.NURTURE_DEMO = '1'
const {handleRequest} = await import('./server.mjs')
async function call(url, {data, staff=false, status=200} = {}) {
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
  return JSON.parse(res.payload)
}
assert.equal((await call('/health')).ok,true)
await call('/api/staff/orders',{status:401})
await call('/api/menu?table=P4&key=invalid',{status:403})
const tables=(await call('/api/staff/orders',{staff:true})).tables
const tableQuery=tables[0].link.slice(1)
assert.equal((await call('/api/menu'+tableQuery)).table,'P4')
const data={requestId:randomUUID(),items:[{id:'kaapi',quantity:2,price:1}]}
const order=await call('/api/orders'+tableQuery,{data,status:201})
assert.equal(order.total,19000)
assert.equal((await call('/api/orders'+tableQuery,{data})).id,order.id)
assert.equal((await call('/api/staff/orders',{staff:true})).orders.length,1)
const action='/api/staff/orders/'+order.id
const tracking='/api/orders/'+order.id
await call(action,{data:{status:'served'},staff:true,status:409})
await call(action,{data:{status:'accepted'},status:401})
await call(action,{data:{status:'accepted'},staff:true})
assert.equal((await call(tracking)).status,'accepted')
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
