# BolOrder competition submission kit

## Three-minute video storyboard

| Time | Screen and action | Narration |
| --- | --- | --- |
| 0:00–0:18 | Show overview and shop identity. | “BolOrder is a local-first order workspace for India's home bakers, tailors and independent makers. It turns details from a conversation into an order the seller can review.” |
| 0:18–0:58 | Open Voice Assistant; choose English (India); speak or type the Rina sample order. Show the live listening state, transcript, catalogue match and draft. | “I can speak or type. When browser microphone and speech support are available, the live level visual responds to the microphone. BolOrder prepares a draft; it never confirms it for me.” |
| 0:58–1:18 | Play the spoken readback; correct the quantity to three; show updated draft and seller confirmation. | “I hear the details back, correct them, then explicitly confirm. The catalogue price is copied into this order so later catalogue edits do not rewrite its history.” |
| 1:18–1:43 | Open Orders; edit an order, show its timeline and move it through a confirmed lifecycle action. | “Orders keep their customer and price snapshot, notes, status and activity history. Important status changes require seller action.” |
| 1:43–2:06 | Show Catalogue and Customers: search, price/availability, customer history. | “Products and customers are managed on-device. Existing customers can be linked while preparing an order, with duplicate checks.” |
| 2:06–2:31 | Show Schedule and Payments; record a partial payment and approve its review. | “The schedule comes from saved orders. Payments are records of money the seller says was received; BolOrder does not collect or process money.” |
| 2:31–2:48 | Show a read-only voice query and an unconfirmed action review. | “Local rule-based commands can answer supported queries. Any command that changes an order or payment waits for approval.” |
| 2:48–3:00 | Show settings, refresh persistence, close on BolOrder. | “BolOrder stores business data in this browser. Voice recognition depends on browser support and may use a remote recognition service. The prototype runs without paid APIs.” |

Use the sample data or a clearly labelled demo profile. Do not show real customer contact details. Avoid presenting sample records as business results or impact metrics.

## Live demonstration script

1. Start BolOrder and open **Voice Assistant**. Select English (India). If the current browser supports speech recognition and microphone access, grant permission after pressing **Start speaking**; otherwise type: “Add an order for Rina: two eggless chocolate cakes, Saturday pickup, 500 rupees advance.”
2. Show the matched product, snapshot price, customer selection, quantity and pickup. Correct it with “Change Rina's order to three” or the manual form. Play the readback, then explicitly confirm the draft.
3. Open **Orders**, inspect the activity history, edit the order, and make one confirmed status transition.
4. Open **Payments**, prepare and approve a partial payment record. Point out the outstanding balance and payment history.
5. Visit **Catalogue**, **Customers** and **Schedule**, demonstrating a real search/filter on each.
6. Run “Show today's pickups” and show a payment/status mutation as a pending seller review. Cancel or approve deliberately.
7. Refresh to show LocalStorage persistence. Close by showing that data stays in this browser and is not synced.

## Pitch deck content outline

1. **BolOrder** — a voice-first operating workspace for India's microbusinesses.
2. **The workflow** — order details arrive in conversations and need to become clear, reviewable work.
3. **Product** — capture by voice or text, catalogue-aware drafts, readback, correction and explicit confirmation.
4. **Daily operations** — saved orders, customers, products, schedule, lifecycle and payment ledger.
5. **Trust and control** — seller approves mutations; historical price snapshots; local persistence; no payment processing.
6. **Technology** — React/Vite, browser speech and audio APIs, Motion, LocalStorage, Docker/Nginx; no paid API dependency.
7. **Demo and limitations** — show the workflow; disclose browser-dependent recognition, possible remote recognition service, local-only data and the current Motion fallback pending a compiled/tested Rive asset.
8. **Next validation** — test on target phones and browsers, verify microphone/readback behavior, run Docker on the submission machine, and gather real seller feedback before making impact claims.

## Final manual submission checklist

- [ ] Run `npm test` and `npm run build` on the final commit.
- [ ] Run `docker compose up --build` on the target Mac and check `http://localhost:8080`.
- [ ] Test on target desktop and mobile browsers: microphone prompt, denial, live analyser level, speech failure, Hindi/English, readback, typed fallback and reduced motion.
- [ ] Check create/correct/confirm, order editing and status, customer/product matching, payment review, schedule, search, and refresh persistence.
- [ ] Review `README.md`, `SUBMISSION.md`, `.env.example`, Docker/Nginx files and `.gitignore`; confirm no local `.env`, secrets, build output or dependencies are staged.
- [ ] Record and review the three-minute walkthrough. Keep personal/customer data out of the recording.
- [ ] Review the Scaler x Wispr Flow Round 2 rules and fill any current submission form fields manually.
- [x] Publish the source repository to GitHub: https://github.com/MAUSAM-DEV/BolOrder (default branch: `main`, final verified commit: `66b4a71`).
- [ ] Record and review the three-minute walkthrough. Keep personal/customer data out of the recording.
- [ ] Upload the demo video to YouTube (public or unlisted as permitted by the current competition rules).
- [ ] Review the Scaler x Wispr Flow Round 2 requirements and complete the official submission form manually.

**Current status (30 November 2026):** The BolOrder source repository is published on GitHub. The pitch deck and three-minute demo script are prepared separately. The demo video has not yet been recorded or uploaded, and the official competition submission form has not been submitted.
