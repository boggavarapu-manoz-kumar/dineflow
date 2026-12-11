# DineFlow — Phase 04: Hero Product Demonstration Video Production Package

> **Honest Delivery Status:** Video cinematography and motion-picture rendering are not natively supported by the current agent toolset. **No placeholder or fake video file has been substituted.** This document is the complete, studio-ready production package — grounded strictly in DineFlow's actual implemented backend and product workflows — plus the pre-wired HTML5 video player, captions file, and public asset directory ready for immediate drop-in once filmed and rendered.

---

## 1. Production Specifications & Brand Alignment

| Parameter | Specification |
| :--- | :--- |
| **Target Runtime** | `55 seconds` (within 45–60s commercial sweet spot) |
| **Master Resolution & Aspect** | `1920 × 1080` (16:9) @ `30 fps` (screen captures at `60 fps`, conformed to `30 fps`) |
| **Color Grade** | Warm Ivory (`#FAF7F2`) highlights, Espresso Near-Black (`#100F0E`) shadows, subtle Flame Orange (`#D94E28`) accent pop — matching `frontend/src/styles/tokens.css` |
| **Audio Loudness Target** | `-14 LUFS` integrated, `-1.0 dBTP` true peak (stereo 48 kHz AAC 192 kbps / Opus 128 kbps) |
| **Ending Tagline** | *"Better ordering. Smarter restaurant operations."* |
| **Public Asset Directory** | `frontend/public/media/` |

---

## 2. Verified Product Accuracy Boundary

Every UI scene in this film must reflect **only real, implemented DineFlow capabilities**:

- **Guest Session Entry (`POST /api/v1/customer-sessions`):** Signed table QR token + guest `name` and `mobileNumber` (passwordless, browser-native).
- **Digital Menu (`GET /api/v1/customer/menu`):** Restaurant & branch identity, categories, dish photos, descriptions, dietary classification, variants/add-ons, branch-specific pricing, live availability.
- **Cart & Order (`POST /api/v1/customer/cart/items`, `POST /api/v1/customer/orders`):** Itemized cart, special notes, transparent tax/service breakdown, idempotent order placement.
- **Order & Waiter Management (`GET /api/v1/waiter/orders`, `POST /api/v1/orders/{id}/transition`):** Live incoming table orders (`PLACED` → `ACCEPTED` → `PREPARING` → `READY` → `SERVED`), real-time WebSocket updates.
- **Kitchen Display (`GET /api/v1/kitchen/queue`, `POST /api/v1/kitchen/orders/{id}/prepare`, `.../ready`):** Dark-mode ticket rail, one-tap *Start Preparing* and *Mark Ready*.
- **Guest Tracking (`GET /api/v1/customer/orders/{id}`):** Live status progression separate from payment state.
- **Do NOT show:** Fake analytics charts, fake instant online payment success animations, unimplemented loyalty games, or unverified customer counts.

---

## 3. Eight-Scene Director's Storyboard & Narration Script

### Scene 1 — The Restaurant Experience (`0:00 – 0:06`)
- **Visual:** Slow dolly shot across a sunlit oak dining table in an upscale hotel restaurant. Soft clink of glassware, plated artisan starters in background bokeh. Camera settles cleanly on a matte-black table QR standee beside linen napkins.
- **Narration:** *"Great dining starts the moment guests sit down."*
- **Sound Design:** Subtle natural room tone, soft ceramic/glass Foley, warm acoustic underscore fades in.

### Scene 2 — QR Ordering (`0:06 – 0:13`)
- **Visual:** Over-the-shoulder close-up: a diner lifts a modern smartphone and points the camera at the table QR standee. Smooth match-cut into a crisp, framed mobile screen showing DineFlow opening directly in the mobile browser—table number pre-detected—guest types their name and mobile number and taps **Continue to Menu**.
- **Narration:** *"With DineFlow, one quick scan opens your table's ordering experience—no app download, no waiting."*
- **Sound Design:** Crisp, subtle camera-focus chime; soft tactile tap sound.

### Scene 3 — Digital Menu (`0:13 – 0:22`)
- **Visual:** Split-rhythm transition combining macro food cinematography (steaming spiced skewers, wood-fired flatbread) with the clean DineFlow mobile menu UI: restaurant header, category pills, appetizing dish cards, dietary indicators, tapping a dish to select a portion variant and add-on.
- **Narration:** *"Guests browse your live digital menu with clear photography, categories, variants, and add-ons."*
- **Sound Design:** Gentle sizzle/garnish Foley underneath clean UI scroll cadence.

### Scene 4 — Cart and Ordering (`0:22 – 0:29`)
- **Visual:** Clean framed mobile UI showing the cart review screen: selected dishes, quantities, special kitchen note, transparent subtotal and tax summary. Thumb taps **Place Order**; confirmation state appears immediately.
- **Narration:** *"They review their order, add special notes, and send it straight from the table."*
- **Sound Design:** Confident, restrained confirmation tone.

### Scene 5 — Restaurant Management (`0:29 – 0:36`)
- **Visual:** Smooth horizontal camera wipe from the guest's phone to a waiter holding a mobile tablet on the dining floor. The new table order lands instantly in the live order queue (`PLACED`), and the waiter taps **Accept & Send to Kitchen**.
- **Narration:** *"The order arrives immediately for your floor team—clear, accurate, and tied to the exact table."*
- **Sound Design:** Subtle, warm notification pulse.

