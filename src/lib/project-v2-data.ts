import { validateProjectV2s, type ProjectV2 } from "@/lib/project-v2";

/** Public portfolio content. Legacy YINLA URLs redirect to the canonical product. */
export const projectV2s: readonly ProjectV2[] = [
  {
    id: "dpip",
    slug: "dpip",
    title: "DPIP",
    summary:
      "ExpTechTW 的臺灣防災資訊 App。我參與 iOS 天氣小工具、地震速報即時動態與地震報告分享。",
    overview: {
      status: "iOS 天氣小工具已隨 v26.4 發布",
      decision:
        "我用 Swift 串接 Flutter 和 WidgetKit，讓各地點的小工具按預報期限更新。即時動態的倒數顯示修正、歷史地震報告分享與 Instagram 限時動態整合已合併到主分支。",
    },
    presentation: {
      type: "app",
      language: "Swift",
      color: "blue",
      featured: true,
    },
    lifecycle: "active",
    publicationStatus: "published",
    attribution: {
      kind: "team",
      name: "ExpTechTW",
      role: "Contributor — iOS widgets, EEW Live Activities and report sharing",
    },
    repositories: [
      { provider: "github", repository: "ExpTechTW/DPIP", isPrimary: true },
    ],
    contributionEvidence: [
      {
        label: "iOS 天氣小工具基礎（PR #576）",
        href: "https://github.com/ExpTechTW/DPIP/pull/576",
      },
      {
        label: "小工具地點設定（PR #579）",
        href: "https://github.com/ExpTechTW/DPIP/pull/579",
      },
      {
        label: "小工具背景天氣更新（PR #580）",
        href: "https://github.com/ExpTechTW/DPIP/pull/580",
      },
      {
        label: "中型與大型天氣小工具（PR #582）",
        href: "https://github.com/ExpTechTW/DPIP/pull/582",
      },
      {
        label: "預報到期處理（PR #607）",
        href: "https://github.com/ExpTechTW/DPIP/pull/607",
      },
      {
        label: "依小工具地點開啟 App（PR #608）",
        href: "https://github.com/ExpTechTW/DPIP/pull/608",
      },
      {
        label: "互動式預報重新整理（PR #629）",
        href: "https://github.com/ExpTechTW/DPIP/pull/629",
      },
      {
        label: "v26.4 發行說明",
        href: "https://github.com/ExpTechTW/DPIP/releases/tag/v26.4",
      },
      {
        label: "小工具快取與更新排程（#743）",
        href: "https://github.com/ExpTechTW/DPIP/pull/743",
      },
      {
        label: "即時動態的資訊層級（#734）",
        href: "https://github.com/ExpTechTW/DPIP/pull/734",
      },
      {
        label: "跨分鐘倒數修正（#735）",
        href: "https://github.com/ExpTechTW/DPIP/pull/735",
      },
      {
        label: "地震報告圖卡產生與分享（#688）",
        href: "https://github.com/ExpTechTW/DPIP/pull/688",
      },
      {
        label: "歷史地震報告分享（#752）",
        href: "https://github.com/ExpTechTW/DPIP/pull/752",
      },
      {
        label: "Instagram 限時動態分享（#762）",
        href: "https://github.com/ExpTechTW/DPIP/pull/762",
      },
      {
        label: "小工具非同步測試修正（#603）",
        href: "https://github.com/ExpTechTW/DPIP/pull/603",
      },
      {
        label: "參與雙平台建置設定審查（#749）",
        href: "https://github.com/ExpTechTW/DPIP/pull/749",
      },
    ],
  },
  {
    id: "personal-website",
    slug: "personal-website",
    title: "Personal Website",
    summary:
      "我用 Next.js 整理作品和技術文章。專案說明跟著原始碼保存，GitHub 暫時無法連線時也能閱讀。",
    overview: {
      status: "本站已上線",
      decision:
        "文章先通過格式檢查，再由同一份發布清單產生文章頁、RSS 和網站地圖，避免草稿出現在公開索引。",
    },
    presentation: {
      type: "website",
      language: "TypeScript",
      color: "blue",
      featured: false,
    },
    lifecycle: "unknown",
    publicationStatus: "published",
    attribution: { kind: "individual", name: "YinCheng" },
    repositories: [
      {
        provider: "github",
        repository: "YinCheng0106/personal-website",
        isPrimary: true,
      },
    ],
    contributionEvidence: [
      {
        label: "無 JavaScript 時的導覽與閱讀（#42）",
        href: "https://github.com/YinCheng0106/personal-website/pull/42",
      },
      {
        label: "前端資源與版面穩定性（#46）",
        href: "https://github.com/YinCheng0106/personal-website/pull/46",
      },
      {
        label: "搜尋與分享資訊（#47）",
        href: "https://github.com/YinCheng0106/personal-website/pull/47",
      },
    ],
  },
  {
    id: "yinla-bot",
    slug: "yinla-bot",
    title: "YINLA",
    summary:
      "我開發了 YINLA Discord Bot，讓社群查天氣、看球賽資訊、訂閱油價通知。另有獨立產品網站。",
    overview: {
      status: "已發布 0.29.0 版",
      decision:
        "我用 YINLA-TEAM 管理程式碼。追查油價重複推播時，我發現讀取和寫入用的是不同日期欄位，於是讓兩邊用同一個更新時間判斷資料是否有變。",
    },
    presentation: {
      type: "bot",
      language: "JavaScript",
      color: "yellow",
      featured: true,
    },
    lifecycle: "unknown",
    publicationStatus: "published",
    attribution: {
      kind: "team",
      name: "YINLA-TEAM",
      role: "Bot creator and maintainer (per public README)",
    },
    repositories: [
      { provider: "github", repository: "YINLA-TEAM/YINLA", isPrimary: true },
      { provider: "github", repository: "YINLA-TEAM/yinla-bot-website" },
    ],
    media: { logo: "/projects/yinla-bot/logo.png" },
    contributionEvidence: [
      {
        label: "YINLA Bot README 致謝",
        href: "https://github.com/YINLA-TEAM/YINLA/blob/main/README.md#credits",
      },
      {
        label: "修正油價重複推播（#3）",
        href: "https://github.com/YINLA-TEAM/YINLA/pull/3",
      },
      {
        label: "中職賽事資料來源調整（#6）",
        href: "https://github.com/YINLA-TEAM/YINLA/pull/6",
      },
      {
        label: "0.29.0 發行說明",
        href: "https://github.com/YINLA-TEAM/YINLA/releases/tag/0.29.0",
      },
    ],
  },
  {
    id: "iso-countries-utils",
    slug: "iso-countries-utils",
    title: "iso-countries-utils",
    summary:
      "我把國家代碼轉換整理成 TypeScript 套件。輸入 TW、TWN 或 158，都能查到同一筆資料。",
    overview: {
      status: "npm 已發布 1.0.5 版",
      decision:
        "完整代碼用索引直接查詢，輸入部分國名時才比對相似度。我也調整了套件入口，讓編輯器能找到對應的型別宣告。",
    },
    presentation: {
      type: "package",
      language: "TypeScript",
      color: "blue",
      featured: false,
    },
    lifecycle: "unknown",
    publicationStatus: "published",
    attribution: { kind: "individual", name: "YinCheng" },
    repositories: [
      {
        provider: "github",
        repository: "YinCheng0106/iso-countries-utils",
        isPrimary: true,
      },
    ],
    contributionEvidence: [
      {
        label: "1.0.5 發行說明",
        href: "https://github.com/YinCheng0106/iso-countries-utils/releases/tag/1.0.5",
      },
      {
        label: "JavaScript 與型別入口修正",
        href: "https://github.com/YinCheng0106/iso-countries-utils/commit/a519b78bea9d46f1dff77d1ea07afb5e81059da7",
      },
    ],
  },
  {
    id: "personai-api",
    slug: "personai-api",
    title: "PersonAI",
    summary:
      "我帶領畢業專題小組，整合網頁前端與 FastAPI 後端，讓使用者用相機計次並回顧運動紀錄。專題已結案。",
    overview: {
      status: "畢業專題已完成，公開服務與維護已停止",
      decision:
        "瀏覽器用 MediaPipe Pose 分析影像，透過 WebSocket 傳送關鍵點、可見度與時間等資料。後端用 One-Euro 濾波器平滑座標，再計算關節角度。為了排除坐著屈膝的誤計，我讓狀態機同時檢查髖部下降與回到站姿的過程。",
    },
    presentation: {
      type: "website",
      language: "TypeScript",
      color: "blue",
      featured: true,
    },
    lifecycle: "completed",
    publicationStatus: "published",
    attribution: { kind: "team", name: "大學畢業專題學生團隊" },
    repositories: [
      {
        provider: "github",
        repository: "YinCheng0106/personai-web",
        isPrimary: true,
      },
      {
        provider: "github",
        repository: "YinCheng0106/personai-api",
      },
    ],
    contributionEvidence: [
      {
        label: "展場版本與結案說明",
        href: "https://github.com/YinCheng0106/personai-web/blob/c7bc6c32e0787d41cbdc7d588a11414da7945ed4/docs/FINAL.md",
      },
      {
        label: "坐姿屈膝誤計的修正與測試（API #4）",
        href: "https://github.com/YinCheng0106/personai-api/pull/4",
      },
      {
        label: "前端姿勢追蹤（Web #2）",
        href: "https://github.com/YinCheng0106/personai-web/pull/2",
      },
      {
        label: "後端結案紀錄（API #8）",
        href: "https://github.com/YinCheng0106/personai-api/pull/8",
      },
    ],
  },
  {
    id: "quotamew",
    slug: "quotamew",
    title: "QuotaMew",
    summary:
      "原生 macOS 選單列 App，顯示 Codex 額度與重設時間。我負責產品設計，大部分程式碼由 AI 協助完成。",
    overview: {
      status: "v0.2.0 正式版與 v0.3.0-beta.2 預覽版已發布",
      decision:
        "我透過本機 Codex app-server 取得額度，讓使用者自行選擇要在選單列顯示的欄位。Claude Code 整合仍屬實驗性、未驗證。",
    },
    presentation: {
      type: "app",
      language: "Swift",
      color: "blue",
      featured: true,
    },
    lifecycle: "unknown",
    publicationStatus: "published",
    attribution: { kind: "individual", name: "YinCheng" },
    repositories: [
      {
        provider: "github",
        repository: "YinCheng0106/QuotaMew",
        isPrimary: true,
      },
      { provider: "github", repository: "YinCheng0106/QuotaMew-docs" },
    ],
    contributionEvidence: [
      {
        label: "下載與支援範圍（v0.2.0）",
        href: "https://github.com/YinCheng0106/QuotaMew/releases/tag/v0.2.0",
      },
      {
        label: "Beta.2 預覽版與已知限制",
        href: "https://github.com/YinCheng0106/QuotaMew/releases/tag/v0.3.0-beta.2",
      },
      {
        label: "驗證流程與版本整合（#2）",
        href: "https://github.com/YinCheng0106/QuotaMew/pull/2",
      },
    ],
  },
];

validateProjectV2s(projectV2s);
