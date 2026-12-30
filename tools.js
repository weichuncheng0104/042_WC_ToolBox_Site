// 工具登錄表：每個工具一列，依此順序顯示於目錄頁。
// 站內工具：path 為相對 website/ 的資料夾（用相對路徑，Pages 有子路徑前綴）。
// 外部工具（type: 'external'）：只登錄 url（https 絕對網址、不帶參數），程式在各自 project；另開分頁。可選 badge：接在「另開網站」後的額外提示。
// 託管工具（type: 'hosted'）：程式在本 repo website/<path>，但部署在他站（Vercel）；目錄頁連 url（另開分頁、標 badge），
//   sync 不複製該資料夾、改在 B 產生轉址頁。regulation／officialUrl／lastUpdate 照站內工具登錄（託管頁讀本表渲染頁尾）。
// 舊版工具（type: 'legacy'）：已由新 tool-id 取代、下架（owner 2026-12-09：卡片 6 取代卡片 1）。目錄頁不顯示；sync 不複製該資料夾，
//   改在 B 舊路徑（index.html 與 pages）產生轉址頁到 replacedBy 工具的同名頁。保留 no（永不重用）、lastUpdate、version 作歷史（docs/history.md）。
// newTab：站內工具在目錄頁另開新分頁（true 時工具頁 renderHeader 傳 closeOnHome，「返回主頁」關閉分頁）。
// no：卡片編號（首頁以數字徽章顯示）。固定不變，不隨排序或增刪改變；新工具取下一個號碼，編號永不重用。
// lastUpdate：站內工具最後一次上線更新日（YYYY-MM-DD，本機日期）；首頁卡片與工具各頁 footer 顯示「last_update：…」。
//   每次更新上線前改成當天；sync_site.js 會擋「工具檔案有變更但 lastUpdate 不是當天」（docs/update_runbook.md）。
// version：流水版號（整數），每次上線（lastUpdate 改動）+1；頁尾顯示「版本：v<version> <lastUpdate>」、首頁卡片顯示「版本 v<version>・last_update：…」；sync 擋「lastUpdate 改了 version 沒加」。
// pending：已公告、尚未生效（或已生效但新版尚未上線）的法規修訂，每筆一個物件（待生效提示與 script/preflight.js 的單一來源）：
//   docNo 公告字號、issued 發文日、effective 生效日（YYYY-MM-DD）、url 公告網址、replaces 新版上線前工具所依版本、
//   summary 影響範圍摘要、branch 預備新版的分支、status：'prepared'（新版在分支備妥、未上線）／'deployed'（已合併上線）。
//   status 非 deployed → 工具頁、drugs.html、drug_list.html 頂端顯示提示（common/pending.js）；生效當天合併分支時改 deployed。
export const OFFICIAL_URL = 'https://www.nhi.gov.tw/ch/cp-20300-7968a-3258-1.html';

