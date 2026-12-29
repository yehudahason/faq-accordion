# Testing the FAQ accordion

The site is still static HTML, CSS and JavaScript; npm is only needed for the automated tests.

## Install and run

Use Node.js 24 (or a supported Node.js version for jsdom).

```sh
npm ci
npm test
npx playwright install chromium
npm run test:browser
```

The first suite runs in jsdom and checks HTML semantics, accordion state, independent expansion, focus movement, CSS declaration contrast, local font files and axe accessibility rules. jsdom does not simulate a real browser's layout or native keyboard activation.

The browser suite checks the actual layout against approximate dimensions measured from the JPG references, responsive behavior at 320–1920px, text enlargement, keyboard interaction, accessibility-tree content, rendered contrast, high-contrast mode and axe in Chromium. It needs a working Chromium environment.

## Manual accessibility checklist

Open `index.html` in a browser, then:

1. Press Tab until the first question has a clearly visible focus indicator.
2. Press Enter or Space to collapse and reopen the answer. Focus should stay on the question.
3. Tab and Shift+Tab through the questions and attribution link. Arrow Up/Down cycle between questions; Home/End move to the first/last question.
4. With a screen reader such as NVDA or VoiceOver, navigate the headings and buttons. The question should be announced with its name and expanded/collapsed state. The decorative icons should not be announced, and collapsed answers should not appear in reading order.
5. Open all answers at once on a narrow screen. Scroll to the final answer and footer; nothing should overlap, clip or scroll horizontally.
6. Check 200% text enlargement and the operating system's high-contrast/forced-colors mode.

Automated accessibility tests are useful regression checks but do not replace testing with a real screen reader.
