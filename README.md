# Math Practice for Kids — Free Offline Maths Quiz & Times Tables (Math Club)

**[Start playing Math Club](https://adi-and-dev.github.io/math-practice-for-kids/)** — a free, open-source maths practice app for primary school children. Practise multiplication tables, addition, subtraction and division on Android, iPhone, tablet or computer. Install it as a Progressive Web App (PWA) and use it offline after the first visit.

Designed for ages roughly 6–10, including Class 1–4 and foundational ICSE/CBSE arithmetic practice. It is not an official curriculum or assessment product. No ads, login, subscription, analytics or runtime dependencies.

## Maths practice activities

- **Addition and subtraction:** single-digit facts, then multi-digit arithmetic with and without regrouping.
- **Multiplication:** mixed practice or choose a single times table from 1–12.
- **Division:** exact division using multiplication facts.
- **Times tables:** swipe through tables 1–12, or practise the selected table.
- Choose 5, 10, 20 or 30 questions; get instant feedback, scores and mistake explanations.
- Choose **Choose answer** (four options, the default) or **Type answer** (numeric input and Submit) when setting up a quiz. The answer mode also applies to mistake practice and replay.
- Optional local nickname and avatar; no quiz history is collected.

| Difficulty | Time per question | Learning focus |
|---|---:|---|
| Easy | Unlimited | Understand the basics |
| Medium | 30 seconds | Develop fluency |
| Challenge | 10 seconds | Practise recall |

The timer is optional on Medium and Challenge, and pauses when the app is in the background or a dialog opens. If time runs out, the answer and explanation appear; the child controls when to continue. Mistake practice is always untimed.

## Install Math Club on your phone

Open the [app](https://adi-and-dev.github.io/math-practice-for-kids/) in a regular browser, not the browser embedded in a messaging app. Tap **Install** inside Math Club for an illustrated, step-by-step guide. Wait for **Offline ready** before going offline.

### Android (Chrome)
1. Open the link in Chrome.
2. Tap Install in the app, or Chrome's three-dot menu and choose Install app, Install and create shortcut, or Add to Home screen.
3. Confirm installation and open Math Club from the home screen.

### iPhone and iPad (Safari)
1. Open the link in Safari.
2. Tap Share (or Page Menu then Share) and choose Add to Home Screen.
3. Enable Open as Web App if shown, then tap Add.

**Current release: 1.5.0.** The version appears beside the offline status at the bottom of the app. The move to the Adi & Dev organisation changed the website origin; installations from the former personal site must be installed once from the new URL.

The exact wording can vary with browser and operating system versions. See [Chrome help](https://support.google.com/chrome/answer/9658361) and [Apple's Safari help](https://support.apple.com/guide/iphone/iphea86e5236/ios).

### Offline use and updates

After initial setup, switch on airplane mode and reopen Math Club from your home screen. Quizzes, times tables and your local profile work offline. Keep browser/site data enabled.

New releases are automatically checked when you return online, reopen the app, or periodically while it is open. Updates are cached before activation. A quiz is not interrupted for an update: return to Home or close and reopen the app after practice. When multiple app windows are open, close them to finish activation. No reinstallation is normally necessary. An update cannot download while the device is offline. Browser caching policies vary and clearing browser storage may require another online visit.

## Run locally

Serve the `site/` directory on localhost:

```sh
python3 -m http.server 8000 --directory site
```

Open http://localhost:8000. Opening the HTML directly from file storage does not guarantee PWA installation.

## Develop and test

The application uses standard HTML, CSS, JavaScript, a manifest and service worker. No build or production dependencies are required. Node and Playwright are only for automated tests.

```sh
npm ci --ignore-scripts
npx --no-install playwright install --with-deps chromium
npm test
```

Tests cover arithmetic, responsive layout, both answer modes, input validation, scoring, timeout, pause, installation help, offline relaunch, cache/update isolation, installability and CSP. For a published site, set `TEST_URL` to the complete HTTPS app URL (with trailing slash) when running the browser test. Actual device installation is a separate check.

GitHub Actions publishes the verified `site/` directory from main only. Update the service worker cache version whenever cached assets change. To roll back, revert the release and assign a new cache version.

## Privacy and security

No learner information or score history is sent by the application. An optional nickname and avatar preference are saved only in the current browser, with a Profile button to change or remove them. We recommend a nickname, not a full name. Quiz state stays in memory. The browser also stores app assets for offline use. The hosting provider may process standard network logs. The public build contains no private learner name or details. See [SECURITY.md](SECURITY.md) for reporting and security boundaries.

## Share or contribute

If Math Club is helpful, share the app link with another parent or teacher, star the repository, or open an issue with your suggestion. Contributions that keep the app simple, accessible, child-friendly and offline-first are welcome.

## License

MIT. See [LICENSE](LICENSE).
