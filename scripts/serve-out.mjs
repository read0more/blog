// 루트 배포가 기본이다. 하위 경로 빌드만 지정한 접두어를 벗긴다.
import { createServer } from "node:http";
import handler from "serve-handler";

const BASE = process.env.BASE_PATH ?? "";
const PORT = Number(process.env.PORT ?? 3000);

createServer((req, res) => {
  if (req.url === BASE) req.url = "/";
  else if (req.url.startsWith(BASE + "/")) req.url = req.url.slice(BASE.length);
  return handler(req, res, { public: "out" });
}).listen(PORT, () => {
  console.log(`http://localhost:${PORT}${BASE}/`);
});
