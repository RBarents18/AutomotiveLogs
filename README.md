# AutomotiveLogs

AutomotiveLogs is a lightweight static website for tracking automotive maintenance across multiple vehicles.

## Website description

The site provides:

- Multiple vehicle management with year, make, model, trim, VIN, and current mileage
- Maintenance log tracking for each vehicle
- Receipt and document attachment support on maintenance entries
- Mileage and service cost tracking
- A saved vehicle value estimate field with a direct Kelley Blue Book lookup link for refreshing market pricing

## Files

- `/home/runner/work/AutomotiveLogs/AutomotiveLogs/index.html` - main website structure
- `/home/runner/work/AutomotiveLogs/AutomotiveLogs/styles.css` - website styling
- `/home/runner/work/AutomotiveLogs/AutomotiveLogs/app.js` - client-side logic and browser storage

## How to use

1. Open `/home/runner/work/AutomotiveLogs/AutomotiveLogs/index.html` in a modern browser.
2. Add one or more vehicles with mileage and optional current value estimate details.
3. Add maintenance logs for a selected vehicle.
4. Attach receipts or supporting documents directly to each maintenance log.
5. Use the **Open KBB lookup** link on a vehicle card to refresh market value information, then save the latest estimate in the app.

## Storage details

- Vehicle data and maintenance logs are saved in `localStorage`.
- Attached receipt and document files are stored in the browser with `IndexedDB`.
- Because this is a static HTML website with no backend service, value estimates are refreshed through the KBB lookup link and then saved back into the app manually.

## Development notes

This repository currently has no existing package manager, build pipeline, or automated test suite. The implementation is intentionally dependency-free so the site can be opened directly in the browser.