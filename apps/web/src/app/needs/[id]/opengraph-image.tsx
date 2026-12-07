import { readFile } from 'node:fs/promises';
import path from 'node:path';
import {
  formatBaht,
  fundedPercent,
  remainingSatang,
  type NeedDetailView,
} from '@sahadhammika/shared';
import { ImageResponse } from 'next/og';
import { apiOrNull } from '@/lib/api';

export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const alt = 'รายการร่วมบุญบน Sahadhammika';

// Colours are the design tokens (OG images cannot read CSS variables).
const C = {
  maroon: '#3B1E24',
  cream: '#EFD9A7',
  ground: '#FAF7F0',
  ink: '#1E2A2B',
  muted: '#5B6667',
  line: '#DCD6C8',
  kasaya: '#C0732A',
  bodhi: '#2F6B4F',
};

/** One OG image per Need: title, temple, progress. Font: IBM Plex Sans Thai Looped (OFL), bundled in apps/web/assets/fonts. */
export default async function OgImage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [n, font] = await Promise.all([
    apiOrNull<NeedDetailView>(`/needs/${encodeURIComponent(id)}`),
    readFile(path.join(process.cwd(), 'assets/fonts/IBMPlexSansThaiLooped-SemiBold.ttf')),
  ]);
  const pct = n ? fundedPercent(n.raisedSatang, n.targetSatang) : 0;
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        background: C.ground,
        fontFamily: 'Plex',
        color: C.ink,
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          background: C.maroon,
          color: C.cream,
          padding: '28px 56px',
          fontSize: 32,
        }}
      >
        <span>Sahadhammika · สหธรรมิก</span>
        <span style={{ fontSize: 24 }}>ร่วมบุญที่ตรวจสอบได้</span>
      </div>
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 24,
          padding: '48px 56px',
          flexGrow: 1,
        }}
      >
        <div style={{ fontSize: 56, lineHeight: 1.3, display: 'flex' }}>
          {n?.title ?? 'รายการร่วมบุญ'}
        </div>
        {n && (
          <div style={{ display: 'flex', fontSize: 30, color: C.muted }}>
            {n.templeName} · {n.province}
            <span style={{ color: C.bodhi, marginLeft: 16 }}>ผ่านการตรวจ</span>
          </div>
        )}
        {n && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginTop: 'auto' }}>
            <div style={{ display: 'flex', height: 20, background: C.line, borderRadius: 10 }}>
              <div
                style={{
                  width: `${pct}%`,
                  background: pct >= 100 ? C.bodhi : C.kasaya,
                  borderRadius: 10,
                }}
              />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 30 }}>
              <span>ขาดอีก {formatBaht(remainingSatang(n.raisedSatang, n.targetSatang))} บาท</span>
              <span style={{ color: C.muted }}>{pct}%</span>
            </div>
          </div>
        )}
      </div>
    </div>,
    { ...size, fonts: [{ name: 'Plex', data: font, weight: 600, style: 'normal' }] },
  );
}
