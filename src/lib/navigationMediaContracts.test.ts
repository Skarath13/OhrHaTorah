import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';

const navigationSource = readFileSync(
    new URL('../components/layout/Navigation.astro', import.meta.url),
    'utf8'
);
const mobileNavigationSource = readFileSync(
    new URL('../components/layout/MobileNavigation.astro', import.meta.url),
    'utf8'
);
const headerSource = readFileSync(
    new URL('../components/layout/Header.astro', import.meta.url),
    'utf8'
);
const chromeStyles = readFileSync(
    new URL('../../public/styles/chrome.css', import.meta.url),
    'utf8'
);
const homeStyles = readFileSync(
    new URL('../../public/styles/home.css', import.meta.url),
    'utf8'
);
const legacyStyles = readFileSync(
    new URL('../../public/styles/style.css', import.meta.url),
    'utf8'
);
const homeSource = readFileSync(
    new URL('../pages/index.astro', import.meta.url),
    'utf8'
);
const pageLayoutSource = readFileSync(
    new URL('../layouts/PageLayout.astro', import.meta.url),
    'utf8'
);
const heroRouteSource = readFileSync(
    new URL('../pages/api/hero-video/[variant].ts', import.meta.url),
    'utf8'
);

test('desktop dropdown headers are single disclosure buttons with navigable destinations only inside', () => {
    const rows = [...navigationSource.matchAll(/<div class="nav-item-row">([\s\S]*?)<\/div>/g)];
    assert.equal(rows.length, 5);
    for (const [, row] of rows) {
        assert.equal((row.match(/<button\b/g) ?? []).length, 1);
        assert.doesNotMatch(row, /<a\b|\bhref=/);
        assert.match(row, /type="button"/);
        assert.match(row, /aria-expanded="false"/);
        const submenuId = row.match(/aria-controls="([^"]+)"/)?.[1];
        assert.ok(submenuId);
        assert.match(navigationSource, new RegExp(`<div class="dropdown-content" id="${submenuId}">\\s*<a[^>]*href="/[^\"]*"`));
    }
    assert.match(navigationSource, /id="nav-welcome-submenu">\s*<a href="\/"/);
    assert.doesNotMatch(navigationSource, /nav-mobile-page-link/);
    assert.match(navigationSource, /<li><a href="\/contact"/);
    assert.match(navigationSource, /<li><a href="\/donate"/);
});

test('mobile section covers only disclose and retain the same destinations as desktop', () => {
    const summaries = [...mobileNavigationSource.matchAll(/<summary class="mobile-nav-summary">([\s\S]*?)<\/summary>/g)];
    assert.equal(summaries.length, 5);
    for (const [, summary] of summaries) {
        assert.doesNotMatch(summary, /<a\b|<button\b|\bhref=|onclick=/);
    }
    const destinations = (source: string) => [...source.matchAll(/<a\b[^>]*href="([^"]+)"/g)].map(match => match[1]).sort();
    assert.deepEqual(destinations(mobileNavigationSource), destinations(navigationSource));
    assert.match(mobileNavigationSource, /class="mobile-nav-direct-link" href="\/contact"/);
    assert.match(mobileNavigationSource, /class="mobile-nav-direct-link" href="\/donate"/);
});

