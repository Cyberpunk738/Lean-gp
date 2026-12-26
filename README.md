# LEAN GP — Alder Park v0.9.0

Third development milestone for an original fictional desktop-browser motorcycle simcade. This is a playable simcade race prototype, not a finished commercial racing game. The project includes adapted CC BY 4.0 motorcycle and rigged rider assets (see ASSETS.md). The former diagnostic geometry is retained as a loading fallback. The project is independent of MotoGP and its licensed games.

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
- Four original layouts: acceleration strip, handling oval, skidpad, and the 2.28 km Alder Park Circuit.
- Practice, time trial with local record, and quick race with seven AI riders, three difficulty levels, countdown, lap checkpoints, race standings, penalties and finish results.
- Approximate soft collision response; optional synthesized RPM-driven engine and wind audio. Diagnostic asphalt, grass and gravel textures and painted kerbs.
- Live speed, RPM, gear, lean, longitudinal/lateral G, grip demand, front load, distance and acceleration/braking times. 0–100 time measures from the first throttle input after a reset. 100–0 measurement starts when braking crosses 100 km/h and ends at a near stop.
- Pause on lost focus with resume; reset and course selection. Render quality selector with local persistence, audio mute, simplified opponent geometry.
- Physics tests include a 15-minute simulated input stress test, not a real-time browser endurance run.

## Architectural boundaries
- `src/physics.js`: pure simulation; no rendering or DOM.
- `src/course.js`: layout definitions and surface queries.
- `src/render.js`: visual representation and cameras.
- `src/main.js`: input, fixed step, HUD and session state.
- `tests/physics.test.js`: numerical regression tests.

## Milestone status
- V0.1: tested physics laboratory.
- V0.2: quick race, lap tracking, AI, circuit, basic audio and UI.
- Pending: licensed production models and rig, recorded V4-like sound, PBR textures, multi-body suspension/crash solver, detailed scenery, replay and championship, real GPU/gamepad performance testing.

## Model limitations
This is a planar assisted controller: no true countersteering dynamics, independent tyre slip angles, suspension simulation, rigid-body collisions/crashes, wheelies, elevation, recorded engine audio or actual skeletal animation. Traction saturation clamps acceleration rather than simulating a full slide. Load transfer is an estimate. The scene uses WebGL via Babylon.js, not Havok; evaluate Havok for contact and collision in the next milestone. No AAA visual quality is claimed. The engine and model parameters are provisional tuning decisions.

## Asset acquisition status
Sketchfab download API required authentication for the target GP bike. The motorcycle download requires authentication; the texture host denied file downloads. No downloaded production meshes are included; no permission to redistribute third-party logos is assumed. See ASSETS.md for the validation queue. No hosting service is configured yet.

## v0.3 asset milestone
- Detailed prototype motorcycle and skinned rider in player and AI sessions (optimized baked opponent models), with separate rotating axles and fictional paint.
- Authored fitted riding pose; v0.4 adds dynamic pose blending.
- Bundled compressed GLB models, no external asset requests at runtime. Modern desktop Chromium/Firefox with WebGL2 and DecompressionStream required.
- Both source notices and conversion script are retained. See ASSETS.md for attribution and remaining asset work.

## v0.4 rider dynamics
Nine authored skinned poses form a 3x3 lean/stance lattice. Runtime quaternion interpolation blends lateral hang-off, tuck and braking posture using the physics state, rather than replaying an animation loop. IK contact targets are fixed in authored poses; interpolation is approximate, not runtime full-body IK. Front wheel steering and small load-dependent chassis pitch are visual approximations. The physics model now integrates bounded, damped roll velocity while retaining its planar force model. AI riders use a baked pose for performance.

## v0.5 circuit atmosphere
Original procedural asphalt and gravel detail/normal maps, daylight sky, batched runoff safety structures, pit buildings, grandstand, braking boards, and thin-instanced tree scenery. Real racing layouts use edge/grid markings instead of a dashed road centerline. Scenery is visual only; no barrier collision model or terrain elevation is claimed. Performance mode disables normal maps, procedural sky and shadows.

