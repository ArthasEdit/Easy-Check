# Easy Check

A mobile-first, installable daily reminder planner. Select any of eight consecutive 90-minute blocks from 09:00 to 21:00, with independent repeat weekdays per block and a required inclusive date range. A single delay of 0–1,440 minutes applies to every selected block. Delays can cross midnight. The default is 15 minutes. Settings are saved in the current browser on this device. Each selected block defaults to all weekdays. Dates apply to the block start, so a long delay can deliver after the end date.

## Use

1. Choose both dates, select time blocks and enter the delay.
2. Set both required dates and switch **Reminders enabled** on. The next reminder appears at the top.
3. Use **Enable notifications** for system alerts where supported. Turn on **Play a beep** for a two-second sound while the page is running. After reopening, tap the page to activate browser audio if needed. Supported browsers are asked to use playback mode during the beep. Phone volume, silent mode and background suspension remain controlled by the device. A PWA cannot force maximum volume.
4. For alerts while the app is closed, use **Export to calendar** and import the resulting .ics file into a calendar that supports recurring events and alerts.

The calendar export includes selected blocks even when the planner is paused. Calendar events are independent of Easy Check after import. Pausing or editing Easy Check does not pause or edit those events. Delete the old recurring events before importing a replacement. The exported alarm is at the event start (the block start plus the delay). Calendar apps can add their own default alerts, which must be removed in the calendar app. Using both calendar alerts and open-app alerts can produce duplicates.

## iPhone installation and limitations

Host the app on HTTPS, open its URL in Safari, tap **Share → Add to Home Screen**, and open Easy Check from the new icon. On iOS 16.4 or later, Home Screen web apps can request Web Push notification permission following a user action. See [WebKit's explanation](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/).

This project has no push backend. Its JavaScript timer runs only while the page is executing. iOS can suspend the app when it is backgrounded or locked, and a service worker cannot reliably wake itself at a scheduled time. Permission alone does not enable closed-app delivery. For closed-app reminders, import the recurring calendar events or add a separately hosted push scheduling backend in a future version. Even push and calendar delivery can be affected by device settings and connectivity.

To import on iPhone, open the downloaded .ics file from Safari downloads or Files and follow the calendar import prompts if offered. If your calendar app does not import files directly, import it using a calendar's web or desktop interface and sync that calendar to the iPhone. Verify an event's alert setting after import.

## Run locally

Install Node.js 20 or later, then open a terminal in this folder:

```sh
node serve.mjs
```

Visit http://localhost:4173. The local server is for development. A phone cannot reach your computer's localhost; use an HTTPS deployment for installation on the phone.

## Deploy

This is a static site with no build step or dependencies. Upload the contents of this folder to an HTTPS static host, preserving the `icons` directory. The entry point is `index.html`. Serve `.mjs` files as JavaScript and `.webmanifest` as a manifest or JSON. Keep `sw.js` beside `index.html`.

For GitHub Pages, put the contents of this folder at the root of a repository, add an empty `.nojekyll` file, and push the branch. In repository **Settings → Pages**, select **Deploy from a branch**, select the branch and **/(root)**, then save. Open the published HTTPS URL shown in Pages. See [GitHub's publishing instructions](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site). Pages sites may be public; the app stores selections locally and does not upload them.

The relative URLs also support hosting under a project subdirectory. After editing the app, increment the cache version in `sw.js` so returning users receive the updated shell. The service worker caches the shell for offline use after a successful first visit.

## Tests

```sh
node --test
```

Tests cover the eight blocks, validation, delay arithmetic, next-day rollover, due reminders, and calendar export. The icon PNGs are included. To regenerate them, run `node generate-icons.mjs`.

## Files

- `index.html`, `style.css`, `app.mjs` — interface and interactions
- `model.mjs` — schedule and calendar calculations
- `manifest.webmanifest`, `sw.js`, `icons/` — install and offline assets
- `serve.mjs`, `tests/` — local development and tests

## Removing imported calendar reminders

A web app cannot remove events already imported into Apple Calendar. If you imported into a dedicated Easy Check calendar, use Calendar → Calendars → info beside that calendar → Delete Calendar. This deletes everything in that calendar. Otherwise delete each recurring Easy Check series and choose all events when prompted. Create a separate calendar before the next import where supported. Pausing the app does not remove imported events.

## Optional email worker

The Pages site prepares a JSON schedule including the selected weekdays and date range. It cannot send email itself. Email requires a separately running Node.js 20+ worker and a Resend account with a usable sender address. This worker is intended for one personal schedule. No emails are sent until you start it.

1. Select blocks, enable Daily reminders, enter the recipient and download the email schedule. Place it beside email-worker.mjs and model.mjs as email-schedule.json.
2. On the computer or host running the worker, provide the environment variables RESEND_API_KEY and FROM_EMAIL. FROM_EMAIL must be a sender accepted by Resend. Keep the key out of the repository and the downloaded file.
3. Run `node email-worker.mjs --preview` to check the file without sending. Run `node email-worker.mjs` to start delivery. Keep the process and host running.
4. To change the schedule, replace email-schedule.json with a newly downloaded file. To pause, stop the worker or set enabled to false in the file. The worker checks the file each minute.

The schedule uses the browser's time zone. Delivery is best effort and may be missed if the worker is offline at the scheduled minute. Check provider delivery logs and test with a future time. Email addresses in downloaded files are personal data; do not commit these files to the public repository.


