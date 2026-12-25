import test from "node:test";
import assert from "node:assert/strict";
import { windowShortcut } from "../src/lib/windowKeys.ts";

function key(key, flags={}) {
  return {key, code:"", getModifierState:()=>false, ...flags};
}

test("macOS Option works with symbols, dead keys and Firefox's AltGraph flag",()=>{
  const option = {altKey:true, getModifierState:name=>name==="AltGraph"};
  for (const [code, symbol, action] of [
    ["KeyH","˙","h"], ["KeyJ","∆","j"], ["KeyK","Dead","k"], ["KeyL","¬","l"],
    ["KeyM","µ","minimize"], ["KeyT","†","reset"], ["Enter","Enter","maximize"]
  ]) {
    assert.equal(windowShortcut(key(symbol,{...option,code}),false,true),action);
  }
  assert.equal(windowShortcut(key("Ò",{...option,code:"KeyL",shiftKey:true}),false,true),"l");
});

test("Linux and Windows Alt bindings leave AltGr, composition and browser shortcuts alone",()=>{
  const alt = {altKey:true,code:"KeyH"};
  assert.equal(windowShortcut(key("h",alt),false,false),"h");
  for (const flags of [{ctrlKey:true},{metaKey:true},{getModifierState:()=>true},{isComposing:true},{defaultPrevented:true}]) {
    assert.equal(windowShortcut(key("h",{...alt,...flags}),false,false),undefined);
  }
  for (const mac of [true,false]) {
    assert.equal(windowShortcut(key("d",{metaKey:true}),false,mac),undefined);
    assert.equal(windowShortcut(key("d",{ctrlKey:true}),false,mac),"close");
    for (const arrow of ["ArrowLeft","ArrowRight"]) {
      assert.equal(windowShortcut(key(arrow,{altKey:true}),false,mac),undefined);
      assert.equal(windowShortcut(key(arrow,{altKey:true,shiftKey:true}),false,mac),undefined);
    }
  }
});

test("Ctrl+B enables one window command without taking over ordinary arrows or typing",()=>{
  for (const mac of [true,false]) {
    const prefix = key("b",{ctrlKey:true});
    assert.equal(windowShortcut(prefix,false,mac),"prefix");
    assert.equal(windowShortcut(prefix,true,mac),"cancel");
    for (const [name, action] of Object.entries({
      ArrowLeft:"h", ArrowDown:"j", ArrowUp:"k", ArrowRight:"l",
      o:"other", z:"maximize", m:"minimize", t:"reset", Escape:"cancel"
    })) {
      assert.equal(windowShortcut(key(name),false,mac),undefined);
      assert.equal(windowShortcut(key(name),true,mac),action);
      if (name.startsWith("Arrow")) assert.equal(windowShortcut(key(name,{shiftKey:true}),true,mac),action);
    }
  }
});
