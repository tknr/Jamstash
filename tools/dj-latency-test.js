/* Input dispatch for low-latency Play and existing momentary CUE. */
'use strict';
const fs=require('node:fs'), vm=require('node:vm'), assert=require('node:assert/strict');
const code=fs.readFileSync(require.resolve('../app/player/dj.js'),'utf8');
let now=100;
const env={performance:{now:()=>now}};
vm.runInNewContext(code.slice(code.indexOf('    function inputTime('),code.indexOf('    // Preview on pointer')),env);
let presses=[], unlocked=0, allowed=true;
const button={disabled:false,setPointerCapture(){},classList:{add(){},remove(){}}};
const release=env.fastPress(button,()=>allowed,t=>presses.push(t),()=>unlocked++);
const down=(id=1)=>button.onpointerdown({button:0,pointerId:id,timeStamp:now-3});
const up=(id=1)=>button.onpointerup({pointerId:id});
const click=(detail=1,id=1)=>button.onclick({detail,pointerId:id,timeStamp:now});
down(); assert.deepEqual(presses,[97]); // already activated before release
down(2); assert.equal(presses.length,1);
up(2); click(1,2); up(); click(); assert.equal(presses.length,1); assert.equal(unlocked,2);
now=200; down(); button.onpointercancel({pointerId:1}); click();
assert.deepEqual(presses,[97,197]); // delayed click does not undo transport
now=300; down(); release(); click(); assert.equal(presses.length,3);
click(0,-1); assert.equal(presses.length,4); // keyboard/AT
allowed=false; now=400; down(); assert.equal(presses.length,4);
up(); click(); assert.equal(presses.at(-1),400); // suspended/native/Controls
button.disabled=true; down(); click(); assert.equal(presses.length,5);
button.disabled=false; allowed=true; now=500;
down(); up(); click(0,1); assert.equal(presses.length,6); // physical pointer ID
assert.equal(env.inputTime({timeStamp:Date.now()}),now); // legacy epoch timestamp
const cue={disabled:false,setPointerCapture(){},classList:{add(){},remove(){}}};
let cueEvents=[];
env.hold(cue,t=>cueEvents.push(['down',t]),()=>cueEvents.push(['up']));
cue.onpointerdown({button:0,pointerId:3,timeStamp:490});
assert.deepEqual(cueEvents,[['down',490]]);
cue.onpointercancel({pointerId:3}); assert.deepEqual(cueEvents,[['down',490],['up']]);
console.log('Low latency input: pointerdown, single toggle, multi-pointer, cancel, keyboard, suspended fallback and momentary CUE passed');
