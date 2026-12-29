# FAQ Accordion

![Frontend Mentor FAQ accordion screenshot](./screenshot.png)

A responsive, accessible FAQ accordion built with vanilla HTML, CSS, and JavaScript as a solution to the [Frontend Mentor FAQ accordion challenge](https://www.frontendmentor.io/challenges/faq-accordion-wyfFdeBwBz).

**Live site:** [FAQ Accordion](https://yehudahason.github.io/faq-accordion/)

## Features

- Expand and collapse individual answers using a mouse, touch, or keyboard.
- Keep multiple answers open at the same time.
- Responsive layout based on the supplied desktop and mobile designs.
- Fixed decorative background that remains anchored during scrolling and adapts to viewport scaling.
- Locally hosted Work Sans variable fonts, with no external font requests.
- Visible hover and keyboard focus states.
- Support for high-contrast mode and text enlargement.
- Automated accessibility, interaction, and browser regression tests.

## Built with

- Semantic HTML5
- CSS custom properties, Flexbox, Grid, and media queries
- Vanilla JavaScript
- Node.js test runner, jsdom, axe-core, and Playwright (development only)

## Run locally

No build step or runtime dependencies are required. Open `index.html` in a browser, or serve the project with a local development server such as the VS Code Live Server extension.

## Keyboard navigation

| Key             | Action                                          |
| --------------- | ----------------------------------------------- |
| Tab / Shift+Tab | Move between questions and the attribution link |
| Enter / Space   | Open or close the focused answer                |
| Up / Down       | Move to the previous or next question           |
| Home / End      | Move to the first or last question              |

Each question uses a native HTML button with `aria-expanded` and `aria-controls` to expose its state to assistive technology. Collapsed answers are hidden from both the visual layout and the accessibility tree, and decorative icons are excluded from accessible names.

## Testing

Requires Node.js 24 or another version supported by the test dependencies. Install the development dependencies:

```sh
npm ci
```

Run the DOM and accessibility regression tests:

```sh
npm test
```

Run the Chromium browser suite:

```sh
npx playwright install chromium
npm run test:browser
```

The tests cover accordion behavior, semantic markup, keyboard focus, local fonts, color contrast, axe accessibility rules, responsive layouts, and the fixed background. Browser tests additionally verify native keyboard interaction and rendered styles.

See the [testing guide](./tests/README.md) for the manual accessibility checklist. Automated checks do not replace testing with a real screen reader.

## Project structure

```text
faq-accordion/
├── index.html       # FAQ structure and content
├── css/             # Styling and responsive layout
├── js/              # Accordion interactions
├── assets/          # Local fonts, icons, and backgrounds
├── design/          # Original design references
└── tests/           # DOM and browser regression tests
```

## Author

**Yehuda Hason**

- [GitHub](https://github.com/yehudahason)
- [Frontend Mentor](https://www.frontendmentor.io/profile/yehudahason)
