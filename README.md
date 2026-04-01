# NuevoGasto

NuevoGasto is a Firebase-backed personal finance tracker focused on fast expense capture, offline resilience, and personal analytics. The app ships as a Vite + React PWA and includes user-scoped Firestore rules, export tools, and optional integrations that can be enabled per deployment.

## What the app does

- Capture expenses quickly with amount-first input, notes, categories, payment methods, and currencies.
- Support shared expenses by separating the full ticket amount from the user's own share and reimbursement amount.
- Track installments, recurring subscriptions, and personal loans.
- Attach optional location data to expenses when the user enables it.
- Work offline, queue pending expenses locally, and sync them automatically when connectivity returns.
- Organize spending across personal mode and additional wallets.
- Create trips with date ranges and review trip-specific spending analytics.
- Browse activity history and edit or remove saved records.
- Explore monthly, annual, and all-time dashboards with charts and grouped metrics.
- Export expense history to CSV or Excel for a custom date range.
- Let users manage language, date format, dashboard month-start day, and other personal preferences.
- Support Firebase Auth flows such as Google sign-in and email-link login.
- Optionally enable WhatsApp-based auth and WhatsApp linking through a verified backend.
- Ship as an installable PWA with offline caching and update support.

## Stack

- React 19
- Vite 7
- Firebase Auth
- Cloud Firestore
- Vite PWA plugin
- ExcelJS

## Local development

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy the example environment file and fill it with your own public client config:

   ```bash
   cp .env.example .env
   ```

3. Start the dev server:

   ```bash
   npm run dev
   ```

4. Build for production:

   ```bash
   npm run build
   ```

## Environment variables

The app expects client-side configuration through Vite env vars. These values are public at runtime and must belong to your own project:

- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`
- `VITE_RECAPTCHA_SITE_KEY`

Optional public config:

- `VITE_GOOGLE_CLIENT_ID`
- `VITE_WHATSAPP_API_URL`
- `VITE_SUPPORT_EMAIL`
- `VITE_ENABLE_WHATSAPP_AUTH`
- `VITE_ENABLE_WHATSAPP_LINKING`
- `VITE_ENABLE_IP_GEOLOCATION_FALLBACK`

## Security notes for the open-source version

- Do not commit `.env` or any real credentials.
- Vite variables are bundled into the client. Treat every `VITE_*` value as public.
- The repository is intentionally configured to avoid falling back to a production WhatsApp endpoint.
- `VITE_ENABLE_WHATSAPP_AUTH` and `VITE_ENABLE_WHATSAPP_LINKING` default to `false` so forks do not expose or reuse private backend flows.
- Firestore rules block client-side creation or overwriting of `whatsapp_links`. That mapping should be written only by trusted backend code after phone ownership verification.
- IP-based geolocation fallback is disabled by default to avoid silent third-party location lookups.

## Repository contents

Safe to publish:

- `src/`
- `public/`
- `index.html`
- `package.json`
- `package-lock.json`
- `vite.config.js`
- `eslint.config.js`
- `firestore.rules`
- `.env.example`
- `.gitignore`
- image/icon generation scripts

Do not publish:

- `.env`
- `node_modules/`
- `dist/`
- private credentials
- service account JSON files
- private keys
- local working files or personal notes

## Deploying your own instance

1. Create your own Firebase project.
2. Configure Auth providers, App Check, and Firestore.
3. Review and adapt `firestore.rules` to your own product requirements.
4. Provide env vars in your hosting platform instead of committing them.
5. Enable optional integrations only after the backend is verified.

## Scripts

- `npm run dev`
- `npm run build`
- `npm run preview`
- `npm run lint`

## License

MIT. Keep the copyright notice and license text in redistributions.
