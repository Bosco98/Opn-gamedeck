import * as T from "three";
const off = () => new T.Vector3(-999, -999, -999);
export const lighting = {
  lamps: { value: [off(), off(), off(), off()] },
  heroes: { value: [off(), off()] },
  beat: { value: 0 },
};
