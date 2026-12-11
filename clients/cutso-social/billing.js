import {firebase,isDemo} from './booking.js'
import {loadBillingOrder} from './live-orders.js'
(async () => {
  const out = document.getElementById('tillNotice')
  const container = document.getElementById('counter')
  const bring = document.getElementById('bringOrder')
  const pos = window.NurturePOS
  const notify = message => { out.textContent = message }

  const helpers = {
    toast:notify,
    goTab:()=>{ location.href='./admin.html' },
    saveVenues:()=>{},
    download(name,content,type) {
      const url = URL.createObjectURL(new Blob([content],{type}))
      const link = document.createElement('a')
      link.href = url
      link.download = name
      link.click()
      setTimeout(()=>URL.revokeObjectURL(url),1000)
    }
  }
  try {
    if(isDemo()) throw new Error('Connect Firebase before using the till.')
    const {fs,db:firestore,authInst}=await firebase()
    await authInst.authStateReady()
    const links=await fs.getDocs(fs.query(fs.collection(firestore,'tableLinks'),fs.where('active','==',true),fs.limit(100)))
    const tables=[...new Set(links.docs.filter(doc=>doc.data().active).map(doc=>doc.data().table))]
    const response=await fetch('./menu-live.json')
    if(!response.ok) throw new Error('Could not load the Cutso menu.')
    const menu=await response.json()
    const venue={id:'cutso-social',name:'Cutso Social',location:'Pragathi Nagar, Nizamabad',
      menu:menu.map(item=>({...item,price:item.price/100}))}
    const db = pos.loadPos(venue)
    if (!db.cutsoInitialized) {
      db.settings.tables = tables.join(',')
      db.settings.gstRate = 0
      db.cutsoInitialized = true
      if (!pos.savePos(venue,db)) throw new Error('Set up storage on this till before billing.')
    }
    const render=()=>pos.renderBilling(container,venue,helpers)
    render()
    notify('Use this browser as the designated billing till. Check business and tax settings before issuing receipts.')
    const id=new URLSearchParams(location.search).get('order')
    if(!id) return
    const order=await loadBillingOrder(id,menu)
    if (pos.loadPos(venue).liveOrders?.[id]) {
      notify('This order is already in Billing.')
      return
    }
    notify('Order for table '+order.table+' · '+order.items.map(item=>item.quantity+' × '+item.name).join(', '))
    bring.hidden=false
    bring.onclick=async()=>{
      bring.disabled=true
      try {
        const transfer=()=>{
          const current=pos.loadPos(venue)
          current.liveOrders ||= {}
          if (current.liveOrders[id]) return
          const snapshot={...venue,menu:order.items.map(item=>({
            name:item.name,category:item.id,price:item.price/100
          }))}
          const lines=order.items.map(item=>{
            const key=pos.itemId(item.name,item.id)
            const note=item.note ? '~'+encodeURIComponent(item.note).replaceAll('~','%7E') : ''
            return key+'*'+item.quantity+note
          })
          const result=pos.importOrder(snapshot,current,'NRT1|'+encodeURIComponent(order.table)+'|'+lines.join(','))
          if (result.missing.length) throw new Error('A dish could not be brought into Billing.')
          current.liveOrders[id]=true
          if (!pos.savePos(venue,current)) throw new Error('Could not save this order. Free up storage before retrying.')
        }
        if (navigator.locks) await navigator.locks.request('cutso-billing-import',transfer)
        else transfer()
        render()
        bring.hidden=true
        notify('Order added to the table bill. Open the table to print its kitchen ticket.')
      } catch(error) {
        notify(error.message)
        bring.disabled=false
      }
    }
  } catch(error) {notify(error.message)}
})()
