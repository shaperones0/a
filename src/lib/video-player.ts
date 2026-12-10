import { loadYouTubeApi, type YouTubePlayer } from "./youtube-player";

// YouTube IFrame Player API state codes.
const PLAYING = 1;
const PAUSED = 2;
const BUFFERING = 3;

export function connectVideoPlayer(panel: HTMLElement) {
  const layout = panel.closest<HTMLElement>(".reading-layout");
  const host = panel.querySelector<HTMLElement>("[data-video-host]");
  const frame = panel.querySelector<HTMLElement>("[data-video-frame]");
  const placeholder = panel.querySelector<HTMLElement>("[data-video-placeholder]");
  const load = panel.querySelector<HTMLButtonElement>("[data-video-load]");
  const toggle = panel.querySelector<HTMLButtonElement>("[data-video-toggle]");
  const status = panel.querySelector<HTMLElement>("[data-video-status]");
  const content = panel.querySelector<HTMLElement>("[data-video-content]");
  const videoId = panel.dataset.videoId;
  if (!layout || !host || !frame || !placeholder || !load || !toggle || !status || !content || !videoId) return;

  const narrow = matchMedia("(max-width: 62rem)");
  const cues = [...layout.querySelectorAll<HTMLElement>("[data-video-start]")]
    .map((section) => ({
      section,
      seconds: Number(section.dataset.videoStart),
      link: section.querySelector<HTMLAnchorElement>("[data-video-seek]"),
    }))
    .sort((left, right) => left.seconds - right.seconds);

  let player: YouTubePlayer | undefined;
  let active: (typeof cues)[number] | undefined;
  let seek: { seconds: number; expires: number } | undefined;
  let playbackTimer: number | undefined;
  let readyTimer: number | undefined;
  let generation = 0;
  let state: "idle" | "loading" | "ready" | "error" = "idle";
  let collapsed = false;

  function highlight(seconds: number) {
    const current = cues.findLast((cue) => cue.seconds <= seconds);
    if (active === current) return;
    active?.section.removeAttribute("data-video-active");
    active?.link?.removeAttribute("aria-current");
    active = current;
    active?.section.setAttribute("data-video-active", "");
    active?.link?.setAttribute("aria-current", "time");
  }

  function readTime() {
    if (state !== "ready" || !player) return;
    const seconds = player.getCurrentTime();
    if (!Number.isFinite(seconds)) return;
    if (seek && Math.abs(seek.seconds - seconds) > 0.75 && performance.now() < seek.expires) return;
    seek = undefined;
    highlight(seconds);
  }

  const updatePlayback = () => {
    window.clearInterval(playbackTimer);
    if (state !== "ready" || !player || document.hidden || !cues.length) return;

    const playback = player.getPlayerState();
    readTime();
    if (playback === PLAYING || (!content.hidden && [PAUSED, BUFFERING].includes(playback))) {
      // The API can keep the same state when the viewer scrubs while paused.
      playbackTimer = window.setInterval(readTime, playback === PLAYING ? 250 : 700);
    }
  };

  const fail = (attempt: number) => {
    if (attempt !== generation) return;
    generation += 1;
    state = "error";
    window.clearTimeout(readyTimer);
    window.clearInterval(playbackTimer);
    const restoreFocus = host.contains(document.activeElement) || document.activeElement === load;
    player?.destroy();
    player = undefined;
    host.replaceChildren();
    seek = undefined;
    highlight(-1);
    placeholder.hidden = false;
    load.removeAttribute("aria-disabled");
    load.textContent = panel.dataset.retry ?? "";
    status.textContent = panel.dataset.error ?? "";
    if (restoreFocus && !content.hidden) load.focus({ preventScroll: true });
  };

  const applyCollapse = () => {
    const hidden = narrow.matches && collapsed;
    content.hidden = hidden;
    toggle.textContent = (hidden ? panel.dataset.show : panel.dataset.hide) ?? "";
    toggle.setAttribute("aria-expanded", String(!hidden));
    updatePlayback();
  };

  frame.hidden = false;
  toggle.hidden = false;
  if (typeof ResizeObserver === "function") {
    panel.setAttribute("data-video-sticky", "");
    new ResizeObserver(() => {
      layout.style.setProperty("--video-offset", `${Math.ceil(panel.getBoundingClientRect().height)}px`);
    }).observe(panel);
  }
  toggle.addEventListener("click", () => {
    collapsed = !collapsed;
    applyCollapse();
  });
  narrow.addEventListener("change", applyCollapse);
  document.addEventListener("visibilitychange", updatePlayback);

  load.addEventListener("click", async () => {
    if (state === "loading" || state === "ready") return;
    const attempt = ++generation;
    state = "loading";
    load.setAttribute("aria-disabled", "true");
    status.textContent = panel.dataset.loading ?? "";

    try {
      const Player = await loadYouTubeApi();
      const mount = document.createElement("div");
      host.replaceChildren(mount);
      readyTimer = window.setTimeout(() => fail(attempt), 12_000);
      const instance = new Player(mount, {
        videoId,
        playerVars: { origin: location.origin, playsinline: 1 },
        events: {
          onReady: ({ target }) => {
            if (attempt !== generation) return;
            window.clearTimeout(readyTimer);
            player = target;
            state = "ready";
            const iframe = target.getIframe();
            iframe.title = panel.dataset.videoTitle ?? "";
            if (document.activeElement === load && !content.hidden) iframe.focus({ preventScroll: true });
            placeholder.hidden = true;
            status.textContent = "";
          },
          onStateChange: () => {
            if (attempt === generation) updatePlayback();
          },
          onError: () => fail(attempt),
        },
      });
      if (attempt === generation) player = instance;
      else instance.destroy();
    } catch {
      fail(attempt);
    }
  });

  for (const { link, seconds } of cues) {
    link?.addEventListener("click", (event) => {
      if (state !== "ready" || !player || event.button !== 0 ||
          event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

      seek = { seconds, expires: performance.now() + 1500 };
      try {
        player.seekTo(seconds, true);
      } catch {
        seek = undefined;
        return;
      }
      event.preventDefault();
      highlight(seconds);
      updatePlayback();
    });
  }
}
