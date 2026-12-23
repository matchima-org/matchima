/** Generates docs/ERD.md (Mermaid erDiagram) from apps/api/prisma/schema.prisma. Run: pnpm erd */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = fs.readFileSync(path.join(root, 'apps/api/prisma/schema.prisma'), 'utf8');
const models = [...src.matchAll(/^model (\w+) \{([\s\S]*?)^\}/gm)].map(([, name, body]) => ({
  name,
  body,
}));
const modelNames = new Set(models.map((m) => m.name));
const enums = new Set([...src.matchAll(/^enum (\w+)/gm)].map((m) => m[1]));
const APPEND_ONLY = new Set([
  'Donation',
  'Proof',
  'AuditLog',
  'VerificationDecision',
  'BoardDecision',
]);

const lines = ['erDiagram'];
const rels = [];
for (const m of models) {
  const fields = [];
  for (const raw of m.body.split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('//') || line.startsWith('@@')) continue;
    const [fname, ftypeRaw] = line.split(/\s+/);
    if (!ftypeRaw) continue;
    const ftype = ftypeRaw.replace(/[?[\]]/g, '');
    if (modelNames.has(ftype)) {
      const fk = /@relation\([^)]*fields:\s*\[(\w+)/.exec(line);
      if (fk) rels.push(`  ${ftype} ||--o{ ${m.name} : "${fname}"`);
      continue;
    }
    const pk = line.includes('@id') ? ' PK' : line.includes('@unique') ? ' UK' : '';
    const t = enums.has(ftype) ? ftype : ftype;
    fields.push(`    ${t} ${fname}${pk}`);
  }
  lines.push(`  ${m.name} {`, ...fields, '  }');
}
const out = [
  '# ERD — Matchima',
  '',
  'Generated from `apps/api/prisma/schema.prisma` by `pnpm erd`. Do not edit by hand.',
  '',
  `Append-only (UPDATE/DELETE/TRUNCATE blocked by triggers): ${[...APPEND_ONLY].map((n) => '`' + n + '`').join(', ')}.`,
  'Money columns are integer satang. A `Receiver` belongs to exactly one `Temple` or `Foundation` (CHECK constraint, C2). There is no wallet, balance or payout table (C5).',
  '',
  '```mermaid',
  ...lines,
  ...[...new Set(rels)],
  '```',
  '',
];
fs.writeFileSync(path.join(root, 'docs/ERD.md'), out.join('\n'));
console.log(`docs/ERD.md: ${models.length} models, ${new Set(rels).size} relations`);
