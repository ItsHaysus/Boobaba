# Boo-baba!

Boo-baba! is a small, installable train-play PWA for ages 3 and up. All four games use large touch controls and let children play at their own pace.

- **Tap to go!** — ride along an endless track as houses scroll in from offscreen at random intervals. Match the house animal to hear its greeting and automatically continue, or press Go to skip the match. The whistle blows at random intervals, at least five seconds apart.
- **Build a track** — put straight pieces, curves, and bridges in any order. The train follows the pieces back and forth until you tap Stop. Each visit starts with an empty track.
- **Train Wash!** — fill the screen with bubbles, swipe the sponge over the train to clean it, then rinse and watch it dry. The sponge stays on the train until you choose another tool.
- **Train jigsaw** — put together original steam, passenger, and freight train scenes. Start with 6 large pieces or choose 12, 24, or 48. Drag a piece to its matching spot, or tap a piece and then a spot. The picture guide starts on for 6- and 12-piece puzzles and can be toggled at any level.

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

The app version is `1.2.19`. Audio clips are preloaded and decoded for Web Audio playback to keep mobile taps responsive. The app requests playback audio-session mode where supported, which can let audio play while the device's silent switch is on; device or browser policies may still override this. When publishing a change, increment the version in `package.json` and the `pwa-version` meta tag in `index.html`. Update the `?v=` values in `index.html`, the `app.js` imports, and the service-worker app shell. Keep those values identical so browsers fetch the new files and the worker creates a fresh cache. The version test checks that these values stay aligned.

The versioned service-worker URL and asset URLs help avoid stale files in browser and hosting caches. Keep the package, page, and worker versions in sync.

## Publish on GitHub Pages

Boo-baba! is a static site and has no build step. The workflow in `.github/workflows/pages.yml` publishes the repository on every push to `main`.

To enable it, open the repository's **Settings → Pages** and select **GitHub Actions** as the build and deployment source. After the first successful workflow run, use the Pages URL shown in the repository settings to install the PWA.

## License

Boo-baba! is distributed under the MIT License. See [LICENSE](./LICENSE).

## Copilot → Codex → GitHub

In VS Code, open Copilot Chat, choose **Codex Planner**, and ask it to implement a feature. The planner turns your request into a GitHub issue with requirements, decisions, and acceptance criteria. It starts **Codex handoff** with the issue number. Codex implements the brief on a fresh checkout of the default branch. The workflow opens a PR from `codex/issue-<number>`, and GitHub runs **Node tests** on it.

### One-time setup

1. Put the agent profile and workflows on the default branch. Sign into Copilot and run `gh auth login` for an account with write access to this repository. Allow the planner's terminal actions when prompted.
2. In this repository's **Settings → Secrets and variables → Actions**, set `OPENAI_API_KEY` to an OpenAI Platform project key with Codex API access. This workflow uses OpenAI API billing.
3. Set `CODEX_PR_TOKEN` to a fine-grained GitHub user token restricted to this repository, with **Contents** and **Pull requests** read/write and **Issues** read. The publishing job uses that token so PR events trigger CI. Codex receives its OpenAI key through the Codex Action and the publishing job receives the GitHub token separately.
4. Enable automatic Copilot code review for the default branch and use branch protection or a ruleset to require the **Node tests** check and your chosen number of approvals. If your plan and ruleset support Copilot approvals that count toward merge requirements, you can enable them for the paths you want Copilot to approve. Otherwise a qualifying human reviewer supplies the required approval.
5. To let GitHub finish a PR after the required reviews and checks pass, enable **Allow auto-merge** and **Allow squash merging** in the repository and set the Actions variable `CODEX_AUTO_MERGE` to `true`. Set up the required checks and approvals before enabling this variable. With the variable unset, the workflow opens the PR for review and you merge it on GitHub.

### Retry a handoff

Use **Actions → Codex handoff → Run workflow** with the same open issue number if the initial dispatch did not start. If the run pushed a branch but failed before it opened the PR, open a PR from that branch and link the issue. If the PR already exists, continue review and revisions on that PR. The workflow summary contains the PR link after publication.

[Codex GitHub Action](https://github.com/openai/codex-action) · [Configure Copilot code review](https://docs.github.com/en/copilot/how-tos/copilot-on-github/set-up-copilot/configure-code-review) · [GitHub auto-merge](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/managing-auto-merge-for-pull-requests-in-your-repository)
