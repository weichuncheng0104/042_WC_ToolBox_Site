// 病歷用純文字摘要：chartSummary(evaluate() 的結果, 'YYYY-MM-DD') → 純文字，每行一項。
// 純函式：只讀引擎輸出的結構化結果，不抓 DOM、不含病人識別資料。台灣病歷慣例以英文縮寫為主。
import { RECENT_LIPID_NOTE, firstC10Text, basisLine, manualLine, ldlLine, sourceLabel } from './nhi_import_rules.js';
import { round2, decisiveItem, addonReasons } from './engine.js';

const HEADER = '[NHI lipid criteria 2.6 (eff. 2026/12/01)]';

// 勾選條件 → 縮寫；子項只在主項勾選時列在括號內（與引擎判定一致）
const COND = {
  cad: 'CAD', pad: 'PAD', acs_history: 'ACS hx', revasc_pci_or_cabg: 'PCI/CABG', stroke_tia: 'ischemic stroke/TIA',
  pad_severe: 'PAD (revasc/ischemic sx/amputation)', imaging_stenosis_ge50: 'imaging stenosis ≥50%',
  dm: 'DM', ckd_predialysis: 'CKD (pre-dialysis)', dialysis: 'dialysis', htn: 'HTN', smoking: 'smoker',
  postmenopausal: 'postmenopausal', on_antihtn: 'on anti-HTN drug', on_dm_drug: 'on DM drug', on_tg_drug: 'on TG drug',
  t2_cvd: 'CVD (表二定義)', dx_primary_hc: 'primary hypercholesterolemia', dx_hofh: 'HoFH', dx_sitosterolemia: 'sitosterolemia',
  statin_intolerant: 'statin intolerance', statin_contraindicated: 'statin contraindication', statin_mono_ge3m: 'statin mono ≥3 mo',
  on_gemfibrozil: 'on gemfibrozil', acute_inpatient: 'acute inpatient', fh_features: 'FH features',
  hofh_genetic: 'HoFH genetic (FH score >8)', hofh_c1: 'xanthoma <10y', hofh_c2: 'untreated LDL-C >500 & treated >330',
  hofh_c3: 'parental hypercholesterolemia', hofh_c4: 'CHD <20y',
};
const SUBS = {
  cad: { mi_within_1y: 'MI within 1y', mi_count_ge2: 'MI ≥2', multivessel_cad: 'multivessel CAD', acs_with_dm: 'ACS + DM', pad_or_carotid: 'PAD/carotid stenosis' },
  pad: { pad_with_cad: 'CAD', pad_with_carotid: 'carotid stenosis' },
  stroke_tia: { athero_related: 'atherosclerotic dz' },
};
const BASIS = {
  'VH-1': 'ACS hx', 'VH-2': 'PCI/CABG', 'VH-3': 'stroke/TIA + atherosclerotic dz', 'VH-4': 'PAD (revasc/ischemic sx/amputation)',
  'VH-5': 'imaging stenosis ≥50%', 'HI-1': 'DM', 'HI-2': 'CKD (pre-dialysis)', 'HI-3': 'LDL-C ≥190', 'HI-4': 'CAC ≥400',
  'RF-1': 'HTN', 'RF-2': 'age (M≥45/F≥55)', 'RF-3': 'premature CHD FHx', 'RF-4': 'low HDL-C', 'RF-5': 'smoker', 'RF-6': 'MetS',
};
const TIER = { EX: 'Extreme risk (極高風險)', VH: 'Very high risk (非常高風險)', HI: 'High risk (高風險)', MOD: 'Moderate risk (中風險', LOW: 'Low risk (低風險', ZERO: '0 RF (0 項風險因子' };
const T2ROW = { 'T2-1': 'ACS hx or PCI/CABG (第1列)', 'T2-2': 'CVD or DM (第2列)', 'T2-3': '≥2 RFs (第3列)', 'T2-4': '1 RF (第4列)', 'T2-5': '0 RF (第5列)' };
const ST = { eligible: 'eligible', not_yet: 'not yet eligible', not_eligible: 'not eligible', undetermined: 'undetermined', conditional: 'conditional', forbidden: 'not allowed', not_evaluated: 'not evaluated' };
const EVENT = { mi: 'MI', revasc: 'revascularization', stroke: 'atherosclerotic ischemic stroke' };

