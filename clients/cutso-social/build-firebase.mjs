import {copyFile,mkdir,readFile,writeFile} from 'node:fs/promises'

const source = new URL('./',import.meta.url)
const output = new URL('./.deploy/',source)
await mkdir(output,{recursive:true})
const assets = {
  'index.html':'index.html','order.html':'order.html','admin.html':'admin.html',
  'booking.js':'booking.js','live-orders.js':'live-orders.js',
  'billing.html':'billing.html','billing.js':'billing.js','site-config.js':'site-config.js',
  'menu-live.json':'../../ordering/cutso-menu.json',
  'styles.css':'../../site/styles.css','pos.js':'../../site/pos.js',
  'kitchen.html':'../../site/kitchen.html','qrcode.js':'../../site/vendor/qrcode.js'
}
await Promise.all(Object.entries(assets).map(([to,from])=>
  copyFile(new URL(from,source),new URL(to,output))))
const landing = await readFile(new URL('index.html',output),'utf8')
await writeFile(new URL('index.html',output),landing.replace(
  '<a href="#menu">Menu</a>','<a href="#menu">Menu</a><a href="./admin.html">Staff</a>'
))
console.log('Cutso Firebase Hosting build created in .deploy')
