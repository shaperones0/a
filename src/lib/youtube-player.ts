export interface YouTubePlayer {
  getCurrentTime(): number;
  getPlayerState(): number;
  getIframe(): HTMLIFrameElement;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  destroy(): void;
}

interface PlayerOptions {
  videoId: string;
  playerVars: { origin: string; playsinline: number };
  events: {
    onReady: (event: { target: YouTubePlayer }) => void;
    onStateChange: () => void;
    onError: () => void;
  };
}

type PlayerConstructor = new (element: HTMLElement, options: PlayerOptions) => YouTubePlayer;

const youtube = window as Window & {
  YT?: { Player?: PlayerConstructor };
  onYouTubeIframeAPIReady?: () => void;
};

let apiRequest: Promise<PlayerConstructor> | undefined;

export function loadYouTubeApi(): Promise<PlayerConstructor> {
  if (youtube.YT?.Player) return Promise.resolve(youtube.YT.Player);
  if (apiRequest) return apiRequest;

  apiRequest = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    const previous = youtube.onYouTubeIframeAPIReady;
    const timeout = window.setTimeout(fail, 10_000);
    script.src = "https://www.youtube.com/iframe_api";
    script.async = true;
    script.addEventListener("error", fail, { once: true });

    function cleanUp() {
      window.clearTimeout(timeout);
      if (youtube.onYouTubeIframeAPIReady === ready) youtube.onYouTubeIframeAPIReady = previous;
    }

    function fail() {
      cleanUp();
      script.remove();
      reject(new Error("YouTube IFrame API unavailable"));
    }

    function ready() {
      const Player = youtube.YT?.Player;
      if (!Player) fail();
      else {
        cleanUp();
        resolve(Player);
      }
      previous?.();
    }

    youtube.onYouTubeIframeAPIReady = ready;
    document.head.append(script);
  });

  void apiRequest.catch(() => { apiRequest = undefined; });
  return apiRequest;
}
