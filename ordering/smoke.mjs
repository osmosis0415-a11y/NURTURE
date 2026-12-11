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
