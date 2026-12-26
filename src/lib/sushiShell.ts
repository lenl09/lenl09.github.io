import { changeTheme, colorKeys, defaultTheme, presets, type Theme } from "./palettes.ts";

// All commands operate on this in-memory directory. No host files or processes.
export const galleryApp = "gallery.app";
export type Folder = { name: string; title: string; body: string; icon: string };
type Entry = { path: string; name: string; kind: "dir" | "file" | "bin" | "app"; text: string; folder?: Folder; minute: number };
export type Result = { text?: string; error?: boolean; tree?: string; all?: boolean; depth?: number;
  file?: string; app?: string; exit?: boolean; clear?: boolean; dim?: boolean; help?: boolean; theme?: "picker" | "apply" };
const manuals: Record<string, [string, string, string?, string?]> = {
  tree: ["tree [-a] [-L N] [DIR]", "Browse directories with arrows and Enter or click a name.", "-a include dotfiles\n-L N limit depth", "tree -L 2 /"],
  ls: ["ls [-aAlh1FrStRd] [PATH ...]", "List directory contents.", "-a include . and .. and hidden files\n-A show hidden files except . and ..\n-l long format\n-h readable sizes\n-1 one per line\n-F append / or *\n-r reverse order\n-S sort by size\n-t newest first\n-R recurse\n-d list the directory itself", "ls -lah /home"],
  cd: ["cd [DIR]", "Change directory. Use ~ for home, .. for parent, - for previous.", "", "cd /misc/bin"],
  pwd: ["pwd [-LP]", "Print the current path.", "-L logical path\n-P physical path (same here)"],
  open: ["open PATH", "Enter a directory, read a file or launch an application.", "", "open ~/photography/gallery.app"],
  cat: ["cat [-ns] FILE ...", "Read text files or piped text.", "-n number lines\n-s squeeze blank lines", "cat /misc/etc/os-release"],
  head: ["head [-n N] [FILE]", "Print the first 10 lines by default.", "-n N choose line count", "history | head -n 3"],
  tail: ["tail [-n N] [FILE]", "Print the last 10 lines by default.", "-n N choose line count"],
  grep: ["grep [-invFc] TEXT [FILE ...]", "Match literal text in lines.", "-i ignore case\n-n print line numbers\n-v invert match\n-F literal match\n-c count matching lines", "ls /misc/bin | grep -i c"],
  wc: ["wc [-lwc] [FILE]", "Count lines, words or bytes.", "-l lines\n-w words\n-c bytes"],
  sort: ["sort [-nru] [FILE]", "Sort lines of text.", "-r reverse\n-n numeric\n-u unique"],
  uniq: ["uniq [-c] [FILE]", "Collapse adjacent duplicate lines.", "-c include counts"],
  find: ["find [PATH] [-name GLOB] [-type f|d]", "Find entries by name or kind.", "-name match * and ?\n-type files (f) or directories (d)", "find / -name '*.md'"],
  file: ["file PATH ...", "Describe an entry.", "", "file /misc/bin/ls"],
  which: ["which COMMAND ...", "Locate a simulated executable."],
  type: ["type COMMAND ...", "Describe a command or shortcut."],
  echo: ["echo [-n] [TEXT ...]", "Print text. Supports $HOME, $USER, $PWD and $SHELL.", "-n omit final newline"],
  whoami: ["whoami", "Print the current user."],
  hostname: ["hostname", "Print the host name."],
  env: ["env", "List the virtual shell environment."],
  printenv: ["printenv [NAME ...]", "Read the virtual environment.", "", "printenv HOME USER"],
  basename: ["basename PATH [SUFFIX]", "Print the last component of a path.", "", "basename /home/pets/README.md .md"],
  dirname: ["dirname PATH ...", "Print each path without its last component."],
  bash: ["bash [APP | --version]", "Open the sushiOS shell or launch an application.", "--version show the simulated shell version", "bash ~/photography/gallery.app"],
  source: ["source APP", "Launch a sushiOS application by path. The shortcut is src.", "", "source ~/photography/gallery.app"],
  uname: ["uname [-asnrmo]", "Show virtual system information.", "-a all fields\n-s kernel\n-n host\n-r release\n-m architecture\n-o operating system"],
  date: ["date [-uI]", "Show Toronto time.", "-u UTC\n-I calendar date"],
  history: ["history [N]", "Show this session’s last N commands."],
  clear: ["clear", "Clear the terminal. Use tree to browse again."],
  dim: ["dim [on|off]", "Toggle the monochrome waterfront or set it explicitly.", "", "dim off"],
  help: ["help [COMMAND]", "Show commands or a command’s manual.", "", "help ls"],
  man: ["man [-k] COMMAND", "Show usage, flags and examples. COMMAND --help also works.", "-k search command descriptions", "man ls"],
  theme: ["theme [list|NAME|reset|set COLOR #rrggbb]", "Open the palette picker, choose a preset, or edit a color. Use theme custom to restore your edits.",
    "", "theme list\ntheme mocha\ntheme set accent #ff9955\ntheme reset"],
  quit: ["quit", "Leave sushiOS and return to the main site."],
};
const home = "/home";
export const welcome = [
  "Welcome to SushiShell!",
  "Try Bash commands like ls, cd, and cat.",
  "Tiling shortcuts are based on Sway and tmux defaults.",
  "Type ? or help for instructions and keyboard shortcuts.",
];
const bin = "/misc/bin";
const base = (path: string) => path.split("/").pop() || "/";
export const parent = (path: string) => path.slice(0,path.lastIndexOf("/")) || "/";
export const pretty = (path: string) => path.replace(/^\/home(?=\/|$)/,"~");
const bytes = (s: string) => new TextEncoder().encode(s).length;

