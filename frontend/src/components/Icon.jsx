// openGym icon set — hand-drawn on a 24×24 grid, stroke-based, single weight.
//
// Everything is one <svg> primitive with `currentColor`, so an icon inherits the
// text colour and optical size of whatever it sits in. No emoji anywhere in the
// chrome: emoji render differently on every platform, sit on their own baseline
// and can't take a theme colour, which is what made the old UI feel assembled
// rather than designed.
//
// Conventions, so a new icon never looks foreign next to an old one:
//   · 24×24 viewBox, live area 3…21 — 3px of optical padding all round
//   · strokes only (no fills) except where a shape reads better solid (star.fill)
//   · round caps + round joins, stroke width from --icon-stroke
//   · geometry snapped to .5 so it lands on pixel edges at 24px

const P = {
  camera: <path d="M4 9A2 2 0 0 1 6 7L7.1 7Q8 7 8.54 6.28L8.82 5.9Q9.5 5 10.62 5L13.38 5Q14.5 5 15.18 5.9L15.46 6.28Q16 7 16.9 7L18 7A2 2 0 0 1 20 9L20 17A2 2 0 0 1 18 19L6 19A2 2 0 0 1 4 17L4 9ZM12 10A3 3 0 1 0 12 16A3 3 0 1 0 12 10" />,
  filter: <path d="M4 7h16M7 12h10M10 17h4" />,
  hold: <path d="M5 5h14M5 19h14M8 10h8M8 14h8" />,
  /* ---- navigation ---- */
  house: <path d="M5.96 9.29L10.04 5.71Q12 4 13.96 5.71L18.04 9.29Q20 11 20 13.6L20 18A2 2 0 0 1 18 20L6 20A2 2 0 0 1 4 18L4 13.6Q4 11 5.96 9.29Z" />,
  calendar: <><rect x="4" y="5" width="16" height="15" rx="4" /><path d="M8 3L8 7M16 3L16 7M4 11L20 11" /></>,
  chart: <path d="M6 20v-6M12 20V5M18 20v-9" />,
  magnifier: <><circle cx="11" cy="11" r="6.5" /><path d="M16 16L20 20" /></>,
  gear: <><path d="M4 8L13 8M19 8L20 8M4 16L5 16M11 16L20 16" /><circle cx="16" cy="8" r="2.8" /><circle cx="8" cy="16" r="2.8" /></>,

  /* ---- training ---- */
  dumbbell: <path d="M7 8L7 16M17 8L17 16M3.5 10L3.5 14M20.5 10L20.5 14M7 12L17 12" />,
  barbell: <path d="M2.9 12L21.1 12M7.4 7.4L7.4 16.6M9.8 9.3L9.8 14.7M16.6 7.4L16.6 16.6M14.2 9.3L14.2 14.7" />,
  figureRun: <><circle cx="14.2" cy="4.9" r="1.9" /><path d="M13.4 9.1L11.03 10.54Q9.6 11.4 10.36 12.88L10.54 13.21Q11.3 14.7 10.62 16.23L8.9 20.1M13.4 9.1L15.24 9.91Q16.8 10.6 17.45 12.17L18.2 14M11.3 14.7L13.94 15.25Q15.6 15.6 16.14 17.21L17.1 20.1M9.6 11.4L6 10.2" /></>,
  figureStrength: <><circle cx="12" cy="5.2" r="2" /><path d="M12 8.4L12 14M12 14L9.2 20.5M12 14L14.8 20.5M8 10.6L16 10.6M5.4 9.1L5.4 12.1M18.6 9.1L18.6 12.1" /></>,
  scale: <><rect x="3.4" y="4.4" width="17.2" height="16.2" rx="3.4" /><path d="M8.3 9.2A3.9 3.9 0 0 1 15.7 9.2" /><path d="M12 9.2L12 11.7M8.9 16.2L15.1 16.2" /></>,
  flame: <path d="M11.3 4.1C10.4 6.4 10.3 8.3 10.5 10C10.6 10.9 9.5 11.2 9.1 10.5C8.8 10 8.7 9.6 8.6 9.2C8.4 8.5 7.7 8.4 7.3 9C6.5 10.3 6 11.8 6 14A6 6 0 0 0 18 14C18 9.3 14.5 7.3 12.8 4.2C12.4 3.4 11.6 3.3 11.3 4.1Z" />,
  timer: <><circle cx="12" cy="13.4" r="7.2" /><path d="M12 9.6L12 11.7Q12 13.4 13.7 13.4L14.8 13.4M9.6 3.4L14.4 3.4" /></>,
  clock: <><circle cx="12" cy="12" r="8.2" /><path d="M12 7.4V12l3.1 1.9" /></>,

  /* ---- status / achievement ---- */
  trophy: <path d="M9.7 4L14.3 4Q16 4 16 5.7L16 9A4 4 0 0 1 8 9L8 5.7Q8 4 9.7 4ZM8 6L5 6C5 9 6 10.5 8.5 11M16 6L19 6C19 9 18 10.5 15.5 11M12 13L12 17M8.5 20L15.5 20M12 17L12 20" />,
  medal: <><circle cx="12" cy="14.8" r="5.2" /><circle cx="12" cy="14.8" r="1.9" /><path d="M9.1 9.9L6.4 3.6M14.9 9.9L17.6 3.6" /></>,
  target: <><circle cx="12" cy="12" r="8.2" /><circle cx="12" cy="12" r="4.6" /><circle cx="12" cy="12" r="1.1" /></>,
  star: <path d="M13.1 6.14L13.5 6.96Q14.6 9.2 17.08 9.54L17.92 9.66Q20.4 10 18.61 11.75L17.99 12.35Q16.2 14.1 16.62 16.56L16.78 17.44Q17.2 19.9 14.98 18.75L14.22 18.35Q12 17.2 9.78 18.35L9.02 18.75Q6.8 19.9 7.22 17.44L7.38 16.56Q7.8 14.1 6.01 12.35L5.39 11.75Q3.6 10 6.08 9.66L6.92 9.54Q9.4 9.2 10.5 6.96L10.9 6.14Q12 3.9 13.1 6.14Z" />,
  starFill: <path d="M13.1 6.14L13.5 6.96Q14.6 9.2 17.08 9.54L17.92 9.66Q20.4 10 18.61 11.75L17.99 12.35Q16.2 14.1 16.62 16.56L16.78 17.44Q17.2 19.9 14.98 18.75L14.22 18.35Q12 17.2 9.78 18.35L9.02 18.75Q6.8 19.9 7.22 17.44L7.38 16.56Q7.8 14.1 6.01 12.35L5.39 11.75Q3.6 10 6.08 9.66L6.92 9.54Q9.4 9.2 10.5 6.96L10.9 6.14Q12 3.9 13.1 6.14Z" fill="currentColor" stroke="none" />,
  crown: <path d="M4.27 16.22L3.33 9.38Q3 7 4.95 8.4L6.05 9.2Q8 10.6 9.3 8.58L10.7 6.42Q12 4.4 13.3 6.42L14.7 8.58Q16 10.6 17.95 9.2L19.05 8.4Q21 7 20.67 9.38L19.73 16.22Q19.4 18.6 17 18.6L7 18.6Q4.6 18.6 4.27 16.22Z" />,
  bolt: <path d="M11.82 5.47L7.02 11.74Q5.6 13.6 7.94 13.6L8.46 13.6Q10.8 13.6 10.73 15.94L10.67 18Q10.6 20.6 12.18 18.53L16.98 12.26Q18.4 10.4 16.06 10.4L15.54 10.4Q13.2 10.4 13.27 8.06L13.33 6Q13.4 3.4 11.82 5.47Z" />,
  shield: <path d="M9.56 4.51L7.32 5.34Q5 6.2 5 8.68L5 11.7C5 15.7 7.9 19.2 12 20.4C16.1 19.2 19 15.7 19 11.7L19 8.68Q19 6.2 16.68 5.34L14.44 4.51Q12 3.6 9.56 4.51Z" />,
  warn: <path d="M12 9.3L12 13M12 16.3L12 16.4M9.7 5.1L3.7 15.6A2.65 2.65 0 0 0 6 19.6L18 19.6A2.65 2.65 0 0 0 20.3 15.6L14.3 5.1A2.65 2.65 0 0 0 9.7 5.1Z" />,
  heart: <path d="M12 20C11.6 20 11.2 19.9 11 19.6L4.8 13.6A4.6 4.6 0 0 1 4.8 7A4.4 4.4 0 0 1 11 7L11.55 7.55Q12 8 12.45 7.55L13 7A4.4 4.4 0 0 1 19.2 7A4.6 4.6 0 0 1 19.2 13.6L13 19.6C12.8 19.9 12.4 20 12 20Z" />,
  rocket: <><path d="M13 4.6C15.2 7 16.2 9.7 16.2 12.7L16.2 15.6Q16.2 17.2 14.6 17.2L9.4 17.2Q7.8 17.2 7.8 15.6L7.8 12.7C7.8 9.7 8.8 7 11 4.6Q12 3.5 13 4.6Z" /><circle cx="12" cy="10.3" r="1.8" /><path d="M7.8 14L6.33 15.47Q5.2 16.6 5.2 18.2L5.2 18.8Q5.2 20.4 6.47 19.42L7.8 18.4M16.2 14L17.67 15.47Q18.8 16.6 18.8 18.2L18.8 18.8Q18.8 20.4 17.53 19.42L16.2 18.4" /></>,
  sparkles: <path d="M12.56 5.61L13.24 7.59Q13.8 9.2 15.41 9.76L17.39 10.44Q19 11 17.39 11.56L15.41 12.24Q13.8 12.8 13.24 14.41L12.56 16.39Q12 18 11.44 16.39L10.76 14.41Q10.2 12.8 8.59 12.24L6.61 11.56Q5 11 6.61 10.44L8.59 9.76Q10.2 9.2 10.76 7.59L11.44 5.61Q12 4 12.56 5.61ZM19 17L19 21M17 19L21 19" />,
  lightbulb: <><path d="M9.2 16.4A5.6 5.6 0 1 1 14.8 16.4L14.8 17.39Q14.8 18.2 13.99 18.2L10.01 18.2Q9.2 18.2 9.2 17.39L9.2 16.4Z" /><path d="M10 20.6L14 20.6" /></>,

  /* ---- routine glyphs: what a training day actually is ---- */
  // Named after the split or the kit, because that's how people name routines
  // ("Push Day", "Leg Day", "Kettlebell") — an award icon says nothing about it.
  arm: <><circle cx="7" cy="5.8" r="1.9" /><path d="M7 8.8L7 13.4L5.8 19.6M7 11.4L11.4 13.3" /><rect x="12.2" y="10.8" width="2.3" height="5" rx=".9" /><rect x="15.9" y="10.8" width="2.3" height="5" rx=".9" /><path d="M14.5 13.3L15.9 13.3" /></>,
  // Six-pack, not a grid: the centre seam runs down the gap between the crease
  // pairs and every crease stops short of the outline, so no stroke crosses another
  // (the old version drew full-width lines through a centre line — a see-through #).
  abs: <><path d="M9.5 4.4L14.5 4.4Q16.2 4.4 16.2 6.1L16.2 14.8A4.2 4.2 0 0 1 7.8 14.8L7.8 6.1Q7.8 4.4 9.5 4.4Z" /><path d="M12 6.2L12 15.2M9 8.9L11.2 8.9M12.8 8.9L15 8.9M9 11.6L11.2 11.6M12.8 11.6L15 11.6M9.3 14.2L11.2 14.2M12.9 14.2L14.8 14.2" /></>,
  legs: <><path d="M8.4 4.2L15.6 4.2" /><path d="M9.9 4.2L9.9 9.1L9.08 11.87Q8.6 13.5 8.84 15.18L9.5 19.8M14.1 4.2L14.1 9.1L14.92 11.87Q15.4 13.5 15.16 15.18L14.5 19.8" /><path d="M7.7 19.8L10.3 19.8M13.7 19.8L16.3 19.8" /></>,
  // Head lifted clear of the arm-V apex (was cy 10.5, right where the arm strokes
  // meet) so the body no longer reads as tangled lines behind a transparent head.
  pullup: <><path d="M3.6 5.1L20.4 5.1M8.5 5.5L8.5 7.8M15.5 5.5L15.5 7.8" /><circle cx="12" cy="9.6" r="1.8" /><path d="M8.5 7.8L11.03 11.41Q12 12.8 12.97 11.41L15.5 7.8M12 13.3L12 17.2M12 17.2L9.9 20.4M12 17.2L14.1 20.4" /></>,
  kettlebell: <><path d="M9.5 11L9.5 9.6A2.5 2.5 0 0 1 14.5 9.6L14.5 11" /><path d="M14.9 11.8C17.1 13.3 18.5 15.7 18.5 18.2A1.6 1.6 0 0 1 16.9 19.8L7.1 19.8A1.6 1.6 0 0 1 5.5 18.2C5.5 15.7 6.9 13.3 9.1 11.8L14.9 11.8Z" /></>,
  plate: <><circle cx="12" cy="12" r="8.2" /><circle cx="12" cy="12" r="2.7" /></>,
  machine: <><path d="M12 3.6L12 6.7" /><rect x="6.6" y="6.7" width="10.8" height="12.9" rx="1.9" /><path d="M9 10.1L15 10.1M9 13.2L15 13.2M9 16.3L15 16.3" /></>,
  bike: <><circle cx="6.2" cy="16.2" r="3.5" /><circle cx="17.8" cy="16.2" r="3.5" /><path d="M6.2 16.2L9.65 10.27Q10.5 8.8 12.2 8.8L13.7 8.8Q15.4 8.8 15.92 10.42L17.8 16.2M9.3 8.8L13.8 8.8M13.8 8.8L11.2 16.2" /></>,
  swim: <><circle cx="8.8" cy="8.2" r="1.8" /><path d="M10.9 10L13.97 8.53Q15.5 7.8 16.68 9.02L18.8 11.2" /><path d="M3.5 15.6C5.1 14.3 6.6 14.3 8.2 15.6S11.3 16.9 12.9 15.6S16 14.3 17.6 15.6C18.5 16.3 19.3 16.5 20.2 16.1" /></>,
  boxing: <><path d="M7.6 8.6A4.6 4.6 0 0 1 12.2 4L13.8 4A5.4 5.4 0 0 1 19.2 9.4L19.2 11.8A3 3 0 0 1 16.2 14.8L9.3 14.8Q7.6 14.8 7.6 13.1L7.6 8.6Z" /><path d="M7.6 14.8L7.6 17.1A2.6 2.6 0 0 0 10.2 19.7L15.4 19.7A2.6 2.6 0 0 0 18 17.1L18 14.8" /><path d="M7.6 9.8L6.3 9.8A1.8 1.8 0 0 0 6.3 13.4L7.6 13.4" /></>,
  stretch: <><circle cx="14.4" cy="5.4" r="1.9" /><path d="M14.4 8.2C11.4 9.6 9.4 12.2 8.6 15.6" /><path d="M8.6 15.6L6.2 20M8.6 15.6L13.2 20" /><path d="M12.6 9.6L18 12" /></>,

  /* ---- actions ---- */
  plus: <path d="M12 5.2v13.6M5.2 12h13.6" />,
  minus: <path d="M5.2 12h13.6" />,
  check: <path d="M5 12.5L7.8 15.3Q9.5 17 11.2 15.3L19 7.5" />,
  checkCircle: <><circle cx="12" cy="12" r="8.2" /><path d="M8.2 12.2L9.7 13.7Q10.9 14.9 12.07 13.66L16 9.5" /></>,
  more: <><circle cx="5.5" cy="12" r="1.3" /><circle cx="12" cy="12" r="1.3" /><circle cx="18.5" cy="12" r="1.3" /></>,
  xmark: <path d="M6.2 6.2 17.8 17.8M17.8 6.2 6.2 17.8" />,
  pencil: <><path d="M17.1 3.9A2.1 2.1 0 0 1 20.1 6.9L11.47 15.53Q10.2 16.8 8.45 17.24L7.95 17.36Q6.2 17.8 6.64 16.05L6.76 15.55Q7.2 13.8 8.47 12.53L17.1 3.9Z" /><path d="M15.1 5.9L18.1 8.9" /></>,
  trash: <path d="M4.8 7L19.2 7M9 7L9 6.4Q9 4 11.4 4L12.6 4Q15 4 15 6.4L15 7M6.6 7L7.32 17.41Q7.5 20 10.1 20L13.9 20Q16.5 20 16.68 17.41L17.4 7" />,
  link: <path d="M10 14A4 4 0 0 0 16 14.4L18.5 11.9A4 4 0 0 0 12.8 6.2L11.5 7.5M14 10A4 4 0 0 0 8 9.6L5.5 12.1A4 4 0 0 0 11.2 17.8L12.5 16.5" />,
  play: <path d="M10.1 6.32L16.3 10.28Q19 12 16.3 13.72L10.1 17.68Q7.4 19.4 7.4 16.2L7.4 7.8Q7.4 4.6 10.1 6.32Z" />,
  pause: <path d="M9.4 5.8L9.4 18.2M14.6 5.8L14.6 18.2" />,
  reset: <><path d="M4.4 12A7.6 7.6 0 1 0 6.7 6.6" /><path d="M4 4.4L4 7.1Q4 8.8 5.7 8.8L8.4 8.8" /></>,
  bell: <><path d="M6.6 10.4A5.4 5.4 0 0 1 17.4 10.4C17.4 14.4 18.8 16 18.8 16L5.2 16S6.6 14.4 6.6 10.4Z" /><path d="M10.1 19.2A2.1 2.1 0 0 0 13.9 19.2" /></>,
  bellSlash: <><path d="M8.1 6.6A5.4 5.4 0 0 1 17.4 10.4C17.4 14.4 18.8 16 18.8 16L9.4 16M6.6 16L5.2 16S6.6 14.4 6.6 10.4L6.6 9.8" /><path d="M10.1 19.2A2.1 2.1 0 0 0 13.9 19.2M4 3.6L20 20.4" /></>,
  chevronRight: <path d="M9.6 5.6L14.62 10.47Q16.2 12 14.62 13.53L9.6 18.4" />,
  chevronLeft: <path d="M14.4 5.6L9.38 10.47Q7.8 12 9.38 13.53L14.4 18.4" />,
  chevronDown: <path d="M5.6 9.4L10.42 14.07Q12 15.6 13.58 14.07L18.4 9.4" />,
  chevronUp: <path d="M5.6 14.6L10.42 9.93Q12 8.4 13.58 9.93L18.4 14.6" />,
  arrowUp: <path d="M12 19.6L12 5.2M6.2 10.6L10.84 5.64Q12 4.4 13.16 5.64L17.8 10.6" />,
  arrowDown: <path d="M12 4.4L12 18.8M6.2 13.4L10.84 18.36Q12 19.6 13.16 18.36L17.8 13.4" />,
  expand: <path d="M14.4 4.4L17.2 4.4Q19.6 4.4 19.6 6.8L19.6 9.6M9.6 19.6L6.8 19.6Q4.4 19.6 4.4 17.2L4.4 14.4M18.7 5.3L13.8 10.2M5.3 18.7L10.2 13.8" />,
  minimize: <path d="M19.6 9.6L16.8 9.6Q14.4 9.6 14.4 7.2L14.4 4.4M4.4 14.4L7.2 14.4Q9.6 14.4 9.6 16.8L9.6 19.6M15.3 8.7L19.6 4.4M8.7 15.3L4.4 19.6" />,

  /* ---- objects ---- */
  person: <><circle cx="12" cy="8" r="3.8" /><path d="M4.8 20.4A7.2 7.2 0 0 1 19.2 20.4" /></>,
  personCircle: <><circle cx="12" cy="12" r="8.4" /><circle cx="12" cy="10" r="2.9" /><path d="M6.6 18.4A5.8 5.8 0 0 1 17.4 18.4" /></>,
  clipboard: <><rect x="5.4" y="4.8" width="13.2" height="15.8" rx="2.6" /><path d="M9 4.8A1.6 1.6 0 0 1 10.6 3.2L13.4 3.2A1.6 1.6 0 0 1 15 4.8L15 5.57Q15 6.2 14.37 6.2L9.63 6.2Q9 6.2 9 5.57L9 4.8Z" /><path d="M9.2 11.6L14.8 11.6M9.2 15.2L13.2 15.2" /></>,
  list: <path d="M8.4 6.6h11.2M8.4 12h11.2M8.4 17.4h11.2M4.6 6.6h.01M4.6 12h.01M4.6 17.4h.01" />,
  folder: <path d="M3.6 7.4A2 2 0 0 1 5.6 5.4L7.3 5.4Q8.7 5.4 9.59 6.47L9.8 6.72Q10.7 7.8 12.11 7.8L17.4 7.8A2 2 0 0 1 19.4 9.8L19.4 17.6A2 2 0 0 1 17.4 19.6L5.6 19.6A2 2 0 0 1 3.6 17.6L3.6 7.4Z" />,
  globe: <><circle cx="12" cy="12" r="8.2" /><path d="M3.8 12L20.2 12M12 3.8C14.1 6 15.2 8.9 15.2 12S14.1 18 12 20.2C9.9 18 8.8 15.1 8.8 12S9.9 6 12 3.8Z" /></>,
  moon: <path d="M19.4 14.2A7.8 7.8 0 0 1 9.8 4.6A8.2 8.2 0 1 0 19.4 14.2Z" />,
  sun: <><circle cx="12" cy="12" r="4.4" /><path d="M12 3.6L12 5.6M12 18.4L12 20.4M20.4 12L18.4 12M5.6 12L3.6 12M17.94 6.06L16.52 7.48M7.48 16.52L6.06 17.94M17.94 17.94L16.52 16.52M7.48 7.48L6.06 6.06" /></>,
  key: <><circle cx="8.2" cy="15.8" r="3.8" /><path d="M10.9 13.1L18.9 5.1M16.6 7.4L18.6 9.4M14.6 9.4L16.6 11.4" /></>,
  lock: <><rect x="5" y="10.4" width="14" height="10" rx="2.8" /><path d="M8.4 10.4L8.4 7.8A3.6 3.6 0 0 1 15.6 7.8L15.6 10.4" /></>,
  download: <path d="M12 3.8L12 15.2M7.6 11.2L10.8 14.4Q12 15.6 13.2 14.4L16.4 11.2M4.6 19.4L19.4 19.4" />,
  upload: <path d="M12 15L12 4.7M8 8L10.8 5.2Q12 4 13.2 5.2L16 8M5 13L5 18A2 2 0 0 0 7 20L17 20A2 2 0 0 0 19 18L19 13" />,
  wrench: <path d="M15.2 3.9A5 5 0 0 0 10.4 10.5L4.4 16.5A2.1 2.1 0 0 0 7.4 19.5L13.4 13.5A5 5 0 0 0 19.5 7.2L17.52 9.18Q16.6 10.1 15.34 9.79L15.06 9.71Q13.8 9.4 13.49 8.14L13.42 7.86Q13.1 6.6 13.9 5.57L15.2 3.9Z" />,
  // checkered, not a pennant — this marks "finish workout", and a 2×2 grid is
  // what reads as a finish line at 16px
  flag: <path d="M6 21L6 4M6 5L14.99 5Q17 5 16.1 6.8L15.9 7.2Q15 9 15.9 10.8L16.1 11.2Q17 13 14.99 13L6 13" />,
  chartLine: <path d="M3.6 4.4L3.6 16.8A3.4 3.4 0 0 0 7 20.2L20.4 20.2M7.2 15.6L10.03 12.12Q11.1 10.8 12.38 11.92L12.92 12.38Q14.2 13.5 15.25 12.16L19.4 6.9" />,
  palette: <><path d="M12 3.8A8.2 8.2 0 0 0 12 20.2C13.2 20.2 13.8 19.5 13.8 18.6C13.8 18.1 13.6 17.7 13.3 17.4C13 17.1 12.8 16.7 12.8 16.2C12.8 15.3 13.5 14.6 14.4 14.6L16.3 14.6A3.9 3.9 0 0 0 20.2 10.7C20.2 6.9 16.5 3.8 12 3.8Z" /><circle cx="7.6" cy="11.6" r="1" /><circle cx="10.2" cy="7.8" r="1" /><circle cx="14.6" cy="8.2" r="1" /></>,
  dot: <circle cx="12" cy="12" r="4.2" fill="currentColor" stroke="none" />,
  history: <><path d="M4.5 12.2A7.6 7.6 0 1 0 7 6.6" /><path d="M4.1 4.4L4.1 7Q4.1 8.7 5.8 8.7L8.4 8.7" /><path d="M12 8.3L12 10.8Q12 12.5 13.45 13.39L15.1 14.4" /></>,
  signOut: <><path d="M14.2 4.6L7 4.6A1.9 1.9 0 0 0 5.1 6.5L5.1 17.5A1.9 1.9 0 0 0 7 19.4L14.2 19.4" /><path d="M16.8 8.4L19.2 10.8Q20.4 12 19.2 13.2L16.8 15.6M19.6 12L10.2 12" /></>,
  grip: <path d="M6 9h12M6 15h12" />,
  shuffle: <path d="M4 8L16.3 8Q18 8 16.8 6.8L15 5M20 16L7.7 16Q6 16 7.2 17.2L9 19" />,
  info: <><circle cx="12" cy="12" r="8.5" /><path d="M12 11.5V16M12 8v.1" /></>,
}

// A few keys are aliases so call sites can say what they mean.
P.search = P.magnifier
P.settings = P.gear
P.exercises = P.magnifier
P.weight = P.scale
P.streak = P.flame
P.done = P.check

export const ICON_NAMES = Object.keys(P)

/**
 * <Icon name="flame" />           — inherits font-size via `1em` sizing
 * <Icon name="flame" size={28} /> — explicit pixel size
 */
export default function Icon({ name, size, className = '', style, ...rest }) {
  const d = P[name]
  if (!d) return null
  const s = size ? { width: size, height: size } : null
  return (
    <svg
      className={'icn ' + className}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      style={s ? { ...s, ...style } : style}
      {...rest}
    >
      {d}
    </svg>
  )
}
