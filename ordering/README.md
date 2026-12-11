# Cutso Social

One Node service powers the guest site, menu, signed table QR ordering, pickleball reservations, and staff dashboard. The billing till reuses NURTURE's receipts, kitchen tickets and day-end tools. No automation service is required.

## Try it locally

From the repository root, set `NURTURE_DEMO=1` and `NURTURE_MENU=ordering/cutso-menu.json`, then run `node ordering/server.mjs` on Node 24 or later. Use http://127.0.0.1:8080/ for the guest site and http://127.0.0.1:8080/staff for the dashboard. Demo login is `staff` / `demo`. The demo database is in memory unless a database path is provided.

## Deploy directly from NURTURE

[Open the Cutso deployment in Render](https://render.com/deploy?repo=https%3A%2F%2Fgithub.com%2Fosmosis0415-a11y%2FNURTURE). The blueprint requests a paid Starter service in Singapore and a 1 GB persistent disk. Review the charges before approving. It generates a staff password and signing secret. Enter the venue's table IDs, daily court hours in HH:MM-HH:MM format, and slot length in minutes. The settings currently define one court.

After the service is live, use the URL Render assigns to it. The public site is at `/` and staff sign in at `/staff` with username `staff` and the generated password from the service's environment settings. The existing NURTURE GitHub Pages preview is separate from the live database.

## Deploy on another Docker host

1. Build from the repository root with `docker build -f ordering/Dockerfile -t cutso-social .`. Deploy this image as a single HTTPS web service. Route to port 8080 and use `/health` as the health check.
2. Attach a writable persistent volume at `/data`. Start from [the example environment file](.env.example). Set a unique signing secret of 32 characters or more, and a unique staff password of 16 characters or more through the host's secret settings. Keep the signing secret stable so printed QR cards keep working.
3. Review the 204-item menu snapshot and confirm actual prices, table IDs, court hours and slot duration. The supplied schedule is copied from the older Cutso site configuration and should be confirmed with staff.
4. Use one designated browser for billing. Open POS Settings, enter the business details, set and verify GST and price settings as applicable, and test the on-site printer. The initial GST rate is zero until configured. Keep backups from POS Settings. This till stores bills on the device while food orders and bookings are shared through the server.
5. Test a signed table order on a guest phone. Accept it from `/staff`, choose Open in Billing, add to the bill, and test the kitchen ticket and receipt. Test a second booking attempt for the same court slot and confirm the first booking from the same dashboard.
6. Print table QR cards from Staff and place them on the matching tables. Apply request limits at the HTTPS proxy for staff login, booking requests, and order submissions. Back up the SQLite volume using the hosting provider's consistent backup or SQLite's backup mechanism.

The booking flow requests staff confirmation. It has no online payments or guest contact notifications. Use the guest booking page to check status. The site supports manual kitchen notes and requires venue staff to confirm menu variations. The owner can add payment/contact integrations later if needed.

The public NURTURE GitHub Pages workflow serves static files. Use a Node/Docker host for this service.