## v0.6 race audio
Player engine follows RPM, load and gear-change torque cut; nearby AI voices use distance, stereo position and relative-motion Doppler. Wind, surface rumble and tyre scrub respond to speed/traction. A CC0 recorded sportsbike flyby plays on eligible closing passes. The player remains synthesised, not a recorded prototype V4. Audio starts only after the session button (browser autoplay policy), and fades on pause/mute.

## v0.7 race weekend
Session setup previews circuit geometry, its measured route length and personal best. Choose 3, 5 or 7 laps and AI difficulty; the race HUD is streamlined with optional telemetry (T). Performance mode uses fixed lower render resolution; Balanced adjusts resolution gradually to observed FPS. Distant vehicles are culled visually, standings DOM updates only on changes, and fixed-step simulation catches up through 250 ms of elapsed time before dropping excess backlog. GPU performance must still be profiled on physical hardware; software-rendered headless tests are functional checks, not a target-FPS benchmark. No deployed public game URL yet.

## v0.8 motorcycle handling
Independent front/rear friction ellipses, dynamic normal load prediction with load sensitivity, rear-only drive, distinct brake demand, engine braking, anti-wheelie drive cap, steering transient, simulated TC/ABS force limits, and damped suspension travel proxies. Sustained unsupported lean initiates a simplified low-side slide; press R to recover (race reset penalty applies). This is a calibrated fixed-step simcade approximation, not a measured tyre or full multibody solver.

## v0.9 Alder Park
The flagship original 2.28 km circuit now has 23 metres of elevation variation, graded crests and descents, up to approximately 3.8° banking, painted paved runoff, a pit lane and garage block, grid markings, rubber trace, revised safety structures and a graded landscape. Road collision/handling share the same sampled track profile and surface bands (grade, bank and different grip on paved runoff). Crossing the Alder barrier corridor causes a simplified speed-dissipating low-side or stop, rather than allowing unrestricted passage. Camera uses road grade and onboard lean. Lap records are deliberately separated from older physics/layout versions.
The road uses bundled CC0 scanned diffuse/normal/packed PBR maps and an outdoor prefiltered environment map in balanced/quality. Performance uses diffuse-only scanned maps and disables image-based lighting, sky and shadows. This is not a full multibody motorcycle simulator, deformable crash model, or exact real-world circuit. Pit lane is visual, not a tactical pit-stop mode.

## v0.10 suspension and rider contact
Effective front/rear spring-damper wheel rates now integrate at 120 Hz using predicted load, mechanical travel stops and elevation curvature. Crest/valley load modifies the available tyre force; no airborne or articulated suspension solver is claimed. Rendered axle positions follow measured travel; the chassis fits front/rear rounded-tyre support envelopes sampled from the existing model, so lean and brake dive no longer use a fixed ground pivot. Runtime two-link IK restores the authored neutral wrist/ankle contact targets after pose interpolation (wrist targets rotate with steering); the upright braking envelope is reduced to keep natural reach. This is not a full rigid-body bike, fork linkage or ragdoll. Clearcoat paint/helmet/visor and subtle leather sheen improve material response. Live telemetry shows actual simulated travel and vertical load.

## v0.11 visual circuit pass
Alder Park now uses three compact transparent broadleaf tree impostors rendered from a licensed photorealistic source LOD, a denser irregular woodland belt, individual tyre-wall stacks, alpha-tested catch fencing, rolling distant hills, and a real photographed panoramic midday sky with matching prefiltered environment lighting. Performance mode keeps the inexpensive photo sky and foliage, disables catch-fence detail and dynamic shadows. Contact occlusion follows motorcycle tyres on the graded road even without dynamic shadows. Trees are billboard geometry, not full 3D tree meshes; buildings and terrain remain original generated geometry. See ASSETS.md and public/assets/scenery/manifest.json for provenance.

