# Cutso Social website — go-live steps

Everything is ready. Only `site-config.js` needs editing.

## 1. Fill in `site-config.js`
- `phone`, `whatsapp`, `hours`, `instagram` (blank values stay hidden)
- `court`: opening/closing hour, slot length, price per slot
- `whatsapp` also turns on ordering from the table page (`order.html`). Without it, `order.html` is a view-only menu.

## 2. Court booking (optional, needs Firebase)
1. Firebase console → Firestore Database → Create (asia-south1, production mode).
2. Firestore → Rules → paste `firestore.rules`, replace `OWNER_EMAIL@gmail.com` with the staff Google account(s) → Publish.
3. Authentication → enable Google sign-in; Settings → Authorized domains → add the site's domain.
4. Copy the web app config into `firebase` in `site-config.js`.
Without Firebase, booking works in preview mode only (saved on each visitor's own phone) — do not announce booking until Firebase is set.

## 3. Publish (free)
Option A — GitHub Pages: create a repo (ideally under Cutso's own GitHub account), upload these files, Settings → Pages → Deploy from branch `main` / root.
Option B — Netlify: drag this folder onto https://app.netlify.com/drop.
Then add the site address to Cutso's Google Business Profile → Website, and to Firebase authorized domains.

## 4. Use it
- `index.html` — website, menu, court booking
- `order.html?t=P4` — table menu; print one QR per table (NURTURE → Billing → Table QR ordering → Print table QR cards, with this page's address)
- `admin.html` — staff court bookings (Google sign-in)
- Table orders arrive on WhatsApp; paste them into NURTURE → Billing → Table QR ordering.
