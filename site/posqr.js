/* NURTURE — Table QR ordering, single-device version.
 *
 * 1. "Download order page" builds a standalone HTML page with the venue's menu inside.
 *    The café hosts it (its own website, GitHub Pages, …) and prints a QR card per table.
 * 2. A guest scans the table QR, picks items and taps "Send order": WhatsApp opens with
 *    the order text plus a code line like  NRT1|T4|ab12*2,cd34*1~less%20spicy
 * 3. Staff paste that WhatsApp message into Billing → Table QR ordering → the items are
 *    added to that table's open order, ready for KOT.
 * When Firebase is added later, step 2–3 can become live without WhatsApp.
 */
(function () {
  "use strict";

  function view(v, db, u) {
    const s = db.settings;
    const esc = u.esc;
    const tables = u.parseTables(s.tables);
    return `
      <div class="panel">
        <div class="panel-header"><div><h2 class="panel-title">Add a QR order</h2>
          <p class="panel-desc">Paste the WhatsApp message a guest sent from your QR order page. The items go into that table's order.</p></div></div>
        <div class="field"><label for="qrPaste">WhatsApp order message</label><textarea id="qrPaste" rows="4" placeholder="Paste the whole message, including the line that starts with NRT1|"></textarea></div>
        <button class="btn btn-primary btn-sm" type="button" id="qrImport">Add to order</button>
        <span id="qrMsg" style="margin-left:10px;font-size:13px;color:var(--ink-muted)"></span>
      </div>
      <div class="panel">
        <div class="panel-header"><div><h2 class="panel-title">Your QR order page</h2>
          <p class="panel-desc">A one-page menu guests open by scanning the QR on their table. It sends the order to your WhatsApp. Re-download it whenever your menu changes.</p></div></div>
        <div class="grid-2">
          <div class="field"><label for="qrWa">WhatsApp number that receives orders</label><input id="qrWa" inputmode="numeric" placeholder="10-digit mobile" value="${esc(s.orderWhatsapp || "")}" /></div>
          <div class="field"><label for="qrUrl">Web address where you put the page</label><input id="qrUrl" placeholder="https://yourcafe.in/order.html" value="${esc(s.orderPageUrl || "")}" /></div>
        </div>
        <div class="pos-row-actions">
          <button class="btn btn-sm" type="button" id="qrSave">Save</button>
          <button class="btn btn-primary btn-sm" type="button" id="qrDownload">Download order page (.html)</button>
          <button class="btn btn-sm" type="button" id="qrCards">Print table QR cards (${tables.length})</button>
        </div>
        <ol class="clean-list">
          <li>Download the order page and put it on your website (or any free host such as GitHub Pages).</li>
          <li>Paste that page's web address above, then print the table QR cards.</li>
          <li>When a guest sends an order on WhatsApp, copy the message and paste it in "Add a QR order".</li>
        </ol>
      </div>`;
  }

  function orderPageHtml(v, s, items, wa, opts) {
    const inbox = opts && opts.inboxKey ? opts.inboxKey : "";
    const data = JSON.stringify({ name: v.name, wa, items, inbox }).replace(/</g, "\\u003c");
    return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Order — ${v.name.replace(/</g, "")}</title><meta name="robots" content="noindex">
<style>
*{box-sizing:border-box}body{margin:0;font:15px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif;background:#faf8f5;color:#1c1917}
header{position:sticky;top:0;background:#1c1917;color:#fff;padding:12px 16px;z-index:5}header b{font-size:18px}header small{display:block;opacity:.8}
.tools{position:sticky;top:58px;background:#faf8f5;padding:10px 16px;border-bottom:1px solid #e7e2da;z-index:4}
.tools input{width:100%;padding:10px 12px;border:1px solid #d6d0c6;border-radius:10px;font:inherit}
.chips{display:flex;gap:6px;overflow-x:auto;margin-top:8px;scrollbar-width:none}.chips a{flex:none;padding:5px 11px;border:1px solid #d6d0c6;border-radius:99px;font-size:13px;color:inherit;text-decoration:none;background:#fff}
main{padding:4px 16px 120px}h2{font-size:18px;margin:22px 0 6px;scroll-margin-top:130px}
.it{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 0;border-bottom:1px solid #ece7df}
.it b{font-weight:600}.it small{display:block;color:#6b645c}
.q{display:flex;align-items:center;gap:8px}.q button{width:34px;height:34px;border-radius:10px;border:1px solid #d6d0c6;background:#fff;font-size:18px}
.q .add{width:auto;padding:0 14px;font-size:14px;font-weight:600;color:#b44b27;border-color:#f2d3c6;background:#fdf4f0}
.bar{position:fixed;left:0;right:0;bottom:0;background:#fff;border-top:1px solid #e7e2da;padding:12px 16px;display:none;gap:8px;flex-direction:column}
.bar.show{display:flex}.bar input{padding:10px;border:1px solid #d6d0c6;border-radius:10px;font:inherit}
.bar button{padding:13px;border:0;border-radius:12px;background:#1f8a4c;color:#fff;font:inherit;font-weight:700;font-size:16px}
.tbl{display:inline-block;background:#fff;color:#1c1917;border-radius:6px;padding:1px 8px;margin-left:6px;font-size:13px;font-weight:700}
</style></head><body>
<header><b id="vn"></b><span class="tbl" id="tb"></span><small>Choose items and tap Send order. Staff will confirm at your table.</small></header>
<div class="tools"><input id="q" type="search" placeholder="Search the menu"><div class="chips" id="chips"></div></div>
<main id="list"></main>
<div class="bar" id="bar"><input id="note" maxlength="120" placeholder="Note for the kitchen (optional)"><button id="send"></button></div>
<script>
var D=${data};
var t=new URLSearchParams(location.search).get("t")||"";var cart={};
function e(s){return String(s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
document.getElementById("vn").textContent=D.name;document.getElementById("tb").textContent=t?"Table "+t:"Takeaway";
var cats=[];D.items.forEach(function(i){if(cats.indexOf(i.c)<0)cats.push(i.c)});
function sl(c){return"c"+cats.indexOf(c)}
function draw(){var q=document.getElementById("q").value.toLowerCase();var h="";
cats.forEach(function(c){var its=D.items.filter(function(i){return i.c===c&&(!q||i.n.toLowerCase().indexOf(q)>=0)});if(!its.length)return;
h+='<h2 id="'+sl(c)+'">'+e(c)+'</h2>';its.forEach(function(i){var n=cart[i.i]||0;
h+='<div class="it"><div><b>'+e(i.n)+'</b><small>\\u20b9'+i.p+'</small></div><div class="q">'+(n?'<button data-m="'+i.i+'">\\u2212</button><b>'+n+'</b><button data-p="'+i.i+'">+</button>':'<button class="add" data-p="'+i.i+'">Add</button>')+'</div></div>'})});
document.getElementById("list").innerHTML=h||"<p>No items match.</p>";
document.getElementById("chips").innerHTML=cats.map(function(c){return'<a href="#'+sl(c)+'">'+e(c)+'</a>'}).join("");
var cnt=0,tot=0;D.items.forEach(function(i){if(cart[i.i]){cnt+=cart[i.i];tot+=cart[i.i]*i.p}});
document.getElementById("bar").classList.toggle("show",cnt>0);document.getElementById("send").textContent="Send order \\u00b7 "+cnt+" items \\u00b7 \\u20b9"+tot;}
document.getElementById("list").onclick=function(ev){var b=ev.target.closest("button");if(!b)return;var p=b.getAttribute("data-p"),m=b.getAttribute("data-m");
if(p)cart[p]=(cart[p]||0)+1;if(m){cart[m]--;if(cart[m]<=0)delete cart[m]}draw()};
document.getElementById("q").oninput=draw;
document.getElementById("send").onclick=function(){var lines=[],code=[],tot=0;D.items.forEach(function(i){if(cart[i.i]){lines.push(cart[i.i]+" x "+i.n);code.push(i.i+"*"+cart[i.i]);tot+=cart[i.i]*i.p}});
var note=document.getElementById("note").value.trim();if(note&&code.length)code[0]+="~"+encodeURIComponent(note);
var msg="New order - "+(t?"Table "+t:"Takeaway")+"\\n"+lines.join("\\n")+(note?"\\nNote: "+note:"")+"\\nTotal (before tax): \\u20b9"+tot+"\\n\\nNRT1|"+encodeURIComponent(t)+"|"+code.join(",");
if(D.inbox){try{var q=JSON.parse(localStorage.getItem(D.inbox)||"[]");q.push({code:msg,at:new Date().toISOString()});localStorage.setItem(D.inbox,JSON.stringify(q));cart={};document.getElementById("note").value="";draw();alert("Order sent to the kitchen! Staff will confirm at your table.")}catch(x){alert("Could not send the order on this device.")}return}
location.href="https://wa.me/"+D.wa+"?text="+encodeURIComponent(msg)};
draw();
<\/script></body></html>`;
  }

  function cardsHtml(v, s, tables, url) {
    const cards = tables
      .map((t) => {
        const q = window.qrcode(0, "M");
        const link = `${url}${url.includes("?") ? "&" : "?"}t=${encodeURIComponent(t)}`;
        q.addData(link);
        q.make();
        return `<div class="card"><div class="v">${v.name.replace(/</g, "")}</div><div class="qr">${q.createSvgTag({ cellSize: 4, margin: 2, scalable: true })}</div>
          <div class="t">Table ${t.replace(/</g, "")}</div><div class="h">Scan to see the menu and order</div></div>`;
      })
      .join("");
    return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Table QR cards</title><style>
      @page{size:A4;margin:10mm}body{margin:0;font-family:system-ui,sans-serif}
      .grid{display:grid;grid-template-columns:repeat(3,1fr);gap:8mm}
      .card{border:1px dashed #999;border-radius:4mm;padding:5mm;text-align:center;break-inside:avoid}
      .v{font-weight:700;font-size:13pt}.qr svg{width:45mm;height:45mm}.t{font-size:18pt;font-weight:800}.h{font-size:9pt;color:#444}
    </style></head><body><div class="grid">${cards}</div><script>setTimeout(function(){print()},400)<\/script></body></html>`;
  }

  function bind(c, v, db, u) {
    const s = db.settings;
    const msg = c.querySelector("#qrMsg");
    c.querySelector("#qrImport").onclick = () => {
      try {
        const r = u.addImportedOrder(c.querySelector("#qrPaste").value);
        u.save();
        u.h.toast(`Added ${r.added} items to ${r.label}${r.missing.length ? ` (${r.missing.length} not on the current menu)` : ""}`);
        u.rerender();
      } catch (e) {
        msg.textContent = e.message;
      }
    };
    const saveFields = () => {
      const wa = c.querySelector("#qrWa").value.replace(/\D/g, "").slice(-10);
      const url = c.querySelector("#qrUrl").value.trim();
      if (wa && !/^[6-9]\d{9}$/.test(wa)) { u.h.toast("Enter a valid 10-digit WhatsApp number"); return false; }
      if (url && !/^https?:\/\/\S+$/i.test(url)) { u.h.toast("The web address should start with https://"); return false; }
      s.orderWhatsapp = wa;
      s.orderPageUrl = url;
      u.save();
      return true;
    };
    c.querySelector("#qrSave").onclick = () => { if (saveFields()) u.h.toast("Saved"); };
    c.querySelector("#qrDownload").onclick = () => {
      if (!saveFields()) return;
      if (!s.orderWhatsapp) { u.h.toast("Add the WhatsApp number that receives orders"); return; }
      const items = window.NurturePOS.posMenu(v).map((m) => ({ i: m.id, n: m.name, p: m.price, c: m.category }));
      if (!items.length) { u.h.toast("Import your menu first"); return; }
      u.h.download("order.html", orderPageHtml(v, s, items, "91" + s.orderWhatsapp), "text/html");
    };
    c.querySelector("#qrCards").onclick = () => {
      if (!saveFields()) return;
      if (!s.orderPageUrl) { u.h.toast("Add the web address of your order page first"); return; }
      const tables = u.parseTables(s.tables);
      const w = window.open("", "_blank");
      const html = cardsHtml(v, s, tables, s.orderPageUrl);
      if (w) { w.document.open(); w.document.write(html); w.document.close(); }
      else u.h.download("table_qr_cards.html", html, "text/html");
    };
  }

  window.NurturePOSQR = { view, bind, orderPageHtml };
})();
