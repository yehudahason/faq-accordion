const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { resolve } = require("node:path");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright");

const url = pathToFileURL(resolve(__dirname, "../../index.html")).href;
let browser;

before(async () => { browser = await chromium.launch(); });
after(async () => { await browser?.close(); });

async function open(t, viewport = { width: 1440, height: 900 }, options = {}) {
  const page = await browser.newPage({ viewport, ...options });
  t.after(() => page.close());
  await page.goto(url);
  await page.evaluate(() => document.fonts.ready);
  return page;
}

async function checkState(button, expanded) {
  assert.equal(await button.getAttribute("aria-expanded"), String(expanded));
  const id = await button.getAttribute("aria-controls");
  const panel = button.page().locator("#" + id);
  assert.equal(await panel.isVisible(), expanded);
  assert.match(await button.locator("img").getAttribute("src"), expanded ? /icon-minus\.svg$/ : /icon-plus\.svg$/);
}

async function expandAll(page) {
  for (const button of await page.getByRole("button").all()) {
    if (await button.getAttribute("aria-expanded") === "false") await button.click();
  }
}

async function focused(locator) {
  assert.ok(await locator.evaluate((el) => el === document.activeElement));
  assert.ok(await locator.evaluate((el) => {
    const style = getComputedStyle(el);
    return style.outlineStyle !== "none" && parseFloat(style.outlineWidth) >= 2;
  }), "Focused control must have a visible outline");
}

test("keyboard: Tab, Shift+Tab, Enter, Space, arrows, Home and End", async (t) => {
  const page = await open(t);
  const buttons = await page.getByRole("button").all();
  assert.equal(buttons.length, 4);
  await page.keyboard.press("Tab");
  await focused(buttons[0]);
  await page.keyboard.press("Enter");
  await checkState(buttons[0], false);
  await focused(buttons[0]);
  await page.keyboard.press("Space");
  await checkState(buttons[0], true);
  await page.keyboard.press("Tab");
  await focused(buttons[1]);
  await page.keyboard.press("Space");
  await checkState(buttons[1], true);
  await checkState(buttons[0], true);
  await page.keyboard.press("Shift+Tab");
  await focused(buttons[0]);
  await page.keyboard.press("ArrowUp");
  await focused(buttons[3]);
  await page.keyboard.press("ArrowDown");
  await focused(buttons[0]);
  await page.keyboard.press("End");
  await focused(buttons[3]);
  await page.keyboard.press("Home");
  await focused(buttons[0]);
  await page.keyboard.press("End");
  await page.keyboard.press("Tab");
  await focused(page.getByRole("link", { name: "@Yehuda Hason" }));
  await page.keyboard.press("Shift+Tab");
  await focused(buttons[3]);
});

test("accessible names, headings, expanded states and hidden content in accessibility tree", async (t) => {
  const page = await open(t);
  const first = page.getByRole("button", { name: "What is Frontend Mentor, and how will it help me?", exact: true });
  const second = page.getByRole("button", { name: "Is Frontend Mentor free?", exact: true });
  assert.equal(await page.getByRole("heading", { name: "FAQs", level: 1 }).count(), 1);
  assert.equal(await page.getByRole("heading", { level: 2 }).count(), 4);
  assert.equal(await page.getByRole("button", { expanded: true }).count(), 1);
  let tree = await page.locator("main").ariaSnapshot();
  assert.match(tree, /Frontend Mentor offers realistic coding challenges/);
  assert.doesNotMatch(tree, /Yes, Frontend Mentor offers both free and premium coding/);
  await second.click();
  await checkState(second, true);
  tree = await page.locator("main").ariaSnapshot();
  assert.match(tree, /Yes, Frontend Mentor offers both free and premium coding/);
  assert.equal(await page.getByRole("region", { name: "Is Frontend Mentor free?" }).count(), 1);
  await first.click();
  await checkState(first, false);
  tree = await page.locator("main").ariaSnapshot();
  assert.doesNotMatch(tree, /Frontend Mentor offers realistic coding challenges/);
});

for (const design of [
  { width: 1440, height: 900, cardWidth: 600, cardHeight: 565, backgroundHeight: 320 },
  { width: 375, height: 812, cardWidth: 327, cardHeight: 528, backgroundHeight: 232 },
]) {
  test("reference layout and local font at " + design.width + "px", async (t) => {
    const page = await open(t, { width: design.width, height: design.height });
    const card = await page.locator(".faq-section").boundingBox();
    assert.ok(Math.abs(card.width - design.cardWidth) <= 1);
    assert.ok(Math.abs(card.height - design.cardHeight) <= 10, "Card height: " + card.height);
    assert.ok(Math.abs(card.x + card.width / 2 - design.width / 2) <= 1);
    assert.ok(Math.abs(card.y + card.height / 2 - design.height / 2) <= 1);
    const bg = await page.locator(".background-img").boundingBox();
    assert.ok(Math.abs(bg.height - design.backgroundHeight) <= 1);
    assert.ok(await page.evaluate(() => [...document.fonts].some((f) =>
      f.family.replaceAll('"', "") === "Work Sans" && f.status === "loaded")));
  });
}

