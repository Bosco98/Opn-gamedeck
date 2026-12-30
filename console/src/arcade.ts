import titles from "../../games/arcade/list.json";
export function arcade(id: string) {
  return Object.hasOwnProperty.call(titles, id) ? titles[id as keyof typeof titles] : undefined;
}
