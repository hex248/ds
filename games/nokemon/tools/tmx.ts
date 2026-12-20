// reads and writes the tiled maps in maps/: orthogonal, 16x16, one tileset, csv layers ("ground" and
// "over") and one object layer ("objects"). only what the game uses is kept.

export type Props = Record<string, string>;

export interface MapObject {
  id: number;
  name: string;
  type: string;
  /** in tiles; points are in pixels in tiled but always snap to the grid here */
  x: number;
  y: number;
  w: number;
  h: number;
  props: Props;
}

export interface TiledMap {
  width: number;
  height: number;
  /** the tileset's .tsx, relative to the map */
  tileset: string;
  props: Props;
  /** tile ids (0 for none, else the tile's index + 1), row by row */
  layers: Record<string, number[]>;
  objects: MapObject[];
}

const TILE = 16;
const FIRST_GID = 1;
// tiled keeps flips in the top bits of a gid; the game doesn't flip map tiles
const GID_MASK = 0x0fffffff;

const attr = (tag: string, name: string) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];
const unescape = (s: string) =>
  s
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
const escape = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function properties(xml: string): Props {
  const props: Props = {};
  for (const m of xml.matchAll(/<property\s[^>]*?\/?>/g)) {
    const name = attr(m[0], "name");
    const value = attr(m[0], "value");
    if (name !== undefined) props[name] = unescape(value ?? "");
  }
  return props;
}

export function readTmx(xml: string): TiledMap {
  const mapTag = xml.match(/<map\s[^>]*>/)?.[0] ?? "";
  const width = Number(attr(mapTag, "width"));
  const height = Number(attr(mapTag, "height"));
  const tilesetTag = xml.match(/<tileset\s[^>]*>/)?.[0] ?? "";
  if (Number(attr(tilesetTag, "firstgid")) !== FIRST_GID) throw new Error("maps use one tileset, with firstgid 1");
  // the map's own properties come before its first tileset
  const head = xml.slice(0, xml.indexOf("<tileset"));
  const layers: Record<string, number[]> = {};
  for (const m of xml.matchAll(/<layer\s[^>]*>[\s\S]*?<\/layer>/g)) {
    const name = attr(m[0], "name") as string;
    const csv = m[0].match(/<data encoding="csv">([\s\S]*?)<\/data>/)?.[1];
    if (csv === undefined) throw new Error(`layer "${name}" isn't csv: save the map with csv layer format`);
    layers[name] = csv
      .split(",")
      .map((v) => v.trim())
      .filter((v) => v !== "")
      .map((v) => {
        const gid = Number(v) & GID_MASK;
        return gid ? gid - FIRST_GID + 1 : 0;
      });
    if (layers[name].length !== width * height) throw new Error(`layer "${name}" has the wrong size`);
  }
  const objects: MapObject[] = [];
  for (const m of xml.matchAll(/<object\s[^>]*?(?:\/>|>[\s\S]*?<\/object>)/g)) {
    const tag = m[0].match(/<object\s[^>]*?\/?>/)?.[0] ?? "";
    const px = Number(attr(tag, "x"));
    const py = Number(attr(tag, "y"));
    const pw = Number(attr(tag, "width") ?? 0);
    const ph = Number(attr(tag, "height") ?? 0);
    objects.push({
      id: Number(attr(tag, "id")),
      name: unescape(attr(tag, "name") ?? ""),
      type: attr(tag, "type") ?? attr(tag, "class") ?? "",
      x: Math.floor(px / TILE),
      y: Math.floor(py / TILE),
      w: Math.max(1, Math.round(pw / TILE)),
      h: Math.max(1, Math.round(ph / TILE)),
      props: properties(m[0]),
    });
  }
  return { width, height, tileset: attr(tilesetTag, "source") as string, props: properties(head), layers, objects };
}

function propertiesXml(props: Props, indent: string) {
  const entries = Object.entries(props);
  if (!entries.length) return "";
  return [
    `${indent}<properties>`,
    ...entries.map(([k, v]) => `${indent} <property name="${escape(k)}" value="${escape(v)}"/>`),
    `${indent}</properties>`,
  ].join("\n");
}

export function writeTmx(map: TiledMap) {
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<map version="1.10" tiledversion="1.11.0" orientation="orthogonal" renderorder="right-down" width="${map.width}" height="${map.height}" tilewidth="${TILE}" tileheight="${TILE}" infinite="0" nextlayerid="${Object.keys(map.layers).length + 2}" nextobjectid="${map.objects.length + 1}">`,
    propertiesXml(map.props, " "),
    ` <tileset firstgid="${FIRST_GID}" source="${escape(map.tileset)}"/>`,
  ];
  Object.entries(map.layers).forEach(([name, data], i) => {
    lines.push(` <layer id="${i + 1}" name="${name}" width="${map.width}" height="${map.height}">`);
    lines.push('  <data encoding="csv">');
    const rows: string[] = [];
    for (let y = 0; y < map.height; y++) rows.push(data.slice(y * map.width, (y + 1) * map.width).join(","));
    lines.push(rows.join(",\n"));
    lines.push("</data>");
    lines.push(" </layer>");
  });
  lines.push(` <objectgroup id="${Object.keys(map.layers).length + 1}" name="objects">`);
  map.objects.forEach((o, i) => {
    const size =
      o.w > 1 || o.h > 1 || o.type === "trigger"
        ? ` width="${o.w * TILE}" height="${o.h * TILE}"`
        : ` width="${TILE}" height="${TILE}"`;
    const props = propertiesXml(o.props, "   ");
    const open = `  <object id="${i + 1}" name="${escape(o.name)}" type="${escape(o.type)}" x="${o.x * TILE}" y="${o.y * TILE}"${size}`;
    lines.push(props ? `${open}>\n${props}\n  </object>` : `${open}/>`);
  });
  lines.push(" </objectgroup>");
  lines.push("</map>");
  return `${lines.filter((l) => l !== "").join("\n")}\n`;
}
