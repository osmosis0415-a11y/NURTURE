# Deploy Cutso Social on Firebase Spark

This build uses Firebase Hosting, Firestore and Firebase Authentication. It has no Cloud Functions, paid server, or n8n requirement. Stay on Spark to avoid charges. Firebase quotas still apply.

## Set up Firebase

1. Create a Firebase **Spark** project. Register a Web app and copy the public Web app configuration into `firebase` in `site-config.js`. Do not add a service account key to this repository.
2. Create the default Firestore database in production mode. Enable **Google** sign-in for staff and **Anonymous** sign-in for guests. Under Authentication settings, authorize the hostname used for the site. Replace the placeholder Google email in `firestore.rules` with the exact approved staff email address.
3. Confirm the menu and prices in the Cutso catalog before launch. Set the court schedule and slot price in `site-config.js`. Keep the slot grid stable while there are upcoming reservations. The site and booking documents use one court.

## Build and publish

From this directory, run:

```sh
node build-firebase.mjs
npx firebase-tools login
npx firebase-tools deploy --only hosting,firestore:rules --project YOUR_FIREBASE_PROJECT_ID
```

Use the Hosting URL printed by Firebase. Add its hostname to Authentication settings if it is missing.

## Set up the staff desk

1. Open `/admin.html` and sign in using an approved Google account. Create a table link, print its QR, and test it on a second phone. Keep those links at their assigned tables. Disabling a link prevents new orders through it.
2. Submit a test order, accept it, and check the status on the guest phone. Open it in Billing and add it to the table bill. Use one designated till browser. Check business, tax, and printer settings before issuing a receipt. Bills and kitchen tickets use the browser's local storage. Use POS Settings to back them up.
3. Test the same court slot on two phones. Firestore creates both slot and reservation in one batch, so only one request can book a given slot. Staff can view or cancel bookings. Contact guests directly when cancelling.
4. Share the site after completing those checks. The existing NURTURE GitHub Pages preview remains a demo.

Monitor Firebase usage during the pilot. Spark enforces its usage quotas. Hosting, court booking and order acceptance have no online payment integration.
