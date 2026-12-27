import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, key, point, bearing, pi, chapters, isAlly, inField } from '../public/game.js';

// These plays use the same entry points as the UI. Every run starts with the
// original formations, deck and AP unless a particular loadout is under test.
const [FW, WG, DF] = [0, 1, 2];
const events = generator => Array.from(generator); // Let reaction windows expire.
const types = list => list.map(e => e.type);
function run(m, id, x, z) {
  assert.ok(m.choose(id));
  const destination = point(x, z);
  assert.ok(m.paths().has(key(destination)), 'Destination outside movement range');
  const steps = events(m.move(destination));
  assert.equal(key(m.active), key(destination), 'Interrupted en route');
  return steps;
}
function pass(m, target, kind = 'ground') {
  assert.ok(m.choose(m.owner));
  const flight = events(m.kick(target, kind));
  assert.ok(flight.some(e => e.type === 'receive' && e.id === target));
  assert.equal(m.selected, target);
  assert.equal(m.direct, target);
  return flight;
}
function score(m, x, kind = 'straight') {
  const preview = m.shot(x, kind);
  assert.equal(preview.error, undefined);
  assert.equal(preview.block, undefined);
  const [kick, goal] = events(m.kick({x}, kind));
  assert.deepEqual(kick.points, preview.points);
  assert.equal(goal.type, 'goal');
  assert.equal(m.phase, 'end');
  assert.equal(m.outcome, 'goal');
  assert.equal(m.stats.goals, 1);
  assert.ok(m.stars >= 1 && m.stars <= 3);
  assert.deepEqual(events(m.enemy()), []);
  assert.deepEqual(events(m.kick({x}, kind)), []);
}

test('Every pitch fits eleven playable teammates and four to seven opponents', () => {
  assert.ok(inField(point(-8, 0)) && inField(point(8, 24)));
  assert.ok(!inField(point(-9, 0)) && !inField(point(8, 25)));
  for (const i of chapters.keys()) {
    const m = new Game(i);
    assert.deepEqual(m.blues.map(u => u.num), [10,7,4,9,11,8,6,5,3,2,1]);
    assert.ok(m.reds.length >= 4 && m.reds.length <= 7);
    assert.equal(new Set([...m.units,...m.walls,...m.pads].map(key)).size,
      m.units.length + m.walls.length + m.pads.length);
    for (const unit of m.units) {
      assert.ok(inField(unit));
      assert.equal(unit.model, unit.id < 14 ? unit.id : unit.id + 1);
      assert.equal(isAlly(unit), unit.id < 11);
      assert.equal(m.choose(unit.id), isAlly(unit));
      if (!isAlly(unit)) continue;
      assert.ok(m.paths().size > 1);
      assert.equal(events(m.skill())[0].id, unit.id);
      assert.deepEqual(events(m.skill()), []);
    }
  }
});

test('01 · lob the low barrier and finish first time', () => {
  const m = new Game(0);
  assert.equal(m.sees(m.active, m.units[WG]), true);
  assert.equal(m.trace(m.units[WG]).block, 'wall');
  assert.deepEqual(events(m.kick(WG, 'ground')), []);
  assert.equal(m.active.ap, 6);
  pass(m, WG, 'lob');
  assert.deepEqual(m.blues.slice(0, 3).map(p => p.ap), [4, 7, 6]);
  assert.equal(m.shot(-1).cost, 2);
  score(m, -1);
  assert.equal(m.stars, 3);
});

test('02 · scout beyond the high wall, send the defender down the open flank', () => {
  const m = new Game(1);
  const opponent = m.reds[1];
  assert.equal(m.sees(m.active, opponent), false);
  assert.equal(m.trace(point(0, 5), 'lob').block, 'wall');
  assert.ok(m.choose(WG));
  assert.ok(m.sees(m.active, opponent));
  m.turnFace(0);
  assert.equal(m.sees(m.active, opponent), false);
  assert.ok(types(run(m, DF, 3, 6)).includes('battery'));
  pass(m, DF);
  score(m, 1);
});

