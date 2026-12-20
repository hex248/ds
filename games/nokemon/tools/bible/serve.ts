// serves the nokémon art bible on 0.0.0.0:3000: the page from here, its images from build/bible
// (run build.sh first)
import { join } from "node:path";

const images = join(import.meta.dir, "../../build/bible");
const types: Record<string, string> = { html: "text/html", png: "image/png", gif: "image/gif" };

Bun.serve({
  hostname: "0.0.0.0",
  port: 3000,
  async fetch(req) {
    const name = new URL(req.url).pathname.slice(1) || "index.html";
    if (!/^[\w.-]+\.(html|png|gif)$/.test(name)) return new Response("not found", { status: 404 });
    const file = Bun.file(name === "index.html" ? join(import.meta.dir, name) : join(images, name));
    if (!(await file.exists())) return new Response("not found", { status: 404 });
    const type = types[name.split(".").pop() as string];
    return new Response(file, { headers: { "content-type": type, "cache-control": "no-store" } });
  },
});
console.log("art bible on http://0.0.0.0:3000");
