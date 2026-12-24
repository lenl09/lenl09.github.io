// Bright Eyes, with the selected tail curl (6) and back arch (5) baked into
// three matching outlines. Each coordinate moves from surf to jump to balance.
type Blend = (rest: number, air: number, balance: number) => number;
const round = (n: number) => Math.round(n * 100) / 100;
const numbers = /-?\d*\.?\d+/g;

function morph(rest: string, air: string, balance: string) {
  const coordinates = (d: string) => d.match(numbers)!.map(Number);
  const start = coordinates(rest);
  const jump = coordinates(air);
  const land = coordinates(balance);
  const pieces = rest.split(numbers);
  return (blend: Blend) => {
    let path = pieces[0];
    for (let i = 0; i < start.length; i++) {
      path += blend(start[i], jump[i], land[i]) + pieces[i + 1];
    }
    return path;
  };
}

const tail = morph(
  "M25 38.2 C11.3 37.7 2.1 30.1 2.6 18.65 C2.9 14.7 5.6 12.7 8.43 12.7 C11.35 12.7 12.35 15.5 11.25 18.05 C9.9 23.6 14.7 28.65 25 29.6 Z",
  "M25 37 C11.4 36.4 1.9 26 3.5 13.85 C4.2 9.9 7.3 7.4 10.23 7.7 C13.25 8.1 13.75 10.9 12.25 13.65 C10 20.5 14.9 27.15 25 28.4 Z",
  "M25 36.5 C11.7 36 2.2 28.2 3.2 16.85 C3.7 13.1 6.4 11 9.32 11.1 C12.15 11.2 13.15 13.9 11.85 16.65 C10.1 22.4 14.6 27.15 25 27.9 Z",
);
const body = morph(
  "M18 31 C17.8 25 22.6 20.7 29.5 20.7 C33 20.7 35.2 21.5 37 23 C39 25 39 15 41 15 C43 15 45 19 46 20 Q50 19 55 20 C57 18 59 15 60 15 C63 15 64 26 64 30 C64 39 57 45 51 50 C49.5 51.5 47.4 50.9 46 49 C44 47.4 42 46.5 40 46.5 C38 46.5 36 47.4 34 49 C32.5 51.4 30 51 28 49 C22 43 18.3 37.4 18 31 Z",
  "M17.6 29.23 C17.5 21.45 22.5 16.55 29.4 16.55 C33.3 16.55 35.7 18.61 37.4 20.91 C39 23.01 39 13.4 41 13.4 C43 13.4 45.1 17.1 46.1 18 Q50.6 17 55.3 18 C57.4 16 59.5 13.4 60.5 13.4 C63.4 13.4 64.4 24.1 64.4 28.5 C64.4 37.5 57.8 44.7 53.5 49.3 C51.4 51.9 48.4 51.3 46.6 48 C44.8 44.49 42.1 42.35 40 42.35 C37.5 42.35 35 44.95 33.3 48.2 C31.1 51.8 28.3 51.6 26.1 48.7 C20.7 42.1 17.7 35.88 17.6 29.23 Z",
  "M17.8 29.6 C17.7 23.4 22.3 19.2 28.9 19.2 C32.6 19.2 34.8 20.1 36.6 21.6 C38.6 23.6 38.6 13.6 40.6 13.6 C42.6 13.6 44.6 17.6 45.6 18.6 Q49.6 17.6 54.6 18.6 C56.6 16.6 58.6 13.6 59.6 13.6 C62.6 13.6 63.8 24.6 63.8 28.6 C63.8 37.6 54.9 43.8 47.8 46.7 C45.8 47.5 44.7 46.8 43.5 46.1 C42.3 45.3 41.2 45 40 45 C38.8 45 37.8 45.3 36.5 46.1 C35 47 33 47.4 30.7 46 C23.6 41.7 18 36.7 17.8 29.6 Z",
);

export function ramp(t: number, start: number, end: number) {
  const x = Math.max(0, Math.min(1, (t - start) / (end - start)));
  return x * x * (3 - 2 * x);
}

export function ease(t: number, keys: [number, number][]) {
  for (let i = 1; i < keys.length; i++) {
    const [end, target] = keys[i];
    if (t <= end) {
      const [start, from] = keys[i - 1];
      return from + (target - from) * ramp(t, start, end);
    }
  }
  return keys[keys.length - 1][1];
}

