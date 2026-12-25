import type { Direction } from "./tiling";

const arrows = new Map<string,Direction>([["ArrowLeft","h"],["ArrowDown","j"],["ArrowUp","k"],["ArrowRight","l"]]);

/** Interpret one keystroke without taking browser navigation or text-selection shortcuts. */
export function windowShortcut(e:KeyboardEvent, prefixed:boolean, mac:boolean) {
  if (e.defaultPrevented || e.isComposing || e.metaKey) return;
  // Firefox on macOS also reports AltGraph for Option. Elsewhere, leave AltGr for typing.
  if (e.getModifierState("AltGraph") && !(mac && e.altKey)) return;
  const key = e.key.toLowerCase();
  if (e.ctrlKey) {
    if (e.altKey || e.shiftKey) return;
    if (key==="b") return prefixed ? "cancel" : "prefix";
    if (key==="d") return "close";
    return;
  }
  if (!e.altKey && !prefixed) return;
  // Option can produce a symbol or dead key instead of the letter.
  const letter = e.altKey && e.code.startsWith("Key") ? e.code.slice(3).toLowerCase() : key;
  if (e.altKey) {
    if (letter==="h" || letter==="j" || letter==="k" || letter==="l") return letter;
  } else {
    const dir = arrows.get(e.key);
    if (dir) return dir;
    if (key==="escape") return "cancel";
    if (key==="o") return "other";
  }
  if (e.shiftKey) return;
  if (letter===(e.altKey ? "enter" : "z")) return "maximize";
  if (letter==="m") return "minimize";
  if (letter==="t") return "reset";
}