test('03 · draw an interrupt off the ball, regroup and attack through the middle', () => {
  const m = new Game(2);
  const decoy = run(m, WG, 0, 7);
  assert.equal(decoy.at(-1).type, 'stop');
  assert.equal(m.owner, FW);
  assert.equal(m.active.stopped, true);
  assert.equal(m.undo(), false);
  const marker = m.units[decoy.at(-1).enemy];
  assert.equal(marker.fired, true);
  assert.ok(!types(run(m, FW, 0, 8)).includes('duel'));
  events(m.enemy());
  assert.equal(m.units[WG].stopped, false);
  assert.equal(marker.fired, false);
  run(m, WG, 0, 6);
  pass(m, WG);
  score(m, -1);
});

test('04 · defend in the right direction, win the ball and switch play', () => {
  const m = new Game(3);
  assert.equal(m.controlling, false);
  m.turnFace(bearing(m.active, m.holder));
  const counter = events(m.enemy());
  assert.ok(counter.some(e => e.type === 'take' && e.why === 'guard' && e.id === DF));
  assert.equal(m.owner, DF);
  pass(m, 5, 'lob');
  pass(m, FW);
  m.choose(WG);
  events(m.skill());
  run(m, WG, -2, 5);
  pass(m, WG, 'lob');
  score(m, 1, 'right');
});

function openCorridor() {
  const m = new Game(4);
  pass(m, FW);
  run(m, DF, -2, 9);
  const crate = point(-2, 8);
  assert.equal(m.wall(crate).type, 2);
  events(m.skill());
  assert.ok(m.open(crate));
  assert.ok(m.wall(point(-1, 8)));
  assert.equal(m.reds[0].stopped, true);
  run(m, DF, -2, 7);
  run(m, FW, -2, 8);
  return m;
}

test('05 · open a corridor, cover the advance and lob to the overlapping winger', () => {
  const m = openCorridor();
  assert.ok(types(events(m.enemy())).includes('guard'));
  assert.equal(m.reds[0].stopped, false);
  pass(m, DF);
  m.choose(WG);
  events(m.skill());
  run(m, WG, 0, 6);
  pass(m, WG, 'lob');
  score(m, 0);
});

test('05 · the same advance leaves the forward exposed if the defender looks back', () => {
  const m = openCorridor();
  m.choose(DF);
  m.turnFace(0);
  assert.ok(events(m.enemy()).some(e => e.type === 'take' && e.why === 'counter'));
  assert.equal(m.controlling, false);
});

test('06 · shield the left wing and release a curved volley from the middle', () => {
  const m = new Game(5);
  pass(m, 6);
  pass(m, FW, 'lob');
  pass(m, WG);
  run(m, WG, -4, 7);
  m.turnFace(pi / 2);
  assert.ok(events(m.enemy()).some(e => e.type === 'guard' && e.id === WG));
  assert.equal(m.owner, WG);
  run(m, DF, 2, 6);
  pass(m, DF, 'lob');
  assert.equal(m.active.ap, 1);
  events(m.skill());
  events(m.card(1));
  assert.equal(m.active.ap, 4);
  score(m, 0, 'right');
});

test('06 · recover after a counter and finish on the opposite side without a card', () => {
  const m = new Game(5);
  pass(m, 6);
  pass(m, FW, 'lob');
  pass(m, WG);
  run(m, WG, -4, 7);
  events(m.enemy());
  assert.equal(m.controlling, false);
  assert.equal(m.stealCost(), 1);
  events(m.steal());
  assert.equal(m.owner, WG);
  run(m, DF, 4, 5);
  pass(m, DF);
  score(m, 0);
  assert.equal(m.stats.cards, 0);
  assert.equal(m.stars, 2);
});

test('The last two maps block the opening straight pass to a sprinting winger', () => {
  for (const [index, x, z] of [[4, 4, 5], [5, -4, 5]]) {
    const m = new Game(index);
    if (index === 5) pass(m, 6);
    pass(m, FW, index === 5 ? 'lob' : 'ground');
    m.choose(WG);
    events(m.skill());
    run(m, WG, x, z);
    m.choose(FW);
    for (const kind of ['ground', 'lob']) {
      const preview = m.trace(m.units[WG], kind);
      assert.equal(preview.block, 'wall');
      assert.deepEqual(events(m.kick(WG, kind)), []);
    }
  }
});

