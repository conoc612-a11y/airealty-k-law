// 디스크 문서 저장소 — 공유 저장소(Supabase)와 같은 get/put 모양을 디스크 JSON으로 구현한다.
// 한 번 실행하고 끝나는 스킬(CLI)처럼 메모리 캐시가 남지 않는 실행에서 조문·판례 본문을 다음 호출까지 보관한다.
// 만료 시각은 원본 캐시 규칙(upstream.js·prepared_documents.js)이 정한 값을 그대로 따른다. 인증값이 섞인 값은 writeDisk가 거른다.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, unlinkSync } from "node:fs";
import { join } from "node:path";
import { cacheDir, readDisk, writeDisk } from "./diskcache.js";

const BUCKET = "documents";
const MAX_BYTES = 512 * 1024;
const fileKey = (key) => createHash("sha256").update(String(key)).digest("hex");

export function createDiskDocumentStore({ bucket = BUCKET, maxBytes = MAX_BYTES } = {}) {
  return {
    // fallbackKeys 는 공유 저장소에서 다음 조회를 미리 당기는 힌트일 뿐이므로 여기서는 쓰지 않는다(다른 키의 값을 돌려주면 안 된다).
    async get(key) {
      const hit = readDisk(bucket, fileKey(key));
      const v = hit?.value;
      if (!v || v.key !== key || !Number.isSafeInteger(v.expiresAt) || v.expiresAt <= Date.now()) return null;
      return { data: v.data, expiresAt: v.expiresAt };
    },
    async put(key, data, savedAt, expiresAt) {
      if (!(expiresAt > Date.now())) return;
      const value = { key, data, expiresAt };
      if (Buffer.byteLength(JSON.stringify(value)) > maxBytes) return;
      writeDisk(bucket, fileKey(key), value, savedAt);
    },
  };
}

/** 만료됐거나 깨진 문서 파일을 지운다. 지운 개수를 돌려준다. */
export function pruneDiskDocuments({ bucket = BUCKET, now = Date.now() } = {}) {
  const dir = join(cacheDir(), bucket);
  let names = [];
  try { names = readdirSync(dir); } catch { return 0; }
  let removed = 0;
  for (const name of names) {
    if (!name.endsWith(".json")) continue;
    const p = join(dir, name);
    let expired = true;
    try { expired = !(JSON.parse(readFileSync(p, "utf8"))?.value?.expiresAt > now); } catch {}
    if (expired) { try { unlinkSync(p); removed++; } catch {} }
  }
  return removed;
}
