import { firebase, isDemo } from './booking.js'

const idPattern = /^[a-f0-9]{32}$/
const tablePattern = /^[a-z0-9-]{1,20}$/i
const generateId = () => crypto.randomUUID().replaceAll('-', '')

export function tableLink(table, token) {
  const url = new URL('./order.html', location.href)
  url.search = new URLSearchParams({t:table,key:token})
  return url.href
}

export async function orderGuest(table, token) {
  if (isDemo() || !tablePattern.test(table) || !idPattern.test(token)) return null
  const { fs, db, auth, authInst } = await firebase()
  const tableDoc = await fs.getDoc(fs.doc(db,'tableLinks',token))
  if (tableDoc.data()?.table !== table || tableDoc.data().active !== true) return null
  await authInst.authStateReady()
  const user = authInst.currentUser || (await auth.signInAnonymously(authInst)).user
  const storageKey = 'cutso-table-order:'+token
  const write = draft => localStorage.setItem(storageKey,JSON.stringify(draft))
  let draft
  try {draft=JSON.parse(localStorage.getItem(storageKey))} catch {}
  if (draft?.uid !== user.uid || !idPattern.test(draft?.id || '')) draft=null
  let unsubscribe
  const orderRef = id => fs.doc(db,'tableOrders',id)
  return {
    get pending() {return draft && !draft.submitted ? draft : null},
    watch(onStatus) {
      if (!draft) return
      unsubscribe?.()
      unsubscribe=fs.onSnapshot(orderRef(draft.id),snap=>{
        if (snap.exists()) onStatus(snap.data().status)
      })
    },
    async requestService(kind) {
      if(!['waiter','water','bill'].includes(kind)) throw new Error('Unknown request')
      const ref=fs.doc(db,'serviceRequests',token+'_'+user.uid+'_'+kind)
      try {
        await fs.setDoc(ref,{uid:user.uid,table,token,kind,status:'pending',createdAt:fs.serverTimestamp()})
      } catch(error) {
        const existing=await fs.getDoc(ref).catch(()=>null)
        if(existing?.data()?.status!=='pending') throw error
      }
    },
    async send(lines, note) {
      if (!draft || draft.submitted) draft={id:generateId(),uid:user.uid,lines,note,submitted:false}
      write(draft)
      try {
        await fs.setDoc(orderRef(draft.id),{
          uid:user.uid,token,table,lines:draft.lines,note:draft.note,status:'pending',createdAt:fs.serverTimestamp()
        })
      } catch (error) {
        const existing=await fs.getDoc(orderRef(draft.id)).catch(()=>null)
        if (!existing?.exists()) throw error
      }
      draft.submitted=true
      write(draft)
    }
  }
}

