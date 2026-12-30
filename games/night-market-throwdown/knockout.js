// The exchange is over. Play the reaction on a separate clock so no second
// hit or round timeout can change the result during the fall.
export const stop = 0.18,
  landing = 0.82,
  duration = 1.48;
const smooth = (x) => {
  const u = Math.max(0, Math.min(1, x));
  return u * u * (3 - 2 * u);
};
export function knockout(players) {
  const origin = players.map((f) => ({ x: f.x, y: f.y }));
  const strong = players.some((f) => f.attack?.special);
  const kick = players.some(
    (f) => f.attack?.kind === "uppercut" || (f.attack?.kick && f.attack.kind !== "sweep"),
  );
  return { origin, age: 0, strong, kick };
}
export function advanceKO(ko, players, dt, land) {
  const previous = ko.age;
  ko.age = Math.min(duration, previous + dt);
  const u = Math.max(0, (ko.age - stop) / (landing - stop));
  const flight = Math.min(1, u);
  const elapsed = Math.max(0, ko.age - landing);
  players.forEach((f, i) => {
    const start = ko.origin[i];
    if (f.hp) {
      if (f.attack && u > 0) {
        f.attack.time += dt * (0.32 + 0.68 * smooth(u));
        if (f.attack.time >= f.attack.duration) f.attack = null;
      }
      f.salute = smooth((ko.age - landing - 0.02) / 0.56);
      f.y = start.y * (1 - smooth(u * 1.45));
      return;
    }
    const drive = ko.strong ? 1.95 : ko.kick ? 1.56 : 1.18;
    f.fall = smooth((u - 0.06) / 0.94);
    f.stun = 1;
    f.x = start.x - f.face * drive * (1 - (1 - flight) ** 2 + 0.12 * smooth(elapsed / 0.26));
    f.y =
      start.y * (1 - flight) +
      4 * flight * (1 - flight) * (ko.strong ? 0.82 : ko.kick ? 0.58 : 0.32) +
      0.12 * Math.sin(Math.PI * Math.min(1, elapsed / 0.18));
    if (previous < landing && ko.age >= landing) land(f.x, i);
  });
  return ko.age >= duration;
}
