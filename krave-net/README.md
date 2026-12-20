# KRAVE NET — Cinematic 3D Website (React + Vite + Three.js)

```bash
npm install --legacy-peer-deps
npm run dev      # open the localhost link, then scroll / gesture
npm run build    # production build
```

## Single-Screen Beat Architecture (Revision 3)
The app uses a single-screen fixed shell (`src/App.jsx`) so **only one WebGL context renders at a time** (Hero pauses and disposes after leaving; Landing initializes lazily when entered and disposes when returning Home). Every forward transition passes through a strict caller-checked `advance(beat, caller)` gate in `src/components/LandingSection.jsx` / `src/input/gestureIntent.js` — allowed callers are `'gesture' | 'queue' | 'pill' | 'nav' | 'skip' | 'debug'`. Nothing ever auto-advances on idle timers.

- **Hero (`/` — one gesture)**: Gesture 1 plays the entire Arc Reactor → burst → logo → hold sequence (`~9.6 s * TIME_SCALE`). A second gesture during playback fast-forwards `2×`, and `SKIP ▸` jumps straight to the settled logo. Gesture 2 hands off to Landing step 0.
- **Stage 1 (`?step=0..5`)**: Sunset portal monument → half-/quarter-resolution clouds → 5 live-forming rounded-glass service cards (`CARD_STYLES` in `src/components/LandingSection.jsx`, styles `01`, `02`, `07`, `08`, `04`). Backward navigation uses a frost-white cut wipe so the character never walks in reverse.
- **Stage 2 (`?step=6..11`)**:
  - `?step=6` — Final walk + Tower approach (`TOWER_START_POS` → `TOWER_FINAL_POS`) → **Light lift** (`3.0 s`) → **Hero silhouette shot** (`0.8 s`) → **Intent** (`1.1 s`) → **Run-up** (`0.9 s`, 3 strides + ledge ripple ring) → **Leap flip** (`1.15 s`, `JUMP_STYLE = 'frontflip'` with `0.35×` slow-mo apex + `+6°` FOV punch) → **Freefall** (`2.4 s`) → **5-stage ram-air parachute deploy** (`2.6 s`: pilot chute, bridle & deployment bag, line stretch, slider drop & canopy unfurl, steady glide). `SKIP ▸` plays the jump cinematic at `3×`.
  - `?step=7` — **ABOUT KRAVE NET** (RIGHT, style `03` Floating Elements — holds until gesture!)
  - `?step=8` — **DEVELOPMENT PROCESS** (LEFT, style `05` Animated Border + 4-step stepper — holds until gesture!)
  - `?step=9` — **OUR EFFICIENCY** (RIGHT, style `10` Orbital Rings — holds until gesture!)
  - `?step=10` — **CONTACT** (LEFT, style `09` Magnetic Buttons + `06` Icon Animation — holds until gesture!)
  - `?step=11` — **REGISTER** (triggered by gesture from Contact): flare & touchdown on the giant floating 3D glass form below → form pitches up to match the centered 2-column HTML `<RegisterForm />` modal.

## Performance Tiers & Debug Flags
- **`?quality=high|medium|low`** — Override auto-detected quality tier (`src/perf/quality.js`). Low/medium disable `backdrop-filter`, SVG `feGaussianBlur`, SVG noise turbulence, shadows (blob fallback), and reflector extra render passes (fake gradient fallback), and render clouds/bloom at reduced resolution.
- **`?perf`** — Live FPS, frame-time, draw-call, triangle, tier, and dynamic resolution scale HUD.
- **`?debugInput`** — Live accepted / queued / ignored scroll gesture overlay.
- **`?fall=0..1`** — Scrub directly into glide stations (`0..0.75`) or landing finale (`>= 0.99`).
- **`?hold=ms`** — Override Hero logo hold duration for quick testing.

## Assets & QA Scripts
- **Optimized character mesh**: `tools/optimize-man.mjs` converts `tools/source-assets/man.fbx` (**52.19 MB**) into `public/models/man.glb` (**1.92 MB**, 96.3% smaller, 9 meshes, 54,935 tris, 53 animation tracks). Run with `node krave-net/tools/optimize-man.mjs`.
- **Total `public/` payload**: **6.15 MB** (`1.92 MB` `man.glb` + `4.23 MB` `sunset.hdr`), down from **56.42 MB**.
- **Strict idle check**: `node krave-net/tools/idle-test.mjs` — waits 45 s with zero input at `?step=7, 8, 9, 10` in parallel, asserts station index unchanged and panel visible, then sends one wheel notch (`100 px`) and verifies exactly one beat advance.
- **Mobile FPS / visual check**: `node krave-net/tools/perf-check.mjs` — measures FPS per beat at `390×844` with CDP `4×` CPU throttling and captures desktop/mobile QA screenshots.

## Database Setup (Supabase)
The registration form (`src/components/RegisterForm.jsx`) writes directly to Supabase via `src/lib/supabase.js` (zero extra npm dependencies; supports both `sb_publishable_...` and legacy `anon` JWT keys):

1. Open your Supabase project → **SQL Editor → New Query**, paste [supabase/schema.sql](supabase/schema.sql), and click **Run**.
2. Copy [.env.example](.env.example) to `krave-net/.env.local` and fill in:
```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_YOUR_KEY_HERE
```
3. Restart `npm run dev` (or rebuild). Submitted enquiries appear privately under **Table Editor → `project_requests`**.

Public visitors (`anon`) can only `INSERT` new rows into the 8 form columns (`status` defaults to `'new'`). Reading, editing, and deleting leads stays locked to the Supabase Dashboard.

## Registration Form Fallback (`VITE_FORM_ENDPOINT`)
If Supabase env vars are not set, `src/components/RegisterForm.jsx` falls back to `import.meta.env.VITE_FORM_ENDPOINT` (e.g. Formspree/Web3Forms). If neither is configured or reachable, submitting safely opens a prefilled WhatsApp link (`https://wa.me/917826092764?text=...`) and exposes a `mailto:kravenet.official@gmail.com` link without losing typed data.

## Key Tunables
- `src/perf/quality.js` — `QUALITY_TIERS`, dynamic resolution scaler bounds (`0.7..1.0`).
- `src/input/gestureIntent.js` — `TIME_SCALE`, `BEATS`, `BEAT_DURATIONS`, `assertAdvanceCaller`, gesture thresholds & decay constants.
- `src/three/portalScene.js` — `USE_TOWER_JUMP`, `JUMP_STYLE` (`'frontflip' | 'swandive' | 'backflip'`), `LIFT_SEC`, `HERO_SHOT_SEC`, `INTENT_SEC`, `RUN_UP_SEC`, `LEAP_FLIP_SEC`, `FREEFALL_SEC`, `DEPLOY_SEC`, `STATION_GLIDE_SEC`, `STATION_FAST_GLIDE_SEC`, `HOLD_DRIFT_MPS`, `LANDING_APPROACH_SEC`, `LANDING_FLARE_SEC`, `FORM_PITCH_UP_SEC`.
- `src/three/proceduralTower.js` — `TOWER_START_POS`, `TOWER_FINAL_POS`.
- `src/three/formWorld.js` — `FORM_WORLD_WIDTH`, `FORM_WORLD_DEPTH`.
- `src/content/site.js` — All copy (`HERO_CAPTIONS`, `LANDING_HERO_COPY`, `ABOUT_COPY`, `PROCESS_STEPS`, `EFFICIENCY_PILLARS`, `REGISTER_COPY`, `SITE_CONTACTS`).
