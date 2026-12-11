# DineFlow Public Media Assets

This directory is served statically at `/media/*` by Vite and Nginx.

## Pre-Wired Hero Video Assets (`HeroDemoVideo.tsx`)
Drop the finished commercial renders here—no React code changes required:

- `dineflow-hero-demo.mp4` — Primary 1080p H.264 desktop stream (`+faststart`)
- `dineflow-hero-demo.webm` — Optional 1080p VP9 stream (loaded first in supported browsers)
- `dineflow-hero-demo-mobile.mp4` — Optional 720p mobile stream (automatically selected below `768px`)
- `dineflow-hero-demo.vtt` — English WebVTT captions (**already present**)
- `hero-poster.jpg` — 16:9 poster frame (**already present**)

See `docs/media/DINEFLOW_HERO_VIDEO_PRODUCTION_PACKAGE.md` for the complete 8-scene storyboard, shot list, narration script, and FFmpeg encoding commands.
