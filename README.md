# Boo-baba!

Boo-baba! is a small, installable train-play PWA for ages 3 and up. All three games use large touch controls and let children play at their own pace.

- **Tap to go!** — ride along an endless track as houses scroll in from offscreen at random intervals. Match the house animal to hear its greeting and automatically continue, or press Go to skip the match. The whistle blows at random intervals, at least five seconds apart.
- **Train Wash!** — fill the screen with bubbles, swipe the sponge over the train to clean it, then rinse and watch it dry. The sponge stays on the train until you choose another tool.
- **Train jigsaw** — put together original steam, passenger, and freight train scenes. Start with 6 large pieces or choose 12, 24, or 48. Drag a piece to its matching spot, or tap a piece and then a spot. The picture guide starts on for 6- and 12-piece puzzles and can be toggled at any level.

The optional **Animal album** keeps postcards from animal matches, completed washes, and completed jigsaws. Tap an earned postcard to hear the animal say hello again. Postcards are saved only on this device in local storage.

Tap the train on the startup screen to hear its whistle. During play, the train chugs while it moves, the whistle blows at random intervals, and each animal has its own spoken greeting. The greetings were generated locally with [Qwen3-TTS VoiceDesign](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign) using a different cartoon voice description for each animal. The app bundles the finished audio for offline playback. Use the speaker button to mute or unmute. The game stops audio when minimized or interrupted, then resumes when you return. The app does not collect or transmit personal data.

The app is designed for iPhone SE (3rd generation), iPhone 15 and newer, and iPad.

## Run locally

No dependencies or build step are needed. Requires Python 3 to serve the files and Node.js to run the test:

```sh
python3 -m http.server 8000
```

Open [http://localhost:8000](http://localhost:8000) in a browser to play without installing. In another terminal, run the tests with:

```sh
npm test
```

Service workers require HTTPS or localhost. On iPhone or iPad, open the hosted site in Safari and choose **Share → Add to Home Screen**. Turn on **Open as Web App** if offered, then tap **Add**.

## Offline use and updates

After the first successful online load, the service worker caches the app shell for offline use. It checks for updates on launch and when the app returns to the foreground. An update activates immediately, removes the previous Boo-baba! app cache, and reloads the page; the PWA does not need to be reinstalled. The small version watermark in the footer confirms which release is running. The hosting site must publish the new files for an update to become available.

The app version is `1.2.21`. Audio clips are preloaded and decoded for Web Audio playback to keep mobile taps responsive. The app requests playback audio-session mode where supported, which can let audio play while the device's silent switch is on; device or browser policies may still override this. When publishing a change, increment the version in `package.json` and the `pwa-version` meta tag in `index.html`. Update the `?v=` values in `index.html`, all local module imports, and the service-worker app shell. Add new modules and any assets needed offline to the service-worker shell, then run `npm test` to verify their cache entries and release versions.

The versioned service-worker URL and asset URLs help avoid stale files in browser and hosting caches. Keep the package, page, and worker versions in sync.

## Publish on GitHub Pages

Boo-baba! is a static site and has no build step. The workflow in `.github/workflows/pages.yml` publishes the repository on every push to `main`.

To enable it, open the repository's **Settings → Pages** and select **GitHub Actions** as the build and deployment source. After the first successful workflow run, use the Pages URL shown in the repository settings to install the PWA.

## Build the native iOS app

The `ios/BooBaba.xcodeproj` project packages the game files in the app bundle and presents them in a native `WKWebView`, so the games and audio work offline. To build an installable IPA, open the project in Xcode, select your Apple Developer team under **Signing & Capabilities**, choose a real iPhone or iPad (or **Any iOS Device**), then use **Product → Archive** and distribute the archive as an App Store Connect or development build. An Apple signing identity and provisioning profile are required to install or distribute the IPA.

The `ios/BooBaba/WebApp` folder is the app's bundled copy of the web game. When updating the game, copy the updated page, styles, JavaScript modules, train image, and audio clips into that folder as well.

## License

Boo-baba! is distributed under the MIT License. See [LICENSE](./LICENSE).
