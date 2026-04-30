const http = require("http");
const fs = require("fs");
const path = require("path");
const aiHandler = require("./api/ai");

const PORT = Number(process.env.PORT || 3000);
const ROOT = __dirname;

loadLocalEnv();

const server = http.createServer(async (req, res) => {
  if (req.url === "/api/ai") {
    return handleApi(req, res);
  }

  const filePath = req.url === "/" ? path.join(ROOT, "index.html") : path.join(ROOT, req.url || "");

  if (!filePath.startsWith(ROOT)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  fs.readFile(filePath, (error, content) => {
    if (error) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }

    res.writeHead(200, { "Content-Type": getContentType(filePath) });
    res.end(content);
  });
});

server.listen(PORT, () => {
  console.log(`Nova Flow hazir: http://localhost:${PORT}`);
});

function loadLocalEnv() {
  const envPath = path.join(ROOT, ".env.local");
  if (!fs.existsSync(envPath)) return;

  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);

  lines.forEach((line) => {
    const cleanLine = line.replace(/^\uFEFF/, "").trim();
    const match = cleanLine.match(/^([^#=]+)=(.*)$/);
    if (!match || process.env[match[1]]) return;
    process.env[match[1].trim()] = match[2].trim();
  });
}

function getContentType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const types = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8"
  };

  return types[ext] || "text/plain; charset=utf-8";
}

function handleApi(req, res) {
  if (req.method !== "POST") {
    req.body = {};
    return aiHandler(req, wrapResponse(res));
  }

  let rawBody = "";

  req.on("data", (chunk) => {
    rawBody += chunk;

    if (rawBody.length > 7000) {
      res.writeHead(413, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "İstek çok uzun." }));
      req.destroy();
    }
  });

  req.on("end", () => {
    try {
      req.body = rawBody ? JSON.parse(rawBody) : {};
    } catch (error) {
      req.body = {};
    }

    aiHandler(req, wrapResponse(res));
  });
}

function wrapResponse(res) {
  return {
    setHeader: (key, value) => res.setHeader(key, value),
    status(code) {
      res.statusCode = code;
      return this;
    },
    json(payload) {
      if (!res.headersSent) {
        res.setHeader("Content-Type", "application/json; charset=utf-8");
      }

      res.end(JSON.stringify(payload));
    }
  };
}
