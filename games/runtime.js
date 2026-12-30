import { OpenControl, isConsoleEmbedded } from "@bosco98/opencontrol-sdk";

// A standalone cartridge uses its keyboard controls. Only the deck owns a room.
export function connect({ profile, maxPlayers = 2, ...callbacks }) {
  let session;
  if (isConsoleEmbedded()) {
    OpenControl.host({ controller: profile, maxPlayers })
      .then((host) => {
        session = host;
        bindPlayers(host, callbacks);
      })
      .catch((error) => console.error("Game controller connection failed", error));
  }
  return {
    vibrate(slot, pattern) {
      session?.players.find((p) => p.index === slot && p.status === "connected")?.vibrate(pattern);
    },
  };
}

export function bindPlayers(host, { onInput, onJoin, onLeave }) {
  const subscriptions = new Map();
  function attach(player) {
    if (subscriptions.has(player)) return;
    subscriptions.set(
      player,
      player.onAnyInput((event, data) => onInput(player.index, event, data ?? {})),
    );
    onJoin?.(player.index, player.name);
  }
  function release(player) {
    const unsubscribe = subscriptions.get(player);
    if (!unsubscribe) return;
    unsubscribe();
    subscriptions.delete(player);
    onLeave?.(player.index);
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
