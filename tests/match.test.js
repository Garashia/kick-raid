import test from 'node:test';
import assert from 'node:assert/strict';
import { Match, stages, cards, shotPoint, cap, duration, line } from '../public/match.js';

// All times are simulation seconds. Only step() and normal player commands
// change the match, including during the two-goal stages.
function until(m, seconds) {
  assert.equal(m.phase, 'play');
  const ticks = Math.round((seconds - m.t) * 60);
  assert.ok(ticks >= 0);
  for (let i = 0; i < ticks && m.phase === 'play'; i++) m.step(1 / 60);
}

const plays = [
  [[.6, 'pass', 1], [3.2, 'stun', 1], [3.75, 'shoot', 3.3]],
  [[.5, 'pass', 1, true], [4.4, 'shoot', 3.3]],
  [[.5, 'pass', 1, true], [4.95, 'shoot', 3.3, 1.7]],
  [[.5, 'pass', 1, true], [1.4, 'pass', 0, true], [2.2, 'pass', 1, true], [4.5, 'shoot', 3.3]],
  [[.5, 'pass', 1, true], [2.3, 'pass', 2, true], [3.8, 'shoot', 3.3]],
  [[.5, 'pass', 1, true], [1.4, 'pass', 2, true], [3.2, 'pass', 1, true], [4.5, 'shoot', -3.3]]
];

stages.forEach((stage, i) => {
  test(`Stage ${i + 1} · ${stage.name} · earn three stars without upgrades`, () => {
    const m = new Match(i);
    assert.deepEqual(m.levels, [0, 0, 0]);
    for (let goal = 1; goal <= stage.goals; goal++) {
      if (goal > 1) m.setup();
      m.start();
      for (const [at, cmd, ...args] of plays[i]) {
        until(m, at);
        assert.ok(m[cmd](...args), `${cmd} rejected at ${at}s`);
      }
      until(m, duration + 1);
      assert.equal(m.phase, 'break');
      assert.equal(m.reason, 'goal');
      assert.equal(m.goals, goal);
      assert.equal(m.tricks[stage.key], true);
      if (goal < stage.goals) assert.equal(m.result, 'again');
    }
    assert.equal(m.result, 'won');
    assert.equal(m.misses, 0);
    assert.equal(m.stars, 3);
  });
});

test('Planning freezes play, bounds routes and allows one mid-attack regroup', () => {
  const m = new Match();
  m.route(1, [{ x: -25, z: -18 }]);
  assert.deepEqual(m.players[1].route, [{ x: -9.3, z: -9 }]);
  assert.equal(m.pass(1), false);
  m.start();
  until(m, .5);
  assert.equal(m.regroup(), true);
  const frozen = JSON.stringify(m);
  m.step(1 / 60);
  assert.equal(JSON.stringify(m), frozen);
  m.formation(2);
  m.start();
  assert.equal(m.regroup(), false);
  assert.equal(m.cut(-3, 5), true);
  assert.equal(m.cut(3, 4), false);
  until(m, 3);
  assert.equal(m.cut(2, 0), true);
});

test('Shooting needs both the attacking zone and the required passes', () => {
  const m = new Match(1);
  m.route(0, [{ x: 3, z: -4 }]);
  m.start();
  assert.equal(m.shoot(2), false);
  until(m, 6);
  assert.ok(m.holder.z <= line);
  assert.equal(m.shoot(2), false);
  assert.equal(m.pass(1, true), true);
  assert.equal(m.regroup(), false);
  assert.equal(m.pass(2), false);
  until(m, 7.2);
  assert.equal(m.ready, true);
  assert.equal(m.shoot(2), true);
});

test('A lob clears the same defender who intercepts a ground pass', () => {
  for (const lob of [false, true]) {
    const m = new Match(2);
    m.start();
    until(m, .5);
    assert.ok(m.pass(1, lob));
    until(m, 1.4);
    if (lob) {
      assert.equal(m.owner, 1);
      assert.equal(m.tricks.lob, true);
    } else {
      assert.equal(m.reason, 'intercept');
      assert.equal(m.passes, 0);
    }
  }
});

test('Stun consumes energy, rejects duplicate hits and recovers over time', () => {
  const m = new Match(5);
  m.route(0, [{ x: 0, z: 6 }]);
  m.start();
  until(m, .1);
  assert.ok(m.stun(0));
  assert.equal(m.stun(0), false);
  assert.equal(m.stun(2), false); // retracted
  assert.ok(m.stun(1));
  assert.ok(m.stun(3));
  assert.ok(m.stun(5)); // warning phase, 4 AP from the shorter route
  assert.equal(m.charge, 0);
  assert.equal(m.stun(6), false);
  until(m, 4.2);
  assert.equal(m.charge, 1);
  assert.equal(m.bots[0].state, 'up');
});

