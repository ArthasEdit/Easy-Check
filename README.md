# Easy Check on Netlify

Easy Check is an installable reminder planner with per-block weekdays, a required date range, a configurable delay, calendar export and optional in-app sound. Netlify Functions and Blobs provide scheduled Web Push when the app is closed.

## Deploy

1. In [Netlify](https://app.netlify.com/), add a project from the GitHub repository. Select the branch containing this version. Netlify reads `netlify.toml` and builds the site into `dist`.
2. Install Node.js 22 locally. In this project folder run `npm run push-keys`. Keep the generated private key private.
3. In the Netlify project environment variables, set `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` to the generated values. Set `VAPID_SUBJECT` to a contact URI such as `mailto:your-address@example.com` using your own contact address. Make these available to Functions, then redeploy.
4. Check the published deploy and the Functions list for `push` and the scheduled `dispatch` function. Scheduled functions run automatically on published production deploys, once a minute in UTC. Check your Netlify plan's usage and limits. This schedule can produce about 43,200 invocations in 30 days even with no users.
5. Open the HTTPS site on the phone. On iPhone, use Safari → Share → Add to Home Screen, then open Easy Check from its icon. iOS 16.4 or later is required for Home Screen web push. Set dates and blocks, turn reminders on, and tap **Enable push notifications**. Allow the permission prompt.

## Delivery

The browser saves settings on the device. Once connected, changes are also sent to Netlify. Keep the device online when editing or pausing and check the push status. If sync fails, the previous server schedule may remain active. **Disconnect push** removes the server schedule and unsubscribes the device. Clearing browser data alone may leave a server record until the push service expires it.

The server checks each device's saved time zone and repeats on the selected source weekdays within the inclusive date range. A delay can cross midnight. A three-minute catch-up window tolerates short scheduling delays and a delivery marker reduces duplicates. Longer outages can miss reminders. Daylight-saving jumps can skip a nonexistent local time. Delivery depends on Netlify, the push service, connectivity and device settings; exact timing is not guaranteed.

Push uses the operating system's notification sound settings. A PWA cannot force volume, bypass all silent or Focus settings, or play the custom two-second beep while closed. The optional in-app beep works only while the page is executing and may require a tap after reopening. Calendar exports remain independent of the app after import.

## Development

Run `npm install`, `npm test` and `npm run build`. The build copies public files into `dist`. For local function development use Netlify CLI with a linked project and the environment variables configured. Scheduled functions run automatically only on published deploys. Test actual push on the deployed HTTPS site with a supported device.

Never commit private keys or environment files. Keep the same VAPID key pair across deploys; changing it requires devices to disconnect and reconnect push.