test('A stunned teammate cannot receive a pass even if the line is clear', () => {
  const m = new Game();
  run(m, WG, -1, 6);
  assert.equal(m.active.stopped, true);
  m.choose(FW);
  const reserve = m.active.ap;
  for (const kind of ['ground', 'lob']) {
    assert.match(m.trace(m.units[WG], kind).error, /足止め/);
    assert.deepEqual(events(m.kick(WG, kind)), []);
  }
  assert.equal(m.active.ap, reserve);
  assert.equal(m.owner, FW);
  assert.equal(m.direct, -1);
});

test('A missed duel can lead to a recovery and a legal goal, with a star lost', () => {
  const m = new Game();
  const loss = run(m, FW, 0, 6);
  assert.equal(loss.at(-1).why, 'press');
  assert.equal(m.stats.losses, 1);
  assert.equal(m.undo(), false);
  run(m, WG, -1, 6);
  m.turnFace(pi);
  assert.ok(events(m.enemy()).some(e => e.type === 'take' && e.why === 'guard'));
  assert.equal(m.owner, WG);
  pass(m, FW);
  score(m, -1);
  assert.equal(m.stars, 2);
});

test('Facing the defender and goalkeeper away leaves the counter lane open', () => {
  const m = new Game(3);
  m.turnFace(pi / 2);
  m.choose(10);
  m.turnFace(0);
  events(m.enemy());
  assert.equal(m.controlling, false);
  assert.equal(events(m.enemy()).at(-1).type, 'conceded');
  assert.equal(m.outcome, 'conceded');
  assert.equal(m.stars, 0);
});

test('A correctly positioned blue goalkeeper stops the same counter', () => {
  const m = new Game(3);
  m.turnFace(pi / 2);
  events(m.enemy());
  assert.equal(m.controlling, false);
  assert.ok(events(m.enemy()).some(e => e.type === 'guard' && e.id === 10));
  assert.equal(m.owner, 10);
  assert.equal(m.outcome, '');
});

test('A relay across the wider pitch can use both wings and recharge teammates', () => {
  const m = new Game(0, Array(11).fill(0), [5,4,3,2,1,0]);
  pass(m, 3);
  assert.equal(m.active.x, -5);
  pass(m, FW);
  pass(m, 4);
  assert.equal(m.active.x, 6);
  assert.ok(m.controlling);
  events(m.card(5));
  assert.equal(m.units[FW].ap, m.units[FW].max);
  assert.equal(m.units[3].ap, m.units[3].max);
  assert.equal(m.active.ap, m.active.max - 1);
  assert.equal(m.stats.losses, 0);
});

test('A front tackle spends two AP after the defender neutralizes the press', () => {
  const m = new Game(3);
  assert.deepEqual(events(m.steal()), []);
  events(m.skill());
  run(m, DF, 2, 18);
  assert.equal(m.stealCost(), 2);
  assert.equal(events(m.steal())[0].why, 'steal');
  assert.equal(m.owner, DF);
  assert.equal(m.active.ap, 2);
  assert.equal(m.undo(), false);
});

test('Undo restores the last step, AP, keeper and first-time shot until a pickup', () => {
  const m = new Game();
  pass(m, WG, 'lob');
  const before = m.keeper;
  run(m, WG, -3, 6);
  assert.notEqual(m.keeper, before);
  assert.equal(m.shot(-1).volley, false);
  assert.ok(m.undo());
  assert.equal(m.keeper, before);
  assert.equal(m.shot(-1).volley, true);
  assert.equal(m.active.ap, 7);
  assert.equal(m.undo(), false);
  run(m, WG, -3, 5);
  assert.equal(m.stats.charges, 1);
  assert.equal(m.undo(), false);
  run(m, WG, -3, 6);
  run(m, WG, -3, 5);
  assert.equal(m.stats.charges, 1);
});

