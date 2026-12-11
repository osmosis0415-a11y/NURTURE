/* NURTURE v1.1 — Interactive Zero-Login Web App Controller */
(function () {
  "use strict";

  const E = window.NurtureEngine;
  const STORAGE_VENUES = "nurture_india_venues_v1";
  const STORAGE_CHECKS = "nurture_india_checks_v1";
  const STORAGE_ACTIVE = "nurture_india_active_v1";

  let state = {
    venues: loadVenues(),
    activeId: null,
    activeTab: "profile",
    isAddingNew: false,
    calendarDays: 14,
    checks: loadChecks(),
    menuItemsByVenue: {},
  };
  state.activeId = localStorage.getItem(STORAGE_ACTIVE) || state.venues[0].id;
  if (!state.venues.some((v) => v.id === state.activeId)) {
    state.activeId = state.venues[0].id;
  }

  function loadVenues() {
    try {
      const raw = localStorage.getItem(STORAGE_VENUES);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length) return parsed;
      }
    } catch (_) {}
    return JSON.parse(JSON.stringify(E.DEFAULT_VENUES));
  }

  function saveVenues() {
    localStorage.setItem(STORAGE_VENUES, JSON.stringify(state.venues));
    localStorage.setItem(STORAGE_ACTIVE, state.activeId);
  }

  function loadChecks() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_CHECKS) || "{}");
    } catch (_) {
      return {};
    }
  }

  function toggleCheck(key, checked) {
    state.checks[key] = checked;
    localStorage.setItem(STORAGE_CHECKS, JSON.stringify(state.checks));
  }

  function activeVenue() {
    return state.venues.find((v) => v.id === state.activeId) || state.venues[0];
  }

  function showToast(msg) {
    const el = document.getElementById("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(el._timer);
    el._timer = setTimeout(() => el.classList.remove("show"), 2400);
  }

  function copyText(text, label) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => showToast(`Copied ${label || "to clipboard"}!`));
    } else {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      showToast(`Copied ${label || "to clipboard"}!`);
    }
  }

  function downloadFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime || "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(`Downloaded ${filename}`);
  }

  function openPrintPreview(htmlContent, fallbackFilename) {
    const win = window.open("", "_blank");
    if (win) {
      win.document.open();
      win.document.write(htmlContent);
      win.document.close();
    } else {
      downloadFile(fallbackFilename, htmlContent, "text/html;charset=utf-8");
    }
  }

  function renderVenueBar() {
    const sel = document.getElementById("venueSelect");
    sel.innerHTML = state.venues
      .map((v) => `<option value="${E.escHtml(v.id)}" ${v.id === state.activeId ? "selected" : ""}>${E.escHtml(v.name)} (${E.escHtml(v.location)})</option>`)
      .join("");
    const v = activeVenue();
    document.getElementById("venueQuickMeta").textContent =
      `${v.venueType} • Avg Bill ${E.formatMoney(v.averageCheck, v.currency)} • ${v.copyLanguage}`;
  }

  function renderTabsNav() {
    document.querySelectorAll(".tab-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tab === state.activeTab);
    });
  }

  function render() {
    renderVenueBar();
    renderTabsNav();
    const container = document.getElementById("tabContent");
    const v = activeVenue();
    const pack = E.generateStrategyPack(v, state.calendarDays);

    if (state.isAddingNew || state.activeTab === "profile") {
      container.innerHTML = renderProfileTab(state.isAddingNew ? null : v);
      bindProfileTab();
    } else if (state.activeTab === "strategy") {
      container.innerHTML = renderStrategyTab(v, pack);
      bindStrategyTab();
    } else if (state.activeTab === "calendar") {
      container.innerHTML = renderCalendarTab(v, pack);
      bindCalendarTab(v, pack);
    } else if (state.activeTab === "retention") {
      container.innerHTML = renderRetentionTab(v, pack);
      bindRetentionTab(v, pack);
    } else if (state.activeTab === "expenses") {
      container.innerHTML = renderExpensesTab(v);
      bindExpensesTab(v);
    } else if (state.activeTab === "toolkit") {
      container.innerHTML = renderToolkitTab(v, pack);
      bindToolkitTab(v, pack);
    }
  }

  function renderProfileTab(existing) {
    const isNew = !existing;
    const v = existing || {
      name: "",
      venueType: E.VENUE_TYPES[0],
      location: "",
      targetAudience: "",
      signatureItems: [],
      slowDays: ["Tuesday", "Wednesday"],
      peakDays: ["Friday", "Saturday", "Sunday"],
      averageCheck: 650,
      currency: "₹",
      monthlyBudget: 15000,
      brandVoice: E.BRAND_VOICES[0],
      copyLanguage: E.COPY_LANGUAGES[0],
      usp: "",
      upcomingEvents: "IPL Match Nights, Monsoon Combos, Diwali Gift Hampers",
      whatsappNumber: "",
      upiId: "",
    };

    const dayChips = (name, selected) =>
      E.DAYS.map(
        (d) =>
          `<label class="day-chip"><input type="checkbox" name="${name}" value="${d}" ${selected.includes(d) ? "checked" : ""}/> ${d.slice(0, 3)}</label>`
      ).join("");

    return `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:10px;">
          <div>
            <h2 style="margin:0;">${isNew ? "➕ Onboard Your Indian Restaurant, Cafe, Bakery or Homestay" : `🏪 Edit Venue Profile — ${E.escHtml(v.name)}`}</h2>
            <p style="margin:4px 0 0;color:var(--muted);font-size:0.9rem;">All edits update your 30-Day Strategy, Hinglish/English Calendar, WhatsApp Campaigns &amp; Free Printables instantly — saved privately on your device.</p>
          </div>
          ${!isNew ? `<button id="goStrategyBtn" class="btn btn-primary">🚀 View Generated Strategy &amp; Playbook →</button>` : `<button id="cancelNewBtn" class="btn">Cancel</button>`}
        </div>

        <form id="venueForm">
          <div class="grid-3">
            <div class="field">
              <label>Business Name *</label>
              <input type="text" id="f_name" required value="${E.escHtml(v.name)}" placeholder="e.g. Chai &amp; Chaat Junction"/>
            </div>
            <div class="field">
              <label>Venue Type</label>
              <select id="f_type">${E.VENUE_TYPES.map((t) => `<option ${t === v.venueType ? "selected" : ""}>${E.escHtml(t)}</option>`).join("")}</select>
            </div>
            <div class="field">
              <label>Copy Style (Instagram &amp; WhatsApp)</label>
              <select id="f_lang">${E.COPY_LANGUAGES.map((l) => `<option ${l === v.copyLanguage ? "selected" : ""}>${E.escHtml(l)}</option>`).join("")}</select>
            </div>
          </div>

          <div class="grid-2">
            <div class="field">
              <label>Indian City &amp; Locality *</label>
              <input type="text" id="f_loc" required value="${E.escHtml(v.location)}" placeholder="e.g. Pune - Koregaon Park / Hyderabad - Jubilee Hills"/>
            </div>
            <div class="field">
              <label>Target Guests *</label>
              <input type="text" id="f_aud" required value="${E.escHtml(v.targetAudience)}" placeholder="e.g. Local families, IT professionals, college crowd"/>
            </div>
          </div>

          <div class="field">
            <label>High-Margin Signature Items / Thalis / Room Packages (one per line)</label>
            <textarea id="f_items" rows="3" placeholder="Hyderabadi Dum Biryani\nFilter Kaapi Cold Brew\nHeritage Suite Package">${E.escHtml((v.signatureItems || []).join("\n"))}</textarea>
          </div>

          <div class="grid-2">
            <div class="field">
              <label>Slowest Days to Fill</label>
              <div class="day-picker">${dayChips("slowDays", v.slowDays || [])}</div>
            </div>
            <div class="field">
              <label>Peak Days</label>
              <div class="day-picker">${dayChips("peakDays", v.peakDays || [])}</div>
            </div>
          </div>

          <div class="grid-3">
            <div class="field">
              <label>Currency</label>
              <input type="text" id="f_cur" value="${E.escHtml(v.currency || "₹")}"/>
            </div>
            <div class="field">
              <label>Average Bill / Room ADR</label>
              <input type="number" id="f_avg" min="1" step="10" value="${v.averageCheck || 650}"/>
            </div>
            <div class="field">
              <label>Monthly Marketing Budget (₹0 is totally fine!)</label>
              <input type="number" id="f_budget" min="0" step="500" value="${v.monthlyBudget || 0}"/>
            </div>
          </div>

          <div class="grid-2">
            <div class="field">
              <label>WhatsApp Business Number (+91, optional)</label>
              <input type="text" id="f_wa" value="${E.escHtml(v.whatsappNumber || "")}" placeholder="e.g. +919848012345"/>
            </div>
            <div class="field">
              <label>Direct UPI ID (0% MDR Fee, optional)</label>
              <input type="text" id="f_upi" value="${E.escHtml(v.upiId || "")}" placeholder="e.g. yourcafe@okaxis"/>
            </div>
          </div>

          <div class="grid-2">
            <div class="field">
              <label>Unique Vibe / Selling Point (USP)</label>
              <input type="text" id="f_usp" value="${E.escHtml(v.usp || "")}" placeholder="Fresh ingredients, courtyard seating, zero artificial colours..."/>
            </div>
            <div class="field">
              <label>Upcoming Indian Festivals / IPL / Menu Launches</label>
              <input type="text" id="f_events" value="${E.escHtml(v.upcomingEvents || "")}" placeholder="IPL Match Nights, Monsoon Combos, Diwali Gift Hampers"/>
            </div>
          </div>

          <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:8px;">
            <button type="submit" class="btn btn-primary">${isNew ? "✅ Create Venue &amp; Generate Strategy" : "💾 Save Changes &amp; Refresh Strategy"}</button>
            ${!isNew && state.venues.length > 1 ? `<button type="button" id="deleteVenueBtn" class="btn" style="color:var(--danger);">🗑️ Remove This Venue</button>` : ""}
          </div>
        </form>
      </div>
    `;
  }

  function bindProfileTab() {
    const goBtn = document.getElementById("goStrategyBtn");
    if (goBtn) goBtn.onclick = () => { state.activeTab = "strategy"; render(); };

    const cancelBtn = document.getElementById("cancelNewBtn");
    if (cancelBtn) cancelBtn.onclick = () => { state.isAddingNew = false; render(); };

    const delBtn = document.getElementById("deleteVenueBtn");
    if (delBtn) {
      delBtn.onclick = () => {
        state.venues = state.venues.filter((x) => x.id !== state.activeId);
        state.activeId = state.venues[0].id;
        saveVenues();
        showToast("Venue removed.");
        render();
      };
    }

    document.getElementById("venueForm").onsubmit = (ev) => {
      ev.preventDefault();
      const slow = Array.from(document.querySelectorAll('input[name="slowDays"]:checked')).map((el) => el.value);
      const peak = Array.from(document.querySelectorAll('input[name="peakDays"]:checked')).map((el) => el.value);
      const items = document.getElementById("f_items").value.split("\n").map((s) => s.trim()).filter(Boolean);
      const payload = {
        id: state.isAddingNew ? "venue-" + Date.now() : state.activeId,
        name: document.getElementById("f_name").value.trim(),
        venueType: document.getElementById("f_type").value,
        copyLanguage: document.getElementById("f_lang").value,
        location: document.getElementById("f_loc").value.trim(),
        targetAudience: document.getElementById("f_aud").value.trim(),
        signatureItems: items.length ? items : ["House Signature Special"],
        slowDays: slow.length ? slow : ["Tuesday", "Wednesday"],
        peakDays: peak.length ? peak : ["Friday", "Saturday", "Sunday"],
        currency: document.getElementById("f_cur").value.trim() || "₹",
        averageCheck: Number(document.getElementById("f_avg").value) || 650,
        monthlyBudget: Number(document.getElementById("f_budget").value) || 0,
        whatsappNumber: document.getElementById("f_wa").value.trim(),
        upiId: document.getElementById("f_upi").value.trim(),
        usp: document.getElementById("f_usp").value.trim(),
        upcomingEvents: document.getElementById("f_events").value.trim(),
        brandVoice: E.BRAND_VOICES[0],
      };
      if (state.isAddingNew) {
        state.venues.push(payload);
        state.activeId = payload.id;
        state.isAddingNew = false;
      } else {
        const idx = state.venues.findIndex((x) => x.id === state.activeId);
        state.venues[idx] = payload;
      }
      saveVenues();
      state.activeTab = "strategy";
      showToast(`Strategy generated for ${payload.name}!`);
      render();
    };
  }

  function renderStrategyTab(v, pack) {
    const d = pack.diagnostic;
    const s = pack.strategy;
    return `
      <div class="card">
        <h2>📈 Executive Diagnostic — ${E.escHtml(v.name)}</h2>
        <div class="callout info"><strong>Positioning Statement:</strong> ${E.escHtml(d.positioning)}</div>
        <p>${E.escHtml(d.executiveSummary)}</p>

        <div class="grid-3">
          <div class="metric-box">
            <h4 style="margin:0 0 8px;">✅ Core Strengths</h4>
            <ul style="margin:0;padding-left:18px;font-size:0.88rem;">${d.strengths.map((x) => `<li>${E.escHtml(x)}</li>`).join("")}</ul>
          </div>
          <div class="metric-box">
            <h4 style="margin:0 0 8px;">⚠️ Growth Leaks</h4>
            <ul style="margin:0;padding-left:18px;font-size:0.88rem;">${d.growthLeaks.map((x) => `<li>${E.escHtml(x)}</li>`).join("")}</ul>
          </div>
          <div class="metric-box">
            <h4 style="margin:0 0 8px;">⚡ 48-Hour Quick Wins</h4>
            <ul style="margin:0;padding-left:18px;font-size:0.88rem;">${d.quickWins48h.map((x) => `<li>${E.escHtml(x)}</li>`).join("")}</ul>
          </div>
        </div>
      </div>

      <div class="grid-2">
        <div class="card">
          <h3>🎯 30-Day KPI Targets</h3>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Metric</th><th>30-Day Target</th><th>How to Track</th></tr></thead>
              <tbody>
                ${d.kpis.map((k) => `<tr><td><strong>${E.escHtml(k.metric)}</strong></td><td>${E.escHtml(k.target)}</td><td>${E.escHtml(k.track)}</td></tr>`).join("")}
              </tbody>
            </table>
          </div>
        </div>
        <div class="card">
          <h3>💰 Suggested Channel Focus (%)</h3>
          ${d.budgetAllocation
            .map(
              (b) => `
            <div class="bar-row">
              <div class="bar-label"><span>${E.escHtml(b.label)}</span><span>${b.pct}%</span></div>
              <div class="bar-track"><div class="bar-fill" style="width:${b.pct}%;"></div></div>
            </div>`
            )
            .join("")}
        </div>
      </div>

      <div class="card">
        <h2>🗺️ 30-Day Growth Roadmap</h2>
        <div class="callout success"><strong>North Star Goal:</strong> ${E.escHtml(s.northStar)}</div>
        <p><strong>Estimated Monthly Impact:</strong> ${E.escHtml(s.estimatedImpact)}</p>

        <details open>
          <summary>🛟 Slow-Day Recovery Playbook</summary>
          <ul style="margin:0;padding-left:20px;">${s.slowDayPlaybook.map((t) => `<li>${E.escHtml(t)}</li>`).join("")}</ul>
        </details>

        ${s.weeks
          .map(
            (w) => `
          <details ${w.week === 1 ? "open" : ""}>
            <summary>Week ${w.week}: ${E.escHtml(w.theme)}</summary>
            <p><strong>Objective:</strong> ${E.escHtml(w.objective)}</p>
            <div class="grid-3" style="margin-bottom:10px;">
              <div class="metric-box"><div class="metric-label">🎁 Signature Promo</div><div style="font-size:0.88rem;margin-top:4px;">${E.escHtml(w.promo)}</div></div>
              <div class="metric-box"><div class="metric-label">📉 Slow-Day Tactic</div><div style="font-size:0.88rem;margin-top:4px;">${E.escHtml(w.slowTactic)}</div></div>
              <div class="metric-box"><div class="metric-label">⬆️ Upsell / Combo</div><div style="font-size:0.88rem;margin-top:4px;">${E.escHtml(w.upsell)}</div></div>
            </div>
            <strong>Owner Action Checklist (saved on your device):</strong>
            ${w.checklist
              .map((task, idx) => {
                const k = `wk_${v.id}_${w.week}_${idx}`;
                return `<label class="check-item"><input type="checkbox" class="persist-chk" data-key="${k}" ${state.checks[k] ? "checked" : ""}/> <span>${E.escHtml(task)}</span></label>`;
              })
              .join("")}
          </details>`
          )
          .join("")}
      </div>
    `;
  }

  function bindStrategyTab() {
    document.querySelectorAll(".persist-chk").forEach((el) => {
      el.onchange = () => toggleCheck(el.dataset.key, el.checked);
    });
  }

  function renderCalendarTab(v, pack) {
    return `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
          <div>
            <h2 style="margin:0;">📅 Social Media &amp; Promo Calendar (${E.escHtml(v.copyLanguage)})</h2>
            <p style="margin:4px 0 0;color:var(--muted);font-size:0.9rem;">${pack.calendar.posts.length} ready-to-post Reels, Carousels &amp; WhatsApp Status ideas — engineered to take under 90 minutes/week on a phone.</p>
          </div>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            <select id="calDaysSelect" style="width:auto;">
              <option value="7" ${state.calendarDays === 7 ? "selected" : ""}>7-Day Sprint</option>
              <option value="14" ${state.calendarDays === 14 ? "selected" : ""}>14-Day Plan</option>
              <option value="30" ${state.calendarDays === 30 ? "selected" : ""}>30-Day Full Month</option>
            </select>
            <button id="exportCsvBtn" class="btn btn-primary btn-sm">⬇️ Export CSV (Excel / Sheets)</button>
          </div>
        </div>
      </div>

      ${pack.calendar.posts
        .map(
          (p, idx) => `
        <details ${idx < 3 ? "open" : ""}>
          <summary>Day ${p.dayOffset} (${p.dayOfWeek}) • ${E.escHtml(p.platform)} • ${E.escHtml(p.format)} — ${E.escHtml(p.pillar)}</summary>
          <div style="margin-bottom:8px;">
            <span class="pill">⏰ ${E.escHtml(p.time)}</span>
            <span class="pill">🏷️ ${E.escHtml(p.promo)}</span>
            <span class="pill">Week ${p.weekNumber}</span>
          </div>
          <p><strong>🎣 Hook:</strong> ${E.escHtml(p.hook)}</p>
          <p><strong>🎬 Smartphone Shot Direction:</strong> ${E.escHtml(p.visual)}</p>
          <div class="copy-box">${E.escHtml(p.caption)}\n\n${E.escHtml(p.hashtags.join(" "))}</div>
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
            <span style="font-size:0.86rem;color:var(--muted);"><strong>👉 CTA:</strong> ${E.escHtml(p.cta)}</span>
            <button class="btn btn-sm copy-post-btn" data-idx="${idx}">📋 Copy Caption &amp; Hashtags</button>
          </div>
        </details>`
        )
        .join("")}
    `;
  }

  function bindCalendarTab(v, pack) {
    document.getElementById("calDaysSelect").onchange = (ev) => {
      state.calendarDays = Number(ev.target.value);
      render();
    };
    document.getElementById("exportCsvBtn").onclick = () => {
      const csv = E.renderCalendarCsv(pack.calendar.posts);
      downloadFile(`${v.name.toLowerCase().replace(/\s+/g, "_")}_calendar.csv`, csv, "text/csv;charset=utf-8");
    };
    document.querySelectorAll(".copy-post-btn").forEach((btn) => {
      btn.onclick = () => {
        const p = pack.calendar.posts[Number(btn.dataset.idx)];
        copyText(`${p.caption}\n\n${p.hashtags.join(" ")}`, `Day ${p.dayOffset} caption`);
      };
    });
  }

  function renderRetentionTab(v, pack) {
    const r = pack.retention;
    return `
      <div class="card">
        <h2>💬 WhatsApp (+91) &amp; Guest Retention Suite</h2>
        <p>${E.escHtml(r.philosophy)}</p>
        <details open>
          <summary>📋 How to Grow Your Free WhatsApp VIP List Every Shift</summary>
          <ul style="margin:0;padding-left:20px;">${r.listTactics.map((t) => `<li>${E.escHtml(t)}</li>`).join("")}</ul>
        </details>
      </div>

      ${r.campaigns
        .map(
          (c, idx) => `
        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:8px;">
            <div>
              <span class="pill">${E.escHtml(c.channel)}</span>
              <span class="pill">${E.escHtml(c.trigger)}</span>
              <h3 style="margin:6px 0 4px;">${E.escHtml(c.name)}</h3>
              <div style="font-size:0.84rem;color:var(--muted);">⏰ ${E.escHtml(c.timing)} • 💰 Est. Lift: <strong>${E.escHtml(c.lift)}</strong></div>
            </div>
          </div>
          <div class="copy-box">${E.escHtml(c.body)}</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button class="btn btn-sm copy-ret-btn" data-idx="${idx}">📋 Copy Message</button>
            <a class="btn btn-success btn-sm" target="_blank" rel="noopener" href="${E.escHtml(E.buildWhatsAppLink("", c.body))}">📲 Open Ready-to-Send in WhatsApp</a>
          </div>
        </div>`
        )
        .join("")}
    `;
  }

  function bindRetentionTab(v, pack) {
    document.querySelectorAll(".copy-ret-btn").forEach((btn) => {
      btn.onclick = () => {
        const c = pack.retention.campaigns[Number(btn.dataset.idx)];
        copyText(c.body, c.name);
      };
    });
  }

  function getMenuItemsFor(v) {
    if (!state.menuItemsByVenue[v.id]) {
      const sig = v.signatureItems || ["Signature Main", "House Drink", "Classic Favourite"];
      const avg = Number(v.averageCheck) || 650;
      state.menuItemsByVenue[v.id] = [
        { name: sig[0], price: avg, cost: Math.round(avg * 0.28), sold: 45 },
        { name: sig[1] || "High-Margin Signature Pairing", price: Math.round(avg * 0.55), cost: Math.round(avg * 0.12), sold: 16 },
        { name: sig[2] || "Crowd Classic", price: Math.round(avg * 0.85), cost: Math.round(avg * 0.44), sold: 65 },
        { name: "Slow Legacy Item", price: Math.round(avg * 0.7), cost: Math.round(avg * 0.38), sold: 9 },
      ];
    }
    return state.menuItemsByVenue[v.id];
  }

  function renderExpensesTab(v) {
    const isStay = E.venueContext(v).isStay;
    const defaultRev = Math.round((Number(v.averageCheck) || 650) * 220);
    const festivals = E.getIndianFestivals(v);
    const adBp = E.getLocalAdBlueprint(v);

    return `
      <div class="card">
        <h2>💰 Beat Swiggy / Zomato / MakeMyTrip Commissions &amp; High-Cost Agencies</h2>
        <p style="margin-bottom:0;color:var(--muted);">Everything below replaces expensive middlemen, ₹50k consultants, ₹20k/mo agencies, and paid SaaS — completely free inside your browser.</p>
      </div>

      <details open>
        <summary>1. 💸 Beat 22%–32% Swiggy / Zomato / MakeMyTrip Commissions (Save Lakhs/Year)</summary>
        <div class="grid-4">
          <div class="field"><label>Monthly App / OTA Sales (${E.escHtml(v.currency)})</label><input type="number" id="ce_rev" value="${defaultRev}" step="5000"/></div>
          <div class="field"><label>Commission (%)</label><input type="number" id="ce_comm" value="${isStay ? 20 : 28}" min="5" max="45"/></div>
          <div class="field"><label>Shift to Direct (%)</label><input type="number" id="ce_conv" value="35" min="5" max="80"/></div>
          <div class="field"><label>Direct Guest Perk Cost (%)</label><input type="number" id="ce_perk" value="5" min="0" max="20"/></div>
        </div>
        <div id="ce_results"></div>
        <div class="grid-2" style="margin-top:10px;">
          <div class="field"><label>Direct WhatsApp + UPI VIP Perk</label><input type="text" id="ce_perk_txt" value="Free Signature Starter / 0% App Markup on Your Next Direct Order!"/></div>
          <div class="field"><label>Your Direct WhatsApp (+91) or Phone</label><input type="text" id="ce_contact" value="${E.escHtml(v.whatsappNumber || v.name + " Direct WhatsApp")}"/></div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button id="printSlipsBtn" class="btn btn-primary">🖨️ Open Printable 4-Up Swiggy/Zomato/OTA Escape Slips (Ctrl+P)</button>
          <button id="dlSlipsBtn" class="btn">⬇️ Download Slips (.html)</button>
        </div>
      </details>

      <details>
        <summary>2. 🇮🇳 Indian Festival, IPL Cricket &amp; Monsoon Promo Playbook</summary>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Occasion</th><th>When to Launch</th><th>High-Margin Promo Idea</th><th>WhatsApp / RWA Hook</th></tr></thead>
            <tbody>
              ${festivals.map((f) => `<tr><td><strong>${E.escHtml(f.occasion)}</strong></td><td>${E.escHtml(f.when)}</td><td>${E.escHtml(f.idea)}</td><td>${E.escHtml(f.hook)}</td></tr>`).join("")}
            </tbody>
          </table>
        </div>
      </details>

      <details>
        <summary>3. 📊 Free Menu / Room Package Profit Engineer (Star / Plowhorse / Puzzle / Dog Matrix)</summary>
        <div id="menuMatrixBox"></div>
        <div class="grid-4" style="margin-top:10px;">
          <div class="field"><label>Add Item Name</label><input type="text" id="m_name" placeholder="e.g. Paneer Tikka"/></div>
          <div class="field"><label>Price (${E.escHtml(v.currency)})</label><input type="number" id="m_price" value="350"/></div>
          <div class="field"><label>Direct Cost (${E.escHtml(v.currency)})</label><input type="number" id="m_cost" value="95"/></div>
          <div class="field"><label>Weekly Sold</label><input type="number" id="m_sold" value="25"/></div>
        </div>
        <button id="addMenuItemBtn" class="btn btn-sm btn-primary">➕ Add Item to Matrix</button>
      </details>

      <details>
        <summary>4. ⭐ Free Google Maps / Zomato Review Reply Studio</summary>
        <div class="grid-2">
          <div class="field"><label>Guest Name (optional)</label><input type="text" id="rv_name" placeholder="e.g. Rahul or Priya"/></div>
          <div class="field"><label>Star Rating (1–5)</label><select id="rv_rating"><option value="5">5 Stars ⭐⭐⭐⭐⭐</option><option value="4">4 Stars ⭐⭐⭐⭐</option><option value="3">3 Stars ⭐⭐⭐</option><option value="2">2 Stars ⭐⭐</option><option value="1">1 Star ⭐</option></select></div>
        </div>
        <div class="field"><label>Paste Guest Review</label><textarea id="rv_text" rows="2" placeholder="Paste any 5-star praise or tough 1-star complaint..."></textarea></div>
        <button id="genReplyBtn" class="btn btn-primary btn-sm">✍️ Draft Warm Owner Reply (Free)</button>
        <div id="rv_output" style="margin-top:10px;"></div>
      </details>

      <details>
        <summary>5. 🎯 Zero-Agency India Meta &amp; Google Local Ads Blueprint (₹0 Retainer)</summary>
        <div class="callout success">${E.escHtml(adBp.plan)}</div>
        <div class="grid-2">
          <div class="metric-box">
            <h4 style="margin:0 0 8px;">📱 Meta (Instagram / Click-to-WhatsApp)</h4>
            ${adBp.meta.map(([k, val]) => `<p style="margin:4px 0;font-size:0.86rem;"><strong>${E.escHtml(k)}:</strong> ${E.escHtml(val)}</p>`).join("")}
          </div>
          <div class="metric-box">
            <h4 style="margin:0 0 8px;">🔍 Google Maps / Local Search</h4>
            ${adBp.google.map(([k, val]) => `<p style="margin:4px 0;font-size:0.86rem;"><strong>${E.escHtml(k)}:</strong> ${E.escHtml(val)}</p>`).join("")}
          </div>
        </div>
        <h4 style="margin:12px 0 6px;">🛡️ Stop-Loss Budget Guardrails (Never Waste Rupees)</h4>
        <ul style="margin:0;padding-left:20px;font-size:0.88rem;">${adBp.guardrails.map((g) => `<li>${E.escHtml(g)}</li>`).join("")}</ul>
      </details>
    `;
  }

  function bindExpensesTab(v) {
    const updateComm = () => {
      const rev = Number(document.getElementById("ce_rev").value) || 0;
      const comm = Number(document.getElementById("ce_comm").value) || 0;
      const conv = Number(document.getElementById("ce_conv").value) || 0;
      const perk = Number(document.getElementById("ce_perk").value) || 0;
      const r = E.calcCommissionSavings(rev, comm, conv, perk, v.currency);
      document.getElementById("ce_results").innerHTML = `
        <div class="grid-3" style="margin:10px 0;">
          <div class="metric-box"><div class="metric-label">Lost to Apps/OTAs Yearly</div><div class="metric-val bad">${E.formatMoney(r.annualLost, v.currency)}</div></div>
          <div class="metric-box"><div class="metric-label">Net Cash Saved / Month</div><div class="metric-val good">${E.formatMoney(r.netMonthly, v.currency)}</div></div>
          <div class="metric-box"><div class="metric-label">Net Cash Saved / Year</div><div class="metric-val good">${E.formatMoney(r.netAnnual, v.currency)}</div></div>
        </div>
        <div class="callout success">${E.escHtml(r.summary)}</div>
      `;
    };
    ["ce_rev", "ce_comm", "ce_conv", "ce_perk"].forEach((id) => {
      document.getElementById(id).oninput = updateComm;
    });
    updateComm();

    const makeSlips = () =>
      E.renderPrintableSlipsHtml(v, document.getElementById("ce_perk_txt").value, document.getElementById("ce_contact").value);
    document.getElementById("printSlipsBtn").onclick = () => openPrintPreview(makeSlips(), "direct_slips.html");
    document.getElementById("dlSlipsBtn").onclick = () => downloadFile(`${v.name.toLowerCase().replace(/\s+/g, "_")}_direct_slips.html`, makeSlips(), "text/html");

    const renderMatrix = () => {
      const items = getMenuItemsFor(v);
      const rep = E.analyzeMenuMatrix(items);
      document.getElementById("menuMatrixBox").innerHTML = `
        <div class="grid-3" style="margin-bottom:10px;">
          <div class="metric-box"><div class="metric-label">Current Weekly Profit</div><div class="metric-val">${E.formatMoney(rep.totalWeekly, v.currency)}</div></div>
          <div class="metric-box"><div class="metric-label">Avg Profit / Unit</div><div class="metric-val">${E.formatMoney(rep.avgCm, v.currency)}</div></div>
          <div class="metric-box"><div class="metric-label">Est. Monthly Profit Upside</div><div class="metric-val good">+${E.formatMoney(rep.monthlyUpside, v.currency)}</div></div>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Item</th><th>Matrix</th><th>Price</th><th>Cost</th><th>Profit/Unit</th><th>Wk Sold</th><th>Action</th><th></th></tr></thead>
            <tbody>
              ${rep.rows
                .map(
                  (r, idx) => `
                <tr>
                  <td><strong>${E.escHtml(r.name)}</strong></td>
                  <td><span class="pill ${r.category.toLowerCase()}">${r.category}</span></td>
                  <td>${E.formatMoney(r.price, v.currency)}</td>
                  <td>${E.formatMoney(r.cost, v.currency)}</td>
                  <td>${E.formatMoney(r.cm, v.currency)} (${r.pct.toFixed(0)}%)</td>
                  <td>${r.sold}</td>
                  <td>${E.escHtml(r.action)}</td>
                  <td><button class="btn btn-sm rm-menu-btn" data-idx="${idx}">✕</button></td>
                </tr>`
                )
                .join("")}
            </tbody>
          </table>
        </div>
      `;
      document.querySelectorAll(".rm-menu-btn").forEach((b) => {
        b.onclick = () => {
          items.splice(Number(b.dataset.idx), 1);
          renderMatrix();
        };
      });
    };
    renderMatrix();

    document.getElementById("addMenuItemBtn").onclick = () => {
      const name = document.getElementById("m_name").value.trim();
      const price = Number(document.getElementById("m_price").value);
      const cost = Number(document.getElementById("m_cost").value) || 0;
      const sold = Number(document.getElementById("m_sold").value) || 0;
      if (!name || price <= 0) {
        showToast("Enter item name and positive price.");
        return;
      }
      getMenuItemsFor(v).push({ name, price, cost, sold });
      document.getElementById("m_name").value = "";
      renderMatrix();
      showToast(`Added ${name} to profit matrix!`);
    };

    document.getElementById("genReplyBtn").onclick = () => {
      const res = E.draftReviewReply(v, document.getElementById("rv_name").value, Number(document.getElementById("rv_rating").value));
      document.getElementById("rv_output").innerHTML = `
        <div style="font-size:0.84rem;color:var(--muted);margin-bottom:4px;"><strong>Tone Strategy:</strong> ${E.escHtml(res.strategy)}</div>
        <div class="copy-box" id="rv_reply_box">${E.escHtml(res.reply)}</div>
        <button id="copyReplyBtn" class="btn btn-sm">📋 Copy Owner Reply</button>
        <div class="callout info" style="margin-top:10px;"><strong>Internal Team Action:</strong> ${E.escHtml(res.teamAction)}</div>
      `;
      document.getElementById("copyReplyBtn").onclick = () => copyText(res.reply, "review reply");
    };
  }

  function renderToolkitTab(v, pack) {
    const firstSlow = (v.slowDays && v.slowDays[0]) || "Tuesday";
    const hero1 = (v.signatureItems && v.signatureItems[0]) || "your order";
    return `
      <div class="card">
        <h2>🌱 ₹0 India Marketing Stack &amp; Owner Academy — ${E.escHtml(v.name)}</h2>
        <div class="callout success"><strong>Estimated Savings:</strong> ₹55,000 – ₹1,85,000 / month saved vs. agencies, SaaS &amp; app commissions</div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Category</th><th>Replaces Paid Tool</th><th>Typical Cost</th><th>100% Free Alternative</th><th>How to Use</th></tr></thead>
            <tbody>
              ${pack.diy.zeroCostStack
                .map((t) => `<tr><td><strong>${E.escHtml(t.category)}</strong></td><td>${E.escHtml(t.replaces)}</td><td>${E.escHtml(t.cost)}</td><td><strong>${E.escHtml(t.free)}</strong></td><td>${E.escHtml(t.how)}</td></tr>`)
                .join("")}
            </tbody>
          </table>
        </div>
      </div>

      <div class="grid-2">
        <div class="card">
          <h3>🧮 1. Free Offer Profit &amp; Margin Calculator</h3>
          <p style="font-size:0.86rem;color:var(--muted);">Test any discount vs. value combo before launching so you never lose cash.</p>
          <div class="grid-2">
            <div class="field"><label>Menu / Room Price (${E.escHtml(v.currency)})</label><input type="number" id="mc_base" value="${v.averageCheck || 650}" step="10"/></div>
            <div class="field"><label>Direct Cost (${E.escHtml(v.currency)})</label><input type="number" id="mc_cost" value="${Math.round((v.averageCheck || 650) * 0.32)}" step="10"/></div>
            <div class="field"><label>Flat Discount (%)</label><input type="number" id="mc_disc" value="25" min="5" max="60"/></div>
            <div class="field"><label>Free Bonus Cost (${E.escHtml(v.currency)})</label><input type="number" id="mc_bonus" value="${Math.round((v.averageCheck || 650) * 0.08)}" step="5"/></div>
          </div>
          <div class="field"><label>Extra Slow-Day Orders / Week</label><input type="number" id="mc_extra" value="15" min="1"/></div>
          <div id="mc_results"></div>
        </div>

        <div class="card">
          <h3>📲 2. Free WhatsApp (+91) + 0% UPI Link &amp; Standee Builder</h3>
          <div class="field"><label>WhatsApp Business Number (10-digit or +91)</label><input type="text" id="tk_wa" value="${E.escHtml(v.whatsappNumber || "")}" placeholder="e.g. 9848012345"/></div>
          <div class="field"><label>Pre-filled VIP Message</label><input type="text" id="tk_msg" value="Namaste ${E.escHtml(v.name)}! Please add me to your Locals VIP Club for ${E.escHtml(firstSlow)} perks."/></div>
          <div class="field"><label>UPI ID (0% MDR Fee — GPay/PhonePe/Paytm)</label><input type="text" id="tk_upi" value="${E.escHtml(v.upiId || "")}" placeholder="e.g. spiceroute@okaxis"/></div>
          <div id="tk_links"></div>
          <div class="grid-2" style="margin-top:8px;">
            <div class="field"><label>Standee Headline</label><input type="text" id="tk_hl" value="Join Our Locals VIP Club — Unlock ${E.escHtml(firstSlow)} Perks!"/></div>
            <div class="field"><label>Promo Code</label><input type="text" id="tk_code" value="LOCALS"/></div>
          </div>
          <div class="field"><label>Offer Details</label><input type="text" id="tk_off" value="Enjoy a complimentary signature upgrade with ${E.escHtml(hero1)} every ${E.escHtml((v.slowDays || []).join(" & "))}."/></div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button id="printStandeeBtn" class="btn btn-primary btn-sm">🖨️ Print A5 Counter Standee (Ctrl+P)</button>
            <button id="dlStandeeBtn" class="btn btn-sm">⬇️ Download Standee (.html)</button>
          </div>
        </div>
      </div>

      <div class="card">
        <h3>🎓 Owner Growth Academy (5-Minute Skills — Learn &amp; Own Your Marketing Forever)</h3>
        ${pack.diy.microLessons
          .map((l, idx) => {
            const k = `les_${v.id}_${l.id}`;
            return `
            <details ${idx === 0 ? "open" : ""}>
              <summary>Lesson ${idx + 1}: ${E.escHtml(l.title)} • ${E.escHtml(l.skill)} (${l.mins} min)</summary>
              <p><strong>Why It Matters:</strong> ${E.escHtml(l.why)}</p>
              <ol style="padding-left:20px;">${l.steps.map((st) => `<li>${E.escHtml(st)}</li>`).join("")}</ol>
              <div class="callout success"><strong>Today's 5-Minute Practice:</strong> ${E.escHtml(l.exercise)}</div>
              <label class="check-item"><input type="checkbox" class="lesson-chk" data-key="${k}" ${state.checks[k] ? "checked" : ""}/> <strong>I mastered &amp; applied this skill!</strong></label>
            </details>`;
          })
          .join("")}
      </div>
    `;
  }

  function bindToolkitTab(v) {
    const updateMargin = () => {
      const r = E.calcPromoMargin(
        Number(document.getElementById("mc_base").value) || 1,
        Number(document.getElementById("mc_cost").value) || 0,
        Number(document.getElementById("mc_disc").value) || 0,
        Number(document.getElementById("mc_bonus").value) || 0,
        Number(document.getElementById("mc_extra").value) || 1
      );
      document.getElementById("mc_results").innerHTML = `
        <div class="grid-3" style="margin:8px 0;">
          <div class="metric-box"><div class="metric-label">Normal Profit</div><div class="metric-val">${E.formatMoney(r.normalProfit, v.currency)}</div><div style="font-size:0.78rem;color:var(--muted);">${r.normalPct.toFixed(0)}% margin</div></div>
          <div class="metric-box"><div class="metric-label">Discount Profit</div><div class="metric-val ${r.discProfit <= 0 ? "bad" : ""}">${E.formatMoney(r.discProfit, v.currency)}</div><div style="font-size:0.78rem;color:var(--muted);">${r.discMarginPct.toFixed(0)}% margin</div></div>
          <div class="metric-box"><div class="metric-label">Combo Profit</div><div class="metric-val good">${E.formatMoney(r.bundleProfit, v.currency)}</div><div style="font-size:0.78rem;color:var(--muted);">${r.bundlePct.toFixed(0)}% margin</div></div>
        </div>
        <div class="callout info"><strong>Advice:</strong> ${E.escHtml(r.advice)} (Est. monthly combo profit lift: <strong>${E.formatMoney(r.monthlyLift, v.currency)}</strong>)</div>
      `;
    };
    ["mc_base", "mc_cost", "mc_disc", "mc_bonus", "mc_extra"].forEach((id) => {
      document.getElementById(id).oninput = updateMargin;
    });
    updateMargin();

    const updateLinks = () => {
      const waUrl = E.buildWhatsAppLink(document.getElementById("tk_wa").value, document.getElementById("tk_msg").value);
      const upiVal = document.getElementById("tk_upi").value.trim();
      const upiUrl = upiVal ? E.buildUpiLink(upiVal, v.name, null, `Direct Order - ${v.name}`) : "";
      document.getElementById("tk_links").innerHTML = `
        <div class="copy-box" style="font-size:0.78rem;">${E.escHtml(waUrl)}</div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px;">
          <button type="button" id="cpWaBtn" class="btn btn-sm">📋 Copy WhatsApp Link</button>
          <a class="btn btn-success btn-sm" target="_blank" rel="noopener" href="${E.escHtml(waUrl)}">📲 Test WhatsApp Link</a>
        </div>
        ${upiUrl ? `<div class="copy-box" style="font-size:0.78rem;">${E.escHtml(upiUrl)}</div><button type="button" id="cpUpiBtn" class="btn btn-sm" style="margin-bottom:8px;">📋 Copy 0%-Fee UPI Link</button>` : ""}
      `;
      document.getElementById("cpWaBtn").onclick = () => copyText(waUrl, "WhatsApp link");
      const cpUpi = document.getElementById("cpUpiBtn");
      if (cpUpi) cpUpi.onclick = () => copyText(upiUrl, "UPI link");
    };
    ["tk_wa", "tk_msg", "tk_upi"].forEach((id) => {
      document.getElementById(id).oninput = updateLinks;
    });
    updateLinks();

    const makeStandee = () =>
      E.renderPrintableStandeeHtml(
        v,
        document.getElementById("tk_hl").value,
        document.getElementById("tk_off").value,
        document.getElementById("tk_code").value,
        E.buildWhatsAppLink(document.getElementById("tk_wa").value, document.getElementById("tk_msg").value),
        document.getElementById("tk_upi").value.trim()
      );
    document.getElementById("printStandeeBtn").onclick = () => openPrintPreview(makeStandee(), "standee.html");
    document.getElementById("dlStandeeBtn").onclick = () => downloadFile(`${v.name.toLowerCase().replace(/\s+/g, "_")}_standee.html`, makeStandee(), "text/html");

    document.querySelectorAll(".lesson-chk").forEach((el) => {
      el.onchange = () => {
        toggleCheck(el.dataset.key, el.checked);
        showToast(el.checked ? "Skill completed! 🎉" : "Updated skill progress.");
      };
    });
  }

  // Global bindings
  document.getElementById("venueSelect").onchange = (ev) => {
    state.activeId = ev.target.value;
    state.isAddingNew = false;
    saveVenues();
    render();
  };
  document.getElementById("addVenueBtn").onclick = () => {
    state.isAddingNew = true;
    state.activeTab = "profile";
    render();
  };
  document.getElementById("downloadPlaybookBtn").onclick = () => {
    const v = activeVenue();
    const pack = E.generateStrategyPack(v, state.calendarDays);
    const md = E.renderPlaybookMarkdown(v, pack);
    downloadFile(`${v.name.toLowerCase().replace(/\s+/g, "_")}_NURTURE_playbook.md`, md, "text/markdown;charset=utf-8");
  };
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.onclick = () => {
      state.isAddingNew = false;
      state.activeTab = btn.dataset.tab;
      render();
    };
  });

  render();
})();
