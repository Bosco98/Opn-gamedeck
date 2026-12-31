// OpenDeck text-only course signage.
export const paints = {
  bluewater: ["#53dcff", "#2561b6", "#101f44"],
  cairn: ["#efb854", "#ab6625", "#271835"],
  redrock: ["#ff664c", "#bb3756", "#240e2d"],
  coast: ["#54eada", "#157977", "#142c40"],
  harbour: ["#fb83f7", "#7744bd", "#301154"],
};
export function mark(id: string, name: string) {
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 620 270"><rect width="620" height="270" rx="23" fill="#0b1422"/><rect x="30" y="54" width="74" height="13" fill="' +
    (paints[id]?.[0] || "#fff") +
    '"/><text x="30" y="148" font-size="55" font-family="sans-serif" font-weight="900" fill="white">' +
    name +
    '</text><text x="32" y="213" letter-spacing="6" font-family="sans-serif" font-size="25" fill="#abecff">OPENDECK</text></svg>'
  );
}
export const scopedMark = mark;
export const harbourPanel = () => mark("harbour", "Harbour City");
export const ridgePanel = () => mark("redrock", "Redrock Ridge");
export const cairnLintel = () => mark("cairn", "Fort Cairn");
export const bayGantry = () => mark("coast", "Crescent Bay");
export const displays = "data:image/svg+xml," + encodeURIComponent(mark("bluewater", "Circuit Series"));
export const prints = displays;
export function poster() {
  return '<div style="position:absolute;inset:0;background:linear-gradient(110deg,#08162c,#214575)"></div>';
}
