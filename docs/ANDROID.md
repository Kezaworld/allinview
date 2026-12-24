# AllinView Android (Samsung / Google Play) — started Dec 23, 2026

Authorized by Clare Dec 23, 2026, after iOS approval the same day.
**Preview first. Nothing submitted, no $25 Play fee paid.**

## Done
- `@capacitor/android` 7.6.11 added; `npx cap add android` (appId `com.allinview.app`, versionCode 1, versionName 1.0, minSdk 23, target/compileSdk 35).
- Icons (all densities + adaptive foreground + round) and splash screens generated from the existing AllinView iOS icon/splash only. Play listing icon: `docs/play-store-icon-512.png`.
- Paywall layer (`src/lib/storekit.ts`) is platform-aware: StoreKit on iOS, Google Play Billing on Android; store wording in `src/App.tsx` switches App Store/Google Play. Prices unchanged: first month free, then $0.99/month or $11.99/year.
- Native Play Billing plugin: `android/app/src/main/java/com/allinview/app/AllinViewPlayBillingPlugin.java` (billing 7.1.1), registered in `MainActivity`, `com.android.vending.BILLING` permission. API names verified against the billing 7.1.1 AAR. **Untested on a device.**
- Privacy link in-app now points to the live https://kezaworld.github.io/allinview-pages/privacy.html (was an old muse.ai link). Android terms link points to Support until a terms page is published (`docs/terms-draft.html` drafted, not published).
- Preview unlock: build with `VITE_ALLINVIEW_PREVIEW=1` so Clare can open the full app on her Samsung before Play products exist. **Never set this for a release/Play build.**
- Codemagic workflows added: `android-preview-apk` (debug APK, preview flag) and `android-release-aab` (unsigned AAB, no preview flag). Free tier only; never enable pay-as-you-go without Clare's explicit yes.
- Web build passes (`npm run build`), including preview-flag build; `npx cap sync android` clean; no ReceiptRoam/Keza Split strings in Android/src.

## Local APK attempt (blocked in this VM)
JDK 21 + Android SDK 35 + Gradle 8.11.1 were assembled under `~/workspace/.android-toolchain`, but Gradle's daemon client cannot connect over loopback in this VM ("Could not receive a message from the daemon", unexpected type tag), and Java proxy tunneling fails for sdkmanager. So no local APK yet — use the Codemagic `android-preview-apk` workflow, or retry locally if the VM network changes.

## Next steps needing Clare
1. **Preview:** run Codemagic `android-preview-apk`, install the debug APK on her Samsung Galaxy S25 Ultra, confirm icon/splash/app. (Installing needs "install unknown apps" allowed for the file source.)
2. **Google Play developer account:** $25 one-time fee — needs Clare's explicit approval + her Google account/identity verification. Not paid.
3. After account exists: create app `com.allinview.app`, subscriptions `com.allinview.app.monthly` ($0.99/mo) and `com.allinview.app.yearly` ($11.99/yr), each with a 1-month free-trial offer (plugin uses the first eligible offer); privacy policy URL above; data-safety form (no data collected); publish terms page from `docs/terms-draft.html` after Clare approves wording.
4. Release signing keystore (create + back up safely; losing it blocks updates), signed AAB, internal testing track first, then production. Personal Play accounts may require closed testing with testers before production — check at account creation.