// The first two cubic curves of the silhouette form the back. Anchor each
// tuft to the local tangent so the raised fur follows the arch on landing.
function fur(t: number, outline: string) {
  if (t <= .115 || t >= .985) return "";
  const p = outline.match(numbers)!.map(Number);
  function tuft(u: number, width: number, height: number, lean: number, delay: number) {
    const i = u >= 1 ? 6 : 0;
    const k = u % 1, q = 1 - k;
    const point = (j: number) => p[j] * q ** 3 + 3 * p[j + 2] * q * q * k
      + 3 * p[j + 4] * q * k * k + p[j + 6] * k ** 3;
    const tangent = (j: number) => (p[j + 2] - p[j]) * q * q
      + 2 * (p[j + 4] - p[j + 2]) * q * k + (p[j + 6] - p[j + 4]) * k * k;
    const angle = Math.atan2(tangent(i + 1), tangent(i));
    const dx = Math.cos(angle), dy = Math.sin(angle);
    const x = point(i), y = point(i + 1);
    const xy = (s: number, z: number) =>
      `${round(x + s * dx + z * dy)} ${round(y + s * dy - z * dx)}`;
    const age = t - delay;
    const grow = ramp(age, .115, .26) * (1 - ramp(age, .77, .93));
    const h = grow * (.82 * height + .13 * Math.sin(t * 28 + u * 13)) - .8 * (1 - grow);
    const l = lean * grow;
    return `M${xy(-width, -2)} Q${xy(-width * .42, .15 * h)} ${xy(l - .43, h - .52)}
      Q${xy(l - .38, h + .37)} ${xy(l + .53, h - .03)}
      Q${xy(width * .85, .34 * h)} ${xy(width + .3, -1.1)} L${xy(width, -3)} Z`;
  }
  return [
    tuft(.39, 2.1, 2.5, -1.7, .055), tuft(.63, 2.05, 1.9, -1.5, .036),
    tuft(.84, 2.55, 3.1, -1.8, .024), tuft(1.11, 2.15, 2.35, -1.25, .01),
    tuft(1.4, 2.32, 2.5, -1.05, 0),
  ].join(" ");
}

// Seconds from first contact. A held pointer can rest on the particle
// indefinitely, then resume the return to the wave without replaying the jump.
export const balanceTime = 1.52;
export const returnTime = 2.1;
export const endTime = 3;
const takeoff = .154;
// Overlap the crouch with the last part of the glass's 720 ms approach.
export const observationLead = .72 - takeoff;

// Extra reach in SVG units, and progress toward the wider header spacing.
export interface WaveExtension { left: number; right: number; centered?: number }

function rocking(seconds: number, extension?: WaveExtension) {
  const swell = 2 * Math.PI * seconds / 3;
  const slope = Math.sin(swell);
  const frequency = Math.PI / (20 + 24 * (extension?.centered ?? 0));
  // The paws sit 8.5 units either side of the center. Follow the change
  // in water height there as the wavelength grows.
  const lift = 5.5 * (Math.cos(8.5 * frequency) - Math.cos(8.5 * Math.PI / 20));
  return {
    swell, frequency,
    bob: 1.15 * (1 - Math.cos(swell)) - 1.35 * slope ** 2 - lift * Math.cos(swell),
    lean: 5.5 * slope,
  };
}

// The glass reaches the face and recoils on the same beat as lift-off.
export function magnifierAt(t: number, seconds: number, extension?: WaveExtension) {
  const approach = ramp(t, -observationLead, takeoff);
  const inspect = approach ** 5 * (1 - ramp(t, takeoff, .35));
  const { bob, lean } = rocking(seconds, extension);
  const angle = lean * Math.PI / 180;
  const sideX = ease(t, [[-observationLead, 90], [.35, 82], [.7, 75],
    [1.15, 62], [1.46, 63], [1.95, 91]]);
  const sideY = ease(t, [[-observationLead, 9], [.35, 35], [.72, 38],
    [1.15, 51], [1.46, 50], [1.95, 36]]);
  const x = sideX + inspect * (52 + 18 * Math.sin(angle) - sideX);
  const y = sideY + inspect * (31 + bob + 12 * Math.sin(angle) - sideY);
  const tilt = ease(t, [[-observationLead, -25], [takeoff, 0], [.35, -23], [1.15, -6], [1.95, -20]]);
  const opacity = ramp(t, -observationLead, -.28) * (1 - ramp(t, 1.55, 1.95));
  const scale = .6 + .44 * opacity + .31 * inspect;
  return {
    opacity: round(opacity),
    transform: `translate(${round(x)} ${round(y)}) rotate(${round(tilt)}) scale(${round(scale)})`,
  };
}

