// Serve only the public example and library modules, on the local machine.
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";

const root = new URL("../", import.meta.url);
const types = { js: "text/javascript", html: "text/html", css: "text/css" };
const server = createServer(async (request, response) => {
  const route = request.url;
  if (route === "/") {
    response.writeHead(302, { Location: "/examples/index.html" }).end();
    return;
  }
  if (!/^\/(?:examples\/(?:index\.html|style\.css|[\w-]+\.js)|src\/[\w-]+\.js)$/.test(route)) {
    response.writeHead(404).end();
    return;
  }
  try {
    const data = await readFile(new URL(route.slice(1), root));
    response.writeHead(200, {
      "Content-Type": types[route.split(".").pop()] + "; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    });
    response.end(data);
  } catch {
    response.writeHead(404).end();
  }
});

server.listen(0, "127.0.0.1", () => {
  console.log("AutoCallout.js  http://127.0.0.1:" + server.address().port + "/");
});
