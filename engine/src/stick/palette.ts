// Flat "Simply Animated" style colours. Stick figure = white on dark, gold = reward.
export const C = {
  black: "#0b0b0d",
  night: "#111827",
  white: "#ffffff",
  offWhite: "#f2efe8",
  grey: "#9aa0a6",
  darkGrey: "#3a3d42",
  gold: "#f7c948",
  goldLight: "#ffe08a",
  goldDark: "#c8921a",
  goldDeep: "#8a5d0b",
  sky: "#9bd4f5",
  skyDeep: "#4aa3df",
  water: "#2f86c9",
  waterDark: "#1d5f97",
  waterLight: "#6cb6e8",
  grass: "#63b33f",
  grassDark: "#3f8a2a",
  soil1: "#8a5a36",
  soil2: "#714829",
  soil3: "#5b3a20",
  soil4: "#452b17",
  soil5: "#311e10",
  rock: "#8b8f94",
  rockDark: "#5f6368",
  wood: "#a8743f",
  woodDark: "#7a5229",
  red: "#e8463c",
  green: "#3ecf6e",
  sun: "#ffd166",
};
/** Mix a hex colour toward black (amt 0..1). */
export const shade = (hex: string, amt: number) => {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const f = (c: number) => Math.round(c * (1 - amt)).toString(16).padStart(2, "0");
  return `#${f(r)}${f(g)}${f(b)}`;
};
/** Mix a hex colour toward white (amt 0..1). */
export const tint = (hex: string, amt: number) => {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const f = (c: number) => Math.round(c + (255 - c) * amt).toString(16).padStart(2, "0");
  return `#${f(r)}${f(g)}${f(b)}`;
};
