# VN BHXH Lump-Sum Calc

An offline-first Vietnam Social Insurance lump-sum withdrawal (**BHXH một lần**) estimator for iPhone, iPad, Android phones and tablets, and desktop browsers.

Designed strictly for **Vietnam (`VN`)** social insurance rules (`1.5×` average indexed monthly salary per year before 2014 + `2.0×` per year from 2014 onward, with Law 41/2024/QH15 pre-2014 odd-month carryover and 2025–2026 CPI adjustment tables).

> **Disclaimer**: Local estimate only. Not official legal, tax, or financial advice. Confirm final eligibility and payout via VssID or BHXH Việt Nam.

## Page views

On the official site, [GoatCounter](https://www.goatcounter.com/help/privacy) counts online page visits under the fixed path `/vn-bhxh-lump/`. The request uses a fixed title and a random cache buster. It excludes URL parameters, fragments, user input and actions. Local previews, offline launches and downloaded files skip counting.

## Updates and offline use

Browser tabs check for a new release each time you open or reload the page. An installed app keeps a separate copy. Use **? → Check for updates and install** in the installed app to upgrade it. Both modes can use their last complete copy offline.

To keep a version, download its offline HTML before updating. With the page focused, use Ctrl+S, ⌘S or **? → Download offline HTML**. Open the saved file in a browser with JavaScript enabled.

For iPhone and iPad, use Safari’s Share menu and Add to Home Screen. For Android phones and tablets, open Chrome’s menu and choose Install or Add to Home screen.

Languages supported in UI: Vietnamese (`vi`) and English (`en`), with automatic fallback to `en`. All calculation state is saved only in local browser storage.

## Development

Use Node.js 22.15+ or 24+ and Git. Run from the project root.

```sh
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

## Author and license

I write under the pen name TaiOne, which sounds like Taiwan. If these little tools make your day a bit easier, I hope they’ll bring Taiwan a little closer to your heart.

[MIT License](LICENSE) · [Handoff](docs/HANDOFF.md)
