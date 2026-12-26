import test from "node:test";
import assert from "node:assert/strict";
import { Shell } from "../src/lib/sushiShell.ts";
import { colorKeys, colorsFor, defaultTheme, isColor, luminance, presets, readTheme } from "../src/lib/palettes.ts";

const setup = () => new Shell(["photography","pets"].map(name=>({
  name, title:name.toUpperCase(), body:"Cam\nChanh\nSushi", icon:"folder"
})));

test("only a deliberate quit leaves sushiOS",()=>{
  const sh=setup();
  assert.deepEqual(sh.complete("qui"),["quit"]);
  for (const line of ["quit --help","quit now","exit","q",":wq!","vim","profile","echo quit","quit | head"]) {
    assert.ok(!sh.run(line).exit,line);
  }
  assert.equal(sh.run("quit").exit,true);
});

test("theme commands, completion and saved custom colors share the same palette",()=>{
  const sh=setup();
  assert.equal(sh.run("theme").theme,"picker");
  assert.deepEqual(sh.complete("theme mo"),["theme mocha"]);
  assert.deepEqual(sh.complete("theme set ac"),["theme set accent"]);
  assert.match(sh.run("theme list").text,/Catppuccin Latte/);
  assert.equal(sh.run("theme custom").error,true);
  for (const id of Object.keys(presets)) {
    assert.equal(sh.run("theme "+id).theme,"apply");
    const colors=colorsFor(sh.theme);
    assert.equal(colors,presets[id].colors);
    const bg=luminance(colors.background);
    for (const k of colorKeys) {
      assert.ok(isColor(colors[k]));
      if (k==="background") continue;
      const fg=luminance(colors[k]);
      assert.ok((Math.max(bg,fg)+.05)/(Math.min(bg,fg)+.05)>=4.5,id+" "+k);
    }
  }
  sh.run("theme mocha");
  sh.run("theme set accent #02AbcD");
  assert.equal(colorsFor(sh.theme).accent,"#02abcd");
  assert.equal(colorsFor(sh.theme).text,presets.mocha.colors.text);
  assert.notEqual(presets.mocha.colors.accent,"#02abcd");
  sh.run("theme reset");
  assert.equal(sh.theme.name,"waterfront");
  sh.theme=readTheme(JSON.stringify(sh.theme));
  sh.run("theme custom");
  assert.equal(colorsFor(sh.theme).accent,"#02abcd");
  const before=sh.theme;
  for (const cmd of ["theme bogus","theme toString","theme set text red","theme set unknown #123456","theme set text #ffffff extra"]) {
    assert.equal(sh.run(cmd).error,true);
    assert.equal(sh.theme,before);
  }
  for (const raw of [null,"{","null",'{"name":"custom","custom":{"text":"#ffffff"}}','{"name":"__proto__"}']) {
    assert.deepEqual(readTheme(raw),defaultTheme);
  }
});

test("personal misc and the system directory resolve independently",()=>{
  const sh=new Shell([{name:"misc",title:"Odds & ends",body:"",icon:"folder"}]);
  assert.equal(sh.run("tree ~").tree,"/home");
  assert.equal(sh.run("open misc").tree,"/home/misc");
  assert.equal(sh.cwd,"/home/misc");
  assert.equal(sh.run("cd /").tree,"/");
  assert.equal(sh.run("open misc").tree,"/misc");
  assert.match(sh.run("ls").text,/bin/);
  assert.equal(sh.run("open ~/misc").tree,"/home/misc");
  assert.equal(sh.run("ls").text,"README.md");
  assert.equal(sh.run("cd -").tree,"/misc");
});

test("home sits directly below / and paths stay in the virtual tree",()=>{
  const sh=setup();
  assert.equal(sh.run("pwd").text,"/home");
  assert.equal(sh.run("cd ..").tree,"/");
  assert.equal(sh.run("ls -1").text,"home\nmisc");
  assert.equal(sh.run("cd ../../misc/bin").tree,"/misc/bin");
  assert.equal(sh.run("cd -").tree,"/");
  assert.equal(sh.run("cd ~/pets").tree,"/home/pets");
  assert.equal(sh.run("cat ./README.md").text,"Cam\nChanh\nSushi");
  assert.equal(sh.run("cd README.md").error,true);
  assert.equal(sh.run("cat /etc/hosts").error,true);
  assert.equal(sh.run("pwd").text,"/home/pets");
  assert.equal(sh.run("cd").tree,"/home");
  assert.equal(sh.run("whoami").text,"len");
});

