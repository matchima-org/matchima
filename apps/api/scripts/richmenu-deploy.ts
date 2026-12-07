/**
 * Uploads the two rich menus (assets/richmenu/{lay,sangha}.png, built by `pnpm richmenu:build`) via the LINE Messaging API,
 * makes the lay menu the default, and prints the sangha menu id for RICHMENU_SANGHA_ID.
 * Per-user linking (sangha menu after the role is granted, lay menu otherwise) is done by the api at role change
 * (notifications outbox, Phase 8) using that id.
 *
 * Runs for real only when NOTIFIER=line and LINE_CHANNEL_ACCESS_TOKEN is set. Otherwise (fake mode) it only logs the plan.
 * Tap targets: RICHMENU_BASE_URL (e.g. https://liff.line.me/<LIFF_ID>, LIFF endpoint = site root), else WEB_ORIGIN.
 */
import { RICH_MENUS, RICHMENU_SIZE, richMenuAreas } from '@sahadhammika/shared';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const API = 'https://api.line.me/v2/bot';
const DATA = 'https://api-data.line.me/v2/bot';

async function main() {
  const token = process.env.LINE_CHANNEL_ACCESS_TOKEN;
  const real = process.env.NOTIFIER === 'line' && !!token;
  const base = process.env.RICHMENU_BASE_URL ?? process.env.WEB_ORIGIN ?? 'http://localhost:3000';
  const ids: Record<string, string> = {};

  for (const def of RICH_MENUS) {
    const body = {
      size: RICHMENU_SIZE,
      selected: def.key === 'lay',
      name: def.name,
      chatBarText: def.chatBarText,
      areas: richMenuAreas(def, base),
    };
    const png = readFileSync(path.resolve(__dirname, `../assets/richmenu/${def.key}.png`));
    if (!real) {
      console.log(
        `[richmenu:deploy fake] would create "${def.name}" (${body.areas.length} areas, ${png.length} bytes PNG):`,
      );
      for (const a of body.areas) console.log(`  ${a.action.label} → ${a.action.uri}`);
      continue;
    }
    const auth = { authorization: `Bearer ${token}` };
    const r = await fetch(`${API}/richmenu`, {
      method: 'POST',
      headers: { ...auth, 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!r.ok) throw new Error(`create ${def.key}: ${r.status} ${await r.text()}`);
    const { richMenuId } = (await r.json()) as { richMenuId: string };
    const up = await fetch(`${DATA}/richmenu/${richMenuId}/content`, {
      method: 'POST',
      headers: { ...auth, 'content-type': 'image/png' },
      body: png,
    });
    if (!up.ok) throw new Error(`upload ${def.key}: ${up.status} ${await up.text()}`);
    ids[def.key] = richMenuId;
  }

  if (!real) {
    console.log(
      '[richmenu:deploy fake] no LINE credentials (NOTIFIER=line + LINE_CHANNEL_ACCESS_TOKEN): nothing uploaded.',
    );
    return;
  }
  const def = await fetch(`${API}/user/all/richmenu/${ids.lay}`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}` },
  });
  if (!def.ok) throw new Error(`set default: ${def.status} ${await def.text()}`);
  console.log(
    `richmenu:deploy done. Set these env vars on the api:\nRICHMENU_LAY_ID=${ids.lay}\nRICHMENU_SANGHA_ID=${ids.sangha}`,
  );
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
