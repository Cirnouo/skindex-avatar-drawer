import { object, positive, repository } from "../release-source.ts";

const base = `https://github.com/${repository}/releases/download/`;
const archive = (tag: string, target: string) =>
  `skindex-avatar-drawer-${tag}-${target}.zip`;

export function validateRelease(tag: string, raw: unknown) {
  const r = object(raw);
  if (
    !/^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(tag) ||
    r.tag_name !== tag ||
    r.immutable !== true ||
    r.draft !== false ||
    r.prerelease !== false ||
    !r.published_at ||
    !Array.isArray(r.assets) ||
    r.assets.length !== 3
  )
    throw new Error("Expected an immutable stable release");
  const assets = r.assets.map(object);
  for (const name of [
    archive(tag, "chromium"),
    archive(tag, "firefox"),
    "SHA256SUMS.txt",
  ]) {
    const asset = assets.find((a) => a.name === name);
    if (
      asset?.state !== "uploaded" ||
      asset.browser_download_url !== `${base}${tag}/${name}`
    )
      throw new Error(`Missing or unexpected release asset: ${name}`);
    positive(asset.size);
  }
}

export function updatePage(source: string, previous: string, tag: string) {
  const [chrome, edge] =
    previous === "v0.1.1" ? ["chrome", "edge"] : ["chromium", "chromium"];
  const downloads = /<a href="[^"]+\/releases\/download\/[^"]+"[^>]*>.*?<\/a>/g;
  // Older overviews have a Firefox ZIP badge before the three browser rows.
  const hasFirefoxBadge = source.match(downloads)?.[1]?.includes("<img ");
  const badges = hasFirefoxBadge ? [chrome, "firefox"] : [chrome];
  const targets = [...badges, chrome, edge, "firefox"];
  let index = 0;
  const updated = source.replace(downloads, (link) => {
    const target = targets[index++];
    if (!target) throw new Error("Unexpected download link");
    const from = archive(previous, target);
    const next = target === "firefox" ? target : "chromium";
    const to = archive(tag, next);
    const href = `${base}${previous}/${from}`;
    if (
      !link.startsWith(`<a href="${href}"`) ||
      (index <= badges.length
        ? !link.includes("<img ")
        : !link.includes(`title="${from}">${target}.zip</a>`))
    )
      throw new Error("Invalid README download link");
    return link
      .replace(href, `${base}${tag}/${to}`)
      .replace(`title="${from}"`, `title="${to}"`)
      .replace(`${target}.zip</a>`, `${next}.zip</a>`)
      .replace(`${target}.zip" width=`, `${next}.zip" width=`);
  });
  if (index !== targets.length)
    throw new Error("Missing README download links");
  return updated;
}
