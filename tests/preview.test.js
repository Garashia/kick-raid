import test from 'node:test';
import assert from 'node:assert/strict';
import {Game,chapters} from '../public/game.js';
import {costPreview} from '../public/preview.js';

const apply=generator=>Array.from(generator);
const move=(m,x,z)=>({type:'move',dest:m.paths().get(x+','+z)});
const pass=(target=1,kind='lob')=>({type:'pass',target,kind});
const shot=(kind='straight')=>({type:'shot',aim:-1,kind});
const card=id=>({type:'card',id});
const prices=p=>[p.before,p.cost,p.gain,p.after,p.short,p.guard];

test('Preview separates step cost from the one possible dodge against the same defender',()=>{
  const m=new Game(),p=costPreview(m,move(m,0,5));
  assert.deepEqual(prices(p),[6,4,0,2,0,true]);
  assert.equal(p.steps,3);
  assert.equal(p.baseCost,3);
  assert.equal(p.dodgeCost,1);
  assert.deepEqual(p.risks,[{id:0,enemy:11,canDodge:true,x:0,z:6}]);
  assert.ok(p.reached&&p.valid);
  m.active.ap=3;
  const delayed=costPreview(m,move(m,0,5));
  assert.equal(delayed.reached,false);
  assert.deepEqual([delayed.x,delayed.z,delayed.after],[0,6,0]);
  m.active.ap=2;
  const forced=costPreview(m,move(m,0,6));
  assert.ok(forced.stopped&&!forced.guard);
  assert.equal(forced.risks[0].canDodge,false);
  assert.equal(m.owner,0);
});

test('Power-ups restore the capped amount and history survives previewing the pickup',()=>{
  const m=new Game();
  apply(m.kick(1,'lob'));
  apply(m.move({x:-3,z:6}));
  const p=costPreview(m,move(m,-3,5));
  assert.deepEqual(prices(p),[6,1,2,7,0,true]);
  assert.ok(m.undo());
  assert.equal(m.pads.length,m.spec.pads.length);
  assert.equal(m.direct,1);
});

test('Lob, first-time discount, bend and insufficient AP are quoted before play',()=>{
  const m=new Game();
  const blocked=costPreview(m,pass(1,'ground'));
  assert.equal(blocked.valid,false);
  assert.equal(blocked.cost,1);
  assert.deepEqual(prices(costPreview(m,pass())),[6,2,0,4,0,true]);
  apply(m.kick(1,'lob'));
  assert.deepEqual(prices(costPreview(m,shot())),[7,2,0,5,0,true]);
  assert.equal(costPreview(m,shot('left')).cost,3);
  m.active.ap=1;
  const insufficient=costPreview(m,shot('left'));
  assert.equal(insufficient.valid,false);
  assert.deepEqual(prices(insufficient),[1,3,0,0,2,false]);
  assert.equal(m.outcome,'');
});

test('Charge, switch and one-use skills forecast the individual changes only',()=>{
  const m=new Game(0,[],[1,5,3,2,0,4]);
  m.active.ap=2;
  m.units[1].ap=1;
  m.units[3].ap--;
  assert.deepEqual(prices(costPreview(m,card(1))),[2,0,3,5,0,true]);
  const p=costPreview(m,card(5));
  assert.deepEqual(prices(p),[2,1,0,1,0,false]);
  assert.deepEqual(p.extras.map(e=>[e.id,e.gain,e.after]),[[1,2,3],[3,1,7]]);
  assert.equal(costPreview(m,{type:'skill'}).valid,true);
  apply(m.skill());
  assert.equal(costPreview(m,{type:'skill'}).valid,false);
  apply(m.card(1));
  assert.equal(costPreview(m,card(5)).valid,false);
  assert.equal(m.cool,2);
});

test('Return runs are free except for the dodge, while reserved teammates pay separately',()=>{
  const m=new Game(0,[],[3,1,2,4,5,0]);
  apply(m.card(3));
  m.choose(4);
  const order=costPreview(m,{type:'run'});
  assert.ok(order.estimate&&order.valid);
  assert.equal(order.cost,3);
  assert.equal(m.runners.length,0);
  m.orderRun();
  assert.equal(costPreview(m,{type:'run'}).cost,0);
  m.choose(0);
  const p=costPreview(m,pass(2,'ground'));
  assert.deepEqual(prices(p),[5,2,0,3,0,true]);
  assert.deepEqual([p.steps,p.dodgeCost,p.baseCost],[2,1,1]);
  assert.deepEqual(p.extras.map(e=>[e.id,e.steps,e.cost,e.after]),[[4,3,3,5]]);
  assert.ok(m.pair);
  assert.equal(m.runners.length,1);
});

test('A second reservation accounts for the first, but the receiver skips their own run',()=>{
  const m=new Game();
  m.choose(2);
  m.orderRun();
  m.choose(4);
  const order=costPreview(m,{type:'run'});
  assert.deepEqual([order.cost,order.teamCost,order.teamGain],[3,6,3]);
  assert.equal(order.extras[0].id,2);
  m.orderRun();
  m.choose(0);
  const p=costPreview(m,pass(2,'ground'));
  assert.deepEqual([p.teamCost,p.teamGain],[4,0]);
  assert.deepEqual(p.extras.map(q=>q.id),[4]);
  assert.deepEqual(m.runners.map(q=>q.id),[2,4]);
});

test('The steal preview uses the current approach angle and guard availability',()=>{
  const m=new Game(3);
  assert.equal(costPreview(m,{type:'steal'}).valid,false);
  apply(m.skill());
  apply(m.move({x:2,z:18}));
  assert.deepEqual(prices(costPreview(m,{type:'steal'})),[4,2,0,2,0,true]);
  m.holder.face=Math.PI;
  m.active.fired=true;
  assert.deepEqual(prices(costPreview(m,{type:'steal'})),[4,1,0,3,0,false]);
});

test('Previewing every class of action is repeatable and cannot mutate match state',()=>{
  for(const i of chapters.keys()){
    const m=new Game(i);
    const actions=[{type:'steal'},shot(),pass(2),{type:'skill'},...m.hand.map(card),
      ...[...m.paths().values()].slice(-3).map(dest=>({type:'move',dest}))];
    const before=JSON.stringify(m);
    for(const action of actions)assert.deepEqual(costPreview(m,action),costPreview(m,action));
    assert.equal(JSON.stringify(m),before);
  }
});