test('Spend a single extra AP to dodge a live interrupt', () => {
  const m = new Game();
  const play = m.move(point(0, 6));
  assert.equal(play.next().value.type, 'move');
  assert.equal(play.next().value.type, 'move');
  assert.equal(play.next().value.type, 'duel');
  assert.equal(play.next(true).value.type, 'evade');
  assert.equal(play.next().done, true);
  assert.equal(m.active.ap, 3);
  assert.equal(m.stats.evades, 1);
  assert.equal(m.undo(), false);
  assert.deepEqual(types(run(m, FW, 0, 5)), ['move']);
  assert.equal(m.owner, FW);
});

test('Reserve two AP, spend them on guard, then recharge by equipment class', () => {
  for (const [gear, capacity, gain] of [[0, 6, 4], [1, 8, 3], [2, 5, 5]]) {
    const m = new Game(0, [gear, 0, 0]);
    assert.equal(m.active.ap, capacity);
    events(m.card(2));
    run(m, FW, 0, 6);
    const reserve = capacity - 4;
    assert.equal(m.active.ap, reserve);
    const protectedLane = reserve >= 2;
    assert.equal(m.canReact(m.active, point(0, 5)), protectedLane);
    const moves = events(m.enemy());
    assert.equal(moves.some(e => e.type === 'guard' && e.id === FW), protectedLane);
    assert.equal(m.units[FW].ap, Math.min(capacity, reserve - (protectedLane ? 2 : 0) + gain));
    assert.equal(m.units[FW].fired, false);
    assert.equal(m.cool, 1);
    assert.deepEqual(events(m.card(0)), []);
  }
});

test('Same target, three trajectories — cut, wall and goal', () => {
  const m = new Game();
  run(m, FW, 0, 7);
  assert.ok(m.shot(-1, 'left').error);
  events(m.skill());
  assert.deepEqual(events(m.skill()), []);
  assert.equal(m.shot(-1).block, 'cut');
  assert.equal(m.shot(-1, 'right').block, 'wall');
  assert.deepEqual(events(m.kick({x:-1}, 'right')), []);
  score(m, -1, 'left');
});

test('Feint changes the outcome of an otherwise saved shot', () => {
  for (const feint of [false, true]) {
    const m = new Game();
    pass(m, WG, 'lob');
    assert.equal(m.shot(.2).block, 'save');
    if (feint) {
      events(m.card(0));
      score(m, .2);
    } else {
      assert.equal(events(m.kick({x:.2}, 'straight')).at(-1).why, 'save');
      assert.equal(m.controlling, false);
      assert.equal(m.outcome, '');
    }
  }
});

test('A return run is free but can still draw a defender’s interrupt', () => {
  const m = new Game(0, [0,0,0], [3,4,5,0,1,2]);
  events(m.card(3));
  assert.deepEqual(m.hand, [4,5,0]);
  const play = pass(m, DF);
  assert.equal(play.filter(e => e.type === 'move' && e.id === FW).length, 2);
  assert.ok(play.some(e => e.type === 'duel'));
  assert.equal(m.units[FW].ap, 4);
  assert.equal(m.pair, false);
});

test('A match that reaches its turn limit cannot continue', () => {
  const m = new Game(1);
  for (let i = 0; i < m.spec.limit; i++) events(m.enemy());
  assert.equal(m.outcome, 'limit');
  assert.equal(m.stars, 0);
  assert.deepEqual(events(m.enemy()), []);
  assert.deepEqual(events(m.move(point(0, 9))), []);
});

test('Two reserved runs start on a completed pass, turn around cover, and respect AP', () => {
  const m=new Game();
  for(const id of [DF,4]){
    m.choose(id);
    assert.equal(m.orderRun(),true);
  }
  m.choose(5);
  assert.equal(m.orderRun(),false);
  m.choose(FW);
  assert.deepEqual(events(m.kick(WG, 'ground')),[]);
  assert.equal(m.runners.length,2);
  const result=pass(m, WG, 'lob');
  assert.equal(result.filter(e=>e.type==='run').length,2);
  assert.deepEqual([m.units[DF].x,m.units[DF].z,m.units[DF].ap],[2,4,6]);
  assert.deepEqual([m.units[4].x,m.units[4].z],[5,9]);
  assert.equal(m.history.length,0);
  assert.equal(m.runners.length,0);
  assert.equal(m.direct,WG);
});
