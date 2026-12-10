import { readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parse } from "parse5";
import { BASE_PATH, SITE_ORIGIN } from "../site.config.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));

function documentUrl(file) {
  const path = file.split("/").map(encodeURIComponent).join("/");
  return new URL(`${BASE_PATH}/${path.replace(/(^|\/)index\.html$/, "$1")}`, SITE_ORIGIN);
}

function* nodesOf(node) {
  yield node;
  for (const child of node.childNodes ?? []) yield* nodesOf(child);
}

export function validate(directory) {
  const files = new Set(
    readdirSync(directory, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => relative(directory, join(entry.parentPath, entry.name)).split(sep).join("/")),
  );
  const errors = [];
  const documents = new Map();
  const references = [];

  const requiredFiles = [
    "index.html", "404.html", ".nojekyll", "licenses/Literata-OFL.txt", "licenses/Lucide.txt", "licenses/Beautiful-Mermaid.txt",
  ];
  for (const required of requiredFiles) {
    if (!files.has(required)) errors.push(`Missing release file: ${required}`);
  }

  for (const file of files) {
    if (!file.endsWith(".html")) continue;
    const url = documentUrl(file);
    const html = parse(readFileSync(join(directory, file), "utf8"));
    const nodes = [...nodesOf(html)];
    const ids = new Set();
    const metadata = new Map();
    const canonicals = [];
    documents.set(file, ids);

    for (const { tagName, attrs = [] } of nodes) {
      const attributes = Object.fromEntries(attrs.map(({ name, value }) => [name, value]));
      if (attributes.id) {
        if (ids.has(attributes.id)) errors.push(`${file}: duplicate element ID "${attributes.id}".`);
        ids.add(attributes.id);
      }

      if (tagName === "meta") {
        metadata.set(attributes.name ?? attributes.property, attributes.content);
        if (attributes.property === "og:image") references.push({ file, url, value: attributes.content });
      }
      if (tagName === "link" && attributes.rel === "canonical") canonicals.push(attributes.href);

      for (const attribute of ["href", "src", "poster"]) {
        if (attributes[attribute]) references.push({ file, url, value: attributes[attribute] });
      }
    }

    const headings = nodes.filter(({ tagName }) => tagName === "h1");
    if (headings.length !== 1) errors.push(`${file}: expected one h1, found ${headings.length}.`);
    if (file === "404.html") continue;
    if (canonicals.length !== 1 || canonicals[0] !== url.href) {
      errors.push(`${file}: expected canonical URL "${url.href}".`);
    }
    for (const name of ["description", "og:url", "og:type", "og:title", "og:description"]) {
      if (!metadata.get(name)?.trim()) errors.push(`${file}: missing ${name} metadata.`);
    }
    if (metadata.get("og:url") !== url.href) errors.push(`${file}: social URL must match the canonical URL.`);
  }

  for (const file of files) {
    if (!file.endsWith(".css")) continue;
    const css = readFileSync(join(directory, file), "utf8");
    for (const match of css.matchAll(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^\s)]*))\s*\)/g)) {
      references.push({ file, url: documentUrl(file), value: match[1] ?? match[2] ?? match[3] });
    }
  }

  for (const { file, url, value } of references) {
    if (!value) continue;
    try {
      const target = new URL(value, url);
      if (target.origin !== url.origin) continue;
      if (!target.pathname.startsWith(`${BASE_PATH}/`)) {
        errors.push(`${file}: "${value}" is outside ${BASE_PATH}/.`);
        continue;
      }
      const path = target.pathname.slice(BASE_PATH.length + 1).split("/").map((segment) => {
        const decoded = decodeURIComponent(segment);
        if (/[/\\]/.test(decoded)) throw new Error("Encoded path separator");
        return decoded;
      }).join("/");
      const destination = path.endsWith("/") || !path ? `${path}index.html` : path;
      if (!files.has(destination)) {
        errors.push(`${file}: "${value}" references missing output "${destination}".`);
      } else if (target.hash && documents.has(destination) &&
          !documents.get(destination).has(decodeURIComponent(target.hash.slice(1)))) {
        errors.push(`${file}: "${value}" references a missing fragment.`);
      }
    } catch {
      errors.push(`${file}: invalid URL "${value}".`);
    }
  }

  if (errors.length) throw new Error(`Release validation failed:\n${errors.join("\n")}`);
  console.log(`Validated ${documents.size} HTML pages and ${files.size} release files at ${BASE_PATH}/.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    validate(join(root, "dist"));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
