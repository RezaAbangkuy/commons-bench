// Public read-only actions shared cross-origin with peer Open Agentic Websites via the action bridge.
// Returns strictly public catalog, bench schedule, and deposit quotes—never private member records.
import { CoopData } from "../js/catalog-data.js";
import { LibraryEngine } from "../js/library-engine.js";

const TOOL_IDS = CoopData.TOOLS.map((t) => t.id);
const BENCH_IDS = CoopData.BENCHES.map((b) => b.id);

class BridgeActions {
  static CALLERS = ["*"];

  static freshEngine() {
    return new LibraryEngine();
  }

  static registerActions(actions) {
    actions.register({
      name: "get_coop_state",
      description: "Read public CommonsBench tool catalog, open repair bench slots, policies, and today's date.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.CALLERS,
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: () => {
        const s = BridgeActions.freshEngine().readState();
        return { coop: s.coop, policies: s.policies, tools: s.tools, benches: s.benches };
      },
    });

    actions.register({
      name: "search_tools",
      description: "Search public borrowable tools by keyword, category, and stock availability.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.CALLERS,
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          query: { type: "string", maxLength: 80 },
          category: { type: "string", enum: CoopData.CATEGORIES },
          availableOnly: { type: "boolean" },
        },
      },
      execute: (args) => BridgeActions.freshEngine().searchTools(args),
    });

    actions.register({
      name: "search_benches",
      description: "Find open mentored repair bench sessions by date or specialty.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.CALLERS,
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          date: { type: "string", format: "date" },
          specialty: { type: "string", enum: CoopData.CATEGORIES },
        },
      },
      execute: (args) => BridgeActions.freshEngine().searchBenches(args),
    });

    actions.register({
      name: "quote_kit",
      description: "Calculate refundable deposit, due date, weight, and safety orientation requirement for a public tool kit.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.CALLERS,
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["toolIds", "days", "pickupDate"],
        properties: {
          toolIds: { type: "array", maxItems: 4, items: { type: "string", enum: TOOL_IDS } },
          benchSlotId: { type: "string", enum: BENCH_IDS },
          days: { type: "integer", minimum: 1, maximum: 7 },
          pickupDate: { type: "string", format: "date" },
        },
      },
      execute: (args) => BridgeActions.freshEngine().quoteKit(args),
    });
  }
}

export const registerActions = BridgeActions.registerActions;
