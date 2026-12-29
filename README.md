# CommonsBench — Open Agentic Community Tool Library & Repair Co-op

**CommonsBench** is a working, static-hosted **Open Agentic Website** implementing the Worldwide Agentic Web MVP Specification (`cognizant-ai-labs/agentic-web`). Visitors can browse borrowable neighborhood tools and mentored repair bench sessions manually, or collaborate directly in their browser with a **3-agent Neuro SAN network** grounded in live inventory and safeguarded by browser-enforced human confirmation dialogs.

## Open Agentic Web Architecture

- **Published manifests & discovery:** `agent-manifest.json`, `commons_bench.network.json`, `links.json`, `agent-mcp.json`, `.well-known/nsdeploy.json`, `.well-known/nsdeploy-agent.json`
- **3 collaborating agents (`commons_bench.hocon`):**
  1. `commons_steward` (front agent, CRUSE-enabled): understands household repair goals, stages project kits, looks up existing reservations, and orchestrates specialists.
  2. `repair_advisor` (read-only specialist): searches live tool inventory & open repair bench slots and calculates exact refundable deposits, weights, due dates, and safety orientation requirements.
  3. `lending_clerk` (irreversible actions desk): executes `place_reservation` and `cancel_reservation` with mandatory pre-flight checks and browser confirmation modals.
- **8 grounded site actions (`site-actions.js`):** `get_coop_state`, `search_tools`, `search_benches`, `quote_kit`, `stage_kit` (`write`), `look_up_reservation`, `place_reservation` (`irreversible`), `cancel_reservation` (`irreversible`).
- **Cross-origin public read bridge (`bridge/bridge-actions.js`):** shares 4 strictly public read actions (`callerOrigins: ["*"]`) so peer Open Agentic Websites can query CommonsBench inventory and bench schedules safely without exposing private member data.
- **Private context (`sly_data`):** explicitly scoped to `["reservation_code"]`.
- **Built-in Open Agentic Web Spec Inspector:** click **"Inspect Open Agentic Web Spec"** in the hero to inspect the live `agent-manifest.json` and 3-agent graph directly in the browser.

## Run Locally & Verify Conformance

Requires Node.js 22+ (zero npm installs):

```bash
# Run unit tests
node --test "tests/actions.test.mjs"

# Serve locally with CORS headers on agent files
node ../agentic-web-spec-ref/skills/agentify-website/scripts/serve_site.mjs . --port 8080

# Run the official Open Agentic Web Stage 1 conformance checker
node ../agentic-web-spec-ref/conformance/check_site.mjs http://127.0.0.1:8080/ --local-site --scripted-only
```

## Static Hosting (GitHub Pages / Vercel / Cloudflare Pages)

CommonsBench requires zero backend servers. Push this folder to a public GitHub repository and enable **GitHub Pages** (`main` branch, root `/`)—GitHub Pages serves HTTPS and `Access-Control-Allow-Origin: *` automatically for public static files.

## License

MIT License. Built with the open-source browser runtime from `cognizant-ai-labs/agentic-web`.