## v0.12 race handling and condition
Tyre temperature, wear and fuel mass are persistent per rider during a session (race recovery preserves condition). Warmed slicks start at 80°C, operating range and wear affect each contact's friction envelope, controlled slip heats/wears tyres, and the estimated 17 kg fuel load falls with power usage. Tyre lateral demand has a short relaxation response; rider hang-off adds a small combined centre-of-mass angle before the chassis reaches target lean. These are calibrated synthetic models, not measured tyre/fuel manufacturer data. HUD reports front/rear tyre temperature and remaining life and fuel kg. AI overtaking selects available lanes only on sufficiently long straights and smoothly moves toward that lane; full race regression remains mandatory. Quality mode renders one nearby opponent with the same articulated rider pose and contact correction, while other opponents remain baked LOD; Balanced permits a detailed nearest opponent only with measured frame-rate headroom. No tactical pit service, fuel stops, full tyre carcass model, or airborne dynamics are claimed.

The v0.12 opponent export explicitly excludes Blender's non-skinned importer helper meshes; a geometry bounds regression rejects rider mesh primitives that intersect the road or extend beyond the intended motorcycle envelope.

## v0.13 qualifying weekend and standard gamepad

Select **Qualifying + race**, a closed circuit, AI difficulty and the race distance. Complete one out-lap and two flying laps; the best valid flying lap sets the starting grid. The qualifying classification lists all eight riders; an invalid or absent time goes behind timed riders. The seven AI benchmark times are precomputed using the actual solo game physics/controller, not hand-picked. Re-run `node tools/measure-qualifying.mjs` after changing the physics. A fresh race grid starts with fresh tyres and fuel; qualifying penalties do not carry over.

Standard gamepad controls: left stick lean (13% rescaled deadzone), RT throttle, LT front brake, A rear brake, LB/RB manual gear down/up, Y camera, B recovery, View/Select transmission toggle and Start pause/resume. A disconnection or change of active controller pauses the running session. Keyboard controls are unchanged. Standard mapping is required; physical-controller validation is still pending.

Current roadmap: full mechanical suspension and rider/bike collision, more authentic layered engine recordings, additional race presentation/replay, championship progression and actual desktop GPU/controller profiling. The current rider, closed circuits and dynamic condition model remain simcade approximations rather than a validated motorcycle dynamics simulator.

## v0.13.1 crash recovery and laptop HUD
A fallen player bike automatically rejoins the nearby asphalt after stopping for two seconds. R or the Recover button can also recover immediately. It preserves fuel, tyre condition and distance, resets gear and lean, and rejoins near an edge in the direction of the circuit; occupied rejoin locations are avoided. Race recovery invalidates the current lap and retains the existing three-second penalty. The live circuit map stays visible at short desktop viewport heights in practice and race modes. This is a safe gameplay respawn, not a physical rider remount animation.

## v0.14 realism pass
The player now has a simulation-time, 4.2-second procedural remount using four additional authored skeletal pose samples on the existing licensed rider rig. Once the slide stops, the rider gets up, lifts the motorcycle, swings a leg over and settles onto the saddle. Manual R/Recover requests this sequence without bypassing it. The bike cannot accelerate until it is complete and there is a clear rejoin; race penalties, progress and consumables are retained. The camera switches temporarily to a wider recovery view. This is an authored approximation (not motion capture, ragdoll or a physical lifting simulation); movement can still clip obstacles and the final safe track rejoin can reposition the bike.

Handling: bounded brake-induced stand-up tendency, speed-dependent roll response, independently estimated front/rear slip angles, revised rider body anticipation and braking/tuck blending. AI qualifying times regenerated for the new physics. Alder scenery: cooler asphalt tint, terrain colour variation, rubber deposits and detailed pit glazing and brake-board supports. Recovery stance uses a small boot-ground alignment correction and contact shadow. Further work: full wheel/tyre slip dynamics, articulated wheel and crash physics, authentic rider motion capture, real GPU profiling and improved circuit asset detail.

