/* NURTURE — Billing (POS), kitchen tickets, day-end and customers & loyalty.
 *
 * Single-device version: all data is kept in this browser (localStorage), per venue,
 * under "nurture_pos_v1_<venueId>". Use Backup/Restore in POS Settings to move data.
 *
 * Exposes window.NurturePOS = { renderBilling, renderCustomers, loadPos, savePos, … }.
 * app.js calls renderBilling(container, venue, helpers) for the "pos" tab and
 * renderCustomers(…) for the "customers" tab.
 */
(function () {
  "use strict";

  /* ------------------------------------------------------------------ */
  /* Storage                                                             */
  /* ------------------------------------------------------------------ */
  const KEY = (v) => `nurture_pos_v1_${v.id}`;

  function defaults(v) {
    return {
      settings: {
        legalName: v.name || "",
        address: v.location || "",
        phone: "",
        gstin: "",
        fssai: "",
        gstRate: 5,
        pricesIncludeGst: false,
        tables: "T1-T10",
        upiId: "",
        footer: "Thank you! Please visit again.",
        width: 80,
        prefix: "INV",
        loyaltyEnabled: true,
        earnPer100: 2, // points earned per ₹100 billed
        pointValue: 1, // ₹ value of one point when redeemed
        whatsappOffer: "Hi {name}, we miss you at {venue}! Show this message for a free dessert with any main course this week.",
      },
      seq: 0,
      kotSeq: 0,
      open: {},
      bills: [],
      kots: [],
      customers: {},
    };
  }

  function loadPos(v) {
    const base = defaults(v);
    try {
      const raw = JSON.parse(localStorage.getItem(KEY(v)) || "null");
      if (raw && typeof raw === "object") {
        return { ...base, ...raw, settings: { ...base.settings, ...(raw.settings || {}) } };
      }
    } catch (_) {}
    return base;
  }

  function savePos(v, db) {
    try {
      localStorage.setItem(KEY(v), JSON.stringify(db));
      return true;
    } catch (e) {
      alert("Could not save: browser storage is full. Download a backup in POS Settings and clear old bills.");
      return false;
    }
  }

  /* ------------------------------------------------------------------ */
  /* Helpers                                                             */
  /* ------------------------------------------------------------------ */
  const esc = (s) =>
    String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const r2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
  const inr = (n) => "₹" + r2(n).toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  const inr2 = (n) => r2(n).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const pad = (n) => String(n).padStart(2, "0");
  const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const timeStr = (iso) => new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
  const dateTimeStr = (iso) =>
    new Date(iso).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });

  function itemId(name, category) {
    let h = 5381;
    const s = `${category || ""}|${name}`.toLowerCase();
    for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
    return h.toString(36);
  }

  /** "T1-T10, P1-P4, Court" → ["T1",…,"T10","P1",…,"P4","Court"] */
  function parseTables(spec) {
    const out = [];
    String(spec || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .forEach((part) => {
        const m = part.match(/^([A-Za-z ]*?)(\d+)\s*-\s*\1?(\d+)$/);
        if (m && Number(m[3]) >= Number(m[2]) && Number(m[3]) - Number(m[2]) < 200) {
          for (let i = Number(m[2]); i <= Number(m[3]); i++) out.push(`${m[1]}${i}`);
        } else out.push(part);
      });
    return [...new Set(out)];
  }

  /** Menu the POS sells from: the imported menu, or signature items as a fallback. */
  function posMenu(v) {
    const list = (v.menu || []).filter((i) => !i.outOfStock && Number(i.price) > 0);
    if (list.length) {
      return list.map((i) => ({ id: itemId(i.name, i.category), name: i.name, price: Number(i.price), category: i.category || "Menu", veg: i.veg }));
    }
    return [];
  }

  /* ------------------------------------------------------------------ */
  /* Order maths (GST, discounts, loyalty)                               */
  /* ------------------------------------------------------------------ */
  function totals(order, settings) {
    const sub = r2(order.items.reduce((a, i) => a + i.price * i.qty, 0));
    const d = order.discount || { type: "pct", value: 0 };
    let disc = d.type === "pct" ? (sub * Math.min(100, Math.max(0, Number(d.value) || 0))) / 100 : Math.max(0, Number(d.value) || 0);
    disc = r2(Math.min(disc, sub));
    const redeemPts = Math.max(0, Math.floor(Number(order.redeemPts) || 0));
    const redeemAmt = r2(Math.min(redeemPts * (Number(settings.pointValue) || 0), sub - disc));
    const after = r2(sub - disc - redeemAmt);
    const rate = Number(settings.gstRate) || 0;
    let base, tax;
    if (settings.pricesIncludeGst) {
      base = r2(after / (1 + rate / 100));
      tax = r2(after - base);
    } else {
      base = after;
      tax = r2((after * rate) / 100);
    }
    const cgst = r2(tax / 2);
    const sgst = r2(tax - cgst);
    const exact = r2(base + cgst + sgst);
    const total = Math.round(exact);
    return { sub, disc, redeemPts, redeemAmt, base, rate, cgst, sgst, roundOff: r2(total - exact), total };
  }

  /* ------------------------------------------------------------------ */
  /* Printing (58 / 80 mm thermal printers, or any printer)              */
  /* ------------------------------------------------------------------ */
  function receiptDoc(inner, width) {
    const w = Number(width) === 58 ? 58 : 80;
    return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Print</title><style>
      @page { size: ${w}mm auto; margin: 2mm; }
      * { box-sizing: border-box; }
      body { width: ${w - 4}mm; margin: 0 auto; font: ${w === 58 ? 11 : 12}px/1.35 ui-monospace, "Courier New", monospace; color: #000; }
      .c { text-align: center; } .r { text-align: right; } .b { font-weight: 700; }
      .big { font-size: 1.35em; font-weight: 700; }
      hr { border: 0; border-top: 1px dashed #000; margin: 5px 0; }
      table { width: 100%; border-collapse: collapse; } td { vertical-align: top; padding: 1px 0; }
      .note { font-size: .9em; padding-left: 8px; }
      .qr svg { width: 34mm; height: 34mm; }
      table.items { table-layout: fixed; } table.items td:nth-child(1) { word-break: break-word; }
      table.items td:nth-child(2) { width: 9mm; } table.items td:nth-child(3) { width: ${w === 58 ? 15 : 18}mm; white-space: nowrap; }
      @media screen { body { margin: 10px auto; padding: 8px; border: 1px solid #ddd; } }
    </style></head><body>${inner}</body></html>`;
  }

  function printReceipt(inner, width) {
    const html = receiptDoc(inner, width);
    const coarse = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
    if (coarse) {
      // Phones/tablets: a new tab prints more reliably than a hidden frame.
      const w = window.open("", "_blank");
      if (w) {
        w.document.open();
        w.document.write(html.replace("</body>", "<script>setTimeout(function(){print()},300)<\/script></body>"));
        w.document.close();
        return;
      }
    }
    const f = document.createElement("iframe");
    f.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;";
    document.body.appendChild(f);
    f.contentDocument.open();
    f.contentDocument.write(html);
    f.contentDocument.close();
    setTimeout(() => {
      try {
        f.contentWindow.focus();
        f.contentWindow.print();
      } catch (_) {}
      setTimeout(() => f.remove(), 2000);
    }, 250);
  }

  function upiQrSvg(settings, amount, note) {
    if (!settings.upiId || !window.qrcode || !(amount > 0)) return "";
    const url =
      `upi://pay?pa=${encodeURIComponent(settings.upiId)}&pn=${encodeURIComponent(settings.legalName || "")}` +
      `&am=${Number(amount).toFixed(2)}&cu=INR&tn=${encodeURIComponent(note)}`;
    const q = window.qrcode(0, "M");
    q.addData(url);
    q.make();
    return q.createSvgTag({ cellSize: 3, margin: 2, scalable: true });
  }

  function orderLabel(o) {
    return o.type === "dine" ? `Table ${o.table}` : o.type === "take" ? `Takeaway #${o.ref}` : `Delivery #${o.ref}`;
  }

  function kotHtml(v, db, o, lines, kotNo) {
    return `
      <div class="c b">KOT #${kotNo}</div>
      <div class="c">${esc(orderLabel(o))}</div>
      <div class="c">${esc(new Date().toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "numeric", minute: "2-digit" }))}</div>
      <hr>
      <table>${lines
        .map(
          (l) => `<tr><td class="b">${l.qty < 0 ? "CANCEL " + -l.qty : l.qty} ×</td><td class="b">${esc(l.name)}</td></tr>
          ${l.note ? `<tr><td></td><td class="note">» ${esc(l.note)}</td></tr>` : ""}`
        )
        .join("")}</table>
      <hr><div class="c">${esc(v.name)}</div>`;
  }

  function billHtml(v, db, bill) {
    const s = db.settings;
    const t = bill.t;
    const qr = bill.status !== "void" ? upiQrSvg(s, t.total, `${bill.no}`) : "";
    return `
      <div class="c big">${esc(s.legalName || v.name)}</div>
      ${s.address ? `<div class="c">${esc(s.address)}</div>` : ""}
      ${s.phone ? `<div class="c">Ph: ${esc(s.phone)}</div>` : ""}
      ${s.gstin ? `<div class="c">GSTIN: ${esc(s.gstin)}</div>` : ""}
      ${s.fssai ? `<div class="c">FSSAI: ${esc(s.fssai)}</div>` : ""}
      <hr>
      <div class="c b">${s.gstin && t.cgst + t.sgst > 0 ? "TAX INVOICE" : "BILL"}${bill.status === "void" ? " — VOID" : ""}</div>
      <table>
        <tr><td>Bill: ${esc(bill.no)}</td><td class="r">${esc(dateTimeStr(bill.at))}</td></tr>
        <tr><td>${esc(orderLabel(bill))}</td><td class="r">${bill.mode ? esc(bill.mode.toUpperCase()) : ""}</td></tr>
        ${bill.customer && bill.customer.name ? `<tr><td colspan="2">Guest: ${esc(bill.customer.name)}</td></tr>` : ""}
      </table>
      <hr>
      <table class="items">
        <tr class="b"><td>Item</td><td class="r">Qty</td><td class="r">Amt</td></tr>
        ${bill.items
          .map((i) => `<tr><td>${esc(i.name)}<br><span class="note">@ ${inr2(i.price)}</span></td><td class="r">${i.qty}</td><td class="r">${inr2(i.price * i.qty)}</td></tr>`)
          .join("")}
      </table>
      <hr>
      <table>
        <tr><td>Subtotal</td><td class="r">${inr2(t.sub)}</td></tr>
        ${t.disc ? `<tr><td>Discount</td><td class="r">-${inr2(t.disc)}</td></tr>` : ""}
        ${t.redeemAmt ? `<tr><td>Points redeemed (${t.redeemPts})</td><td class="r">-${inr2(t.redeemAmt)}</td></tr>` : ""}
        ${t.cgst + t.sgst > 0 ? `
          <tr><td>${s.pricesIncludeGst ? "Taxable value" : "Taxable"}</td><td class="r">${inr2(t.base)}</td></tr>
          <tr><td>CGST ${t.rate / 2}%</td><td class="r">${inr2(t.cgst)}</td></tr>
          <tr><td>SGST ${t.rate / 2}%</td><td class="r">${inr2(t.sgst)}</td></tr>` : ""}
        ${t.roundOff ? `<tr><td>Round off</td><td class="r">${t.roundOff > 0 ? "+" : ""}${inr2(t.roundOff)}</td></tr>` : ""}
        <tr class="big"><td>TOTAL</td><td class="r">₹${inr2(t.total)}</td></tr>
      </table>
      ${bill.pointsEarned ? `<div class="c">You earned ${bill.pointsEarned} points${bill.pointsBalance != null ? ` · balance ${bill.pointsBalance}` : ""}</div>` : ""}
      ${qr ? `<hr><div class="c">Scan to pay by UPI</div><div class="c qr">${qr}</div><div class="c">${esc(s.upiId)}</div>` : ""}
      <hr><div class="c">${esc(s.footer || "")}</div>`;
  }

  /* ------------------------------------------------------------------ */
  /* Customers & loyalty                                                 */
  /* ------------------------------------------------------------------ */
  function normPhone(p) {
    const d = String(p || "").replace(/\D/g, "");
    return d.length >= 10 ? d.slice(-10) : "";
  }

  function applyCustomer(db, bill) {
    const c0 = bill.customer;
    const phone = c0 && normPhone(c0.phone);
    if (!phone) return;
    const s = db.settings;
    const c = db.customers[phone] || { phone, name: "", consent: false, visits: 0, spend: 0, points: 0, first: bill.at };
    if (c0.name) c.name = c0.name;
    if (c0.consent != null) c.consent = !!c0.consent;
    c.visits += 1;
    c.spend = r2(c.spend + bill.t.total);
    c.last = bill.at;
    c.points = Math.max(0, c.points - (bill.t.redeemPts || 0));
    const earned = s.loyaltyEnabled ? Math.floor((bill.t.total / 100) * (Number(s.earnPer100) || 0)) : 0;
    c.points += earned;
    bill.pointsEarned = earned;
    bill.pointsBalance = c.points;
    db.customers[phone] = c;
  }

  function undoCustomer(db, bill) {
    const phone = bill.customer && normPhone(bill.customer.phone);
    const c = phone && db.customers[phone];
    if (!c) return;
    c.visits = Math.max(0, c.visits - 1);
    c.spend = r2(Math.max(0, c.spend - bill.t.total));
    c.points = Math.max(0, c.points - (bill.pointsEarned || 0) + (bill.t.redeemPts || 0));
  }

  /* ------------------------------------------------------------------ */
  /* Shared UI state                                                     */
  /* ------------------------------------------------------------------ */
  const ui = { sub: "orders", activeKey: null, q: "", cat: "", diet: "all", reportDay: null, custSeg: "all", custQ: "", showCart: false };

  function csv(rows) {
    return rows.map((r) => r.map((c) => `"${String(c == null ? "" : c).replace(/"/g, '""')}"`).join(",")).join("\n");
  }

  /* ================================================================== */
  /* BILLING TAB                                                         */
  /* ================================================================== */
  /* QR orders placed from an order page on this same site (demo / same device) arrive in
     localStorage["nurture_qr_inbox_v1_<venueId>"] and are pulled into Billing automatically. */
  const INBOX = (v) => `nurture_qr_inbox_v1_${v.id}`;
  let lastBilling = null;
  function pullInbox(v, db, h) {
    let inbox = [];
    try { inbox = JSON.parse(localStorage.getItem(INBOX(v)) || "[]"); } catch (_) {}
    if (!inbox.length) return;
    localStorage.removeItem(INBOX(v));
    inbox.forEach((entry) => {
      try {
        const r = importOrder(v, db, entry.code);
        h.toast(`New QR order: ${r.added} items for ${r.label}`);
      } catch (_) {}
    });
    savePos(v, db);
  }
  window.addEventListener("storage", (e) => {
    if (!lastBilling || !e.key) return;
    const [c, v, h] = lastBilling;
    if (!document.body.contains(c)) { lastBilling = null; return; }
    if (e.key === INBOX(v) || e.key === KEY(v)) renderBilling(c, v, h);
  });

  function renderBilling(container, v, h) {
    lastBilling = [container, v, h];
    pullInbox(v, loadPos(v), h);
    const db = loadPos(v);
    const save = () => savePos(v, db);
    const rerender = () => renderBilling(container, v, h);
    const subs = [
      ["orders", "Orders"],
      ["day", "Day-end & bills"],
      ["qr", "Table QR ordering"],
      ["settings", "POS settings"],
    ];
    let body = "";
    if (ui.sub === "orders") body = ordersView(v, db);
    else if (ui.sub === "day") body = dayView(v, db);
    else if (ui.sub === "qr") body = window.NurturePOSQR ? window.NurturePOSQR.view(v, db, { esc, parseTables }) : "<p>Loading…</p>";
    else body = settingsView(v, db);

    container.innerHTML = `
      <div class="page-header">
        <div>
          <div class="page-kicker">Billing</div>
          <h1 class="page-title">Billing &amp; Kitchen Tickets</h1>
          <p class="page-subtitle">Take orders, print kitchen tickets (KOT) and bills with a UPI QR, and close the day. Saved in this browser on this device.</p>
        </div>
        <div class="page-actions"><a class="btn btn-sm" href="./kitchen.html?v=${encodeURIComponent(v.id)}" target="_blank" rel="noopener">Open kitchen screen</a></div>
      </div>
      <div class="subnav">${subs
        .map(([id, label]) => `<button class="subnav-btn pos-sub ${ui.sub === id ? "active" : ""}" data-sub="${id}" type="button">${label}</button>`)
        .join("")}</div>
      ${body}`;

    container.querySelectorAll(".pos-sub").forEach((b) => (b.onclick = () => { ui.sub = b.dataset.sub; rerender(); }));
    if (ui.sub === "orders") bindOrders(container, v, db, save, rerender, h);
    else if (ui.sub === "day") bindDay(container, v, db, save, rerender, h);
    else if (ui.sub === "qr" && window.NurturePOSQR) window.NurturePOSQR.bind(container, v, db, { save, rerender, h, esc, parseTables, addImportedOrder: (code) => importOrder(v, db, code) });
    else bindSettings(container, v, db, save, rerender, h);
  }

  /* ----------------------------- Orders ------------------------------ */
  function newOrder(type, table, db) {
    const now = new Date().toISOString();
    const ref = type === "dine" ? "" : String(1 + Object.values(db.open).filter((o) => o.type === type).length + db.bills.filter((b) => b.type === type && b.at.slice(0, 10) === now.slice(0, 10)).length);
    return { key: type === "dine" ? `T:${table}` : `O:${Date.now()}`, type, table: table || "", ref, items: [], discount: { type: "pct", value: 0 }, customer: { phone: "", name: "", consent: false }, redeemPts: 0, createdAt: now };
  }

  function ordersView(v, db) {
    const menu = posMenu(v);
    const tables = parseTables(db.settings.tables);
    const open = db.open;
    const others = Object.values(open).filter((o) => o.type !== "dine");
    const o = ui.activeKey && open[ui.activeKey];

    const tableGrid = `
      <div class="pos-picker ${o ? "has-order" : ""}"><div class="pos-tables">${tables
        .map((t) => {
          const ord = open[`T:${t}`];
          const tot = ord ? totals(ord, db.settings).total : 0;
          return `<button type="button" class="pos-table ${ord ? "busy" : ""} ${ui.activeKey === `T:${t}` ? "on" : ""}" data-table="${esc(t)}">
            <b>${esc(t)}</b><small>${ord ? `${inr(tot)} · ${timeStr(ord.createdAt)}` : "Free"}</small></button>`;
        })
        .join("")}</div>
      <div class="pos-row-actions">
        <button type="button" class="btn btn-sm" id="posNewTake">+ Takeaway</button>
        <button type="button" class="btn btn-sm" id="posNewDel">+ Delivery</button>
        ${others
          .map((x) => `<button type="button" class="btn btn-sm ${ui.activeKey === x.key ? "btn-dark" : ""} pos-open" data-key="${esc(x.key)}">${esc(orderLabel(x))} · ${inr(totals(x, db.settings).total)}</button>`)
          .join("")}
      </div></div>`;

    if (!menu.length) {
      return `<div class="note-bar">Import your menu first: open <strong>Menu Import &amp; Insights</strong>, paste your Petpooja/Zomato menu or a simple list like "Masala Dosa - 90", and press Read menu. The billing screen sells from that menu.</div>
        <button class="btn btn-primary btn-sm" type="button" id="posGoMenu">Go to Menu Import</button>`;
    }

    let editor = `<div class="panel"><p style="margin:0;color:var(--ink-muted)">Pick a table, or start a takeaway or delivery order.</p></div>`;
    if (o) {
      const cats = [...new Set(menu.map((m) => m.category))];
      const q = ui.q.trim().toLowerCase();
      const shown = menu.filter(
        (m) => (!ui.cat || m.category === ui.cat) && (!q || m.name.toLowerCase().includes(q)) && (ui.diet === "all" || (ui.diet === "veg" ? m.veg !== false : m.veg === false))
      );
      const t = totals(o, db.settings);
      const unsent = o.items.some((i) => i.qty !== (i.sent || 0));
      const cust = o.customer || {};
      const known = normPhone(cust.phone) && db.customers[normPhone(cust.phone)];
      const count = o.items.reduce((a, i) => a + i.qty, 0);
      editor = `
        <div class="pos-editor ${ui.showCart ? "show-cart" : ""}">
          <div class="pos-menu panel">
            <div class="pos-menu-tools">
              <input type="search" id="posQ" placeholder="Search item…" value="${esc(ui.q)}" aria-label="Search menu" />
              <select id="posCat" aria-label="Section"><option value="">All sections</option>${cats.map((c) => `<option ${c === ui.cat ? "selected" : ""}>${esc(c)}</option>`).join("")}</select>
            </div>
            <div class="pos-items">${shown
              .map((m) => {
                const inCart = o.items.find((i) => i.id === m.id);
                return `<button type="button" class="pos-item" data-id="${m.id}"><span class="pos-item-name">${esc(m.name)}</span><span class="pos-item-price">${inr(m.price)}${inCart ? ` <b class="pos-qty-badge">×${inCart.qty}</b>` : ""}</span></button>`;
              })
              .join("") || `<p style="color:var(--ink-muted)">No items match.</p>`}</div>
          </div>
          <div class="pos-cart panel">
            <div class="panel-header" style="margin-bottom:8px;"><h2 class="panel-title">${esc(orderLabel(o))}</h2><span class="tag">${timeStr(o.createdAt)}</span></div>
            ${o.items.length ? `<div class="pos-lines">${o.items
              .map(
                (i, idx) => `<div class="pos-line">
                  <div class="pos-line-main"><span>${esc(i.name)}${i.qty > (i.sent || 0) ? ' <span class="tag">new</span>' : ""}</span><span>${inr(i.price * i.qty)}</span></div>
                  <div class="pos-line-ctl">
                    <button type="button" class="btn btn-sm pos-dec" data-idx="${idx}" aria-label="Less">−</button><b>${i.qty}</b>
                    <button type="button" class="btn btn-sm pos-inc" data-idx="${idx}" aria-label="More">+</button>
                    <input class="pos-note" data-idx="${idx}" placeholder="note (less spicy…)" value="${esc(i.note || "")}" />
                  </div></div>`
              )
              .join("")}</div>` : `<p style="color:var(--ink-muted)">Tap items to add them.</p>`}
            <div class="pos-cust">
              <input id="posPhone" inputmode="numeric" maxlength="14" placeholder="Guest mobile (for points)" value="${esc(cust.phone || "")}" />
              <input id="posName" placeholder="Guest name" value="${esc(cust.name || (known && known.name) || "")}" />
              <label class="pos-consent"><input type="checkbox" id="posConsent" ${cust.consent || (known && known.consent) ? "checked" : ""}/> OK to send offers on WhatsApp</label>
              ${known ? `<div class="pos-known">${known.visits} visits · ${known.points} points${known.points && db.settings.loyaltyEnabled ? ` <button type="button" class="btn btn-sm" id="posRedeem">Use ${Math.min(known.points, Math.floor((t.sub - t.disc) / (db.settings.pointValue || 1)))} pts</button>` : ""}</div>` : ""}
            </div>
            <div class="pos-disc">
              <label>Discount <input id="posDiscVal" type="number" min="0" value="${Number((o.discount || {}).value) || ""}" placeholder="0" /></label>
              <select id="posDiscType"><option value="pct" ${(o.discount || {}).type !== "amt" ? "selected" : ""}>%</option><option value="amt" ${(o.discount || {}).type === "amt" ? "selected" : ""}>₹</option></select>
            </div>
            <div class="pos-totals">
              <div><span>Subtotal</span><span>${inr2(t.sub)}</span></div>
              ${t.disc ? `<div><span>Discount</span><span>-${inr2(t.disc)}</span></div>` : ""}
              ${t.redeemAmt ? `<div><span>Points (${t.redeemPts})</span><span>-${inr2(t.redeemAmt)}</span></div>` : ""}
              ${t.cgst + t.sgst ? `<div><span>CGST + SGST (${t.rate}%${db.settings.pricesIncludeGst ? ", incl." : ""})</span><span>${inr2(t.cgst + t.sgst)}</span></div>` : ""}
              ${t.roundOff ? `<div><span>Round off</span><span>${inr2(t.roundOff)}</span></div>` : ""}
              <div class="pos-grand"><span>Total</span><span>₹${inr2(t.total)}</span></div>
            </div>
            <div class="pos-actions">
              <button type="button" class="btn btn-sm" id="posKot" ${unsent ? "" : "disabled"}>Print KOT</button>
              <button type="button" class="btn btn-sm" id="posBill" ${o.items.length ? "" : "disabled"}>Print bill</button>
              <button type="button" class="btn btn-primary btn-sm" id="posSettle" ${o.items.length ? "" : "disabled"}>Settle</button>
              <button type="button" class="btn btn-ghost btn-sm btn-danger" id="posCancel">Cancel order</button>
            </div>
            <div id="posSettleBox"></div>
          </div>
          <button type="button" class="btn btn-dark pos-cart-toggle" id="posCartToggle">${ui.showCart ? "Back to menu" : `View order (${count}) · ₹${inr2(t.total)}`}</button>
        </div>`;
    }
    return tableGrid + editor;
  }

  function bindOrders(c, v, db, save, rerender, h) {
    const gm = c.querySelector("#posGoMenu");
    if (gm) gm.onclick = () => h.goTab("menu");
    c.querySelectorAll(".pos-table").forEach((b) => (b.onclick = () => {
      const t = b.dataset.table;
      const k = `T:${t}`;
      if (!db.open[k]) { db.open[k] = newOrder("dine", t, db); save(); }
      ui.activeKey = k; ui.showCart = false; rerender();
    }));
    const nt = c.querySelector("#posNewTake");
    if (nt) nt.onclick = () => { const o = newOrder("take", "", db); db.open[o.key] = o; save(); ui.activeKey = o.key; rerender(); };
    const nd = c.querySelector("#posNewDel");
    if (nd) nd.onclick = () => { const o = newOrder("delivery", "", db); db.open[o.key] = o; save(); ui.activeKey = o.key; rerender(); };
    c.querySelectorAll(".pos-open").forEach((b) => (b.onclick = () => { ui.activeKey = b.dataset.key; rerender(); }));

    const o = ui.activeKey && db.open[ui.activeKey];
    if (!o) return;
    const menu = posMenu(v);
    const byId = Object.fromEntries(menu.map((m) => [m.id, m]));

    const q = c.querySelector("#posQ");
    if (q) q.oninput = () => { ui.q = q.value; const pos = q.selectionStart; rerender(); const nq = c.querySelector("#posQ"); nq.focus(); nq.setSelectionRange(pos, pos); };
    const cat = c.querySelector("#posCat");
    if (cat) cat.onchange = () => { ui.cat = cat.value; rerender(); };

    c.querySelectorAll(".pos-item").forEach((b) => (b.onclick = () => {
      const m = byId[b.dataset.id];
      if (!m) return;
      const line = o.items.find((i) => i.id === m.id && !(i.note || "").trim());
      if (line) line.qty += 1;
      else o.items.push({ id: m.id, name: m.name, price: m.price, qty: 1, sent: 0, note: "" });
      save(); rerender();
    }));
    c.querySelectorAll(".pos-inc").forEach((b) => (b.onclick = () => { o.items[b.dataset.idx].qty += 1; save(); rerender(); }));
    c.querySelectorAll(".pos-dec").forEach((b) => (b.onclick = () => {
      const it = o.items[b.dataset.idx];
      it.qty -= 1;
      if (it.qty <= 0 && !(it.sent > 0)) o.items.splice(b.dataset.idx, 1);
      else if (it.qty < 0) it.qty = 0;
      save(); rerender();
    }));
    c.querySelectorAll(".pos-note").forEach((inp) => (inp.onchange = () => { o.items[inp.dataset.idx].note = inp.value.trim(); save(); }));

    const ph = c.querySelector("#posPhone"), nm = c.querySelector("#posName"), cs = c.querySelector("#posConsent");
    const saveCust = () => {
      o.customer = { phone: ph.value.trim(), name: nm.value.trim(), consent: cs.checked };
      save();
    };
    ph.onchange = () => { saveCust(); rerender(); };
    nm.onchange = saveCust;
    cs.onchange = saveCust;
    const rd = c.querySelector("#posRedeem");
    if (rd) rd.onclick = () => {
      const known = db.customers[normPhone(o.customer.phone)];
      const t = totals({ ...o, redeemPts: 0 }, db.settings);
      o.redeemPts = Math.min(known.points, Math.floor((t.sub - t.disc) / (db.settings.pointValue || 1)));
      save(); rerender();
    };
    const dv = c.querySelector("#posDiscVal"), dt = c.querySelector("#posDiscType");
    const saveDisc = () => { o.discount = { type: dt.value, value: Math.max(0, Number(dv.value) || 0) }; save(); rerender(); };
    dv.onchange = saveDisc;
    dt.onchange = saveDisc;

    const tg = c.querySelector("#posCartToggle");
    if (tg) tg.onclick = () => { ui.showCart = !ui.showCart; rerender(); window.scrollTo(0, 0); };

    c.querySelector("#posKot").onclick = () => {
      const lines = [];
      o.items.forEach((i) => {
        const delta = i.qty - (i.sent || 0);
        if (delta !== 0) lines.push({ name: i.name, qty: delta, note: i.note || "" });
        i.sent = i.qty;
      });
      o.items = o.items.filter((i) => i.qty > 0);
      if (!lines.length) return;
      db.kotSeq += 1;
      db.kots.push({ no: db.kotSeq, key: o.key, label: orderLabel(o), lines, at: new Date().toISOString(), status: "new" });
      if (db.kots.length > 300) db.kots = db.kots.slice(-300);
      save();
      printReceipt(kotHtml(v, db, o, lines, db.kotSeq), db.settings.width);
      h.toast(`KOT #${db.kotSeq} sent`);
      rerender();
    };

    c.querySelector("#posBill").onclick = () => {
      const t = totals(o, db.settings);
      const draft = { no: o.billNo || "(draft)", at: new Date().toISOString(), type: o.type, table: o.table, ref: o.ref, items: o.items.filter((i) => i.qty > 0), t, customer: o.customer };
      printReceipt(billHtml(v, db, draft), db.settings.width);
    };

    c.querySelector("#posSettle").onclick = () => {
      const t = totals(o, db.settings);
      const box = c.querySelector("#posSettleBox");
      box.innerHTML = `<div class="pos-settle"><div><b>Collect ₹${inr2(t.total)}</b></div>
        <div class="pos-row-actions">${["cash", "upi", "card", "due"].map((m) => `<button type="button" class="btn btn-sm pos-pay" data-mode="${m}">${m === "due" ? "Pay later" : m.toUpperCase()}</button>`).join("")}</div>
        <label class="pos-consent"><input type="checkbox" id="posPrintOnSettle" checked /> Print bill</label></div>`;
      box.querySelectorAll(".pos-pay").forEach((b) => (b.onclick = () => {
        const unsent = o.items.some((i) => i.qty !== (i.sent || 0));
        if (unsent && !confirm("Some items were not sent to the kitchen (no KOT). Settle anyway?")) return;
        const latest = loadPos(v);
        if (JSON.stringify(latest) !== JSON.stringify(db)) {
          h.toast("Billing data changed in another tab. Review the order and retry.");
          rerender(); return;
        }
        if (!o.items.length || !Number.isFinite(t.total) || t.total < 0) {
          h.toast("Invalid or empty bill"); return;
        }
        if (b.dataset.mode === "due" && !normPhone(o.customer && o.customer.phone)) {
          h.toast("Enter a customer mobile number before recording credit."); return;
        }
        if (b.dataset.mode !== "due" && !confirm("Confirm payment received by " + b.dataset.mode.toUpperCase() + "?")) return;
        b.disabled = true;
        db.seq += 1;
        const bill = {
          no: `${db.settings.prefix || "INV"}-${String(db.seq).padStart(4, "0")}`,
          at: new Date().toISOString(),
          type: o.type, table: o.table, ref: o.ref,
          items: o.items.filter((i) => i.qty > 0).map((i) => ({ id: i.id, name: i.name, price: i.price, qty: i.qty })),
          t, mode: b.dataset.mode, customer: o.customer && normPhone(o.customer.phone) ? { ...o.customer, phone: normPhone(o.customer.phone) } : null,
          status: "paid", openedAt: o.createdAt,
        };
        applyCustomer(db, bill);
        db.bills.push(bill);
        delete db.open[o.key];
        ui.activeKey = null; ui.showCart = false;
        if (!save()) { rerender(); return; }
        if (box.querySelector("#posPrintOnSettle").checked) printReceipt(billHtml(v, db, bill), db.settings.width);
        h.toast(`Bill ${bill.no} settled · ₹${inr2(t.total)}`);
        rerender();
      }));
    };

    c.querySelector("#posCancel").onclick = () => {
      const sent = o.items.some((i) => i.sent > 0);
      const reason = sent ? prompt("Items were already sent to the kitchen. Reason for cancelling?") : (confirm("Cancel this order?") ? "cleared before KOT" : null);
      if (reason == null) return;
      if (sent) {
        const lines = o.items.filter((i) => i.sent > 0).map((i) => ({ name: i.name, qty: -i.sent, note: "" }));
        db.kots.push({ no: ++db.kotSeq, key: o.key, label: orderLabel(o), lines, at: new Date().toISOString(), status: "new", cancelled: reason });
        printReceipt(kotHtml(v, db, o, lines, db.kotSeq), db.settings.width);
      }
      db.cancelled = (db.cancelled || []).concat([{ at: new Date().toISOString(), label: orderLabel(o), items: o.items, reason }]).slice(-200);
      delete db.open[o.key];
      ui.activeKey = null;
      save(); rerender();
    };
  }

  /** Add items from a QR-order code ("NRT1|T4|id*qty~note,id*qty") to that table's open order. */
  function importOrder(v, db, text) {
    const m = String(text || "").match(/NRT1\|([^|\s]*)\|([^\s]+)/);
    if (!m) throw new Error("No order code found. Paste the whole WhatsApp message.");
    const table = decodeURIComponent(m[1]);
    const menu = Object.fromEntries(posMenu(v).map((x) => [x.id, x]));
    let o;
    if (table) {
      const k = `T:${table}`;
      o = db.open[k] || (db.open[k] = newOrder("dine", table, db));
    } else {
      o = newOrder("take", "", db);
      db.open[o.key] = o;
    }
    let added = 0;
    const missing = [];
    m[2].split(",").forEach((part) => {
      const [idq, note] = part.split("~");
      const [id, q] = idq.split("*");
      const it = menu[id];
      const qty = Math.max(1, Math.min(50, parseInt(q, 10) || 1));
      if (!it) { missing.push(id); return; }
      o.items.push({ id, name: it.name, price: it.price, qty, sent: 0, note: note ? decodeURIComponent(note).slice(0, 80) : "" });
      added += qty;
    });
    ui.activeKey = o.key;
    ui.sub = "orders";
    return { added, missing, label: orderLabel(o) };
  }

  /* ---------------------------- Day-end ------------------------------ */
  function dayView(v, db) {
    const day = ui.reportDay || dayKey(new Date());
    const bills = db.bills.filter((b) => dayKey(new Date(b.at)) === day);
    const paid = bills.filter((b) => b.status !== "void");
    const sum = (f) => r2(paid.reduce((a, b) => a + f(b), 0));
    const gross = sum((b) => b.t.sub), disc = sum((b) => b.t.disc + b.t.redeemAmt), tax = sum((b) => b.t.cgst + b.t.sgst), net = sum((b) => b.t.total);
    const modes = {};
    paid.forEach((b) => (modes[b.mode] = r2((modes[b.mode] || 0) + b.t.total)));
    const types = {};
    paid.forEach((b) => (types[b.type] = (types[b.type] || 0) + 1));
    const items = {};
    paid.forEach((b) => b.items.forEach((i) => {
      const k = i.name;
      items[k] = items[k] || { name: i.name, qty: 0, amt: 0 };
      items[k].qty += i.qty;
      items[k].amt = r2(items[k].amt + i.qty * i.price);
    }));
    const top = Object.values(items).sort((a, b) => b.qty - a.qty);
    const cancelled = (db.cancelled || []).filter((x) => dayKey(new Date(x.at)) === day);
    const tName = { dine: "Dine-in", take: "Takeaway", delivery: "Delivery" };
    return `
      <div class="pos-row-actions" style="margin-bottom:14px;">
        <input type="date" id="posDay" value="${day}" />
        <button class="btn btn-sm" type="button" id="posPrintDay" ${paid.length ? "" : "disabled"}>Print day-end</button>
        <button class="btn btn-sm" type="button" id="posCsvBills" ${bills.length ? "" : "disabled"}>Bills (.csv)</button>
        <button class="btn btn-sm" type="button" id="posCsvItems" ${paid.length ? "" : "disabled"}>Item sales (.csv)</button>
        <button class="btn btn-sm" type="button" id="posToMatrix">Send last 7 days to Menu Profit Matrix</button>
      </div>
      <div class="stat-strip cols-4">
        <div class="stat-cell"><div class="stat-label">Net sales</div><div class="stat-value">${inr(net)}</div><div class="stat-meta">${paid.length} bills${paid.length ? ` · avg ${inr(net / paid.length)}` : ""}</div></div>
        <div class="stat-cell"><div class="stat-label">Gross (before discount)</div><div class="stat-value">${inr(gross)}</div><div class="stat-meta">Discounts ${inr(disc)}</div></div>
        <div class="stat-cell"><div class="stat-label">GST collected</div><div class="stat-value">${inr(tax)}</div><div class="stat-meta">CGST ${inr(tax / 2)} · SGST ${inr(tax / 2)}</div></div>
        <div class="stat-cell"><div class="stat-label">Payments</div><div class="stat-value" style="font-size:15px;line-height:1.5">${Object.entries(modes).map(([m, a]) => `${m === "due" ? "Pay later" : m.toUpperCase()} ${inr(a)}`).join("<br>") || "—"}</div><div class="stat-meta">${Object.entries(types).map(([t, n]) => `${tName[t]} ${n}`).join(" · ")}</div></div>
      </div>
      <div class="grid-2">
        <div class="panel"><div class="panel-header"><h2 class="panel-title">Top items</h2></div>
          <div class="table-wrap"><table><thead><tr><th>Item</th><th class="num">Qty</th><th class="num">Sales</th></tr></thead>
          <tbody>${top.slice(0, 15).map((i) => `<tr><td>${esc(i.name)}</td><td class="num">${i.qty}</td><td class="num">${inr(i.amt)}</td></tr>`).join("") || `<tr><td colspan="3">No sales.</td></tr>`}</tbody></table></div></div>
        <div class="panel"><div class="panel-header"><h2 class="panel-title">Cancelled orders</h2></div>
          ${cancelled.length ? `<ul class="clean-list">${cancelled.map((x) => `<li>${esc(timeStr(x.at))} · ${esc(x.label)} — ${esc(x.reason)}</li>`).join("")}</ul>` : `<p style="color:var(--ink-muted);margin:0">None.</p>`}</div>
      </div>
      <div class="panel"><div class="panel-header"><h2 class="panel-title">Bills</h2></div>
        <div class="table-wrap"><table><thead><tr><th>Bill</th><th>Time</th><th>Order</th><th>Mode</th><th class="num">Total</th><th></th></tr></thead>
        <tbody>${bills.slice().reverse().map((b) => `<tr ${b.status === "void" ? 'style="opacity:.5"' : ""}>
          <td><strong>${esc(b.no)}</strong>${b.status === "void" ? ' <span class="tag dog">void</span>' : ""}</td><td>${esc(timeStr(b.at))}</td><td>${esc(orderLabel(b))}</td>
          <td>${esc(b.mode === "due" ? "Pay later" : (b.mode || "").toUpperCase())}</td><td class="num">${inr2(b.t.total)}</td>
          <td style="white-space:nowrap"><button class="btn btn-ghost btn-sm pos-reprint" data-no="${esc(b.no)}" type="button">Reprint</button>
          ${b.status !== "void" ? `<button class="btn btn-ghost btn-sm btn-danger pos-void" data-no="${esc(b.no)}" type="button">Void</button>` : ""}
          ${b.mode === "due" && b.status !== "void" ? `<button class="btn btn-ghost btn-sm pos-paid" data-no="${esc(b.no)}" type="button">Mark paid</button>` : ""}</td></tr>`).join("") || `<tr><td colspan="6">No bills on this day.</td></tr>`}</tbody></table></div></div>`;
  }

  function bindDay(c, v, db, save, rerender, h) {
    const day = ui.reportDay || dayKey(new Date());
    c.querySelector("#posDay").onchange = (e) => { ui.reportDay = e.target.value; rerender(); };
    const find = (no) => db.bills.find((b) => b.no === no);
    c.querySelectorAll(".pos-reprint").forEach((b) => (b.onclick = () => printReceipt(billHtml(v, db, find(b.dataset.no)), db.settings.width)));
    c.querySelectorAll(".pos-void").forEach((b) => (b.onclick = () => {
      const bill = find(b.dataset.no);
      const reason = prompt(`Void bill ${bill.no} (₹${inr2(bill.t.total)})? Enter the reason:`);
      if (!reason) return;
      bill.status = "void"; bill.voidReason = reason; bill.voidAt = new Date().toISOString();
      undoCustomer(db, bill);
      save(); rerender();
    }));
    c.querySelectorAll(".pos-paid").forEach((b) => (b.onclick = () => {
      const bill = find(b.dataset.no);
      const mode = prompt("Paid by cash, upi or card?", "upi");
      if (!mode || !/^(cash|upi|card)$/i.test(mode.trim())) return;
      bill.mode = mode.trim().toLowerCase(); bill.paidLaterAt = new Date().toISOString();
      save(); rerender();
    }));
    const bills = db.bills.filter((b) => dayKey(new Date(b.at)) === day);
    const paid = bills.filter((b) => b.status !== "void");
    const pd = c.querySelector("#posPrintDay");
    if (pd) pd.onclick = () => {
      const net = r2(paid.reduce((a, b) => a + b.t.total, 0));
      const tax = r2(paid.reduce((a, b) => a + b.t.cgst + b.t.sgst, 0));
      const modes = {};
      paid.forEach((b) => (modes[b.mode] = r2((modes[b.mode] || 0) + b.t.total)));
      printReceipt(`<div class="c big">${esc(v.name)}</div><div class="c b">DAY-END ${esc(day)}</div><hr>
        <table><tr><td>Bills</td><td class="r">${paid.length}</td></tr><tr><td>Net sales</td><td class="r">${inr2(net)}</td></tr>
        <tr><td>GST</td><td class="r">${inr2(tax)}</td></tr>${Object.entries(modes).map(([m, a]) => `<tr><td>${esc(m.toUpperCase())}</td><td class="r">${inr2(a)}</td></tr>`).join("")}
        <tr><td>Voided bills</td><td class="r">${bills.length - paid.length}</td></tr></table><hr><div class="c">Printed ${esc(dateTimeStr(new Date().toISOString()))}</div>`, db.settings.width);
    };
    const cb = c.querySelector("#posCsvBills");
    if (cb) cb.onclick = () => h.download(`bills_${day}.csv`, csv([["Bill", "Date", "Order", "Mode", "Status", "Subtotal", "Discount", "Points", "Taxable", "CGST", "SGST", "Round off", "Total", "Guest phone"]].concat(
      bills.map((b) => [b.no, dateTimeStr(b.at), orderLabel(b), b.mode, b.status, b.t.sub, b.t.disc, b.t.redeemAmt, b.t.base, b.t.cgst, b.t.sgst, b.t.roundOff, b.t.total, b.customer ? b.customer.phone : ""])
    )), "text/csv");
    const ci = c.querySelector("#posCsvItems");
    if (ci) ci.onclick = () => {
      const items = {};
      paid.forEach((b) => b.items.forEach((i) => { items[i.name] = items[i.name] || [i.name, 0, 0]; items[i.name][1] += i.qty; items[i.name][2] = r2(items[i.name][2] + i.qty * i.price); }));
      h.download(`item_sales_${day}.csv`, csv([["Item", "Qty", "Sales"]].concat(Object.values(items))), "text/csv");
    };
    c.querySelector("#posToMatrix").onclick = () => {
      if (!(v.menu || []).length) { h.toast("Import your menu first"); return; }
      const since = Date.now() - 7 * 864e5;
      const sold = {};
      db.bills.filter((b) => b.status !== "void" && new Date(b.at).getTime() >= since).forEach((b) => b.items.forEach((i) => (sold[i.name] = (sold[i.name] || 0) + i.qty)));
      let n = 0;
      v.menu.forEach((m) => { if (sold[m.name] != null) { m.sold = sold[m.name]; n++; } else if (!m.outOfStock) m.sold = 0; });
      h.saveVenues();
      h.toast(n ? `Updated weekly sales for ${n} items` : "No sales in the last 7 days yet");
      if (n) h.goTab("expenses", "menu");
    };
  }

  /* ---------------------------- Settings ----------------------------- */
  function settingsView(v, db) {
    const s = db.settings;
    const f = (id, label, val, attrs = "") => `<div class="field"><label for="${id}">${label}</label><input id="${id}" value="${esc(val)}" ${attrs}/></div>`;
    return `
      <div class="panel"><div class="panel-header"><div><h2 class="panel-title">Bill header</h2><p class="panel-desc">Printed at the top of every bill. GSTIN turns the bill into a tax invoice.</p></div></div>
        <div class="grid-2">
          ${f("s_legalName", "Business name on bill", s.legalName)}
          ${f("s_phone", "Phone on bill", s.phone)}
          ${f("s_address", "Address", s.address)}
          ${f("s_gstin", "GSTIN (optional)", s.gstin, 'maxlength="15" style="text-transform:uppercase"')}
          ${f("s_fssai", "FSSAI licence no. (optional)", s.fssai)}
          ${f("s_footer", "Bill footer", s.footer)}
        </div></div>
      <div class="panel"><div class="panel-header"><div><h2 class="panel-title">Tax, tables &amp; printer</h2><p class="panel-desc">Check the GST rate for your business with your accountant.</p></div></div>
        <div class="grid-2">
          <div class="field"><label for="s_gstRate">GST rate</label><select id="s_gstRate">${[0, 5, 12, 18].map((r) => `<option value="${r}" ${Number(s.gstRate) === r ? "selected" : ""}>${r}%</option>`).join("")}</select></div>
          <div class="field"><label for="s_incl">Menu prices</label><select id="s_incl"><option value="0" ${!s.pricesIncludeGst ? "selected" : ""}>GST added on top</option><option value="1" ${s.pricesIncludeGst ? "selected" : ""}>Prices include GST</option></select></div>
          ${f("s_tables", "Tables (e.g. T1-T10, P1-P4, Court)", s.tables)}
          ${f("s_prefix", "Bill number prefix", s.prefix, 'maxlength="8"')}
          <div class="field"><label for="s_width">Printer paper</label><select id="s_width"><option value="80" ${Number(s.width) !== 58 ? "selected" : ""}>80 mm</option><option value="58" ${Number(s.width) === 58 ? "selected" : ""}>58 mm</option></select></div>
          ${f("s_upiId", "UPI ID for the QR on bills", s.upiId, 'placeholder="cafename@okaxis"')}
        </div></div>
      <div class="panel"><div class="panel-header"><div><h2 class="panel-title">Loyalty points</h2><p class="panel-desc">Guests earn points on bills where you enter their mobile number.</p></div></div>
        <div class="grid-2">
          <div class="field"><label for="s_loy">Loyalty</label><select id="s_loy"><option value="1" ${s.loyaltyEnabled ? "selected" : ""}>On</option><option value="0" ${!s.loyaltyEnabled ? "selected" : ""}>Off</option></select></div>
          ${f("s_earn", "Points per ₹100 billed", s.earnPer100, 'type="number" min="0" step="0.5"')}
          ${f("s_pv", "Value of 1 point (₹)", s.pointValue, 'type="number" min="0" step="0.25"')}
        </div></div>
      <div class="pos-row-actions">
        <button class="btn btn-primary btn-sm" type="button" id="posSaveSettings">Save settings</button>
        <button class="btn btn-sm" type="button" id="posTestPrint">Test print</button>
        <button class="btn btn-sm" type="button" id="posBackup">Download backup</button>
        <label class="btn btn-sm" style="cursor:pointer">Restore backup<input type="file" id="posRestore" accept=".json,application/json" hidden /></label>
      </div>
      <p style="color:var(--ink-muted);font-size:13px;margin-top:12px">Printing: connect a thermal printer to this computer or phone (USB, or Bluetooth with a print-service app such as RawBT on Android), then choose it in the print window. Data stays in this browser; download a backup every week.</p>`;
  }

  function bindSettings(c, v, db, save, rerender, h) {
    const val = (id) => c.querySelector("#" + id).value.trim();
    c.querySelector("#posSaveSettings").onclick = () => {
      const gstin = val("s_gstin").toUpperCase();
      if (gstin && !/^[0-9]{2}[A-Z0-9]{13}$/.test(gstin)) { h.toast("GSTIN should be 15 characters, e.g. 36ABCDE1234F1Z5"); return; }
      const upi = val("s_upiId");
      if (upi && !/^[\w.\-]{2,}@[a-zA-Z]{2,}$/.test(upi)) { h.toast("UPI ID looks wrong, e.g. cafename@okaxis"); return; }
      Object.assign(db.settings, {
        legalName: val("s_legalName"), phone: val("s_phone"), address: val("s_address"), gstin, fssai: val("s_fssai"), footer: val("s_footer"),
        gstRate: Number(val("s_gstRate")), pricesIncludeGst: val("s_incl") === "1", tables: val("s_tables") || "T1-T10", prefix: val("s_prefix") || "INV",
        width: Number(val("s_width")), upiId: upi, loyaltyEnabled: val("s_loy") === "1",
        earnPer100: Math.max(0, Number(val("s_earn")) || 0), pointValue: Math.max(0, Number(val("s_pv")) || 0),
      });
      save(); h.toast("POS settings saved"); rerender();
    };
    c.querySelector("#posTestPrint").onclick = () =>
      printReceipt(`<div class="c big">${esc(db.settings.legalName || v.name)}</div><div class="c">Test print · ${db.settings.width} mm</div><hr><div>1234567890123456789012345678901234567890</div><hr><div class="c">If this fits, your printer is ready.</div>`, db.settings.width);
    c.querySelector("#posBackup").onclick = () => h.download(`${(v.name || "venue").toLowerCase().replace(/\W+/g, "_")}_pos_backup_${dayKey(new Date())}.json`, JSON.stringify(db), "application/json");
    c.querySelector("#posRestore").onchange = async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        const data = JSON.parse(await file.text());
        if (!data || !Array.isArray(data.bills) || typeof data.settings !== "object") throw new Error();
        if (!confirm(`Replace this venue's POS data with the backup (${data.bills.length} bills)?`)) return;
        savePos(v, data);
        h.toast("Backup restored");
        rerender();
      } catch (_) {
        h.toast("That file is not a NURTURE POS backup");
      }
    };
  }

  /* ================================================================== */
  /* CUSTOMERS TAB                                                       */
  /* ================================================================== */
  function renderCustomers(container, v, h) {
    const db = loadPos(v);
    const save = () => savePos(v, db);
    const rerender = () => renderCustomers(container, v, h);
    const now = Date.now();
    const all = Object.values(db.customers);
    const daysSince = (c) => (c.last ? Math.floor((now - new Date(c.last).getTime()) / 864e5) : 999);
    const segs = {
      all: ["All", () => true],
      regular: ["Regulars (3+ visits)", (c) => c.visits >= 3],
      lapsed: ["Not seen 30+ days", (c) => daysSince(c) >= 30],
      points: ["Have points", (c) => c.points > 0],
      new: ["New this month", (c) => c.first && now - new Date(c.first).getTime() < 30 * 864e5],
    };
    const q = ui.custQ.trim().toLowerCase();
    const list = all
      .filter(segs[ui.custSeg][1])
      .filter((c) => !q || (c.name || "").toLowerCase().includes(q) || c.phone.includes(q))
      .sort((a, b) => (b.last || "").localeCompare(a.last || ""));
    const s = db.settings;
    const msgFor = (c) => (s.whatsappOffer || "").replace(/\{name\}/g, (c.name || "").split(" ")[0] || "there").replace(/\{venue\}/g, v.name).replace(/\{points\}/g, c.points);
    const consenting = list.filter((c) => c.consent);

    container.innerHTML = `
      <div class="page-header"><div>
        <div class="page-kicker">Guests</div>
        <h1 class="page-title">Customers &amp; Loyalty</h1>
        <p class="page-subtitle">Built from bills where a mobile number was entered. Message only guests who agreed to receive offers.</p>
      </div></div>
      <div class="stat-strip cols-4">
        <div class="stat-cell"><div class="stat-label">Guests</div><div class="stat-value">${all.length}</div><div class="stat-meta">${all.filter((c) => c.consent).length} agreed to offers</div></div>
        <div class="stat-cell"><div class="stat-label">Regulars</div><div class="stat-value">${all.filter(segs.regular[1]).length}</div><div class="stat-meta">3+ visits</div></div>
        <div class="stat-cell"><div class="stat-label">Not seen 30+ days</div><div class="stat-value">${all.filter(segs.lapsed[1]).length}</div><div class="stat-meta">Win them back</div></div>
        <div class="stat-cell"><div class="stat-label">Points outstanding</div><div class="stat-value">${all.reduce((a, c) => a + c.points, 0)}</div><div class="stat-meta">Worth ${inr(all.reduce((a, c) => a + c.points, 0) * (s.pointValue || 0))}</div></div>
      </div>
      <div class="subnav">${Object.entries(segs).map(([k, [label]]) => `<button type="button" class="subnav-btn cust-seg ${ui.custSeg === k ? "active" : ""}" data-seg="${k}">${label}</button>`).join("")}</div>
      <div class="panel">
        <div class="field"><label for="custMsg">WhatsApp offer message ({name}, {venue}, {points} are filled in)</label><textarea id="custMsg" rows="2">${esc(s.whatsappOffer)}</textarea></div>
        <div class="pos-row-actions">
          <input type="search" id="custQ" placeholder="Search name or mobile" value="${esc(ui.custQ)}" />
          <button class="btn btn-sm" type="button" id="custSaveMsg">Save message</button>
          <button class="btn btn-sm" type="button" id="custCsv" ${list.length ? "" : "disabled"}>Download list (.csv)</button>
          <span style="color:var(--ink-muted);font-size:13px">${consenting.length} of ${list.length} shown can be messaged</span>
        </div>
      </div>
      <div class="panel"><div class="table-wrap"><table>
        <thead><tr><th>Guest</th><th>Mobile</th><th class="num">Visits</th><th class="num">Spent</th><th class="num">Points</th><th>Last visit</th><th></th></tr></thead>
        <tbody>${list.map((c) => `<tr>
          <td><strong>${esc(c.name || "—")}</strong></td><td>${esc(c.phone)}</td><td class="num">${c.visits}</td><td class="num">${inr(c.spend)}</td><td class="num">${c.points}</td>
          <td>${c.last ? `${esc(new Date(c.last).toLocaleDateString("en-IN", { day: "numeric", month: "short" }))} (${daysSince(c)}d)` : "—"}</td>
          <td style="white-space:nowrap">${c.consent ? `<a class="btn btn-sm" target="_blank" rel="noopener" href="https://wa.me/91${esc(c.phone)}?text=${encodeURIComponent(msgFor(c))}">WhatsApp</a>` : '<span class="tag">no consent</span>'}
          <button class="btn btn-ghost btn-sm cust-del" type="button" data-phone="${esc(c.phone)}">Delete</button></td></tr>`).join("") || `<tr><td colspan="7">No guests yet. Enter a mobile number on bills to start.</td></tr>`}</tbody>
      </table></div></div>`;

    container.querySelectorAll(".cust-seg").forEach((b) => (b.onclick = () => { ui.custSeg = b.dataset.seg; rerender(); }));
    const cq = container.querySelector("#custQ");
    cq.oninput = () => { ui.custQ = cq.value; const p = cq.selectionStart; rerender(); const n = container.querySelector("#custQ"); n.focus(); n.setSelectionRange(p, p); };
    container.querySelector("#custSaveMsg").onclick = () => { db.settings.whatsappOffer = container.querySelector("#custMsg").value.trim(); save(); h.toast("Message saved"); rerender(); };
    const cc = container.querySelector("#custCsv");
    if (cc) cc.onclick = () => h.download(`${(v.name || "venue").toLowerCase().replace(/\W+/g, "_")}_customers.csv`, csv([["Name", "Mobile", "Offers OK", "Visits", "Spent", "Points", "First visit", "Last visit"]].concat(
      list.map((c) => [c.name, c.phone, c.consent ? "yes" : "no", c.visits, c.spend, c.points, c.first ? dayKey(new Date(c.first)) : "", c.last ? dayKey(new Date(c.last)) : ""])
    )), "text/csv");
    container.querySelectorAll(".cust-del").forEach((b) => (b.onclick = () => {
      if (!confirm("Delete this guest's details (name, number, points)? Bills are kept.")) return;
      delete db.customers[b.dataset.phone];
      save(); rerender();
    }));
  }

  window.NurturePOS = { renderBilling, renderCustomers, loadPos, savePos, totals, parseTables, posMenu, itemId, importOrder, printReceipt, esc, inr2 };
})();