test("long listings, hidden files, recursive directories, options and paths",()=>{
  const sh=setup();
  assert.doesNotMatch(sh.run("ls").text,/bashrc/);
  assert.match(sh.run("ls -la").text,/-r--r--r-- .*\.bashrc/);
  assert.match(sh.run("ls -lhF").text,/4\.0K .*pets\//);
  assert.equal(sh.run("ls -1a").text, sh.run("ls -1 --all").text);
  assert.match(sh.run("ls -R /").text,/\/misc\/bin:/);
  assert.equal(sh.run("ls -z").error,true);
  assert.equal(sh.run("tree -L 2 /").depth,2);
  assert.equal(sh.run("find / -name '*.md' | wc -l").text,"2");
  assert.equal(sh.run("which ls").text,"/misc/bin/ls");
  assert.equal(sh.run("/misc/bin/whoami").text,"len");
  assert.equal(sh.run("basename /home/pets/README.md .md").text,"README");
});

test("manuals exist for each command",()=>{
  const sh=setup();
  for (const cmd of sh.commands) {
    const manual=sh.run("man "+cmd).text;
    assert.match(manual,/Usage:/);
    assert.equal(manual, sh.run(cmd+" --help").text);
    assert.equal(manual, sh.run("help "+cmd).text);
  }
  assert.match(sh.run("man -k directory").text,/ls —/);
  assert.equal(sh.run("man missing").error,true);
});

test("CLI text pipelines and environment variables are simulated",()=>{
  const sh=setup();
  assert.equal(sh.run("cat ~/pets/README.md | grep -in chanh").text,"2:Chanh");
  assert.equal(sh.run("ls /misc/bin | grep -i ls").text,"ls");
  assert.equal(sh.run("echo $USER $HOME $PWD | wc -w").text,"3");
  assert.equal(sh.run("echo -n len | wc -c").text,"3");
  assert.equal(sh.run("echo 'one | two' | wc -w").text,"3");
  assert.equal(sh.run("ls | sort -r | head -n 1").text,"photography");
  assert.equal(sh.run("env | grep USER").text,"USER=len");
  assert.equal(sh.run("cd / | grep test").error,true);
  assert.equal(sh.cwd,"/home");
  assert.equal(sh.run("touch new").error,true);
  assert.equal(sh.run("cat new").error,true);
});

test("home folders are paths, never commands, aliases or numbered shortcuts",()=>{
  const sh=setup();
  for (const name of ["1","2","cats","sushi","pets","photos","photography","gallery"]) {
    assert.ok(!sh.commands.includes(name));
    assert.ok(!sh.complete(name).includes(name));
    for (const prefix of ["","type ","which ","help ","man "]) {
      assert.equal(sh.run(prefix+name).error,true,prefix+name);
    }
  }
  for (const cmd of ["./pets","~/pets","/home/pets","open cats","cd cats","tree photos"]) {
    assert.equal(sh.run(cmd).error,true,cmd);
  }
  assert.equal(sh.cwd,"/home");
  assert.deepEqual(sh.complete("man pe"),[]);
  assert.deepEqual(sh.complete("cd pe"),["cd pets/"]);
  assert.deepEqual(sh.complete("open ~/ph"),["open ~/photography/"]);
});

test("open enters directories like cd and reads files in place",()=>{
  const sh=setup();
  assert.equal(sh.run("file pets").text,"pets: directory");
  assert.equal(sh.run("open pets/").tree,"/home/pets");
  assert.equal(sh.run("pwd").text,"/home/pets");
  assert.equal(sh.run("open README.md").file,"/home/pets/README.md");
  assert.equal(sh.run("open README.md").text,sh.run("cat README.md").text);
  assert.equal(sh.run("open photography").error,true);
  assert.equal(sh.run("tree ~").tree,"/home");
  assert.equal(sh.cwd,"/home/pets");
  assert.equal(sh.run("cd ..").tree,"/home");
  assert.equal(sh.run("open ~/photography").tree,"/home/photography");
  assert.equal(sh.run("cd -").tree,"/home");
});

test("gallery.app is an executable inside photography, with no home shortcut",()=>{
  const sh=setup();
  for (const prefix of ["open ","bash ","source ","src ",""]) {
    assert.deepEqual(sh.run(prefix+"~/photography/gallery.app"),{app:"gallery.app"});
    assert.equal(sh.run(prefix+"gallery.app").error,true);
  }
  assert.equal(sh.cwd,"/home");
  assert.equal(sh.run("open photography").tree,"/home/photography");
  assert.equal(sh.children(sh.cwd)[0].name,"gallery.app");
  assert.match(sh.run("ls -lF").text,/-r-xr-xr-x .*gallery\.app\*/);
  assert.match(sh.run("file gallery.app").text,/application/);
  assert.equal(sh.run("which gallery.app").text,"/home/photography/gallery.app");
  assert.equal(sh.run("type ./gallery.app").text,"./gallery.app is /home/photography/gallery.app");
  for (const prefix of ["","./","open ","bash ","source ","src "]) {
    assert.deepEqual(sh.complete(prefix+"gal"),[prefix+"gallery.app"]);
    assert.deepEqual(sh.run(prefix+"gallery.app"),{app:"gallery.app"});
  }
  assert.deepEqual(sh.complete("cd g"),[]);
  for (const cmd of ["bash ./gallery.app","/home/photography/gallery.app","/misc/bin/bash gallery.app"]) {
    assert.deepEqual(sh.run(cmd),{app:"gallery.app"});
  }
  assert.match(sh.run("bash --version").text,/simulated/);
  assert.equal(sh.run("bash").tree,sh.cwd);
  for (const cmd of ["cd gallery.app","./gallery.app/","./gallery.app | head","./gallery.app extra",
    "open gallery.app/","bash gallery.app | head","bash README.md","source","src ../pets","src gallery.app extra"]) {
    assert.equal(sh.run(cmd).error,true,cmd);
  }
  assert.equal(sh.cwd,"/home/photography");
});

test("Tab suggestions and monochrome toggles",()=>{
  const sh=setup();
  assert.deepEqual(sh.complete("cd /mi"),["cd /misc/"]);
  assert.deepEqual(sh.complete("cat ~/pets/R"),["cat ~/pets/README.md"]);
  assert.deepEqual(sh.complete("ls -a"),["ls -a"]);
  assert.ok(sh.complete("man l").includes("man ls"));
  assert.equal(sh.run("dim").dim,true);
  assert.equal(sh.run("dim off").dim,false);
  assert.equal(sh.run("mono on").dim,true);
  assert.equal(sh.run("dim").dim,false);
});
