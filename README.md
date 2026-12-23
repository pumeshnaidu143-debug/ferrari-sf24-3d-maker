# 3D Maker — Car 01: Ferrari SF-24 (2024)

Interactive real-time 3D showroom and automotive CAD editor built with **Three.js `0.188.0`**, **TypeScript**, and **Vite 8**, featuring the **2024 Ferrari SF-24 Formula 1 car (Project 676)** as Car 01 in a reusable multi-car collection.

> **Workspace note:** No existing 3D Maker codebase was connected/present in `/home/antigravity`, so this repository provides the complete modular 3D Maker Showroom & Editor shell engineered to host Car 01 and future independent car assets cleanly.

## Coordinate Convention (Racing Game Integration)

| Axis | Meaning |
| --- | --- |
| **`+Y`** | Up (ground plane `y = 0.000 m`, tires rest flush at `y = 0.000 m`) |
| **`+Z`** | Forward (front wing leading edge at `+2.84 m`) |
| **`+X`** | Driver's Left (port side); `-X` = Driver's Right (starboard side) |
| **Units** | Real-world meters (right-handed) |

## Verified vs. Approximated Dimensions

- **Verified (ferrari.com / FIA 2024 Technical Regulations):**
  - Width: `2.00 m` (outer tire face to outer tire face)
  - Wheel rim: `18 in` (`0.4572 m` diameter), outer tire diameter `0.720 m` (radius `0.360 m`)
  - Tire widths: `0.305 m` front / `0.405 m` rear
  - Suspension: **Push-rod front** / **Pull-rod rear** double wishbone
  - Launch livery: Matte-satin Rosso Scuderia red, white (inner/upper) + yellow (outer/lower) longitudinal stripes, red aero wheel covers with white+yellow double ring, red/black halo split, 4 cooling louver gills, single central swan-neck rear wing pylon
- **Approximated (within FIA 2024 limits where exact Maranello CAD is unpublished):**
  - Length: `~5.54 m`, Wheelbase: `3.58 m`, Roll-hoop height: `0.96 m` (T-cam `~1.03 m`), Floor width: `1.60 m`, Diffuser width: `1.00 m`

## Licensing & Decals Note

To respect brand trademarks and asset licensing rights, commercial third-party sponsor artwork is intentionally **not** copied. Original canvas-generated substitute graphics (`SCUDERIA`, `MARANELLO`, `SF-24`, `HYBRID 066`, `RACING ZERO / SLICK 18`, stylized geometric Italian racing shield, and customizable italic yellow-outlined racing number `#16`) are used to preserve the SF-24 launch car's color balance and visual hierarchy.

## Editable Scene Hierarchy

```text
Ferrari_SF24
├── Body
│   ├── Monocoque (true open cockpit tub, vanity seam, nose-to-cockpit stripes)
│   ├── Nose (tapered rounded-blunt cone, cameras, fasteners, cooling slot)
│   ├── Sidepod_Left / Sidepod_Right (open letterbox inlet, underbite lip, carbon undercut, 4 louvers)
│   └── Engine_Cover (airbox + ears, T-cam, shark fin, blended cannons, exhaust, rain light)
├── Aerodynamics
│   ├── Front_Wing (4-element airfoil wing, tricolor center lip, split Element 2, endplates)
│   ├── Rear_Wing (swan-neck pylon, mainplane, dual beam wing, LED endplates)
│   ├── DRS_Flap (independent hinge pivot + synced front/rear decals)
│   ├── Floor (1.60 m ground-effect deck, swept Venturi fences, edge wings, FIA plank + titanium pucks)
│   └── Diffuser (6-strake rising Venturi expansion tunnel)
├── Cockpit (Halo w/ red/black split, Seat w/ harness, Steering_Wheel w/ LCD, Mirrors)
├── Wheels (Front_Left, Front_Right, Rear_Left, Rear_Right w/ Steer + Spin pivots, red covers, brakes)
├── Suspension (Push-rod front, Pull-rod rear, streamlined wishbones, steering links, driveshafts)
└── Decals (toggled independently; DRS decals parented inside DRS_Flap)
```

Separated wireframe collision boxes/cylinders live under `Physics_Collision_Shapes` (toggleable in the Inspector) and are kept strictly separate from visual render meshes.

## Project Structure

```text
src/
├── assets/cars/
│   ├── types.ts                  # Multi-car asset interface
│   ├── registry.ts               # Car collection registry (Car 01 registered)
│   └── ferrari-sf24/             # Independent SF-24 module
│       ├── VehicleConfig.ts      # Dimensions, attachment points, collisions, palette
│       ├── geometryUtils.ts      # Parametric lofts, airfoils, struts, swept tubes
│       ├── Materials.ts          # PBR Rosso paint, procedural 2x2 carbon, rubber, brakes
│       ├── Bodywork.ts           # Monocoque, nose, underbite sidepods, engine cover
│       ├── FrontWing.ts          # 4-element wing & swept endplates
│       ├── RearWing.ts           # Mainplane, swan-neck pylon, beam wing, DRS flap
│       ├── Floor.ts              # Ground-effect deck, Venturi fences, plank, diffuser
│       ├── Halo.ts               # Dual-tone curved FIA titanium halo
│       ├── Cockpit.ts            # Empty tub, seat, steering wheel LCD, mirrors
│       ├── Wheels.ts             # Lathe 18" slicks, red covers, wheel brows, brakes
│       ├── Suspension.ts         # Push-rod front & pull-rod rear wishbones
│       ├── Decals.ts             # Original substitute canvas graphics & #16/#55 customizer
│       ├── Animations.ts         # DRS, steering, rolling, exploded view
│       └── FerrariSF24.ts        # Assembly, hierarchy, quality tiers, disposal
├── showroom/                     # StudioLighting, ShowroomCamera, Turntable, ShowroomUI
├── editor/                       # PartSelection, CarInspector, MaterialEditor
├── export/CarGLBExporter.ts      # Binary GLB export, animation clips, GLTFLoader reimport check
└── tests/FerrariModel.test.ts    # Structural & rigging verification checks
```

## Controls & Shortcuts

- **Orbit:** Left-drag rotate · Wheel / pinch zoom · Right-drag pan
- **Edit Modes:** `Q` Select · `W` Move · `E` Rotate · `R` Scale · `F` Focus selected part
- **Camera Presets:** Front 3/4, Front, Rear, Left, Right, Top, Rear 3/4, Cockpit, Underfloor, Wheel
- **Turntable:** Play / Pause + adjustable speed (reversible direction)
- **Quality Levels (PC & Android):** `Low`, `Medium` (auto-selected on mobile), `High`, `Ultra`
- **Export:** Click **Export GLB** to download `ferrari_sf24.glb` with embedded PBR materials, textures, hierarchy, wheel/DRS pivots, and animation clips (`DRS_Cycle`, `Wheel_Roll`). A pre-verified copy is also saved at `public/models/ferrari_sf24.glb`.

## Running Locally

```bash
npm install
npm run typecheck
npm run dev       # http://localhost:5173
npm run build     # production bundle -> dist/
```

## Adding Future Cars (Car 02+)

Create a new sibling folder under `src/assets/cars/<car-slug>/` implementing `CarAssetDescriptor` from `src/assets/cars/types.ts` with its own reference research, dimensions, lofted geometry, livery, and wheel rig. Register it in `src/assets/cars/registry.ts` — the Ferrari SF-24 remains untouched.
