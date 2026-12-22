# Asset candidate register

The following are public listing candidates from pre-production. No third-party model, texture or audio is distributed in v0.2. Verify actual downloaded files and rights before production use.

| Asset | Candidate | Published license | State |
|---|---|---|---|
| Player GP motorcycle | https://sketchfab.com/3d-models/supergp-v1-7470a25431404034ab7521135eada178 | CC BY | 53.9k triangles; auth required; provenance, logos, geometry, rig, textures pending |
| Bike fallback | https://sketchfab.com/3d-models/superbike-v11-free-download-82b69feb0d314d2f8d4dfab29046a58f | CC BY | 93.6k triangles; import pending |
| Rider | https://sketchfab.com/3d-models/rider-7c5da195bf6a4323a37390b299efba0c | CC BY | 14.5k triangles; appearance, skeletal rig, fit pending |
| Rig fallback | https://sketchfab.com/3d-models/man-rigged-19b2316028234cb68c1f0bf7b956a35f | CC BY | generic human; needs original protective gear |
| Asphalt | https://polyhaven.com/a/asphalt_floor | CC0 | select 2K maps; download pending |
| Gravel | https://polyhaven.com/a/gravelly_sand | CC0 | download pending |
| Grass | https://polyhaven.com/a/leafy_grass | CC0 | download pending |
| Lighting | https://polyhaven.com/a/hochsal_field | CC0 | download pending |
| Engine | https://freesound.org/people/bodhistone/sounds/855305/ | CC0 | R6 inline-four, not V4; sample selection and audition pending |

For each acquired asset record title, author, source link, license version, original file hash, download date and edits. Strip all third-party marks from original fictional team's bodywork. Do not use ripped commercial game assets. CC BY attribution must be retained and changes indicated. Source and optimized exports must maintain provenance.

## v0.2 acquisition check
The Sketchfab download endpoint returned authentication required. Poly Haven listed the textures but file acquisition returned HTTP 403. No restricted assets are included; the renderer uses explicitly provisional deterministic procedural materials and synthetic audio.

## v0.3 model integration — 2026-12-21
Both Sketchfab archives were supplied by the project owner. Their included license notices explicitly state CC BY 4.0, attribution required, commercial use allowed.