## v0.15: crash, sound and CPU realism
- High-side detection now requires substantial sustained rear-tyre overload while leaned over and a rapid return to grip. Distinct low-side, high-side and impact visual states give the rider a bounded separation trajectory and the bike a damped slide rotation. The player still waits for the slide/airborne phase before starting the existing remount. This remains a reduced physics model with authored animation, not multibody collision or ragdoll dynamics. AI distant models are baked and still recover more simply.
- The player engine is now mixed from on/off-throttle exhaust, intake, mechanical harmonics and gear whine, wind and road noise, tyre scrub, overrun and crash scrape; shift/impact transients are synthesized. The existing CC0 opponent flyby recording remains. These are procedural sounds, not calibrated multi-RPM engine recordings.
- Spatially indexed nearest-track lookups preserve exact segment selection and fall back to exhaustive search when the result is outside the guaranteed radius. The test compares 14,000 points across four layouts; `node tools/benchmark-track.mjs` benchmarks 100,000 near-track queries. One development run measured 339.76 ms exhaustive vs 37.82 ms indexed (8.98x for lookup only, not FPS). Distant/finished opponents skip redundant rendered transform updates. Audio parameters update at 30 Hz.
The same script also measures an eight-rider 35-second deterministic race simulation, with an exact final-state equality check. A development run excluding rendering measured 1185 ms exhaustive vs 363 ms indexed (3.27x for that CPU simulation; not a laptop or GPU benchmark).

## v0.16: riding experience, camera and HUD
- Keyboard lean uses a speed-dependent progressive ramp (small taps for corrections, sustained presses for full lean); the analogue controller and AI keep direct analogue control. Pause/recovery clears keyboard state.
- Chase camera translates with the bike before smoothing its relative offset, rather than lagging far behind at speed. Revised framing, shorter follow distance and immediate camera-switch FOV; tighter helmet view. The map stays at the lower left, the main instruments are smaller, and short viewports show a compact race position panel instead of covering the map. Fullscreen is optional; Alder Park opens by default, with advanced telemetry off by default there.
- Camera/pose interpolation accepts longer frame intervals; the fixed step reports discarded catch-up time and balanced quality lowers render resolution more quickly at low frame rates. Same-circuit starts reuse static geometry. This is not a measured laptop FPS guarantee.
- The corridor boundary reserves space for a fallen bike and shifts the fall inward on impact. This reduces wall clipping; it is still a conservative corridor approximation, not a mesh collision solver or rigid-body rider simulation.
- Anticipatory lean and a faster tuck/brake pose transition, cooler asphalt tint, adjusted lighting and more audible wind and road-surface noise. Existing free licensed assets remain unchanged. No new race modes.
- Regressions: keyboard tap/full-lean/release, both guardrail sides, and fixed-step overflow. The new production-browser smoke test drives using actual keyboard keys, checks the chase/onboard camera distances, race HUD at three laptop heights, crashes, recovery and resumed throttle.

## v0.17: rider anticipation, circuit details and traffic
- Rider head turns toward the requested lean with bounded, damped look-ahead; the same rig and hand/foot contact solver are retained. The helmet camera has a wider view and downward aim.
- Refined alloy, wheel, tyre and fairing material response; pit-garage fascia numbering, pit-lane divider, tapered braking rubber instead of twin continuous lines, and the licensed foliage impostors on all layouts. Rubber strips are batched. No new third-party assets.
- AI uses relative closing speed, following gap and braking distance to anticipate slower traffic instead of waiting until a short fixed distance. Solo qualifying behavior and player physics remain unchanged.
- Live simulation can catch up through half-second render frames while preserving 120 Hz physics steps and recording discarded time if frames are slower still. This avoids some slow-motion behavior on low frame rates; it does not replace GPU optimization.
- Regression suite: 68 unit/integration tests and the production-browser actual-input smoke test (both cameras, race HUD at 540/640/768px, crash, remount and post-crash throttle) passed. Browser was software-rendered; physical controller and real GPU performance are not yet validated.

