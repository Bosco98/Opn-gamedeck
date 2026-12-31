window.deckScreen = () =>
  fight() ? "play" : menu.page === "play" ? "modes" : menu.page;
window.deckMenu = () => {
  const ui = document.querySelector("#ui");
  const actions = [];
  for (const button of ui.querySelectorAll("button[data-act]:enabled")) {
    if (!button.getClientRects().length || button.closest("aside")) continue;
    const label =
      button.getAttribute("aria-label") ||
      button.innerText.trim().replace(/\s+/g, " ") ||
      button.title;
    if (label && !(button.dataset.act === "back" && menu.page === "pause"))
      actions.push([label, () => button.click()]);
  }
  return { title: ui.querySelector("h1")?.innerText || "Splotch", actions };
};