function wavePath(phase: number, frequency: number, close: number, dot: number, extension?: WaveExtension) {
  // Keep the round caps visible even when the stroke rounds to one point.
  if (close >= .9997) return "M39.99 54 H40.01";
  const open = 1 - close;
  // Pull the distant crests in first, before the stroke grows into a ball.
  const left = 36 * open + (extension?.left ?? 0) * open ** 3;
  const right = 36 * open + (extension?.right ?? 0) * open ** 3;
  const count = 2 * Math.max(4, Math.ceil((left + right) / 20));
  const step = (left + right) / count;
  const amplitude = 5.5 * (1 - dot);
  let d = "";

  // The compact and expanded waves share the same traveling phase at x = 40.
  for (let i = 0; i <= count; i++) {
    const x = 40 - left + i * step;
    const angle = phase + (x - 40) * frequency;
    const y = 54.5 - .5 * dot - amplitude * Math.cos(angle);
    const dy = amplitude * frequency * Math.sin(angle) * step / 3;
    if (i === 0) {
      d = `M${round(x)} ${round(y)} C${round(x + step / 3)} ${round(y + dy)}`;
    } else {
      d += `${i === 1 ? " " : " S"}${round(x - step / 3)} ${round(y - dy)} ${round(x)} ${round(y)}`;
    }
  }
  return d;
}

// The wave clock keeps running through takeoff and return. Only these two
// elements change during idle, leaving the cat's artwork untouched.
export function waveMotion(t: number, seconds: number, extension?: WaveExtension) {
  const close = ramp(t, 0, .4) * (1 - ramp(t, returnTime, 2.52));
  const dot = ramp(t, .15, .37) * (1 - ramp(t, returnTime, 2.38));
  const impact = ease(t, [[.75, 0], [.81, 1], [.93, -.44], [1.03, .15], [1.12, 0]]);
  const { swell, frequency, bob, lean } = rocking(seconds, extension);
  // Rock about the paws, letting the higher paw carry the cat on a slope.
  const ride = 1 - dot;

  const peak = .455, landing = .755;
  const phase = (t - peak) / (t < peak ? peak - takeoff : landing - peak);
  const y = t < landing ? Math.min(0, -17 * (1 - phase * phase))
    : ease(t, [[landing, 0], [.81, 4], [.935, -3], [1.03, .4], [1.12, 0]]);
  const turn = ease(t, [[0, 0], [.16, 1.4], [.46, -4], [.79, 1], [.96, -1], [1.13, 0]]);
  const squash = ease(t, [[0, 0], [takeoff, 1], [.285, -.25], [.435, 0], [landing, 0],
    [.81, 1.1], [.935, -.3], [1.03, .16], [1.12, 0]]);
  return {
    wave: {
      d: wavePath(swell, frequency, close, dot, extension),
      "stroke-width": round(5 + 13 * dot),
      transform: `translate(40 63) scale(${round(1 + .23 * impact)} ${round(1 - .22 * impact)}) translate(-40 -63)`,
    },
    cat: {
      transform: `translate(40 ${round(49 + y + ride * bob)}) rotate(${round(turn + lean * ride)}) scale(${round(1 + .056 * Math.max(0, squash))} ${round(1 - .074 * squash)}) translate(-40 -49)`,
    },
  };
}

export function waveCatAt(t: number, seconds = 0, extension?: WaveExtension) {
  const jump = ramp(t, .12, .36) * (1 - ramp(t, .52, .765));
  const land = ramp(t, .52, .765) * (1 - ramp(t, returnTime, 2.51));
  const blend: Blend = (a, b, c) => round(a + (b - a) * jump + (c - a) * land);
  const outline = body(blend);

  const swish = ease(t, [[0, 0], [.14, 4], [.28, -6], [.48, 3], [.72, 6], [.84, -6],
    [1.06, 3], [1.29, -1.25], [balanceTime, 0], [2.08, 0], [2.4, -3], [2.75, 1.3], [endTime, 0]]);

  const surprise = ramp(t, .095, .165) * (1 - ramp(t, .82, .935));
  const blink = ease(t, [[.91, 0], [.997, 1], [1.1, 0]]);
  const rx = round(2 + 2.18 * surprise);
  const eyes = { cy: blend(29.3, 27.4, 27.9), rx, ry: round(rx * (1 - .82 * blink)) };

  return {
    ...waveMotion(t, seconds, extension),
    tail: { d: tail(blend), transform: `rotate(${round(swish)} 23 ${blend(33, 32, 31)})` },
    body: { d: outline },
    fur: { d: fur(t, outline) },
    left: { cx: blend(46, 45.9, 45.6), ...eyes },
    right: { cx: blend(56, 56.4, 55.6), ...eyes },
    gasp: { opacity: round(ramp(t, .1, .19) * (1 - ramp(t, .71, .86))) },
  };
}
