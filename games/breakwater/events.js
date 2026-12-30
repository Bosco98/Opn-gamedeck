const modules = Object.values(
  import.meta.glob(
    ["./courts.js", "./water.js", "./precision.js", "./flight.js", "./cycling.js", "./fencing.js"],
    { eager: true },
  ),
);
const tips = Object.assign({}, ...modules.map((m) => m.tips));
const sports = [
  ["archery", "Archery", "M25 2a13 13 0 1 0 5 9M19 9a7 7 0 1 0 4 5M16 16 29 3m-6 1v5h6"],
  [
    "basketball",
    "Basketball",
    "M30 16A14 14 0 1 1 2 16a14 14 0 1 1 28 0M6 6l20 20M6 26 26 6M2 13q14 3 17 17M13 2q3 14 17 17",
  ],
  ["canoe", "Canoeing", "M2 20h28l-5 6H7zM9 29 25 4m-1 7-4-3 3-6 5 3z"],
  ["flight", "Gliding", "M2 15l12-5 1-8h2l1 8 12 5v3l-12-2-1 9 4 3v1H11v-1l4-3-1-9-12 2z"],
  [
    "bowling",
    "Bowling",
    "M18 21a8 8 0 1 0-16 0 8 8 0 1 0 16 0M7 18h.2m3-2h.2m1 4h.2M21 29q-4-6 0-15c3-5-3-12 3-12s0 7 3 12q4 9 0 15zM22 10h4",
  ],
  ["golf", "Golf", "M12 24V2l16 6-16 4M7 22a13 4 0 1 0 11 0M24 17h.2"],
  ["powerboat", "Powerboat", "M2 16h28l-7 7H5zM8 16l2-7h8l6 7M2 27q4-3 8 0t8 0 8 0"],
  ["fencing", "Fencing", "M4 3l5 2 18 23M28 3l-5 2L5 28M3 19l10 9M19 28l10-9M6 5l14 17M26 5 12 22"],
  [
    "tennis",
    "Table tennis",
    "M18 21l-6-6C2 5 20-3 27 6s-2 23-9 15ZM9 12l12 12m-8-6L5 28l-3-3 9-8M28 26a2 2 0 1 0 1 4 2 2 0 1 0-1-4",
  ],
  ["disc", "Flying disc", "M2 14c1-6 27-12 28-5s-27 14-28 5ZM2 14l2 4c4 6 28-2 26-8M3 25l15-4M8 29l9-2"],
  [
    "cycling",
    "Cycling",
    "M14 21a6 6 0 1 0-12 0 6 6 0 1 0 12 0M30 21a6 6 0 1 0-12 0 6 6 0 1 0 12 0M8 21l6-12h7l3 12m-8 0-5-15h-3m0 15h8l5-12 1-4h4",
  ],
  [
    "wakeboard",
    "Wakeboard",
    "M3 24l18-20c5-4 10 1 7 6L10 29c-5 3-10-1-7-5ZM11 17l5 4m1-11 4 5M3 12l5-5M22 26l5-5",
  ],
];
export const events = sports.map(([id, title, path]) => ({
  id,
  title,
  path,
  tip: tips[id],
  create: modules.find((m) => m[id])?.[id],
}));
