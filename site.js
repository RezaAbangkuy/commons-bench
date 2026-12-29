// Mounts the Open Agentic Web browser runtime on CommonsBench with human confirmation dialogs
// for irreversible lending desk operations (place_reservation and cancel_reservation).
import { App } from "./js/app.js";
import { ChatFollow } from "./chat-follow.js";

export class AssistantMount {
  static GREETING =
    "Tell me what you're fixing or building! I can match tools from our library, check mentored repair bench seats, quote your refundable deposit, and reserve or cancel a kit for you.";

  static DIALOGS = {
    place_reservation: {
      title: "Reserve this tool kit?",
      sentence:
        "We will lock these tools and any selected repair bench seat under your name. Rental is $0; the refundable deposit is settled in person at pickup.",
      confirm: "Reserve kit",
      decline: "Don't reserve",
    },
    cancel_reservation: {
      title: "Cancel this reservation?",
      sentence:
        "We will release your tools and bench seat back to neighbors and apply the cancellation fee shown below.",
      confirm: "Cancel reservation",
      decline: "Keep reservation",
    },
  };

  static async start() {
    const status = document.querySelector("#assistant-status");
    const siteBase = new URL("./", import.meta.url).href;
    try {
      const { boot } = await import("./runtime/index.js");
      const booted = await boot("#agent-app", {
        originUrl: siteBase,
        sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", siteBase).href,
      });
      AssistantMount.engine = booted.engine;
      AssistantMount.defaultReview = booted.engine.onActionConfirm;
      booted.engine.onActionConfirm = AssistantMount.review;
      AssistantMount.defaultConsent = booted.engine.onConsent;
      booted.engine.onConsent = AssistantMount.consent;
      ChatFollow.start(document.querySelector("#agent-app"));
      const needsKey = AssistantMount.needsKey(booted.engine);
      if (status) {
        status.textContent = needsKey
          ? "Assistant ready — add your AI provider key in AI model settings below to chat."
          : "Assistant connected to CommonsBench.";
      }
      if (!needsKey) AssistantMount.greet();
      return booted.engine;
    } catch (error) {
      if (status) {
        status.textContent = "The assistant could not load. You can still browse and reserve tools directly on this page.";
      }
      console.error("Assistant startup failed", error);
      return null;
    }
  }

  static needsKey(engine) {
    return (
      !engine.mockLLM &&
      !engine.publisherFundedLLM &&
      (!engine.byokKey || engine.byokKey === "demo")
    );
  }

  static greet() {
    const first = document.querySelector("#ns-msgs .ns-msg.bot");
    if (first) first.textContent = AssistantMount.GREETING;
  }

  static async review(items) {
    let confirmed = false;
    const pageOrigin = new URL(document.URL).origin;
    if (items.length > 1) {
      for (const item of items) {
        if (item.origin === pageOrigin && Object.hasOwn(AssistantMount.DIALOGS, item.action)) {
          throw new Error(
            `Nothing ran. "${AssistantMount.DIALOGS[item.action].confirm}" needs its own confirmation, so ask the steward to run it on its own.`
          );
        }
      }
    }
    const own = items.length === 1 && items[0].origin === pageOrigin;
    if (own && Object.hasOwn(AssistantMount.DIALOGS, items[0].action)) {
      const content = AssistantMount.dialogContent(items[0]);
      if (content.refusal) throw new Error(content.refusal);
      confirmed = await new Promise(AssistantMount.openDialog.bind(null, content));
    } else {
      confirmed = await AssistantMount.defaultReview(items);
    }
    AssistantMount.keepFocusInChat();
    return confirmed;
  }

  static async consent(info) {
    const answer = AssistantMount.defaultConsent(info);
    AssistantMount.focusConsentCard();
    const decision = await answer;
    AssistantMount.keepFocusInChat();
    return decision;
  }

  static focusConsentCard() {
    const cards = document.querySelectorAll("#ns-msgs .ns-consent");
    const card = cards[cards.length - 1];
    const title = card ? card.querySelector(".ns-consent-title") : null;
    if (!title) return;
    card.setAttribute("role", "group");
    card.setAttribute("aria-label", title.textContent);
    const active = document.activeElement;
    if (active && active !== document.body && !active.closest("#agent-app")) return;
    title.tabIndex = -1;
    title.focus();
  }

