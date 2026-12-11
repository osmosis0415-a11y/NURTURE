/* NURTURE — Editorial SaaS Controller (Zero Sign-In, Private Local Storage) */
(function () {
  "use strict";

  const E = window.NurtureEngine;
  const STORAGE_VENUES = "nurture_india_venues_v1";
  const STORAGE_CHECKS = "nurture_india_checks_v1";
  const STORAGE_ACTIVE = "nurture_india_active_v1";

  const state = {
    venues: loadVenues(),
    activeId: null,
    activeTab: "strategy",
    activeWeek: 1,
    activeLessonIdx: 0,
    expensesSub: "commission",
    toolkitSub: "stack",
    isAddingNew: false,
    calendarDays: 14,
    calendarPlatform: "all",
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
    el._timer = setTimeout(() => el.classList.remove("show"), 2200);
  }

  function copyText(text, label) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => showToast(`Copied ${label || "to clipboard"}`));
    } else {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      showToast(`Copied ${label || "to clipboard"}`);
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

  function renderChrome() {
    const sel = document.getElementById("venueSelect");
    sel.innerHTML = state.venues
      .map(
        (v) =>
          `<option value="${E.escHtml(v.id)}" ${v.id === state.activeId ? "selected" : ""}>${E.escHtml(v.name)} — ${E.escHtml(v.location)}</option>`
      )
      .join("");

    const v = activeVenue();
    document.getElementById("venueQuickMeta").innerHTML = `
      <strong>${E.escHtml(v.name)}</strong><br/>
      ${E.escHtml(v.venueType)}<br/>
      Avg bill ${E.formatMoney(v.averageCheck, v.currency)} · ${(v.slowDays || []).map((d) => d.slice(0, 3)).join(", ")} slow
    `;

    document.querySelectorAll(".nav-item").forEach((btn) => {
      const currentTab = state.isAddingNew ? "profile" : state.activeTab;
      btn.classList.toggle("active", btn.dataset.tab === currentTab);
    });
  }

  function render() {
    renderChrome();
    const container = document.getElementById("tabContent");
    const v = activeVenue();
    const pack = E.generateStrategyPack(v, state.calendarDays);

    if (state.isAddingNew || state.activeTab === "profile") {
      container.innerHTML = renderProfileView(state.isAddingNew ? null : v);
      bindProfileView();
    } else if (state.activeTab === "strategy") {
      container.innerHTML = renderStrategyView(v, pack);
      bindStrategyView();
    } else if (state.activeTab === "calendar") {
      container.innerHTML = renderCalendarView(v, pack);
      bindCalendarView(v, pack);
    } else if (state.activeTab === "retention") {
      container.innerHTML = renderRetentionView(v, pack);
      bindRetentionView(v, pack);
    } else if (state.activeTab === "expenses") {
      container.innerHTML = renderExpensesView(v);
      bindExpensesView(v);
    } else if (state.activeTab === "pos" || state.activeTab === "customers") {
      const helpers = {
        toast: showToast,
        download: downloadFile,
        saveVenues,
        goTab: (tab, sub) => {
          state.activeTab = tab;
          if (tab === "expenses" && sub) state.expensesSub = sub;
          render();
          window.scrollTo(0, 0);
        },
      };
      if (state.activeTab === "pos") window.NurturePOS.renderBilling(container, v, helpers);
      else window.NurturePOS.renderCustomers(container, v, helpers);
    } else if (state.activeTab === "menu") {
      container.innerHTML = renderMenuView(v);
      bindMenuView(v);
    } else if (state.activeTab === "toolkit") {
      container.innerHTML = renderToolkitView(v, pack);
      bindToolkitView(v);
    }
  }

  /* ----------------------------------------------------------------------- */
  /* 1. Diagnostic & 30-Day Strategy View                                    */
  /* ----------------------------------------------------------------------- */
  function renderStrategyView(v, pack) {
    const d = pack.diagnostic;
    const s = pack.strategy;
    const ctx = E.venueContext(v);
    const slowDays = v.slowDays && v.slowDays.length ? v.slowDays : ["Tuesday", "Wednesday"];
    const estMonthlyLift = ctx.extraPerDay * slowDays.length * 4 * (Number(v.averageCheck) || 650);

    return `
      <div class="page-header">
        <div>
          <div class="page-kicker">${E.escHtml(v.venueType)} · ${E.escHtml(v.location)}</div>
          <h1 class="page-title">${E.escHtml(v.name)}</h1>
          <p class="page-subtitle">Diagnostic assessment, slow-day recovery playbook, and a four-week execution roadmap tailored to your margins and guest mix.</p>
        </div>
        <div class="page-actions">
          <button id="editProfileShortcut" class="btn btn-sm" type="button">Edit venue</button>
          <button id="goExpensesShortcut" class="btn btn-dark btn-sm" type="button">Commission calculator</button>
        </div>
      </div>

      <div class="stat-strip cols-4">
        <div class="stat-cell">
          <div class="stat-label">Slow Days Targeted</div>
          <div class="stat-value">${E.escHtml(slowDays.map((x) => x.slice(0, 3)).join(", "))}</div>
          <div class="stat-meta">Peak: ${(v.peakDays || []).map((x) => x.slice(0, 3)).join(", ")}</div>
        </div>
        <div class="stat-cell">
          <div class="stat-label">Current Avg Bill / ADR</div>
          <div class="stat-value">${E.formatMoney(v.averageCheck, v.currency)}</div>
          <div class="stat-meta">Target: ${E.formatMoney(v.averageCheck * 1.12, v.currency)} (+12%)</div>
        </div>
        <div class="stat-cell">
          <div class="stat-label">Est. Monthly Lift</div>
          <div class="stat-value positive">+${E.formatMoney(estMonthlyLift, v.currency)}</div>
          <div class="stat-meta">+${ctx.extraPerDay} ${E.escHtml(ctx.unit)} per slow day</div>
        </div>
        <div class="stat-cell">
          <div class="stat-label">Copy Style</div>
          <div class="stat-value" style="font-size:17px;margin-top:8px;">${E.escHtml(v.copyLanguage.split("(")[0].trim())}</div>
          <div class="stat-meta">Zero paid software required</div>
        </div>
      </div>

      <div class="note-bar">
        <strong>Positioning:</strong> ${E.escHtml(d.positioning)}
      </div>

      <div class="panel">
        <div class="panel-header">
          <div>
            <h2 class="panel-title">Executive Assessment</h2>
            <p class="panel-desc">${E.escHtml(d.executiveSummary)}</p>
          </div>
        </div>
        <div class="grid-3">
          <div>
            <div class="stat-label" style="margin-bottom:8px;">Strengths</div>
            <ul class="clean-list">${d.strengths.map((x) => `<li>${E.escHtml(x)}</li>`).join("")}</ul>
          </div>
          <div>
            <div class="stat-label" style="margin-bottom:8px;">Revenue Leaks</div>
            <ul class="clean-list">${d.growthLeaks.map((x) => `<li>${E.escHtml(x)}</li>`).join("")}</ul>
          </div>
          <div>
            <div class="stat-label" style="margin-bottom:8px;">48-Hour Quick Wins</div>
            <ul class="clean-list">${d.quickWins48h.map((x) => `<li>${E.escHtml(x)}</li>`).join("")}</ul>
          </div>
        </div>
      </div>

      <div class="grid-2">
        <div class="panel">
          <div class="panel-header"><h2 class="panel-title">30-Day KPI Targets</h2></div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Metric</th><th>Target</th><th>Tracking Method</th></tr></thead>
              <tbody>
                ${d.kpis.map((k) => `<tr><td><strong>${E.escHtml(k.metric)}</strong></td><td>${E.escHtml(k.target)}</td><td>${E.escHtml(k.track)}</td></tr>`).join("")}
              </tbody>
            </table>
          </div>
        </div>

        <div class="panel">
          <div class="panel-header">
            <div>
              <h2 class="panel-title">Effort &amp; Budget Allocation</h2>
              <p class="panel-desc">Monthly budget: ${E.formatMoney(v.monthlyBudget, v.currency)}</p>
            </div>
          </div>
          ${d.budgetAllocation
            .map(
              (b) => `
            <div class="bar-row">
              <div class="bar-meta"><span>${E.escHtml(b.label)}</span><strong>${b.pct}%</strong></div>
              <div class="bar-track"><div class="bar-fill" style="width:${b.pct}%;"></div></div>
            </div>`
            )
            .join("")}
          <div style="margin-top:16px;padding-top:14px;border-top:1px solid var(--border);">
            <div class="stat-label" style="margin-bottom:6px;">Slow-Day Recovery Playbook</div>
            <ul class="clean-list">${s.slowDayPlaybook.map((t) => `<li>${E.escHtml(t)}</li>`).join("")}</ul>
          </div>
        </div>
      </div>

      <div class="panel">
        <div class="panel-header">
          <div>
            <h2 class="panel-title">Four-Week Execution Roadmap</h2>
            <p class="panel-desc">${E.escHtml(s.northStar)}</p>
          </div>
        </div>
        <div class="subnav" style="margin-bottom:14px;">
          ${s.weeks
            .map(
              (wk) =>
                `<button class="subnav-btn week-sub-btn ${state.activeWeek === wk.week ? "active" : ""}" data-week="${wk.week}" type="button">Week ${wk.week}</button>`
            )
            .join("")}
        </div>
        ${(() => {
          const w = s.weeks.find((x) => x.week === state.activeWeek) || s.weeks[0];
          const doneCount = w.checklist.filter((_, idx) => state.checks[`wk_${v.id}_${w.week}_${idx}`]).length;
          return `
            <div class="segment-panel">
              <div class="segment-panel-head">
                <h3 class="segment-panel-title">Week ${w.week} — ${E.escHtml(w.theme)}</h3>
                <span class="progress-pill">${doneCount} of ${w.checklist.length} tasks completed</span>
              </div>
              <p style="margin:0 0 14px;color:var(--ink-secondary);"><strong>Objective:</strong> ${E.escHtml(w.objective)}</p>
              <div class="grid-3" style="margin-bottom:16px;">
                <div class="kv-row" style="border:1px solid var(--border);padding:10px 12px;border-radius:6px;">
                  <div class="kv-key">Signature Promo</div>
                  <div>${E.escHtml(w.promo)}</div>
                </div>
                <div class="kv-row" style="border:1px solid var(--border);padding:10px 12px;border-radius:6px;">
                  <div class="kv-key">Slow-Day Tactic</div>
                  <div>${E.escHtml(w.slowTactic)}</div>
                </div>
                <div class="kv-row" style="border:1px solid var(--border);padding:10px 12px;border-radius:6px;">
                  <div class="kv-key">Upsell / Combo</div>
                  <div>${E.escHtml(w.upsell)}</div>
                </div>
              </div>
              <div class="stat-label" style="margin-bottom:6px;">Owner Checklist (saved locally)</div>
              ${w.checklist
                .map((task, idx) => {
                  const k = `wk_${v.id}_${w.week}_${idx}`;
                  return `<label class="check-row"><input type="checkbox" class="persist-chk" data-key="${k}" ${state.checks[k] ? "checked" : ""}/><span>${E.escHtml(task)}</span></label>`;
                })
                .join("")}
            </div>
          `;
        })()}
      </div>
    `;
  }

  function bindStrategyView() {
    document.getElementById("editProfileShortcut").onclick = () => {
      state.activeTab = "profile";
      render();
    };
    document.getElementById("goExpensesShortcut").onclick = () => {
      state.activeTab = "expenses";
      state.expensesSub = "commission";
      render();
    };
    document.querySelectorAll(".week-sub-btn").forEach((b) => {
      b.onclick = () => {
        state.activeWeek = Number(b.dataset.week);
        render();
      };
    });
    document.querySelectorAll(".persist-chk").forEach((el) => {
      el.onchange = () => {
        toggleCheck(el.dataset.key, el.checked);
        render();
      };
    });
  }

  /* ----------------------------------------------------------------------- */
  /* 2. Content Calendar View                                                */
  /* ----------------------------------------------------------------------- */
  function renderCalendarView(v, pack) {
    const platforms = ["all", ...Array.from(new Set(pack.calendar.posts.map((p) => p.platform)))];
    const filtered = pack.calendar.posts.filter(
      (p) => state.calendarPlatform === "all" || p.platform === state.calendarPlatform
    );

    return `
      <div class="page-header">
        <div>
          <div class="page-kicker">Content Schedule · ${E.escHtml(v.copyLanguage)}</div>
          <h1 class="page-title">Social &amp; Promo Calendar</h1>
          <p class="page-subtitle">${filtered.length} scheduled posts engineered to take under 90 minutes per week using a smartphone.</p>
        </div>
        <div class="page-actions">
          <select id="calDaysSelect" style="width:auto;height:32px;padding:0 10px;font-size:12.5px;">
            <option value="7" ${state.calendarDays === 7 ? "selected" : ""}>7-day sprint</option>
            <option value="14" ${state.calendarDays === 14 ? "selected" : ""}>14-day schedule</option>
            <option value="30" ${state.calendarDays === 30 ? "selected" : ""}>30-day calendar</option>
          </select>
          <button id="exportCsvBtn" class="btn btn-primary btn-sm" type="button">Download CSV</button>
        </div>
      </div>

      <div class="subnav">
        ${platforms
          .map(
            (pl) =>
              `<button class="subnav-btn cal-filter-btn ${state.calendarPlatform === pl ? "active" : ""}" data-platform="${E.escHtml(pl)}" type="button">${pl === "all" ? "All channels" : E.escHtml(pl)}</button>`
          )
          .join("")}
      </div>

      ${filtered
        .map(
          (p, idx) => `
        <article class="copy-card">
          <div class="copy-card-head">
            <div>
              <h3 class="copy-card-title">Day ${p.dayOffset} (${p.dayOfWeek}) · ${E.escHtml(p.pillar)}</h3>
              <div class="copy-card-meta">${E.escHtml(p.platform)} · ${E.escHtml(p.format)} · Best time ${E.escHtml(p.time)} · ${E.escHtml(p.promo)}</div>
            </div>
            <button class="btn btn-sm copy-post-btn" data-idx="${idx}" type="button">Copy caption</button>
          </div>
          <div class="copy-card-body">
            <div class="grid-2" style="margin-bottom:10px;">
              <div class="kv-row" style="border:none;padding:0;"><div class="kv-key">Opening Hook</div><div>${E.escHtml(p.hook)}</div></div>
              <div class="kv-row" style="border:none;padding:0;"><div class="kv-key">Shot Direction</div><div>${E.escHtml(p.visual)}</div></div>
            </div>
            <div class="copy-text">${E.escHtml(p.caption)}\n\n${E.escHtml(p.hashtags.join(" "))}</div>
            <div style="margin-top:8px;font-size:12.5px;color:var(--ink-muted);"><strong>CTA:</strong> ${E.escHtml(p.cta)}</div>
          </div>
        </article>`
        )
        .join("")}
    `;
  }

  function bindCalendarView(v, pack) {
    const filtered = pack.calendar.posts.filter(
      (p) => state.calendarPlatform === "all" || p.platform === state.calendarPlatform
    );
    document.getElementById("calDaysSelect").onchange = (ev) => {
      state.calendarDays = Number(ev.target.value);
      render();
    };
    document.querySelectorAll(".cal-filter-btn").forEach((b) => {
      b.onclick = () => {
        state.calendarPlatform = b.dataset.platform;
        render();
      };
    });
    document.getElementById("exportCsvBtn").onclick = () => {
      const csv = E.renderCalendarCsv(pack.calendar.posts);
      downloadFile(`${v.name.toLowerCase().replace(/\s+/g, "_")}_calendar.csv`, csv, "text/csv;charset=utf-8");
    };
    document.querySelectorAll(".copy-post-btn").forEach((btn) => {
      btn.onclick = () => {
        const p = filtered[Number(btn.dataset.idx)];
        copyText(`${p.caption}\n\n${p.hashtags.join(" ")}`, `Day ${p.dayOffset} caption`);
      };
    });
  }

  /* ----------------------------------------------------------------------- */
  /* 3. WhatsApp & Guest Retention View                                      */
  /* ----------------------------------------------------------------------- */
  function renderRetentionView(v, pack) {
    const r = pack.retention;
    return `
      <div class="page-header">
        <div>
          <div class="page-kicker">Direct Guest Retention</div>
          <h1 class="page-title">WhatsApp &amp; Repeat Campaigns</h1>
          <p class="page-subtitle">${E.escHtml(r.philosophy)}</p>
        </div>
      </div>

      <div class="panel">
        <div class="panel-header"><h2 class="panel-title">List-Building Routine (Zero Ad Cost)</h2></div>
        <ul class="clean-list">${r.listTactics.map((t) => `<li>${E.escHtml(t)}</li>`).join("")}</ul>
      </div>

      ${r.campaigns
        .map(
          (c, idx) => `
        <article class="copy-card">
          <div class="copy-card-head">
            <div>
              <h3 class="copy-card-title">${E.escHtml(c.name)}</h3>
              <div class="copy-card-meta">${E.escHtml(c.channel)} · ${E.escHtml(c.trigger)} · ${E.escHtml(c.timing)} · Est. lift ${E.escHtml(c.lift)}</div>
            </div>
            <div style="display:flex;gap:6px;">
              <button class="btn btn-sm copy-ret-btn" data-idx="${idx}" type="button">Copy text</button>
              <a class="btn btn-dark btn-sm" target="_blank" rel="noopener" href="${E.escHtml(E.buildWhatsAppLink("", c.body))}">Open WhatsApp ↗</a>
            </div>
          </div>
          <div class="copy-card-body">
            <div class="copy-text">${E.escHtml(c.body)}</div>
          </div>
        </article>`
        )
        .join("")}
    `;
  }

  function bindRetentionView(v, pack) {
    document.querySelectorAll(".copy-ret-btn").forEach((btn) => {
      btn.onclick = () => {
        const c = pack.retention.campaigns[Number(btn.dataset.idx)];
        copyText(c.body, c.name);
      };
    });
  }

  /* ----------------------------------------------------------------------- */
  /* 4. Commission & Margin Tools (Segmented Sub-Navigation)                 */
  /* ----------------------------------------------------------------------- */
  function getMenuItemsFor(v) {
    // Items imported on the Menu tab with weekly sales filled in take priority.
    const imported = (v.menu || []).filter((i) => !i.outOfStock && Number(i.sold) > 0);
    if (imported.length) return imported;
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

  /* ----------------------------------------------------------------------- */
  /* Menu Import & Insights (paste a Petpooja / Zomato / Swiggy menu)        */
  /* ----------------------------------------------------------------------- */
  function renderMenuView(v) {
    const M = window.NurtureMenu;
    const header = `
      <div class="page-header">
        <div>
          <div class="page-kicker">Your Real Menu</div>
          <h1 class="page-title">Menu Import &amp; Insights</h1>
          <p class="page-subtitle">Paste your online menu once. NURTURE reads every item and price, spots problems, suggests combos, and feeds the Menu Profit Matrix.</p>
        </div>
      </div>`;

    const importPanel = `
      <div class="panel">
        <div class="panel-header">
          <div>
            <h2 class="panel-title">${v.menu && v.menu.length ? "Replace menu" : "Import your menu"}</h2>
            <p class="panel-desc">Works with Petpooja table-QR / online-order pages, Zomato, Swiggy, or any list like "Masala Dosa - 90".</p>
          </div>
        </div>
        <ol class="clean-list" style="margin-bottom:12px;">
          <li>Open your menu link on your phone or computer (for example your Petpooja QR-order page).</li>
          <li>Scroll to the bottom once so every section loads, then <strong>Select All</strong> and <strong>Copy</strong>.</li>
          <li>Paste below and press <strong>Read menu</strong>. Nothing is uploaded; it stays in this browser.</li>
        </ol>
        <div class="field"><label for="menuPaste">Pasted menu</label>
          <textarea id="menuPaste" rows="8" placeholder="COFFEE BAR (18)&#10;Kaapi Latte&#10;₹ 95.00&#10;&#10;or simply:&#10;Masala Dosa - 90&#10;Filter Coffee - 30"></textarea>
        </div>
        <button id="menuReadBtn" class="btn btn-primary btn-sm" type="button">Read menu</button>
        <span id="menuReadMsg" style="margin-left:10px;color:var(--ink-muted);font-size:13px;"></span>
      </div>`;

    if (!v.menu || !v.menu.length) return header + importPanel;

    const a = M.analyzeMenu(v.menu);
    const cur = v.currency || "₹";
    const money = (n) => E.formatMoney(n, cur);
    const soldCount = v.menu.filter((i) => Number(i.sold) > 0).length;

    return `${header}
      <div class="stat-strip cols-4">
        <div class="stat-cell"><div class="stat-label">Items</div><div class="stat-value">${a.itemCount}</div><div class="stat-meta">${a.inStockCount} available · ${a.categoryCount} sections</div></div>
        <div class="stat-cell"><div class="stat-label">Price Range</div><div class="stat-value">${money(a.minPrice)}–${money(a.maxPrice)}</div><div class="stat-meta">Middle price ${money(a.medianPrice)}</div></div>
        <div class="stat-cell"><div class="stat-label">Rough Bill / Person</div><div class="stat-value">${money(a.estAvgBillPerPerson)}</div><div class="stat-meta">Saved avg bill: ${money(v.averageCheck)}</div></div>
        <div class="stat-cell"><div class="stat-label">Out of Stock</div><div class="stat-value ${a.outOfStock.length ? "negative" : ""}">${a.outOfStock.length}</div><div class="stat-meta">${soldCount} items have weekly sales</div></div>
      </div>

      ${a.warnings.map((w) => `<div class="note-bar negative">${E.escHtml(w)}</div>`).join("")}

      <div class="panel">
        <div class="panel-header"><div><h2 class="panel-title">Ideas from your menu</h2><p class="panel-desc">Built from your real items and prices.</p></div></div>
        ${a.ideas.map((i) => `<div class="kv-row"><div class="kv-key">${E.escHtml(i.title)}</div><div>${E.escHtml(i.text)}</div></div>`).join("") || "<p>Add drinks and desserts to get combo ideas.</p>"}
      </div>

      <div class="panel">
        <div class="panel-header"><div><h2 class="panel-title">Sections</h2><p class="panel-desc">Estimated margin uses typical Indian food-cost levels. Edit item costs below for accuracy.</p></div></div>
        <div class="table-wrap"><table>
          <thead><tr><th>Section</th><th class="num">Items</th><th class="num">Out of stock</th><th class="num">Price range</th><th class="num">Est. margin</th></tr></thead>
          <tbody>${a.categories
            .map((c) => `<tr><td><strong>${E.escHtml(c.name)}</strong></td><td class="num">${c.count}</td><td class="num">${c.outOfStock || ""}</td><td class="num">${c.max ? `${money(c.min)}–${money(c.max)}` : "—"}</td><td class="num">${c.estMarginPct}%</td></tr>`)
            .join("")}</tbody>
        </table></div>
      </div>

      <div class="panel">
        <div class="panel-header">
          <div>
            <h2 class="panel-title">Items, costs &amp; weekly sales</h2>
            <p class="panel-desc">Cost is pre-filled as an estimate. Type weekly units sold (from your Petpooja item-wise sales report) for the items you know; those go into the Menu Profit Matrix. Tick up to 3 signature items.</p>
          </div>
        </div>
        <div class="table-wrap"><table>
          <thead><tr><th>Signature</th><th>Item</th><th>Section</th><th class="num">Price</th><th class="num">Cost</th><th class="num">Wk sold</th></tr></thead>
          <tbody>${v.menu
            .map((it, idx) => `
              <tr${it.outOfStock ? ' style="opacity:0.5;"' : ""}>
                <td><input type="checkbox" class="mi-sig" data-idx="${idx}" ${(v.signatureItems || []).includes(it.name) ? "checked" : ""} ${it.outOfStock ? "disabled" : ""} aria-label="Signature item"/></td>
                <td><strong>${E.escHtml(it.name)}</strong>${it.outOfStock ? ' <span class="tag dog">Out of stock</span>' : ""}</td>
                <td>${E.escHtml(it.category)}</td>
                <td class="num">${money(it.price)}</td>
                <td class="num"><input type="number" min="0" class="mi-cost" data-idx="${idx}" value="${Number(it.cost) || 0}" style="width:78px;" aria-label="Cost"/></td>
                <td class="num"><input type="number" min="0" class="mi-sold" data-idx="${idx}" value="${Number(it.sold) || ""}" placeholder="0" style="width:70px;" aria-label="Weekly units sold" ${it.outOfStock ? "disabled" : ""}/></td>
              </tr>`)
            .join("")}</tbody>
        </table></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;">
          <button id="menuToMatrixBtn" class="btn btn-primary btn-sm" type="button">Open Menu Profit Matrix</button>
          <button id="menuAvgBillBtn" class="btn btn-sm" type="button">Use ${money(a.estAvgBillPerPerson)} as avg bill</button>
          <button id="menuCsvBtn" class="btn btn-sm" type="button">Download menu (.csv)</button>
          <button id="menuClearBtn" class="btn btn-ghost btn-sm" type="button">Remove imported menu</button>
        </div>
      </div>
      ${importPanel}`;
  }

  function bindMenuView(v) {
    const M = window.NurtureMenu;
    const readBtn = document.getElementById("menuReadBtn");
    if (readBtn) {
      readBtn.onclick = () => {
        const text = document.getElementById("menuPaste").value;
        const parsed = M.parseMenuText(text);
        if (parsed.length < 2) {
          document.getElementById("menuReadMsg").textContent =
            "Could not find items with prices. Copy the whole menu page (Select All) and try again.";
          return;
        }
        const previous = {};
        (v.menu || []).forEach((i) => (previous[i.name.toLowerCase()] = i));
        v.menu = parsed.map((i) => {
          const old = previous[i.name.toLowerCase()];
          return {
            ...i,
            cost: old ? old.cost : Math.round(i.price * M.estimateCostPct(i)),
            sold: old ? old.sold : 0,
          };
        });
        saveVenues();
        showToast(`Read ${parsed.length} items from your menu`);
        render();
      };
    }
    if (!v.menu || !v.menu.length) return;

    const save = () => saveVenues();
    document.querySelectorAll(".mi-cost").forEach((el) => {
      el.onchange = () => {
        v.menu[Number(el.dataset.idx)].cost = Math.max(0, Number(el.value) || 0);
        save();
      };
    });
    document.querySelectorAll(".mi-sold").forEach((el) => {
      el.onchange = () => {
        v.menu[Number(el.dataset.idx)].sold = Math.max(0, Number(el.value) || 0);
        save();
      };
    });
    document.querySelectorAll(".mi-sig").forEach((el) => {
      el.onchange = () => {
        const name = v.menu[Number(el.dataset.idx)].name;
        let sig = (v.signatureItems || []).filter((n) => v.menu.some((i) => i.name === n));
        if (el.checked) {
          if (sig.length >= 3) {
            el.checked = false;
            showToast("Pick up to 3 signature items");
            return;
          }
          sig.push(name);
        } else {
          sig = sig.filter((n) => n !== name);
        }
        v.signatureItems = sig.length ? sig : v.signatureItems;
        save();
        showToast("Signature items updated — the plan and calendar now use them");
      };
    });
    document.getElementById("menuToMatrixBtn").onclick = () => {
      if (!v.menu.some((i) => Number(i.sold) > 0)) {
        showToast("Type weekly units sold for a few items first");
        return;
      }
      state.activeTab = "expenses";
      state.expensesSub = "menu";
      render();
      window.scrollTo(0, 0);
    };
    document.getElementById("menuAvgBillBtn").onclick = () => {
      v.averageCheck = M.analyzeMenu(v.menu).estAvgBillPerPerson;
      save();
      showToast("Average bill updated");
      render();
    };
    document.getElementById("menuCsvBtn").onclick = () => {
      const esc = (s) => `"${String(s).replace(/"/g, '""')}"`;
      const rows = [["Section", "Item", "Price", "Cost", "Weekly sold", "Out of stock"]].concat(
        v.menu.map((i) => [i.category, i.name, i.price, i.cost, i.sold || 0, i.outOfStock ? "yes" : ""])
      );
      downloadFile(`${v.name.toLowerCase().replace(/\s+/g, "_")}_menu.csv`, rows.map((r) => r.map(esc).join(",")).join("\n"), "text/csv");
    };
    document.getElementById("menuClearBtn").onclick = () => {
      if (!confirm("Remove the imported menu for this venue?")) return;
      v.menu = [];
      save();
      render();
    };
  }

  function renderExpensesView(v) {
    const subs = [
      ["commission", "Swiggy / Zomato / OTA Escape"],
      ["menu", "Menu Profit Matrix"],
      ["festivals", "Indian Festivals & IPL"],
      ["reviews", "Review Reply Studio"],
      ["ads", "Zero-Agency Ads Blueprint"],
    ];

    let body = "";
    if (state.expensesSub === "commission") {
      const isStay = E.venueContext(v).isStay;
      const defaultRev = Math.round((Number(v.averageCheck) || 650) * 220);
      body = `
        <div class="panel">
          <div class="panel-header">
            <div>
              <h2 class="panel-title">Aggregator &amp; OTA Commission Escape Calculator</h2>
              <p class="panel-desc">Model how much cash stays in your business when repeat Swiggy, Zomato, or MakeMyTrip guests switch to direct WhatsApp + UPI.</p>
            </div>
          </div>
          <div class="grid-4">
            <div class="field"><label>Monthly App / OTA Sales (${E.escHtml(v.currency)})</label><input type="number" id="ce_rev" value="${defaultRev}" step="5000"/></div>
            <div class="field"><label>Commission Rate (%)</label><input type="number" id="ce_comm" value="${isStay ? 20 : 28}" min="5" max="45"/></div>
            <div class="field"><label>Direct Shift Target (%)</label><input type="number" id="ce_conv" value="35" min="5" max="80"/></div>
            <div class="field"><label>Direct Guest Perk Cost (%)</label><input type="number" id="ce_perk" value="5" min="0" max="20"/></div>
          </div>
          <div id="ce_results"></div>
        </div>

        <div class="panel">
          <div class="panel-header">
            <div>
              <h2 class="panel-title">Printable 4-Up Direct Order / Checkout Slips</h2>
              <p class="panel-desc">Print 4 cards per A4 sheet and staple onto outgoing delivery bags or room checkout folders.</p>
            </div>
          </div>
          <div class="grid-2">
            <div class="field"><label>Direct WhatsApp + UPI VIP Perk</label><input type="text" id="ce_perk_txt" value="Free Signature Starter / 0% App Markup on Your Next Direct Order"/></div>
            <div class="field"><label>Direct WhatsApp (+91) or Phone</label><input type="text" id="ce_contact" value="${E.escHtml(v.whatsappNumber || v.name + " Direct WhatsApp")}"/></div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button id="printSlipsBtn" class="btn btn-primary btn-sm" type="button">Open print sheet (Ctrl+P)</button>
            <button id="dlSlipsBtn" class="btn btn-sm" type="button">Download HTML file</button>
          </div>
        </div>
      `;
    } else if (state.expensesSub === "menu") {
      body = `
        <div class="panel">
          <div class="panel-header">
            <div>
              <h2 class="panel-title">Menu &amp; Package Profit Matrix</h2>
              <p class="panel-desc">Classifies items into Stars, Plowhorses, Puzzles, and Dogs using standard hospitality contribution-margin engineering.</p>
            </div>
          </div>
          <div id="menuMatrixBox"></div>
        </div>
        <div class="panel">
          <div class="panel-header"><h2 class="panel-title">Add Item to Analysis</h2></div>
          <div class="grid-4">
            <div class="field"><label>Item Name</label><input type="text" id="m_name" placeholder="e.g. Paneer Tikka"/></div>
            <div class="field"><label>Selling Price (${E.escHtml(v.currency)})</label><input type="number" id="m_price" value="350"/></div>
            <div class="field"><label>Direct Cost (${E.escHtml(v.currency)})</label><input type="number" id="m_cost" value="95"/></div>
            <div class="field"><label>Weekly Units Sold</label><input type="number" id="m_sold" value="25"/></div>
          </div>
          <button id="addMenuItemBtn" class="btn btn-primary btn-sm" type="button">Add item</button>
        </div>
      `;
    } else if (state.expensesSub === "festivals") {
      const festivals = E.getIndianFestivals(v);
      body = `
        <div class="panel">
          <div class="panel-header">
            <div>
              <h2 class="panel-title">Indian Festival, IPL &amp; Monsoon Calendar</h2>
              <p class="panel-desc">Advance pre-order hooks designed for WhatsApp Broadcasts and neighbourhood apartment RWA groups.</p>
            </div>
          </div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Occasion</th><th>Lead Time</th><th>High-Margin Offer</th><th>WhatsApp / RWA Hook</th></tr></thead>
              <tbody>
                ${festivals.map((f) => `<tr><td><strong>${E.escHtml(f.occasion)}</strong></td><td style="white-space:nowrap;">${E.escHtml(f.when)}</td><td>${E.escHtml(f.idea)}</td><td>${E.escHtml(f.hook)}</td></tr>`).join("")}
              </tbody>
            </table>
          </div>
        </div>
      `;
    } else if (state.expensesSub === "reviews") {
      body = `
        <div class="panel">
          <div class="panel-header">
            <div>
              <h2 class="panel-title">Google Maps &amp; Zomato Review Reply Studio</h2>
              <p class="panel-desc">Draft calm, locality-keyword-rich owner responses for 1-to-5-star guest reviews.</p>
            </div>
          </div>
          <div class="grid-2">
            <div class="field"><label>Guest Name (optional)</label><input type="text" id="rv_name" placeholder="e.g. Rahul or Priya"/></div>
            <div class="field"><label>Star Rating</label><select id="rv_rating"><option value="5">5 / 5 Stars</option><option value="4">4 / 5 Stars</option><option value="3">3 / 5 Stars</option><option value="2">2 / 5 Stars</option><option value="1">1 / 5 Stars</option></select></div>
          </div>
          <div class="field"><label>Guest Review Text</label><textarea id="rv_text" rows="3" placeholder="Paste any praise or critical feedback..."></textarea></div>
          <button id="genReplyBtn" class="btn btn-primary btn-sm" type="button">Draft owner reply</button>
          <div id="rv_output" style="margin-top:14px;"></div>
        </div>
      `;
    } else {
      const adBp = E.getLocalAdBlueprint(v);
      body = `
        <div class="note-bar positive">${E.escHtml(adBp.plan)}</div>
        <div class="grid-2">
          <div class="panel">
            <div class="panel-header"><h2 class="panel-title">Meta Click-to-WhatsApp Setup</h2></div>
            ${adBp.meta.map(([k, val]) => `<div class="kv-row"><div class="kv-key">${E.escHtml(k)}</div><div>${E.escHtml(val)}</div></div>`).join("")}
          </div>
          <div class="panel">
            <div class="panel-header"><h2 class="panel-title">Google Maps &amp; Local Search Setup</h2></div>
            ${adBp.google.map(([k, val]) => `<div class="kv-row"><div class="kv-key">${E.escHtml(k)}</div><div>${E.escHtml(val)}</div></div>`).join("")}
          </div>
        </div>
        <div class="panel">
          <div class="panel-header"><h2 class="panel-title">Stop-Loss Budget Guardrails</h2></div>
          <ul class="clean-list">${adBp.guardrails.map((g) => `<li>${E.escHtml(g)}</li>`).join("")}</ul>
        </div>
      `;
    }

    return `
      <div class="page-header">
        <div>
          <div class="page-kicker">Cost Replacement Suite</div>
          <h1 class="page-title">Commission &amp; Margin Tools</h1>
          <p class="page-subtitle">Practical calculators and printables built to replace 22–32% aggregator fees, menu consultants, and agency retainers.</p>
        </div>
      </div>
      <div class="subnav">
        ${subs
          .map(
            ([id, label]) =>
              `<button class="subnav-btn exp-sub-btn ${state.expensesSub === id ? "active" : ""}" data-sub="${id}" type="button">${label}</button>`
          )
          .join("")}
      </div>
      ${body}
    `;
  }

  function bindExpensesView(v) {
    document.querySelectorAll(".exp-sub-btn").forEach((b) => {
      b.onclick = () => {
        state.expensesSub = b.dataset.sub;
        render();
      };
    });

    if (state.expensesSub === "commission") {
      const updateComm = () => {
        const rev = Number(document.getElementById("ce_rev").value) || 0;
        const comm = Number(document.getElementById("ce_comm").value) || 0;
        const conv = Number(document.getElementById("ce_conv").value) || 0;
        const perk = Number(document.getElementById("ce_perk").value) || 0;
        const r = E.calcCommissionSavings(rev, comm, conv, perk, v.currency);
        document.getElementById("ce_results").innerHTML = `
          <div class="stat-strip" style="margin-top:8px;">
            <div class="stat-cell"><div class="stat-label">Annual Fee Bleed</div><div class="stat-value negative">${E.formatMoney(r.annualLost, v.currency)}</div><div class="stat-meta">At ${comm}% commission</div></div>
            <div class="stat-cell"><div class="stat-label">Net Saved / Month</div><div class="stat-value positive">${E.formatMoney(r.netMonthly, v.currency)}</div><div class="stat-meta">After ${perk}% guest perk</div></div>
            <div class="stat-cell"><div class="stat-label">Net Saved / Year</div><div class="stat-value positive">${E.formatMoney(r.netAnnual, v.currency)}</div><div class="stat-meta">Shifting ${conv}% to direct</div></div>
          </div>
          <div class="note-bar positive" style="margin-bottom:0;">${E.escHtml(r.summary)}</div>
        `;
      };
      ["ce_rev", "ce_comm", "ce_conv", "ce_perk"].forEach((id) => {
        document.getElementById(id).oninput = updateComm;
      });
      updateComm();

      const makeSlips = () =>
        E.renderPrintableSlipsHtml(v, document.getElementById("ce_perk_txt").value, document.getElementById("ce_contact").value);
      document.getElementById("printSlipsBtn").onclick = () => openPrintPreview(makeSlips(), "direct_slips.html");
      document.getElementById("dlSlipsBtn").onclick = () =>
        downloadFile(`${v.name.toLowerCase().replace(/\s+/g, "_")}_direct_slips.html`, makeSlips(), "text/html");
    } else if (state.expensesSub === "menu") {
      const renderMatrix = () => {
        const items = getMenuItemsFor(v);
        const rep = E.analyzeMenuMatrix(items);
        document.getElementById("menuMatrixBox").innerHTML = `
          <div class="stat-strip">
            <div class="stat-cell"><div class="stat-label">Current Weekly Profit</div><div class="stat-value">${E.formatMoney(rep.totalWeekly, v.currency)}</div></div>
            <div class="stat-cell"><div class="stat-label">Avg Profit / Unit</div><div class="stat-value">${E.formatMoney(rep.avgCm, v.currency)}</div></div>
            <div class="stat-cell"><div class="stat-label">Est. Monthly Upside</div><div class="stat-value positive">+${E.formatMoney(rep.monthlyUpside, v.currency)}</div></div>
          </div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Item</th><th>Class</th><th class="num">Price</th><th class="num">Cost</th><th class="num">Profit / Unit</th><th class="num">Wk Sold</th><th>Recommended Action</th><th></th></tr></thead>
              <tbody>
                ${rep.rows
                  .map(
                    (r, idx) => `
                  <tr>
                    <td><strong>${E.escHtml(r.name)}</strong></td>
                    <td><span class="tag ${r.category.toLowerCase()}">${r.category}</span></td>
                    <td class="num">${E.formatMoney(r.price, v.currency)}</td>
                    <td class="num">${E.formatMoney(r.cost, v.currency)}</td>
                    <td class="num">${E.formatMoney(r.cm, v.currency)} (${r.pct.toFixed(0)}%)</td>
                    <td class="num">${r.sold}</td>
                    <td>${E.escHtml(r.action)}</td>
                    <td><button class="btn btn-ghost btn-sm rm-menu-btn" data-idx="${idx}" type="button">Remove</button></td>
                  </tr>`
                  )
                  .join("")}
              </tbody>
            </table>
          </div>
        `;
        document.querySelectorAll(".rm-menu-btn").forEach((b) => {
          b.onclick = () => {
            const it = items[Number(b.dataset.idx)];
            if (v.menu && v.menu.includes(it)) {
              it.sold = 0; // imported menu item: drop it from the analysis, keep it on the menu
              saveVenues();
            } else {
              items.splice(Number(b.dataset.idx), 1);
            }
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
          showToast("Enter item name and positive price");
          return;
        }
        const usingImported = (v.menu || []).some((i) => !i.outOfStock && Number(i.sold) > 0);
        if (usingImported) {
          v.menu.push({ name, price, cost, sold, category: "Added manually", outOfStock: false });
          saveVenues();
        } else {
          getMenuItemsFor(v).push({ name, price, cost, sold });
        }
        document.getElementById("m_name").value = "";
        renderMatrix();
        showToast(`Added ${name}`);
      };
    } else if (state.expensesSub === "reviews") {
      document.getElementById("genReplyBtn").onclick = () => {
        const res = E.draftReviewReply(v, document.getElementById("rv_name").value, Number(document.getElementById("rv_rating").value));
        document.getElementById("rv_output").innerHTML = `
          <div class="copy-card">
            <div class="copy-card-head">
              <div>
                <div class="copy-card-title">Drafted Owner Reply</div>
                <div class="copy-card-meta">${E.escHtml(res.strategy)}</div>
              </div>
              <button id="copyReplyBtn" class="btn btn-sm" type="button">Copy reply</button>
            </div>
            <div class="copy-card-body">
              <div class="copy-text">${E.escHtml(res.reply)}</div>
              <div class="note-bar" style="margin:12px 0 0;"><strong>Team follow-up:</strong> ${E.escHtml(res.teamAction)}</div>
            </div>
          </div>
        `;
        document.getElementById("copyReplyBtn").onclick = () => copyText(res.reply, "owner reply");
      };
    }
  }

  /* ----------------------------------------------------------------------- */
  /* 5. Free Stack, Calculators & Owner Guides (Segmented Sub-Navigation)    */
  /* ----------------------------------------------------------------------- */
  function renderToolkitView(v, pack) {
    const subs = [
      ["stack", "₹0 Tool Stack"],
      ["margin", "Offer Margin Calculator"],
      ["standee", "WhatsApp, UPI & Standee"],
      ["guides", "Owner Playbook Lessons"],
    ];

    let body = "";
    if (state.toolkitSub === "stack") {
      body = `
        <div class="note-bar positive"><strong>Estimated Monthly Savings:</strong> ₹55,000 – ₹1,85,000 / month saved vs. agencies, SaaS tools, and recurring aggregator fees.</div>
        <div class="panel">
          <div class="panel-header"><h2 class="panel-title">Zero-Cost Indian Hospitality Marketing Stack</h2></div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Function</th><th>Replaces</th><th>Typical Cost</th><th>Free Alternative</th><th>Execution</th></tr></thead>
              <tbody>
                ${pack.diy.zeroCostStack
                  .map((t) => `<tr><td><strong>${E.escHtml(t.category)}</strong></td><td>${E.escHtml(t.replaces)}</td><td style="white-space:nowrap;">${E.escHtml(t.cost)}</td><td><strong>${E.escHtml(t.free)}</strong></td><td>${E.escHtml(t.how)}</td></tr>`)
                  .join("")}
              </tbody>
            </table>
          </div>
        </div>
      `;
    } else if (state.toolkitSub === "margin") {
      body = `
        <div class="panel">
          <div class="panel-header">
            <div>
              <h2 class="panel-title">Offer Profit &amp; Margin Calculator</h2>
              <p class="panel-desc">Compare a flat percentage discount against a low-cost complimentary add-on combo before launching any promotion.</p>
            </div>
          </div>
          <div class="grid-4">
            <div class="field"><label>Menu / Room Price (${E.escHtml(v.currency)})</label><input type="number" id="mc_base" value="${v.averageCheck || 650}" step="10"/></div>
            <div class="field"><label>Direct Unit Cost (${E.escHtml(v.currency)})</label><input type="number" id="mc_cost" value="${Math.round((v.averageCheck || 650) * 0.32)}" step="10"/></div>
            <div class="field"><label>Flat Discount (%)</label><input type="number" id="mc_disc" value="25" min="5" max="60"/></div>
            <div class="field"><label>Free Add-On Cost (${E.escHtml(v.currency)})</label><input type="number" id="mc_bonus" value="${Math.round((v.averageCheck || 650) * 0.08)}" step="5"/></div>
          </div>
          <div class="field" style="max-width:260px;"><label>Target Extra Slow-Day Orders / Week</label><input type="number" id="mc_extra" value="15" min="1"/></div>
          <div id="mc_results"></div>
        </div>
      `;
    } else if (state.toolkitSub === "standee") {
      const firstSlow = (v.slowDays && v.slowDays[0]) || "Tuesday";
      const hero1 = (v.signatureItems && v.signatureItems[0]) || "your order";
      body = `
        <div class="grid-2">
          <div class="panel">
            <div class="panel-header">
              <div>
                <h2 class="panel-title">WhatsApp (+91) &amp; 0%-Fee UPI Link Builder</h2>
                <p class="panel-desc">Standard NPCI UPI deep link works across GPay, PhonePe, Paytm, and BHIM with zero MDR fees.</p>
              </div>
            </div>
            <div class="field"><label>WhatsApp Business Number (10-digit or +91)</label><input type="text" id="tk_wa" value="${E.escHtml(v.whatsappNumber || "")}" placeholder="e.g. 9848012345"/></div>
            <div class="field"><label>Pre-filled Guest Message</label><input type="text" id="tk_msg" value="Namaste ${E.escHtml(v.name)}! Please add me to your Locals VIP Club for ${E.escHtml(firstSlow)} perks."/></div>
            <div class="field"><label>Direct UPI ID (optional)</label><input type="text" id="tk_upi" value="${E.escHtml(v.upiId || "")}" placeholder="e.g. spiceroute@okaxis"/></div>
            <div id="tk_links"></div>
          </div>

          <div class="panel">
            <div class="panel-header">
              <div>
                <h2 class="panel-title">Printable A5 Counter Standee</h2>
                <p class="panel-desc">Generate a clean print-ready counter card and save as PDF via Ctrl+P.</p>
              </div>
            </div>
            <div class="field"><label>Headline</label><input type="text" id="tk_hl" value="Join Our Locals VIP Club — Unlock ${E.escHtml(firstSlow)} Perks"/></div>
            <div class="field"><label>Offer Details</label><textarea id="tk_off" rows="2">Enjoy a complimentary signature upgrade with ${E.escHtml(hero1)} every ${E.escHtml((v.slowDays || []).join(" & "))}.</textarea></div>
            <div class="field"><label>Promo Code</label><input type="text" id="tk_code" value="LOCALS"/></div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button id="printStandeeBtn" class="btn btn-primary btn-sm" type="button">Open print preview (Ctrl+P)</button>
              <button id="dlStandeeBtn" class="btn btn-sm" type="button">Download HTML file</button>
            </div>
          </div>
        </div>
      `;
    } else {
      const lessons = pack.diy.microLessons;
      const idx = Math.min(state.activeLessonIdx, lessons.length - 1);
      const l = lessons[idx];
      const k = `les_${v.id}_${l.id}`;
      const completedTotal = lessons.filter((item) => state.checks[`les_${v.id}_${item.id}`]).length;
      body = `
        <div class="panel">
          <div class="panel-header">
            <div>
              <h2 class="panel-title">Five-Minute Owner Marketing Lessons</h2>
              <p class="panel-desc">Plain-English fundamentals so you own your venue's marketing skills permanently.</p>
            </div>
            <span class="progress-pill">${completedTotal} of ${lessons.length} lessons completed</span>
          </div>
          <div class="subnav" style="margin-bottom:14px;">
            ${lessons
              .map(
                (item, i) =>
                  `<button class="subnav-btn lesson-sub-btn ${idx === i ? "active" : ""}" data-lidx="${i}" type="button">Lesson ${i + 1}: ${E.escHtml(item.skill)}</button>`
              )
              .join("")}
          </div>
          <div class="segment-panel">
            <div class="segment-panel-head">
              <h3 class="segment-panel-title">${idx + 1}. ${E.escHtml(l.title)}</h3>
              <span class="tag">${E.escHtml(l.skill)} · ${l.mins} min</span>
            </div>
            <p style="margin-top:0;color:var(--ink-secondary);"><strong>Why it matters:</strong> ${E.escHtml(l.why)}</p>
            <ol class="clean-list" style="margin-bottom:14px;">${l.steps.map((st) => `<li>${E.escHtml(st)}</li>`).join("")}</ol>
            <div class="note-bar positive"><strong>Today's practice:</strong> ${E.escHtml(l.exercise)}</div>
            <label class="check-row"><input type="checkbox" class="lesson-chk" data-key="${k}" ${state.checks[k] ? "checked" : ""}/><span>Mark skill completed</span></label>
          </div>
        </div>
      `;
    }

    return `
      <div class="page-header">
        <div>
          <div class="page-kicker">Zero-Cost Utilities &amp; Learning</div>
          <h1 class="page-title">Free Stack &amp; Owner Guides</h1>
          <p class="page-subtitle">Replace paid subscriptions with free Indian-ready tools, profit calculators, printable standees, and concise lessons.</p>
        </div>
      </div>
      <div class="subnav">
        ${subs
          .map(
            ([id, label]) =>
              `<button class="subnav-btn tk-sub-btn ${state.toolkitSub === id ? "active" : ""}" data-sub="${id}" type="button">${label}</button>`
          )
          .join("")}
      </div>
      ${body}
    `;
  }

  function bindToolkitView(v) {
    document.querySelectorAll(".tk-sub-btn").forEach((b) => {
      b.onclick = () => {
        state.toolkitSub = b.dataset.sub;
        render();
      };
    });

    if (state.toolkitSub === "margin") {
      const updateMargin = () => {
        const r = E.calcPromoMargin(
          Number(document.getElementById("mc_base").value) || 1,
          Number(document.getElementById("mc_cost").value) || 0,
          Number(document.getElementById("mc_disc").value) || 0,
          Number(document.getElementById("mc_bonus").value) || 0,
          Number(document.getElementById("mc_extra").value) || 1
        );
        document.getElementById("mc_results").innerHTML = `
          <div class="stat-strip">
            <div class="stat-cell"><div class="stat-label">Normal Profit</div><div class="stat-value">${E.formatMoney(r.normalProfit, v.currency)}</div><div class="stat-meta">${r.normalPct.toFixed(0)}% margin</div></div>
            <div class="stat-cell"><div class="stat-label">Discount Profit</div><div class="stat-value ${r.discProfit <= 0 ? "negative" : ""}">${E.formatMoney(r.discProfit, v.currency)}</div><div class="stat-meta">${r.discMarginPct.toFixed(0)}% margin</div></div>
            <div class="stat-cell"><div class="stat-label">Combo Profit</div><div class="stat-value positive">${E.formatMoney(r.bundleProfit, v.currency)}</div><div class="stat-meta">${r.bundlePct.toFixed(0)}% margin</div></div>
          </div>
          <div class="note-bar" style="margin-bottom:0;"><strong>Recommendation:</strong> ${E.escHtml(r.advice)} Estimated monthly combo profit lift: <strong>${E.formatMoney(r.monthlyLift, v.currency)}</strong>.</div>
        `;
      };
      ["mc_base", "mc_cost", "mc_disc", "mc_bonus", "mc_extra"].forEach((id) => {
        document.getElementById(id).oninput = updateMargin;
      });
      updateMargin();
    } else if (state.toolkitSub === "standee") {
      const updateLinks = () => {
        const waUrl = E.buildWhatsAppLink(document.getElementById("tk_wa").value, document.getElementById("tk_msg").value);
        const upiVal = document.getElementById("tk_upi").value.trim();
        const upiUrl = upiVal ? E.buildUpiLink(upiVal, v.name, null, `Direct Order - ${v.name}`) : "";
        document.getElementById("tk_links").innerHTML = `
          <div class="kv-key" style="margin-top:8px;">WhatsApp Click-to-Chat URL</div>
          <div class="mono-line">${E.escHtml(waUrl)}</div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px;">
            <button type="button" id="cpWaBtn" class="btn btn-sm">Copy WhatsApp link</button>
            <a class="btn btn-dark btn-sm" target="_blank" rel="noopener" href="${E.escHtml(waUrl)}">Test in WhatsApp ↗</a>
          </div>
          ${upiUrl ? `<div class="kv-key">0%-Fee NPCI UPI Deep Link</div><div class="mono-line">${E.escHtml(upiUrl)}</div><button type="button" id="cpUpiBtn" class="btn btn-sm">Copy UPI link</button>` : ""}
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
      document.getElementById("dlStandeeBtn").onclick = () =>
        downloadFile(`${v.name.toLowerCase().replace(/\s+/g, "_")}_standee.html`, makeStandee(), "text/html");
    } else if (state.toolkitSub === "guides") {
      document.querySelectorAll(".lesson-sub-btn").forEach((b) => {
        b.onclick = () => {
          state.activeLessonIdx = Number(b.dataset.lidx);
          render();
        };
      });
      document.querySelectorAll(".lesson-chk").forEach((el) => {
        el.onchange = () => {
          toggleCheck(el.dataset.key, el.checked);
          showToast(el.checked ? "Marked skill completed" : "Progress updated");
          render();
        };
      });
    }
  }

  /* ----------------------------------------------------------------------- */
  /* 6. Venue Profile View                                                   */
  /* ----------------------------------------------------------------------- */
  function renderProfileView(existing) {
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
      <div class="page-header">
        <div>
          <div class="page-kicker">${isNew ? "Onboarding" : "Workspace Settings"}</div>
          <h1 class="page-title">${isNew ? "Add a New Venue" : E.escHtml(v.name)}</h1>
          <p class="page-subtitle">Changes recalculate your 30-day roadmap, content calendar, WhatsApp scripts, and printables immediately. Stored only on your device.</p>
        </div>
        <div class="page-actions">
          ${isNew ? `<button id="cancelNewBtn" class="btn btn-sm" type="button">Cancel</button>` : `<button id="exportVenueBtn" class="btn btn-sm" type="button">Export venue file</button>`}
          <label class="btn btn-sm" style="cursor:pointer">Import venue file<input type="file" id="importVenueFile" accept=".json,application/json" hidden /></label>
        </div>
      </div>

      <div class="panel">
        <form id="venueForm">
          <div class="grid-3">
            <div class="field"><label>Business Name *</label><input type="text" id="f_name" required value="${E.escHtml(v.name)}" placeholder="e.g. Chai &amp; Chaat Junction"/></div>
            <div class="field"><label>Venue Type</label><select id="f_type">${E.VENUE_TYPES.map((t) => `<option ${t === v.venueType ? "selected" : ""}>${E.escHtml(t)}</option>`).join("")}</select></div>
            <div class="field"><label>Copy Style</label><select id="f_lang">${E.COPY_LANGUAGES.map((l) => `<option ${l === v.copyLanguage ? "selected" : ""}>${E.escHtml(l)}</option>`).join("")}</select></div>
          </div>

          <div class="grid-2">
            <div class="field"><label>City &amp; Locality *</label><input type="text" id="f_loc" required value="${E.escHtml(v.location)}" placeholder="e.g. Pune - Koregaon Park"/></div>
            <div class="field"><label>Primary Guests *</label><input type="text" id="f_aud" required value="${E.escHtml(v.targetAudience)}" placeholder="e.g. Local families, IT professionals, students"/></div>
          </div>

          <div class="field">
            <label>High-Margin Signature Items / Packages (one per line)</label>
            <textarea id="f_items" rows="3" placeholder="Hyderabadi Dum Biryani\nFilter Kaapi Cold Brew\nHeritage Courtyard Suite">${E.escHtml((v.signatureItems || []).join("\n"))}</textarea>
          </div>

          <div class="grid-2">
            <div class="field"><label>Slowest Days</label><div class="day-picker">${dayChips("slowDays", v.slowDays || [])}</div></div>
            <div class="field"><label>Peak Days</label><div class="day-picker">${dayChips("peakDays", v.peakDays || [])}</div></div>
          </div>

          <div class="grid-3">
            <div class="field"><label>Currency</label><input type="text" id="f_cur" value="${E.escHtml(v.currency || "₹")}"/></div>
            <div class="field"><label>Average Bill / Room ADR</label><input type="number" id="f_avg" min="1" step="10" value="${v.averageCheck || 650}"/></div>
            <div class="field"><label>Monthly Marketing Budget</label><input type="number" id="f_budget" min="0" step="500" value="${v.monthlyBudget || 0}"/></div>
          </div>

          <div class="grid-2">
            <div class="field"><label>WhatsApp Business Number (+91, optional)</label><input type="text" id="f_wa" value="${E.escHtml(v.whatsappNumber || "")}" placeholder="e.g. +919848012345"/></div>
            <div class="field"><label>Direct UPI ID (0% Fee, optional)</label><input type="text" id="f_upi" value="${E.escHtml(v.upiId || "")}" placeholder="e.g. yourcafe@okaxis"/></div>
          </div>

          <div class="grid-2">
            <div class="field"><label>Unique Selling Point (USP)</label><input type="text" id="f_usp" value="${E.escHtml(v.usp || "")}" placeholder="Fresh ingredients, courtyard seating..."/></div>
            <div class="field"><label>Upcoming Indian Festivals / Events</label><input type="text" id="f_events" value="${E.escHtml(v.upcomingEvents || "")}" placeholder="IPL Match Nights, Monsoon Combos, Diwali Hampers"/></div>
          </div>

          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">
            <button type="submit" class="btn btn-primary">${isNew ? "Create venue &amp; build plan" : "Save changes"}</button>
            ${!isNew && state.venues.length > 1 ? `<button type="button" id="deleteVenueBtn" class="btn btn-danger">Delete venue</button>` : ""}
          </div>
        </form>
      </div>
    `;
  }

  /* Venue files: hand a fully set-up venue (profile, menu, POS settings, customers) to an
     owner's phone, or load a client's setup without putting their data on the public site. */
  function exportVenueFile(v) {
    const pos = window.NurturePOS ? window.NurturePOS.loadPos(v) : null;
    const file = { nurtureVenueFile: 1, exportedAt: new Date().toISOString(), venue: v, pos };
    downloadFile(`${v.name.toLowerCase().replace(/[^a-z0-9]+/g, "_")}_nurture_venue.json`, JSON.stringify(file), "application/json");
  }

  async function importVenueFile(file) {
    let data;
    try {
      data = JSON.parse(await file.text());
    } catch (_) {
      showToast("That file is not a NURTURE venue file");
      return;
    }
    const v = data && data.venue;
    if (!data || data.nurtureVenueFile !== 1 || !v || !v.id || !v.name) {
      showToast("That file is not a NURTURE venue file");
      return;
    }
    const idx = state.venues.findIndex((x) => x.id === v.id);
    if (idx >= 0 && !confirm(`${v.name} is already on this device. Replace it with the file's version?`)) return;
    if (idx >= 0) state.venues[idx] = v;
    else state.venues.push(v);
    if (data.pos && window.NurturePOS) {
      const existing = window.NurturePOS.loadPos(v);
      const hasData = existing.bills.length || Object.keys(existing.open).length;
      if (!hasData || confirm("Also replace this venue's bills and billing settings with the file's?")) {
        window.NurturePOS.savePos(v, data.pos);
      }
    }
    state.activeId = v.id;
    state.isAddingNew = false;
    state.activeTab = "strategy";
    saveVenues();
    showToast(`Loaded ${v.name}`);
    render();
  }

  function bindProfileView() {
    const exp = document.getElementById("exportVenueBtn");
    if (exp) exp.onclick = () => exportVenueFile(activeVenue());
    const imp = document.getElementById("importVenueFile");
    if (imp) imp.onchange = (e) => { if (e.target.files[0]) importVenueFile(e.target.files[0]); };
    const cancelBtn = document.getElementById("cancelNewBtn");
    if (cancelBtn) cancelBtn.onclick = () => { state.isAddingNew = false; render(); };

    const delBtn = document.getElementById("deleteVenueBtn");
    if (delBtn) {
      delBtn.onclick = () => {
        state.venues = state.venues.filter((x) => x.id !== state.activeId);
        state.activeId = state.venues[0].id;
        saveVenues();
        state.activeTab = "strategy";
        showToast("Venue removed");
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
      showToast(`Saved ${payload.name}`);
      render();
    };
  }

  /* Global bindings */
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
  document.querySelectorAll(".nav-item").forEach((btn) => {
    btn.onclick = () => {
      state.isAddingNew = false;
      state.activeTab = btn.dataset.tab;
      render();
    };
  });

  /* Demo links: ?demo=cutso loads the labelled Cutso Social demo venue (and its menu and
     billing settings) from ./demo/<name>/venue.json; ?tab=pos opens a tab directly. */
  async function boot() {
    const params = new URLSearchParams(location.search);
    const demo = params.get("demo");
    if (demo && /^[a-z0-9-]+$/.test(demo)) {
      try {
        const data = await fetch(`./demo/${demo}/venue.json`, { cache: "no-cache" }).then((r) => r.json());
        const v = data.venue;
        if (v && v.id && !state.venues.some((x) => x.id === v.id)) {
          state.venues.push(v);
          if (data.pos && window.NurturePOS) window.NurturePOS.savePos(v, data.pos);
        }
        if (v && v.id) state.activeId = v.id;
        saveVenues();
      } catch (_) {
        showToast("Could not load the demo venue");
      }
    }
    const tab = params.get("tab");
    if (tab && document.querySelector(`.nav-item[data-tab="${CSS.escape(tab)}"]`)) state.activeTab = tab;
    render();
  }
  boot();
})();
