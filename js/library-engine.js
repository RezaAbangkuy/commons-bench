// Pure, deterministic business logic for CommonsBench.
// Shared identically by the browser UI, site-actions.js, and bridge/bridge-actions.js.
import { CoopData } from "./catalog-data.js";

export function formatUsd(cents) {
  return `$${(cents / 100).toFixed(2)}`;
}

function addDays(isoDate, days) {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function isIsoDate(str) {
  if (typeof str !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(str)) return false;
  const d = new Date(`${str}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === str;
}

export class LibraryEngine {
  constructor() {
    this.tools = CoopData.TOOLS.map((t) => ({ ...t, included: [...t.included], available: t.stock }));
    this.benches = CoopData.BENCHES.map((b) => ({ ...b }));
    this.reservations = CoopData.SEED_RESERVATIONS.map((r) => ({ ...r, toolIds: [...r.toolIds] }));
    this.stagedKit = {
      toolIds: [],
      benchSlotId: null,
      pickupDate: "2027-01-07",
      pickupWindow: CoopData.PICKUP_WINDOWS[2],
      days: 3,
      projectNote: "",
    };
    this.nextSeq = 104;
    this.latestReservation = null;
    this.lastLookup = null;
  }

  getTool(id) {
    return this.tools.find((t) => t.id === id) || null;
  }

  getBench(id) {
    return this.benches.find((b) => b.id === id) || null;
  }

  readState() {
    const stagedQuote = this.stagedKit.toolIds.length || this.stagedKit.benchSlotId
      ? this.quoteKit({
          toolIds: this.stagedKit.toolIds,
          benchSlotId: this.stagedKit.benchSlotId || undefined,
          days: this.stagedKit.days,
          pickupDate: this.stagedKit.pickupDate,
        })
      : null;

    return {
      coop: {
        name: CoopData.NAME,
        location: CoopData.LOCATION,
        contactEmail: CoopData.CONTACT_EMAIL,
        today: CoopData.TODAY,
        maxLoanDays: CoopData.MAX_LOAN_DAYS,
        pickupWindows: [...CoopData.PICKUP_WINDOWS],
        categories: [...CoopData.CATEGORIES],
      },
      policies: {
        ...CoopData.POLICIES,
        unsupported: [...CoopData.POLICIES.unsupported],
      },
      tools: this.tools.map((t) => ({
        id: t.id,
        name: t.name,
        category: t.category,
        depositCents: t.depositCents,
        deposit: formatUsd(t.depositCents),
        available: t.available,
        stock: t.stock,
        safetyTier: t.safetyTier,
        weightKg: t.weightKg,
        summary: t.summary,
        included: [...t.included],
      })),
      benches: this.benches.map((b) => ({ ...b })),
      stagedKit: {
        ...this.stagedKit,
        toolIds: [...this.stagedKit.toolIds],
        quote: stagedQuote && stagedQuote.ok ? stagedQuote : null,
      },
      latestReservation: this.latestReservation ? { ...this.latestReservation } : null,
      lastLookup: this.lastLookup ? { ...this.lastLookup } : null,
    };
  }

  searchTools({ query = "", category = "", availableOnly = false } = {}) {
    const q = String(query || "").trim().toLowerCase();
    const cat = String(category || "").trim().toLowerCase();
    if (cat && !CoopData.CATEGORIES.some((c) => c.toLowerCase() === cat)) {
      return {
        ok: false,
        reason: `Unknown category "${category}". Available categories: ${CoopData.CATEGORIES.join(", ")}.`,
      };
    }
    const matches = this.tools.filter((t) => {
      if (availableOnly && t.available < 1) return false;
      if (cat && t.category.toLowerCase() !== cat) return false;
      if (!q) return true;
      const hay = `${t.name} ${t.category} ${t.summary} ${t.included.join(" ")}`.toLowerCase();
      return q.split(/\s+/).every((word) => hay.includes(word));
    });
    return {
      ok: true,
      count: matches.length,
      tools: matches.map((t) => ({
        id: t.id,
        name: t.name,
        category: t.category,
        available: t.available,
        depositCents: t.depositCents,
        deposit: formatUsd(t.depositCents),
        safetyTier: t.safetyTier,
        summary: t.summary,
        included: [...t.included],
      })),
    };
  }

  searchBenches({ date = "", specialty = "" } = {}) {
    if (date && !isIsoDate(date)) {
      return { ok: false, reason: "Date must use YYYY-MM-DD format." };
    }
    const sp = String(specialty || "").trim().toLowerCase();
    if (sp && !CoopData.CATEGORIES.some((c) => c.toLowerCase() === sp)) {
      return {
        ok: false,
        reason: `Unknown specialty "${specialty}". Available specialties: ${CoopData.CATEGORIES.join(", ")}.`,
      };
    }
    const matches = this.benches.filter((b) => {
      if (b.seatsFree < 1) return false;
      if (date && b.date !== date) return false;
      if (sp && b.specialty.toLowerCase() !== sp) return false;
      return true;
    });
    return {
      ok: true,
      count: matches.length,
      benches: matches.map((b) => ({ ...b })),
    };
  }

  quoteKit({ toolIds = [], benchSlotId = null, days = 3, pickupDate = CoopData.TODAY } = {}) {
    if (!Array.isArray(toolIds)) {
      return { ok: false, reason: "toolIds must be an array of tool IDs." };
    }
    const uniqueTools = [...new Set(toolIds)];
    if (uniqueTools.length !== toolIds.length) {
      return { ok: false, reason: "List each tool ID at most once per reservation." };
    }
    if (uniqueTools.length === 0 && !benchSlotId) {
      return { ok: false, reason: "Select at least one tool or a repair bench slot." };
    }
    if (uniqueTools.length > 4) {
      return { ok: false, reason: "Members can borrow at most 4 tools per reservation." };
    }
    const d = Number(days);
    if (!Number.isInteger(d) || d < 1 || d > CoopData.MAX_LOAN_DAYS) {
      return { ok: false, reason: `Loan duration must be 1 to ${CoopData.MAX_LOAN_DAYS} days.` };
    }
    if (!isIsoDate(pickupDate) || pickupDate < CoopData.TODAY) {
      return { ok: false, reason: `Pickup date must be a valid YYYY-MM-DD on or after ${CoopData.TODAY}.` };
    }

    const pickedTools = [];
    let depositCents = 0;
    let totalWeightKg = 0;
    const orientationTools = [];

    for (const id of uniqueTools) {
      const tool = this.getTool(id);
      if (!tool) {
        return { ok: false, reason: `Unknown tool ID "${id}".` };
      }
      if (tool.available < 1) {
        return { ok: false, reason: `${tool.name} is currently out of stock.` };
      }
      pickedTools.push({
        id: tool.id,
        name: tool.name,
        depositCents: tool.depositCents,
        deposit: formatUsd(tool.depositCents),
        safetyTier: tool.safetyTier,
      });
      depositCents += tool.depositCents;
      totalWeightKg += tool.weightKg;
      if (tool.safetyTier === "Workshop Orientation") orientationTools.push(tool.name);
    }

    let bench = null;
    if (benchSlotId) {
      bench = this.getBench(benchSlotId);
      if (!bench) return { ok: false, reason: `Unknown repair bench slot "${benchSlotId}".` };
      if (bench.seatsFree < 1) return { ok: false, reason: `${bench.name} on ${bench.date} is full.` };
    }

    return {
      ok: true,
      pickupDate,
      dueDate: addDays(pickupDate, d),
      days: d,
      tools: pickedTools,
      bench: bench ? { id: bench.id, name: bench.name, date: bench.date, window: bench.window, mentor: bench.mentor } : null,
      rentalFeeCents: 0,
      rentalFee: "$0.00",
      depositCents,
      deposit: formatUsd(depositCents),
      totalWeightKg: Number(totalWeightKg.toFixed(1)),
      orientationRequired: orientationTools.length > 0,
      orientationTools,
    };
  }

  stageKit({ toolIds = [], benchSlotId = null, days = 3, pickupDate = CoopData.TODAY, pickupWindow = CoopData.PICKUP_WINDOWS[0], projectNote = "" } = {}) {
    const q = this.quoteKit({ toolIds, benchSlotId, days, pickupDate });
    if (!q.ok) return q;
    if (pickupWindow && !CoopData.PICKUP_WINDOWS.includes(pickupWindow)) {
      return { ok: false, reason: `Pickup window must be one of: ${CoopData.PICKUP_WINDOWS.join(", ")}.` };
    }
    this.stagedKit = {
      toolIds: [...toolIds],
      benchSlotId: benchSlotId || null,
      pickupDate,
      pickupWindow: pickupWindow || CoopData.PICKUP_WINDOWS[0],
      days,
      projectNote: String(projectNote || "").trim().slice(0, 240),
    };
    return {
      ok: true,
      stagedKit: { ...this.stagedKit, toolIds: [...this.stagedKit.toolIds] },
      quote: q,
    };
  }

  checkReservation(args) {
    const { toolIds = [], benchSlotId = null, days = 3, pickupDate, pickupWindow, firstName, lastName, email, projectNote = "" } = args || {};
    const q = this.quoteKit({ toolIds, benchSlotId, days, pickupDate });
    if (!q.ok) return q;
    if (!CoopData.PICKUP_WINDOWS.includes(pickupWindow)) {
      return { ok: false, reason: `Choose a pickup window: ${CoopData.PICKUP_WINDOWS.join(", ")}.` };
    }
    const fn = String(firstName || "").trim();
    const ln = String(lastName || "").trim();
    const em = String(email || "").trim();
    if (!fn || !ln) return { ok: false, reason: "First name and last name are required." };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) {
      return { ok: false, reason: "Provide a valid email address for the desk record." };
    }
    return {
      ok: true,
      quote: q,
      member: {
        firstName: fn,
        lastName: ln,
        fullName: `${fn} ${ln}`,
        email: em,
        pickupWindow,
        projectNote: String(projectNote || "").trim().slice(0, 240),
      },
    };
  }

  placeReservation(args) {
    const check = this.checkReservation(args);
    if (!check.ok) return check;
    const { quote, member } = check;
    for (const t of quote.tools) {
      const item = this.getTool(t.id);
      item.available -= 1;
    }
    if (quote.bench) {
      const b = this.getBench(quote.bench.id);
      b.seatsFree -= 1;
    }
    const code = `CB-${(this.nextSeq++).toString(36).toUpperCase().padStart(4, "0")}`;
    const record = {
      code,
      status: "confirmed",
      firstName: member.firstName,
      lastName: member.lastName,
      email: member.email,
      pickupDate: quote.pickupDate,
      dueDate: quote.dueDate,
      pickupWindow: member.pickupWindow,
      days: quote.days,
      toolIds: quote.tools.map((t) => t.id),
      toolNames: quote.tools.map((t) => t.name),
      benchSlotId: quote.bench ? quote.bench.id : null,
      benchName: quote.bench ? `${quote.bench.name} (${quote.bench.date} ${quote.bench.window})` : null,
      depositCents: quote.depositCents,
      deposit: quote.deposit,
      orientationRequired: quote.orientationRequired,
      projectNote: member.projectNote,
    };
    this.reservations.push(record);
    this.latestReservation = record;
    this.stagedKit = {
      toolIds: [],
      benchSlotId: null,
      pickupDate: CoopData.TODAY,
      pickupWindow: CoopData.PICKUP_WINDOWS[0],
      days: 3,
      projectNote: "",
    };
    return { ok: true, reservation: { ...record } };
  }

  cancellationInfo(rec) {
    const sameDayBench = Boolean(rec.benchSlotId) && rec.pickupDate <= CoopData.TODAY;
    const feeCents = sameDayBench ? CoopData.SAME_DAY_BENCH_CANCEL_FEE_CENTS : 0;
    const rule = sameDayBench
      ? "Same-day repair bench cancellation forfeits the $5.00 bench-hold fee."
      : "Free cancellation (tool-only or >24h before pickup).";
    return { feeCents, fee: formatUsd(feeCents), rule };
  }

  lookUpReservation(code, lastName) {
    const normCode = String(code || "").trim().toUpperCase();
    const normLast = String(lastName || "").trim().toLowerCase();
    const rec = this.reservations.find(
      (r) => r.code.toUpperCase() === normCode && r.lastName.toLowerCase() === normLast
    );
    if (!rec) {
      return { ok: false, reason: `No reservation found for code "${normCode}" under last name "${lastName}".` };
    }
    const cancellation = this.cancellationInfo(rec);
    const enriched = {
      code: rec.code,
      status: rec.status,
      member: `${rec.firstName} ${rec.lastName}`,
      pickupDate: rec.pickupDate,
      dueDate: addDays(rec.pickupDate, rec.days),
      pickupWindow: rec.pickupWindow,
      days: rec.days,
      tools: rec.toolIds.map((id) => this.getTool(id)?.name || id),
      bench: rec.benchSlotId ? this.getBench(rec.benchSlotId)?.name || rec.benchSlotId : null,
      depositCents: rec.depositCents,
      deposit: formatUsd(rec.depositCents),
      projectNote: rec.projectNote,
    };
    this.lastLookup = { reservation: enriched, cancellation };
    return { ok: true, reservation: enriched, cancellation };
  }

  checkCancel(code, lastName, expectedFeeCents) {
    const found = this.lookUpReservation(code, lastName);
    if (!found.ok) return found;
    if (found.reservation.status !== "confirmed") {
      return { ok: false, reason: `Reservation ${found.reservation.code} is already ${found.reservation.status}.` };
    }
    if (Number(expectedFeeCents) !== found.cancellation.feeCents) {
      return {
        ok: false,
        reason: `Cancellation fee mismatch: expected ${formatUsd(Number(expectedFeeCents) || 0)}, actual fee today is ${found.cancellation.fee}.`,
      };
    }
    return found;
  }

  cancelReservation(code, lastName, expectedFeeCents) {
    const check = this.checkCancel(code, lastName, expectedFeeCents);
    if (!check.ok) return check;
    const normCode = String(code || "").trim().toUpperCase();
    const rec = this.reservations.find((r) => r.code.toUpperCase() === normCode);
    rec.status = "cancelled";
    for (const id of rec.toolIds) {
      const tool = this.getTool(id);
      if (tool && tool.available < tool.stock) tool.available += 1;
    }
    if (rec.benchSlotId) {
      const bench = this.getBench(rec.benchSlotId);
      if (bench && bench.seatsFree < bench.seatsTotal) bench.seatsFree += 1;
    }
    return {
      ok: true,
      reservation: { ...check.reservation, status: "cancelled" },
      cancellation: check.cancellation,
    };
  }
}
