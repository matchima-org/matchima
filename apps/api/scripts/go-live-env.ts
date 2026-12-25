/**
 * Says what would stop the apps with the env files given, by the checks they run themselves when they start
 * (src/config/go-live.ts). Called by scripts/go-live-check.mjs: `--api <file>`, `--web <file>`.
 * Prints names, never values. Starts nothing, connects to nothing, and leaves process.env alone.
 */
import { readFileSync } from 'node:fs';
import { parseArgs, parseEnv } from 'node:util';
import { checkEnvFiles } from '../src/config/go-live';

const { values } = parseArgs({ options: { api: { type: 'string' }, web: { type: 'string' } } });
const read = (file: string | undefined) =>
  file ? parseEnv(readFileSync(file, 'utf8')) : undefined;

const { stops, refuses } = checkEnvFiles({ api: read(values.api), web: read(values.web) });
const list = (rows: string[]) => rows.map((x) => `  - ${x}`).join('\n');
if (stops.length)
  console.log(`ระบบจะไม่เริ่ม:\n${list(stops)}\nแก้แล้วตรวจอีกครั้ง: บางข้อเห็นได้หลังแก้ข้ออื่นแล้วเท่านั้น`);
else console.log('ระบบเริ่มได้ด้วยค่าชุดนี้');
if (refuses.length) console.log(`เริ่มได้หรือไม่ก็ตาม ส่วนเหล่านี้ยังใช้ไม่ได้:\n${list(refuses)}`);
process.exitCode = stops.length ? 1 : 0;
