import { timestampSeconds, youtubeIdPattern, youtubeWatchUrl } from "./video.mjs";

const cueStart = /^<!--\s*video\s*:/;
const cue = /^<!--\s*video\s*:\s*([^\s]+)\s*-->$/;

export function remarkVideo() {
  return (tree, file) => {
    const article = file.data.astro?.frontmatter;
    const output = [];
    const usedTimes = new Set();
    let activeSection;
    let previousTime = -1;

    for (let index = 0; index < tree.children.length; index += 1) {
      const node = tree.children[index];
      const marker = node.type === "html" ? node.value.trim() : "";
      if (!cueStart.test(marker)) {
        (activeSection?.children ?? output).push(node);
        continue;
      }

      const stamp = cue.exec(marker)?.[1];
      const seconds = stamp === undefined ? undefined : timestampSeconds(stamp);
      if (seconds === undefined) {
        file.fail("Use a video timestamp in M:SS or H:MM:SS format.", node);
      }
      if (article?.layout !== "video" || !youtubeIdPattern.test(article.video?.youtubeId ?? "")) {
        file.fail("Video timestamps require layout: video and a YouTube video ID.", node);
      }
      const heading = tree.children[index + 1];
      if (heading?.type !== "heading") {
        file.fail("Place the video timestamp immediately before a Markdown heading.", node);
      }
      if (usedTimes.has(seconds)) file.fail(`Duplicate video timestamp: ${stamp}.`, node);
      if (seconds < previousTime) {
        const warning = file.message(`Video timestamp ${stamp} is out of playback order.`, node);
        // Astro's Markdown renderer does not forward VFile warnings to its logger.
        console.warn(String(warning));
      }
      usedTimes.add(seconds);
      previousTime = seconds;

      const action = /^ru(?:-|$)/i.test(article.lang) ? "Перейти ко времени" : "Jump to";
      const link = {
        type: "link",
        url: youtubeWatchUrl(article.video.youtubeId, seconds),
        data: { hProperties: { dataVideoSeek: seconds, ariaLabel: `${action} ${stamp}` } },
        children: [{ type: "text", value: stamp }],
      };
      activeSection = {
        type: "videoCue",
        data: { hName: "section", hProperties: { className: ["video-cue"], dataVideoStart: seconds } },
        children: [
          heading,
          { type: "paragraph", data: { hProperties: { className: ["video-timestamp"] } }, children: [link] },
        ],
      };
      output.push(activeSection);
      index += 1;
    }

    tree.children = output;
  };
}
