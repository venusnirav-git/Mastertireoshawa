# Masters Tire Oshawa — Interactive Enhancement Pass

No data, Firebase, booking, admin or server logic was changed. Everything below is an additive UI/animation layer.

## New files (`src/components/fx/`)
- `AmbientBackground` – Ken Burns storefront, scroll parallax, snow (light) / yellow sparks (dark) that dodge the cursor
- `PageCurtain` – yellow tire-tread wipe between tabs
- `RimStudio` + `RimCanvas` + `rimData` – draggable 3D wheel (three.js, lazy-loaded): 5 spoke designs × 5 finishes
- `PitStopGame` – lug-nut star-pattern speed game, personal best saved, confetti, "Book the real thing" CTA
- `TreadGauge` – animated needle gauge for the tread-depth tool
- `CursorGlow`, `ClickRipple`, `ScrollProgress`, `TiltCard`, `MagneticButton`, `CountUp`/`AnimatedNumber`, `Marquee`, `SplitWords`, `Reveal`, `SlidingTabs`, `RollingTire`, `confetti`

## Changed
- `App.tsx` – animated header, sliding nav underline, theme toggle with circular reveal, FX on/off toggle, mobile drawer, back-to-top + pulsing call button, tread-strip footer
- `HomeShowcase.tsx` – animated hero (live Open/Closed badge on Toronto time), count-up stats, sliding filters, brand marquees, tilt cards, new Rim Studio + Pit Stop sections
- `InventoryCatalog.tsx` – animated filtering, saved hearts, low-stock cue (only when stock ≤ 2), tilt cards
- `VehicleFitmentFinder.tsx` / `BookingSystem.tsx` – staggered spec reveal, confetti on successful booking
- `index.css` – FX layer appended at the bottom (button shine, range sliders, focus glow, keyframes). Respects `prefers-reduced-motion`.
