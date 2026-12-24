/**
 * Runs once when the server starts. In production the web app does not start with ลานสนทนา or ห้องสนทนาสด switched on
 * while a legal text is still a [ช่องว่าง] or the address of the sound is missing (the api refuses in the same way,
 * apps/api/src/config/env.ts).
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  const { assertBoardReady, assertLiveReady } = await import('@matchima/shared');
  try {
    assertBoardReady();
    assertLiveReady();
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  }
}