function ptLine(x) {
  const p = [];
  if (x.sex || x.age !== null) p.push(`${x.sex || '?'}/${x.age ?? '?'}y`);
  const v = (k, label) => { if (x[k] !== null) p.push(`${label} ${x[k]}`); };
  // S30 來源標示：帶入 → 6-mo peak／pre-treatment (日期)；帶入後改過或現用藥手填 → (manual)；手動流程 → (baseline)
  const src = (b, d, dflt) => (b === 'peak' ? ` 6-mo peak (${d})` : b === 'pre' ? ` pre-treatment (${d})` : b === 'manual' ? ' (manual)' : dflt);
  v('ldl', 'LDL-C'); if (x.ldl !== null) p[p.length - 1] += src(x.ldl_basis, x.ldl_date, ' (baseline)');
  v('ldl_current', 'LDL-C'); if (x.ldl_current !== null) p[p.length - 1] += ' (current)';
  v('hdl', 'HDL-C'); v('tc', 'TC');
  v('tc_start', 'TC'); if (x.tc_start !== null) p[p.length - 1] += src(x.tc_start_basis, x.tc_start_date, ' (start-of-treatment)');
  v('tg', 'TG');
  if (x.tc !== null && x.hdl !== null) p.push(`non-HDL-C ${round2(x.tc - x.hdl)}`);
  v('cac', 'CAC'); if (x.waist !== null) p.push(`waist ${x.waist} cm`);
  if (x.sbp !== null || x.dbp !== null) p.push(`BP ${x.sbp ?? '?'}/${x.dbp ?? '?'}`);
  v('fpg', 'FPG');
  return `Pt: ${p.length ? p.join('; ') : 'no data entered'}`;
}

function condLine(x) {
  const c = [];
  for (const [k, label] of Object.entries(COND)) {
    if (!x[k]) continue;
    const subs = SUBS[k] ? Object.entries(SUBS[k]).filter(([s]) => x[s]).map(([, t]) => t) : [];
    c.push(subs.length ? `${label} (${subs.join(', ')})` : label);
  }
  if (x.fam_male_onset_age !== null) c.push(`FHx CHD male relative ${x.fam_male_onset_age}y`);
  if (x.fam_female_onset_age !== null) c.push(`FHx CHD female relative ${x.fam_female_onset_age}y`);
  return `Risk factors/conditions: ${c.length ? c.join(', ') : 'none'}`;
}

function basisText(b) {
  if (b.ruleId === 'EX-1') return `CAD + ${SUBS.cad[b.sub]}`;
  if (b.ruleId === 'EX-2') return `PAD + ${SUBS.pad[b.sub]}`;
  return BASIS[b.ruleId];
}

function startLine(cond, e, lifestyleWord) {
  const head = `Start-of-treatment ${cond}`;
  if (e.status === 'need_ldl') return `${head}: baseline LDL-C needed`;
  if (e.status === 'undetermined') return `${head}: undetermined (${e.need})`;
  if (e.status === 'eligible') {
    return e.lifestyleFirst ? `${head}: met, but needs 3-6 mo ${lifestyleWord} before statin` : `${head}: met → statin reimbursable`;
  }
  const gap = e.gap !== null ? ` (gap ${e.gap} mg/dL)` : '';
  if (e.status === 'not_changeable') return `${head}: not changeable (not reimbursable) by current data; continuing current Rx not assessed${gap}`;
  return `${head}: not met${gap} → not reimbursable${e.lifestyleFirst ? `; ${lifestyleWord} 3-6 mo first` : ''}`;
}

function currentText(t) {
  return t.ldl.met === null || t.ldl.met === undefined ? '' : `; current LDL-C ${t.ldl.current}: ${t.ldl.met ? 'at target' : 'not at target'}`;
}

