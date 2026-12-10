import { renderMermaidSVG } from "beautiful-mermaid";

const calloutMarker = /^\[!([\w-]+)\]([+-])?[ \t]*/;
const wikiLink = /\[\[([^\[\]|\r\n]+)(?:\|([^\]\r\n]+))?\]\]/g;
const text = (value) => ({ type: "text", value });

function callout(node) {
  const [first, ...rest] = node.children;
  const opening = first?.type === "paragraph" ? first.children[0] : undefined;
  const marker = opening?.type === "text" ? calloutMarker.exec(opening.value) : null;
  if (!marker) return node;

  const type = marker[1].toLowerCase();
  const fold = marker[2];
  const inline = [text(opening.value.slice(marker[0].length)), ...first.children.slice(1)];
  const boundary = inline.findIndex((child) => child.type === "break" ||
    (child.type === "text" && child.value.includes("\n")));
  const title = boundary === -1 ? inline : inline.slice(0, boundary);
  const body = boundary === -1 ? [] : inline.slice(boundary + 1);
  const split = inline[boundary];
  if (split?.type === "text") {
    const newline = split.value.indexOf("\n");
    title.push(text(split.value.slice(0, newline)));
    body.unshift(text(split.value.slice(newline + 1)));
  }

  return {
    type: "lectureCallout",
    data: {
      hName: fold ? "details" : "aside",
      hProperties: { className: ["callout"], dataCallout: type, ...(fold === "+" && { open: true }) },
    },
    children: [
      {
        type: "calloutTitle",
        data: { hName: fold ? "summary" : "div", hProperties: { className: ["callout-title"] } },
        children: title.some(({ value, type }) => type !== "text" || value.trim())
          ? title
          : [text(type[0].toUpperCase() + type.slice(1))],
      },
      ...(body.length ? [{ ...first, children: body }] : []),
      ...rest,
    ],
  };
}

function renderDiagram(source, number, language) {
  const prefix = `mermaid-${number}-`;
  const svg = renderMermaidSVG(source, {
    bg: "var(--paper)",
    fg: "var(--ink)",
    transparent: true,
    font: "system-ui",
    padding: 18,
  });
  const width = Number(/<svg\b[^>]*\bwidth="([^"]+)"/.exec(svg)?.[1]);
  if (!Number.isFinite(width) || width <= 0) throw new Error("Missing diagram width.");
  const label = /^ru(?:-|$)/i.test(language) ? "Диаграмма Mermaid" : "Mermaid diagram";
  const markup = svg
    // Keep the renderer's CSS and remove remote font imports.
    .replace(/^[\t ]*@import[^\r\n]*\r?\n/gm, "")
    .replace(/^([\t ]*)(svg|text)(\s*\{)/gm, "$1.article-diagram $2$3")
    .replace(/([\s]id=")([^"]+)"/g, `$1${prefix}$2"`)
    .replace(/url\(#([^\)]+)\)/g, `url(#${prefix}$1)`);

  return {
    type: "html",
    value: `<figure class="article-diagram" tabindex="0" aria-label="${label}" ` +
      `style="--diagram-width:${Math.ceil(width)}px;--diagram-min-width:${Math.ceil(width * 0.85)}px">${markup}</figure>`,
  };
}

export function remarkLectureContent({ aliases, base }) {
  return (tree, file) => {
    let diagrams = 0;
    const language = file.data.astro?.frontmatter?.lang;
    const warn = (message, node) => console.warn(String(file.message(message, node)));

    function links(node) {
      const parts = [];
      let end = 0;
      for (const match of node.value.matchAll(wikiLink)) {
        const [, target, label = target] = match;
        const slug = Object.hasOwn(aliases, target.trim()) ? aliases[target.trim()] : undefined;
        if (match.index > end) parts.push(text(node.value.slice(end, match.index)));
        if (slug) {
          parts.push({ type: "link", url: `${base}/${encodeURIComponent(slug)}/`, children: [text(label.trim())] });
        } else {
          warn(`Unknown wiki alias "${target.trim()}".`, node);
          parts.push({
            type: "unresolvedWikiLink",
            data: { hName: "span", hProperties: { className: ["broken-wiki-link"] } },
            children: [text(match[0])],
          });
        }
        end = match.index + match[0].length;
      }
      if (!parts.length) return [node];
      if (end < node.value.length) parts.push(text(node.value.slice(end)));
      return parts;
    }

    function rewrite(parent, insideLink = false) {
      parent.children = parent.children.flatMap((child) => {
        if (child.type === "code" && child.lang?.toLowerCase() === "mermaid") {
          try {
            return renderDiagram(child.value, ++diagrams, language);
          } catch (error) {
            warn(`Mermaid diagram could not render: ${error.message}`, child);
            return child;
          }
        }
        if (child.type === "text" && !insideLink) return links(child);
        const node = child.type === "blockquote" ? callout(child) : child;
        if (node.children) rewrite(node, insideLink || ["link", "linkReference"].includes(node.type));
        return node;
      });
    }

    rewrite(tree);
  };
}
