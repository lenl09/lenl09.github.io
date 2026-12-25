import { changeTheme, colorKeys, colorsFor, isColor, luminance, readTheme } from "./palettes";
import type { Shell } from "./sushiShell";

const storageKey = "sushiOS.theme.v1";

export function themePicker(shell:Shell) {
  const dialog = document.querySelector<HTMLDialogElement>("#theme-picker")!;
  const status = dialog.querySelector<HTMLElement>("#theme-status")!;
  const custom = dialog.querySelector<HTMLButtonElement>("#restore-custom")!;
  const close = dialog.querySelector<HTMLButtonElement>("#theme-close")!;
  const swatches = dialog.querySelectorAll<HTMLButtonElement>("[data-preset]");
  const fields = colorKeys.map(key=>({
    key,
    picker: dialog.querySelector<HTMLInputElement>('[data-color="'+key+'"]')!,
    hex: dialog.querySelector<HTMLInputElement>('[data-hex="'+key+'"]')!,
  }));
  let persistent = true;
  try { shell.theme=readTheme(localStorage.getItem(storageKey)); }
  catch { persistent=false; }

  function apply(save=true) {
    const colors = colorsFor(shell.theme);
    const base = luminance(colors.background);
    const light = base>.18;
    document.body.style.colorScheme = light ? "light" : "dark";
    document.body.dataset.theme = shell.theme.name;
    dialog.classList.toggle("light",light);
    for (const {key,picker,hex} of fields) {
      document.body.style.setProperty("--"+key,colors[key]);
      if (picker.value!==colors[key]) picker.value=colors[key];
      if (hex!==document.activeElement) hex.value=colors[key];
    }
    for (const button of swatches) {
      button.setAttribute("aria-pressed",String(button.dataset.preset===shell.theme.name));
    }
    if (document.activeElement===custom && shell.theme.name==="custom") close.focus({preventScroll:true});
    custom.hidden = !shell.theme.custom || shell.theme.name==="custom";
    if (save) {
      try { localStorage.setItem(storageKey,JSON.stringify(shell.theme)); persistent=true; }
      catch { persistent=false; }
    }
    const text = luminance(colors.text);
    const contrast = (Math.max(base,text)+.05)/(Math.min(base,text)+.05);
    status.textContent = contrast<4.5 ? "Low text contrast" :
      !persistent ? "For this session only" :
      shell.theme.name==="custom" ? "Custom colors saved" : "Saved on this device";
  }

  function update(...args:string[]) {
    shell.theme=changeTheme(shell.theme,args);
    apply();
  }
  for (const button of swatches) button.onclick = ()=>update(button.dataset.preset!);
  for (const {key,picker,hex} of fields) {
    picker.oninput = ()=>update("set",key,picker.value);
    hex.oninput = ()=>{
      const value = hex.value.startsWith("#") ? hex.value : "#"+hex.value;
      if (isColor(value)) update("set",key,value);
    };
    hex.onfocus = ()=>hex.select();
    hex.onblur = ()=>{ hex.value=picker.value; };
    hex.onkeydown = e=>{ if (e.key==="Enter") close.focus({preventScroll:true}); };
  }
  function open() { dialog.showModal(); }
  document.querySelector<HTMLButtonElement>("#theme-toggle")!.onclick = open;
  close.onclick = ()=>dialog.close();
  dialog.onclick = e=>{ if (e.target===dialog) dialog.close(); };
  apply(false);
  return {open,apply};
}
