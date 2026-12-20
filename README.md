# LEAN GP — Proving Ground v0.1

First development milestone for an original fictional desktop-browser motorcycle simcade. This is a physics laboratory, not a complete racing game. No external game assets are included; the visual model is a deliberately simple diagnostic proxy. The project is independent of MotoGP and its licensed games.

## Run the playable build
The Git repository contains source code. Install dependencies and build it first (the downloadable V0.1 ZIP already includes this build). From the project folder run:
```sh
npm ci
npm run build
python -m http.server 8080 --directory dist --bind 127.0.0.1
```
Visit http://127.0.0.1:8080. On Windows you can also double-click `play-windows.cmd` with Python installed. Browser requires WebGL2; an integrated GPU may be slow. No internet is needed for the bundled build. Do not open the HTML with file://; the module loader requires HTTP.

## Development
Node.js 22.12+ recommended.
```sh
npm ci
npm run dev
npm test
npm run build
```

## Validation
The physics suite can be run using `npm test`. The optional Chromium smoke test requires Python Playwright, a Chromium executable, and the built site served on port 8080.

## Controls
W or Up: throttle. S or Down: front brake. A/D or Left/Right: lean. Space: rear brake. Q/E: gear down/up in manual transmission. R: reset. C: change camera. Escape: menu. Standard mapped gamepad: left stick, right trigger throttle, left trigger brake. Real controller testing pending.

## Systems
- Modular fixed-step 120 Hz SI-unit physics: engine torque curve, automatic and manual transmission, aerodynamic drag, rolling resistance, speed-sensitive lean and curvature, combined traction ellipse, surface-dependent traction, approximate weight transfer.
- Babylon.js WebGL rendering, shadows, chase and onboard view, visual wheel spin, rudimentary rider shift.
- Three original test layouts: acceleration strip, handling oval, skidpad.
- Live speed, RPM, gear, lean, longitudinal/lateral G, grip demand, front load, distance and acceleration/braking times. 0–100 time measures from the first throttle input after a reset. 100–0 measurement starts when braking crosses 100 km/h and ends at a near stop.
- Pause on lost focus; reset and course selection.
- Physics tests include a 15-minute simulated input stress test, not a real-time browser endurance run.

## Architectural boundaries
- `src/physics.js`: pure simulation; no rendering or DOM.
- `src/course.js`: layout definitions and surface queries.
- `src/render.js`: visual representation and cameras.
- `src/main.js`: input, fixed step, HUD and session state.
- `tests/physics.test.js`: numerical regression tests.

## Model limitations
This is a planar assisted controller: no true countersteering dynamics, independent tyre slip angles, suspension simulation, collisions/crashes, wheelies, elevation, physical engine audio, AI, timing gates, or actual skeletal animation. Traction saturation clamps acceleration rather than simulating a full slide. Load transfer is an estimate. The scene uses WebGL via Babylon.js, not Havok; evaluate Havok for contact and collision in the next milestone. No AAA visual quality is claimed. The engine and model parameters are provisional tuning decisions.

## Asset acquisition status
Sketchfab download API required authentication for the target GP bike. No downloaded production meshes are included; no permission to redistribute third-party logos is assumed. See ASSETS.md for the validation queue. No hosting service is configured yet.
