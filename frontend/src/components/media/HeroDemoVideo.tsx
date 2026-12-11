import React, { useEffect, useRef, useState } from 'react';
import {
  Maximize2,
  Pause,
  Play,
  Volume2,
  VolumeX,
  Film,
  Loader2,
  ChevronRight,
  Captions,
} from 'lucide-react';
import { cn } from '@/design-system/cn';
import { HERO_STORYBOARD_SCENES } from '@/data/homepageContent';

export interface HeroDemoVideoProps {
  mp4Src?: string;
  mobileMp4Src?: string;
  webmSrc?: string;
  captionsSrc?: string;
  posterSrc?: string;
  posterWebpSrc?: string;
  posterMobileWebpSrc?: string;
  title?: string;
  className?: string;
}

export const HeroDemoVideo: React.FC<HeroDemoVideoProps> = ({
  mp4Src = '/media/dineflow-hero-demo.mp4',
  mobileMp4Src = '/media/dineflow-hero-demo-mobile.mp4',
  webmSrc = '/media/dineflow-hero-demo.webm',
  captionsSrc = '/media/dineflow-hero-demo.vtt',
  posterSrc = '/media/hero-poster.jpg',
  posterWebpSrc = '/media/hero-poster.webp',
  posterMobileWebpSrc = '/media/hero-poster-sm.webp',
  title = 'DineFlow Product Walkthrough — Scan, Browse, Order, and Serve',
  className,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  // Never eagerly fetch video bytes before visitor clicks Play
  const [videoActivated, setVideoActivated] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const [videoMissing, setVideoMissing] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [volume, setVolume] = useState(0.8);
  const [progress, setProgress] = useState(0);
  const [showStoryboard, setShowStoryboard] = useState(false);
  const [activeScene, setActiveScene] = useState(0);
  const [captionsOn, setCaptionsOn] = useState(true);
  const [isMobileViewport, setIsMobileViewport] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(max-width: 767px)');
    setIsMobileViewport(mq.matches);
    const handler = (e: MediaQueryListEvent) => setIsMobileViewport(e.matches);
    mq.addEventListener?.('change', handler);
    return () => mq.removeEventListener?.('change', handler);
  }, []);

  const togglePlay = async () => {
    if (videoMissing) {
      setShowStoryboard((prev) => !prev);
      return;
    }
    if (!videoActivated) {
      setVideoActivated(true);
      setIsLoading(true);
      return;
    }
    const video = videoRef.current;
    if (!video) return;
    try {
      if (video.paused) {
        setIsLoading(true);
        await video.play();
        setIsPlaying(true);
      } else {
        video.pause();
        setIsPlaying(false);
      }
    } catch {
      setVideoMissing(true);
      setShowStoryboard(true);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!videoActivated || videoMissing) return;
    const video = videoRef.current;
    if (!video) return;
    video
      .play()
      .then(() => {
        setIsPlaying(true);
        setIsLoading(false);
      })
      .catch(() => {
        setVideoMissing(true);
        setIsLoading(false);
        setShowStoryboard(true);
      });
  }, [videoActivated, videoMissing]);

  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    const nextMuted = !isMuted;
    video.muted = nextMuted;
    setIsMuted(nextMuted);
    if (!nextMuted && video.volume === 0) {
      video.volume = 0.8;
      setVolume(0.8);
    }
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = Number(e.target.value);
    setVolume(next);
    if (videoRef.current) {
      videoRef.current.volume = next;
      videoRef.current.muted = next === 0;
    }
    setIsMuted(next === 0);
  };

  const handleFullscreen = () => {
    const el = containerRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      el.requestFullscreen?.().catch(() => {});
    }
  };

  const currentScene = HERO_STORYBOARD_SCENES[activeScene];

  return (
    <div id="product-film" className={cn('w-full', className)}>
      <div
        ref={containerRef}
        className="relative w-full aspect-video overflow-hidden rounded-[var(--df-radius-lg)] bg-[var(--df-bg-near-black)] border border-[var(--df-border-subtle)] shadow-[var(--df-shadow-lg)]"
      >
        {/* Crisp WebP Poster rendered immediately (LCP candidate, zero video preload) */}
        {(!videoActivated || videoMissing) && (
          <picture>
            <source media="(max-width: 767px)" srcSet={posterMobileWebpSrc} type="image/webp" />
            <source srcSet={posterWebpSrc} type="image/webp" />
            <img
              src={posterSrc}
              alt="DineFlow restaurant table QR ordering product film poster"
              width={1280}
              height={720}
              fetchPriority="high"
              decoding="async"
              className="h-full w-full object-cover"
            />
          </picture>
        )}

        {/* HTML5 Video mounted strictly on user interaction (preload="none") */}
        {videoActivated && !videoMissing && (
          <video
            ref={videoRef}
            className="h-full w-full object-cover"
            poster={posterWebpSrc}
            muted={isMuted}
            playsInline
            preload="none"
            aria-label={title}
            onCanPlay={() => {
              setVideoReady(true);
              setIsLoading(false);
            }}
            onWaiting={() => setIsLoading(true)}
            onPlaying={() => {
              setIsLoading(false);
              setIsPlaying(true);
            }}
            onPause={() => setIsPlaying(false)}
            onTimeUpdate={(e) => {
              const v = e.currentTarget;
              if (v.duration > 0) setProgress((v.currentTime / v.duration) * 100);
            }}
            onError={() => {
              setVideoMissing(true);
              setIsLoading(false);
              setShowStoryboard(true);
            }}
          >
            <source src={webmSrc} type="video/webm" />
            <source src={isMobileViewport ? mobileMp4Src : mp4Src} type="video/mp4" />
            <track
              kind="captions"
              src={captionsSrc}
              srcLang="en"
              label="English"
              default={captionsOn}
            />
          </video>
        )}

        {/* Editorial scrim for legible controls */}
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#100F0E]/85 via-[#100F0E]/15 to-transparent"
          aria-hidden="true"
        />

        {isLoading && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#100F0E]/30">
            <Loader2 className="h-8 w-8 text-[var(--df-ink-on-dark)] animate-spin" aria-label="Loading video" />
          </div>
        )}

        {/* Center Play Trigger */}
        {!isPlaying && !showStoryboard && (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-4 sm:p-6 text-center">
            <button
              type="button"
              onClick={togglePlay}
              aria-label={videoMissing ? 'Preview 8-scene product walkthrough storyboard' : `Play ${title}`}
              className="group inline-flex items-center gap-3 rounded-[var(--df-radius-pill)] bg-[var(--df-bg-ivory)]/96 pl-2.5 pr-5 sm:pl-3 sm:pr-6 py-2.5 sm:py-3 text-[var(--df-ink-primary)] shadow-[var(--df-shadow-md)] transition-transform duration-[var(--df-duration-fast)] hover:scale-[1.03] cursor-pointer"
            >
              <span className="h-11 w-11 rounded-full bg-[var(--df-accent)] text-[var(--df-accent-ink)] flex items-center justify-center transition-colors group-hover:bg-[var(--df-accent-hover)] shrink-0">
                <Play className="h-4 w-4 fill-current ml-0.5" />
              </span>
              <span className="text-left">
                <span className="block df-type-button text-[var(--df-ink-primary)]">
                  {videoMissing ? 'Preview 8-Scene Storyboard' : 'Play Product Film'}
                </span>
                <span className="block text-[11px] text-[var(--df-ink-muted)] mt-0.5 font-mono">
                  {videoMissing ? '00:55 Production Plan · Video Pending' : '00:55 · DineFlow Demo'}
                </span>
              </span>
            </button>
          </div>
        )}

        {/* 8-Scene Storyboard Overlay */}
        {videoMissing && showStoryboard && (
          <div
            role="region"
            aria-label="DineFlow 8-scene product film storyboard"
            className="absolute inset-0 bg-[#100F0E]/94 backdrop-blur-sm p-4 sm:p-8 flex flex-col justify-between text-[var(--df-ink-on-dark)] overflow-y-auto"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="df-type-label text-[var(--df-accent)] inline-flex items-center gap-2">
                  <Film className="h-3.5 w-3.5" /> Product Film Storyboard · Asset Slot Ready
                </span>
                <h3 className="df-type-subheading mt-1.5 text-[var(--df-ink-on-dark)]">
                  {currentScene.scene} — {currentScene.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowStoryboard(false)}
                className="min-h-[44px] px-4 rounded-full border border-white/25 text-xs font-medium text-white/85 hover:text-white hover:border-white/50 cursor-pointer shrink-0"
              >
                Show Poster
              </button>
            </div>

            <div className="my-3 sm:my-4 max-w-2xl">
              <p className="df-type-supporting text-[var(--df-ink-on-dark-muted)]">
                {currentScene.summary}
              </p>
              <ul className="mt-3 flex flex-wrap gap-2">
                {currentScene.beats.map((beat) => (
                  <li
                    key={beat}
                    className="px-3 py-1 rounded-full bg-white/8 border border-white/12 text-xs text-[var(--df-ink-on-dark)]"
                  >
                    {beat}
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-1.5">
                {HERO_STORYBOARD_SCENES.map((s, idx) => (
                  <button
                    key={s.scene}
                    type="button"
                    onClick={() => setActiveScene(idx)}
                    className={cn(
                      'min-h-[44px] text-left px-2.5 py-2 rounded-[var(--df-radius-sm)] border transition-colors cursor-pointer',
                      idx === activeScene
                        ? 'bg-[var(--df-accent)] border-[var(--df-accent)] text-white'
                        : 'bg-white/5 border-white/10 text-white/75 hover:bg-white/10'
                    )}
                  >
                    <span className="block font-mono text-[10px] opacity-80">{s.scene}</span>
                    <span className="block text-xs font-semibold truncate mt-0.5">{s.title}</span>
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-white/60">
                <span>
                  Drop final film at <code className="text-white/90">frontend/public/media/dineflow-hero-demo.mp4</code>
                </span>
                <button
                  type="button"
                  onClick={() => setActiveScene((prev) => (prev + 1) % HERO_STORYBOARD_SCENES.length)}
                  className="inline-flex items-center gap-1 text-white/90 hover:text-white cursor-pointer"
                >
                  Next Scene <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Bottom Accessible Control Bar (44px touch targets on mobile) */}
        {!showStoryboard && (
          <div className="absolute inset-x-0 bottom-0 p-3 sm:p-5 flex flex-col gap-2">
            {videoReady && !videoMissing && (
              <div className="w-full h-1 rounded-full bg-white/25 overflow-hidden">
                <div
                  className="h-full bg-[var(--df-accent)] transition-[width] duration-150"
                  style={{ width: `${progress}%` }}
                />
              </div>
            )}

            <div className="flex items-center justify-between gap-2 text-[var(--df-ink-on-dark)]">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={togglePlay}
                  aria-label={isPlaying ? 'Pause video' : 'Play video'}
                  className="h-11 w-11 sm:h-9 sm:w-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
                >
                  {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 ml-0.5" />}
                </button>

                {videoActivated && !videoMissing && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={toggleMute}
                      aria-label={isMuted ? 'Unmute video' : 'Mute video'}
                      className="h-11 w-11 sm:h-9 sm:w-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
                    >
                      {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                    </button>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.1}
                      value={isMuted ? 0 : volume}
                      onChange={handleVolumeChange}
                      aria-label="Video volume"
                      className="hidden sm:block w-16 accent-[var(--df-accent)] cursor-pointer"
                    />
                  </div>
                )}

                <span className="text-xs text-white/85 font-medium hidden sm:inline">
                  {videoMissing
                    ? 'Product Film Poster · 8-scene production package ready (video file pending)'
                    : 'DineFlow Table-to-Kitchen Walkthrough'}
                </span>
              </div>

              <div className="flex items-center gap-2">
                {videoActivated && !videoMissing && (
                  <button
                    type="button"
                    onClick={() => {
                      const next = !captionsOn;
                      setCaptionsOn(next);
                      const track = videoRef.current?.textTracks?.[0];
                      if (track) track.mode = next ? 'showing' : 'hidden';
                    }}
                    aria-label={captionsOn ? 'Hide captions' : 'Show captions'}
                    aria-pressed={captionsOn}
                    className={cn(
                      'h-11 w-11 sm:h-9 sm:w-9 rounded-full flex items-center justify-center cursor-pointer',
                      captionsOn ? 'bg-[var(--df-accent)] text-white' : 'bg-white/15 hover:bg-white/25'
                    )}
                  >
                    <Captions className="h-4 w-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleFullscreen}
                  aria-label="Toggle fullscreen"
                  className="h-11 w-11 sm:h-9 sm:w-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
                >
                  <Maximize2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--df-ink-muted)]">
        <span>
          {videoMissing
            ? 'Dedicated MP4/WebM player ready — place finished product film at public/media/dineflow-hero-demo.mp4.'
            : 'DineFlow end-to-end table QR ordering and kitchen workflow demonstration.'}
        </span>
        <button
          type="button"
          onClick={() => {
            setVideoMissing(true);
            setShowStoryboard((v) => !v);
          }}
          className="font-mono text-[var(--df-ink-primary)] underline underline-offset-4 hover:text-[var(--df-accent)] cursor-pointer py-1"
        >
          {showStoryboard ? 'Close Storyboard' : 'View 8-Scene Storyboard'}
        </button>
      </div>
    </div>
  );
};