  static dialogContent(item) {
    let details = {};
    try {
      details = AssistantMount.reviewDetails(item.action, item.arguments) || {};
    } catch (error) {
      console.error("Could not compute confirmation details", error);
    }
    return {
      ...AssistantMount.DIALOGS[item.action],
      details,
      refusal: details.refusal,
      exact: `${item.action} on ${item.origin} (${item.effect})\n${JSON.stringify(item.arguments, null, 2)}`,
    };
  }

  static reviewDetails(action, args) {
    if (action === "place_reservation") {
      const check = App.page.checkReservation(args);
      if (!check.ok) return { refusal: check.reason };
      const q = check.quote;
      const m = check.member;
      return {
        Tools: q.tools.map((t) => `${t.name} (${t.deposit})`).join(", ") || "Bench only",
        "Repair bench": q.bench ? `${q.bench.name} on ${q.bench.date} (${q.bench.window})` : "None",
        Pickup: `${q.pickupDate} (${m.pickupWindow}) · Return by ${q.dueDate}`,
        "Rental fee": "$0.00",
        "Refundable deposit": `${q.deposit} (settled in person at pickup)`,
        "Safety check-off": q.orientationRequired ? `10-min free orientation: ${q.orientationTools.join(", ")}` : "None required",
        Member: `${m.fullName} (${m.email})`,
        Project: m.projectNote || "None specified",
      };
    }
    if (action === "cancel_reservation") {
      const check = App.page.checkCancel(args.code, args.lastName, args.expectedFeeCents);
      if (!check.ok) return { refusal: check.reason };
      return {
        Code: check.reservation.code,
        Member: check.reservation.member,
        Pickup: `${check.reservation.pickupDate} (${check.reservation.pickupWindow})`,
        Tools: check.reservation.tools.join(", ") || "None",
        "Repair bench": check.reservation.bench || "None",
        "Cancellation fee": `${check.cancellation.fee} (${check.cancellation.rule})`,
      };
    }
    return {};
  }

  static openDialog(content, resolve) {
    const dialog = document.createElement("dialog");
    dialog.className = "assistant-review";
    dialog.setAttribute("aria-labelledby", "assistant-review-title");
    const heading = document.createElement("h2");
    heading.id = "assistant-review-title";
    heading.textContent = content.title;
    heading.tabIndex = -1;
    heading.autofocus = true;
    const sentence = document.createElement("p");
    sentence.textContent = content.sentence;
    dialog.append(heading, sentence);

    const exact = document.createElement("details");
    const exactLabel = document.createElement("summary");
    exactLabel.textContent = "Technical details";
    const exactText = document.createElement("pre");
    exactText.textContent = content.exact;
    exact.append(exactLabel, exactText);

    const entries = Object.entries(content.details);
    if (entries.length) {
      const list = document.createElement("dl");
      for (const [label, value] of entries) {
        const dt = document.createElement("dt");
        dt.textContent = label;
        const dd = document.createElement("dd");
        dd.textContent = String(value);
        list.append(dt, dd);
      }
      dialog.append(list);
    } else {
      exact.open = true;
    }

    const confirmBtn = document.createElement("button");
    confirmBtn.textContent = content.confirm;
    confirmBtn.addEventListener("click", () => dialog.close("confirm"));
    const declineBtn = document.createElement("button");
    declineBtn.className = "assistant-decline";
    declineBtn.textContent = content.decline;
    declineBtn.addEventListener("click", () => dialog.close("decline"));
    dialog.addEventListener("close", () => {
      dialog.remove();
      resolve(dialog.returnValue === "confirm");
    });
    dialog.append(exact, confirmBtn, declineBtn);
    document.body.append(dialog);
    dialog.showModal();
  }

  static keepFocusInChat() {
    if (document.activeElement === document.body || document.activeElement === null) {
      document.querySelector("#ns-input")?.focus();
    }
  }
}

if (typeof window !== "undefined") {
  await AssistantMount.start();
}
