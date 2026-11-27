# Boobaba

Boobaba is a tiny, installable train-play PWA designed for little hands. It is intentionally forgiving: there are no scores, timers, reading requirements, or wrong answers. The first two games are **Tap to go!** and **Build a track**.

## Run locally

No dependencies or build step are needed. From the project folder run:

```sh
npm test
python3 -m http.server 8000
```

Open `http://localhost:8000`. Service workers require HTTPS or localhost. On iPhone, open the hosted site in Safari and choose **Share → Add to Home Screen**.

## Publish and update

The site can be hosted as static files on GitHub Pages or another HTTPS static host. When changing the app, increment the `pwa-version` in `index.html` and the asset query versions in `index.html` and `service-worker.js`. An installed app checks for updates on launch and when it returns to the foreground; the new service worker activates immediately, removes the previous Boobaba cache, and reloads the app. No reinstall is needed. Changes pushed to the GitHub repository still need to be deployed by the configured static host.

Sound is generated in the browser and can be turned off from the sound button. The app does not collect or transmit personal data.
