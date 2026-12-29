# Devpost Submission Kit — Open Agentic Web Challenge ($10,000 Cash Pool)

- **Challenge:** Open Agentic Web Challenge (Cognizant AI Lab, Mozilla, MIT Media Lab NANDA, AWS)
- **Deadline:** January 11, 2027 (16:00 UTC / 23:00 WIB)
- **Eligibility:** Global (Indonesia eligible), solo builder allowed, $0 entry fee
- **Prizes:** 1st Place $5,000 USD · 2nd Place $3,000 USD · 3rd Place $2,000 USD + Mozilla Otari credits

---

## Step 1 — Deploy Live URL Free in 60 Seconds (GitHub Pages)
1. Create a new public GitHub repo named **`commons-bench`** at https://github.com/new (under your GitHub account `rezaabangkuy`).
2. Upload all files inside this `commons-bench/` folder to the `main` branch (or run `git push` from this folder).
3. Go to **Settings → Pages → Build and deployment → Source: Deploy from a branch (`main` / `/ (root)`) → Save**.
4. Wait ~60 seconds. Your live HTTPS Open Agentic Website URL is:
   `https://rezaabangkuy.github.io/commons-bench/`
   *(GitHub Pages automatically serves HTTPS + `Access-Control-Allow-Origin: *` so `agent-manifest.json` and `commons_bench.network.json` pass every Stage 1 CORS check!)*

---

## Step 2 — Paste Into Devpost Submission Form

### Project Name
`CommonsBench — Open Agentic Community Tool Library & Repair Co-op`

### Tagline
`An open, browser-native 3-agent tool library & repair café where neighbors borrow tools for $0 and reserve mentored repair benches with human-confirmed actions.`

### Built With
`javascript`, `html5`, `css3`, `open-agentic-web`, `neuro-san`, `cruse`, `github-pages`, `node.js`

### Inspiration
Over 2,000 community tool libraries and repair cafés worldwide keep repairable furniture, appliances, and bicycles out of landfills—yet most still run on static PDFs and brittle spreadsheets. Visitors often don't know which tool fixes a snapped dining chair or dead kettle, whether they need a safety orientation, or which mentored repair bench is open. We wanted to prove that the **Open Agentic Web** can make circular-economy neighborhood infrastructure immediately accessible to both humans and interoperable peer agents—with zero server cost and zero walled-garden lock-in.

### What It Does
**CommonsBench** is a complete, static-hosted Open Agentic Website for a neighborhood Tool Library & Repair Co-op:
- **Full Standalone Workshop UI:** Live searchable catalog of 10 tools across 5 trades (Woodworking, Electrical, Plumbing, Bike Repair, Sewing & Fabric), live mentored repair bench schedule, interactive Project Kit drawer, reservation checkout, and Manage My Reservation lookup/cancellation.
- **3-Agent Browser Runtime (`commons_bench.hocon`):**
  1. **`commons_steward`** (front agent, CRUSE-enabled): translates plain-language repair problems into grounded actions and delegates cleanly.
  2. **`repair_advisor`** (read-only specialist): searches live stock and bench slots, computes exact refundable deposits, total kit weight, due dates, and free 10-minute safety orientation needs.
  3. **`lending_clerk`** (isolated irreversible desk): handles `place_reservation` and `cancel_reservation` behind mandatory pre-flight checks and custom browser `<dialog>` confirmation modals.
- **Cross-Origin Interoperability (`bridge/bridge-actions.js`):** Publishes 4 strictly public read actions (`callerOrigins: ["*"]`) through the official action bridge so peer Open Agentic Websites (such as local hardware stores or community event portals) can query live tool availability without touching private member records.
- **Built-in Open Agentic Web Spec Inspector:** One button in the hero opens a live side-by-side viewer of `agent-manifest.json` and the compiled 3-agent graph so visitors and developers can inspect conformance in real time.

### How We Built It
We engineered a zero-dependency ES-module domain engine (`js/library-engine.js`) shared identically across the manual browser UI (`js/app.js`), the local page actions (`site-actions.js`), and the cross-origin action bridge (`bridge/bridge-actions.js`). Using the official `cognizant-ai-labs/agentic-web` browser runtime and `build_network.mjs`, we compiled our 3-agent HOCON definition into `commons_bench.network.json` and all `.well-known/` discovery manifests, then verified every rule with Node unit tests and the official Stage 1 `conformance/check_site.mjs` harness.

### Challenges We Ran Into
1. **Separating read-only advice from irreversible commitments:** Keeping `place_reservation` and `cancel_reservation` isolated in `lending_clerk` while requiring `expectedFeeCents` pre-flight verification ensures an agent can never silently forfeit a same-day `$5.00` bench cancellation fee without explicit visitor consent.
2. **Guaranteeing zero drift between manual UI and agent actions:** By routing every button click and every `website_*` tool through the exact same `App.page` methods, stock counts, staged kits, and live activity logs stay 100% synchronized.

### Accomplishments That We're Proud Of
- **100% Stage 1 Conformance Pass** verified locally with the official `conformance/check_site.mjs` browser and file test suite.
- **Zero-cost, zero-backend static deployment** (works on ordinary GitHub Pages with BYOK LLM routing: Otari, OpenAI, OpenRouter, Anthropic, or local Ollama).
- **Reusable Open Agentic Web pattern** demonstrating multi-agent delegation, CRUSE UI widgets, explicit `sly_data` scoping (`["reservation_code"]`), and safe public read bridging.

### What's Next
Connecting CommonsBench to peer community sites (neighborhood spare-parts suppliers and weekend Repair Café event calendars) via `links.json` consent cards so a visitor can diagnose a broken appliance, borrow tools, and locate replacement parts across independent open websites in one conversation.

---

## Step 3 — 90-Second YouTube Demo Video Script (Record Your Own Screen + Voice!)
*(Devpost rules require a short YouTube video under 2 minutes explained directly by you, not an AI voice.)*

- **0:00–0:15 (Intro & Hero):** Open `https://rezaabangkuy.github.io/commons-bench/` in Microsoft Edge. Say: *"Hi, I built CommonsBench—an Open Agentic Community Tool Library and Repair Co-op built for the Open Agentic Web Challenge."* Click **"Inspect Open Agentic Web Spec"** to show `agent-manifest.json` and the 3-agent network live.
- **0:15–0:40 (Manual UI + Live Sync):** Scroll through the Tool Library cards and Mentored Repair Benches. Click **Add to Kit** on the Orbital Sander and show the Project Kit calculating the `$0` rental fee and refundable deposit live. Look up sample reservation `CB-8V2K` (last name `Okafor`) to show the `$5.00` same-day bench cancellation fee guard.
- **0:40–1:15 (3-Agent AI Steward in Browser):** Scroll to **Ask CommonsBench Steward**, show the 3 agents (`commons_steward`, `repair_advisor`, `lending_clerk`) and the BYOK AI Model Settings (Otari / OpenAI / OpenRouter). Ask a sample repair question (or demonstrate staging a kit and triggering the human confirmation `<dialog>` before `place_reservation` executes).
- **1:15–1:30 (Wrap-up):** Show `agent-manifest.json` and mention it passes the official Stage 1 conformance checker (`check_site.mjs`) and runs statically on GitHub Pages with zero backend.