test('Completed pass restores energy, immediate return grants temporary boosts', () => {
  const m = new Match();
  m.start();
  until(m, .1);
  assert.ok(m.stun(0));
  assert.ok(m.pass(1));
  assert.equal(m.charge, 2);
  until(m, .7);
  assert.equal(m.charge, 3);
  assert.ok(m.pass(0));
  until(m, 1.3);
  assert.equal(m.tricks.oneTwo, true);
  assert.ok(m.holder.boost > 0);
  assert.equal(m.direct, true);
  const speed = s => Math.hypot(s.tx - s.x, s.tz - s.z) / s.span;
  const fast = speed(m.aim(3));
  until(m, 4);
  assert.equal(m.holder.boost, 0);
  assert.equal(m.direct, false);
  assert.ok(speed(m.aim(3)) < fast);
});

test('Curved shots bend in flight while keeping the chosen endpoint', () => {
  const m = new Match();
  const straight = m.aim(3), curve = m.aim(3, 1.7);
  const dx = f => shotPoint(curve, f).x - shotPoint(straight, f).x;
  assert.ok(Math.abs(dx(.5) - 1.7) < 1e-8);
  assert.ok(Math.abs(dx(1)) < 1e-8);
  assert.equal(straight.tx, curve.tx);
});

test('A tackle, a timeout and a save end the stage after three misses', () => {
  const m = new Match(1);
  m.start();
  until(m, duration);
  assert.equal(m.reason, 'tackle');
  assert.equal(m.result, 'again');
  m.setup();
  m.route(0, [{ x: 0, z: 6 }]);
  m.start();
  until(m, duration + 1);
  assert.equal(m.reason, 'time');
  assert.equal(m.remaining, 0);
  assert.equal(m.misses, 2);
  m.setup();
  m.start();
  until(m, .5);
  assert.ok(m.pass(1, true));
  until(m, 5);
  assert.ok(m.shoot(-2.5));
  until(m, 6);
  assert.equal(m.reason, 'save');
  assert.equal(m.misses, 3);
  assert.equal(m.result, 'lost');
  assert.equal(m.stars, 0);
});

test('Each upgrade improves its advertised ability', () => {
  const base = new Match(), trained = new Match(0, [1, 1, 1]);
  for (const m of [base, trained]) m.start();
  assert.ok(trained.aim(3).span < base.aim(3).span);
  assert.ok(trained.pass(2) && base.pass(2));
  assert.ok(trained.flight.span < base.flight.span);
  until(base, .6);
  until(trained, .6);
  assert.ok(trained.players[1].z < base.players[1].z);
});

test('A shot released before the buzzer can score after time expires', () => {
  const m = new Match();
  m.start();
  until(m, duration - .1);
  assert.ok(m.shoot(3.4));
  until(m, duration + 1);
  assert.ok(m.t > duration);
  assert.equal(m.result, 'won');
  assert.equal(m.stars, 2); // clean sheet, no skill objective
});

test('A queued card and the three routes share the planning budget', () => {
  const events = [];
  const deck = [5, 2, 4, 1, 0, 3];
  const m = new Match(0, undefined, (type, value) => events.push([type, value]), deck);
  assert.deepEqual([m.budget, m.moveCost, m.freeAP], [9, 6, 3]);
  assert.deepEqual(m.hand, [5, 2, 4]);
  m.formation(1);
  assert.ok(m.useCard(5));
  assert.equal(m.freeAP, -1);
  assert.equal(m.start(), false);
  assert.equal(m.phase, 'plan');
  assert.equal(m.freeze, 0);
  assert.ok(m.useCard(-1));
  assert.equal(m.freeAP, 2);
  assert.equal(m.useCard(3), false); // still in the draw pile
  assert.ok(m.useCard(4));
  assert.equal(m.remaining, duration);
  assert.ok(m.start());
  assert.equal(m.charge, 0);
  assert.equal(m.remaining, duration + 5);
  assert.equal(m.queued, -1);
  assert.deepEqual(m.hand, [5, 2, 1]);
  assert.deepEqual(m.deck, [5, 2, 1, 0, 3, 4]);
  assert.deepEqual(events.at(-1), ['card', cards[4]]);
  assert.deepEqual(deck, [5, 2, 4, 1, 0, 3]);
  m.setup();
  assert.deepEqual(m.hand, [5, 2, 4]);
  assert.equal(m.remaining, duration);
});

test('Regroup refunds only unspent travel, never a free dash or a spent stun', () => {
  for (const change of [false, true]) {
    const m = new Match();
    m.start();
    until(m, 1.2);
    assert.ok(m.stun(0));
    assert.ok(m.cut(0, 9.3));
    assert.ok(m.regroup());
    assert.deepEqual([m.budget, m.moveCost, m.freeAP], [7, 5, 2]);
    if (change) m.route(0, []);
    assert.ok(m.start());
    assert.equal(m.charge, change ? 3 : 2);
    assert.equal(m.regroup(), false);
  }
});

