// All voices are synthesized. Keep the match clock independent of the audio clock.
let ctx, master, band, noise, timer, crowd, tick, next;
let enabled = true, scene = 'menu';
const hz = n => 440 * 2 ** ((n - 69) / 12);
const audible = () => enabled && !document.hidden;

// A swept oscillator or a band of filtered noise, with click-free attack and decay.
function voice(bus, type, at, from, to, length, level, attack = .005) {
  const env = ctx.createGain();
  let source, pitch;
  if (type === 'noise') {
    source = ctx.createBufferSource();
    source.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = .8;
    source.connect(filter).connect(env);
    pitch = filter.frequency;
  } else {
    source = ctx.createOscillator();
    source.type = type;
    source.connect(env);
    pitch = source.frequency;
  }
  pitch.setValueAtTime(from, at);
  pitch.exponentialRampToValueAtTime(to, at + length);
  env.gain.setValueAtTime(0, at);
  env.gain.linearRampToValueAtTime(level, at + attack);
  env.gain.exponentialRampToValueAtTime(.0001, at + length);
  env.connect(bus);
  source.start(at);
  source.stop(at + length + .01);
}

function play(event) {
  if (!ctx || !audible()) return;
  const now = ctx.currentTime;
  const fx = (type, a, b, len, vol, delay = 0, attack) =>
    voice(master, type, now + delay, a, b, len, vol, attack);
  const note = (n, delay, vol = .12) => fx('triangle', hz(n), hz(n), .49, vol, delay);
  const kick = power => {
    fx('sine', 205 * power, 54, .19 * power, .32 * power);
    fx('noise', 1950, 510, .135 * power, .33 * power);
  };
  switch (event) {
    case 'ui': fx('sine', 590, 860, .098, .14); break;
    case 'whistle':
      for (const f of [1460, 1491]) fx('sine', f, f * 1.08, .36, .042, 0, .09);
      fx('noise', 2200, 2500, .22, .06);
      break;
    case 'pass': kick(.9); break;
    case 'catch': kick(.68); fx('sine', 420, 620, .12, .085, .025); break;
    case 'shot':
    case 'curve':
      kick(1.35);
      fx('noise', 340, 3200, .48, .23, .015, .07);
      if (event === 'curve') fx('triangle', 330, 1240, .41, .115, .02, .07);
      break;
    case 'dash': fx('noise', 470, 3050, .32, .27, 0, .064); break;
    case 'pop': fx('sine', 220, 470, .135, .1); break;
    case 'stun':
      fx('noise', 2800, 630, .16, .32);
      fx('triangle', 410, 72, .24, .27);
      fx('sine', 697, 1215, .21, .095, .043);
      break;
    case 'block':
      kick(1.05);
      fx('triangle', 325, 100, .32, .185, .05);
      break;
    case 'goal':
      fx('noise', 710, 1230, 1.9, .24, 0, .29);
      [65, 69, 72, 77, 81, 84].forEach((n, i) => {
        note(n, i * .085, .17);
        note(n - 12, i * .085, .105);
      });
      break;
    case 'fail': [62, 60, 57, 50].forEach((n, i) => note(n, i * .135)); break;
    case 'star': note(81, 0); note(88, .079, .07); break;
    case 'upgrade': [69, 72, 77, 81].forEach((n, i) => note(n, i * .07)); break;
  }
}

// Eight bars with a syncopated bass, short offbeat chords and two answering hooks.
const chords = [[41, 57, 60, 67], [36, 55, 62, 64], [38, 53, 60, 64], [34, 53, 57, 62]];
const hooks = [[72, 74, 76, 79, 76], [72, 69, 65, 67, 69], [76, 79, 81, 79, 74], [74, 72, 69, 67, 65]];
function beat(i, at) {
  const step = i % 16, bar = Math.floor(i / 16);
  const [root, ...tones] = chords[bar % 4];
  const note = (n, vol, length) => voice(band, 'triangle', at, hz(n), hz(n), length, vol);
  if ([0, 6, 8, bar % 2 ? 14 : 11].includes(step)) voice(band, 'sine', at, 158, 45, .23, .23);
  if (step % 8 === 4) {
    voice(band, 'noise', at, 2300, 960, .165, .15);
    voice(band, 'sine', at, 230, 145, .105, .085);
  }
  if (step % 2 === 0) voice(band, 'noise', at, 6500, 5100, .075, step % 4 ? .046 : .024);
  if ([0, 3, 6, 8, 10, 14].includes(step)) note(root + (step === 3 ? 12 : step === 10 ? 7 : 0), .135, .28);
  if ([2, 7, 13].includes(step)) tones.forEach(n => note(n, .036, .24));
  const index = [0, 3, 6, 10, 12].indexOf(step);
  if (bar % 2 && index >= 0) note(hooks[bar >> 1][index], .055, .36);
}
function schedule() {
  if (next < ctx.currentTime) next = ctx.currentTime;
  while (next < ctx.currentTime + .15) {
    beat(tick, next);
    tick = (tick + 1) % 128;
    next += 60 / 124 / 4;
  }
}
function sync() {
  if (!ctx) return;
  const playing = audible() && scene === 'play' && ctx.state === 'running';
  if (!playing && timer != null) {
    clearInterval(timer);
    timer = null;
    band.gain.setTargetAtTime(0, ctx.currentTime, .014);
    crowd.stop(ctx.currentTime + .09);
  } else if (playing && timer == null) {
    band = ctx.createGain();
    band.gain.value = .43;
    band.connect(master);
    crowd = ctx.createBufferSource();
    crowd.buffer = noise;
    crowd.loop = true;
    const stands = ctx.createBiquadFilter();
    stands.type = 'bandpass';
    stands.frequency.value = 850;
    const level = ctx.createGain();
    level.gain.value = .085;
    crowd.connect(stands).connect(level).connect(band);
    crowd.start();
    tick = 0;
    next = ctx.currentTime + .04;
    schedule();
    timer = setInterval(schedule, 90);
  }
}
function refresh() {
  if (!ctx) return;
  master.gain.value = audible() ? .75 : 0;
  sync();
  if (audible()) ctx.resume()?.catch(() => {});
  else ctx.suspend()?.catch(() => {});
}
function unlock() {
  if (!enabled) return;
  if (ctx) {
    if (ctx.state !== 'running') refresh();
    return;
  }
  try {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    ctx = new Audio();
    master = ctx.createGain();
    master.connect(ctx.destination);
    noise = ctx.createBuffer(1, 2 * ctx.sampleRate, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++)
      data[i] = (2 * Math.random() - 1) * (.91 + .09 * Math.sin(Math.PI * 6 * i / data.length));
    ctx.onstatechange = sync;
    document.addEventListener('visibilitychange', refresh);
    refresh();
  } catch {
    ctx = null;
  }
}

export const audio = {
  unlock, play,
  setEnabled(value) {
    enabled = !!value;
    refresh();
  },
  scene(value) {
    scene = value;
    sync();
  }
};