test("background remains viewport-fixed during scrolling and viewport scaling", async (t) => {
  const page = await open(t, { width: 1440, height: 900 });
  const background = page.locator(".background-img");
  const initial = await background.boundingBox();
  const image = await background.evaluate((el) => getComputedStyle(el).backgroundImage);
  assert.equal(await background.evaluate((el) => getComputedStyle(el).position), "fixed");
  await expandAll(page);
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  assert.ok(await page.evaluate(() => scrollY > 0));
  const scrolled = await background.boundingBox();
  assert.equal(scrolled.y, 0);
  assert.ok(Math.abs(scrolled.height - initial.height) <= 1);
  // Halving the CSS viewport approximates 200% desktop page zoom.
  await page.setViewportSize({ width: 720, height: 450 });
  const scaled = await background.boundingBox();
  assert.equal(scaled.y, 0);
  assert.ok(Math.abs(scaled.height * 2 - initial.height) <= 1);
  assert.ok(Math.abs(scaled.width * 2 - initial.width) <= 2);
  // Even crossing the card's mobile breakpoint should not switch the pattern.
  await page.setViewportSize({ width: 360, height: 225 });
  const scaledAgain = await background.boundingBox();
  assert.ok(Math.abs(scaledAgain.height * 4 - initial.height) <= 1);
  assert.equal(await background.evaluate((el) => getComputedStyle(el).backgroundImage), image);
});

for (const width of [320, 375, 620, 621, 768, 1440, 1920]) {
  test("expanded answers stay inside viewport and above footer at " + width + "px", async (t) => {
    const page = await open(t, { width, height: 550 });
    await expandAll(page);
    assert.equal(await page.getByRole("button", { expanded: true }).count(), 4);
    const geometry = await page.evaluate(() => {
      const card = document.querySelector(".faq-section").getBoundingClientRect();
      const footer = document.querySelector("footer").getBoundingClientRect();
      return {
        scrollWidth: document.documentElement.scrollWidth,
        viewport: document.documentElement.clientWidth,
        cardLeft: card.left,
        cardRight: card.right,
        cardBottom: card.bottom,
        footerTop: footer.top,
        allAnswersFit: [...document.querySelectorAll(".faq-answer")].every((el) =>
          el.scrollHeight <= el.clientHeight + 1 && el.scrollWidth <= el.clientWidth + 1),
      };
    });
    assert.ok(geometry.scrollWidth <= geometry.viewport);
    assert.ok(geometry.cardLeft >= 0 && geometry.cardRight <= geometry.viewport);
    assert.ok(geometry.cardBottom <= geometry.footerTop);
    assert.ok(geometry.allAnswersFit);
  });
}

test("text enlargement keeps answers readable", async (t) => {
  const page = await open(t, { width: 768, height: 550 });
  await page.addStyleTag({ content: ":root { font-size: 200%; }" });
  await expandAll(page);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.ok(await page.locator(".faq-answer").evaluateAll((els) =>
    els.every((el) => el.scrollHeight <= el.clientHeight + 1 && el.scrollWidth <= el.clientWidth + 1)));
});

test("forced colors preserve expansion symbols and visible focus", async (t) => {
  const page = await open(t, { width: 375, height: 812 }, { forcedColors: "active" });
  const button = page.getByRole("button").first();
  const symbol = () => button.locator(".faq-icon").evaluate((el) => getComputedStyle(el, "::before").content);
  await page.keyboard.press("Tab");
  await focused(button);
  assert.equal(await symbol(), '"−"');
  await page.keyboard.press("Enter");
  assert.equal(await symbol(), '"+"');
  assert.equal(await button.locator("img").isVisible(), false);
});

test("axe WCAG AA checks rendered page in initial and fully expanded states", async (t) => {
  const page = await open(t);
  await page.addScriptTag({ path: require.resolve("axe-core/axe.min.js") });
  async function scan() {
    const violations = await page.evaluate(async () => (await window.axe.run({
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] },
    })).violations.map(({ id, nodes }) => ({ id, nodes: nodes.map((node) => node.target) })));
    assert.deepEqual(violations, []);
  }
  await scan();
  await expandAll(page);
  await scan();
});

test("rendered contrast includes question hover and footer link", async (t) => {
  const page = await open(t);
  const contrast = async (locator, background, minimum = 4.5) => {
    const fg = await locator.evaluate((el) => getComputedStyle(el).color);
    const bg = await background.evaluate((el) => getComputedStyle(el).backgroundColor);
    function lum(rgb) {
      return rgb.match(/\d+/g).slice(0, 3).map(Number).map((v) => v / 255)
        .map((v) => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
        .reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
    }
    const [high, low] = [lum(fg), lum(bg)].sort((a, b) => b - a);
    assert.ok((high + 0.05) / (low + 0.05) >= minimum, fg + " on " + bg);
  };
  const card = page.locator(".faq-section");
  const question = page.getByRole("button").first();
  const answer = page.locator(".faq-answer").first();
  await contrast(question, card);
  await contrast(answer, card);
  await question.hover();
  await contrast(question, card);
  const link = page.getByRole("link");
  await contrast(link, page.locator("body"));
  await link.hover();
  await contrast(link, page.locator("body"));
});
