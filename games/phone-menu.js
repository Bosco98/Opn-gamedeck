// Only send labels to the phone. Resolve an action against the current
// screen so a delayed tap cannot start a new game or select the wrong item.
export function menuBridge(game, describe, pause) {
  const last = new Map();
  let version = 0;
  function sync(player, force = false) {
    const menu = describe(player.index);
    const view = {
      game,
      title: menu?.title || "",
      labels: menu?.actions.map(([label]) => label) || [],
    };
    const key = JSON.stringify(view);
    if (!force && last.get(player)?.key === key) return;
    const id = ++version;
    last.set(player, { key, id });
    player.send("game:menu", { ...view, id });
  }
  function handle(player, data) {
    if (data.game !== game) return;
    sync(player);
    if (data.id !== last.get(player)?.id) return;
    const menu = describe(player.index);
    if (!menu && data.index === -1) pause();
    else if (menu && Number.isInteger(data.index)) menu.actions[data.index]?.[1]();
    sync(player, true);
  }
  return { sync, handle, remove: (player) => last.delete(player) };
}