function table1Lines(t) {
  if (t.tier.status !== 'ok') return ['Risk (表一): undetermined — needs sex/age', 'Start-of-treatment: undetermined'];
  const id = t.tier.id;
  const rfs = id === 'MOD' || id === 'LOW' || id === 'ZERO' ? `; ${t.rfCount} RF${t.rfCount === 1 ? '' : 's'})` : '';
  const basis = t.tier.basis.map(basisText).filter(Boolean);
  const L = [`Risk (表一): ${TIER[id]}${rfs} — basis: ${basis.length ? basis.join(', ') : 'none'}`];
  const note = t.notes.find((n) => n.ruleId === 'TIER-UNLISTED');
  if (note) L.push(`Note: ${note.unlisted.map((k) => COND[k]).join(', ')} checked but no listed extreme/very-high criteria → not counted in risk tier`);
  if (t.notes.some((n) => n.ruleId === 'TIER-PEAK')) L.push('Note: 6-mo peak cannot exclude LDL-C ≥190; risk tier/target may change if an earlier value was ≥190');
  L.push(startLine(`LDL-C ≥${t.eligibility.start}`, t.eligibility, 'lifestyle modification'));
  const nh = t.targets.nonhdl.value === null ? 'non-HDL-C not specified' : `non-HDL-C <${t.targets.nonhdl.value} mg/dL`;
  L.push(`Target: LDL-C <${t.targets.ldl.value} mg/dL; ${nh}${currentText(t.targets)}`);
  return L;
}

function table2Lines(t) {
  if (t.row.id === null) return ['Risk (表二): undetermined — needs sex/age', 'Start-of-treatment (表二): undetermined'];
  const { ldl, tc } = t.targets;
  const cond = tc.value === null ? `LDL-C ≥${ldl.value}` : `TC ≥${tc.value} or LDL-C ≥${ldl.value}`;
  return [
    `Risk (表二): ${T2ROW[t.row.id]}; 表二 RFs ${t.rfCount}`,
    startLine(cond, t.eligibility, 'non-drug therapy'),
    `Target (表二): LDL-C <${ldl.value} mg/dL${tc.value === null ? '' : `; TC <${tc.value} mg/dL`}${currentText(t.targets)}`,
  ];
}

function txLine(x) {
  const p = [];
  if (x.statin_mono_weeks !== null) p.push(`statin mono ${x.statin_mono_weeks} wk`);
  if (x.high_or_max_statin_months !== null) p.push(`high-intensity/max statin ${x.high_or_max_statin_months} mo`);
  if (x.eze_add_on_months !== null) p.push(`+ ezetimibe ${x.eze_add_on_months} mo`);
  if (x.statin_eze_combo_months !== null) p.push(`statin + ezetimibe ${x.statin_eze_combo_months} mo`);
  if (EVENT[x.major_cv_event]) p.push(`${EVENT[x.major_cv_event]}${x.event_date ? ` on ${x.event_date}` : ''}`);
  // 路徑 II（statin 禁忌症／不耐受）此題停用、不列（S9；user 2026-10-30「是 照你建議」）
  const pathII = x.statin_intolerant || x.statin_contraindicated;
  if (EVENT[x.major_cv_event] && x.max_statin_within_1y === 'yes' && !pathII) p.push('max-tolerated statin started ≤1y after event');
  return p.length ? `Tx hx: ${p.join('; ')}` : null;
}

// ezetimibe 結論的簡短理由：取決定性的最後一項（略過 Q16 附註與 3 個月勾選提示）
const MONO_WHY = { eligible: 'statin mono ≥6-8 wk not at target', not_yet: 'needs statin mono ≥6-8 wk not at target', not_eligible: 'already at LDL-C target', undetermined: 'needs current LDL-C', conditional: 'listed product needs statin mono ≥3 mo' };
const LIST_WHY = { eligible: 'listed product, statin mono ≥3 mo not at target', not_yet: 'listed product needs statin mono ≥3 mo', conditional: 'listed product needs statin mono ≥3 mo' };
const EZE_WHY = {
  'EZE-IND': 'needs dx: primary HC/HoFH/sitosterolemia',
  'EZE-TABLE': { not_eligible: 'start criteria not met', undetermined: 'start criteria undetermined' },
  'EZE-A': 'statin intolerance',
  'EZE-B': MONO_WHY,
  'EZE-B-LIST': LIST_WHY,
  'S33-TARGET': 'LDL-C target undetermined',
};
// 2.6.3 複方：只在加藥模式（S33）列入摘要
const CMB_WHY = {
  'CMB-GEM': 'not with gemfibrozil',
  'CMB-IND': { not_yet: 'needs dx: primary HC/HoFH', not_eligible: 'not indicated for sitosterolemia' },
  'CMB-NOINTOL': 'no statin-intolerance path in 2.6.3',
  'CMB-B': MONO_WHY,
  'CMB-B-LIST': LIST_WHY,
  'S33-TARGET': 'LDL-C target undetermined',
};
// S33 Y2：適用表不確定、兩表結論不同（engine S33-TABLES）
const tablesWhy = (it) => `depends on product table, Q3: ${it.tables.map((t) => `${t.table} <${t.target} ${t.met ? 'at target' : 'not at target'} → ${ST[t.status]}`).join('; ')}`;
// addon：加藥模式（S4）週數不足＋清單品項非「否」時兩句依序（engine addonReasons）；標準模式一句
function drugWhyLine(label, d, WHY, addon = false) {
  const ws = (addon ? addonReasons(d) : [decisiveItem(d)]).map((it) => (it.ruleId === 'S33-TABLES' ? tablesWhy(it) : WHY[it.ruleId]));
  const alt = d.items.find((i) => i.ruleId === 'S33-ALT'); // S33 Y2：另一表目標無法判定
  const why = [...ws.map((w) => (typeof w === 'string' ? w : w && w[d.status])), alt && `${alt.table} target undetermined`].filter(Boolean).join('; ');
  return `${label}: ${ST[d.status]}${why ? ` (${why})` : ''}`;
}
const ezeLine = (d) => drugWhyLine('Ezetimibe (2.6.2)', d, EZE_WHY);