test('Deck edits preserve drawn routes and cannot restock the hand mid-attack', () => {
  const m = new Match();
  m.route(1, [{ x: -5, z: -4 }]);
  assert.ok(m.useCard(1));
  assert.equal(m.setDeck([0, 1, 1, 3, 4, 5]), false);
  assert.ok(m.setDeck([4, 2, 5, 1, 0, 3]));
  assert.equal(m.queued, -1);
  assert.deepEqual(m.players[1].route, [{ x: -5, z: -4 }]);
  assert.ok(m.start());
  assert.ok(m.useCard(2));
  assert.ok(m.regroup());
  assert.equal(m.setDeck([0, 1, 2, 3, 4, 5]), false);
  assert.deepEqual(m.hand, [4, 5, 1]);
  m.setup();
  assert.deepEqual(m.hand, [4, 2, 5]);
});

test('Card cooldown and balls in flight lock the hand; passive AP stops at the cap', () => {
  const m = new Match();
  assert.ok(m.start());
  assert.ok(m.useCard(0));
  assert.equal(m.useCard(1), false);
  assert.equal(m.cardCD, cards[0].wait);
  until(m, cards[0].wait);
  assert.equal(m.cardCD, 0);
  assert.ok(m.pass(2, true));
  assert.equal(m.useCard(1), false);
  assert.deepEqual(m.hand, [1, 2, 3]);
  until(m, 2.5);
  assert.ok(m.useCard(1));
  assert.ok(m.players.every(p => p.boost > 1));
  assert.equal(m.charge, 1);
  const idle = new Match();
  idle.start();
  until(idle, 17);
  assert.equal(idle.charge, cap);
});

test('Overwatch stuns a tackling robot and pays 1 AP per intervention', () => {
  const targets = [];
  const m = new Match(1, undefined, (evt, bot) => { if (evt === 'auto') targets.push(bot); });
  assert.ok(m.useCard(0));
  assert.equal(m.watch, false);
  assert.ok(m.start());
  assert.equal(m.charge, 2);
  until(m, 2.5);
  assert.equal(m.phase, 'play');
  assert.deepEqual(targets, [m.bots[0]]);
  assert.equal(m.charge, 1);
  assert.equal(m.totalStun, 1);
  m.setup();
  assert.equal(m.watch, false);
  assert.equal(m.activeText, '');
});

test('Overwatch protects ground passes only if AP is kept in reserve', () => {
  for (const spend of [true, false]) {
    const m = new Match(2);
    m.start();
    assert.ok(m.useCard(0));
    until(m, .1);
    if (spend) {
      assert.ok(m.stun(1));
      assert.ok(m.stun(3));
    }
    until(m, .5);
    assert.ok(m.pass(1));
    until(m, 1.4);
    if (spend) {
      assert.equal(m.reason, 'intercept');
      assert.equal(m.charge, 0);
    } else {
      assert.equal(m.owner, 1);
      assert.equal(m.totalStun, 1);
      assert.equal(m.charge, 2); // 1 AP spent and 1 recovered on reception
    }
  }
});

test('A decoy opens the centre of the goal while the keeper follows the lure', () => {
  for (const decoy of [false, true]) {
    const m = new Match();
    m.start();
    until(m, 4);
    if (decoy) assert.ok(m.useCard(2));
    until(m, 5);
    assert.ok(m.shoot(0));
    until(m, 6);
    assert.equal(m.reason, decoy ? 'goal' : 'save');
  }
});

test('Low shots bypass blockers but remain saveable', () => {
  for (const use of [false, true]) {
    const m = new Match(0, undefined, undefined, [3, 0, 1, 2, 4, 5]);
    m.start();
    until(m, .6);
    assert.ok(m.pass(1));
    until(m, 3.2);
    if (use) assert.ok(m.useCard(3));
    until(m, 3.45);
    assert.ok(m.shoot(3.3));
    assert.equal(m.flight.pierce, use);
    assert.equal(m.pierce, false);
    until(m, 6);
    assert.equal(m.reason, use ? 'goal' : 'intercept');
  }
  const m = new Match(0, undefined, undefined, [3, 0, 1, 2, 4, 5]);
  m.start();
  assert.ok(m.useCard(3));
  until(m, 5);
  assert.ok(m.shoot(0));
  until(m, 6);
  assert.equal(m.reason, 'save');
});

test('Mass stun spends all opening AP and ends after three seconds', () => {
  const m = new Match(2, undefined, undefined, [5, 0, 1, 2, 3, 4]);
  m.start();
  assert.ok(m.useCard(5));
  assert.equal(m.charge, 0);
  until(m, 2.9);
  assert.ok(m.bots.every(b => b.state === 'sleep'));
  until(m, 3.1);
  assert.ok(m.bots.every(b => b.state !== 'sleep'));
  assert.equal(m.activeText, '');
});
