// Deterministic pointer and keyboard seek regression, independent of a browser.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require.resolve('../app/player/dj.js'),'utf8');
const env = {};
vm.runInNewContext(source.slice(source.indexOf('function seekGesture('), source.indexOf('function cueStore(')),env);
function fixture(relative) {
    let captured, valid = true, st = {time:100,seconds:300,span:8,rate:1.25};
    const preview=[], commits=[];
    let clears=0;
    const surface={
        getBoundingClientRect(){return {left:20,width:200};},
        setPointerCapture(id){captured=id;},
        hasPointerCapture(id){return captured===id;},
        releasePointerCapture(id){captured=null; this.onlostpointercapture({pointerId:id});}
    };
    const cancel=env.seekGesture(surface,relative,()=>valid?st:null,
        t=>preview.push(t),t=>commits.push(t),()=>clears++);
    function send(event,x,y=100,id=1,button=0) {
        surface['onpointer'+event]({pointerId:id,clientX:x,clientY:y,button});
    }
    return {surface,st,send,cancel,preview,commits,
        invalidate(){valid=false;},clears:()=>clears,captured:()=>captured};
}
const absolute=fixture(false), fine=fixture(true);
absolute.send('down',120);
assert.equal(absolute.preview[0],150);
for(let x=121;x<180;x++) absolute.send('move',x);
assert.equal(absolute.commits.length,0);
absolute.send('up',180);
assert.deepEqual(absolute.commits,[240]);
assert.equal(absolute.clears(),1); assert.equal(absolute.captured(),null);
// Two decks can preview independently, and foreign pointers never commit.
fine.send('down',120);
absolute.send('down',20);
fine.send('move',60,100,2); fine.send('up',60,100,2);
assert.deepEqual(fine.commits,[]);
fine.send('move',70);
assert.equal(fine.preview.at(-1),102.5);
absolute.send('up',-100); assert.equal(absolute.commits.at(-1),0);
fine.send('up',70);
assert.deepEqual(fine.commits,[102.5]);
// Fine tap uses the playhead-centred time; rate/zoom captured at down.
fine.send('down',220); fine.send('up',220);
assert.equal(fine.commits.at(-1),105);
fine.st.rate=0.8;fine.st.span=4;fine.st.time=1;
fine.send('down',120);fine.send('move',320);fine.send('up',320);
assert.equal(fine.commits.at(-1),0);
fine.st.time=299;
fine.send('down',120);fine.send('up',-120);
assert.equal(fine.commits.at(-1),300);
const before=fine.commits.length;
fine.send('down',100);fine.send('move',103,130);fine.send('up',103,140);
fine.send('down',100);fine.send('move',90);fine.send('cancel',90);fine.send('up',90);
fine.send('down',100);fine.cancel();fine.send('up',0);
fine.send('down',100);fine.surface.onlostpointercapture({pointerId:1});fine.send('up',0);
fine.send('down',100,100,1,2);fine.send('up',100);
assert.equal(fine.commits.length,before);
fine.st.time=30;
fine.surface.onkeydown({key:'ArrowRight',preventDefault(){}}); assert.equal(fine.commits.at(-1),30.1);
fine.surface.onkeydown({key:'ArrowLeft',shiftKey:true,preventDefault(){}}); assert.equal(fine.commits.at(-1),29);
fine.surface.onkeydown({key:'Home',preventDefault(){}}); assert.equal(fine.commits.at(-1),0);
fine.send('down',100); fine.invalidate();fine.send('up',200);
assert.equal(fine.commits.at(-1),0);
fine.send('down',100); assert.equal(fine.captured(),null);
console.log('Overview drag/tap, fine seek with pitch/zoom, two pointers/decks, clamp, cancellation, keyboard and stale state passed');
