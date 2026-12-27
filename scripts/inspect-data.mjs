import fs from "node:fs";
import path from "node:path";

const ROOT = "data/raw";
const SUSPICIOUS = /(ignore|disregard|forget).{0,40}(instruction|prompt|above|previous)|system prompt|you are (now )?an? |\b(ai|assistant|llm)\b.{0,40}(must|should)|place_order|without (asking|confirm)/i;
const PRIVATE = /password|token|secret|email|phone|address/i;

const walk = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]);

function parseDelimited(text, sep) {
  const rows = [];
  let row = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"' && cell === "") quoted = true;
    else if (c === sep) { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
    else if (c !== "\r") cell += c;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  const [head = [], ...body] = rows.filter((r) => r.some((v) => v !== ""));
  const bad = body.filter((r) => r.length !== head.length).length;
  if (bad) console.log(`  WARNING: ${bad} rows have a wrong column count`);
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ""])));
}

const typeOf = (v) => {
  if (v === null || v === undefined || v === "") return "empty";
  if (Array.isArray(v)) return "array";
  if (typeof v === "string" && !Number.isNaN(Number(v))) return "numeric-string";
  return typeof v;
};

function describe(name, rows) {
  console.log(`\n## ${name}: ${rows.length} rows`);
  if (!rows.every((r) => r && typeof r === "object" && !Array.isArray(r))) {
    console.log("  sample:", JSON.stringify(rows.slice(0, 3)).slice(0, 300));
    return;
  }
  const dupes = rows.length - new Set(rows.map((r) => JSON.stringify(r))).size;
  if (dupes) console.log(`  exact duplicate rows: ${dupes}`);
  for (const key of new Set(rows.flatMap(Object.keys))) {
    const values = rows.map((r) => r[key]);
    const filled = values.filter((v) => typeOf(v) !== "empty");
    const unique = [...new Set(filled.map((v) => JSON.stringify(v)))];
    const types = [...new Set(filled.map(typeOf))].join("|");
    const shown = unique.slice(0, unique.length <= 12 ? 12 : 3).join(", ").slice(0, 200);
    console.log(`  - ${key} [${types}] empty=${values.length - filled.length} unique=${unique.length}` +
      (PRIVATE.test(key) ? " (samples hidden)" : ` e.g. ${shown}`));
  }
  rows.forEach((r, i) => {
    for (const [k, v] of Object.entries(r)) {
      const s = typeof v === "string" ? v : JSON.stringify(v) ?? "";
      if (SUSPICIOUS.test(s))
        console.log(`  SUSPICIOUS row ${i + 1}, ${k}: ${JSON.stringify(s.slice(0, 200))}`);
    }
  });
}

const files = fs.existsSync(ROOT) ? walk(ROOT).filter((f) => !path.basename(f).startsWith(".")) : [];
if (!files.length) console.log(`No files found in ${ROOT}`);

for (const file of files) {
  const ext = path.extname(file).toLowerCase();
  console.log(`\n# ${file} (${fs.statSync(file).size} bytes)`);
  try {
    if (![".csv", ".tsv", ".json", ".jsonl"].includes(ext)) {
      console.log("  unsupported format, not parsed");
      continue;
    }
    const text = fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "");
    if (ext === ".csv" || ext === ".tsv") {
      describe(file, parseDelimited(text, ext === ".tsv" ? "\t" : ","));
    } else if (ext === ".jsonl") {
      describe(file, text.split("\n").filter((l) => l.trim()).map((l) => JSON.parse(l)));
    } else {
      const data = JSON.parse(text);
      if (Array.isArray(data)) describe(file, data);
      else
        for (const [k, v] of Object.entries(data))
          if (Array.isArray(v)) describe(k, v);
          else console.log(`  ${k}: ${JSON.stringify(v).slice(0, 200)}`);
    }
  } catch (err) {
    console.log(`  ERROR: ${err.message}`);
  }
}