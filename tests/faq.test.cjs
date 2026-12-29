const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { JSDOM } = require("jsdom");
const axe = require("axe-core");

const root = path.resolve(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const css = fs.readFileSync(path.join(root, "css/style.css"), "utf8");
const script = fs.readFileSync(path.join(root, "js/script.js"), "utf8");

function setup(t) {
  const dom = new JSDOM(html, {
    runScripts: "outside-only",
    url: "https://example.test/faq-accordion/",
    pretendToBeVisual: true,
  });
  t.after(() => dom.window.close());
  const document = dom.window.document;
  const style = document.createElement("style");
  style.textContent = css;
  document.head.append(style);
  dom.window.eval(script);
  return {
    window: dom.window,
    document,
    buttons: [...document.querySelectorAll(".faq-question")],
    style,
  };
}

function assertState(document, button, expanded) {
  const panel = document.getElementById(button.getAttribute("aria-controls"));
  assert.ok(panel, "The control must reference an existing answer");
  assert.equal(panel.getAttribute("aria-labelledby"), button.id);
  assert.equal(button.getAttribute("aria-expanded"), String(expanded));
  assert.equal(panel.hidden, !expanded);
  assert.equal(
    button.querySelector("img").getAttribute("src"),
    "./assets/images/icon-" + (expanded ? "minus" : "plus") + ".svg",
  );
  if (!expanded) {
    assert.equal(document.defaultView.getComputedStyle(panel).display, "none");
  } else {
    assert.notEqual(document.defaultView.getComputedStyle(panel).display, "none");
  }
}

test("semantic buttons, headings, labelled panels and initial states", (t) => {
  const { document, buttons } = setup(t);
  assert.equal(document.querySelectorAll("main").length, 1);
  assert.equal(document.querySelectorAll("h1").length, 1);
  assert.equal(document.querySelector("h1").textContent.trim(), "FAQs");
  assert.equal(buttons.length, 4);
  assert.equal(new Set(buttons.map((b) => b.id)).size, 4);
  assert.equal(new Set(buttons.map((b) => b.getAttribute("aria-controls"))).size, 4);
  for (const [index, button] of buttons.entries()) {
    assert.equal(button.tagName, "BUTTON");
    assert.equal(button.type, "button");
    assert.equal(button.parentElement.tagName, "H2");
    assert.equal(button.tabIndex, 0);
    assert.equal(button.querySelector("img").alt, "");
    assert.equal(button.querySelector(".faq-icon").getAttribute("aria-hidden"), "true");
    assertState(document, button, index === 0);
  }
  assert.equal(document.querySelector("h1 img").alt, "");
});

test("each answer can be opened and closed independently, without losing focus", (t) => {
  const { document, buttons } = setup(t);
  for (const [i, button] of buttons.entries()) {
    button.focus();
    if (i === 0) button.click(); // Close the initially open answer.
    assertState(document, button, false);
    button.click();
    assertState(document, button, true);
    assert.equal(document.activeElement, button);
  }
  // Multiple expanded answers are allowed.
  for (const button of buttons) assertState(document, button, true);
  for (const button of buttons) {
    button.click();
    assertState(document, button, false);
  }
});

test("arrow, Home and End shortcuts move focus without changing expanded states", (t) => {
  const { document, window, buttons } = setup(t);
  const press = (key, expected, prevented = true) => {
    const event = new window.KeyboardEvent("keydown", {
      key, bubbles: true, cancelable: true,
    });
    document.activeElement.dispatchEvent(event);
    assert.equal(event.defaultPrevented, prevented);
    assert.equal(document.activeElement, buttons[expected]);
  };
  buttons[0].focus();
  press("ArrowDown", 1);
  press("ArrowUp", 0);
  press("ArrowUp", 3);
  press("ArrowDown", 0);
  press("End", 3);
  press("Home", 0);
  press("Tab", 0, false);
  press("Enter", 0, false);
  press(" ", 0, false);
  buttons.forEach((button, i) => assertState(document, button, i === 0));
});

test("local variable font files referenced by CSS exist", () => {
  const fonts = [...css.matchAll(/@font-face\s*\{([^}]+)\}/g)].map((match) => match[1]);
  assert.equal(fonts.length, 2);
  for (const font of fonts) {
    const src = font.match(/src:\s*([^;]+)/)?.[1] ?? "";
    const local = src.match(/url\(["']?(\.\.\/assets\/fonts\/[^"')]+)["']?\)/);
    assert.ok(local, "Work Sans must come from bundled local files");
    assert.ok(fs.statSync(path.resolve(root, "css", local[1])).isFile());
    assert.match(font, /font-family:\s*"Work Sans"/);
    assert.match(font, /font-weight:\s*100 900/);
  }
  assert.doesNotMatch(html, /fonts\.(googleapis|gstatic)\.com/);
});

