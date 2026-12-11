import { createServer } from 'node:http'
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { DatabaseSync } from 'node:sqlite'

const demo = process.env.NURTURE_DEMO === '1'
const secret = process.env.NURTURE_SECRET || (demo ? 'local-demo-only' : '')
const password = process.env.NURTURE_STAFF_PASSWORD || (demo ? 'demo' : '')
const tables = (process.env.NURTURE_TABLES || (demo ? 'P4,P5' : '')).split(',').map(x => x.trim()).filter(Boolean)
const menu = JSON.parse(readFileSync(process.env.NURTURE_MENU || new URL('./menu.json', import.meta.url), 'utf8'))
const page = readFileSync(new URL('./index.html', import.meta.url))
if (!tables.length || tables.some(x => !/^[a-z0-9-]{1,20}$/i.test(x)) ||
    !demo && (secret.length < 32 || password.length < 16 || !process.env.NURTURE_DB || !process.env.NURTURE_MENU)) {
  throw new Error('Configure the signing secret, staff password, database path, menu path and table IDs.')
}
if (!Array.isArray(menu) || !menu.length || new Set(menu.map(x => x.id)).size !== menu.length ||
    menu.some(x => !['id','name','category','description'].every(k => typeof x[k] === 'string' && x[k].trim()) ||
      typeof x.veg !== 'boolean' || !Number.isSafeInteger(x.price) || x.price <= 0 || x.price > 10000000)) {
  throw new Error('Invalid menu')
}
const catalog = new Map(menu.map(item => [item.id, item]))
const db = new DatabaseSync(process.env.NURTURE_DB || ':memory:')
db.exec(`PRAGMA journal_mode=WAL;
  CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY, table_id TEXT NOT NULL, request_id TEXT NOT NULL,
    items TEXT NOT NULL, total INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'pending',
    placed TEXT NOT NULL, updated TEXT NOT NULL, UNIQUE(table_id, request_id)
  );`)
const find = db.prepare('SELECT * FROM orders WHERE id=?')
const byRequest = db.prepare('SELECT * FROM orders WHERE table_id=? AND request_id=?')
const insert = db.prepare('INSERT INTO orders(id,table_id,request_id,items,total,placed,updated) VALUES(?,?,?,?,?,?,?) ON CONFLICT(table_id,request_id) DO NOTHING')
const queue = db.prepare("SELECT * FROM orders WHERE status IN ('pending','accepted') ORDER BY placed")
const recent = db.prepare("SELECT * FROM orders WHERE status IN ('served','declined') ORDER BY updated DESC LIMIT 30")
const update = db.prepare('UPDATE orders SET status=?,updated=? WHERE id=? AND status=?')
const previousStatus = {accepted:'pending', declined:'pending', served:'accepted'}
const expose = ({id,table_id,items,total,status,placed,updated}) => ({id,table:table_id,items:JSON.parse(items),total,status,placed,updated})
const sign = (table) => createHmac('sha256',secret).update(table).digest('base64url')
const equal = (a,b) => {
  const left = Buffer.from(a)
  const right = Buffer.from(b)
  return left.length === right.length && timingSafeEqual(left,right)
}
const staffAuth = 'Basic ' + Buffer.from('staff:' + password).toString('base64')
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/
const fail = (status, message) => Object.assign(new Error(message), {status})
async function body(req) {
  if (req.headers['content-type']?.split(';')[0] !== 'application/json') throw fail(415,'Expected JSON')
  let size = 0
  const chunks = []
  for await (const chunk of req.iterator({destroyOnReturn:false})) {
    size += chunk.length
    if (size > 8192) {
      req.resume()
      break
    }
    chunks.push(chunk)
  }
  if (size > 8192) throw fail(413,'Order request is too large')
  try {
    const data = JSON.parse(Buffer.concat(chunks))
    if (!data || Array.isArray(data) || typeof data !== 'object') throw new Error()
    return data
  } catch { throw fail(400,'Invalid order request') }
}
export async function handleRequest(req,res) {
  const json = (status,data) => {
    res.writeHead(status, {'Content-Type':'application/json; charset=utf-8'})
    res.end(JSON.stringify(data))
  }
  res.setHeader('Cache-Control','no-store')
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'")
  try {
    const url = new URL(req.url,'http://localhost')
    const path = url.pathname
    const method = req.method
    const isStaff = path === '/staff' || path.startsWith('/api/staff/')
    if (isStaff && !equal(req.headers.authorization || '',staffAuth)) {
      res.setHeader('WWW-Authenticate','Basic realm="NURTURE Staff", charset="UTF-8"')
      return json(401,{error:'Staff sign-in required'})
    }
    if (method === 'GET' && path === '/health') return json(200,{ok:true})
    if (method === 'GET' && ['/', '/staff'].includes(path)) {
      res.writeHead(200, {'Content-Type':'text/html; charset=utf-8'})
      return res.end(page)
    }
    if (method === 'GET' && path === '/api/staff/orders') {
      return json(200,{orders:[...queue.all(),...recent.all()].map(expose),
        tables:tables.map(table => ({table,link:'/?table='+encodeURIComponent(table)+'&key='+sign(table)}))})
    }
    if (method === 'POST' && path.startsWith('/api/staff/orders/')) {
      const {status} = await body(req)
      const id = path.split('/').at(-1)
      const row = find.get(id)
      if (!row) throw fail(404,'Order not found')
      if (!Object.hasOwn(previousStatus,status)) throw fail(400,'Invalid status')
      if (row.status !== status && !update.run(status,new Date().toISOString(),id,previousStatus[status]).changes) {
        throw fail(409,'Order status changed. Refresh and try again.')
      }
      return json(200,expose(find.get(id)))
    }
    if (method === 'GET' && path.startsWith('/api/orders/')) {
      const row = find.get(path.split('/').at(-1))
      if (!row) throw fail(404,'Order not found')
      return json(200,expose(row))
    }
    if (path === '/api/menu' && method === 'GET' || path === '/api/orders' && method === 'POST') {
      const table = url.searchParams.get('table')
      const key = url.searchParams.get('key') || ''
      if (!tables.includes(table) || !equal(key,sign(table))) throw fail(403,'Open the menu using your table QR link.')
      if (method === 'GET') return json(200,{table,menu})
      const data = await body(req)
      if (typeof data.requestId !== 'string' || !uuid.test(data.requestId)) throw fail(400,'Missing request ID')
      const existing = byRequest.get(table,data.requestId)
      if (existing) return json(200,expose(existing))
      if (!Array.isArray(data.items) || !data.items.length || data.items.length > 25) throw fail(400,'Choose 1 to 25 dishes')
      const seen = new Set()
      const items = data.items.map(line => {
        const item = catalog.get(line?.id)
        if (!item || seen.has(line.id) || !Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > 20) throw fail(400,'Invalid dish or quantity')
        seen.add(line.id)
        return {id:item.id,name:item.name,price:item.price,quantity:line.quantity}
      })
      const total = items.reduce((sum,line)=>sum + line.price * line.quantity,0)
      const now = new Date().toISOString()
      const result = insert.run(randomUUID(),table,data.requestId,JSON.stringify(items),total,now,now)
      return json(result.changes ? 201 : 200,expose(byRequest.get(table,data.requestId)))
    }
    return json(404,{error:'Page not found'})
  } catch (error) {
    if (!error.status) console.error(error)
    if (!res.headersSent) json(error.status || 500,{error:error.status ? error.message : 'Server error'})
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  createServer(handleRequest).listen(Number(process.env.PORT || 8080),demo ? '127.0.0.1' : '0.0.0.0')
}
