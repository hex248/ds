// serves the nokémon art bible on 0.0.0.0:3000: the page from here, its images from build/bible
// (run build.sh first)
import { join } from "node:path";

const images = join(import.meta.dir, "../../build/bible");
const types: Record<string, string> = { html: "text/html", png: "image/png", gif: "image/gif", mp3: "audio/mpeg" };

Bun.serve({
  hostname: "0.0.0.0",
  port: 3000,
  async fetch(req) {
    const name = new URL(req.url).pathname.slice(1) || "index.html";
    if (!/^[\w.-]+\.(html|png|gif|mp3)$/.test(name)) return new Response("not found", { status: 404 });
    const file = Bun.file(name === "index.html" ? join(import.meta.dir, name) : join(images, name));
    if (!(await file.exists())) return new Response("not found", { status: 404 });
    const type = types[name.split(".").pop() as string];
    const headers = { "content-type": type, "cache-control": "no-store", "accept-ranges": "bytes" };
    // players seek by asking for part of the file (safari won't play one that can't be)
    const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.get("range") ?? "");
    if (range && Number(range[1]) < file.size) {
      const from = Number(range[1]);
      const to = Math.min(range[2] ? Number(range[2]) : file.size - 1, file.size - 1);
      const part = file.slice(from, to + 1);
      return new Response(part, {
        status: 206,
        headers: { ...headers, "content-range": `bytes ${from}-${to}/${file.size}` },
      });
    }
    return new Response(file, { headers });
  },
});
console.log("art bible on http://0.0.0.0:3000");
