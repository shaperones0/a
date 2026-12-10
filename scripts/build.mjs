import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, realpathSync, renameSync, rmSync, rmdirSync } from "node:fs";
import { isAbsolute, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { validate } from "./validate.mjs";

const root = realpathSync(fileURLToPath(new URL("../", import.meta.url)));
const release = join(root, ".release");
const output = join(root, "dist");
const previous = join(release, "previous");
const lock = join(release, "build.lock");

function verifyPath(path) {
  const parent = realpathSync(join(path, ".."));
  const actual = existsSync(path) ? realpathSync(path) : parent;
  const location = relative(root, actual);
  if (isAbsolute(location) || location === ".." || location.startsWith(`..${sep}`)) {
    throw new Error(`Release path is outside the project: ${path}`);
  }
}

function build() {
  mkdirSync(release, { recursive: true });
  verifyPath(release);
  try {
    mkdirSync(lock);
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
    throw new Error("A build is in progress. If a previous build was interrupted, remove the empty .release/build.lock directory before retrying.");
  }

  let staging;
  try {
    verifyPath(output);
    verifyPath(previous);
    if (existsSync(previous)) {
      if (existsSync(output)) rmSync(previous, { recursive: true });
      else renameSync(previous, output);
    }

    staging = mkdtempSync(join(release, "stage-"));
    const candidate = join(staging, "site");
    const astro = join(root, "node_modules", "astro", "bin", "astro.mjs");
    const result = spawnSync(process.execPath, [astro, "build", "--outDir", candidate], {
      cwd: root,
      stdio: "inherit",
    });
    if (result.error) throw result.error;
    if (result.status !== 0) throw new Error("Astro could not build the release.");

    const licenses = join(candidate, "licenses");
    mkdirSync(licenses);
    copyFileSync(join(root, "node_modules", "@fontsource-variable", "literata", "LICENSE"), join(licenses, "Literata-OFL.txt"));
    copyFileSync(join(root, "node_modules", "@lucide", "astro", "LICENSE"), join(licenses, "Lucide.txt"));
    copyFileSync(join(root, "node_modules", "beautiful-mermaid", "LICENSE"), join(licenses, "Beautiful-Mermaid.txt"));
    validate(candidate);
    verifyPath(candidate);

    if (existsSync(output)) renameSync(output, previous);
    try {
      renameSync(candidate, output);
    } catch (error) {
      if (existsSync(previous)) renameSync(previous, output);
      throw error;
    }
    if (existsSync(previous)) rmSync(previous, { recursive: true });
  } finally {
    try {
      if (staging) {
        verifyPath(staging);
        rmSync(staging, { recursive: true });
      }
    } finally {
      rmdirSync(lock);
    }
  }
}

try {
  build();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
