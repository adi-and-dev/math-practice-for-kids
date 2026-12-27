# Math Practice for Kids — Math Club

Math Club is a lightweight, free, open-source arithmetic practice application for primary school learners. It is a static Progressive Web App (PWA), with no login, ads, tracking, backend or runtime package dependencies.

**Play:** [Math Club on GitHub Pages](https://anoopmmc.github.io/math-practice-for-kids/)

## What it does

- Addition, subtraction, multiplication and exact division; three difficulty levels.
- 5, 10, 20 or 30 questions; practice a single multiplication table or mixed facts.
- Times tables 1–12, swipe navigation, first-attempt scores and encouraging answer feedback.
- Review and practise mistakes; no timer or negative marks.
- Responsive, full-viewport layouts, optional nickname and avatar, and offline operation.

## Install on a phone

Open the HTTPS link in Chrome on Android and wait for **Offline ready**. Tap **Install** in Math Club or choose Install app / Add to Home screen in the browser menu. On iOS use Safari's Share menu and Add to Home Screen. After initial caching, reopen the installed app in airplane mode to practise offline. Browser support and wording vary; clearing browser storage may require another online visit.

## Run locally

Serve the `site/` directory on localhost, for example:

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

The tests cover the question engine, a Pages-like deployment subpath, viewport fit, score and mistake flows, offline relaunch, installability, cache isolation and content security policy. For a published site, set `TEST_URL` to the complete HTTPS app URL (with trailing slash) when running the browser test. Local tests simulate a mobile browser; actual device installation is a separate check.

The verified static assets in `site/` are published by GitHub Actions from main only. Update the service worker cache version when changing any cached asset. The service worker can activate an update after existing app tabs close. To roll back, revert the release and assign a new cache version.

## Privacy and security

No learner information or score history is sent by the application. An optional nickname and avatar preference are saved only in the current browser, with a Profile button to change or remove them. We recommend a nickname, not a full name. Quiz state stays in memory. The browser also stores app assets for offline use. The hosting provider may process standard network logs. The public build contains no private learner name or details. See [SECURITY.md](SECURITY.md) for reporting and security boundaries.

## License

MIT. See [LICENSE](LICENSE).
