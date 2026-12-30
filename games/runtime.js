import { menuBridge } from "./phone-menu.js";
import { localControls } from "./local.js";
import { OpenControl, isConsoleEmbedded } from "@bosco98/opencontrol-sdk";

// A standalone cartridge uses its keyboard controls. Only the deck owns a room.
export function connect({ game, playing, profile, maxPlayers = 2, ...callbacks }) {
  let session;
  if (isConsoleEmbedded()) {
    const local = localControls(game, callbacks, playing);
    OpenControl.host({ controller: profile, maxPlayers })
      .then((host) => {
        session = host;
        bindPlayers(host, {
          ...callbacks,
          game,
          onJoin(i, name) {
            local.phoneJoin(i);
            callbacks.onJoin?.(i, name);
          },
          onLeave(i) {
            local.phoneLeave(i);
            callbacks.onLeave?.(i);
          },
        });
      })
      .catch((error) => console.error("Game controller connection failed", error));
  }
  return {
    send(slot, type, data) {
      session?.players.find((p) => p.index === slot && p.status === "connected")?.send(type, data);
    },
    vibrate(slot, pattern) {
      session?.players.find((p) => p.index === slot && p.status === "connected")?.vibrate(pattern);
    },
  };
}

export function bindPlayers(host, { onInput, onJoin, onLeave, game, menu, pause }) {
  const bridge = menu && menuBridge(game, menu, pause);
  const subscriptions = new Map();
  function attach(player) {
    if (subscriptions.has(player)) return;
    subscriptions.set(
      player,
      player.onAnyInput((event, data) => {
        if (event === "game:request" && bridge) bridge.sync(player, true);
        else if (event === "game:action" && bridge) bridge.handle(player, data || {});
        else onInput(player.index, event, data ?? {});
      }),
    );
    onJoin?.(player.index, player.name);
    bridge?.sync(player);
  }
  function release(player) {
    const unsubscribe = subscriptions.get(player);
    if (!unsubscribe) return;
    unsubscribe();
    bridge?.remove(player);
    subscriptions.delete(player);
    onLeave?.(player.index);
  }
  if (bridge) {
    // Timers, keyboard and gamepad actions can all change the screen.
    const timer = setInterval(() => {
      for (const player of subscriptions.keys()) bridge.sync(player);
    }, 120);
    host.on("close", () => clearInterval(timer));
  }
  host.on("join", attach);
  host.on("reconnect", attach);
  host.on("disconnect", release);
  host.on("leave", release);
  host.on("close", () => subscriptions.forEach((_, player) => release(player)));
  for (const player of host.players) {
    if (player.status === "connected") attach(player);
  }
}
