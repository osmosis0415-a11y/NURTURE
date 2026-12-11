// Rebuilds site/demo/cutso/order.html (table QR order page) from site/demo/cutso/venue.json.
// Run: node scripts/build_cutso_demo.js
const fs = require("fs");
const path = require("path");
global.window = { matchMedia: () => ({ matches: false }), addEventListener() {} };
global.localStorage = { getItem: () => null, setItem() {} };
require(path.join(__dirname, "../site/pos.js"));
require(path.join(__dirname, "../site/posqr.js"));
const dir = path.join(__dirname, "../site/demo/cutso");
const { venue, pos } = JSON.parse(fs.readFileSync(path.join(dir, "venue.json"), "utf8"));
const items = window.NurturePOS.posMenu(venue).map((m) => ({ i: m.id, n: m.name, p: m.price, c: m.category }));
let html = window.NurturePOSQR.orderPageHtml(venue, pos.settings, items, "", { inboxKey: `nurture_qr_inbox_v1_${venue.id}` });
html = html.replace("<title>", '<meta name="robots" content="noindex"><title>');
html = html.replace("<header>", '<div style="background:#e0a526;color:#1c1917;text-align:center;padding:7px 10px;font-size:12.5px;font-weight:600">NURTURE demo — orders go to the demo billing screen on this device, not to Cutso.</div><header>');
fs.writeFileSync(path.join(dir, "order.html"), html);
console.log("order.html:", items.length, "items");
