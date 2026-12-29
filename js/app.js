// Browser UI controller for CommonsBench.
// Exports App.page so site-actions.js and site.js share the exact same live state as manual UI clicks.
import { CoopData } from "./catalog-data.js";
import { formatUsd, LibraryEngine } from "./library-engine.js";

const TOOL_ICONS = {
  "orbital-sander": `<svg viewBox="0 0 36 36"><rect x="6" y="23" width="24" height="5" rx="1"/><path d="M10 23v-6c0-4 3-7 8-7s8 3 8 7v6"/><path d="M13 10h10"/><circle cx="18" cy="17" r="2.2"/></svg>`,
  "bar-clamp-set": `<svg viewBox="0 0 36 36"><line x1="6" y1="18" x2="30" y2="18"/><path d="M10 18V8h5v10"/><path d="M22 18V9h5v9"/><path d="M22 18v8h4"/><circle cx="26" cy="26" r="2"/></svg>`,
  "cordless-drill": `<svg viewBox="0 0 36 36"><path d="M6 12h16v8H6z"/><path d="M22 14h6l2 2-2 2h-6"/><path d="M12 20l-2 10h6l2-10"/><line x1="28" y1="16" x2="33" y2="16"/></svg>`,
  "jigsaw-pro": `<svg viewBox="0 0 36 36"><path d="M7 22h22"/><path d="M9 22l2-10h14l3 5v5"/><path d="M24 22v8l-2-2 2-2-2-2"/><path d="M14 12V8h7v4"/></svg>`,
  "soldering-station": `<svg viewBox="0 0 36 36"><rect x="5" y="18" width="12" height="11"/><circle cx="11" cy="23.5" r="2.5"/><path d="M17 24c4 0 5-4 8-7l6-6"/><path d="M25 11l3 3"/></svg>`,
  "digital-multimeter": `<svg viewBox="0 0 36 36"><rect x="9" y="5" width="18" height="26" rx="1"/><rect x="12" y="8" width="12" height="7"/><circle cx="18" cy="21" r="4"/><line x1="18" y1="21" x2="21" y2="19"/></svg>`,
  "basin-wrench-kit": `<svg viewBox="0 0 36 36"><line x1="18" y1="12" x2="18" y2="30"/><line x1="11" y1="30" x2="25" y2="30"/><path d="M12 10c0-3 3-5 6-5s6 2 6 5l-3 3h-6z"/></svg>`,
  "drain-auger": `<svg viewBox="0 0 36 36"><circle cx="16" cy="18" r="9"/><circle cx="16" cy="18" r="3"/><path d="M25 18h6"/><path d="M16 9V5h5"/></svg>`,
  "bike-tune-kit": `<svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="11"/><circle cx="18" cy="18" r="2.5"/><line x1="18" y1="7" x2="18" y2="29"/><line x1="7" y1="18" x2="29" y2="18"/><line x1="10" y1="10" x2="26" y2="26"/></svg>`,
  "heavy-sewing-machine": `<svg viewBox="0 0 36 36"><path d="M6 27h24v-4H14v-9h10v9"/><path d="M10 14h16V9H10z"/><line x1="10" y1="14" x2="10" y2="22"/><circle cx="26" cy="12" r="2"/></svg>`,
};

class CommonsPage {
  constructor() {
    this.engine = new LibraryEngine();
    this.activeCategory = "All";
    this.searchQuery = "";
    this.activityLog = [];
    this.hasDom = typeof document !== "undefined";
    if (this.hasDom) {
      this.bindControls();
      this.renderAll();
    }
  }

  logAction(summary) {
    this.activityLog.unshift({ at: CoopData.TODAY, summary });
    if (this.activityLog.length > 12) this.activityLog.pop();
    if (this.hasDom) this.renderActivity();
  }

  readState() {
    return this.engine.readState();
  }

  searchTools(args) {
    return this.engine.searchTools(args);
  }

  searchBenches(args) {
    return this.engine.searchBenches(args);
  }

  quoteKit(args) {
    return this.engine.quoteKit(args);
  }

  stageKit(args) {
    const res = this.engine.stageKit(args);
    if (res.ok) {
      this.logAction(`Staged kit (${res.quote.tools.length} tool(s), deposit ${res.quote.deposit})`);
      if (this.hasDom) this.renderAll();
    }
    return res;
  }

  checkReservation(args) {
    return this.engine.checkReservation(args);
  }

  placeReservation(args) {
    const res = this.engine.placeReservation(args);
    if (res.ok) {
      this.logAction(`Confirmed ${res.reservation.code} for ${res.reservation.firstName} ${res.reservation.lastName}`);
      if (this.hasDom) {
        this.renderAll();
        this.showReceipt(res.reservation);
      }
    }
    return res;
  }

