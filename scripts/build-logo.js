// Renders the LeftoverChef logo into every app icon / splash / favicon asset.
// Needs @resvg/resvg-js (not a project dependency):
//   npm i --no-save @resvg/resvg-js@2.6.2 && node scripts/build-logo.js assets/images
const fs = require('fs');
const path = require('path');
const { Resvg } = require('@resvg/resvg-js');

const out = process.argv[2];

// The mark, drawn on a 1024 canvas centred on (512, 512).
// A bowl (leftovers) with two leaves sprouting from it (fresh meal, no waste),
// and a small amber "spark" for the AI/finder.
const mark = ({ bowl = '#FFFFFF', leafA = '#FBBF24', leafB = '#A7F3D0', foot = bowl } = {}) => `
  <g>
    <path d="M506 540 C496 410 584 296 744 270 C750 420 662 520 506 540 Z" fill="${leafA}"/>
    <path d="M500 540 C474 438 404 376 288 366 C290 470 374 534 500 540 Z" fill="${leafB}"/>
    <path d="M214 548 H810 A298 298 0 0 1 214 548 Z" fill="${bowl}"/>
    <rect x="196" y="528" width="632" height="44" rx="22" fill="${bowl}"/>
    <path d="M430 820 H594 L606 862 Q608 876 594 876 H430 Q416 876 418 862 Z" fill="${foot}"/>
  </g>`;

const bg = (rounded) => `
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#10B981"/>
      <stop offset="1" stop-color="#065F46"/>
    </linearGradient>
  </defs>
  <rect width="1024" height="1024" ${rounded ? 'rx="232"' : ''} fill="url(#g)"/>`;

const svg = (body, size = 1024) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 1024 1024">${body}</svg>`;

// Scale the mark down around the centre (adaptive icons need a safe zone).
const scaled = (body, s) => `<g transform="translate(512 512) scale(${s}) translate(-512 -512)">${body}</g>`;

function render(name, svgText, width, dir = out) {
  const png = new Resvg(svgText, { fitTo: { mode: 'width', value: width } }).render().asPng();
  fs.writeFileSync(path.join(dir, name), png);
  console.log('wrote', name, width);
}

const markShifted = (opts) => `<g transform="translate(0 -40)">${mark(opts)}</g>`; // optical centring

// iOS / generic app icon: full-bleed square (the OS applies the mask).
render('icon.png', svg(bg(false) + scaled(markShifted(), 0.82)), 1024);
// Android adaptive icon layers (108dp canvas, keep content in the inner ~66%).
render('android-icon-background.png', svg(bg(false)), 1024);
render('android-icon-foreground.png', svg(scaled(markShifted(), 0.58)), 1024);
render('android-icon-monochrome.png', svg(scaled(markShifted({ bowl: '#FFFFFF', leafA: '#FFFFFF', leafB: '#FFFFFF' }), 0.58)), 1024);
// Splash: white/light mark on the emerald splash background colour.
render('splash-icon.png', svg(scaled(markShifted(), 0.9)), 1024);
// Favicon and the in-app brand mark (rounded tile).
render('favicon.png', svg(bg(true) + scaled(markShifted(), 0.82)), 96);
render('logo-mark.png', svg(bg(true) + scaled(markShifted(), 0.82)), 256);

// Source SVG for the design handoff.
fs.writeFileSync(path.join(out, 'logo.svg'), svg(bg(true) + scaled(markShifted(), 0.82)));
console.log('wrote logo.svg');
