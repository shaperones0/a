import { createYouTubeFrame, loadYouTubeApi, type YouTubePlayer } from "./youtube-player";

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
  const reload = panel.querySelector<HTMLButtonElement>("[data-video-reload]");
  const toggle = panel.querySelector<HTMLButtonElement>("[data-video-toggle]");
  const status = panel.querySelector<HTMLElement>("[data-video-status]");
  const content = panel.querySelector<HTMLElement>("[data-video-content]");
  const videoId = panel.dataset.videoId;
  if (!layout || !host || !frame || !placeholder || !load || !reload || !toggle || !status || !content || !videoId) return;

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
  let connected = false;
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
    if (!connected || !player) return;
    const seconds = player.getCurrentTime();
    if (!Number.isFinite(seconds)) return;
    if (seek && Math.abs(seek.seconds - seconds) > 0.75 && performance.now() < seek.expires) return;
    seek = undefined;
    highlight(seconds);
  }

  const updatePlayback = () => {
    window.clearInterval(playbackTimer);
    if (!connected || !player || document.hidden || !cues.length) return;

    const playback = player.getPlayerState();
    readTime();
    if (playback === PLAYING || (!content.hidden && [PAUSED, BUFFERING].includes(playback))) {
      // The API can keep the same state when the viewer scrubs while paused.
      playbackTimer = window.setInterval(readTime, playback === PLAYING ? 250 : 700);
    }
  };

  const showError = (attempt: number, message: string | undefined) => {
    if (attempt !== generation) return;
    connected = false;
    window.clearTimeout(readyTimer);
    window.clearInterval(playbackTimer);
    seek = undefined;
    highlight(-1);
    status.textContent = message ?? "";
    reload.hidden = false;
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

  const showPlayer = () => {
    const attempt = ++generation;
    window.clearTimeout(readyTimer);
    window.clearInterval(playbackTimer);
    connected = false;
    seek = undefined;
    highlight(-1);
    player?.destroy();
    player = undefined;
    const focusPlayer = document.activeElement === load || document.activeElement === reload;
    const iframe = createYouTubeFrame(videoId, panel.dataset.videoTitle ?? "");
    const syncError = () => showError(attempt, panel.dataset.syncError);
    // An iframe can still contain an initial document or a browser-supplied placeholder.
    const canConnect = () => iframe.isConnected && !iframe.hasAttribute("srcdoc") && iframe.contentDocument === null;

    const connect = async () => {
      if (!canConnect()) return;
      iframe.removeEventListener("load", connect);
      try {
        const Player = await loadYouTubeApi();
        if (attempt !== generation) return;
        if (!canConnect()) {
          syncError();
          return;
        }
        player = new Player(iframe, {
          events: {
            onReady: ({ target }) => {
              if (attempt !== generation) return;
              window.clearTimeout(readyTimer);
              player = target;
              connected = true;
              status.textContent = "";
              reload.hidden = true;
              updatePlayback();
            },
            onStateChange: () => {
              if (attempt === generation) updatePlayback();
            },
            onError: () => showError(attempt, panel.dataset.error),
          },
        });
      } catch {
        syncError();
      }
    };

    status.textContent = "";
    reload.hidden = true;
    iframe.addEventListener("load", connect);
    readyTimer = window.setTimeout(syncError, 15_000);
    host.replaceChildren(iframe);
    placeholder.hidden = true;
    if (focusPlayer && !content.hidden) iframe.focus({ preventScroll: true });
  };
  load.addEventListener("click", showPlayer, { once: true });
  reload.addEventListener("click", showPlayer);

  for (const { link, seconds } of cues) {
    link?.addEventListener("click", (event) => {
      if (!connected || !player || event.button !== 0 ||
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
