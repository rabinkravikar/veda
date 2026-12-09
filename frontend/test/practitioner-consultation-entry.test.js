import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

const deskPath = new URL('../src/pages/dashboards/PanditDashboardPage.jsx', import.meta.url);
const routerPath = new URL('../src/routes/AppRouter.jsx', import.meta.url);

test('Astrology Consultation entry targets the existing protected practitioner queue', async () => {
  const [desk, router] = await Promise.all([
    readFile(deskPath, 'utf8'),
    readFile(routerPath, 'utf8'),
  ]);

  assert.match(desk, /href="#astrology-consultation"[^>]*>\s*Astrology Consultation\s*<\/a>/);
  assert.match(desk, /id="astrology-consultation"[\s\S]*?myConsultations\.map/);
  assert.match(desk, /bookingService\.updateStatus\('consultation'/);
  assert.match(desk, /c\.paymentVerified/);
  assert.match(router, /path="practitioner"[\s\S]*?'super_admin'[\s\S]*?<PanditDashboardPage \/>/);
});
