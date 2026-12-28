const assert = require('node:assert/strict');
const { createTransport } = require('../src/cinema/transport');
let clock = 0, id = 0;
const frames = new Map();
global.performance = {now:()=>clock};
global.matchMedia = () => ({matches:false});
global.requestAnimationFrame = callback => { frames.set(++id,callback);return id; };
global.cancelAnimationFrame = key => frames.delete(key);
function advance(ms=16){
  clock+=ms;
  const callbacks=[...frames.values()];
  frames.clear();
  for(const callback of callbacks) callback(clock);
}
function bind(horizontal){
  const handlers={};
  const node={isConnected:true,clientHeight:500,scrollHeight:3000,scrollWidth:3000,clientWidth:500,
    scrollLeft:0,scrollTop:0,classList:{add(){},remove(){}},setPointerCapture(){},
    addEventListener:(key,fn)=>handlers[key]=fn};
  const stop=createTransport({playFx(){}}).transport(node,horizontal,undefined,true);
  const position=()=>horizontal?node.scrollLeft:node.scrollTop;
  function wheel(deltaY,extra={}){
    let cancelled=false;
    handlers.wheel({target:node,deltaMode:0,deltaX:0,deltaY,timeStamp:clock,
      preventDefault:()=>cancelled=true,stopPropagation(){},...extra});
    return cancelled;
  }
  return {node,handlers,position,wheel,stop};
}
for(const horizontal of [true,false,false]){
  const t=bind(horizontal);
  assert(!t.wheel(-15));
  assert(!t.wheel(25,{ctrlKey:true}));
  assert(t.wheel(90));
  advance();
  const first=t.position();
  advance();
  const second=t.position()-first;
  assert(first>second && second>0);
  t.wheel(-100);
  advance();
  assert(t.position()<first+second);
  t.stop();
  assert(!frames.size);
  function travel(elapsed){
    const test=bind(horizontal);
    const pointer={target:test.node,pointerId:1,pointerType:'mouse',button:0,clientX:240,clientY:240};
    test.node.onpointerdown(pointer);
    advance(elapsed);
    test.node.onpointermove({...pointer,clientX:180,clientY:180});
    test.handlers.pointerup({...pointer,type:'pointerup'});
    advance();
    const moved=test.position();
    test.stop();
    return moved;
  }
  assert(travel(12)>travel(120));
  const burst=delay=>{
    const b=bind(horizontal);
    b.wheel(90);
    b.stop();
    clock+=delay;
    b.wheel(90);
    advance();
    const result=b.position();
    b.stop();
    return result;
  };
  // Measure the full distance, independent of the delay before the next frame.
  clock+=100;
  assert(burst(8)>burst(80));
}
console.log('PASS horizontal/vertical wheel braking, reversed direction, drag speed and cleanup');