### Scene 6 — Kitchen Workflow (`0:36 – 0:43`)
- **Visual:** Authentic kitchen pass lighting. Mounted dark-mode Kitchen Display System (KDS) tablet shows the structured ticket (`Table 03`, items, quantities, chef note). Chef taps **Start Preparing**; quick cut to chef plating hot dish; taps **Mark Ready**.
- **Narration:** *"Your kitchen receives structured digital tickets and updates preparation progress in a single tap."*
- **Sound Design:** Brief authentic kitchen pass ambiance (pan finish, plate set-down), crisp tap.

### Scene 7 — Guest Experience (`0:43 – 0:50`)
- **Visual:** Close-up on the diner's phone showing live status progress moving to **Ready / Served**. Rack focus up from the phone as the smiling waiter places the freshly plated dishes onto the oak table.
- **Narration:** *"Guests follow progress in real time, and dishes reach the table hot and right on cue."*
- **Sound Design:** Warm ambient chord resolution.

### Scene 8 — Brand Ending (`0:50 – 0:55`)
- **Visual:** Smooth fade to Espresso Near-Black (`#100F0E`) canvas. DineFlow geometric mark resolves cleanly in Flame Orange (`#D94E28`) beside **DineFlow** in Plus Jakarta Sans. Tagline fades in cleanly below:
  **"Better ordering. Smarter restaurant operations."**
- **Narration:** *"DineFlow. Better ordering. Smarter restaurant operations."*
- **Sound Design:** Clean musical tail resolves to silence at `0:55`.

---

## 4. Shot List & Required Screen Recordings

### Live-Action Shots (4K RAW / ProRes, 24–30fps, Natural + Warm Practical Lighting)
1. **LA-01 (Wide/Medium Dolly):** Sunlit hotel restaurant dining room, oak table, plated food, matte-black QR standee.
2. **LA-02 (Close-Up):** Guest's hand holding smartphone scanning the QR standee (use green/tracking screen or composite clean screen recording in post).
3. **LA-03 (Macro Food B-Roll):** 2–3 signature dishes being garnished / plated in warm kitchen pass light.
4. **LA-04 (Medium):** Waiter glancing at live floor tablet and tapping accept.
5. **LA-05 (Medium-Close):** Chef at mounted dark-mode KDS tablet tapping *Start Preparing* and *Mark Ready*.
6. **LA-06 (Medium):** Waiter serving hot dish to smiling seated guests.

### Authentic DineFlow Screen Recordings (60fps, Clean Browser Viewport, No Bookmarks/DevTools)
1. **SR-01 (Mobile `390×844` @ 3x):** Guest QR entry (`name` + `mobileNumber` → Continue).
2. **SR-02 (Mobile `390×844` @ 3x):** Digital menu browsing, category filter, variant/add-on selection.
3. **SR-03 (Mobile `390×844` @ 3x):** Cart review, special note entry, tapping *Place Order*.
4. **SR-04 (Tablet `1024×768`):** Waiter live order queue receiving the new order and transitioning `PLACED → ACCEPTED`.
5. **SR-05 (Tablet/Desktop `1280×800`):** Dark-mode KDS ticket transitioning `ACCEPTED → PREPARING → READY`.
6. **SR-06 (Mobile `390×844` @ 3x):** Customer live order tracker updating to `READY` / `SERVED`.

---

## 5. Post-Production & Web Encoding Instructions

Encode the master `1080p` export into web-ready deliverables using FFmpeg:

```bash
# 1. Desktop Web MP4 (H.264, faststart, target <= 8 MB)
ffmpeg -i master_1080p.mov -c:v libx264 -profile:v high -level 4.1 -pix_fmt yuv420p \
  -crf 22 -preset slow -movflags +faststart -c:a aac -b:a 160k -ar 48000 \
  frontend/public/media/dineflow-hero-demo.mp4

# 2. Modern WebM (VP9 + Opus, target <= 5 MB)
ffmpeg -i master_1080p.mov -c:v libvpx-vp9 -crf 30 -b:v 0 -row-mt 1 \
  -c:a libopus -b:a 128k \
  frontend/public/media/dineflow-hero-demo.webm

# 3. Mobile-Friendly 720p MP4 (target <= 3.5 MB)
ffmpeg -i master_1080p.mov -vf "scale=1280:720:flags=lanczos" -c:v libx264 \
  -profile:v main -pix_fmt yuv420p -crf 24 -preset slow -movflags +faststart \
  -c:a aac -b:a 128k -ar 48000 \
  frontend/public/media/dineflow-hero-demo-mobile.mp4
```

---

## 6. Asset Checklist (`frontend/public/media/`)

| File | Status | Purpose |
| :--- | :--- | :--- |
| `hero-poster.jpg` | **READY** | Bespoke 16:9 restaurant QR editorial poster (live in homepage hero) |
| `dining-story.jpg` | **READY** | Bespoke 4:3 dining room editorial photograph (live in showcase section) |
| `dineflow-hero-demo.vtt` | **READY** | Time-coded English WebVTT captions wired via `<track kind="captions">` |
| `dineflow-hero-demo.mp4` | **PENDING FILMING/RENDER** | Primary 1080p H.264 desktop walkthrough video |
| `dineflow-hero-demo.webm` | **PENDING FILMING/RENDER** | VP9 compressed stream for Chrome/Firefox/Edge |
| `dineflow-hero-demo-mobile.mp4` | **PENDING FILMING/RENDER** | Lightweight 720p mobile stream |
