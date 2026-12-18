"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  callYouTube,
  createYouTubePlayer,
  loadYouTubeAPI,
  YT_ENDED,
  YT_PAUSED,
  YT_PLAYING,
  type YTPlayerHandle,
} from "@/lib/youtube";
import type { Song } from "@/types";

function isAudioFile(file: File): boolean {
  return file.type.startsWith("audio/") || /\.(mp3|m4a|wav|ogg)$/i.test(file.name);
}

export function useSongPlayer(song: Song | null) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const ytPlayerRef = useRef<YTPlayerHandle | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const holdRef = useRef(false);

  const songId = song?.id ?? "";
  const [trackedId, setTrackedId] = useState(songId);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(song?.duration ?? 0);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [fileStatus, setFileStatus] = useState<"unknown" | "ok" | "missing">("unknown");
  const [localSrcById, setLocalSrcById] = useState<Record<string, string>>({});
  const [ytReady, setYtReady] = useState(false);

  const localSrc = song ? localSrcById[song.id] : undefined;
  const youtubeOnly = Boolean(song?.youtubeId) && (song?.source === "youtube" || !song?.file);
  const useLocal = Boolean(localSrc) || fileStatus === "ok";
  const useYouTube = Boolean(song?.youtubeId) && !useLocal && (fileStatus === "missing" || youtubeOnly);
  const audioSrc = localSrc ?? (fileStatus === "missing" ? undefined : song?.file);

  if (trackedId !== songId) {
    setTrackedId(songId);
    setPlaying(false);
    setCurrentTime(0);
    setAudioError(null);
    setDuration(song?.duration ?? 0);
    setFileStatus(youtubeOnly ? "missing" : "unknown");
    setYtReady(false);
    holdRef.current = false;
  }

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.pause();
    audio.currentTime = 0;
  }, [songId]);

  useEffect(() => {
    if (!song || localSrc) return;
    if (song.source === "youtube" || !song.file) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      fetch(song.file, { method: "GET", headers: { Range: "bytes=0-1" } })
        .then((res) => {
          if (cancelled) return;
          if (res.ok || res.status === 206) {
            setFileStatus("ok");
            setAudioError(null);
          } else {
            setFileStatus("missing");
            if (!song.youtubeId) {
              setAudioError("MP3 yok. Oynatıcıdaki MP3 düğmesiyle dosya seçin.");
            }
          }
        })
        .catch(() => {
          if (cancelled) return;
          setFileStatus("missing");
          if (!song.youtubeId) setAudioError("Yerel MP3 bulunamadı.");
        });
    }, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [song, localSrc]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !useLocal) return;

    const handleTime = () => {
      if (holdRef.current) return;
      setCurrentTime(audio.currentTime);
    };
    const handleMeta = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) setDuration(audio.duration);
    };
    const handleEnded = () => setPlaying(false);
    const handleError = () => {
      setPlaying(false);
      setFileStatus("missing");
    };

    audio.addEventListener("timeupdate", handleTime);
    audio.addEventListener("loadedmetadata", handleMeta);
    audio.addEventListener("ended", handleEnded);
    audio.addEventListener("error", handleError);
    return () => {
      audio.removeEventListener("timeupdate", handleTime);
      audio.removeEventListener("loadedmetadata", handleMeta);
      audio.removeEventListener("ended", handleEnded);
      audio.removeEventListener("error", handleError);
    };
  }, [audioSrc, useLocal]);

  useEffect(() => {
    const videoId = song?.youtubeId;
    if (!useYouTube || !song || !videoId) {
      callYouTube(ytPlayerRef.current, "destroy");
      ytPlayerRef.current = null;
      return;
    }

    let cancelled = false;
    const hostId = `yt-host-${song.id}`;

    void (async () => {
      try {
        await loadYouTubeAPI();
        if (cancelled) return;
        const host = document.getElementById(hostId);
        if (!host) {
          setAudioError("YouTube oynatıcı alanı oluşmadı. Sayfayı yenileyin.");
          return;
        }
        callYouTube(ytPlayerRef.current, "destroy");
        ytPlayerRef.current = null;
        const player = createYouTubePlayer(host, videoId, {
          onReady: (p) => {
            if (cancelled) {
              callYouTube(p, "destroy");
              return;
            }
            ytPlayerRef.current = p;
            setYtReady(true);
            const d = callYouTube(p, "getDuration") ?? 0;
            if (d > 0) setDuration(d);
          },
          onStateChange: (state) => {
            if (holdRef.current && state === YT_PLAYING) {
              pauseVideo();
              return;
            }
            if (state === YT_PLAYING) setPlaying(true);
            if (state === YT_PAUSED || state === YT_ENDED) setPlaying(false);
          },
          onError: () => {
            setYtReady(false);
            setAudioError("YouTube bu videoyu gömülü oynatmayı engelledi. MP3 seçin.");
          },
        });
        // Methods exist only after onReady; keep the instance for cleanup.
        ytPlayerRef.current = player;
      } catch (err) {
        if (!cancelled) {
          setAudioError(err instanceof Error ? err.message : "YouTube yüklenemedi.");
        }
      }
    })();

    return () => {
      cancelled = true;
      callYouTube(ytPlayerRef.current, "destroy");
      ytPlayerRef.current = null;
    };
  }, [useYouTube, song]);

  useEffect(() => {
    if (!useYouTube || !playing) return;
    const id = window.setInterval(() => {
      if (holdRef.current) return;
      const player = ytPlayerRef.current;
      const t = callYouTube(player, "getCurrentTime");
      if (typeof t === "number") setCurrentTime(t);
      const d = callYouTube(player, "getDuration") ?? 0;
      if (d > 0) setDuration(d);
    }, 80);
    return () => window.clearInterval(id);
  }, [useYouTube, playing]);

  const seekTo = useCallback(
    (time: number) => {
      if (useYouTube) {
        callYouTube(ytPlayerRef.current, "seekTo", time, true);
        setCurrentTime(time);
        return;
      }
      const audio = audioRef.current;
      if (audio) {
        audio.currentTime = time;
        setCurrentTime(time);
      }
    },
    [useYouTube],
  );

  const pauseVideo = useCallback(() => {
    if (useYouTube) {
      callYouTube(ytPlayerRef.current, "pauseVideo");
      setPlaying(false);
      return;
    }
    audioRef.current?.pause();
    setPlaying(false);
  }, [useYouTube]);

  const playVideo = useCallback(async () => {
    if (!song) return false;
    holdRef.current = false;
    if (useYouTube) {
      if (!ytReady) return false;
      callYouTube(ytPlayerRef.current, "playVideo");
      setPlaying(true);
      return true;
    }
    const audio = audioRef.current;
    if (!audio || !useLocal) {
      fileInputRef.current?.click();
      return false;
    }
    try {
      await audio.play();
      setPlaying(true);
      setAudioError(null);
      return true;
    } catch (err) {
      setPlaying(false);
      if (err instanceof DOMException && err.name === "NotAllowedError") {
        setAudioError("Tarayıcı oynatmayı engelledi. Play düğmesine tekrar basın.");
      }
      return false;
    }
  }, [song, useYouTube, ytReady, useLocal]);

  const holdAt = useCallback(
    (time: number) => {
      holdRef.current = true;
      seekTo(time);
      pauseVideo();
    },
    [pauseVideo, seekTo],
  );

  const releaseHold = useCallback(() => {
    holdRef.current = false;
  }, []);

  function attachLocalFile(file: File) {
    if (!song) return;
    if (!isAudioFile(file)) {
      setAudioError("Ses dosyası seçin (mp3, m4a, wav).");
      return;
    }
    const url = URL.createObjectURL(file);
    setLocalSrcById((prev) => {
      const old = prev[song.id];
      if (old) URL.revokeObjectURL(old);
      return { ...prev, [song.id]: url };
    });
    setFileStatus("ok");
    setAudioError(null);
    setPlaying(false);
    setCurrentTime(0);
  }

  const ready = Boolean(song) && (useLocal || (useYouTube && ytReady));

  return {
    audioRef,
    fileInputRef,
    playing,
    currentTime,
    duration,
    audioError,
    audioSrc,
    useLocal,
    useYouTube,
    ytReady,
    ready,
    play: playVideo,
    pause: pauseVideo,
    seekTo,
    holdAt,
    releaseHold,
    attachLocalFile,
    pickFile: () => fileInputRef.current?.click(),
  };
}
