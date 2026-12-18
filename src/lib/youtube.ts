export type YTPlayerHandle = {
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  getPlayerState: () => number;
  destroy: () => void;
};

export const YT_PLAYING = 1;
export const YT_PAUSED = 2;
export const YT_ENDED = 0;

type YouTubeNamespace = {
  Player: new (
    el: string | HTMLElement,
    config: {
      videoId: string;
      width?: string | number;
      height?: string | number;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: (e: { target: YTPlayerHandle }) => void;
        onStateChange?: (e: { data: number; target: YTPlayerHandle }) => void;
        onError?: (e: { data: number }) => void;
      };
    },
  ) => YTPlayerHandle;
};

type YTWindow = Window & {
  YT?: YouTubeNamespace;
  onYouTubeIframeAPIReady?: () => void;
};

function ytWindow(): YTWindow {
  return window as YTWindow;
}

export function loadYouTubeAPI(): Promise<YouTubeNamespace> {
  const existing = ytWindow().YT;
  if (existing?.Player) return Promise.resolve(existing);

  return new Promise((resolve, reject) => {
    const w = ytWindow();
    const prev = w.onYouTubeIframeAPIReady;
    w.onYouTubeIframeAPIReady = () => {
      prev?.();
      const api = w.YT;
      if (!api?.Player) {
        reject(new Error("YouTube oynatıcı yüklenemedi."));
        return;
      }
      resolve(api);
    };

    if (!document.getElementById("youtube-iframe-api")) {
      const script = document.createElement("script");
      script.id = "youtube-iframe-api";
      script.src = "https://www.youtube.com/iframe_api";
      script.onerror = () => reject(new Error("YouTube API yüklenemedi. İnternet bağlantısını kontrol edin."));
      document.head.appendChild(script);
    }
  });
}

export function callYouTube<K extends keyof YTPlayerHandle>(
  player: YTPlayerHandle | null | undefined,
  method: K,
  ...args: Parameters<YTPlayerHandle[K]>
): ReturnType<YTPlayerHandle[K]> | undefined {
  if (!player || typeof player !== "object") return undefined;
  const fn = player[method];
  if (typeof fn !== "function") return undefined;
  try {
    return (fn as (...inner: Parameters<YTPlayerHandle[K]>) => ReturnType<YTPlayerHandle[K]>).apply(
      player,
      args,
    );
  } catch {
    return undefined;
  }
}

export function createYouTubePlayer(
  host: HTMLElement,
  videoId: string,
  handlers: {
    onReady?: (player: YTPlayerHandle) => void;
    onStateChange?: (state: number) => void;
    onError?: (code: number) => void;
  },
): YTPlayerHandle {
  const api = ytWindow().YT;
  if (!api?.Player) {
    throw new Error("YouTube API hazır değil.");
  }
  return new api.Player(host, {
    videoId,
    width: "100%",
    height: "100%",
    playerVars: {
      rel: 0,
      modestbranding: 1,
      playsinline: 1,
      origin: window.location.origin,
      enablejsapi: 1,
    },
    events: {
      onReady: (e) => handlers.onReady?.(e.target),
      onStateChange: (e) => handlers.onStateChange?.(e.data),
      onError: (e) => handlers.onError?.(e.data),
    },
  });
}
