import test from 'node:test';
import assert from 'node:assert/strict';
import {Game,chapters,point,pi,dist,key,inField} from '../public/game.js';

// Isolate a six-square through ball. Change a single obstacle or defender
// in each variation; the rest of the match still uses the public rules.
function counter(){
 const m=new Game();
 m.walls=[];m.pads=[];
 m.blues.forEach((q,i)=>Object.assign(q,point(i-5,1)));
 const places=[[0,10],[0,16],[-7,5],[7,5]];
 m.reds.forEach((q,i)=>Object.assign(q,point(...places[i])));
 m.owner=11;
 return m;
}

test('Tactical forecasts are repeatable and do not spend AP or move anyone',()=>{
 for(const stage of chapters.keys()){
   const m=new Game(stage),before=JSON.stringify(m),plans=m.enemyPlans();
   assert.deepEqual(plans,m.enemyPlans());
   assert.equal(JSON.stringify(m),before);
   assert.equal(plans.length,m.reds.length);
   assert.equal(new Set(plans.map(p=>p.id)).size,m.reds.length);
   for(const p of plans){
     assert.ok(p.intent&&p.role);
     assert.ok(p.steps.length<=m.units[p.id].steps);
     if(p.role!=='shoot')assert.ok(inField(p.goal));
   }
 }
});

test('The closest presser has support from a lane screen, a marker and a sweeper',()=>{
 const m=new Game(),plans=m.enemyPlans();
 assert.deepEqual(plans.map(p=>p.role),['press','screen','cover','mark']);
 assert.equal(plans[0].targetId,m.owner);
 assert.notEqual(plans[1].targetId,plans[3].targetId);
 assert.equal(plans[1].targetId,1);
 m.units[1].stopped=true;
 assert.notEqual(m.enemyPlans().find(p=>p.role==='screen')?.targetId,1);
});

test('A ground pass changes possession only after flight and the receiver can run',()=>{
 const m=counter(),plans=m.enemyPlans(),seq=m.enemy();
 assert.equal(plans[0].role,'pass');
 assert.equal(plans[1].id,plans[0].targetId);
 assert.equal(plans[1].role,'carry');
 assert.equal(seq.next().value.type,'turn');
 const pass=seq.next().value;
 assert.equal(pass.type,'redPass');
 assert.equal(pass.kind,'ground');
 assert.equal(pass.from,11);assert.equal(pass.to,12);
 assert.equal(pass.points.length,65);
 assert.equal(m.owner,11);
 const rest=[...seq];
 assert.equal(m.owner,12);assert.equal(m.holder.z,18);
 assert.ok(rest.some(e=>e.type==='move'&&e.role==='flank'&&e.to.z>e.from.z));
 assert.ok(rest.some(e=>e.type==='move'&&e.role==='support'));
 assert.equal(rest.filter(e=>e.type==='redPass').length,0);
});

test('A low wall changes the pass to a lob; a tower closes the same route',()=>{
 for(const [type,h] of [[0,.62],[1,2.35]]){
   const m=counter();m.walls.push({x:0,z:13,type,h});
   const pass=[...m.enemy()].find(e=>e.type==='redPass');
   if(type===0){assert.equal(pass.kind,'lob');assert.ok(pass.points[32].y>h+.12)}
   else assert.equal(pass,undefined);
 }
});

test('A blocked or stunned target is refused and no pass ignores the 8.5 range',()=>{
 for(const alter of [
   m=>Object.assign(m.units[12],point(0,19)),
   m=>{m.units[12].stopped=true},
   m=>Object.assign(m.units[2],point(0,11))
 ]){
   const m=counter();alter(m);
   assert.equal(m.enemyPlans().some(p=>p.role==='pass'),false);
 }
});

test('A defender can ambush a receiver, ending the counter without a second steal',()=>{
 const m=counter();
 Object.assign(m.units[2],point(0,20),{face:pi});
 const events=[...m.enemy()],takes=events.filter(e=>e.type==='take');
 assert.ok(events.some(e=>e.type==='redPass'));
 assert.deepEqual(takes.map(e=>[e.from,e.id,e.why]),[[12,2,'guard']]);
 assert.equal(m.owner,2);
});

test('The finisher can shoot past a blocker, but cannot shoot through a wall',()=>{
 for(const closed of [true,false]){
   const m=counter();Object.assign(m.holder,point(0,22));
   Object.assign(m.units[10],point(0,24),{face:0});
   if(closed)m.walls=[-2,-1,0,1,2].map(x=>({x,z:23,type:1,h:2.35}));
   const events=[...m.enemy()];
   const shot=events.find(e=>e.type==='redShot');
   if(closed){assert.equal(shot,undefined);assert.equal(m.outcome,'')}
   else{
     assert.ok(shot.end.z>24.5);
     assert.ok(shot.points.every(q=>dist(q,m.units[10])>=.47));
     assert.equal(events.at(-1).type,'conceded');
   }
 }
});

test('Six matches remain collision-free even when guards interrupt planned paths',()=>{
 for(const stage of chapters.keys()){
   const m=new Game(stage);
   while(!m.outcome){
     const moves=new Map();
     for(const e of m.enemy()){
       if(e.type!=='move')continue;
       assert.ok(e.intent&&Number.isFinite(e.fromFace));
       assert.equal(dist(e.from,e.to),1);
       assert.ok(inField(e.to)&&!m.wall(e.to));
       assert.equal(new Set(m.units.map(key)).size,m.units.length);
       moves.set(e.id,(moves.get(e.id)||0)+1);
       assert.ok(moves.get(e.id)<=m.units[e.id].steps);
     }
   }
   assert.ok(m.turn<=m.spec.limit);
 }
});

test('The striker can dribble around a shorter wall before shooting',()=>{
 const m=counter();Object.assign(m.holder,point(0,22));
 m.walls=[-1,0,1].map(x=>({x,z:23,type:1,h:2.35}));
 const events=[...m.enemy()];
 assert.deepEqual(events.map(e=>e.type),['turn','move','move','move','redShot','conceded']);
 const shot=events.at(-2);
 assert.ok(shot.points.every(q=>q.x>1.5||q.z>23.5));
});
