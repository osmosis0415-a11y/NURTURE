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
const courtPages = JSON.parse(process.env.NURTURE_COURTS || (demo ? '{"court-1":"Pickleball Court"}' : '{}'))
const hours = process.env.NURTURE_COURT_HOURS || (demo ? '07:00-22:00' : '')
const duration = Number(process.env.NURTURE_COURT_MINUTES || 60)
const maxDays = Number(process.env.NURTURE_COURT_BOOKING_DAYS || 7)
const minutes = time => Number(time.slice(0,2))*60 + Number(time.slice(3))
const [opening,closing] = hours.split('-').map(minutes)
if (!courtPages || Array.isArray(courtPages) || typeof courtPages !== 'object' ||
    Object.entries(courtPages).some(([id,name]) => !/^[a-z0-9-]{1,20}$/i.test(id) ||
      typeof name !== 'string' || !name.trim() || name.length > 80) ||
    Object.keys(courtPages).length && (!/^(?:[01]\d|2[0-3]):[0-5]\d-(?:[01]\d|2[0-3]):[0-5]\d$/.test(hours) ||
      !Number.isInteger(duration) || duration < 15 || duration > closing-opening ||
      !Number.isInteger(maxDays) || maxDays < 1 || maxDays > 30)) {
  throw new Error('Invalid pickleball court configuration')
}
const courtPage = readFileSync(new URL('./courts.html', import.meta.url))
const home = readFileSync(new URL('./home.html', import.meta.url))
const billing = readFileSync(new URL('./billing.html', import.meta.url))
const assets = new Map([
  ['/assets/qrcode.js', ['text/javascript', '../site/vendor/qrcode.js']],
  ['/staff/styles.css', ['text/css', '../site/styles.css']],
  ['/staff/pos.js', ['text/javascript', '../site/pos.js']],
  ['/staff/kitchen.html', ['text/html', '../site/kitchen.html']],
  ['/staff/billing.js', ['text/javascript', './billing.js']]
])
const page = readFileSync(new URL('./index.html', import.meta.url))
if (!tables.length || tables.some(x => !/^[a-z0-9-]{1,20}$/i.test(x)) ||
    !demo && (secret.length < 32 || password.length < 16 || !process.env.NURTURE_DB || !process.env.NURTURE_MENU)) {
  throw new Error('Configure the signing secret, staff password, database path, menu path and table IDs.')
}
if (!Array.isArray(menu) || !menu.length || new Set(menu.map(x => x.id)).size !== menu.length ||
    menu.some(x => !['id','name','category'].every(k => typeof x[k] === 'string' && x[k].trim()) || typeof x.description !== 'string' ||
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
db.exec(`CREATE TABLE IF NOT EXISTS court_bookings (
  id TEXT PRIMARY KEY, request_id TEXT NOT NULL UNIQUE, court TEXT NOT NULL,
  starts TEXT NOT NULL, ends TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending'
);
CREATE INDEX IF NOT EXISTS court_booking_slots ON court_bookings(court, starts, ends)
  WHERE status IN ('pending','confirmed');`)
const courtFind = db.prepare('SELECT * FROM court_bookings WHERE id=?')
const courtRetry = db.prepare('SELECT * FROM court_bookings WHERE request_id=?')
const courtOverlap = db.prepare("SELECT 1 FROM court_bookings WHERE court=? AND status IN ('pending','confirmed') AND starts<? AND ends>?")
const courtInsert = db.prepare('INSERT INTO court_bookings(id,request_id,court,starts,ends) VALUES(?,?,?,?,?)')
const courtQueue = db.prepare("SELECT * FROM court_bookings WHERE starts>? ORDER BY starts")
const courtChange = db.prepare("UPDATE court_bookings SET status=? WHERE id=? AND status=? AND starts>?")
const courtView = ({id,court,starts,ends,status}) => ({id,court,name:courtPages[court] || court,starts,ends,status})
const localDate = ms => new Date(ms + 330*60000).toISOString().slice(0,10)
function courtSlots(date, now) {
  const lastDate = localDate(now + (maxDays-1)*86400000)
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      date < localDate(now) || date > lastDate) throw fail(400,'Choose a date in the booking window')
  const midnight = Date.parse(date+'T00:00:00+05:30')
  if (!Number.isFinite(midnight) || localDate(midnight) !== date) throw fail(400,'Invalid booking date')
  const slots = []
  for (let start = opening; start + duration <= closing; start += duration) {
    if (midnight + start*60000 <= now) continue
    slots.push({starts:new Date(midnight+start*60000).toISOString(),ends:new Date(midnight+(start+duration)*60000).toISOString()})
  }
  return slots
}
function reserveCourt(data) {
  if (typeof data.requestId !== 'string' || !uuid.test(data.requestId)) throw fail(400,'Missing request ID')
  db.exec('BEGIN IMMEDIATE')
  try {
    const existing = courtRetry.get(data.requestId)
    if (existing) {
      db.exec('COMMIT')
      return {status:200,booking:courtView(existing)}
    }
    if (typeof data.court !== 'string' || !Object.hasOwn(courtPages,data.court) || typeof data.starts !== 'string') throw fail(400,'Choose a court and slot')
    const start = Date.parse(data.starts)
    if (!Number.isFinite(start)) throw fail(400,'Invalid start time')
    const slot = courtSlots(localDate(start),Date.now()).find(s=>s.starts===data.starts)
    if (!slot) throw fail(400,'Choose an upcoming slot')
    if (courtOverlap.get(data.court,slot.ends,slot.starts)) throw fail(409,'This slot has just been taken')
    const id = randomUUID()
    courtInsert.run(id,data.requestId,data.court,slot.starts,slot.ends)
    const booking = courtView(courtFind.get(id))
    db.exec('COMMIT')
    return {status:201,booking}
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}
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
  res.setHeader('Content-Security-Policy',"default-src 'none'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; script-src 'self' 'unsafe-inline'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'")
  try {
    const url = new URL(req.url,'http://localhost')
    const path = url.pathname
    const method = req.method
    const isStaff = path === '/staff' || path.startsWith('/staff/') || path.startsWith('/api/staff/')
    if (isStaff && !equal(req.headers.authorization || '',staffAuth)) {
      res.setHeader('WWW-Authenticate','Basic realm="NURTURE Staff", charset="UTF-8"')
      return json(401,{error:'Staff sign-in required'})
    }
    if (method === 'GET' && assets.has(path)) {
      const [type,file] = assets.get(path)
      const asset = readFileSync(new URL(file,import.meta.url))
      res.writeHead(200,{'Content-Type':type+'; charset=utf-8'})
      return res.end(asset)
    }
    if (method === 'GET' && path === '/staff/billing') {
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'})
      return res.end(billing)
    }
    if (method === 'GET' && path === '/staff/courts') {
      res.writeHead(302,{Location:'/staff#bookings'})
      return res.end()
    }
    if (method === 'GET' && path === '/courts') {
      res.writeHead(200, {'Content-Type':'text/html; charset=utf-8'})
      return res.end(courtPage)
    }
    if (method === 'GET' && path === '/api/courts') {
      const now = Date.now()
      const dates = Array.from({length:maxDays},(_,i)=>localDate(now+i*86400000))
      const date = url.searchParams.get('date') || dates[0]
      const slots = courtSlots(date,now)
      return json(200,{date,dates,courts:Object.entries(courtPages).map(([id,name])=>({
        id,name,slots:slots.filter(slot=>!courtOverlap.get(id,slot.ends,slot.starts))
      }))})
    }
    if (method === 'POST' && path === '/api/court-bookings') {
      const result = reserveCourt(await body(req))
      return json(result.status,result.booking)
    }
    if (method === 'GET' && path.startsWith('/api/court-bookings/')) {
      const booking = courtFind.get(path.split('/').at(-1))
      if (!booking) throw fail(404,'Booking not found')
      return json(200,courtView(booking))
    }
    if (method === 'GET' && path === '/api/staff/courts') {
      return json(200,{bookings:courtQueue.all(new Date().toISOString()).map(courtView)})
    }
    if (method === 'POST' && path.startsWith('/api/staff/courts/')) {
      const {status} = await body(req)
      const booking = courtFind.get(path.split('/').at(-1))
      if (!booking) throw fail(404,'Booking not found')
      const previous = {confirmed:'pending',declined:'pending',cancelled:'confirmed'}
      if (!Object.hasOwn(previous,status)) throw fail(400,'Invalid booking status')
      if (booking.status !== status && !courtChange.run(status,booking.id,previous[status],new Date().toISOString()).changes) {
        throw fail(409,'This booking can no longer be updated')
      }
      return json(200,courtView(courtFind.get(booking.id)))
    }
    if (method === 'GET' && path === '/health') return json(200,{ok:true})
    if (method === 'GET' && ['/', '/order', '/staff'].includes(path)) {
      res.writeHead(200, {'Content-Type':'text/html; charset=utf-8'})
      return res.end(path === '/' && !url.searchParams.has('table') ? home : page)
    }
    if (method === 'GET' && path === '/api/public-menu') return json(200,{menu})
    if (method === 'GET' && path === '/api/staff/setup') return json(200,{tables,menu})
    if (method === 'GET' && path.startsWith('/api/staff/orders/')) {
      const row = find.get(path.split('/').at(-1))
      if (!row) throw fail(404,'Order not found')
      if (!['accepted','served'].includes(row.status)) throw fail(409,'Accept the order before bringing it into Billing')
      return json(200,expose(row))
    }
    if (method === 'GET' && path === '/api/staff/orders') {
      return json(200,{orders:[...queue.all(),...recent.all()].map(expose),
        tables:tables.map(table => ({table,link:'/order?table='+encodeURIComponent(table)+'&key='+sign(table)}))})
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
      if (typeof data.note === 'string' && data.note.trim()) items[0].note = data.note.trim().slice(0,80)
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
