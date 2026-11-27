# Boobaba

Boobaba is a small, installable train-play PWA made for toddler-sized hands. It has no scores, timers, reading requirements, or wrong answers. The first two modes are:

- **Tap to go!** — tap the train to ride between friendly stations, or tap the wave button to say hello.
- **Build a track** — tap oversized track-piece buttons to add straight, curvy, and bridge pieces, then tap **Ride!**

Sounds are generated in the browser and can be turned off at any time. The app does not collect or transmit personal data.

## Run locally

No dependencies or build step are needed. Requires Python 3 to serve the files and Node.js to run the test:

```sh
python3 -m http.server 8000
```

Open [http://localhost:8000](http://localhost:8000) in a browser. In another terminal, run the focused service-worker test with:

```sh
npm test
```

Service workers require HTTPS or localhost. On iPhone, open the hosted site in Safari and choose **Share → Add to Home Screen**.

## Offline use and updates

After the first successful online load, the service worker caches the app shell for offline use. It checks for updates on launch and when the app returns to the foreground. An update activates immediately, removes the previous Boobaba app cache, and reloads the page; the PWA does not need to be reinstalled. The hosting site must publish the new files for an update to become available.

When changing app assets:

1. Increment the `pwa-version` value in `index.html`.
2. Update the `?v=` values on the app and stylesheet references in `index.html`.
3. Update the corresponding versioned app and stylesheet URLs in the service-worker app shell.

The versioned service-worker URL and asset URLs help avoid stale files in browser and hosting caches. Keep these version values in sync.

## Publish on GitHub Pages

Boobaba is a static site and has no build step. The workflow in `.github/workflows/pages.yml` publishes the repository on every push to `main`.

To enable it, open the repository's **Settings → Pages** and select **GitHub Actions** as the build and deployment source. After the first successful workflow run, use the Pages URL shown in the repository settings to install the PWA.

## License

Boobaba is distributed under the MIT License. See [LICENSE](./LICENSE).