export const TOOLS = [
  {
    no: 6,
    id: 'lipid-nhi-202612',
    name: '健保降血脂藥物評估工具',
    description: '依健保藥品給付規定 2.6.1–2.6.4（含 2.6.4.3 Inclisiran），評估降血脂藥物給付與 LDL-C 治療目標。',
    path: 'tools/lipid-nhi-202612/',
    regulation: '健保藥品給付規定 2.6.1–2.6.4，115/12/1 生效（依 115/10/22 版完整給付規定、115/12/1 修訂（健保審字第1150672925號）及 2.6.4.3 Inclisiran 條文（115/12/1；健保審字第1150058558號））',
    officialUrl: OFFICIAL_URL,
    // 頁尾加 115/12/1 條文原文（spec lipid-nhi-202612 UI-INC-5；Source_Info/lipid-nhi-202612/nhi/SOURCES.md G、H）
    officialLinks: [
      { label: '2.6.4.3 Inclisiran（115/12/1）', url: 'https://info.nhi.gov.tw/api/INAE3000/INAE3000S01/getPDF?DurgFileName=2.6.4.3._20261201.pdf' },
      { label: '2.6.4 PCSK9 血脂調節劑全節與附表二-D（115/12/1）', url: 'https://info.nhi.gov.tw/api/INAE3000/INAE3000S01/getPDF?DurgFileName=2.6.4._20261201.pdf' },
    ],
    status: '上線', // 首頁不渲染狀態標籤
    newTab: true, // 目錄頁另開新分頁；工具頁「返回主頁」關閉本分頁（沿用卡片 1，owner 2026-11-26，S33）
    lastUpdate: '2026-12-31',
    version: 4, // 流水版號：每次上線 +1；卡片 6 取代卡片 1（lipid-nhi-202609 v14），自 v1 起算；v2 補 2.6.4.3 公告字號；v3 條文頁還原 2.6.4.3 排版斷字；v4 用藥品項 2026-12-28 版（品項零差異）
    pages: ['drugs.html', 'drug_list.html', 'table1.html', 'table2.html', 'statin_intensity.html', 'list_262.html', 'list_263.html', 'articles.html'], // 工具資料夾內的其他頁（沿用卡片 1）
    pending: [
      {
        docNo: '健保審字第1150672925號',
        issued: '2026-10-29',
        effective: '2026-12-01',
        url: 'https://www.nhi.gov.tw/ch/cp-20681-3808b-3258-1.html',
        replaces: '115/9/1',
        summary: '2.6.1 表二清單刪 3 項（改適用表一）、2.6.3 三個月清單刪 3 項（回到 6–8 週）、上述 6 項降價',
        branch: 'pending/20261201-nhi-1150672925',
        status: 'deployed',
      },
    ],
  },
  {
    no: 1,
    id: 'lipid-nhi-202609',
    type: 'legacy',
    name: '健保降血脂藥物評估工具（舊版）',
    path: 'tools/lipid-nhi-202609/',
    replacedBy: 'lipid-nhi-202612', // owner 2026-12-09：「Card6上架時取代Card1，Card1變成legacy並且記入這個project的history裡」
    retired: '2026-12-09',
    lastUpdate: '2026-12-09',
    version: 14, // 最後一版 v14（git tag card1-legacy-v14）
    pages: ['drugs.html', 'drug_list.html', 'table1.html', 'table2.html', 'statin_intensity.html', 'list_262.html', 'list_263.html', 'articles.html'], // B 舊路徑逐頁轉址
  },
  {
    no: 2,
    id: 'hbv-treatment-024',
    type: 'external',
    name: 'HBV 治療資格輔助評估',
    description: '慢性 B 型肝炎治療資格輔助評估：健保給付合規與國際指引建議雙軸判定',
    url: 'https://024-hbv-treatment.vercel.app/login',
    requiresLogin: true,
  },
  {
    no: 3,
    id: 'nhi-card-032',
    type: 'external',
    name: '健保卡資訊解析',
    description: '健保醫療資訊雲端查詢系統擷取檔的解析與原文對照複核工具',
    url: 'https://032-nhi-card-info-agent.vercel.app/login',
    requiresLogin: true,
  },
  {
    no: 4,
    id: 'endoscopy-report-202003',
    type: 'hosted',
    url: 'https://042-wc-toolbox.vercel.app/tools/endoscopy-report-202003/',
    badge: '另開網站・伺服器計算、不儲存',
    name: '內視鏡與病理報告判讀',
    description: '貼上胃鏡、大腸鏡與病理報告：大腸鏡依 USMSTF 2020 定義分類，胃鏡診斷配上病理原文並標示關鍵字（研究輔助）。',
    path: 'tools/endoscopy-report-202003/',
    regulation: 'USMSTF 2020（Gupta S, et al. Am J Gastroenterol 2020;115:415-434）定義；不輸出追蹤間隔',
    officialUrl: 'https://www.ncbi.nlm.nih.gov/pmc/articles/PMC7393611/',
    status: '上線',
    lastUpdate: '2026-12-19',
    version: 21, // 流水版號：每次上線 +1（owner 2026-11-16；起算＝先前 5 個 lastUpdate）；與 api RULES_VERSION 一致（測試擋）；v15 已退回、不再用；v17 號碼作廢（三階重寫已凍結，parser_ledger C4-L19）
  },
  {
    no: 5,
    id: 'previsit-inbox-047',
    type: 'external',
    name: '候診前病人收件匣（醫師端）',
    description: '病人看診前用手機上傳文字、圖片或 PDF；醫師端瀏覽、搜尋、下載，並看 AI 整理的摘要與可貼回病歷的 S/O。上傳資料存放於雲端服務（Cloudflare）；AI 解讀、Notion 存檔與 Telegram 通知由另一支程式處理。',
    url: 'https://047-doctor.wcchengmd.workers.dev/', // Cloudflare Access 保護，根路徑未登入即轉登入頁
    requiresLogin: true,
    badge: '資料上傳雲端服務', // 外部卡片可選：接在「另開網站」之後的額外 badge（owner 2026-12-09）
  },
];