// S33 加藥模式：註明「以加藥評估」、所用目標與表一／表二目標
function addonLine(a) {
  if (a.unsure) return `${ADDON_HEAD}${unsureTargets(a)}`;
  const used = a.used.value === null ? `LDL-C target undetermined (${a.used.table})` : `LDL-C target <${a.used.value} mg/dL (${a.used.table}, used)`;
  const other = a.targets.filter((t) => !t.used).map((t) => `${t.table} ${t.value === null ? 'undetermined' : `<${t.value} mg/dL`}`);
  const cur = a.met === null ? '' : `; current LDL-C ${a.current}: ${a.met ? 'at target' : 'not at target'}`;
  return `${ADDON_HEAD}${[used, ...other].join('; ')}${cur}`;
}
const ADDON_HEAD = '以加藥評估 (add-on: 2.6.2 ezetimibe / 2.6.3 ezetimibe-statin combo; start-of-treatment criteria not required, S33): ';
// S33 Y2：適用表不確定 → 兩表各標達標結論
function unsureTargets(a) {
  const t = a.targets.map((x, i) => {
    const name = i === 0 ? `${x.table} LDL-C target` : x.table;
    if (x.value === null) return `${x.table}${i === 0 ? ' LDL-C' : ''} target undetermined`;
    return `${name} <${x.value} mg/dL${x.met === null ? '' : `: ${x.met ? 'at target' : 'not at target'}`}`;
  });
  return `table uncertain (Q3) — ${t.join('; ')}${a.current === null ? '' : `; current LDL-C ${a.current}`}`;
}
// owner 裁定「丙」：未填用藥前 LDL-C 而已達標（目前≧100）→ HI-3 警示（engine hi3Warn）
const hi3Line = (a) => (a.warn.peak === undefined
  ? `WARNING (add-on): baseline LDL-C not entered — if pre-treatment LDL-C ≥190, risk is high (target <100; HI-3, T1-HI), so current LDL-C ${a.current} may not be at target; enter baseline LDL-C and re-evaluate.`
  : `WARNING (add-on): baseline LDL-C is only the 6-month peak (${a.warn.peak}) — if earlier LDL-C ≥190, risk is high (target <100; HI-3, T1-HI), so current LDL-C ${a.current} may not be at target; enter pre-treatment LDL-C and re-evaluate.`);

// 健保雲端帶入的降脂用藥（nhi_import_rules.js lipidMeds()）：一品項一行；只在有帶入資料時呼叫（S25）
function medsLines(m) {
  if (m.unavailable) return [`Lipid-lowering Rx: not available (NCKUH 3-month PDF, data to ${m.ref})`];
  const head = `Lipid-lowering Rx (NHI cloud, captured ${m.ref})`;
  if (!m.current.length && !m.previous.length) return [`${head}: none (ATC C10) in data window`];
  const one = (tag, x) => {
    const dose = [x.strength, x.fre, x.qty && `qty ${x.qty}`, x.days && `x${x.days}d`].filter(Boolean).join(' ');
    return `- ${tag} ${x.date}: ${[x.ing, `${x.name || '?'} (${x.code})`, dose, x.listing.label].filter(Boolean).join(' | ')}`;
  };
  return [`${head}:`, ...m.current.map((x) => one('current', x)), ...m.previous.map((x) => one('prev', x))];
}

