window.deckKey = (code, down) => {
  const light = code === "MouseLeft";
  const key = light ? "Mouse0" : "Mouse2";
  if (!down) this.keys.delete(key);
  else if (playing()) {
    this.device = "keys";
    this.touch.disable();
    this.mouse = undefined;
    primary.input[light ? "light" : "heavy"] = true;
    this.keys.add(key);
  }
};
