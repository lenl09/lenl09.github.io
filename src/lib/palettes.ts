// Open-source palette credits and licenses are shipped in public/theme-licenses.txt.
// Some foreground shades are adjusted for contrast on the terminal and its title bars.
export const colorKeys = ["background","text","accent","prompt","link","blue","pink","yellow","red"] as const;
export type ColorKey = typeof colorKeys[number];
export type Palette = Record<ColorKey,string>;

function palette(name:string, ...values:[string,string,string,string,string,string,string,string,string]) {
  const colors = Object.fromEntries(colorKeys.map((k,i)=>[k,"#"+values[i]])) as Palette;
  return {name,colors};
}
export const presets = {
  //                                  base      text      accent    prompt    link      blue      pink      yellow    red
  waterfront: palette("Waterfront",    "101122","f0effd","ffb393","93e5c8","b4a4ff","91caff","ffaac4","f8d28b","ffa599"),
  white:      palette("White",         "ffffff","20283d","a53e12","096449","5040b0","105fab","9c3065","875606","ad333c"),
  mocha:      palette("Catppuccin Mocha","1e1e2e","cdd6f4","fab387","a6e3a1","cba6f7","89b4fa","f5c2e7","f9e2af","f38ba8"),
  latte:      palette("Catppuccin Latte","eff1f5","4c4f69","a34007","2c6d1d","7a33d7","1956ce","8c477a","845411","bd0e33"),
  darcula:    palette("Darcula",       "2b2b2b","a9b7c6","d7965f","a5c261","b49bc1","80a8c6","e8bf6a","ffc66d","da9280"),
  dracula:    palette("Dracula",       "282a36","f8f8f2","ffb86c","50fa7b","bd93f9","8be9fd","ff79c6","f1fa8c","ff7979"),
};
type Preset = keyof typeof presets;
export type Theme = { name:Preset | "custom"; custom?:Palette };
export const defaultTheme:Theme = {name:"waterfront"};
export const isColor = (value:unknown):value is string => typeof value==="string" && /^#[0-9a-f]{6}$/i.test(value);
export const isPreset = (name:string):name is Preset => Object.hasOwn(presets,name);
export const colorsFor = ({name,custom}:Theme) => name==="custom" ? custom ?? presets.waterfront.colors : presets[name].colors;

export function readTheme(raw:string|null):Theme {
  if (!raw) return defaultTheme;
  try {
    const {name,custom} = JSON.parse(raw);
    const valid = custom && colorKeys.every(k=>isColor(custom[k]));
    if (typeof name==="string" && (isPreset(name) || (name==="custom" && valid))) {
      return valid ? {name,custom} : {name};
    }
  } catch { /* Ignore a damaged preference. */ }
  return defaultTheme;
}

export function luminance(hex:string) {
  const [r,g,b] = [1,3,5].map(i=>{
    const v = parseInt(hex.slice(i,i+2),16)/255;
    return v<=.04045 ? v/12.92 : ((v+.055)/1.055)**2.4;
  });
  return .2126*r + .7152*g + .0722*b;
}

export function changeTheme(current:Theme, args:string[]):Theme {
  const [name,key,value] = args;
  if (args.length===1) {
    if (name==="reset" || name==="default") return {...current,name:"waterfront"};
    if (name==="custom" && !current.custom) throw new Error("Customize a color first using theme.");
    if (isPreset(name) || name==="custom") return {...current,name};
  }
  if (name==="set") {
    if (args.length!==3 || !colorKeys.some(k=>key===k) || !isColor(value)) {
      throw new Error("Use theme set COLOR #rrggbb. Colors include "+colorKeys.join(", ")+".");
    }
    return {name:"custom",custom:{...colorsFor(current),[key]:value.toLowerCase()}};
  }
  throw new Error("Unknown theme. Try theme list.");
}
