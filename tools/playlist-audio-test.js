/* Node 18+. No credentials, server or installed packages required. */
'use strict';
const fs = require('node:fs');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const file = require.resolve('../app/subsonic/playlist-audio.js');
let download, answer, calls;
const angular = {module:()=>({factory:(key,fn)=>{download=fn();}})};
const fetch = async (url, options) => {
    assert.equal(options.redirect,'error');
    assert.equal(options.cache,'no-store');
    assert.equal(options.referrerPolicy,'no-referrer');
    const u = new URL(url);
    calls.push([u.pathname,u.searchParams.get('id')]);
    return answer(u,options);
};
vm.runInNewContext(fs.readFileSync(file,'utf8'),{angular,fetch,AbortController,TextEncoder,Blob});
const list=entry=>new Response(JSON.stringify({'subsonic-response':{status:'ok',playlist:{name:'選曲',entry}}}));
const audio=()=>new Response(new Uint8Array([49,50,51,52,53,54,55,56,57]),{headers:{'Content-Type':'audio/mpeg'}});
const song={id:'1&x',path:'../music/夏.mp3'};
const track=()=>new Promise(resolve=>{
    calls=[];
    const state=download('https://example.test/rest','f=json','p&2',()=>{if(!state.busy)resolve(state);});
});
(async()=>{
    answer=()=>calls.length===1?list([song,song]):audio();
    let state=await track();
    assert.deepEqual(calls,[['/rest/getPlaylist.view','p&2'],['/rest/download.view','1&x'],['/rest/download.view','1&x']]);
    assert.equal(state.filename,'選曲.zip');
    const zip=Buffer.from(await state.zip.arrayBuffer());
    assert.equal(zip.readUInt32LE(14),0xcbf43926);
    assert(zip.includes(Buffer.from('001 - 夏.mp3')) && zip.includes(Buffer.from('002 - 夏.mp3')));
    assert(!zip.includes(Buffer.from('../')));
    assert.equal(zip.readUInt16LE(zip.length-12),3);
    assert(zip.includes(Buffer.from('選曲.m3u8')));
    assert(zip.includes(Buffer.from('#EXTM3U\r\n001 - 夏.mp3\r\n002 - 夏.mp3\r\n')));
    if (process.env.TEST_ZIP) fs.writeFileSync(process.env.TEST_ZIP,zip);
    state.close(); assert(!state.zip);
    for(const bad of [()=>new Response('',{status:403}),()=>new Response('<html>login</html>'),
        ()=>new Response('{"subsonic-response":{"status":"failed"}}',{headers:{'Content-Type':'application/octet-stream'}}),
        ()=>new Response('part',{status:206}),()=>new Response(null),()=>{throw Error('secret');}]) {
        answer=()=>calls.length===1?list(song):bad();
        state=await track();
        assert(state.error && !state.error.includes('secret') && !state.zip);
    }
    answer=()=>list([]); assert((await track()).error);
    answer=()=>calls.length===1?list([song,{...song,size:134217728}]):audio();
    state=await track();assert(!state.more && state.filename==='選曲.zip' && calls.length===3);
    answer=()=>calls.length===1?list(song):new Response('denied',{status:403});
    state=await track();
    assert(state.canRetry && !state.zip);
    answer=audio;state.retry();
    await new Promise(resolve=>setImmediate(resolve));
    assert(state.zip && state.filename==='選曲.zip');
    answer=()=>list(Array(65534).fill({id:1}));
    state=await track();
    assert(state.error.includes('ZIP32') && !state.canRetry && !state.zip);
    answer=()=>calls.length===1?list(song):{status:200,headers:new Headers(),blob:async()=>({
        size:0xffffffff-100,slice:()=>new Blob(['audio'])
    })};
    state=await track();
    assert(state.error.includes('ZIP32') && !state.zip);
    let aborted=false;
    answer=(u,o)=>new Promise((res,rej)=>o.signal.addEventListener('abort',()=>{aborted=true;rej(Error('Cancelled'));}));
    state=download('https://example.test/rest','f=json','1',assert.fail);
    state.close();await new Promise(resolve=>setImmediate(resolve));assert(aborted && !state.zip);
    console.log('Playlist audio: REST, CRC32, UTF-8, order, duplicates, errors, single ZIP, M3U8, ZIP32 limits and cancellation passed');
})().catch(err=>{console.error(err);process.exitCode=1;});