## v0.17.1: onboard camera and crash presentation
- Onboard eye position is anchored near the physical cockpit, with a small contribution from the rider head pose and a gaze angle into corners. Only the player's helmet/face mesh is hidden in onboard view to avoid near-plane clipping; the chase and recovery views restore it.
- The fallen rider begins farther from the motorcycle and moves toward the bars before lifting; the crash corridor reserves additional clearance. This is still an authored recovery rather than independent rigid-body collision.
- Corrected pit fascia orientation. Added fullscreen and audio decode/mute checks to the actual-input browser regression, plus a fallen-rider separation regression.

## v0.18: independent rider slide and contact details
- An ejected rider now has a separate planar position and velocity; braking friction varies across asphalt, grass and gravel. The crash corridor contains both bodies, and the camera frames their separation. Recovery begins only once both have stopped, with a distance-sensitive approach to the bike before the existing lift/remount poses.
- A reach-limited left-foot support pose blends in at low speed and retracts once underway, using the existing contact solver. This is procedural animation, not a balance controller.
- Off-road rear-wheel dust is speed/surface dependent and capped by the graphics preset. Original trackside marshal shelters add detail outside the barrier. Existing licensed models and sounds remain unchanged.
- New deterministic regressions cover rider separation and stopping, guardrail containment, recovery approach, foot support and dust emission. These are simcade approximations, not ragdoll dynamics or a physically simulated walk/lift. No new game modes.

## v0.18.1: faster crash recovery
- Automatic player recovery begins after the rider and motorcycle settle (0.25 seconds, down from 2). The visible slide is progressively damped after the initial fall, with a three-second simulation-time cap; the rise/approach is bounded at 0.38–0.9 seconds and the remaining animation plays at twice its previous rate.
- Press R or click Recover at any point during a crash to request a quicker slide stop and faster remount. All four existing recovery phases remain; no new racing modes.
- The controller is deliberately a simcade recovery assist, not measured impact physics. The approach is a compressed pose blend, not a physically accurate walk. Rejoining still waits for a safe asphalt slot and preserves fuel, tyre condition, odometer and race penalty rules.
- Deterministic tests exercise all three crash types, both sides, speeds from 3 to 85 m/s, quick recovery requests, safe Alder re-entry, and completed recovery waiting for a clear slot. In uninterrupted simulation, these scenarios finish automatically within six seconds (excluding occupied rejoin).

## v0.19: low-speed handling, rider support and kerbs
- At walking speed, target lean is derived from steering curvature and lateral acceleration. Steering lock decreases with speed and a smooth transition to the existing racing-lean model completes at 11 m/s. This is a simcade balance controller, not a full motorcycle steering-torque simulation. Solo qualifying times were regenerated with the changed physics.
- The rider chooses the support foot based on lean/steer direction, with hysteresis and continuous blending between sides; the existing reach-limited limb solver remains. Front and rear visual axle spin now correspond to their separately measured upright tyre radii; the nominal tyre radius in the engine calculation remains unchanged.
- Bevelled red/white circuit kerbs conform to the track elevation in two batched meshes. They are visual geometry only, not new raised collision surfaces. Faster v0.18.1 crash recovery is retained. No new modes or third-party assets.

## v0.20: cockpit, paint and daylight presentation
- Live original LCD art is fitted to the existing tilted instrument bezel as a small emissive inset mesh. It shows speed, gear, RPM, shift warning, traction control and ABS; uploads are limited to roughly 12 Hz while onboard and skipped if the displayed data has not changed.
- Original red, graphite and pearl side-panel graphics use a runtime planar UV projection on the existing player fairing. No source branding is restored and no new third-party assets are introduced. The licensed source model and rig remain unchanged on disk.
- Onboard camera reframed farther forward and downward to show more of the motorcycle while keeping the horizon. The rider begins a deeper tuck earlier under acceleration and returns from it more quickly under braking; this still uses the authored pose lattice and reach-limited IK.
- Warmer sun, cooler sky fill, moderate daylight contrast and slightly increased distance haze. Nearby AI motorcycles get inexpensive contact shadow planes on all presets. The same render presets and existing fast recovery remain intact.
- This is an incremental material/camera pass, not a new high-resolution scanned bike or motion-capture rider. No new racing modes.
