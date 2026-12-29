const buttons = Array.from(document.querySelectorAll(".faq-question"));

buttons.forEach((button, index) => {
  const answer = document.getElementById(button.getAttribute("aria-controls"));
  const icon = button.querySelector(".arrow-icon");

  // A native button already handles clicking, Enter and Space.
  button.addEventListener("click", () => {
    const expanded = button.getAttribute("aria-expanded") !== "true";

    // Keep the visible content and the state announced to screen readers in sync.
    button.setAttribute("aria-expanded", String(expanded));
    answer.hidden = !expanded;
    icon.src = expanded
      ? "./assets/images/icon-minus.svg"
      : "./assets/images/icon-plus.svg";
  });

  // Optional accordion shortcuts, while preserving normal Tab navigation.
  button.addEventListener("keydown", (event) => {
    let nextIndex;

    switch (event.key) {
      case "ArrowDown":
        nextIndex = (index + 1) % buttons.length;
        break;
      case "ArrowUp":
        nextIndex = (index - 1 + buttons.length) % buttons.length;
        break;
      case "Home":
        nextIndex = 0;
        break;
      case "End":
        nextIndex = buttons.length - 1;
        break;
      default:
        return;
    }

    event.preventDefault();
    buttons[nextIndex].focus();
  });
});
