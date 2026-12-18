// 스킬 속도(디스크 문서 저장소·사전 백그라운드 끄기)와 정확도(호 가지번호·사건번호 정규화) 회귀 테스트. 모의 fetch, 네트워크 없음.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const dir = mkdtempSync(join(tmpdir(), "lawmcp-skill-test-"));
process.env.LAWMCP_CACHE_DIR = dir; // dictionary.js 는 가져올 때 폴더를 정하므로 먼저 둔다

const { _setApiKey } = await import("../src/keys.js");
const { _test: drfTest } = await import("../src/drf.js");
const { cache } = await import("../src/cache.js");
const { service, setDocumentStore } = await import("../src/upstream.js");
const { createDiskDocumentStore, pruneDiskDocuments } = await import("../src/disk_document_store.js");
const { ensureDictionary, dictionaryNeedsRefresh, _setDictionary } = await import("../src/dictionary.js");
const { articleUnits, buildArticle } = await import("../src/articles.js");
const { parseArticleRef, itemMatches, subitemMatches, parseItemNo } = await import("../src/jo.js");
const { caseNoFromInput, caseNosInField } = await import("../src/casenos.js");

const fixture = (name) => JSON.parse(readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url), "utf8"));

test("디스크 문서 저장소: 새 프로세스처럼 메모리를 비워도 조문 본문은 다시 부르지 않는다", async () => {
  _setApiKey("FAKEKEY123456"); drfTest.reset(); cache.clear();
  const body = fixture("eflaw_body_id_jo15");
  let calls = 0; const orig = globalThis.fetch;
  globalThis.fetch = async () => { calls++; return new Response(JSON.stringify(body), { status: 200 }); };
  setDocumentStore(createDiskDocumentStore());
  try {
    const params = { ID: "000000", JO: "001500" };
    const a = await service("eflaw", params, { ttl: 60_000 });
    assert.equal(calls, 1); assert.equal(a.hit, false);
    cache.clear(); // 스킬의 다음 호출 = 메모리 캐시 없음
    const b = await service("eflaw", params, { ttl: 60_000 });
    assert.equal(calls, 1, "두 번째 호출은 디스크에서"); assert.equal(b.hit, true);
    assert.deepEqual(b.data, a.data);
    const files = readdirSync(join(dir, "documents"));
    assert.ok(files.length >= 1);
    for (const f of files) assert.ok(!readFileSync(join(dir, "documents", f), "utf8").includes("FAKEKEY123456"), "인증값 미포함");
  } finally { globalThis.fetch = orig; setDocumentStore(undefined); }
});

test("디스크 문서 저장소: 만료·다른 키는 돌려주지 않고, 정리하면 만료 파일만 지운다", async () => {
  const store = createDiskDocumentStore({ bucket: "docs-unit" });
  const now = Date.now();
  await store.put("k-live", { v: 1 }, now, now + 60_000);
  await store.put("k-dead", { v: 2 }, now, now + 300); // 여유 5ms 는 디스크가 느리면 쓰기 전에 만료돼 파일이 안 생긴다
  await store.put("k-past", { v: 3 }, now, now - 1); // 이미 만료 → 쓰지 않음
  assert.deepEqual((await store.get("k-live")).data, { v: 1 });
  assert.equal(await store.get("k-past"), null);
  assert.equal(await store.get("k-other", "k-live"), null, "보조 키의 값을 돌려주면 안 된다");
  await new Promise((r) => setTimeout(r, 350));
  assert.equal(await store.get("k-dead"), null);
  assert.equal(pruneDiskDocuments({ bucket: "docs-unit" }), 1);
  assert.deepEqual((await store.get("k-live")).data, { v: 1 });
});

test("사전: LAWMCP_DICTIONARY_BACKGROUND=off 면 비어 있어도 뒤에서 받기를 시작하지 않는다", async () => {
  _setApiKey("FAKEKEY123456"); drfTest.reset(); cache.clear();
  _setDictionary({ entries: [], abbreviations: [], loadedAt: 0 });
  let calls = 0; const orig = globalThis.fetch;
  globalThis.fetch = async () => { calls++; return new Response("{}", { status: 200 }); };
  process.env.LAWMCP_DICTIONARY_BACKGROUND = "off";
  try {
    const d = await ensureDictionary();
    assert.equal(d.entries.length, 0);
    await new Promise((r) => setTimeout(r, 50));
    assert.equal(calls, 0);
    assert.equal(dictionaryNeedsRefresh(), true);
  } finally { globalThis.fetch = orig; delete process.env.LAWMCP_DICTIONARY_BACKGROUND; }
});

test("호 선택: 제2호와 제2호의2를 구분한다(주택법 제102조 실제 본문)", () => {
  const unit = articleUnits(fixture("eflaw_body_id_full")).find((u) => u["조문번호"] === "102" && !u["조문가지번호"]);
  const art = buildArticle(unit, { lawName: "주택법" });
  const items = art.paragraphs.flatMap((p) => p.items || []);
  const pick = (s) => items.filter((it) => itemMatches(it.no, parseArticleRef(s))).map((it) => it.no);
  assert.deepEqual(pick("제102조제2호"), ["2."]);
  assert.deepEqual(pick("제102조제2호의2"), ["2의2."]);
  // 고치기 전 방식(parseInt)은 둘을 섞었다
  assert.ok(items.filter((it) => parseInt(it.no, 10) === 2).length >= 2);
  assert.deepEqual(parseItemNo("12의3."), [12, 3]);
});

test("목 선택: 정확 일치", () => {
  const ref = { subitem: "가" };
  assert.equal(subitemMatches("가.", ref), true);
  assert.equal(subitemMatches("가의2.", ref), false);
  assert.equal(subitemMatches("나.", ref), false);
});

test("사건번호: 전체 인용·공백 섞인 입력에서 번호만, 병합 사건 칸 펼치기", () => {
  const now = new Date("2026-12-18");
  assert.equal(caseNoFromInput("2018다12345", now), "2018다12345");
  assert.equal(caseNoFromInput("대법원 2019. 1. 1. 선고 2018다12345 판결", now), "2018다12345");
  assert.equal(caseNoFromInput("대법원2019.1.1.선고2018다12345판결", now), "2018다12345");
  assert.equal(caseNoFromInput("2018다 12345", now), "2018다12345");
  assert.deepEqual(caseNosInField("2018다12345, 12352(병합)"), ["2018다12345", "2018다12352"]);
  assert.deepEqual(caseNosInField("2018다12345"), ["2018다12345"]);
});

test.after(() => rmSync(dir, { recursive: true, force: true }));