  lookUpReservation(code, lastName) {
    const res = this.engine.lookUpReservation(code, lastName);
    if (this.hasDom && res.ok) this.renderLookup(res);
    return res;
  }

  checkCancel(code, lastName, expectedFeeCents) {
    return this.engine.checkCancel(code, lastName, expectedFeeCents);
  }

  cancelReservation(code, lastName, expectedFeeCents) {
    const res = this.engine.cancelReservation(code, lastName, expectedFeeCents);
    if (res.ok) {
      this.logAction(`Cancelled ${res.reservation.code} (fee ${res.cancellation.fee})`);
      if (this.hasDom) {
        this.renderAll();
        this.renderLookup(res);
      }
    }
    return res;
  }

  toggleToolInKit(toolId) {
    const cur = this.engine.stagedKit;
    const exists = cur.toolIds.includes(toolId);
    const nextIds = exists ? cur.toolIds.filter((id) => id !== toolId) : [...cur.toolIds, toolId];
    if (nextIds.length === 0 && !cur.benchSlotId) {
      cur.toolIds = [];
      this.renderAll();
      return;
    }
    const res = this.stageKit({ ...cur, toolIds: nextIds });
    if (!res.ok) this.showFormMessage(res.reason, true);
  }

  selectBench(benchId) {
    const cur = this.engine.stagedKit;
    const nextBench = cur.benchSlotId === benchId ? null : benchId;
    const benchObj = nextBench ? this.engine.getBench(nextBench) : null;
    if (!nextBench && cur.toolIds.length === 0) {
      cur.benchSlotId = null;
      this.renderAll();
      return;
    }
    const res = this.stageKit({
      ...cur,
      benchSlotId: nextBench,
      pickupDate: benchObj ? benchObj.date : cur.pickupDate,
    });
    if (!res.ok) this.showFormMessage(res.reason, true);
  }

