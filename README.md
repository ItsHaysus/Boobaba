# Boo-baba!

Boo-baba! is a small, installable train-play PWA for ages 3 and up. All three games use large touch controls and let children play at their own pace.

- **Tap to go!** — ride along an endless track as houses scroll in from offscreen at random intervals. Match the house animal to hear its greeting and automatically continue, or press Go to skip the match. The whistle blows at random intervals, at least five seconds apart.
- **Train Wash!** — soap six muddy spots, scrub off the dirt, rinse away the foam, and wipe off the water drops. Swipe across the train or tap each spot. The next tool lights up when all spots are finished.
- **Train jigsaw** — put together original steam, passenger, and freight train scenes. Start with 6 large pieces or choose 12, 24, or 48. Drag a piece to its matching spot, or tap a piece and then a spot. The picture guide starts on for 6- and 12-piece puzzles and can be toggled at any level.

The optional **Animal album** keeps postcards from animal matches, completed washes, and completed jigsaws. Tap an earned postcard to hear the animal say hello again. Postcards are saved only on this device in local storage.

Tap the train on the startup screen to hear its whistle. During play, the train chugs while it moves, the whistle blows at random intervals, and each animal has its own spoken greeting. Use the speaker button to mute or unmute. The game stops audio when minimized or interrupted, then resumes when you return. The app does not collect or transmit personal data.

## Art and audio

The locomotive, scenery, six animal portraits, and jigsaw illustrations were generated locally in ComfyUI with Z-Image Turbo. The scenery and characters follow the locomotive's crinkled cardstock texture, raised cut-paper layers, and bright primary colors. The steam jigsaw places the same locomotive on an alpine backdrop. Puzzle pieces, thumbnails, and the picture guide share the same images. The art is bundled in `art/` for offline play.

The six animal greetings were rendered locally with [Qwen3-TTS VoiceDesign](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign) and checked against the in-game text with Whisper. The train loop, whistle, tap, and arrival chime are synthesized effects. All ten clips are bundled as MP3s for offline playback.

The moving locomotive uses separate cut-paper body and wheel layers. The coupling rod follows the wheels, and the short and long steam puffs follow the whistle. Match, wash, and jigsaw actions have brief visual feedback. The game uses still artwork and static cues when the device requests reduced motion.

The app is designed for iPhone SE (3rd generation), iPhone 15 and newer, and iPad.

## Run locally

No dependencies or build step are needed. Requires Python 3 to serve the files and Node.js to run the test:

```sh
python3 -m http.server 8000
```

Open [http://localhost:8000](http://localhost:8000) to play or [the landing page preview](http://localhost:8000/?site=1) to preview the public website. On the hosted site, visitors can play in their browser or install the game. In another terminal, run the tests with:

```sh
npm test
```

Service workers require HTTPS or localhost. On iPhone or iPad, open the hosted site in Safari and choose **Share → Add to Home Screen**. Turn on **Open as Web App** if offered, then tap **Add**.

## Offline use and updates

After the first successful online load, the service worker caches the app shell for offline use. It checks for updates on launch and when the app returns to the foreground. An update activates immediately, removes the previous Boo-baba! app cache, and reloads the page; the PWA does not need to be reinstalled. The small version watermark in the footer confirms which release is running. The hosting site must publish the new files for an update to become available.

The app version is `1.3.0`. Audio clips are preloaded and decoded for Web Audio playback to keep mobile taps responsive. The app requests playback audio-session mode where supported, which can let audio play while the device's silent switch is on; device or browser policies may still override this. When publishing a change, increment the version in `package.json` and the `pwa-version` meta tag in `index.html`. Update the `?v=` values in `index.html`, all local module imports, and the service-worker app shell. Add new modules and any assets needed offline to the service-worker shell, then run `npm test` to verify their cache entries and release versions.

The versioned service-worker URL and asset URLs help avoid stale files in browser and hosting caches. Keep the package, page, and worker versions in sync.

## Publish on GitHub Pages

Boo-baba! is a static site and has no build step. The workflow in `.github/workflows/pages.yml` publishes the repository on every push to `main`.

To enable it, open the repository's **Settings → Pages** and select **GitHub Actions** as the build and deployment source. After the first successful workflow run, use the Pages URL shown in the repository settings to install the PWA.

### Google Search Console

1. Add `https://itshaysus.github.io/Boobaba/` as a **URL prefix** property in [Google Search Console](https://search.google.com/search-console/).
2. Choose **HTML file**, place the downloaded verification file in the repository root, and publish the site. Keep the file at its original name and URL so Google can recheck ownership.
3. Click **Verify**, then submit `sitemap.xml` under **Sitemaps**. Use **URL Inspection** for the homepage to review its indexing status or request indexing.

If the public URL changes, update the canonical URL and social preview URLs in the page and the URL in `sitemap.xml` together.

### Grown-ups and privacy

The web-only grown-ups page keeps the Ko-fi link behind a locally evaluated math question. The answer is discarded. Tips are optional and unlock no game content. The [public privacy notice](https://itshaysus.github.io/Boobaba/privacy.html) covers device storage, GitHub Pages hosting, and Ko-fi. The project’s GitHub issue tracker is the public contact for grown-ups.

## Build the native iOS app

The `ios/BooBaba.xcodeproj` project packages the game files in the app bundle and presents them in a native `WKWebView`, so the games and audio work offline. To build an installable IPA, open the project in Xcode, select your Apple Developer team under **Signing & Capabilities**, choose a real iPhone or iPad (or **Any iOS Device**), then use **Product → Archive** and distribute the archive as an App Store Connect or development build. An Apple signing identity and provisioning profile are required to install or distribute the IPA.

The `ios/BooBaba/WebApp` folder is the app's bundled copy of the web game. Copy updated pages, styles, JavaScript modules, the train image, and the `art/` and `audio/` assets into that folder. The native install icon lives in `ios/BooBaba/Assets.xcassets/AppIcon.appiconset`.

For a Kids Category submission, enter the public privacy notice URL in App Store Connect and review the age-rating and App Privacy answers for the submitted build. The native app has a local privacy notice. The native bundle excludes the web-only grown-ups page and tipping flow. See [Apple’s Kids Category guidance](https://developer.apple.com/kids/).

## License

Boo-baba! is distributed under the MIT License. See [LICENSE](./LICENSE).
