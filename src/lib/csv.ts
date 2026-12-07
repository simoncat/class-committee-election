import {
  LABEL_TO_KEY,
  type PositionKey,
  parsePreferenceList,
} from "./positions";

export type CsvRow = {
  name: string;
  code: string;
  preferences: PositionKey[];
};

export function parseClassmateCsv(text: string): CsvRow[] {
  const lines = text
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];

  const rows: CsvRow[] = [];
  let start = 0;
  const headerCells = splitCsvLine(lines[0]).map((c) => c.toLowerCase());
  const hasHeader =
    headerCells.includes("name") ||
    headerCells.includes("姓名") ||
    headerCells.includes("code") ||
    headerCells.includes("編號");
  if (hasHeader) start = 1;

  for (let i = start; i < lines.length; i++) {
    const cells = splitCsvLine(lines[i]);
    if (cells.length === 0) continue;
    const name = (cells[0] ?? "").trim();
    const code = (cells[1] ?? "").trim() || String(i).padStart(2, "0");
    if (!name) continue;
    const prefsRaw = cells.slice(2).filter(Boolean);
    // also support pipe/semicolon inside one cell
    const expanded =
      prefsRaw.length === 1 && /[|;，、]/.test(prefsRaw[0])
        ? prefsRaw[0].split(/[|;，、]/).map((s) => s.trim())
        : prefsRaw;
    const preferences = parsePreferenceList(expanded);
    // validate labels that failed
    for (const p of expanded) {
      if (!p) continue;
      if (!LABEL_TO_KEY[p] && !LABEL_TO_KEY[p.toLowerCase()]) {
        throw new Error(`第 ${i + 1} 行偏好職位無法辨識：「${p}」`);
      }
    }
    rows.push({ name, code, preferences });
  }

  const codes = new Set<string>();
  for (const r of rows) {
    if (codes.has(r.code)) throw new Error(`編號重複：${r.code}`);
    codes.add(r.code);
  }
  return rows;
}

function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      out.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

export const SAMPLE_CSV = `姓名,編號,偏好1,偏好2,偏好3,偏好4,偏好5,偏好6
陳小明,01,主席,副主席,秘書,,,
李美華,02,副主席,公關,康樂,,,
王大文,03,秘書,財務,主席,,,
張雅婷,04,財務,秘書,,,,
林志豪,05,康樂,公關,副主席,,,
黃詩涵,06,公關,康樂,,,,
吳俊傑,07,主席,財務,公關,,,
蔡宜君,08,副主席,秘書,,,,
鄭宇軒,09,秘書,康樂,,,,
許欣怡,10,財務,主席,,,,
楊承恩,11,康樂,副主席,,,,
周佳穎,12,公關,秘書,,,,
何俊熙,13,主席,康樂,,,,
羅思穎,14,副主席,財務,,,,
謝明哲,15,秘書,公關,,,,
鄧凱婷,16,財務,康樂,,,,
潘浩然,17,康樂,主席,,,,
葉筱雯,18,公關,副主席,,,,
盧子傑,19,主席,秘書,,,,
蘇佩珊,20,副主席,公關,,,,
姜立衡,21,秘書,主席,,,,
范詠心,22,財務,公關,,,,
徐子安,23,康樂,秘書,,,,
馬心怡,24,公關,財務,,,,
高晨宇,25,副主席,康樂,財務,,,
`;
