# Market Junction — Google Play & Apple App Store Deployment Guide

The mobile apps are **Capacitor** shells (`android/`, `ios/`, `capacitor.config.ts`)
that load the live store at `https://marketjunctionlib.store`. One codebase serves
web, Android, and iOS — every web deploy updates the apps instantly; native builds
are only needed for store submissions and native changes.

- **App name:** Market Junction
- **Bundle / package ID:** `com.marketjunction.store`
- **Web URL:** https://marketjunctionlib.store
- **Privacy policy:** https://marketjunctionlib.store/pages/privacy
- **Terms:** https://marketjunctionlib.store/pages/terms
- **Support:** support@marketjunction.store · +231 775 592 486

---

## 0. Store-ready assets already in the repo

| Asset | Location |
|---|---|
| App icon (1024×1024) | `store-assets/icon-1024.png` (also `assets/icon.png` → generated into `android/` + `ios/`) |
| Feature graphic (1024×500) | `store-assets/feature-graphic-1024x500.jpg` |
| Splash screen (2732×2732) | `assets/splash.png` → generated into both platforms |
| Android project | `android/` (open with Android Studio) |
| iOS project | `ios/` (open with Xcode) |
| PWA manifest | `public/manifest.json` (installable web app too) |
| Asset Links (Android verification) | `https://marketjunctionlib.store/.well-known/assetlinks.json` |
| App Site Association (iOS links) | `https://marketjunctionlib.store/.well-known/apple-app-site-association` |

Regenerate icons/splashes after changing `assets/icon.png` / `assets/splash.png`:

```bash
npm run cap:assets
```

Screenshots are **not** in the repo — capture them from a device/emulator running
the app (see each store section for required sizes).

---

## 1. Accounts you must create first

| Store | Account | Cost | Notes |
|---|---|---|---|
| Google Play | Google Play Console (play.google.com/console) | **US$25 one-time** | Needs a Google account; verify identity (may take days). |
| Apple | Apple Developer Program (developer.apple.com) | **US$99/year** | individual or organization; ID verification required. Organization needs a D-U-N-S number. |

Do this first — identity verification is the slowest step.

---

## 2. Google Play (Android) — step by step

