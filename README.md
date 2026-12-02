# Badminton Court Timer

**Version 0.2.0 — 2026-12-02**

A mobile-friendly, installable badminton timer for Android phones, tablets and desktop browsers. It is a static Progressive Web App (PWA): no Python, APK, app store, npm install or server-side code is required.

## Included functionality

- Large, projection-friendly **GAME X** display
- Spoken **“Game X”** when each game starts
- Spoken **“End of Game X”** when each game ends
- Adjustable total games, game duration and changeover duration
- Ten-second warning beeps
- Multi-beep end-of-game alarm
- Automatic game → changeover → next-game progression
- Start, Pause/Resume, Reset, Previous and Next controls
- Full-screen button and responsive portrait/landscape layouts
- Saved settings on the device
- Android install prompt / Add to Home Screen support
- Offline use after the first successful online load
- Screen Wake Lock support where the browser allows it

## Upload to the new GitHub repository

Target repository: **https://github.com/Opiprog/Badminton-timer**

1. Extract `Badminton_Court_Timer_Web_App_v0.2.0_2026-12-02.zip` on your computer.
2. Open the extracted folder.
3. In the GitHub repository, open **Code**.
4. If the repository is empty, click **uploading an existing file**. Otherwise select **Add file → Upload files**.
5. Upload **all files and folders inside the extracted folder**.
6. Confirm that `index.html` is visible at the repository root, alongside `app.js`, `styles.css`, `manifest.webmanifest` and `service-worker.js`.
7. Commit the upload to the `main` branch.

Do not upload only the ZIP. GitHub Pages needs the extracted files.

## Publish with GitHub Pages

1. In the repository, open **Settings → Pages**.
2. Under **Build and deployment**, choose **Deploy from a branch**.
3. Select branch **main** and folder **/ (root)**.
4. Click **Save**.
5. Wait for GitHub to show the published address. For this repository it should normally be:

   `https://opiprog.github.io/Badminton-timer/`

6. Open that address in Chrome on Android.

No GitHub Actions workflow is required for this web-app package.

## Install on Android

1. Open the published GitHub Pages address in **Chrome**.
2. Use the app's **INSTALL APP** button if it appears, or open Chrome's menu and select **Install app** / **Add to Home screen**.
3. Confirm the installation.
4. Launch **Court Timer** from the new home-screen/app-drawer icon.
5. Press **START** once. This user interaction enables alarms and voice output under mobile browser audio rules.
6. Keep media volume up and Do Not Disturb settings appropriate for the event.

The timer caches its app shell after a successful online load. Test offline mode once before relying on it at an event.

## Using the timer

- **START** begins the selected game or resumes a paused timer.
- **PAUSE** freezes the exact remaining time.
- **RESET** returns to Game 1.
- **PREVIOUS/NEXT** selects another game while stopped.
- **SETTINGS** changes the number of games, game time, changeover time and voice announcements.
- **FULL SCREEN** hides browser UI when the browser permits it. Press **Esc** on a keyboard or use the browser/system back action to leave full screen.

Default settings are 20 games, 3 minutes 30 seconds per game and a 1-minute changeover.

## Local preview

Opening `index.html` directly is enough to inspect the interface, but service workers require HTTP/HTTPS. For a full local test:

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000`.

## Repository contents

- `index.html` — app structure
- `styles.css` — mobile/full-screen responsive design
- `app.js` — controls, speech, alarms, storage, install and offline registration
- `timer-engine.js` — timer state machine
- `manifest.webmanifest` — installable app metadata
- `service-worker.js` — offline cache
- `icons/` — 192 px and 512 px app icons
- `tests/` — timer-engine regression tests
- `VERSION.txt` and `CHANGELOG.md` — version/date tracking
- `.nojekyll` — direct GitHub Pages serving

## Versioning convention

Package names use:

`Badminton_Court_Timer_Web_App_vMAJOR.MINOR.PATCH_YYYY-MM-DD.zip`

When publishing an update, change the version/date in `VERSION.txt`, `package.json`, `index.html`, `manifest.webmanifest`, `app.js` and the service-worker cache name. Changing the cache name ensures installed devices receive the updated files.

## Browser notes

- Chrome on Android provides the best installation, Wake Lock and full-screen support.
- Speech uses the device/browser's built-in Web Speech voice.
- Browser and phone audio policies vary. Always press **START** once and test alarms before the session.
- iPhone/iPad users can install through Safari → Share → Add to Home Screen, although behavior differs slightly from Android.
