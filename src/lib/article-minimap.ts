const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const blocks = "pre, .table-scroll, .article-diagram, img";
const ignoreText = `${blocks}, svg, template, button, .code-copy-status`;

function paintArticle(canvas: HTMLCanvasElement, article: HTMLElement, bounds: DOMRect) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * pixelRatio);
  canvas.height = Math.round(height * pixelRatio);
  const ctx = canvas.getContext("2d");
  if (!ctx || !width || !height || !bounds.width || !bounds.height) return;

  const horizontal = (width - 4) / bounds.width;
  const vertical = height / bounds.height;
  ctx.scale(pixelRatio, pixelRatio);
  ctx.fillStyle = getComputedStyle(article).color;

  const draw = (rect: DOMRect, opacity: number, block = false) => {
    if (!rect.width || !rect.height) return;
    const height = Math.max(0.7, rect.height * vertical * (block ? 1 : 0.62));
    ctx.globalAlpha = opacity;
    ctx.fillRect(
      2 + (rect.left - bounds.left) * horizontal,
      (rect.top - bounds.top) * vertical,
      rect.width * horizontal,
      height,
    );
  };

  for (const block of article.querySelectorAll(blocks)) draw(block.getBoundingClientRect(), 0.19, true);

  const walker = document.createTreeWalker(article, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const parent = node.parentElement;
    if (!node.textContent?.trim() || !parent || parent.closest(ignoreText)) continue;
    range.selectNodeContents(node);
    const opacity = parent.closest("h1, h2, h3, h4, h5, h6") ? 0.69 : 0.32;
    for (const rect of range.getClientRects()) draw(rect, opacity);
  }
}