- **SuperGP v1** by [SuperBiker](https://sketchfab.com/SuperBiker), [original model](https://sketchfab.com/3d-models/supergp-v1-7470a25431404034ab7521135eada178), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Archive SHA-256: `765111a615e0568c88861636c20bd43775e2d6ceb0bd81ef2ded50035b6d0f27`. Changes: stripped original textures and marks, original fictional paint and PBR materials, meter-scale axes, separated front/rear wheel assembly and gzip packaging.
- **Rider** by [PropShop™](https://sketchfab.com/syedabbas0815), [original model](https://sketchfab.com/3d-models/rider-7c5da195bf6a4323a37390b299efba0c), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Archive SHA-256: `84a32fb3caa484c9c8c97be091e2f4eddab97ed758ee0eacd56b187950623fcc`. Changes: removed original branded textures and source animations, recolored materials, retained 92-joint skin, authored a single racing pose and fitted it to the motorcycle, gzip packaging. Source contains Wolf3D and Mixamo-named rig/materials; upstream rights beyond the provided CC BY notice have not been independently verified.

Original downloads are not redistributed; only modified geometry and material exports are included. To rebuild, use Blender 4.x:
```sh
blender -b -P tools/prepare-models.py -- /path/to/extracted/bike /path/to/extracted/rider public/assets/models
for f in public/assets/models/*.glb; do gzip -n -9 -c "$f" > "$f.gz"; rm "$f"; done
```
Opponent LOD: run blender -b -P tools/prepare-opponents.py -- public/assets/models after compression. The combined 15,088-triangle opponent export is approximately 78% lighter than the 68,416-triangle detailed bike and rider; its pose is baked, tires and wheel components stay independent. Circuit PBR textures, real engine samples, rig animation beyond the riding pose, dynamic distance LODs and detailed environmental artwork remain pending.

## v0.4 rider dynamics
The rider export now contains a nine-sample pose lattice authored with arm/leg IK: neutral, left/right hang-off, tuck and braking, and combinations. Source rig retained. Original source animations remain excluded. The AI model retains its baked neutral pose. No new third-party media.

## v0.5 circuit atmosphere
Original generated geometry, textures and shader sky (no additional third-party files). The Poly Haven file API again returned HTTP 403 from the build environment; scanned PBR materials remain unacquired. Original design does not represent a real venue.

## v0.6 sound
- **Sportsbike Flyby**, by [richwise](https://freesound.org/people/richwise/), [source page](https://freesound.org/people/richwise/sounds/361403/), [CC0](https://creativecommons.org/publicdomain/zero/1.0/). Public HQ MP3 preview acquired from the official page on 2026-12-21. Source preview SHA-256: `fe0a9c7b6286119598505e9dfeb86f7f22077135ca27c0417e15212bd4af4f0e`. Trimmed 3.6–9.4s, faded, converted to 44.1 kHz stereo Ogg Vorbis. Export SHA-256: `0ccc3814180459b33b3a7e8ef73842be23cb731b78a3dcc6e17a752b4eca6e3f`. Used as an occasional spatial race pass-by accent, not a continuous player loop.
- Player and nearby opponent engine voices use original procedural uneven-firing engine synthesis. No measured V4 engine bank or authentic engine-specific timbre is claimed. Wind, granular road and tyre scrub are generated signals.

## v0.9 scanned circuit assets
Official 1K JPG diffuse, GL normal and packed ambient-occlusion/roughness/metallic maps acquired from Poly Haven's direct download links on 2026-12-21:
- [Asphalt Floor](https://polyhaven.com/a/asphalt_floor) by eye-candy.xyz, CC0.
- [Gravelly Sand](https://polyhaven.com/a/gravelly_sand) by Dario Barresi, CC0.
- [Leafy Grass](https://polyhaven.com/a/leafy_grass) by Charlotte Baglioni, CC0.

The maps were resized and converted to WebP for browser bandwidth (asphalt diffuse 1024, asphalt normal 768, other maps 512 pixels). The nine maps total under 1 MB. Source URLs and original/export SHA-256 hashes are recorded in public/assets/materials/manifest.json. PBR shading uses the three maps in balanced/quality mode; performance mode uses the scanned colour maps with simpler materials. The original procedural textures remain load fallbacks.
- [Hochsal Field](https://polyhaven.com/a/hochsal_field) by Adrian Kubasa, CC0. Official 1K HDR acquired from Poly Haven, prefiltered to a 128-pixel Babylon environment cubemap using the development-only tools/bake-environment.html utility. The HDR source is not bundled; the compact .env file is used for lighting/reflections in balanced/quality mode. To reproduce, place the original HDR at public/assets/materials/_source.hdr, run npm run dev, visit /tools/bake-environment.html and download the generated .env. Remove the temporary HDR afterward.

## v0.11 photographed surroundings
- [Tree Small 02](https://polyhaven.com/a/tree_small_02) by Rico Cilliers, [CC0](https://creativecommons.org/publicdomain/zero/1.0/). Official 1K Blender source and referenced textures were downloaded from the Poly Haven files API and MD5-checked against the provider. Three 640px orthographic transparent renders of the actual LOD1 mesh were made with Blender Cycles (tools/bake-tree.py), resized to 512px RGBA WebP. They are batched alpha-tested camera-facing impostors, not the original high-poly tree.
- [Kloppenheim 03](https://polyhaven.com/a/kloppenheim_03) by Greg Zaal, CC0. Official tonemapped equirectangular JPG converted to 2048x1024 WebP for sky only; official 1K HDR prefiltered to 128px environment cubemap for matching reflections. The panorama is blended to atmospheric fog at the horizon, rather than mapping the photographed ground onto fictional Alder Park.
- Source and derived SHA-256 hashes are in public/assets/scenery/manifest.json. The original model and HDR sources are not bundled.

## v0.14 recovery animation
The same CC BY 4.0 rider source is re-exported with four additional original recovery samples (crouch, stand, left-leg swing and right-leg swing), authored in Blender and sampled by the game's simulation. The original nine riding samples and skin are retained. No additional external assets are introduced.
