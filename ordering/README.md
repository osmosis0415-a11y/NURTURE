# NURTURE dine-in ordering

From this directory, run Node.js 24 or later. Set `NURTURE_DEMO=1` before running `node server.mjs` for an in-memory demo. Open http://127.0.0.1:8080/staff as `staff` with password `demo`. Open the P4 guest link from **Table menu links** in another browser session. Add a dish, review the order, send it, then accept it on the service desk. The guest view updates automatically.

## Venue deployment

Deploy this directory as one Docker service with HTTPS and a persistent disk. Route the service domain root to port 8080 and use GET /health for health checks. Run one instance per venue. SQLite keeps orders across restarts if its directory is on the persistent disk. The domain should be used only by this application.

Set these environment variables in the host's secret and configuration settings.

| Variable | Value |
| --- | --- |
| NURTURE_SECRET | Random signing secret at least 32 characters long. Changing it invalidates printed table links. |
| NURTURE_STAFF_PASSWORD | Random staff password at least 16 characters long. Username is staff. |
| NURTURE_TABLES | Comma-separated venue table IDs such as P4,P5. |
| NURTURE_DB | SQLite path in a writable persistent directory, such as /data/orders.sqlite. |
| NURTURE_MENU | Absolute path to the venue's menu JSON. Copy the example schema and replace it with the venue's actual dishes and prices in paise. |

Use a strong password and configure request limits at the HTTPS proxy, especially for staff authentication and new order submissions. Keep table URLs limited to diners at the venue. Copy each URL from the service desk and use it as the destination for that table's printed QR. Run a two-device acceptance check at the venue before printing the codes. Reuse the signing secret across deployments. Back up the database using SQLite's backup mechanism or the hosting provider's consistent snapshots.

GitHub Pages hosts the existing marketing tools. It cannot host this Node.js process. This service uses polling to refresh orders and statuses. Payment and POS integration are outside this service.

## Pickleball bookings

Guests open `/courts` to see available slots. Staff use `/staff/courts` to confirm or decline requests and cancel confirmed reservations. Pending requests hold the slot. Declining or cancelling releases it. Guests can follow the request status in the browser where they booked. No payment or contact details are collected.

The local demo includes one court with 60-minute slots. For venue deployment, configure these variables according to your actual court availability.

| Variable | Example |
| --- | --- |
| NURTURE_COURTS | `{"court-1":"Pickleball Court"}` |
| NURTURE_COURT_HOURS | `07:00-22:00` daily, Asia/Kolkata time |
| NURTURE_COURT_MINUTES | `60` |
| NURTURE_COURT_BOOKING_DAYS | `7` including today |

Add venue-specific limits at the reverse proxy for booking requests before publishing the booking link. The booking page uses the configured daily hours across all courts. Update the service configuration for venue-specific operating hours before launch.