export function connectArticleMinimap(map: HTMLElement) {
  const layout = map.closest(".reading-layout");
  const article = layout?.querySelector<HTMLElement>(".article");
  const canvas = map.querySelector("canvas");
  const track = map.querySelector<HTMLElement>("[data-minimap-track]");
  const thumb = map.querySelector<HTMLElement>("[data-minimap-viewport]");
  const trigger = map.querySelector<HTMLButtonElement>("[data-minimap-trigger]");
  if (!article || !canvas || !track || !thumb || !trigger) return;

  const narrow = matchMedia("(max-width: 62rem)");
  const playerPanel = layout?.querySelector<HTMLElement>("[data-video-panel]");
  let first = 0;
  let last = 0;
  let visibleHeight = 0;
  let thumbHeight = 0;
  let travel = 0;
  let thumbTop = 0;
  let measureFrame = 0;
  let scrollFrame = 0;
  let idleTimer: number | undefined;
  let holdTimer: number | undefined;
  let pressed: { id: number; y: number; scroll: number; held: boolean } | undefined;
  let drag: { id: number; offset: number } | undefined;
  let ignoreClick = false;

  const updateThumb = () => {
    scrollFrame = 0;
    if (map.hidden || (narrow.matches && !map.hasAttribute("data-open"))) return;
    const progress = last > first ? clamp((window.scrollY - first) / (last - first), 0, 1) : 0;
    thumbTop = progress * travel;
    thumb.style.transform = `translateY(${thumbTop}px)`;
    track.setAttribute("aria-valuenow", String(Math.round(progress * 100)));
  };

  const close = () => {
    window.clearTimeout(idleTimer);
    trigger.tabIndex = 0;
    if (document.activeElement === track && narrow.matches && !map.hidden) trigger.focus({ preventScroll: true });
    map.removeAttribute("data-open");
    trigger.setAttribute("aria-expanded", "false");
    track.inert = narrow.matches;
  };

  const measure = () => {
    measureFrame = 0;
    const bounds = article.getBoundingClientRect();
    const viewport = window.innerHeight;
    const enabled = map.dataset.articleMinimap === "always" || bounds.height >= viewport * 4;
    map.hidden = !enabled;
    if (!enabled) {
      close();
      return;
    }

    const inset = narrow.matches ? playerPanel?.getBoundingClientRect().height ?? 0 : 0;
    const maxScroll = Math.max(0, (document.scrollingElement?.scrollHeight ?? viewport) - viewport);
    visibleHeight = Math.max(1, viewport - inset);
    first = clamp(window.scrollY + bounds.top - inset, 0, maxScroll);
    last = clamp(window.scrollY + bounds.bottom - viewport, first, maxScroll);

    if (narrow.matches && !map.hasAttribute("data-open")) return;
    const height = track.clientHeight;
    thumbHeight = last > first ? clamp(height * visibleHeight / bounds.height, Math.min(10, height), height) : height;
    travel = height - thumbHeight;
    thumb.style.height = `${thumbHeight}px`;
    track.setAttribute("aria-disabled", String(first === last));
    paintArticle(canvas, article, bounds);
    updateThumb();
  };

  const scheduleMeasure = () => {
    if (!measureFrame) measureFrame = requestAnimationFrame(measure);
  };

  const show = () => {
    if (map.hidden) return;
    window.clearTimeout(idleTimer);
    map.setAttribute("data-open", "");
    trigger.setAttribute("aria-expanded", "true");
    trigger.tabIndex = -1;
    track.inert = false;
    measure();
  };

  const scheduleClose = () => {
    window.clearTimeout(idleTimer);
    if (!narrow.matches || pressed || drag || track.matches(":focus-visible")) return;
    idleTimer = window.setTimeout(close, 3000);
  };

  const scrollTo = (top: number) => window.scrollTo(0, clamp(top, first, last));

  trigger.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    ignoreClick = false;
    pressed = { id: event.pointerId, y: event.clientY, scroll: window.scrollY, held: false };
    trigger.setPointerCapture(event.pointerId);
    holdTimer = window.setTimeout(() => {
      if (!pressed) return;
      pressed.held = true;
      show();
    }, 170);
  });
  trigger.addEventListener("pointermove", (event) => {
    if (pressed?.id !== event.pointerId || !pressed.held || !travel) return;
    scrollTo(pressed.scroll + (event.clientY - pressed.y) * (last - first) / travel);
  });
  const releaseTrigger = (event: PointerEvent) => {
    if (pressed?.id !== event.pointerId) return;
    window.clearTimeout(holdTimer);
    ignoreClick = pressed.held;
    pressed = undefined;
    scheduleClose();
  };
  trigger.addEventListener("pointerup", releaseTrigger);
  trigger.addEventListener("pointercancel", releaseTrigger);
  trigger.addEventListener("lostpointercapture", releaseTrigger);
  trigger.addEventListener("click", (event) => {
    if (ignoreClick && event.detail > 0) return;
    show();
    if (event.detail === 0) track.focus({ preventScroll: true });
    scheduleClose();
  });

  const trackPosition = (clientY: number) => clientY - track.getBoundingClientRect().top - track.clientTop;
  const seek = (position: number) => {
    if (travel) scrollTo(first + (last - first) * clamp(position / travel, 0, 1));
  };
  track.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0 || !travel) return;
    event.preventDefault();
    window.clearTimeout(idleTimer);
    track.setPointerCapture(event.pointerId);
    const position = trackPosition(event.clientY);
    const inside = position >= thumbTop && position <= thumbTop + thumbHeight;
    drag = { id: event.pointerId, offset: inside ? position - thumbTop : thumbHeight / 2 };
    if (!inside) seek(position - drag.offset);
  });
  track.addEventListener("pointermove", (event) => {
    if (drag?.id === event.pointerId) seek(trackPosition(event.clientY) - drag.offset);
  });
  const releaseTrack = (event: PointerEvent) => {
    if (drag?.id !== event.pointerId) return;
    drag = undefined;
    scheduleClose();
  };
  track.addEventListener("pointerup", releaseTrack);
  track.addEventListener("pointercancel", releaseTrack);
  track.addEventListener("lostpointercapture", releaseTrack);
  track.addEventListener("blur", scheduleClose);
  track.addEventListener("keydown", (event) => {
    if (!travel) return;
    const position: Record<string, number> = {
      ArrowUp: window.scrollY - 40,
      ArrowDown: window.scrollY + 40,
      ArrowLeft: window.scrollY - 40,
      ArrowRight: window.scrollY + 40,
      PageUp: window.scrollY - visibleHeight,
      PageDown: window.scrollY + visibleHeight,
      Home: first,
      End: last,
    };
    if (Object.hasOwn(position, event.key)) {
      event.preventDefault();
      scrollTo(position[event.key]);
    }
  });
  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && narrow.matches && map.hasAttribute("data-open")) close();
  });

  track.inert = narrow.matches;
  narrow.addEventListener("change", () => {
    window.clearTimeout(holdTimer);
    pressed = undefined;
    drag = undefined;
    close();
    scheduleMeasure();
  });
  window.addEventListener("resize", scheduleMeasure);
  window.addEventListener("scroll", () => {
    if (!scrollFrame) scrollFrame = requestAnimationFrame(updateThumb);
  }, { passive: true });
  const resize = new ResizeObserver(scheduleMeasure);
  resize.observe(article);
  resize.observe(track);
  if (playerPanel) resize.observe(playerPanel);
  new MutationObserver(scheduleMeasure).observe(document.documentElement, { attributeFilter: ["data-theme"] });
  void document.fonts.ready.then(scheduleMeasure);
  scheduleMeasure();
}