export class Shell {
  cwd = home;
  previous = home;
  dimmed = false;
  theme:Theme = defaultTheme;
  history: string[] = [];
  files = new Map<string,Entry>();
  aliases = new Map<string,string>([
    ["?","help"],["home","tree"],["back","tree"],["dir","ls"],["cls","clear"],
    ["mono","dim"],["monochrome","dim"],["src","source"]
  ]);
  commands = Object.keys(manuals);
  constructor(folders: Folder[]) {
    const add = (path:string, kind:Entry["kind"], text="", folder?:Folder) =>
      this.files.set(path,{path, kind, text, folder, name:base(path), minute:this.files.size});
    add("/", "dir");
    add(home, "dir");
    add("/misc", "dir");
    for (const folder of folders) {
      add(home+"/"+folder.name,"dir","",folder);
      if (folder.name==="photography") add(home+"/photography/"+galleryApp,"app","Open photo gallery");
      add(home+"/"+folder.name+"/README.md","file",folder.body);
    }
    add(home+"/.bashrc","file","export USER=len\nexport HOME=/home\nexport PATH=/misc/bin\nalias dir=ls");
    add(home+"/.welcome","file",welcome.join("\n"));
    add(bin, "dir");
    add("/misc/etc","dir");
    add("/misc/etc/hostname","file","sushiOS");
    add("/misc/etc/os-release","file",'NAME="sushiOS"\nVERSION="1.0"\nID=sushi');
    for (const name of [...this.commands].sort()) add(bin+"/"+name,"bin","sushiOS executable: "+name);
  }
  private get environment():Record<string,string> {
    return { HOME:home, USER:"len", PWD:this.cwd, SHELL:bin+"/bash", PATH:bin };
  }
  path(value: string) {
    const absolute = value.replace(/^~(?=\/|$)/,home);
    const parts:string[] = [];
    for (const part of (absolute.startsWith("/") ? absolute : this.cwd+"/"+absolute).split("/")) {
      if (!part || part === ".") continue;
      if (part === "..") parts.pop();
      else parts.push(part);
    }
    return "/"+parts.join("/");
  }
  entry(value: string) {
    const f = this.files.get(this.path(value));
    if (!f) throw new Error(value + ": no such file or directory");
    if (value.endsWith("/") && f.kind !== "dir") throw new Error(value + ": not a directory");
    return f;
  }
  children(path: string, all = false) {
    return [...this.files.values()].filter(f => f.path !== "/" && parent(f.path) === path && (all || !f.name.startsWith(".")));
  }
  manual(command: string) {
    const name = this.aliases.get(command) ?? command;
    if (!Object.hasOwn(manuals,name)) throw new Error("No manual entry for " + command);
    const [usage,description,flags,example] = manuals[name];
    return [name+" — "+description,"Usage: "+usage,flags && "Options\n"+flags,example && "Example\n"+example].filter(Boolean).join("\n\n");
  }
  complete(value:string) {
    const current = value.split("|").pop()!.trimStart();
    const words = current.split(/\s+/);
    const part = words.pop()!;
    const before = value.slice(0,value.length-part.length);
    const command = this.aliases.get(words[0]) ?? words[0];
    let choices:string[];
    if ((!command && !part.includes("/")) || ["man","help","which","type"].includes(command)) {
      choices = this.commands.filter(c => c.startsWith(part));
      if ((!command || command==="which" || command==="type") && part) {
        choices.push(...this.children(this.cwd).filter(f=>f.kind==="app" && f.name.startsWith(part)).map(f=>f.name));
      }
      if (part && !choices.length) choices = [...this.aliases.keys()].filter(c => c.startsWith(part));
    } else if (command==="theme" && !part.startsWith("-")) {
      const names = ["list",...Object.keys(presets),"custom","set","reset"];
      const options = words.length===1 ? names : words.length===2 && words[1]==="set" ? colorKeys : [];
      choices=options.filter(name=>name.startsWith(part));
    } else if (part.startsWith("-") && Object.hasOwn(manuals,command)) {
      const flags = manuals[command][2]?.split("\n").map(row=>row.split(" ")[0]) ?? [];
      choices = [...flags,"--help"].filter(f=>f.startsWith(part));
    } else {
      const prefix = part.slice(0,part.lastIndexOf("/")+1);
      const tail = part.slice(prefix.length);
      choices = this.children(this.path(prefix || "."),tail.startsWith("."))
        .filter(f => f.name.startsWith(tail) && (!["cd","tree"].includes(command) || f.kind === "dir"))
        .filter(f => !["bash","source"].includes(command) || f.kind==="dir" || f.kind==="app")
        .map(f => prefix+f.name+(f.kind === "dir" ? "/" : ""));
      if (part === "~" || part === "..") choices.unshift(part+"/");
    }
    return choices.map(c=>before+c);
  }
  run(input: string): Result {
    if (this.history[this.history.length-1] !== input) this.history.push(input);
    if (this.history.length > 100) this.history.shift();
    try {
      // A small tokenizer for quoted strings and text pipelines, never evaluated as code.
      const tokens = input.match(/"[^"]*"|'[^']*'|[^\s|]+|\|/g) ?? [];
      const groups:string[][] = [[]];
      const vars = this.environment;
      for (const token of tokens) {
        if (token === "|") { groups.push([]); continue; }
        const value = token.replace(/^(['"])(.*)\1$/,"$2");
        groups[groups.length-1].push(token.startsWith("'") ? value : value.replace(/\$(HOME|PWD|USER|SHELL|PATH)\b/g,(_,v)=>vars[v]));
      }
      let result:Result = {};
      for (const [i,group] of groups.entries()) {
        if (!group.length) throw new Error("Expected a command");
        const raw = group[0].replace(/^:/,"");
        const path = this.path(raw);
        const name = raw.includes("/") && this.files.get(path)?.kind === "bin"
          ? base(path) : this.aliases.get(raw) ?? raw;
        if (groups.length > 1 && !/^(ls|cat|pwd|grep|wc|head|tail|sort|uniq|echo|date|history|find|whoami|hostname|uname|which|file|type|man|env|printenv|basename|dirname)$/.test(name))
          throw new Error(name+": use text commands in a pipeline");
        const args = group.slice(1);
        if (this.files.get(path)?.kind==="app") {
          const app = this.entry(raw);
          if (args.length) throw new Error("Usage: "+raw);
          return {app:app.name};
        }
        if (name === "ls" && i < groups.length-1) args.unshift("-1");
        result = this.execute(name,args,i ? result.text : undefined);
      }
      return result;
    } catch (err) {
      return {error:true,text:err instanceof Error ? err.message : String(err)};
    }
  }
  private execute(cmd:string, args:string[], stdin?:string): Result {
    if (["exit","q","q!","wq","wq!","vim","vi","academic","profile"].includes(cmd))
      return {text:"Run quit or click Main site to leave sushiOS."};
    if (args.includes("--help")) return {text:this.manual(cmd)};
    if (cmd==="bash" && args[0]==="--version") return {text:"sushiOS shell 1.0 (simulated)"};
    if (!Object.hasOwn(manuals,cmd)) throw new Error(cmd+": command not found. Try help.");
    const flags = new Set<string>();
    const rest:string[] = [];
    const spec = manuals[cmd][2]?.split("\n").map(line => line.split(" ")[0]) ?? [];
    const number = (s:string) => {
      if (!/^\d+$/.test(s)) throw new Error(cmd+": expected a non-negative number");
      return Number(s);
    };
    let depth = Infinity, limit = 10, namePattern = "", type = "";
    for (let i=0; i<args.length; i++) {
      const arg = args[i];
      if (arg === "--") { rest.push(...args.slice(i+1)); break; }
      if (cmd === "ls" && arg.startsWith("--")) {
        const long = new Map([["--all","a"],["--almost-all","A"],["--human-readable","h"],["--classify","F"],
          ["--reverse","r"],["--recursive","R"],["--directory","d"]]);
        if (long.has(arg)) { flags.add(long.get(arg)!); continue; }
      }
      if (!arg.startsWith("-") || arg === "-") { rest.push(arg); continue; }
      if (cmd === "find" && (arg === "-name" || arg === "-type")) {
        if (!args[i+1]) throw new Error("find: missing argument for "+arg);
        if (arg === "-name") namePattern = args[++i];
        else { type = args[++i]; if (!["f","d"].includes(type)) throw new Error("find: use -type f or -type d"); }
        continue;
      }
      if (cmd === "tree" && arg.startsWith("-L")) { depth = number(arg.slice(2) || args[++i]); continue; }
      if (["head","tail"].includes(cmd) && arg.startsWith("-n")) { limit = number(arg.slice(2) || args[++i]); continue; }
      for (const f of arg.slice(1)) {
        if (!spec.includes("-"+f) || cmd === "find") throw new Error(cmd+": invalid option "+arg+". Try man "+cmd+".");
        flags.add(f);
      }
    }
    const has = (flag:string) => flags.has(flag);
    const [arg] = rest;
    const lines = (rows:string[]) => ({text:rows.join("\n")});
    const fileText = (name:string) => {
      const f = this.entry(name);
      if (f.kind === "dir") throw new Error(name+": is a directory");
      return f.text;
    };
    const read = (files:string[]) => {
      if (files.length) return files.map(fileText).join("\n");
      if (stdin !== undefined) return stdin.replace(/\n$/,"");
      throw new Error(cmd+": supply a file or pipe text into this command");
    };
    switch (cmd) {
      case "help": case "man":
        if (!arg && cmd === "help") return {help:true};
        if (has("k") && arg) return lines(Object.entries(manuals).map(([name,m])=>name+" — "+m[1])
          .filter(line=>line.toLowerCase().includes(arg.toLowerCase())));
        return {text:this.manual(arg || "man")};
      case "bash": case "source": {
        if (cmd==="bash" && !rest.length) return {tree:this.cwd};
        if (rest.length!==1) throw new Error("Usage: "+manuals[cmd][0]);
        const app = this.entry(arg);
        if (app.kind!=="app") throw new Error(arg+": not a sushiOS application");
        return {app:app.name};
      }
      case "printenv": case "env": {
        const env = this.environment;
        return lines(rest.length ? rest.filter(k=>Object.hasOwn(env,k)).map(k=>env[k]) :
          Object.entries(env).map(([k,v])=>k+"="+v));
      }
      case "basename": case "dirname": {
        if (!arg) throw new Error("Usage: "+manuals[cmd][0]);
        const clean = (s:string)=>s.replace(/\/+$/,"") || "/";
        if (cmd === "dirname") return lines(rest.map(clean).map(s=>s.includes("/") ? parent(s) : "."));
        const file = base(clean(arg)), suffix = rest[1];
        return {text:suffix && file !== suffix && file.endsWith(suffix) ? file.slice(0,-suffix.length) : file};
      }
      case "quit":
        if (args.length) throw new Error("Usage: quit");
        return {exit:true};
      case "theme":
        if (!args.length) return {theme:"picker"};
        if (arg==="list" && rest.length===1) {
          const options = Object.entries(presets).map(([id,p])=>[id,p.name]);
          if (this.theme.custom) options.push(["custom","Your saved palette"]);
          return lines(options.map(([id,label])=>(this.theme.name===id?"* ":"  ")+id.padEnd(12)+label));
        }
        this.theme=changeTheme(this.theme,rest);
        return {theme:"apply"};
      case "clear": return {clear:true};
      case "whoami": return {text:"len"};
      case "pwd": return {text:this.cwd};
      case "hostname": return {text:"sushiOS"};
      case "dim":
        if (arg && !["on","off"].includes(arg)) throw new Error("Usage: dim [on|off]");
        this.dimmed = arg ? arg === "on" : !this.dimmed;
        return {dim:this.dimmed,text:this.dimmed ? "Monochrome · dim off to restore color" : "Color restored"};
      case "date": {
        const timeZone = has("u") ? "UTC" : "America/Toronto";
        return {text:new Date().toLocaleString("en-CA",{timeZone,dateStyle:"short",timeStyle:has("I") ? undefined : "medium"})};
      }
      case "uname":
        return {text:Object.entries({s:"sushiOS",n:"sushiOS",r:"1.0",m:"web",o:"sushiOS"}).filter(([key]) =>
          has("a") || has(key) || (!flags.size && key==="s")).map(([,v])=>v).join(" ")};
      case "history":
        return lines(this.history.map((s,i)=>(i+1)+"  "+s).slice(arg ? Math.max(0,this.history.length-number(arg)) : 0));
      case "echo": return {text:rest.join(" ")+(has("n") ? "" : "\n")};
      case "open": case "cd": case "tree": {
        if (rest.length > 1) throw new Error(cmd+": too many arguments");
        const dest = cmd === "cd" && arg === "-" ? this.previous :
          arg || (cmd === "cd" ? home : this.cwd);
        const f = this.entry(dest);
        if (cmd === "open") {
          if (f.kind === "app") return {app:f.name};
          if (f.kind === "bin") return {text:this.manual(f.name)};
          if (f.kind === "file") return {file:f.path,text:f.text};
        }
        if (f.kind !== "dir") throw new Error(dest+": not a directory");
        if (cmd !== "tree") { this.previous = this.cwd; this.cwd = f.path; }
        return {tree:f.path, all:has("a"), depth};
      }

      case "ls": {
        const rows:string[] = [];
        const long = has("l"), all = has("a") || has("A");
        const size = (f:Entry) => f.kind === "dir" ? 4096 : bytes(f.text);
        const describe = (f:Entry, name:string) => {
          const executable = f.kind === "bin" || f.kind === "app";
          const suffix = has("F") ? f.kind === "dir" ? "/" : executable ? "*" : "" : "";
          if (!long) return name+suffix;
          const mode = f.kind === "dir" ? "dr-xr-xr-x" : executable ? "-r-xr-xr-x" : "-r--r--r--";
          const owner = f.path.startsWith(home) ? "len " : "root";
          const amount = has("h") && size(f)>=1024 ? (size(f)/1024).toFixed(1)+"K" : String(size(f));
          const links = f.kind === "dir" ? this.children(f.path,true).filter(entry=>entry.kind==="dir").length+2 : 1;
          const time = (12+Math.floor(f.minute/60)) + ":" + String(f.minute%60).padStart(2,"0");
          return mode+" "+links+" "+owner+" "+owner+" "+amount.padStart(5)+" Dec 23 "+time+" "+name+suffix;
        };
        const list = (dir:Entry, header:boolean) => {
          if (header) rows.push((rows.length ? "\n" : "")+dir.path+":");
          const items = this.children(dir.path,all);
          if (has("a")) items.unshift({...dir,name:"."},{...this.entry(parent(dir.path)),name:".."});
          if (has("S")) items.sort((a,b)=>size(b)-size(a));
          else if (has("t")) items.sort((a,b)=>b.minute-a.minute);
          else items.sort((a,b)=>a.name.localeCompare(b.name));
          if (has("r")) items.reverse();
          rows.push(items.map(f=>describe(f,f.name)).join(long || has("1") || stdin !== undefined ? "\n" : "  "));
          if (has("R")) for (const f of items) {
            if (f.kind === "dir" && f.name !== "." && f.name !== "..") list(f,true);
          }
        };
        for (const path of rest.length ? rest : ["."]) {
          const f = this.entry(path);
          if (f.kind === "dir" && !has("d")) list(f,rest.length>1 || has("R"));
          else rows.push(describe(f,path));
        }
        return lines(rows);
      }
      case "find": {
        const start = this.entry(arg || ".").path;
        const glob = namePattern.split("*").filter((s,i,a)=>s || !i || i===a.length-1)
          .map(s=>s.replace(/[\\^$.*+()[\]{}|]/g,"\\$&").replace(/\?/g,".")).join(".*");
        if (glob.length > 120 || glob.split(".*").length > 6) throw new Error("find: simplify the name pattern");
        const matcher = new RegExp("^"+glob+"$");
        return lines([...this.files.values()].filter(f=>
          (f.path === start || f.path.startsWith(start === "/" ? "/" : start+"/")) &&
          (!type || (type==="d") === (f.kind==="dir")) && (!namePattern || matcher.test(f.name))).map(f=>f.path));
      }
      case "file": case "type": case "which": {
        if (!arg) throw new Error("Usage: "+manuals[cmd][0]);
        return lines(rest.map(name=>{
          if (cmd==="file") {
            const kind = this.entry(name).kind;
            return name+": "+({dir:"directory",file:"UTF-8 text",bin:"sushiOS virtual executable",app:"sushiOS application"})[kind];
          }
          const alias = this.aliases.get(name) ?? name;
          if (cmd==="type" && alias!==name) return name+" is an alias for "+alias;
          const entry = this.files.get(this.path(name));
          const path = entry?.kind==="app" ? this.entry(name).path : bin+"/"+alias;
          if (!this.files.has(path)) throw new Error(name+": not found");
          return (cmd==="type" ? name+" is " : "")+path;
        }));
      }
      case "cat": case "head": case "tail": case "wc": case "grep": case "sort": case "uniq": {
        if (cmd==="grep" && arg===undefined) throw new Error("Usage: "+manuals.grep[0]);
        const body = read(cmd==="grep" ? rest.slice(1) : rest);
        const rows = body ? body.split("\n") : [];
        if (cmd==="head") return lines(rows.slice(0,limit));
        if (cmd==="tail") return lines(rows.slice(Math.max(0,rows.length-limit)));
        if (cmd==="wc") {
          const counts = {l:rows.length,w:body.match(/\S+/g)?.length ?? 0,c:bytes(stdin ?? body)};
          return {text:Object.entries(counts).filter(([k])=>!flags.size || has(k)).map(([,n])=>n).join(" ")};
        }
        if (cmd==="grep") {
          const fold = (s:string)=>has("i") ? s.toLowerCase() : s;
          const matches = rows.flatMap((s,i)=>fold(s).includes(fold(arg)) !== has("v") ? [(has("n") ? (i+1)+":" : "")+s] : []);
          return has("c") ? {text:String(matches.length)} : lines(matches);
        }
        if (cmd==="sort") {
          rows.sort((a,b)=>has("n") ? parseFloat(a)-parseFloat(b) : a.localeCompare(b));
          if (has("r")) rows.reverse();
          return lines(has("u") ? [...new Set(rows)] : rows);
        }
        if (cmd==="uniq") {
          const unique:string[] = [];
          for (let i=0;i<rows.length;) {
            const start=i++;
            while (rows[i]===rows[start]) i++;
            unique.push((has("c") ? (i-start)+" " : "")+rows[start]);
          }
          return lines(unique);
        }
        return lines(rows.filter((row,i)=>!has("s") || row || rows[i-1]!=="").map((row,i)=>(has("n") ? (i+1)+"  " : "")+row));
      }
    }
    throw new Error("Unknown command");
  }
}
