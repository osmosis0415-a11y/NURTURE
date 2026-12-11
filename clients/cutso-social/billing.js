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
    const importAccepted=async(id)=>{
      if (pos.loadPos(venue).liveOrders?.[id]) return false
      const order=await loadBillingOrder(id,menu)
        const transfer=()=>{
          const current=pos.loadPos(venue)
          current.liveOrders ||= {}
          if (current.liveOrders[id]) return
          const snapshot={...venue,menu:order.items.map(item=>({
            name:item.name,category:item.category,price:item.price/100
          }))}
          const lines=order.items.map(item=>{
            const key=pos.itemId(item.name,item.category)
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
        return true
    }
    const id=new URLSearchParams(location.search).get('order')
    if(id){
      bring.hidden=false
      bring.onclick=async()=>{
        bring.disabled=true
        try{await importAccepted(id);render();bring.hidden=true;notify('Order is in Billing. Review and send the KOT.')}
        catch(error){notify(error.message);bring.disabled=false}
      }
    }
    const auto=document.createElement('button')
    auto.type='button'
    auto.className='btn btn-sm'
    auto.textContent='Enable live imports on this till'
    out.after(auto)
    let stop=null, queue=Promise.resolve()
    auto.onclick=()=>{
      if(stop){stop();stop=null;auto.textContent='Enable live imports on this till';return}
      if(!confirm('Enable on only ONE designated till. Accepted orders will be added automatically. Review before sending KOT.'))return
      auto.textContent='Stop live imports'
      stop=fs.onSnapshot(fs.query(fs.collection(firestore,'tableOrders'),fs.where('status','in',['accepted','preparing','ready']),fs.limit(100)),snap=>{
        queue=queue.then(async()=>{
          if(!stop)return
          let changed=false
          for(const doc of snap.docs){
            if(!stop)break
            try{if(await importAccepted(doc.id))changed=true}catch(error){notify('Import failed: '+error.message)}
          }
          if(changed){render();notify('Live orders imported. Review tables and send KOT.')}
        }).catch(error=>notify(error.message))
      },error=>{notify(error.message);stop=null;auto.textContent='Enable live imports on this till'})
    }
  } catch(error) {notify(error.message)}
})()
