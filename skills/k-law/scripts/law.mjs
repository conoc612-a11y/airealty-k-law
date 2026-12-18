import { existsSync, readFileSync, writeFileSync, unlinkSync, statSync, mkdirSync } from "node:fs";
import { spawn } from "node:child_process";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const repositoryRoot = fileURLToPath(new URL("../../../", import.meta.url));
const localRoot = join(homedir(), "OneDrive", "바탕 화면", "AI Agent", "Agent 작업", "Airealty_K_LAW", "mcp");
const root = process.env.AIREALTY_LAW_ROOT || (existsSync(join(repositoryRoot, "src", "registry.js")) ? repositoryRoot : localRoot);
const dispatch = join(root, "src", "tool_dispatch.js");
const entry = existsSync(dispatch) ? dispatch : join(root, "src", "registry.js");
// OS 임시 폴더는 정리될 때 사전·연혁·조문 색인이 함께 사라지므로 사용자 홈 아래에 둔다.
const cacheRoot = process.env.AIREALTY_LAW_CACHE_DIR || join(homedir(), ".cache", "k-law-skill");
const lockFile = join(cacheRoot, "warm.lock");
const LOCK_MS = 15 * 60_000;
const usage = "article 법령명 조문 [YYYY-MM-DD] | cases 검색어 | case 판례ID | list | describe 도구명 | call 도구명 (JSON 표준입력) | warm";

const moduleUrl = (...parts) => pathToFileURL(join(root, ...parts)).href;
const optionalModule = async (...parts) => existsSync(join(root, ...parts)) ? import(moduleUrl(...parts)) : {};

function lockIsFresh() {
  try { return Date.now() - statSync(lockFile).mtimeMs < LOCK_MS; } catch { return false; }
}
function takeLock() {
  mkdirSync(cacheRoot, { recursive: true });
  if (existsSync(lockFile) && !lockIsFresh()) { try { unlinkSync(lockFile); } catch {} }
  try { writeFileSync(lockFile, String(process.pid), { flag: "wx" }); return true; } catch { return false; }
}
function dropLock() { try { unlinkSync(lockFile); } catch {} }

/** 사전 갱신을 이 호출과 분리된 프로세스에서 한다. 이미 갱신 중이면 띄우지 않는다. */
function startBackgroundWarm() {
  if (lockIsFresh()) return;
  const child = spawn(process.execPath, [fileURLToPath(import.meta.url), "warm"], {
    detached: true, stdio: "ignore", windowsHide: true, env: process.env,
  });
  child.unref();
}

async function warm() {
  if (!takeLock()) { console.log(JSON.stringify({ ok: true, skipped: "이미 갱신 중" })); return; }
  try {
    const { refreshDictionaryNow, dictionaryNeedsRefresh } = await import(moduleUrl("src", "dictionary.js"));
    const { pruneDiskDocuments } = await optionalModule("src", "disk_document_store.js");
    const dictionary = !dictionaryNeedsRefresh || dictionaryNeedsRefresh() ? await refreshDictionaryNow?.() : "fresh";
    const removedDocuments = pruneDiskDocuments ? pruneDiskDocuments() : 0;
    console.log(JSON.stringify({ ok: true, dictionary, removedDocuments }));
  } finally { dropLock(); }
}

async function main() {
  const [command, ...args] = process.argv.slice(2);
  if (!existsSync(entry)) throw new Error("로컬 LawMCP 경로를 확인하세요. AIREALTY_LAW_ROOT로 지정할 수 있습니다.");
  // This is a one-shot process. Only its own requests and disk cache use these settings.
  process.env.LAWMCP_DRF_BASE = "https://www.law.go.kr/DRF/";
  process.env.LAWMCP_CACHE_DIR = cacheRoot;
  if (command === "labor") {
    const { main } = await import(moduleUrl("tools", "labor.js"));
    await main(args);
    return { keepAlive: true }; // labor serve 는 서버라 끝내지 않는다
  }
  // 사전은 뒤에서 받지 않는다(끝까지 못 받고 종료만 늦어짐). 필요하면 끝날 때 warm 을 따로 띄운다.
  process.env.LAWMCP_DICTIONARY_BACKGROUND = "off";
  if (command === "warm" && !args.length) { await warm(); return {}; }

  // 조문·판례 본문을 다음 호출까지 디스크에 보관한다(메모리 캐시는 호출이 끝나면 사라짐).
  const { setDocumentStore, getDocumentStore } = await import(moduleUrl("src", "upstream.js"));
  const { createDiskDocumentStore } = await optionalModule("src", "disk_document_store.js");
  if (createDiskDocumentStore && setDocumentStore && !getDocumentStore?.()) setDocumentStore(createDiskDocumentStore());

  const { callTool, getTool, getToolList, TOOL_LIST, CATALOG_TOOLS } = await import(pathToFileURL(entry).href);
  const coreTools = () => getToolList ? getToolList() : TOOL_LIST;
  async function invoke(name, input) {
    const result = getTool(name) ? await callTool(name, input)
      : await callTool("toolbox", { action: "call", name, args: input });
    process.stdout.write(result.content[0].text + "\n");
    if (result.isError) process.exitCode = 1;
  }

  if (command === "article" && (args.length === 2 || args.length === 3)) {
    await invoke("article_get", {name: args[0], articles: [args[1]], asOf: args[2]});
  } else if (command === "cases" && args.length === 1) {
    await invoke("source_search", {source: "precedent", field: "body", query: args[0], size: 5});
  } else if (command === "case" && args.length === 1) {
    await invoke("source_get", {source: "precedent", id: args[0], mode: "full"});
  } else if (command === "list" && !args.length) {
    const tools = [...coreTools(), ...CATALOG_TOOLS].map(({name, description}) => ({name, description}));
    console.log(JSON.stringify(tools));
  } else if (command === "describe" && args.length === 1) {
    const core = coreTools().find(t => t.name === args[0]);
    if (!core) await invoke("toolbox", {action: "describe", name: args[0]});
    else console.log(JSON.stringify(core));
  } else if (command === "call" && args.length === 1) {
    const input = JSON.parse(readFileSync(0, "utf8").replace(/^\uFEFF/, ""));
    await invoke(args[0], input);
  } else {
    throw new Error(usage);
  }
  const { dictionaryNeedsRefresh } = await import(moduleUrl("src", "dictionary.js"));
  if (dictionaryNeedsRefresh?.()) startBackgroundWarm();
  return {};
}

/** 스스로 끝나게 두고, 3초가 지나도 남은 타이머가 붙잡고 있으면 그때 끝낸다.
 *  출력 직후 process.exit 하면 Windows(Node 24)에서 법제처 연결을 닫는 도중이라 Node 가 죽는다
 *  (Assertion failed … src\\win\\async.c · 종료 코드 3221226505 — 출력은 정상인데 호출한 쪽은 실패로 본다). */
function exitAfterFlush(code) {
  process.exitCode = code;
  setTimeout(() => process.exit(code), 3000).unref();
}

main().then((state) => {
  if (!state?.keepAlive) exitAfterFlush(process.exitCode ?? 0);
}, (error) => {
  console.error(error.message);
  exitAfterFlush(1);
});
