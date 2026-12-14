import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

const explorer = new URL('../src/components/domain/JyotishaInteractiveExplorer.jsx', import.meta.url);
const astrologyPage = new URL('../src/pages/AstrologyPage.jsx', import.meta.url);

test('interactive explorer exposes touch-sized selectors and direct links to returned chart details', async () => {
  const source = await readFile(explorer, 'utf8');
  assert.match(source, /getExplorerSelectorData\(featureData\)/);
  assert.match(source, /aria-label="Direct selectors for returned Jyotisha data"/);
  assert.match(source, /Returned divisional charts/);
  assert.match(source, />Planet<\/h4>/);
  assert.match(source, /Rashi \/ sign/);
  assert.match(source, /House \/ Bhava/);
  assert.match(source, />Nakshatra<\/h4>/);
  assert.match(source, /min-h-\[44px\]/);
  assert.match(source, /onClick=\{\(\) => openDivisionInExplorer\(chart\.division\)\}/);
  assert.match(source, /setSelection\(getReturnedChartSelection\(chart\)\)/);
  assert.match(source, /selectorData\.planets\.map\(\(planet\) => planet\.division/);
  assert.match(source, /aria-label=\{`\$\{planet\.name\}: no returned chart placement`\}/);
  assert.match(source, /onChange=\{\(event\) => openDivisionInExplorer\(event\.target\.value\)\}/);
  assert.match(source, /onClick=\{\(\) => openHouseInExplorer\(house\.house, house\.division\)\}/);
  assert.match(source, /href="#jyotisha-career-evidence"/);
  assert.match(source, /href="#age-indexed-vimshottari"/);
  assert.match(source, /href="#jyotisha-relationship-evidence"/);
});

test('planet detail Varga rows open the same planet in each returned divisional chart', async () => {
  const source = await readFile(explorer, 'utf8');
  assert.match(source, /function PlanetDetails\(\{ featureData, selection, onSelect, onOpenPlanet,/);
  assert.match(source, /label=\{`Open \$\{details\.planetName\} in \$\{division\} chart`\}/);
  assert.match(source, /selected=\{selection\?\.type === 'planet' && selection\.division === division\}/);
  assert.match(source, /onClick=\{\(\) => onOpenPlanet\(details\.planetName, division\)\}/);
  assert.match(source, /onOpenPlanet=\{openPlanetInExplorer\}/);
});

test('Varga sign and house values link only through the corroborated planet chart cell', async () => {
  const source = await readFile(explorer, 'utf8');
  assert.match(source, /function PlanetDetails\(\{ featureData, selection, onSelect, onOpenPlanet, onOpenSign, onOpenHouse,/);
  assert.match(source, /const returnedCell = getReturnedPlanetChartCell\(featureData, details\.planetName, division\);/);
  assert.match(source, /returnedCell \? <SelectableLabel label=\{`Open \$\{details\.planetName\} Rashi \$\{returnedCell\.sign\} in \$\{division\} chart`\}[^>]*onClick=\{\(\) => onOpenSign\(returnedCell\.sign, division\)\}/);
  assert.match(source, /returnedCell \? <SelectableLabel label=\{`Open House \$\{returnedCell\.house\} containing \$\{details\.planetName\} in \$\{division\} chart`\}[^>]*onClick=\{\(\) => onOpenHouse\(returnedCell\.house, division\)\}/);
  assert.match(source, /onOpenSign=\{openSignInExplorer\} onOpenHouse=\{openHouseInExplorer\}/);
});

test('linked house/sign planet selections open their returned division in the main chart', async () => {
  const source = await readFile(explorer, 'utf8');
  assert.match(source, /function LinkedHouseDetails\(\{ featureData, selection, onOpenPlanet, onOpenSign \}\)/);
  assert.match(source, /function LinkedSignDetails\(\{ featureData, selection, onOpenPlanet, onOpenHouse \}\)/);
  assert.equal((source.match(/onClick=\{\(\) => onOpenPlanet\(planet, division\)\}/g) || []).length, 2);
  assert.equal((source.match(/label=\{`Explore \$\{planet\} in \$\{division\}`\}/g) || []).length, 2);
  assert.match(source, /LinkedHouseDetails featureData=\{featureData\} selection=\{selection\} onOpenPlanet=\{openPlanetInExplorer\} onOpenSign=\{openSignInExplorer\}/);
  assert.match(source, /LinkedSignDetails featureData=\{featureData\} selection=\{selection\} onOpenPlanet=\{openPlanetInExplorer\} onOpenHouse=\{openHouseInExplorer\}/);
});

test('linked house/sign detail buttons open the exact returned chart cell', async () => {
  const source = await readFile(explorer, 'utf8');
  assert.match(source, /label=\{`Explore sign \$\{house\.sign\} in \$\{division\}`\} selected=\{selection\.type === 'sign' && selection\.sign === house\.sign && selection\.division === division\} onClick=\{\(\) => onOpenSign\(house\.sign, division\)\}/);
  assert.match(source, /label=\{`Open House \$\{house\.house\} with sign \$\{selection\.sign\} in \$\{division\} chart`\} onClick=\{\(\) => onOpenHouse\(house\.house, division\)\}/);
  assert.match(source, /const openSignInExplorer = \(sign, targetDivision = 'D1'\) => \{[\s\S]*?const targetSelection = getReturnedSignSelection\(chart, sign\);[\s\S]*?if \(!targetSelection\) return;[\s\S]*?setDivision\(targetDivision\);[\s\S]*?setSelection\(targetSelection\);/);
});

test('Nakshatra and same-Nakshatra planet links open only a chart with that returned planet', async () => {
  const source = await readFile(explorer, 'utf8');
  assert.match(source, /function ReturnedPlanetChartLink\(\{ featureData, planet, onOpenPlanet, selected = false, children \}\)/);
  assert.match(source, /const targetDivision = getReturnedPlanetDivision\(featureData, planet\?\.name\);/);
  assert.match(source, /if \(!targetDivision\) return <span[\s\S]*?No returned chart placement/);
  assert.match(source, /label=\{`Open \$\{planet\.name\} in \$\{targetDivision\} chart`\} selected=\{selected\} onClick=\{\(\) => onOpenPlanet\(planet\.name, targetDivision\)\}/);
  assert.match(source, /details\.planetsInSameNakshatra\.map\(\(planet\) => <ReturnedPlanetChartLink key=\{planet\.name\} featureData=\{featureData\} planet=\{planet\} onOpenPlanet=\{onOpenPlanet\} selected=\{planet\.name === details\.planetName\}/);
  assert.match(source, /details\.planets\.map\(\(planet\) => <article key=\{planet\.name\} className="rounded-lg bg-ivory-100 p-3"><ReturnedPlanetChartLink featureData=\{featureData\} planet=\{planet\} onOpenPlanet=\{onOpenPlanet\}>\{planet\.name\}<\/ReturnedPlanetChartLink>/);
  assert.match(source, /function NakshatraDetails\(\{ featureData, selection, onOpenPlanet \}\)/);
  assert.match(source, /NakshatraDetails featureData=\{featureData\} selection=\{selection\} onOpenPlanet=\{openPlanetInExplorer\}/);
});

test('returned natal planet table links only to returned planet charts and corroborated D1 cells', async () => {
  const source = await readFile(explorer, 'utf8');
  assert.match(source, /const natalD1Cell = getReturnedNatalPlanetCell\(featureData, planet\.name\);/);
  assert.match(source, /const returnedDivision = getReturnedPlanetDivision\(featureData, planet\.name\);/);
  assert.match(source, /<ReturnedPlanetChartLink featureData=\{featureData\} planet=\{planet\} onOpenPlanet=\{openPlanetInExplorer\}/);
  assert.match(source, /onClick=\{\(\) => openSignInExplorer\(natalD1Cell\.sign, natalD1Cell\.division\)\}/);
  assert.match(source, /onClick=\{\(\) => openHouseInExplorer\(natalD1Cell\.house, natalD1Cell\.division\)\}/);
  assert.match(source, /Number\.isInteger\(planet\.pada\) && planet\.pada >= 1 && planet\.pada <= 4 \? <ReturnedPlanetChartLink/);
  assert.match(source, /typeof planet\.nakshatra === 'string' && planet\.nakshatra\.trim\(\) \? <SelectableLabel/);
});

test('interactive explorer validates transit snapshots and displays house counts only from the validated projection', async () => {
  const source = await readFile(explorer, 'utf8');
  assert.match(source, /buildValidatedCurrentTransitSnapshot\(featureData\?\.currentTransits, \{ includeMotion: true \}\)/);
  assert.match(source, /TRANSIT_MOTION_COPY\.disclosure/);
  assert.match(source, /Motion · direction \+ 24-hour mean \(°\/day\)/);
  assert.match(source, /formatTransitDailyMotion\(planet\.dailyMotionDegPerDay, language\)/);
  assert.match(source, /centered 24-hour difference of locally calculated sidereal longitudes/);
  assert.match(source, /getTransitHouseProjection\(featureData\)/);
  assert.match(source, /getTransitNatalSameSignComparison\(featureData\)/);
  assert.match(source, /const transitPlanetDivision = getReturnedPlanetDivision\(featureData, planet\.name\);/);
  assert.match(source, /const transitSignSelection = getReturnedSignSelection\(d1Chart, planet\.sign\);/);
  assert.match(source, /const lagnaHouseSelection = house \? getReturnedHouseSelection\(d1Chart, house\.fromLagna\) : null;/);
  assert.match(source, /const moonHouseSelection = house \? getReturnedHouseSelection\(d1Chart, house\.fromMoon\) : null;/);
  assert.match(source, /<ReturnedPlanetChartLink featureData=\{featureData\} planet=\{planet\} onOpenPlanet=\{openPlanetInExplorer\} selected=\{selection\?\.type === 'planet' && selection\.planet === planet\.name && selection\.division === transitPlanetDivision\}/);
  assert.doesNotMatch(source, /onClick=\{\(\) => selectPlanet\(planet\.name\)\}/);
  assert.match(source, /Open returned D1 Rashi \$\{planet\.sign\} from transit snapshot/);
  assert.match(source, /Open returned D1 House \$\{house\.fromLagna\} from transit from Lagna/);
  assert.match(source, /Open returned D1 House \$\{house\.fromMoon\} from transit from Moon/);
  assert.match(source, /const transitTimestamp = details\.transit \?/);
  assert.match(source, /Natal D1 and transit same-sign comparison/);
  assert.match(source, /जन्म D1 र गोचरको एउटै राशि तुलना/);
  assert.match(source, /position\.natalPlanetsSameSign\.map\(\(planet, index\) => <React\.Fragment key=\{planet\}>/);
  assert.match(source, /selected=\{selection\?\.type === 'planet' && selection\.planet === planet\}/);
  assert.match(source, /onClick=\{\(\) => openPlanetInExplorer\(planet, 'D1'\)\}/);
  assert.match(source, /localizedCopy\(TRANSIT_NATAL_COPY\.none, language\)/);
  assert.doesNotMatch(source, /position\.natalPlanetsSameSign\.join\(', '\)/);
  assert.match(source, /Same-sign comparison only; it does not claim a degree-based conjunction, aspect, timing window, or outcome/);
  assert.match(source, /Whole-sign house from Lagna/);
  assert.match(source, /Whole-sign house from Moon/);
  assert.match(source, /House numbers are sign counts from validated D1 Lagna\/Moon signs to the validated transit sign/);
  assert.match(source, /Whole-sign house numbers are unavailable because a validated D1 chart with Lagna and Moon and a complete validated transit snapshot are not both available/);
  assert.doesNotMatch(source, /Current transit house placements are not returned by the engine/);
  assert.doesNotMatch(source, /no transit-house placements/);
  assert.match(source, /failed validation/);
  assert.doesNotMatch(source, /const transit = featureData\?\.currentTransits;/);
});

test('Dasha timeline lord links open a returned placement and stay non-clickable when absent', async () => {
  const source = await readFile(explorer, 'utf8');
  assert.match(source, /function DashaTimeline\(\{ featureData, timeline, language, selection, onSelectLord,/);
  assert.match(source, /const targetDivision = getReturnedPlanetDivision\(featureData, lord\);/);
  assert.match(source, /if \(!targetDivision\) return <span[\s\S]*?No returned chart placement/);
  assert.match(source, /aria-label=\{`Open \$\{lord\} in \$\{targetDivision\} chart`\} onClick=\{\(\) => onSelectLord\(lord, targetDivision\)\}/);
  assert.match(source, /onSelectLord=\{\(lord, targetDivision\) => openPlanetInExplorer\(lord, targetDivision\)\}/);
});

test('saved chart layout initializes shared state and live changes reach both chart previews', async () => {
  const source = await readFile(astrologyPage, 'utf8');
  assert.match(source, /setLayout\(saved\.chartLayout \|\| savedInput\.chartLayout \|\| 'north_indian'\);/);
  assert.match(source, /<JyotishaInteractiveExplorer[^>]*chartLayout=\{layout\} onChartLayoutChange=\{handleChartLayoutChange\}/);
  assert.match(source, /<JyotishaReportPreview[^>]*layout=\{layout\}/);
  assert.doesNotMatch(source, /<JyotishaReportPreview[^>]*layout=\{savedReport\?\.chartLayout \|\| layout\}/);
});

test('saved layout changes persist for owners and remain view-only for assigned reports', async () => {
  const [page, service] = await Promise.all([
    readFile(astrologyPage, 'utf8'),
    readFile(new URL('../src/services/authService.js', import.meta.url), 'utf8'),
  ]);
  assert.match(page, /if \(isAssignedReport\(savedReport\)\)\s*\{\s*setSaveMessage\('Assigned report layout changed for this view only/);
  assert.match(page, /authService\.updateMyJyotishaReportLayout\(reportId, nextLayout\)/);
  assert.match(page, /authService\.updateMyGuestJyotishaReportLayout\(guestCredential, reportId, nextLayout\)/);
  assert.match(page, /chartLayout: nextLayout, input: \{ \...\(current\.input \|\| \{\}\), chartLayout: nextLayout \}/);
  assert.match(service, /updateMyJyotishaReportLayout: \(id, chartLayout\) => apiClient\.patch/);
  assert.match(service, /updateMyGuestJyotishaReportLayout: \(credential, id, chartLayout\) => apiClient\.patch/);
});

test('report Dasha section links to the full timeline only when the validated timeline and explorer are available', async () => {
  const source = await readFile(astrologyPage, 'utf8');
  assert.match(source, /report\.vimshottariDasha\.ageIndexedTimelineAvailable && showDashaTimelineLink/);
  assert.match(source, /href="#age-indexed-vimshottari"/);
  assert.match(source, /showDashaTimelineLink=\{shouldShowJyotishaReportView\(savedReport, settings\?\.publicVisibility\?\.interactiveExplorer !== false\)\}/);
});