test("normal, hover, focus and answer text contrast uses the actual CSS declarations", (t) => {
  const { style } = setup(t);
  const rules = [...style.sheet.cssRules];
  const declaration = (selector, property) => {
    const rule = rules.find((entry) => entry.selectorText?.replace(/\s+/g, " ") === selector);
    assert.ok(rule, "Missing CSS selector: " + selector);
    return rule.style.getPropertyValue(property).trim();
  };
  const color = (selector, property) => {
    const value = declaration(selector, property);
    const variable = value.match(/^var\((--[^)]+)\)$/);
    return variable ? declaration(":root", variable[1]) : value;
  };
  function luminance(color) {
    const rgb = color.match(/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/);
    assert.ok(rgb || /^#[0-9a-f]{6}$/i.test(color), "Unsupported color: " + color);
    const channels = rgb ? rgb.slice(1).map(Number) : color.slice(1).match(/../g).map((channel) => parseInt(channel, 16));
    return channels.map((channel) => channel / 255)
      .map((channel) => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4)
      .reduce((sum, channel, index) => sum + channel * [0.2126, 0.7152, 0.0722][index], 0);
  }
  function contrast(foreground, background, minimum = 4.5) {
    const values = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
    const ratio = (values[0] + 0.05) / (values[1] + 0.05);
    assert.ok(ratio >= minimum, foreground + " on " + background + ": " + ratio.toFixed(2));
  }
  const card = color(".faq-section", "background-color");
  const body = color("body", "background-color");
  contrast(color(".faq-question", "color"), card);
  contrast(color(".faq-answer", "color"), card);
  contrast(color(".faq-question:hover, .faq-question:focus-visible", "color"), card);
  contrast(color(".attribution", "color"), body);
  contrast(color(".attribution a", "color"), body);
  contrast(color(".attribution a:hover", "color"), body);
  const outline = declaration(":where(.faq-question, .attribution a):focus-visible", "outline");
  assert.match(outline, /^2px solid var\(--purple-950\)$/);
  contrast(declaration(":root", "--purple-950"), card, 3);
  contrast(declaration(":root", "--purple-950"), body, 3);
});

test("axe checks semantic/accessibility rules in collapsed and expanded states", async (t) => {
  const { window, document, buttons } = setup(t);
  window.eval(axe.source);
  const scan = async () => {
    const results = await window.axe.run(document, {
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] },
      // jsdom cannot calculate rendered color contrast; tested separately.
      rules: { "color-contrast": { enabled: false } },
    });
    assert.equal(results.violations.length, 0, JSON.stringify(results.violations.map(({ id, nodes }) => ({ id, nodes: nodes.map((n) => n.target) }))));
  };
  await scan();
  buttons.slice(1).forEach((button) => button.click());
  await scan();
  buttons.forEach((button) => button.click());
  await scan();
});

test("decorative background stays viewport-fixed and changes pattern only by aspect ratio", (t) => {
  const { style } = setup(t);
  const rules = [...style.sheet.cssRules];
  const background = rules.find((rule) => rule.selectorText === ".background-img");
  assert.equal(background.style.getPropertyValue("position"), "fixed");
  assert.match(background.style.getPropertyValue("height"), /^\d+(\.\d+)?svh$/);
  assert.match(background.style.getPropertyValue("background"), /background-pattern-desktop\.svg/);
  const responsiveRules = rules.filter((rule) => rule.type === 4)
    .flatMap((media) => [...media.cssRules]
      .filter((rule) => rule.selectorText === ".background-img")
      .map((rule) => ({ media, rule })));
  assert.equal(responsiveRules.length, 1);
  assert.match(responsiveRules[0].media.conditionText, /aspect-ratio/);
  assert.match(responsiveRules[0].rule.style.getPropertyValue("height"), /^\d+(\.\d+)?svh$/);
  assert.match(responsiveRules[0].rule.style.getPropertyValue("background-image"), /background-pattern-mobile\.svg/);
});
