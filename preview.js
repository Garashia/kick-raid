// Resolve the same generators as an actual play without committing anything.
// A dodge is assumed successful when the engine offers one. The confirmation
// UI can distinguish that conditional cost from the price of the action.
import {cards, key} from './game.js?v=12';

function branch(m){
  const copy=Object.assign(Object.create(Object.getPrototypeOf(m)),m);
  copy.units=m.units.map(u=>({...u}));
  copy.deck=m.deck.slice();
  copy.pads=m.pads.slice();
  copy.walls=m.walls.slice();
  copy.runners=m.runners.map(order=>({...order}));
  copy.history=[];
  copy.stats={...m.stats};
  return copy;
}

function record(u){
  return {
    id:u.id,before:u.ap,cost:0,gain:0,after:u.ap,short:0,guard:false,
    stopped:u.stopped,risks:[],estimate:false,steps:0,dodgeCost:0,baseCost:0,
    valid:false,reached:true,x:u.x,z:u.z
  };
}

// For a disabled action, show the nominal price and any missing AP as well.
function requested(m,a){
  switch(a.type){
    case 'card': return cards[a.id]?.cost??0;
    case 'steal': return m.stealCost();
    case 'pass': return m.blues[a.target]?m.trace(m.units[a.target],a.kind).cost:0;
    case 'shot': return m.shot(a.aim,a.kind??'straight').cost;
    case 'move': return a.dest?.steps?.length??0;
    default: return 0;
  }
}

export function costPreview(m,action){
  const copy=branch(m), main=record(copy.active);
  const records=new Map([[main.id,main]]);
  const risks=[];
  let events,valid=false;
  switch(action.type){
    case 'move':
      if(action.dest)events=copy.move(action.dest);
      break;
    case 'pass':
      if(Number.isInteger(action.target))events=copy.kick(action.target,action.kind??'ground');
      break;
    case 'shot':
      events=copy.kick({x:action.aim},action.kind??'straight');
      break;
    case 'steal': events=copy.steal();break;
    case 'skill': events=copy.skill();break;
    case 'card': events=copy.card(action.id);break;
    case 'run': {
      valid=copy.orderRun();
      if(valid&&copy.runners.some(q=>q.id===main.id)){
        // The eventual receiver may occupy a different square, be this
        // athlete, or never get the pass. No AP is paid at reservation time.
        main.estimate=true;
        events=copy.breakAway();
      }
      break;
    }
  }

  if(events){
    for(let next=events.next();!next.done;next=events.next(next.value.type==='duel')){
      valid=true;
      const e=next.value;
      // The engine emits separate events for a step, a battery and a dodge.
      // Recording deltas individually keeps the cost visible even when the
      // athlete returns to full AP at an intermediate pickup.
      for(const u of copy.blues){
        const previous=records.get(u.id)?.after??m.units[u.id].ap;
        const delta=u.ap-previous;
        const moved=e.type==='move'&&u.id===e.id;
        if(!delta&&!moved)continue;
        const r=records.get(u.id)??record(m.units[u.id]);
        records.set(u.id,r);
        if(moved)r.steps++;
        if(e.type==='evade')r.dodgeCost-=delta;
        if(delta<0)r.cost-=delta;
        else r.gain+=delta;
        r.after=u.ap;
      }
      if(e.type==='duel'||e.type==='stop'||(e.type==='take'&&e.why==='press')){
        const lost=e.type==='take';
        const u=lost?copy.active:copy.units[e.id];
        const risk={id:u.id,enemy:lost?e.id:e.enemy,canDodge:e.type==='duel',x:u.x,z:u.z};
        risks.push(risk);
        records.get(u.id).risks.push(risk);
      }
    }
  }
  if(!valid){
    main.cost=requested(m,action);
    main.short=Math.max(0,main.cost-main.before);
    main.after=Math.max(0,main.before-main.cost);
  }
  if(action.type==='move'){
    main.reached=!!action.dest&&key(copy.units[main.id])===key(action.dest);
  }
  let teamCost=0,teamGain=0;
  for(const r of records.values()){
    const u=copy.units[r.id];
    teamCost+=r.cost;
    teamGain+=r.gain;
    r.x=u.x;r.z=u.z;
    r.valid=valid;
    r.estimate=main.estimate;
    r.baseCost=r.cost-r.dodgeCost;
    r.stopped=u.stopped;
    r.guard=r.after>=2&&!u.fired&&!u.stopped;
  }
  return {...main,risks,extras:[...records.values()].slice(1),teamCost,teamGain};
}