### 2.1 Signing key (create once, back it up!)
Play requires every APK/AAB signed with the same upload key forever. Losing it
means you can never update the app again (you'd have to publish a new listing).

```bash
cd android
keytool -genkey -v -keystore upload-keystore.jks -keyalg RSA -keysize 2048 -validity 10000 -alias upload
# answer prompts; REMEMBER the passwords; store the file + passwords in a password manager / offline backup
```

Wire it into the build:

```bash
cp keystore.properties.example keystore.properties   # then edit passwords (git-ignored)
```

In `android/app/build.gradle`, add the signing config (see snippet in §5).

### 2.2 Build the release bundle (AAB)

Option A — Android Studio: open `android/`, **Build → Build App Bundle(s)…**,
choose release + your upload key.

Option B — command line (needs Android SDK installed):

```bash
cd android && ./gradlew bundleRelease
# output: android/app/build/outputs/bundle/release/app-release.aab
```

Before building, sync the web shell after any `capacitor.config.ts` change:

```bash
npm run cap:sync:android
```

Versioning: bump `versionCode` (integer, must increase every upload) and
`versionName` in `android/app/build.gradle`.

### 2.3 Verify app links (optional but recommended)

After your first Play upload you'll get a **SHA-256 certificate fingerprint**
(Play Console → Test and release → App integrity). In Vercel, set:

- `PLAY_SHA256_FINGERPRINT` — that fingerprint (add the Play **App signing** fingerprint too, comma-separated)
- `PLAY_PACKAGE_NAME` — `com.marketjunction.store` (already the default)

Redeploy so `/.well-known/assetlinks.json` serves it. This lets links to
`marketjunctionlib.store` open in the app instead of the browser.

### 2.4 Create the listing in Play Console

1. **Create app** → name "Market Junction", language English, type App, category **Shopping**, free.
2. **Store listing:**
   - Short description (≤80 chars): e.g. "Shop Liberia's marketplace — fashion, electronics & more, delivered fast."
   - Full description: marketplace pitch (local sellers, MTN/Orange/card payments, fast delivery).
   - Icon: `store-assets/icon-1024.png`
   - Feature graphic: `store-assets/feature-graphic-1024x500.jpg`
   - Screenshots: phone screenshots (min 2; capture the running app: home, product, checkout, wallet), 7" and 10" tablet optional.
3. **Privacy policy URL:** `https://marketjunctionlib.store/pages/privacy`
4. **App access:** if reviewers need login, provide the demo credentials (see §4) — the app is fully browseable without login; checkout requires an account by design.
5. **Ads:** declare "No ads" (the app shows none). **Content rating:** complete the questionnaire (marketplace; user-generated content = sellers' listings → answer accordingly). **Target audience:** 18+ (or 13+ without directed-to-children) — payments/features are adult-oriented.
6. **Data safety section** — honest answers for this app:
   - *Data collected:* Name, email, phone, addresses (delivery), payment info (processed by Winlib — card details go to the payment processor, not stored), device/other identifiers (visitor analytics).
   - *Data shared:* payment processors (Winlib), delivery companies (name/phone/address for delivery only).
   - *Security:* data encrypted in transit (HTTPS), account deletion available in-app (Settings → Delete account).
7. **Data deletion:** Play requires a web link for account deletion requests too — the in-app path is Settings → Delete account for customer/seller/delivery; also confirm requests sent to support@marketjunction.store are honoured by deleting/anonymizing the account.
8. **Upload the AAB** (Production → Create release), add release notes, roll out.
9. **Review** typically takes 1–3 days. Answer reviewer questions in-console.

### 2.5 After approval

Watch for policy emails; keep `versionCode` increasing per release; from then on,
native updates only when store rules or native config change — content/auth/payments
update from web deploys.

---

## 3. Apple App Store (iOS) — step by step

### 3.1 Certificates & identifiers (developer.apple.com)

1. **Certificates:** create an *Apple Distribution* certificate (download + install in Xcode/Keychain).
2. **Provisioning profile:** create an App Store profile for bundle ID `com.marketjunction.store`.
3. **App ID:** register `com.marketjunction.store` (automatic signing in Xcode can do 1–3 if your Apple account is signed into Xcode).

### 3.2 Build in Xcode

```bash
npm run cap:sync:ios
npm run cap:open:ios     # opens Xcode
```

1. Select the **App** target → Signing & Capabilities:
   - Team = your Apple Developer team
   - Bundle Identifier = `com.marketjunction.store`
   - Automatically manage signing ON
2. **Product → Archive.** Export compliance is pre-answered in `Info.plist`
   (`ITSAppUsesNonExemptEncryption = false` — only standard HTTPS crypto is used).
3. In the Organizer, **Distribute App → App Store Connect**, upload the build.

Versioning: bump `MARKETING_VERSION` (e.g. 1.0.0) and `CURRENT_PROJECT_VERSION`
(build number, must increase) in Xcode; TestFlight uploads use the build number.

### 3.3 Universal links (optional)

In App Store Connect take your **Team ID + bundle ID** (`TEAMID.com.marketjunction.store`),
set Vercel env `APPLE_APP_ID`, redeploy. `/.well-known/apple-app-site-association`
then serves it automatically.

### 3.4 Create the app in App Store Connect

1. **My Apps → New App:** platform iOS, name "Market Junction", primary language English, bundle ID `com.marketjunction.store`, SKU e.g. `marketjunction-ios-001`.
2. **App Information:** subtitle (e.g. "Liberia's Online Marketplace"), category **Shopping**, privacy policy URL `https://marketjunctionlib.store/pages/privacy`, support URL `https://marketjunctionlib.store/pages/terms` (or a support page), marketing URL optional.
3. **Pricing & Availability:** Free, all territories (or limit as desired).
4. **App Privacy (nutrition labels)** — declare:
   - Contact Info (name, email, phone, physical address) — used for account/delivery, not tracking
   - Payment Info — processed by Winlib; not collected by the app itself
   - Identifiers (analytics) — app functionality
   - User Content (seller photos/reviews) — app functionality
   - No tracking, no ads ID.
5. **Age rating:** complete questionnaire — expect **12+** (unrestricted web access / user-generated content answers).
6. **Screenshots:** 6.9" display (1290×2796) and 6.5" (1242×2688) sets; capture from the running app in the Simulator (Xcode → window device → Cmd+S) or a real device.
7. **Store listing copy:** description, keywords, promotional text, what's new.
8. **Sign-in demo account for review (required — the app has accounts):**
   - Provide a working test account in *Review notes* (see §4) and explain checkout/payment test flow.
   - Guest browsing works without an account; checkout requires sign-in by design.
9. **Account deletion:** reviewers can delete via Settings in each portal (customer/seller/delivery) — mention this in review notes. Apple guideline 5.1.1(v) requires in-app deletion for apps that create accounts; this is implemented (password-confirmed, anonymizes personal data).
10. **Export compliance:** "Uses only standard encryption (HTTPS)" → exempt; the Info.plist key pre-answers this.
11. Submit for review (1–3 days typical). Respond to any reviewer messages in App Store Connect.

### 3.5 Common iOS rejections & how this app avoids them

| Guideline | Risk | Mitigation in place |
|---|---|---|
| 4.2 Minimum functionality ("web wrapper") | Remote-URL shell | Native splash, app icon, status bar config; the site is a full transactional marketplace (cart, checkout, accounts, payments, tracking) — not a mirror of a blog/site. Describe features clearly in review notes. |
| 5.1.1(v) Account deletion | Rejection if missing | In-app deletion in all three portals + password confirmation. |
| 5.2.3 Payments | Using external payment prompts | MoMo/card payments are real-world goods payments, processed by Winlib — allowed (Guideline 3.1.5(d) covers physical-goods purchases/services outside the app's digital content; keep the store listing wording about physical products/delivery). |
| 4.0 Spam / 2.3 Accurate metadata | Overpromising | Keep screenshots/copy accurate to current features. |

---

## 4. Demo/review accounts

Create fresh test accounts **in production** before submitting (Settings delete them afterwards if desired):

- Customer: register at `/register` with an email you control, verify OTP, keep credentials for review notes.
- Note: checkout with live MTN/Orange/card will prompt real payments — tell reviewers to use the **card test flow only in a sandbox the provider approves**, or stop before paying (order creation still demonstrates the flow). Never put real PINs in review notes.

Current internal test accounts you may reuse (change passwords before submitting!): ask an admin to provision dedicated review accounts.

## 5. Signing config snippet (Android)

In `android/app/build.gradle` (inside `android {}`):

```gradle
signingConfigs {
    release {
        def props = new Properties()
        def propFile = file("keystore.properties")
        if (propFile.exists()) {
            props.load(new FileInputStream(propFile))
            storeFile file(props["storeFile"])
            storePassword props["storePassword"]
            keyAlias props["keyAlias"]
            keyPassword props["keyPassword"]
        }
    }
}
// and in buildTypes.release: signingConfig signingConfigs.release
```

## 6. Release workflow (day to day)

```bash
# web/content changes: just deploy normally — apps pick them up instantly.
# native/config/icon changes:
npm run cap:assets          # after changing assets/icon.png or splash.png
npm run cap:sync            # after changing capacitor.config.ts
# bump versionCode (Android) / build number (iOS), rebuild, upload, submit.
```

## 7. Environment variables used by the mobile setup (Vercel)

| Variable | Purpose |
|---|---|
| `PLAY_SHA256_FINGERPRINT` | From Play Console → drives `/.well-known/assetlinks.json` |
| `PLAY_PACKAGE_NAME` | Defaults to `com.marketjunction.store` |
| `APPLE_APP_ID` | `TEAMID.com.marketjunction.store` → drives the Apple association file |
