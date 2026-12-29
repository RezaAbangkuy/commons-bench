// Registers CommonsBench's grounded operations with the Open Agentic Web browser runtime.
import { App } from "./js/app.js";
import { CoopData } from "./js/catalog-data.js";

const TOOL_IDS = CoopData.TOOLS.map((t) => t.id);
const BENCH_IDS = CoopData.BENCHES.map((b) => b.id);

class SiteActions {
  static registerActions(actions) {
    actions.register({
      name: "get_coop_state",
      description: "Read the complete CommonsBench state: tool catalog (ids, categories, refundable deposits, live stock, safety tiers, included accessories), upcoming repair bench slots, co-op policies, unsupported services, today's date, staged project kit, and latest reservation.",
      effect: "read",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: () => App.page.readState(),
    });

    actions.register({
      name: "search_tools",
      description: "Search borrowable tools by keyword, category, and stock availability. Changes nothing on the page.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          query: { type: "string", maxLength: 80, description: "Optional keywords such as 'chair', 'solder', 'kettle', or 'bike'." },
          category: { type: "string", enum: CoopData.CATEGORIES, description: "Optional category filter." },
          availableOnly: { type: "boolean", description: "When true, return only tools currently in stock." },
        },
      },
      execute: (args) => App.page.searchTools(args),
    });

    actions.register({
      name: "search_benches",
      description: "Find open mentored repair bench sessions by optional date (YYYY-MM-DD) or specialty. Changes nothing on the page.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          date: { type: "string", format: "date", description: "Optional date filter YYYY-MM-DD." },
          specialty: { type: "string", enum: CoopData.CATEGORIES, description: "Optional bench specialty." },
        },
      },
      execute: (args) => App.page.searchBenches(args),
    });

    actions.register({
      name: "quote_kit",
      description: "Calculate exact refundable deposit, due date, weight, and safety orientation requirement for a set of tools and/or a repair bench slot. Changes nothing on the page.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["toolIds", "days", "pickupDate"],
        properties: {
          toolIds: { type: "array", maxItems: 4, items: { type: "string", enum: TOOL_IDS }, description: "Up to 4 unique tool IDs." },
          benchSlotId: { type: "string", enum: BENCH_IDS, description: "Optional repair bench slot ID." },
          days: { type: "integer", minimum: 1, maximum: 7, description: "Loan length in days (1 to 7)." },
          pickupDate: { type: "string", format: "date", description: "Pickup date YYYY-MM-DD." },
        },
      },
      execute: (args) => App.page.quoteKit(args),
    });

    actions.register({
      name: "stage_kit",
      description: "Put a recommended set of tools and optional repair bench slot into the visitor's Project Kit on the page so they can review or adjust it. Does not place a reservation.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["toolIds", "days", "pickupDate"],
        properties: {
          toolIds: { type: "array", maxItems: 4, items: { type: "string", enum: TOOL_IDS }, description: "Up to 4 unique tool IDs." },
          benchSlotId: { type: "string", enum: BENCH_IDS, description: "Optional repair bench slot ID." },
          days: { type: "integer", minimum: 1, maximum: 7, description: "Loan length in days (1 to 7)." },
          pickupDate: { type: "string", format: "date", description: "Pickup date YYYY-MM-DD." },
          pickupWindow: { type: "string", enum: CoopData.PICKUP_WINDOWS, description: "Optional pickup window." },
          projectNote: { type: "string", maxLength: 240, description: "Short summary of what the visitor is repairing." },
        },
      },
      execute: (args) => App.page.stageKit(args),
    });

    actions.register({
      name: "look_up_reservation",
      description: "Look up an existing reservation by confirmation code (CB-XXXX) and last name, including today's cancellation fee in cents (cancellation.feeCents). Changes nothing on the page.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["code", "lastName"],
        properties: {
          code: { type: "string", minLength: 4, maxLength: 12, description: "Confirmation code such as CB-4M9R." },
          lastName: { type: "string", minLength: 1, maxLength: 60, description: "Member last name on the reservation." },
        },
      },
      execute: (args) => App.page.lookUpReservation(args.code, args.lastName),
    });

    actions.register({
      name: "place_reservation",
      description: "Confirm and lock a tool kit and/or repair bench reservation. Decrements live stock and issues a CB-XXXX confirmation code. The browser opens a confirmation dialog before this runs.",
      effect: "irreversible",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["toolIds", "days", "pickupDate", "pickupWindow", "firstName", "lastName", "email"],
        properties: {
          toolIds: { type: "array", maxItems: 4, items: { type: "string", enum: TOOL_IDS }, description: "Up to 4 unique tool IDs." },
          benchSlotId: { type: "string", enum: BENCH_IDS, description: "Optional repair bench slot ID." },
          days: { type: "integer", minimum: 1, maximum: 7, description: "Loan length in days (1 to 7)." },
          pickupDate: { type: "string", format: "date", description: "Pickup date YYYY-MM-DD." },
          pickupWindow: { type: "string", enum: CoopData.PICKUP_WINDOWS, description: "Pickup window chosen by the visitor." },
          firstName: { type: "string", minLength: 1, maxLength: 60, description: "Visitor first name." },
          lastName: { type: "string", minLength: 1, maxLength: 60, description: "Visitor last name." },
          email: { type: "string", minLength: 3, maxLength: 120, description: "Visitor email for desk record." },
          projectNote: { type: "string", maxLength: 240, description: "Optional description of the repair project." },
        },
      },
      execute: (args) => App.page.placeReservation(args),
    });

    actions.register({
      name: "cancel_reservation",
      description: "Cancel a confirmed reservation and return tools and bench seats to stock. Always call website_look_up_reservation first in the same turn and pass cancellation.feeCents as expectedFeeCents. The browser asks the visitor to confirm before this runs.",
      effect: "irreversible",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["code", "lastName", "expectedFeeCents"],
        properties: {
          code: { type: "string", minLength: 4, maxLength: 12, description: "Confirmation code such as CB-4M9R." },
          lastName: { type: "string", minLength: 1, maxLength: 60, description: "Member last name." },
          expectedFeeCents: { type: "integer", minimum: 0, maximum: 100000, description: "Exact cancellation.feeCents returned by website_look_up_reservation." },
        },
      },
      execute: (args) => App.page.cancelReservation(args.code, args.lastName, args.expectedFeeCents),
    });
  }
}

export const registerActions = SiteActions.registerActions;
