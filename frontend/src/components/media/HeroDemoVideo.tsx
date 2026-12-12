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
import { API_BASE_URL } from '@/lib/api/client';

export interface HeroDemoVideoProps {
  captionsSrc?: string;
  posterSrc?: string;
  posterWebpSrc?: string;
  posterMobileWebpSrc?: string;
  title?: string;
  className?: string;
}

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const HeroDemoVideo: React.FC<HeroDemoVideoProps> = ({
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
  const [streamUrl, setStreamUrl] = useState<string | null>(null);
  const [videoActivated, setVideoActivated] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const [videoMissing, setVideoMissing] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(0.85);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [progress, setProgress] = useState(0);
  const [showStoryboard, setShowStoryboard] = useState(false);
  const [activeScene, setActiveScene] = useState(0);
  const [captionsOn, setCaptionsOn] = useState(false);

  const requestSignedStreamAndPlay = async () => {
    setIsLoading(true);
    setVideoMissing(false);
    setShowStoryboard(false);
    try {
      const apiOrigin = API_BASE_URL.replace(/\/api\/v1$/, '');
      const res = await fetch(`${API_BASE_URL}/public/media/demo-token`, {
        method: 'POST',
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });
      if (!res.ok) {
        throw new Error(`Stream token HTTP ${res.status}`);
      }
      const payload = await res.json();
      const rawUrl: string | undefined = payload?.data?.streamUrl;
      if (!rawUrl) {
        throw new Error('Missing stream URL');
      }
      const resolvedUrl = rawUrl.startsWith('http') ? rawUrl : `${apiOrigin}${rawUrl}`;
      setStreamUrl(resolvedUrl);
      setVideoActivated(true);
    } catch {
      setVideoMissing(true);
      setIsLoading(false);
      setShowStoryboard(true);
    }
  };

  const togglePlay = async () => {
    if (videoMissing) {
      await requestSignedStreamAndPlay();
      return;
    }
    if (!videoActivated || !streamUrl) {
      await requestSignedStreamAndPlay();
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
    if (!videoActivated || !streamUrl || videoMissing) return;
    const video = videoRef.current;
    if (!video) return;
    video.volume = volume;
    video.muted = isMuted;
    video
      .play()
      .then(() => {
        setIsPlaying(true);
        setIsLoading(false);
      })
      .catch(() => {
        // Fallback: if browser autoplay policy blocks unmuted playback, retry muted
        video.muted = true;
        setIsMuted(true);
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
      });
  }, [videoActivated, streamUrl, videoMissing]);

  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    const nextMuted = !isMuted;
    video.muted = nextMuted;
    setIsMuted(nextMuted);
    if (!nextMuted && video.volume === 0) {
      video.volume = 0.85;
      setVolume(0.85);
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

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const pct = Number(e.target.value);
    const video = videoRef.current;
    if (!video || !Number.isFinite(video.duration) || video.duration <= 0) return;
    const targetTime = (pct / 100) * video.duration;
    video.currentTime = targetTime;
    setCurrentTime(targetTime);
    setProgress(pct);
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

  const blockDownloadContext = (e: React.SyntheticEvent) => {
    e.preventDefault();
  };

  const currentScene = HERO_STORYBOARD_SCENES[activeScene];

  return (
    <div id="product-film" className={cn('w-full', className)}>
      <div
        ref={containerRef}
        onContextMenu={blockDownloadContext}
        onDragStart={blockDownloadContext}
        className="relative w-full aspect-video overflow-hidden rounded-[var(--df-radius-lg)] bg-[var(--df-bg-near-black)] border border-[var(--df-border-subtle)] shadow-[var(--df-shadow-lg)] select-none"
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
              draggable={false}
              className="h-full w-full object-cover"
            />
          </picture>
        )}

        {/* Protected 1080p Byte-Range Stream mounted strictly on user interaction */}
        {videoActivated && streamUrl && !videoMissing && (
          <>
            <video
              ref={videoRef}
              src={streamUrl}
              className="h-full w-full object-contain bg-black"
              poster={posterWebpSrc}
              muted={isMuted}
              playsInline
              preload="metadata"
              controls={false}
              controlsList="nodownload noplaybackrate noremoteplayback"
              disablePictureInPicture
              disableRemotePlayback
              onContextMenu={blockDownloadContext}
              onDragStart={blockDownloadContext}
              aria-label={title}
              onLoadedMetadata={(e) => {
                setDuration(e.currentTarget.duration || 0);
              }}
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
              onEnded={() => {
                setIsPlaying(false);
                setProgress(100);
              }}
              onTimeUpdate={(e) => {
                const v = e.currentTarget;
                setCurrentTime(v.currentTime);
                if (v.duration > 0) {
                  setDuration(v.duration);
                  setProgress((v.currentTime / v.duration) * 100);
                }
              }}
              onError={() => {
                setVideoMissing(true);
                setIsLoading(false);
                setShowStoryboard(true);
              }}
            >
              <track
                kind="captions"
                src={captionsSrc}
                srcLang="en"
                label="English"
                default={captionsOn}
              />
            </video>

            {/* Protective click-to-play/pause surface blocking right-click media menu */}
            <div
              onClick={togglePlay}
              onContextMenu={blockDownloadContext}
              onDragStart={blockDownloadContext}
              className="absolute inset-0 z-10 cursor-pointer"
              aria-hidden="true"
            />
          </>
        )}

        {/* Editorial scrim for legible controls */}
        <div
          className="pointer-events-none absolute inset-0 z-10 bg-gradient-to-t from-[#100F0E]/85 via-transparent to-transparent"
          aria-hidden="true"
        />

        {isLoading && (
          <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-[#100F0E]/35">
            <Loader2 className="h-8 w-8 text-[var(--df-ink-on-dark)] animate-spin" aria-label="Loading video" />
          </div>
        )}

        {/* Center Play Trigger */}
        {!isPlaying && !showStoryboard && !isLoading && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center p-4 sm:p-6 text-center pointer-events-none">
            <button
              type="button"
              onClick={togglePlay}
              aria-label={`Play ${title}`}
              className="pointer-events-auto group inline-flex items-center gap-3 rounded-[var(--df-radius-pill)] bg-[var(--df-bg-ivory)]/96 pl-2.5 pr-5 sm:pl-3 sm:pr-6 py-2.5 sm:py-3 text-[var(--df-ink-primary)] shadow-[var(--df-shadow-md)] transition-transform duration-[var(--df-duration-fast)] hover:scale-[1.03] cursor-pointer"
            >
              <span className="h-11 w-11 rounded-full bg-[var(--df-accent)] text-[var(--df-accent-ink)] flex items-center justify-center transition-colors group-hover:bg-[var(--df-accent-hover)] shrink-0">
                <Play className="h-4 w-4 fill-current ml-0.5" />
              </span>
              <span className="text-left">
                <span className="block df-type-button text-[var(--df-ink-primary)]">
                  {videoActivated ? 'Resume Product Film' : 'Play Product Film'}
                </span>
                <span className="block text-[11px] text-[var(--df-ink-muted)] mt-0.5 font-mono">
                  1080p HD Stream · DineFlow Official Walkthrough
                </span>
              </span>
            </button>
          </div>
        )}

        {/* 8-Scene Storyboard Overlay (Fallback / Manual Preview) */}
        {showStoryboard && (
          <div
            role="region"
            aria-label="DineFlow 8-scene product film storyboard"
            className="absolute inset-0 z-30 bg-[#100F0E]/94 backdrop-blur-sm p-4 sm:p-8 flex flex-col justify-between text-[var(--df-ink-on-dark)] overflow-y-auto"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="df-type-label text-[var(--df-accent)] inline-flex items-center gap-2">
                  <Film className="h-3.5 w-3.5" /> Product Film Storyboard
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
                Back to Film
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
                <span>Protected 1080p stream served via DineFlow media gateway</span>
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
          <div className="absolute inset-x-0 bottom-0 z-20 p-3 sm:p-5 flex flex-col gap-2">
            {videoReady && !videoMissing && (
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={0.1}
                  value={progress}
                  onChange={handleSeek}
                  aria-label="Seek video timeline"
                  className="w-full h-1.5 accent-[var(--df-accent)] cursor-pointer"
                />
                <span className="font-mono text-[11px] text-white/85 shrink-0 tabular-nums">
                  {formatTime(currentTime)} / {formatTime(duration)}
                </span>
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
                      step={0.05}
                      value={isMuted ? 0 : volume}
                      onChange={handleVolumeChange}
                      aria-label="Video volume"
                      className="hidden sm:block w-16 accent-[var(--df-accent)] cursor-pointer"
                    />
                  </div>
                )}

                <span className="text-xs text-white/85 font-medium hidden sm:inline">
                  DineFlow Table-to-Kitchen Walkthrough · 1080p HD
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
          DineFlow end-to-end table QR ordering and kitchen workflow demonstration (Full HD 1080p stream).
        </span>
        <button
          type="button"
          onClick={() => setShowStoryboard((v) => !v)}
          className="font-mono text-[var(--df-ink-primary)] underline underline-offset-4 hover:text-[var(--df-accent)] cursor-pointer py-1"
        >
          {showStoryboard ? 'Close Storyboard' : 'View 8-Scene Storyboard'}
        </button>
      </div>
    </div>
  );
};
