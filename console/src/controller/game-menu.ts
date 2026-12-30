import type { ControllerSession } from "@bosco98/opencontrol-sdk";
import { INPUT_HOME } from "../oc-messages";

interface Screen {
  game: string;
  id: number;
  title: string;
  labels: string[];
}

export function gameMenu(overlay: HTMLElement, session: ControllerSession) {
  let view: Screen | undefined,
    game: string | undefined,
    lead = false;
  const trigger = document.createElement("button");
  trigger.className = "game-trigger hidden";
  trigger.textContent = "Menu";
  const sheet = document.createElement("section");
  sheet.className = "game-options hidden";
  sheet.setAttribute("aria-label", "Game menu");
  overlay.append(trigger, sheet);
  const hide = () => sheet.classList.add("hidden");
  function option(label: string, action: () => void) {
    const key = document.createElement("button");
    key.textContent = label;
    key.onclick = action;
    sheet.append(key);
  }
  function show(screen: Screen, confirm = false) {
    sheet.replaceChildren();
    const title = document.createElement("strong");
    title.textContent = confirm ? "Leave this game for everyone?" : screen.title;
    sheet.append(title);
    if (confirm) {
      option("Stay", () => show(screen));
      option("Leave game", () => session.sendInput(INPUT_HOME, {}));
    } else {
      screen.labels.forEach((label, index) =>
        option(label, () => {
          session.sendInput("game:action", { game, id: screen.id, index });
        }),
      );
      option("Show controls", hide);
      if (lead) option("Library", () => show(screen, true));
    }
    sheet.classList.remove("hidden");
  }
  trigger.onclick = () => {
    if (!view) return;
    if (view.title) show(view);
    else session.sendInput("game:action", { game, id: view.id, index: -1 });
  };
  return {
    profile(next: string | undefined, crowned: boolean) {
      if (game !== next) {
        game = next;
        if (next) {
          session.sendInput("game:request", {});
          // The shell can send the profile before the cartridge has attached.
          window.setTimeout(() => {
            if (overlay.isConnected && game === next && !view) session.sendInput("game:request", {});
          }, 1200);
        }
        view = undefined;
        hide();
        trigger.classList.add("hidden");
      }
      const changed = lead !== crowned;
      lead = crowned;
      if (changed && view && !sheet.classList.contains("hidden")) show(view);
    },
    receive(data: unknown) {
      const s = data as Screen;
      if (!game || !s || s.game !== game || !Array.isArray(s.labels) || !Number.isInteger(s.id)) return;
      view = s;
      trigger.classList.remove("hidden");
      if (s.title) show(s);
      else hide();
    },
  };
}