// S27：有帶入資料時置於摘要最上方——提示（有現有降脂用藥）→ 降脂用藥 → 判讀所用資料（一欄一行＋LDL-C 歷次）
function basisLines(b) {
  // S31：檢驗值有問題時放最上方，貼回病歷看得到
  const L = b.problems && b.problems.length ? ['Lab issues:', ...b.problems.map((x) => `- ${x}`)] : [];
  if (b.recent) L.push(RECENT_LIPID_NOTE);
  L.push(...medsLines(b.meds), b.source === 'pdf' ? `判讀所用資料（${sourceLabel(b)}，資料窗迄日 ${b.ref}）：` : `判讀所用資料（健保雲端帶入，擷取日 ${b.ref}）：`);
  if (!b.used.length) L.push('- 無帶入欄位');
  for (const u of b.used) L.push(`- ${basisLine(u)}`);
  L.push(`- LDL-C 歷次：${ldlLine(b.ldl)}；${firstC10Text(b.firstC10, b.recent, b.source)}`);
  if (b.manual.length) L.push('判讀所用資料（手動輸入）：', ...b.manual.map((u) => `- ${manualLine(u)}`));
  return L;
}

// 本機時間的 YYYY-MM-DD（貼回病歷的日期）
export function localDate(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

// date：呼叫端傳入的 YYYY-MM-DD（UI 只在按「評估」產生摘要時以 localDate() 取一次；「複製」照抄 textarea，不重產）
// basis：健保雲端帶入的判讀所用資料（nhi_import_rules.js importBasis()；無帶入 → null，摘要與手動流程相同）
export function chartSummary(r, date, basis = null) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? '')) throw new Error(`摘要日期須為 YYYY-MM-DD：${date}`);
  const x = r.input;
  const scope = x.table_choice === 'yes' ? ' 表二品項' : x.table_choice === 'unsure' ? ' 表一／表二並列' : '';
  const L = basis ? basisLines(basis) : [];
  L.push(`${HEADER} ${date}${scope}`, ptLine(x), condLine(x));
  if (r.table1) L.push(...table1Lines(r.table1));
  if (r.table2) L.push(...table2Lines(r.table2));
  const tx = txLine(x);
  if (tx) L.push(tx);
  const drug = (id) => r.drugs.find((d) => d.id === id);
  if (r.addon) L.push(addonLine(r.addon), ...(r.addon.warn ? [hi3Line(r.addon)] : []), drugWhyLine('Ezetimibe (2.6.2)', drug('ezetimibe'), EZE_WHY, true), drugWhyLine('Ezetimibe/statin combo (2.6.3)', drug('combo'), CMB_WHY, true));
  else if (x.statin_mono_weeks !== null || x.ldl_current !== null || x.statin_intolerant || x.dx_hofh || x.dx_sitosterolemia) L.push(ezeLine(drug('ezetimibe')));
  const evo = drug('evolocumab'), ali = drug('alirocumab'), inc = drug('inclisiran');
  const pcsk9Input = EVENT[x.major_cv_event] || x.hofh_genetic || x.statin_eze_combo_months !== null || x.high_or_max_statin_months !== null || x.eze_add_on_months !== null;
  if (evo && pcsk9Input) {
    const pre = [evo, ali, inc].some((d) => d.status === 'eligible') ? '; pre-approval required (附表二-D)' : '';
    // 區 8 未選事件：只註明未選，不寫「未發生事件」（S8 F1）
    const noEvt = EVENT[x.major_cv_event] ? '' : ' (MACE path: section 8 event type not selected)';
    L.push(`PCSK9 (2.6.4): evolocumab ${ST[evo.status]}; alirocumab ${ST[ali.status]}; inclisiran ${ST[inc.status]}${pre}${noEvt}`); // 2.6.4.3（spec lipid-nhi-202612 UI-INC-3）
  }
  return L.join('\n');
}
