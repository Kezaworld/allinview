# AllinView iPhone parity update — prepared Dec 31, 2026 — Clare approved TestFlight build; DO NOT submit for App Store review without her separate approval

## Audit result: Samsung v10–v32 are already in the shared code
AllinView is one React/Capacitor codebase (`src/App.tsx`, `src/App.css`,
`src/lib/*`). Every Samsung change was made in that shared code and pushed to
GitHub `Kezaworld/allinview` main, so an iOS build from main gets all of it —
no separate iPhone porting. Verified present in `src/` and in a fresh
`npm run build` bundle (Dec 31, 2026):

- v10 dark-blue Money Split, bigger light-blue collapse arrows
- v11 logo top-left + AllinView name, clean header (v12: no tagline/last-saved)
- v13/v17 Tips under Premium (Freedom/Peace/Wealth/Security/Options, Practical
  Tips 1–4), v21 intro removed, v22 Tip #1 A/B, v23 red Tips headings,
  v32 Self-Love with bold "Life is for the living."
- v14 Summary View dark-blue bar; v15 red 75%/15%/10%
- v16/v24 Saving Progress dark-blue bar, white text, collapsed
- v18 all sections/items collapsed on open
- v25 erase Yes/No confirmation; v26 Remove reminder (getPending + cancel)
- v27 "Saved automatically" line hidden (auto-save unchanged)
- v28 exact cents everywhere ($12,162.17, .00)
- v29 debts auto snowball order smallest→largest
- v30 bold Disposable income; v31 Mark paid / Mark unpaid inside each debt
- Earlier: auto-save, green savings progress bars, disposable oval
  light-green/light-red centered, section totals bold right

## iPhone-only differences (correct by design, keep)
- Store wording switches by platform (`src/lib/storekit.ts`): iOS shows
  "billed through the App Store", "your App Store account settings", and
  Apple Standard EULA; Android shows Google Play wording. No Google Play
  text reaches iPhone.
- Billing: StoreKit 2 (`AllinViewStoreKit.swift`, products
  com.allinview.app.monthly $0.99 / .yearly $11.99, first month free) vs
  Play Billing on Android. Same prices/trial.
- Native plugins: Preferences + LocalNotifications on both; plugin names
  differ per platform only.
- Icon/splash: iOS AppIcon-512@2x.png + splash in Assets.xcassets (same
  AllinView eye logo as Android launcher icons).
- Preview unlock (`VITE_ALLINVIEW_PREVIEW=1`) is Android-preview only —
  an iOS release build must NOT set it (paywall gate stays on).

## Gaps to fix before an iOS update build
1. Version: DONE Dec 31, 2026 — bumped to MARKETING_VERSION 1.1,
   CURRENT_PROJECT_VERSION 6. (Live build was 1.0 build 5, approved
   Dec 23, 2026, so build 5 must not be reused.) in
   `ios/App/App.xcodeproj/project.pbxproj` (both configs) before archiving.
2. `ios/App/App/public/` bundle on disk is stale (Nov 4) — `npx cap sync ios`
   in the build refreshes it from `dist/`; never archive without syncing.
3. Codemagic `ios-free-tier-test` workflow is unsigned verify-only: it does
   not archive, sign, or upload, and it does NOT run
   `scripts/register-storekit-plugin.py` after `cap sync ios` (sync wipes
   AllinViewStoreKit from packageClassList — without re-registering, JS
   cannot reach StoreKit and purchase/restore fail). A release workflow must
   add: register script, version bump check, archive with signing
   (App Store Connect API key already used for the live build — reuse the
   Codemagic integration, never Clare's Apple password/2FA), upload to
   TestFlight. Free-tier minutes only; no pay-as-you-go without Clare's yes.
4. README.md / codemagic.yaml header comments are stale (Nov, "not run",
   "untested") — the app is live since Dec 25, 2026; update comments when
   the release workflow is added so nobody is misled.

## Build steps (when Clare approves)
1. Confirm GitHub main = Samsung v32 src (App.tsx, App.css, lib/native.ts,
   lib/payoff.ts, lib/storekit.ts, lib/types.ts, lib/store.ts).
2. Version already bumped 1.1 (6) in project.pbxproj; upload it with codemagic.yaml + scripts/register-storekit-plugin.py.
3. Codemagic mac_mini_m2, Xcode 26: `npm ci`, `npm run build` (NO preview
   flag), `npx cap sync ios`, `python3 scripts/register-storekit-plugin.py`,
   guard greps (11.99 present, no ReceiptRoam/Keza Split crossover,
   "Self-Love" in bundle), pod install, archive Release, export IPA with
   App Store signing, upload to TestFlight.
4. TestFlight check (Abra or Clare's tester): all-collapsed open, cents,
   snowball order, Mark paid, Tips + Self-Love, Remove reminder,
   erase Yes/No, Premium shows App Store wording, sandbox purchase/restore.
5. Only after Clare approves the TestFlight build: create App Store version
   1.1, attach build 6, What's New below, submit for review. Auto-release
   setting: confirm with Clare (was on for 1.0).

## Suggested What's New (1.1)
"Cleaner and easier: dark-blue Summary and Saving Progress, debts in
snowball order with Mark paid inside each debt, exact cents everywhere,
a Remove reminder button, delete confirmation, and new Tips including
Self-Love — life is for the living."