export async function mountOrderDesk(root) {
  if (isDemo()) return ()=>{}
  const {fs,db}=await firebase()
  const menu=new Map((await fetch('./menu-live.json').then(r=>{
    if(!r.ok) throw new Error('Cutso menu could not be loaded.')
    return r.json()
  })).map(item=>[item.id,item]))
  const make = (tag,label) => {
    const el=document.createElement(tag)
    el.textContent=label
    return el
  }
  const heading=make('h2','Table orders')
  const notice=make('p','')
  notice.setAttribute('role','status')
  const table=make('input','')
  table.placeholder='Table ID'
  table.maxLength=20
  table.setAttribute('aria-label','Table ID')
  const create=make('button','Create table link')
  const links=make('ul','')
  const list=make('div','Checking incoming orders…')
  const details=make('details','')
  details.append(make('summary','Table QR links'),table,create,links)
  const services=make('div','Loading service requests…')
  root.replaceChildren(heading,notice,details,make('h2','Table service requests'),services,list)
  const stopServices=fs.onSnapshot(fs.query(fs.collection(db,'serviceRequests'),fs.where('status','==','pending'),fs.limit(100)),snap=>{
    const labels={waiter:'Call waiter',water:'Request water',bill:'Request bill'}
    services.replaceChildren(...snap.docs.map(doc=>{
      const d=doc.data(), row=make('article','')
      row.className='row'
      const done=make('button','Complete request')
      done.onclick=async()=>{
        done.disabled=true
        try {
          await fs.updateDoc(doc.ref,{status:'done'})
          await fs.deleteDoc(doc.ref)
        } catch(error){notice.textContent=error.message;done.disabled=false}
      }
      row.append(make('b','Table '+d.table+' · '+labels[d.kind]),done)
      return row
    }))
    if(!snap.size)services.append(make('p','No pending service requests.'))
  },error=>services.textContent=error.message)
  create.onclick=async()=>{
    const value=table.value.trim()
    if (!tablePattern.test(value)) {notice.textContent='Enter a table ID such as P4.';return}
    create.disabled=true
    try {
      await fs.setDoc(fs.doc(db,'tableLinks',generateId()),{table:value,active:true})
      table.value=''
    } catch(error) {notice.textContent=error.message}
    finally {create.disabled=false}
  }
  const stopLinks=fs.onSnapshot(fs.query(fs.collection(db,'tableLinks'),fs.where('active','==',true),fs.limit(100)),snap=>{
    links.replaceChildren(...snap.docs.filter(doc=>doc.data().active).map(doc=>{
      const id=doc.data().table
      const row=make('li','')
      const url=tableLink(id,doc.id)
      const link=make('a','Table '+id)
      link.href=url
      const print=make('button','Print QR')
      print.onclick=()=>{
        const qr=row.querySelector('svg')
        if(!qr){notice.textContent='QR generator unavailable';return}
        const w=window.open('','_blank')
        if(!w){notice.textContent='Allow popups to print';return}
        const title=w.document.createElement('h1')
        title.textContent='Table '+id
        w.document.body.append(title,w.document.importNode(qr,true))
        const hint=w.document.createElement('p')
        hint.textContent='Scan to view menu and order'
        w.document.body.append(hint)
        w.print()
      }
      const revoke=make('button','Disable link')
      revoke.onclick=()=>fs.updateDoc(doc.ref,{active:false}).catch(error=>{notice.textContent=error.message})
      if(window.qrcode) {
        const qr=window.qrcode(0,'M')
        qr.addData(url)
        qr.make()
        const code=make('div','')
        code.innerHTML=qr.createSvgTag({cellSize:3,margin:12,scalable:true})
        row.append(code)
      }
      row.append(link,' ',print,' ',revoke)
      return row
    }))
  },error=>{notice.textContent=error.message})
  const states=['pending','accepted','preparing','ready']
  const query=fs.query(fs.collection(db,'tableOrders'),fs.where('status','in',states),fs.limit(100))
  const stopOrders=fs.onSnapshot(query,snap=>{
    const rows=snap.docs.sort((a,b)=>(a.data().createdAt?.seconds || 0)-(b.data().createdAt?.seconds || 0))
    list.replaceChildren(...rows.map(doc=>{
      const order=doc.data()
      const card=make('article','')
      card.className='row'
      const body=make('div','')
      body.append(make('b','Table '+order.table+' · '+order.status))
      const items=order.lines.split(',').map(line=>{
        const [id,qty]=line.split('*')
        return {item:menu.get(id),id,qty:Number(qty)}
      })
      const valid=items.every(line=>line.item && line.qty>=1 && line.qty<=20) &&
        new Set(items.map(line=>line.id)).size===items.length
      const total=items.reduce((sum,line)=>sum+(line.item?.price || 0)*line.qty,0)
      for(const line of items) body.append(make('p',line.qty+' × '+(line.item?.name || 'Unavailable dish')))
      if(order.note) body.append(make('p','Kitchen note: '+order.note))
      if(valid) body.append(make('p','Menu total ₹'+(total/100).toFixed(2)))
      const act=(label,status)=>{
        const button=make('button',label)
        button.onclick=()=>{
          button.disabled=true
          fs.updateDoc(doc.ref,{status}).catch(error=>{notice.textContent=error.message;button.disabled=false})
        }
        return button
      }
      const actions=make('div','')
      if(order.status==='pending') {
        const accept=act('Accept','accepted')
        accept.disabled=!valid
        actions.append(accept,act('Decline','declined'))
      } else {
        if(valid) {
          const billing=make('a','Open in Billing')
          billing.href='./billing.html?order='+encodeURIComponent(doc.id)
          actions.append(billing,' ')
        }
        if(order.status==='accepted') actions.append(act('Start preparing','preparing'))
        if(order.status==='preparing') actions.append(act('Mark ready','ready'))
        if(order.status==='ready') actions.append(act('Mark served','served'))
      }
      card.append(body,actions)
      return card
    }))
    if(!rows.length) list.append(make('p','No active table orders.'))
  },error=>{list.replaceChildren(make('p','Table orders unavailable: '+error.message))})
  return ()=>{stopLinks();stopOrders();stopServices();root.replaceChildren()}
}

export async function loadBillingOrder(id,menu) {
  const {fs,db}=await firebase()
  const snap=await fs.getDoc(fs.doc(db,'tableOrders',id))
  const order=snap.data()
  if(!order || !['accepted','preparing','ready','served'].includes(order.status)) throw new Error('Accept the order before opening it in Billing.')
  const items=order.lines.split(',').map((line,index)=>{
    const [key,qty]=line.split('*')
    const item=menu.find(candidate=>candidate.id===key)
    const quantity=Number(qty)
    if(!item || !Number.isInteger(quantity) || quantity<1 || quantity>20) throw new Error('Check this order against the current menu.')
    return {...item,quantity,note:index===0?order.note:''}
  })
  if(new Set(items.map(item=>item.id)).size!==items.length) throw new Error('Check this order for duplicate dishes.')
  return {id,table:order.table,items}
}
