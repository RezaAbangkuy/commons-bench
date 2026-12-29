import test from "node:test";
import assert from "node:assert/strict";
import { registerActions } from "../site-actions.js";
import { registerActions as registerBridgeActions } from "../bridge/bridge-actions.js";
import { AssistantMount } from "../site.js";

function collectActions(registerFn) {
  const map = new Map();
  registerFn({ register: (def) => map.set(def.name, def) });
  return map;
}

test("all 8 site actions register with expected effects", () => {
  const actions = collectActions(registerActions);
  assert.equal(actions.size, 8);
  assert.equal(actions.get("get_coop_state").effect, "read");
  assert.equal(actions.get("stage_kit").effect, "write");
  assert.equal(actions.get("place_reservation").effect, "irreversible");
  assert.equal(actions.get("cancel_reservation").effect, "irreversible");
});

test("bridge shares strictly public read actions", () => {
  const bridge = collectActions(registerBridgeActions);
  assert.equal(bridge.size, 4);
  for (const def of bridge.values()) {
    assert.equal(def.effect, "read");
    assert.equal(def.availability, "bridge");
  }
  const state = bridge.get("get_coop_state").execute();
  assert.ok(state.tools.length >= 10);
  assert.equal("latestReservation" in state, false);
});

test("search, quote, stage, reserve, and cancel flow updates live stock accurately", () => {
  const actions = collectActions(registerActions);
  const wood = actions.get("search_tools").execute({ category: "Woodworking", availableOnly: true });
  assert.equal(wood.ok, true);
  assert.ok(wood.count >= 4);

  const quote = actions.get("quote_kit").execute({
    toolIds: ["orbital-sander", "bar-clamp-set"],
    benchSlotId: "bench-wood-thu",
    days: 3,
    pickupDate: "2027-01-07",
  });
  assert.equal(quote.ok, true);
  assert.equal(quote.depositCents, 3500);
  assert.equal(quote.dueDate, "2027-01-10");

  const staged = actions.get("stage_kit").execute({
    toolIds: ["orbital-sander", "bar-clamp-set"],
    benchSlotId: "bench-wood-thu",
    days: 3,
    pickupDate: "2027-01-07",
  });
  assert.equal(staged.ok, true);

  const beforeStock = actions.get("get_coop_state").execute().tools.find((t) => t.id === "orbital-sander").available;
  const placed = actions.get("place_reservation").execute({
    toolIds: ["orbital-sander", "bar-clamp-set"],
    benchSlotId: "bench-wood-thu",
    days: 3,
    pickupDate: "2027-01-07",
    pickupWindow: "13:00–16:00",
    firstName: "Maya",
    lastName: "Lin",
    email: "maya.lin@example.com",
    projectNote: "Chair leg repair",
  });
  assert.equal(placed.ok, true);
  assert.match(placed.reservation.code, /^CB-/);

  const afterStock = actions.get("get_coop_state").execute().tools.find((t) => t.id === "orbital-sander").available;
  assert.equal(afterStock, beforeStock - 1);

  const lookup = actions.get("look_up_reservation").execute({ code: placed.reservation.code, lastName: "Lin" });
  assert.equal(lookup.ok, true);
  assert.equal(lookup.cancellation.feeCents, 0);

  const cancelled = actions.get("cancel_reservation").execute({
    code: placed.reservation.code,
    lastName: "Lin",
    expectedFeeCents: 0,
  });
  assert.equal(cancelled.ok, true);

  const restoredStock = actions.get("get_coop_state").execute().tools.find((t) => t.id === "orbital-sander").available;
  assert.equal(restoredStock, beforeStock);
});

test("same-day bench cancellation enforces $5.00 expectedFeeCents guard", () => {
  const actions = collectActions(registerActions);
  const lookup = actions.get("look_up_reservation").execute({ code: "CB-8V2K", lastName: "Okafor" });
  assert.equal(lookup.ok, true);
  assert.equal(lookup.cancellation.feeCents, 500);

  const mismatch = actions.get("cancel_reservation").execute({
    code: "CB-8V2K",
    lastName: "Okafor",
    expectedFeeCents: 0,
  });
  assert.equal(mismatch.ok, false);

  const dialog = AssistantMount.dialogContent({
    action: "cancel_reservation",
    origin: "https://example.org",
    effect: "irreversible",
    arguments: { code: "CB-8V2K", lastName: "Okafor", expectedFeeCents: 500 },
  });
  assert.equal(dialog.refusal, undefined);
  assert.equal(dialog.confirm, "Cancel reservation");
  assert.match(dialog.details["Cancellation fee"], /\$5\.00/);
});