  bindControls() {
    const searchEl = document.querySelector("#tool-search");
    if (searchEl) {
      searchEl.addEventListener("input", () => {
        this.searchQuery = searchEl.value;
        this.renderTools();
      });
    }

    const resForm = document.querySelector("#reservation-form");
    if (resForm) {
      resForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const fd = new FormData(resForm);
        const cur = this.engine.stagedKit;
        const result = this.placeReservation({
          toolIds: [...cur.toolIds],
          benchSlotId: cur.benchSlotId || undefined,
          days: Number(fd.get("days") || cur.days || 3),
          pickupDate: String(fd.get("pickupDate") || cur.pickupDate),
          pickupWindow: String(fd.get("pickupWindow") || cur.pickupWindow),
          firstName: String(fd.get("firstName") || ""),
          lastName: String(fd.get("lastName") || ""),
          email: String(fd.get("email") || ""),
          projectNote: String(fd.get("projectNote") || ""),
        });
        if (!result.ok) {
          this.showFormMessage(result.reason, true);
        } else {
          resForm.reset();
          this.showFormMessage(`Confirmed ${result.reservation.code} — refundable deposit ${result.reservation.deposit} at desk.`, false);
        }
      });
    }

    const lookupForm = document.querySelector("#lookup-form");
    if (lookupForm) {
      lookupForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const fd = new FormData(lookupForm);
        const res = this.lookUpReservation(fd.get("code"), fd.get("lastName"));
        const box = document.querySelector("#lookup-result");
        if (!res.ok && box) {
          box.innerHTML = `<p class="msg-err">${this.esc(res.reason)}</p>`;
        }
      });
    }

    const specBtn = document.querySelector("#toggle-spec-inspector");
    const specPanel = document.querySelector("#spec-inspector-panel");
    if (specBtn && specPanel) {
      specBtn.addEventListener("click", async () => {
        const open = specPanel.hasAttribute("hidden");
        if (open) {
          specPanel.removeAttribute("hidden");
          specBtn.textContent = "Hide Agent Spec ×";
          await this.loadSpecPreview();
        } else {
          specPanel.setAttribute("hidden", "");
          specBtn.textContent = "Inspect Agent Spec →";
        }
      });
    }
  }

  async loadSpecPreview() {
    const manifestPre = document.querySelector("#spec-manifest-preview");
    const netPre = document.querySelector("#spec-network-preview");
    if (!manifestPre || manifestPre.dataset.loaded) return;
    try {
      const [mRes, nRes] = await Promise.all([
        fetch("./agent-manifest.json"),
        fetch("./commons_bench.network.json"),
      ]);
      manifestPre.textContent = JSON.stringify(await mRes.json(), null, 2);
      const netJson = await nRes.json();
      netPre.textContent = JSON.stringify({
        agents: netJson.tools.map((t) => ({ name: t.name, tools: t.tools, allow: t.allow || null })),
        metadata: netJson.metadata,
        llm_config: netJson.llm_config,
      }, null, 2);
      manifestPre.dataset.loaded = "1";
    } catch {
      manifestPre.textContent = "Serve over HTTP(S) to inspect live manifest files.";
    }
  }

  esc(s) {
    return String(s ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  }

  showFormMessage(msg, isErr) {
    const el = document.querySelector("#reservation-feedback");
    if (!el) return;
    el.className = isErr ? "msg-err" : "msg-ok";
    el.textContent = msg;
  }

  showReceipt(rec) {
    const el = document.querySelector("#latest-receipt");
    if (!el) return;
    el.hidden = false;
    el.innerHTML = `
      <div class="receipt-head">
        <strong>Reservation ${this.esc(rec.code)}</strong>
        <span class="pill ok">Confirmed</span>
      </div>
      <p>${this.esc(rec.firstName)} ${this.esc(rec.lastName)} · Pickup ${this.esc(rec.pickupDate)} (${this.esc(rec.pickupWindow)}) · Due ${this.esc(rec.dueDate)}</p>
      <p><strong>Tools:</strong> ${this.esc(rec.toolNames.join(", ") || "Bench only")}</p>
      ${rec.benchName ? `<p><strong>Repair Bench:</strong> ${this.esc(rec.benchName)}</p>` : ""}
      <p><strong>Refundable Deposit (at desk):</strong> ${this.esc(rec.deposit)} · <strong>Rental Fee:</strong> $0.00</p>
    `;
  }

  renderLookup(res) {
    const box = document.querySelector("#lookup-result");
    if (!box) return;
    const r = res.reservation;
    const c = res.cancellation;
    const canCancel = r.status === "confirmed";
    box.innerHTML = `
      <div class="lookup-card">
        <div class="receipt-head">
          <strong>${this.esc(r.code)} — ${this.esc(r.member)}</strong>
          <span class="pill ${r.status === "confirmed" ? "ok" : "warn"}">${this.esc(r.status)}</span>
        </div>
        <p>Pickup: ${this.esc(r.pickupDate)} (${this.esc(r.pickupWindow)}) · Due: ${this.esc(r.dueDate)}</p>
        <p>Tools: ${this.esc(r.tools.join(", ") || "None")}${r.bench ? ` · Bench: ${this.esc(r.bench)}` : ""}</p>
        <p>Deposit: ${this.esc(r.deposit)} · Cancellation fee today: <strong>${this.esc(c.fee)}</strong> (${this.esc(c.rule)})</p>
        ${canCancel ? `<button type="button" class="btn-ghost" id="btn-cancel-found">Cancel Reservation (${this.esc(c.fee)} fee)</button>` : ""}
      </div>
    `;
    const btn = box.querySelector("#btn-cancel-found");
    if (btn) {
      btn.addEventListener("click", () => {
        const last = r.member.split(/\s+/).slice(-1)[0];
        this.cancelReservation(r.code, last, c.feeCents);
      });
    }
  }

  renderCategoryChips() {
    const wrap = document.querySelector("#category-chips");
    if (!wrap) return;
    const cats = ["All", ...CoopData.CATEGORIES];
    wrap.innerHTML = cats.map((cat) => `
      <button type="button" class="chip ${this.activeCategory === cat ? "active" : ""}" data-cat="${this.esc(cat)}">${this.esc(cat)}</button>
    `).join("");
    for (const btn of wrap.querySelectorAll("button")) {
      btn.addEventListener("click", () => {
        this.activeCategory = btn.dataset.cat;
        this.renderCategoryChips();
        this.renderTools();
      });
    }
  }

  renderTools() {
    const grid = document.querySelector("#tool-grid");
    if (!grid) return;
    const res = this.engine.searchTools({
      query: this.searchQuery,
      category: this.activeCategory === "All" ? "" : this.activeCategory,
    });
    const tools = res.ok ? res.tools : [];
    const staged = this.engine.stagedKit.toolIds;
    grid.innerHTML = tools.map((t) => {
      const picked = staged.includes(t.id);
      const oos = t.available < 1;
      const icon = TOOL_ICONS[t.id] || TOOL_ICONS["cordless-drill"];
      return `
        <article class="tool-card ${picked ? "selected" : ""}">
          <div class="tool-art-row">
            <div class="tool-svg-box" aria-hidden="true">${icon}</div>
            <div class="tool-tags">
              <span class="cat-tag">${this.esc(t.category)}</span>
              <span class="stock-tag ${oos ? "oos" : ""}">${t.available} on shelf</span>
            </div>
          </div>
          <h3>${this.esc(t.name)}</h3>
          <p class="tool-desc">${this.esc(t.summary)}</p>
          <p class="tool-meta">Case includes: ${this.esc(t.included.join(" · "))}</p>
          <div class="tool-foot">
            <div>
              <div class="dep">${this.esc(t.deposit)} deposit</div>
              <div class="tier">${this.esc(t.safetyTier)}</div>
            </div>
            <button type="button" class="${picked ? "btn-picked" : "btn-solid"}" data-tool="${this.esc(t.id)}" ${oos && !picked ? "disabled" : ""}>
              ${picked ? "In Kit ✓" : "Add to Kit"}
            </button>
          </div>
        </article>
      `;
    }).join("") || `<p class="muted" style="padding:20px;">No tools match that filter.</p>`;

    for (const btn of grid.querySelectorAll("button[data-tool]")) {
      btn.addEventListener("click", () => this.toggleToolInKit(btn.dataset.tool));
    }
  }

  renderBenches() {
    const list = document.querySelector("#bench-grid");
    if (!list) return;
    const pickedId = this.engine.stagedKit.benchSlotId;
    list.innerHTML = this.engine.benches.map((b) => {
      const picked = pickedId === b.id;
      const full = b.seatsFree < 1;
      return `
        <article class="bench-row ${picked ? "selected" : ""}">
          <div class="bench-date">${this.esc(b.date)}<small>${this.esc(b.window)}</small></div>
          <div class="bench-title">
            <h3>${this.esc(b.name)}</h3>
            <span>Mentor: ${this.esc(b.mentor)}</span>
          </div>
          <div class="bench-spec">${this.esc(b.specialty)}</div>
          <div class="bench-seats ${full ? "oos" : ""}">${b.seatsFree} of ${b.seatsTotal} seats open</div>
          <button type="button" class="${picked ? "btn-picked" : "btn-ghost"}" data-bench="${this.esc(b.id)}" ${full && !picked ? "disabled" : ""}>
            ${picked ? "Selected ✓" : "Reserve ($0)"}
          </button>
        </article>
      `;
    }).join("");

    for (const btn of list.querySelectorAll("button[data-bench]")) {
      btn.addEventListener("click", () => this.selectBench(btn.dataset.bench));
    }
  }

  renderKitSummary() {
    const box = document.querySelector("#staged-kit-summary");
    if (!box) return;
    const kit = this.engine.stagedKit;
    const q = kit.toolIds.length || kit.benchSlotId
      ? this.engine.quoteKit({ toolIds: kit.toolIds, benchSlotId: kit.benchSlotId || undefined, days: kit.days, pickupDate: kit.pickupDate })
      : null;

    if (!q || !q.ok) {
      box.innerHTML = `<p class="muted">No tools or bench staged yet. Pick from Section 01/02 or ask the Steward in Section 04 to assemble a kit.</p>`;
      return;
    }

    box.innerHTML = `
      <ul class="kit-list">
        ${q.tools.map((t) => `<li><span>${this.esc(t.name)}</span><strong>${this.esc(t.deposit)}</strong></li>`).join("")}
        ${q.bench ? `<li><span>Bench: ${this.esc(q.bench.name)} (${this.esc(q.bench.date)})</span><strong>$0.00</strong></li>` : ""}
      </ul>
      <div class="kit-totals">
        <span>Rental: <strong>$0.00</strong></span>
        <span>Refundable deposit: <strong>${this.esc(q.deposit)}</strong></span>
      </div>
      ${q.orientationRequired ? `<p class="ori-note">Includes 10-min free safety check-off for: ${this.esc(q.orientationTools.join(", "))}</p>` : ""}
    `;

    const dateInput = document.querySelector('input[name="pickupDate"]');
    const daysInput = document.querySelector('select[name="days"]');
    const winInput = document.querySelector('select[name="pickupWindow"]');
    if (dateInput) dateInput.value = kit.pickupDate;
    if (daysInput) daysInput.value = String(kit.days);
    if (winInput) winInput.value = kit.pickupWindow;
  }

  renderActivity() {
    const list = document.querySelector("#live-activity");
    if (!list) return;
    list.innerHTML = this.activityLog.length
      ? this.activityLog.map((e) => `<li>${this.esc(e.summary)}</li>`).join("")
      : `<li class="muted">Ledger ready. UI actions and agent tool calls update here in real time.</li>`;
  }

  renderStats() {
    const el = document.querySelector("#hero-stats");
    if (!el) return;
    const totalAvail = this.engine.tools.reduce((s, t) => s + t.available, 0);
    const openSeats = this.engine.benches.reduce((s, b) => s + b.seatsFree, 0);
    el.innerHTML = `
      <span><strong>${totalAvail}</strong>tools on shelf</span>
      <span><strong>${openSeats}</strong>mentor seats open</span>
      <span><strong>$0</strong>member rental fee</span>
    `;
  }

  renderAll() {
    this.renderStats();
    this.renderCategoryChips();
    this.renderTools();
    this.renderBenches();
    this.renderKitSummary();
    this.renderActivity();
  }
}

export class App {
  static page = new CommonsPage();
}

export { formatUsd };
