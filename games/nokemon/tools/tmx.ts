// reads and writes the tiled maps in maps/: orthogonal on a 16x16 grid, with no tile layers. the
// "shapes" object layer says what the tools paint (forests, water, paths, houses and the rest, see
// tools/paint/scene.ts) and the "objects" layer holds what the game runs (warps, npcs, signs, triggers,
// lights, the start). an image layer shows the painted map underneath, for editing in tiled.

export type Props = Record<string, string>;

export type Point = [number, number];

export interface MapObject {
  id: number;
  name: string;
  type: string;
  /** in tiles, snapped to the grid */
  x: number;
  y: number;
  w: number;
  h: number;
  /** in pixels, as tiled has them */
  px: number;
  py: number;
  pw: number;
  ph: number;
  /** polygons and polylines: their points in pixels, relative to the map */
  points?: Point[];
  shape: "rect" | "polygon" | "polyline" | "point";
  props: Props;
}

export interface TiledMap {
  width: number;
  height: number;
  props: Props;
  /** the painting's shapes */
  shapes: MapObject[];
  /** what the game runs */
  objects: MapObject[];
  /** the painted map for tiled to show, relative to the map file, and where it sits */
  preview?: { source: string; x: number; y: number; w: number; h: number };
}

export const TILE = 16;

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

function readObjects(xml: string) {
  const objects: MapObject[] = [];
  for (const m of xml.matchAll(/<object\s[^>]*?(?:\/>|>[\s\S]*?<\/object>)/g)) {
    const tag = m[0].match(/<object\s[^>]*?\/?>/)?.[0] ?? "";
    const px = Number(attr(tag, "x"));
    const py = Number(attr(tag, "y"));
    const pw = Number(attr(tag, "width") ?? 0);
    const ph = Number(attr(tag, "height") ?? 0);
    const poly = m[0].match(/<(polygon|polyline)\s[^>]*points="([^"]*)"/);
    const points = poly?.[2]
      .trim()
      .split(/\s+/)
      .map((p) => {
        const [x, y] = p.split(",").map(Number);
        return [px + x, py + y] as Point;
      });
    const shape = poly ? (poly[1] as "polygon" | "polyline") : /<point\s*\/>/.test(m[0]) ? "point" : "rect";
    objects.push({
      id: Number(attr(tag, "id")),
      name: unescape(attr(tag, "name") ?? ""),
      type: attr(tag, "type") ?? attr(tag, "class") ?? "",
      x: Math.floor(px / TILE),
      y: Math.floor(py / TILE),
      w: Math.max(1, Math.round(pw / TILE)),
      h: Math.max(1, Math.round(ph / TILE)),
      px,
      py,
      pw,
      ph,
      points,
      shape,
      props: properties(m[0]),
    });
  }
  return objects;
}

export function readTmx(xml: string): TiledMap {
  const mapTag = xml.match(/<map\s[^>]*>/)?.[0] ?? "";
  if (/<layer\s|<tileset\s/.test(xml)) throw new Error("maps are painted from shapes now: no tilesets or tile layers");
  const head = xml.slice(0, xml.search(/<(objectgroup|imagelayer)\s/));
  const group = (name: string) =>
    [...xml.matchAll(/<objectgroup\s[^>]*>[\s\S]*?<\/objectgroup>/g)].find((g) => attr(g[0], "name") === name)?.[0] ??
    "";
  return {
    width: Number(attr(mapTag, "width")),
    height: Number(attr(mapTag, "height")),
    props: properties(head),
    shapes: readObjects(group("shapes")),
    objects: readObjects(group("objects")),
  };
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

function objectXml(o: MapObject, id: number) {
  const props = propertiesXml(o.props, "   ");
  const head = `  <object id="${id}" name="${escape(o.name)}" type="${escape(o.type)}" x="${o.px}" y="${o.py}"`;
  const inner: string[] = [];
  let size = "";
  if (o.shape === "rect") size = ` width="${o.pw}" height="${o.ph}"`;
  if (o.shape === "point") inner.push("   <point/>");
  if (o.points)
    inner.push(`   <${o.shape} points="${o.points.map(([x, y]) => `${x - o.px},${y - o.py}`).join(" ")}"/>`);
  if (props) inner.unshift(props);
  return inner.length ? `${head}${size}>\n${inner.join("\n")}\n  </object>` : `${head}${size}/>`;
}

export function writeTmx(map: TiledMap) {
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<map version="1.10" tiledversion="1.11.0" orientation="orthogonal" renderorder="right-down" width="${map.width}" height="${map.height}" tilewidth="${TILE}" tileheight="${TILE}" infinite="0" nextlayerid="4" nextobjectid="${map.shapes.length + map.objects.length + 1}">`,
    propertiesXml(map.props, " "),
  ];
  if (map.preview) {
    const p = map.preview;
    lines.push(
      ` <imagelayer id="1" name="painted" locked="1" offsetx="${p.x}" offsety="${p.y}">`,
      `  <image source="${escape(p.source)}" width="${p.w}" height="${p.h}"/>`,
      " </imagelayer>",
    );
  }
  let id = 1;
  for (const [layer, name, objects] of [
    [2, "shapes", map.shapes],
    [3, "objects", map.objects],
  ] as const) {
    lines.push(` <objectgroup id="${layer}" name="${name}">`);
    for (const o of objects) lines.push(objectXml(o, id++));
    lines.push(" </objectgroup>");
  }
  lines.push("</map>");
  return `${lines.filter((l) => l !== "").join("\n")}\n`;
}
