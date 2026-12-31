/** Draws the hole in space, its lightning and the bang that ends it. Everything is worked out per pixel, so there are no pictures to load. */
export const VERTEX = 'attribute vec2 at; void main() { gl_Position = vec4(at, 0., 1.); }';

export const FRAGMENT = `
precision highp float;
uniform vec2 size;
uniform float time, dark, pull, hole, bolt, blast, core, jet, flow, seed;
uniform vec3 tone, hot, arc;
#define TAU 6.2831853

float h1(float n) { return fract(sin(n * 12.9898) * 4375.5453); }
float h2(vec2 p) { p = fract(p * vec2(.12334, .45621) + .1); p += dot(p, p + 45.32); return fract(p.x * p.y * 7.31); }
float n1(float x) { float i = floor(x), f = x - i; return mix(h1(i), h1(i + 1.), f * f * (3. - 2. * f)); }
float n2(vec2 p) {
  vec2 i = floor(p), f = p - i; f = f * f * (3. - 2. * f);
  return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + 1.), f.x), f.y);
}
float fbm(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * n2(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.7; a *= .5; } return s; }
mat2 turn(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }

/** Stars that are dragged towards the middle, stretched as they go. */
float stars(vec2 p, float around, float deep, float seen, float tail) {
  vec2 q = vec2(atan(p.y, p.x) / TAU * around + 200., log(length(p) + .001) * deep + flow * deep + 90.);
  vec2 c = floor(q), f = fract(q) - .5; c.x = mod(c.x, around);
  float k = h2(c + seed);
  f -= .5 * (vec2(h2(c + 7.3), h2(c + 13.1)) - .5) * vec2(1., .4);
  return step(seen, k) * smoothstep(.13, 0., length(f * vec2(1., 1. / tail))) * (k - seen) / (1. - seen);
}

/** One strike of lightning from the middle to the edge, crooked in the same way for as long as it lasts. */
float strike(vec2 p, float n) {
  float every = .75 + .6 * h1(n + seed), phase = time / every + h1(n * 3.7), turnNo = floor(phase), age = fract(phase);
  float s = h1(turnNo * 7.1 + n * 31.3 + seed), angle = s * TAU + n * 1.3;
  vec2 dir = vec2(cos(angle), sin(angle));
  float along = dot(p, dir), across = dir.x * p.y - dir.y * p.x;
  if (along < hole * .9) return 0.;
  float bend = (n1(along * 4.5 + s * 90.) - .5) * .5 + (n1(along * 15. + s * 50.) - .5) * .13 + (n1(along * 60. + s * 20.) - .5) * .03;
  bend *= smoothstep(0., .3, along);
  float d = abs(across - bend), light = .011 / (d + .0022) * exp(-d * 9.);
  // A fork on the way out.
  float from = .2 + .3 * h1(s * 77.), side = h1(s * 13.) > .5 ? 1. : -1.;
  if (along > from) { float o = along - from, e = abs(across - bend - side * o * .55 - (n1(o * 17. + s * 9.) - .5) * .12 * smoothstep(0., .1, o)); light += .006 / (e + .002) * exp(-e * 11. - o * 2.); }
  return light * exp(-age * 3.4) * smoothstep(0., .03, age) * (.75 + .25 * sin(time * 70. + n * 9.));
}

void main() {
  vec2 p = (gl_FragCoord.xy - vec2(.5, .54) * size) / size.y;
  float r = length(p) + .0001;
  // The bang bends what is behind its edge.
  float wave = blast >= 0. ? r - blast * 1.7 : 9.;
  p -= p / r * .12 * exp(-wave * wave * 130.) * exp(-blast * 1.8);
  r = length(p) + .0001;
  // Light bends round the hole, which puts the ring round it.
  vec2 b = p * (1. - 3.4 * hole * hole / (r * r));
  vec2 q = turn(pull * .5 / (length(b) + .22) - time * .12) * b;

  float cloud = fbm(q * 2.3 + seed), wisps = fbm(q * 5.1 + cloud * 2.6 - seed);
  vec3 col = mix(tone, arc, .35 * wisps) * (.04 + 1.1 * pow(cloud, 3.4) + .8 * pow(wisps * cloud * 2., 3.4)) * (.25 + .6 * pull) * (1. - .45 * smoothstep(.5, 1.1, r));
  col += mix(vec3(1.), hot, .35) * (stars(b, 44., 4., .7, 1. + pull * 3.) + .8 * stars(b * 1.7, 83., 8., .76, 1. + pull * 4.)) * (.5 + pull);

  if (hole > .004) {
    float rr = r / hole;
    vec2 way = p / r;
    // The far side of the disk, bent up and over the top.
    float halo = smoothstep(1., 1.1, rr) * exp(-max(0., rr - 1.1) * 2.5) * (.35 + 1.5 * fbm(turn(time * 2.6 / sqrt(rr)) * way * 1.9 + rr * 6.));
    col *= smoothstep(.96, 1.04, rr);
    float side = 1. - .55 * way.x;
    col += mix(tone, hot, halo) * halo * 1.7 * side;
    col += hot * exp(-pow((rr - 1.05) * 26., 2.)) * 1.6;
    // The near side, seen almost edge on.
    vec2 flat_ = turn(.2) * p; flat_.y /= .13;
    float er = length(flat_) / hole, near = flat_.y < 0. ? 1. : smoothstep(1., 1.06, rr);
    float grain = fbm(turn(time * 4.2 / pow(er + .1, 1.5)) * normalize(flat_ + .0001) * 1.7 + er * 4.2);
    float band = smoothstep(1.15, 1.6, er) * exp(-max(0., er - 1.6) * .62) * (.2 + 1.9 * grain) * near;
    col = mix(col, vec3(0.), clamp(band * .7, 0., .8));
    col += mix(tone, hot, clamp(band * .9, 0., 1.)) * band * 2.1 * side;
    // Jets from the poles.
    vec2 up = turn(.2) * p; float high = abs(up.y), wide = hole * .1 + high * .06;
    col += mix(tone, hot, .5) * jet * exp(-up.x * up.x / (wide * wide)) * smoothstep(hole * .85, hole * 1.4, high) * exp(-high * 1.5) * (.6 + .9 * n2(vec2(up.x * 30., high * 14. - time * 13.)));
  }

  float light = 0.;
  if (bolt > .01) for (int i = 0; i < 7; i++) light += strike(p, float(i));
  col += (arc * light + vec3(1.) * max(0., light - .9) * .7) * bolt;
  col += (hot * .014 / (r * r + .006) + tone * .05 / (r + .05)) * core;

  if (blast >= 0.) {
    float gone = exp(-blast * 1.5);
    float ring = exp(-wave * wave * 900.) + .4 * exp(-pow(r - blast * 1.05, 2.) * 260.) + .3 * exp(-abs(wave) * 14.) * step(wave, 0.);
    col += mix(tone, hot, .6) * ring * 2.4 * gone;
    vec2 way = turn(blast * .12) * p / r;
    float beams = pow(fbm(way * 5. + seed), 3.) * 9.;
    col += mix(tone, hot, .4) * beams * exp(-r * 1.7) * (.24 + gone);
    col += hot * stars(p, 70., 3.2, .55, 3.) * 2.2 * exp(-blast * .8);
    col += mix(tone, hot, .75) * exp(-blast * 4.2) * (1.2 + .5 / (r + .2));
  }
  col = 1. - exp(-col * 1.35);
  col += (h2(gl_FragCoord.xy + time) - .5) / 160.;
  float a = max(dark, clamp(max(col.r, max(col.g, col.b)), 0., 1.));
  gl_FragColor = vec4(col * step(.001, a), a);
}`;
