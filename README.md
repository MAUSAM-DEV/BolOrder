# BolOrder 2.0

BolOrder is a local-first, voice-first operating workspace for Indian microbusinesses. Home bakers, tailors, craft sellers and independent shops can turn a conversation into a reviewed order, then manage customers, products, pickups and recorded payments from one responsive app.

## What it does

- **Voice Assistant:** Browser speech recognition in English (India) and Hindi, typed fallback, live microphone-level visualisation when Web Audio is available, editable order drafts, spoken readback and seller confirmation. Rule-based business commands can show pickups, balances and customer history. Mutating commands prepare a review action and wait for explicit approval.
- **Orders:** Search and filter orders; edit details; move through Draft, Confirmed, Preparing, Ready for Pickup, Completed and Cancelled using confirmed status changes; inspect an activity timeline.
- **Catalogue:** Add, edit, search, filter, archive and restore priced products; manage availability and aliases. Voice matching uses available catalogue entries and their current prices. Ambiguous matches require seller selection; an unknown product requires manual price entry. Archived products are retained.
- **Customers:** Add and edit customer records, search, prevent duplicate creation, and view order history, purchases, outstanding balances and last order date.
- **Schedule:** See today’s and tomorrow’s pickups, upcoming and overdue orders, preparation work and ready orders; filter by date.
- **Payments:** Record cash, UPI, bank transfer or other payments after seller review. View the ledger and calculate partial, paid and outstanding balances. This records what the seller says was received; it does not collect money or contact a payment network.
- **Overview and settings:** Business figures derive from saved orders and payments. Seller name, shop name, business type and preferred language are editable independently of customer and order records.
- **Motion and accessibility:** Motion for React powers restrained page, dialog, drawer and state transitions. Reduced-motion preferences are respected. The voice orb is a state-driven local visual fallback.

## Technology

React 19, Vite, JavaScript, Motion for React, custom responsive CSS, browser Web Speech and Web Audio APIs, LocalStorage, Docker Compose and Nginx. There is no backend, authentication service, paid API, LLM or external AI dependency.

## Requirements and local development

Use Node.js 20+ and npm.

```sh
npm install
npm run dev
```

Open the Vite URL, usually `http://localhost:5173`. Run tests and the production build with:

```sh
npm test
npm run build
```

## Docker

Docker with the Compose plugin is required. From this directory:

```sh
docker compose up --build
```

Then open [http://localhost:8080](http://localhost:8080). The production bundle is served by Nginx. Stop with `Ctrl+C`; `docker compose down` removes the container. The Dockerfile, Compose file and Nginx configuration are included.

## Environment variables and API keys

The app runs without `.env` and without API keys. `.env.example` contains only the optional placeholder `VITE_APP_NAME`; copy it to `.env` only to change the displayed app name. No secrets should be placed in frontend environment variables.

## Voice and browser limitations

Speech recognition support and language packs vary by browser. Recognition normally needs a secure context (HTTPS or `localhost`) and microphone permission. Web Speech Recognition may send audio to a browser vendor’s remote recognition service; BolOrder does not claim offline recognition. The app asks for microphone access after the seller starts voice capture, attempts to visualise the live level without routing microphone audio to speakers, stops tracks after recognition, and falls back to typed input if speech or visualisation is unavailable. Speech readback depends on the browser’s SpeechSynthesis implementation and installed voices. Hindi recognition quality depends on the selected browser’s Hindi support.

The orb currently renders through Motion for React. The original Rive authoring source at `rive/bolorder-voice/scene.rml` defines six states and view-model properties for voice phase and microphone level, and passes the official Rive CLI verifier. This environment could not export and runtime-test a `.riv`: the CLI's local publish command requires a Rive login, and headless rendering cannot create a graphics context on this host. No fake `.riv` or unused Rive runtime is included. See [Rive's React runtime docs](https://rive.app/docs/runtimes/react/react) and [CLI command reference](https://rive.app/docs/cli/reference/commands) for the integration path once the asset can be exported and tested.

## Local data and privacy

Business data is stored in the current browser’s LocalStorage on the current device. It is not synced, backed up, encrypted by BolOrder, or shared across browsers or devices. Clearing browser data removes it. The app uses versioned, idempotent migrations and preserves legacy order identifiers, names, totals, statuses and profile settings. Legacy rupee advances are migrated to deterministic payment-ledger entries once. New payment calculations use integer paise. If saved data is malformed, inaccessible or from a newer schema, the app reports a storage error and disables writes instead of silently replacing it.

Storage keys include `bolorder.orders.v1`, `bolorder.profile.v1`, `bolorder.products.v1`, `bolorder.customers.v1`, `bolorder.payments.v1` and `bolorder.schema.version`.

## Demonstration flow

1. Start the app and open Voice Assistant. Choose English (India), grant microphone access if desired, and say: “Add an order for Rina: two eggless chocolate cakes, Saturday pickup, 500 rupees advance.” Typing the same sentence follows the same draft flow.
2. Review the detected catalogue product and price, customer, quantity, pickup and advance. Select a product if the match is ambiguous, or enter a product and exact price manually. Correct a detail by editing it or saying “Change Rina’s order to three.” Read the order back, then explicitly confirm it.
3. Open Catalogue, Customers, Schedule or Payments to inspect saved local records. Record a partial payment and confirm its review. Try “Show today’s pickups,” “Show pending payments,” or “Find Rina’s previous orders.” A voice-detected status change or payment remains a draft until approved.
4. Refresh the browser to verify persistence. To try the containerized production serving, use the Docker command above and open port 8080.
