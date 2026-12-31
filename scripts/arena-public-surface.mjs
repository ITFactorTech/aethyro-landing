// Arena not-public surface check (local draft, live_write=false).
// Phase 8: the sitemap/root-page assertions used to read ../sitemap.xml
// directly, so a self-contained bundle of app/arena* + scripts/arena*
// crashed with ENOENT. The check logic is now pure and always tested;
// the real files are only read when present. Missing sitemap in default
// (repo) mode is a FAIL, never a skip; bundle mode must opt in via
// ARENA_BUNDLE=1 and reports SKIP, not pass. See
// ~/workspace/phase8-arena-bundle-draft/PREREG.md
import { existsSync, readFileSync, readdirSync } from 'fs';
import { join } from 'path';

// Pure: returns problem strings, [] when the surface is clean.
// rootPages: array of [name, text] pairs.
export function publicSurfaceProblems({ sitemapText, rootPages,
                                        sitemapNeedle, pageNeedle }) {
  const problems = [];
  if (typeof sitemapText !== 'string' || sitemapText.length === 0) {
    problems.push('sitemap_missing');
  } else if (sitemapText.includes(sitemapNeedle)) {
    problems.push('sitemap_contains:' + sitemapNeedle);
  }
  for (const [name, text] of rootPages || []) {
    if (typeof text === 'string' && text.includes(pageNeedle)) {
      problems.push('root_page_links:' + name);
    }
  }
  return problems;
}

// Real files, or null when there is no sitemap.xml at root (bundle).
export function loadPublicSurface(root) {
  const sitemapPath = join(root, 'sitemap.xml');
  if (!existsSync(sitemapPath)) return null;
  const rootPages = readdirSync(root)
    .filter(f => f.endsWith('.html'))
    .map(f => [f, readFileSync(join(root, f), 'utf8')]);
  return { sitemapText: readFileSync(sitemapPath, 'utf8'), rootPages };
}

// Shared assertion block for the two arena tests. `ok` is the test's
// counter; skipped checks are printed and never counted as passes.
export function checkNotPublic({ root, ok, sitemapNeedle, pageNeedle,
                                 label }) {
  // Negative controls: the logic itself, in every mode.
  const clean = { sitemapText: '<urlset><loc>https://example.com/</loc></urlset>',
                  rootPages: [['index.html', '<a href="./pricing.html">p</a>']],
                  sitemapNeedle, pageNeedle };
  ok(label + ' surface: clean accepted',
    publicSurfaceProblems(clean).length === 0);
  ok(label + ' surface: sitemap inclusion rejected',
    publicSurfaceProblems({ ...clean,
      sitemapText: clean.sitemapText + sitemapNeedle })
      .some(p => p.startsWith('sitemap_contains')));
  ok(label + ' surface: root-page link rejected',
    publicSurfaceProblems({ ...clean,
      rootPages: [['index.html', '<a href="./' + pageNeedle + '.html">x</a>']] })
      .some(p => p.startsWith('root_page_links')));
  ok(label + ' surface: missing sitemap rejected',
    publicSurfaceProblems({ ...clean, sitemapText: null })
      .includes('sitemap_missing'));

  const surface = loadPublicSurface(root);
  if (surface) {
    const problems = publicSurfaceProblems(
      { ...surface, sitemapNeedle, pageNeedle });
    ok('absent from sitemap',
      !problems.some(p => p.startsWith('sitemap_')));
    ok('no public root page links to ' + label,
      !problems.some(p => p.startsWith('root_page_links')));
  } else if (process.env.ARENA_BUNDLE === '1') {
    console.log('SKIP absent from sitemap + no public root page links to ' +
      label + ' (bundle mode: no sitemap.xml; verified in repo mode)');
  } else {
    // Fail closed: in the repo a missing sitemap is a failure, not a skip.
    ok('absent from sitemap (sitemap.xml missing)', false);
    ok('no public root page links to ' + label +
      ' (sitemap.xml missing)', false);
  }
}
