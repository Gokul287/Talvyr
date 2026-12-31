// Development preview only. Spring Boot can serve dashboard/ unchanged later.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";

const files = new Map([
  ["/", ["index.html", "text/html"]],
  ["/app.mjs", ["app.mjs", "text/javascript"]],
  ["/report.mjs", ["report.mjs", "text/javascript"]],
  ["/example.json", ["example.json", "application/json"]],
  ["/styles.css", ["styles.css", "text/css"]],
]);
const server = createServer(async (request, response) => {
  const entry = files.get(request.url);
  if (request.method !== "GET" || !entry) {
    response.writeHead(404).end("Not found");
    return;
  }
  try {
    const body = await readFile(
      new URL(`../dashboard/${entry[0]}`, import.meta.url),
    );
    response
      .writeHead(200, {
        "Content-Type": `${entry[1]}; charset=utf-8`,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy":
          "default-src 'self'; script-src 'self'; style-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
      })
      .end(body);
  } catch {
    response.writeHead(500).end("Unable to read dashboard files");
  }
});
server.listen(4173, "127.0.0.1", () =>
  console.log("Talvyr dashboard: http://127.0.0.1:4173"),
);
server.on("error", (error) => {
  console.error(error.message);
  process.exitCode = 1;
});