test('mobile navigation is an isolated native dialog with native disclosure groups', () => {
    assert.match(headerSource, /aria-controls="mobile-nav-dialog"/);
    assert.match(headerSource, /commandfor="mobile-nav-dialog"\s+command="show-modal"/);
    assert.match(mobileNavigationSource, /commandfor="mobile-nav-dialog"\s+command="close"/);
    assert.match(mobileNavigationSource, /<dialog class="mobile-nav-dialog" id="mobile-nav-dialog"/);
    assert.equal((mobileNavigationSource.match(/<details class="mobile-nav-group">/g) ?? []).length, 5);
    assert.match(mobileNavigationSource, /mobileNavDialog\.showModal\(\)/);
    assert.match(mobileNavigationSource, /mobileNavDialog\.close\(\)/);
    assert.match(mobileNavigationSource, /mobileNavScroll\.scrollTop = 0/);
    assert.match(mobileNavigationSource, /mobile-nav-landing-link" href="\/"/);
    assert.match(mobileNavigationSource, /href="\/services"[^\n]+>Shabbat services<\/Editable>/);
    assert.match(mobileNavigationSource, /href="\/resources"[^\n]+>Messianic Jewish resources<\/Editable>/);
    assert.doesNotMatch(mobileNavigationSource, /overview|Common questions/);

    for (const legacyClass of ['nav-container', 'nav-links', 'dropdown', 'nav-overlay', 'nav-drawer']) {
        assert.doesNotMatch(
            mobileNavigationSource,
            new RegExp(`class="[^"]*\\b${legacyClass}\\b`),
            `mobile dialog must not reuse legacy .${legacyClass} geometry`
        );
    }

    assert.match(chromeStyles, /\.mobile-nav-dialog\[open\] \{\s*display: grid !important;/);
    assert.match(chromeStyles, /\.mobile-nav-dialog \{[\s\S]*?height: 100dvh !important;[\s\S]*?grid-template-rows: auto minmax\(0, 1fr\);/);
    assert.match(chromeStyles, /\.mobile-nav-scroll \{[\s\S]*?overflow-y: auto;/);
});

test('both menus lead directly to the weekly readings, and previous Shabbat bookmarks still resolve', () => {
    for (const menu of [navigationSource, mobileNavigationSource]) {
        assert.match(menu, /href="\/#weekly-torah-readings"[^\n]+field="nav\.torah-readings"/);
    }
    assert.match(homeSource, /id="weekly-torah-readings"[^>]*tabindex="-1"/);
    assert.match(homeSource, /id="shabbat-activities-section"/);
});

test('the logo recovers if the animation does not arrive and never interrupts an active unfurl', () => {
    const script = homeSource.match(/data-hero-scroll-host>[\s\S]*?<script is:inline>([\s\S]*?)<\/script>/)?.[1];
    assert.ok(script);
    function setup(seen = false, reduce = false) {
        const host = { dataset: {} as { heroScroll?: string } };
        let timeout: (() => void) | undefined;
        vm.runInNewContext(script!, {
            document: { currentScript: { parentElement: host } },
            window: {
                sessionStorage: { getItem: () => seen ? '1' : null },
                matchMedia: () => ({ matches: reduce }),
                WebGL2RenderingContext: {},
                setTimeout: (fn: () => void) => { timeout = fn; },
            },
        });
        return { host, timeout };
    }
    const { host, timeout } = setup();
    assert.equal(host.dataset.heroScroll, 'pending');
    assert.ok(timeout);
    timeout();
    assert.equal(host.dataset.heroScroll, undefined);
    const playing = setup();
    playing.host.dataset.heroScroll = 'playing';
    playing.timeout!();
    assert.equal(playing.host.dataset.heroScroll, 'playing');
    assert.equal(setup(true).host.dataset.heroScroll, undefined);
    assert.equal(setup(false, true).host.dataset.heroScroll, undefined);
});

test('navigation typography scales with its available menu-card width', () => {
    assert.match(chromeStyles, /\.mobile-nav-list \{[\s\S]*?container-type: inline-size;/);
    assert.match(chromeStyles, /\.mobile-nav-list > \* \{[^}]*container-type: inline-size;/s);
    assert.match(
        chromeStyles,
        /\.mobile-nav-summary,\s*\.mobile-nav-direct-link \{[^}]*font-size: clamp\(1rem, 5\.5cqi, 1\.125rem\);[^}]*white-space: nowrap;/s
    );
    assert.match(
        chromeStyles,
        /\.mobile-nav-submenu-link \{[^}]*font-size: clamp\(1rem, 4\.5cqi, 1rem\);/s
    );
    assert.match(
        chromeStyles,
        /@media \(min-width: 1360px\) \{[\s\S]*?\.site-navigation-shell \.nav-links > li \{[^}]*container-type: inline-size;[\s\S]*?font-size: clamp\(1\.125rem, 9cqi, 1\.25rem\) !important;/s
    );
});

test('legacy 431-768 nav positioning cannot move the mobile dialog below the viewport', () => {
    assert.match(
        legacyStyles,
        /@media \(min-width: 431px\) and \(max-width: 768px\) \{[\s\S]*?\.nav-links \{[\s\S]*?position: absolute;[\s\S]*?top: 100%;/
    );
    assert.doesNotMatch(mobileNavigationSource, /class="[^"]*\bnav-links\b/);
    assert.match(chromeStyles, /\.site-navigation-shell \.nav-container,\s*\.site-navigation-shell \.nav-container\.active \{\s*display: none !important;/);
    assert.match(homeSource, /<\/div>\s*<MobileNavigation \/>/);
    assert.match(pageLayoutSource, /<\/div>\s*<MobileNavigation \/>/);
    assert.doesNotMatch(navigationSource, /nav-drawer-header|nav-close-btn|nav-overlay/);
});

test('homepage and byte-range route use the versioned eased forward-reverse hero media', () => {
    const variants = ['desktop', 'mobile'];

    for (const variant of variants) {
        const mp4Name = `ohr-hatorah-hero-${variant}-loop-v3.mp4`;
        const webmName = `ohr-hatorah-hero-${variant}-loop-v3.webm`;
        assert.match(heroRouteSource, new RegExp(mp4Name.replaceAll('.', '\\.')));
        assert.match(homeSource, new RegExp(webmName.replaceAll('.', '\\.')));
        assert.ok(existsSync(new URL(`../../public/media/hero/${mp4Name}`, import.meta.url)));
        assert.ok(existsSync(new URL(`../../public/media/hero/${webmName}`, import.meta.url)));
    }

    assert.match(homeSource, /<video[\s\S]*?\sloop\s/);
    const video = homeSource.match(/<video\b[^>]*>/)?.[0] ?? '';
    assert.match(video, /preload="none"/);
    assert.doesNotMatch(video, /\bautoplay\b/);
    assert.match(homeSource, /let heroIsVisible = false/);
    assert.match(homeSource, /source:last-of-type[\s\S]*?addEventListener\('error', showStillImage\)/);
    assert.match(homeSource, /\/api\/hero-video\/mobile-v3/);
    assert.match(homeSource, /\/api\/hero-video\/desktop-v3/);
    assert.doesNotMatch(homeSource, /hero-(?:video\/)?(?:mobile|desktop)(?:-loop)?-v2/);
});

test('responsive brand fills the fixed header and hero separates brand from copy at every width', () => {
    assert.match(chromeStyles, /--site-nav-content-height: 64px;/);
    assert.match(
        chromeStyles,
        /--site-nav-height: calc\(var\(--site-nav-content-height\) \+ env\(safe-area-inset-top\)\);/
    );
    assert.match(chromeStyles, /\.site-navigation-shell \.mobile-site-mark \{[\s\S]*?width: 72px !important;[\s\S]*?height: 48px !important;/);
    assert.match(chromeStyles, /@media \(max-width: 359px\) \{[\s\S]*?width: 66px !important;[\s\S]*?height: 44px !important;/);
    assert.match(chromeStyles, /@media \(min-width: 768px\) and \(max-width: 1023px\) \{[\s\S]*?width: 75px !important;[\s\S]*?height: 50px !important;/);
    assert.match(chromeStyles, /@media \(min-width: 1024px\) and \(max-width: 1359px\) \{[\s\S]*?width: 78px !important;[\s\S]*?height: 52px !important;/);

    assert.match(homeStyles, /\.home-hero-inner \{[\s\S]*?display: grid;[\s\S]*?min-height: inherit;[\s\S]*?grid-template-rows: auto minmax\(clamp\(2\.5rem, 10dvh, 8rem\), 1fr\) auto;/);
    assert.match(homeStyles, /\.home-hero-copy \{[\s\S]*?grid-row: 3;[\s\S]*?align-self: end;/);
    assert.match(homeStyles, /\.home-hero-logo \{[\s\S]*?grid-row: 1;/);
    assert.doesNotMatch(homeStyles, /\.home-hero-copy \{[^}]*margin-top: auto;/);
    assert.match(homeStyles, /@media \(min-width: 768px\) \{[\s\S]*?\.home-hero-logo \{ justify-self: center; \}/);
    assert.match(homeStyles, /@media \(min-width: 768px\) \{[\s\S]*?\.home-hero-copy \{[\s\S]*?justify-items: center;[\s\S]*?text-align: center;/);
    assert.match(homeStyles, /@media \(min-width: 768px\) \{[\s\S]*?\.home-hero-actions \{ margin-inline: auto; \}/);
});

test('the centered Give navigation keeps the established donation URL', () => {
    for (const source of [navigationSource, mobileNavigationSource]) {
        assert.match(source, /<a [^>]*href="\/donate"[^>]*>\s*<SiteIcon name="heart"(?: class="mobile-nav-icon")? \/>\s*<Editable field="nav\.donate" as="span">Give<\/Editable>/);
    }
    assert.match(chromeStyles, /grid-auto-columns: max-content;\s*justify-content: center !important;/);
    assert.match(chromeStyles, /\.mobile-nav-summary,\s*\.mobile-nav-direct-link \{[^}]*justify-content: center;/);
});
