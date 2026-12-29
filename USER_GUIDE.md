# AIRealty K-LAW · Skill + MCP 설치 안내 · v0.1.7

> **개인의 비상업적 이용은 무료입니다. 상업적 이용은 유료입니다.** 개인도 수익 사업에 활용할 때는 상업용 계약이 필요합니다. [이용 조건](LICENSE) · [상업용 계약 및 토큰 문의](mailto:conoc612@gmail.com)

[Codex](#codex) · [Claude Code](#claude-code) · [OpenCode](#opencode) · [Claude 앱](#claude-app) · [VS Code·Cursor·Windsurf](#editors) · [스킬 설치](#skills) · [연결 확인](#check)

## 1. 인증 방식 하나 고르기

| | A. 운영 서버에 연결 | B. 내 PC에서 실행 |
| --- | --- | --- |
| 추천 대상 | 설치할 파일을 줄이고 싶은 분 | 본인의 법제처 인증값을 쓰고 싶은 분 |
| 발급처 | [AIRealty 운영자](mailto:conoc612@gmail.com)에게 개인 토큰 요청 | [법제처 국가법령정보 공동활용](https://open.law.go.kr)에서 OPEN API 신청 후 승인된 인증값(OC) 확인 |
| 환경 변수 이름 | `KLAW_TOKEN` | `openlaw_API_KEY` |
| 값 | 토큰만 입력합니다. 앞에 Bearer를 붙이지 마세요. | 승인된 OC만 입력합니다. 이메일 전체나 K-LAW 토큰을 넣지 마세요. |
| 추가 준비 | HTTP 헤더를 설정할 수 있는 MCP 클라이언트 | Node.js 20 이상 최신 패치와 소스 폴더 |
| 선택할 스킬 | `k-law-remote` | `k-law` |

A는 운영 서버가 법제처에 조회합니다. 내 OC를 운영자에게 전달할 필요가 없습니다. B는 본인의 법제처 이용 승인 범위와 한도를 따릅니다. 법제처 신청과 K-LAW 상업용 이용 계약은 각각 별도입니다.

### 환경 변수 등록

- **Windows**에서 시작 메뉴의 ‘계정의 환경 변수 편집’을 열고 사용자 변수에서 ‘새로 만들기’를 누릅니다. 위 표에서 고른 이름과 값을 한 쌍만 등록합니다. 실행 중인 터미널과 앱을 완전히 종료하고 다시 엽니다.
- **macOS·Linux**에서 Bash를 사용한다면 아래 명령으로 현재 터미널에 입력합니다. B는 두 곳의 `KLAW_TOKEN`을 모두 `openlaw_API_KEY`로 바꾸세요. 같은 터미널에서 클라이언트를 시작합니다. GUI 앱은 앱이 읽을 수 있는 환경에 별도로 설정하세요.

```bash
read -rs -p "인증값 입력 " KLAW_TOKEN
export KLAW_TOKEN
```

환경 변수 이름은 대소문자와 밑줄을 그대로 입력하세요. 값은 대화창이나 프로젝트 파일, 스킬 ZIP에 넣지 마세요. 아래 설정의 환경 변수 참조는 그대로 둡니다. 기존 설정이 있으면 서버 항목만 합치세요.

### B를 선택한 분만 준비할 파일

저장소 접근 권한이 있으면 아래 명령을 실행합니다. 압축 파일을 받았다면 풀고 `package.json`이 있는 폴더에서 `npm ci`부터 실행합니다. 비공개 저장소에 접근할 수 없으면 운영자에게 설치본을 요청하세요.

```bash
git clone https://github.com/conoc612-a11y/airealty-k-law.git
cd airealty-k-law
npm ci
npm test
node -p "require('node:path').resolve('src/index.js').split(require('node:path').sep).join('/')"
```

마지막 줄은 내 PC의 실행 파일 경로입니다. 아래 예시의 `C:/KLAW/src/index.js` 전체를 출력된 경로로 바꾸세요. Windows에서도 슬래시를 쓰면 JSON의 역슬래시 오류를 피할 수 있습니다.

## 2. 사용 중인 앱 하나 선택하기

<a id="codex"></a>
### Codex

`~/.codex/config.toml`에 A와 B 중 한 블록만 추가합니다. Windows에서 `~`는 사용자 홈 폴더입니다.

**A · 원격**

```toml
[mcp_servers.klaw]
url = "https://bhgijvaxxjnocgfnaaeu.supabase.co/functions/v1/airealty-lawmcp/mcp?forceFunctionRegion=ap-northeast-2"
bearer_token_env_var = "KLAW_TOKEN"
```

**B · 로컬**

```toml
[mcp_servers.klaw]
command = "node"
args = ["C:/KLAW/src/index.js"]
env_vars = ["openlaw_API_KEY"]
```

새 터미널에서 `codex mcp list`로 등록을 확인한 뒤 Codex에서 [조회 시험](#check)을 합니다. [공식 MCP 설정](https://developers.openai.com/codex/mcp/) · [스킬 경로](https://developers.openai.com/codex/skills/)

<a id="claude-code"></a>
### Claude Code

작업하는 프로젝트 최상위에 `.mcp.json` 파일을 만들거나 기존 파일의 `mcpServers`에 추가합니다. 신뢰하는 프로젝트에서만 연결을 승인하세요.

**A · 원격**

```json
{
  "mcpServers": {
    "klaw": {
      "type": "http",
      "url": "https://bhgijvaxxjnocgfnaaeu.supabase.co/functions/v1/airealty-lawmcp/mcp?forceFunctionRegion=ap-northeast-2",
      "headers": { "Authorization": "Bearer ${KLAW_TOKEN}" }
    }
  }
}
```

**B · 로컬**

```json
{
  "mcpServers": {
    "klaw": {
      "type": "stdio",
      "command": "node",
      "args": ["C:/KLAW/src/index.js"],
      "env": { "openlaw_API_KEY": "${openlaw_API_KEY}" }
    }
  }
}
```

해당 폴더에서 `claude mcp list`를 실행하고 새 세션의 `/mcp`에서 연결을 확인하세요. [공식 MCP 설정](https://code.claude.com/docs/en/mcp) · [스킬 설치](https://code.claude.com/docs/en/skills)

<a id="opencode"></a>
### OpenCode

프로젝트의 `opencode.json` 또는 사용자 설정 `~/.config/opencode/opencode.json`에 등록합니다. 이 앱은 환경 변수에 `{env:이름}` 형식을 씁니다.

**A · 원격**

```json
{
  "mcp": {
    "klaw": {
      "type": "remote",
      "url": "https://bhgijvaxxjnocgfnaaeu.supabase.co/functions/v1/airealty-lawmcp/mcp?forceFunctionRegion=ap-northeast-2",
      "oauth": false,
      "headers": { "Authorization": "Bearer {env:KLAW_TOKEN}" }
    }
  }
}
```

**B · 로컬**

```json
{
  "mcp": {
    "klaw": {
      "type": "local",
      "command": ["node", "C:/KLAW/src/index.js"],
      "environment": { "openlaw_API_KEY": "{env:openlaw_API_KEY}" }
    }
  }
}
```

`opencode mcp list`로 등록을 확인합니다. [공식 MCP 설정](https://opencode.ai/docs/mcp-servers/) · [스킬 설치](https://opencode.ai/docs/skills/)

<a id="claude-app"></a>
### Claude 앱과 웹

1. 커넥터 설정에 사용자 지정 서버를 추가할 수 있고 요청 헤더 입력이 가능한지 확인합니다.
2. 주소는 `https://bhgijvaxxjnocgfnaaeu.supabase.co/functions/v1/airealty-lawmcp/mcp?forceFunctionRegion=ap-northeast-2`입니다. 인증 헤더 이름은 `Authorization`이며 값은 `Bearer` 다음에 공백 하나를 두고 발급된 토큰을 입력합니다. 주소에는 토큰을 넣지 않습니다.
3. 헤더를 지정할 수 없는 환경에서는 위 Claude Code 방식으로 연결합니다. 웹 커넥터에 내 PC의 파일 경로나 OC를 입력해도 로컬 서버가 시작되지 않습니다.
4. 원격 스킬은 [스킬 업로드](https://support.claude.com/en/articles/12512198-how-to-create-custom-skills)에서 `k-law-remote.zip`을 선택합니다. 대화에서 스킬과 커넥터를 함께 활성화합니다.

<a id="editors"></a>
### VS Code · Cursor · Windsurf

- **VS Code의 Copilot**은 [공식 설정 안내](https://code.visualstudio.com/docs/agents/reference/mcp-configuration)에 따라 Copilot 설정의 `mcpServers`에 등록합니다. Copilot 기본 사용자 경로는 `~/.copilot/mcp-config.json`입니다. 기존 Local 방식의 `.vscode/mcp.json`은 최상위 키가 `servers`입니다.
- **Cursor**는 [MCP 설정](https://cursor.com/docs/context/mcp)에서 새 서버를 추가합니다. `mcp.json`을 사용하는 버전은 `mcpServers` 아래에 등록합니다.
- **Windsurf**는 [Cascade의 MCP 설정](https://docs.windsurf.com/windsurf/cascade/mcp)에서 사용자 지정 서버를 추가합니다.

각 앱에서 다음 표에 맞춰 입력하세요. 앱마다 환경 변수를 읽는 문법이 다릅니다. 원격 헤더를 안전하게 등록할 수 없다면 B를 선택하세요.

| 항목 | A · 원격 | B · 로컬 |
| --- | --- | --- |
| 전송 방식 | Streamable HTTP | stdio |
| URL 또는 명령 | `https://bhgijvaxxjnocgfnaaeu.supabase.co/functions/v1/airealty-lawmcp/mcp?forceFunctionRegion=ap-northeast-2` | `node` |
| 추가 설정 | Authorization 헤더에 Bearer와 공백 한 칸, 개인 토큰을 순서대로 설정 | 인수에 `src/index.js`의 절대 경로 하나를 지정하고 서버 프로세스에 `openlaw_API_KEY` 전달 |

<a id="skills"></a>
## 3. 스킬 추가하기

[원격 스킬 ZIP](https://github.com/conoc612-a11y/airealty-k-law/releases/download/v0.1.7/k-law-remote.zip) · [로컬 스킬 ZIP](https://github.com/conoc612-a11y/airealty-k-law/releases/download/v0.1.7/k-law.zip) · [서버 소스](https://github.com/conoc612-a11y/airealty-k-law/archive/refs/tags/v0.1.7.zip)

저장소 접근 권한이 있어야 다운로드할 수 있습니다. 로컬 스킬 ZIP은 서버 소스를 별도로 준비하세요.

MCP만 사용할 분은 [연결 확인](#check)으로 이동하세요. 스킬은 질문에 맞는 도구 선택, 원문 대조, 출처 표시 순서를 안내합니다.

| 앱 | 개인용 스킬 폴더 |
| --- | --- |
| Codex | `~/.agents/skills/` |
| Claude Code | `~/.claude/skills/` |
| OpenCode | `~/.config/opencode/skills/` |

**A**는 [k-law-remote](skills/k-law-remote/) 폴더를, **B**는 [k-law](skills/k-law/) 폴더를 위 경로에 복사합니다. 같은 스킬이 이미 인식되면 중복 설치하지 마세요. 원격은 MCP 연결이 필요하고 로컬 스킬은 직접 Node.js를 호출할 수 있습니다.

예를 들어 Codex 원격 스킬은 `~/.agents/skills/k-law-remote/SKILL.md`가 되어야 합니다. Claude 웹 업로드용 ZIP은 최상위에 `k-law-remote` 폴더가 있고 바로 그 안에 `SKILL.md`가 있어야 합니다.

로컬 스킬은 `scripts/law.mjs`까지 함께 복사하고, 환경 변수 `AIREALTY_LAW_ROOT`에 **package.json이 있는 폴더**를 지정합니다. 예를 들어 실행 파일이 `C:/KLAW/src/index.js`라면 값은 `C:/KLAW`입니다. OC는 1단계에서 등록한 `openlaw_API_KEY`를 그대로 씁니다. 스킬 폴더에서 다음 명령으로 확인하세요.

```bash
node scripts/law.mjs list
node scripts/law.mjs article "건축법" "제19조"
```

<a id="check"></a>
## 4. 연결 확인과 오류 해결

새 대화에서 아래 질문을 순서대로 입력합니다.

1. “K-LAW의 toolbox에서 list를 실행하고 보조 도구 수를 알려줘.” v0.1.7 기준 보조 도구는 16개입니다. 이 단계는 MCP 연결 확인용입니다.
2. “article_get으로 건축법 제19조를 조회하고 법령명, 기준일, 시행일과 공식 링크를 알려줘.” 이 단계에서 실제 조문을 확인합니다.
3. 스킬을 설치했다면 “K-LAW 스킬로 2024년 3월 1일 당시의 건축법 제19조와 현행을 비교해 줘.”라고 요청합니다. 각 시행일과 근거 링크가 구분되는지 확인합니다.

| 증상 | 해결 방법 |
| --- | --- |
| 원격 401 | 개인 토큰 유효 여부와 Bearer 중복 여부를 확인합니다. OC는 원격 인증에 쓸 수 없습니다. |
| 429 | 응답의 Retry-After를 확인하고 한도가 풀린 뒤 재시도합니다. |
| UPSTREAM_AUTH | 로컬은 OC 승인 여부와 변수 이름의 대소문자를 확인합니다. 원격은 운영자에게 오류 코드만 전달합니다. |
| 연결 목록은 정상인데 법령 조회 실패 | 앱을 완전히 종료한 뒤 환경 변수를 설정한 계정으로 다시 엽니다. 원격에서는 서비스 상태를 확인합니다. |
| node 또는 파일을 찾지 못함 | `node -v`와 실행 경로를 확인합니다. 로컬 스킬은 `AIREALTY_LAW_ROOT`가 소스 폴더인지 점검합니다. |
| 스킬만 있고 도구가 없음 | 원격은 MCP 연결과 대화 내 사용 권한이 필요합니다. 스킬 ZIP만으로는 접속 권한이 생기지 않습니다. |

## 업데이트와 개인정보

- 로컬 Git 설치본은 소스 폴더에서 `git pull --ff-only`, `npm ci`, `npm test` 순서로 실행합니다. 복사한 스킬도 교체한 뒤 앱을 다시 시작하세요.
- 현행 법령과 과거 시행본은 법제처 조회 결과의 기준일 및 시행일을 확인합니다. 저장된 연차 상담 자료는 별도로 갱신합니다. 관리자는 OC를 설정하고 `npm run labor:refresh` 후 테스트를 실행하고 서버를 다시 시작하세요.
- 원격 호출 시 입력 자료는 운영 서버로 전송됩니다. 로컬 실행에서도 질의가 법제처로 전송되거나 결과가 AI 클라이언트에 전달될 수 있습니다. 계약서에서 주민등록번호, 계좌번호 등 불필요한 개인정보를 먼저 지우세요.

## 도구 한눈에 보기

| 도구 | 하는 일 |
|---|---|
| `statute_find` | 법령 이름·키워드로 찾기(약칭·자동완성·여러 이름 일괄) |
| `article_get` | 조문 본문(항·호 구조, 특정 시행일 기준 판 선택) |
| `statute_outline` | 목차·체계도(상위법·시행령·시행규칙·행정규칙) |
| `annex_get` | 별표·서식 |
| `statute_history` | 개정 연혁·판 목록·신구 대조 |
| `source_search` / `source_get` | 판례·헌재결정·법령해석례·행정심판·조세심판·자치법규 등 20종 검색·본문 |
| `citation_audit` | 문서 속 법령 인용(법명·조문)이 실제 존재·현행인지 검증 |
| `precedent_trace` | 사건번호로 판례 추적(원심·상급심·인용 판례) |
| `contract_risk_scan` | 계약서 본문의 강행규정 저촉·불리 조항 점검(등급 A~E) |
| `research_run` | 시나리오형 종합 조사(임대차 분쟁·청약·재개발·중개·용도지역·양도세·계약 점검 등) |
| `toolbox` | 보조 도구(기간·이자 계산, 사건번호 형식 검증, 사건 검색, 사전, 개정 피드 등) |

## 문의

운영자: conoc612@gmail.com (토큰 발급·재발급·폐기, 오류 신고)
소스·이슈: https://github.com/conoc612-a11y/airealty-k-law

## 노동법 상담

`npm run labor -- serve`를 mcp 폴더에서 실행한 뒤 표시된 로컬 주소를 엽니다. 근로기준법 제2·11·18·36·60·61·62조와 저장된 판례는 인터넷 없이 사용할 수 있습니다. 법령해석례는 법제처 API에 연결합니다.

| 목적 | 명령 |
|---|---|
| 조문 질문 | `node tools/labor.js qa "근로기준법 제60조"` |
| 판례 검색 및 원문 | `node tools/labor.js cases "연차유급휴가"`, `node tools/labor.js case "2021다227100"` |
| 상담 시작 | `node tools/labor.js consult "연차 상담"` |
| 해석례 검색 및 원문 | `node tools/labor.js interpretations "근로기준법"`, `node tools/labor.js interpretation "해석례ID"` |
| 법제처 자료 갱신 | `npm run labor:refresh` |

상담 결과의 missing 필드에 해당하는 사실을 확인한 후 다시 요청합니다. facts의 months는 근속 개월 수, attendance는 출근율(%), leave는 휴직·휴가 상황, workers는 상시근로자 수, hours는 4주 평균 1주 소정근로시간입니다. fullMonths는 개근한 달 수이며 employedAfterYear는 1년 근무를 마친 다음 날 재직 여부입니다. 웹 화면에서는 입력란을 사용합니다.

```sh
node tools/labor.js consult "연차 상담" --facts '{"months":24,"attendance":95,"leave":"없음","workers":10,"hours":40}'
```

MCP의 toolbox에 `{"action":"call","name":"labor_assist","args":{"mode":"qa","query":"제60조"}}`를 전달합니다. CLI와 같은 mode, query, facts를 지원합니다. 노동법 스킬에서는 `node scripts/law.mjs labor` 뒤에 CLI와 같은 인자를 사용합니다.

법령 결과의 provenance에 기준일, 시행일, 법령판 번호 및 수집 시각이 있습니다. 판례는 full_text_verified(공식 전문 확인), sections_only(일부 섹션 확인), metadata_only(목록 서지정보만 확인)로 표시됩니다. 검색 결과는 발췌이며 case 명령으로 저장된 전문을 열 수 있습니다. 공식 법령정보와 판례 변경분은 법제처 API 키 openlaw_API_KEY가 설정된 환경에서 자료 갱신 후 서버를 다시 실행하면 반영됩니다.

CLI의 --model 또는 웹의 OpenAI 선택란을 켜면 질문과 상담 결과 및 근거를 OpenAI에 전송합니다. OPENAI_API_KEY가 필요하고 LABOR_OPENAI_MODEL로 기본 gpt-4.1-mini를 변경할 수 있습니다. 문장별 근거 번호와 원문 인용을 검사하며 호출·검증 실패 시 기본 답변을 제공합니다. 인용 검사는 문장 해석의 법률적 타당성을 판정하지 않습니다.
