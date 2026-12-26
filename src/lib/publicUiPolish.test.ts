import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const repositoryRoot = fileURLToPath(new URL('../..', import.meta.url));
const homepage = readFileSync(`${repositoryRoot}/src/pages/index.astro`, 'utf8');
const calendarComponent = readFileSync(
    `${repositoryRoot}/src/components/islands/CongregationCalendar.astro`,
    'utf8',
);
const homeStyles = readFileSync(`${repositoryRoot}/public/styles/home.css`, 'utf8');
const chromeStyles = readFileSync(`${repositoryRoot}/public/styles/chrome.css`, 'utf8');
const directionsMap = readFileSync(`${repositoryRoot}/src/components/maps/DirectionsMap.astro`, 'utf8');
const directionsMapArt = readFileSync(`${repositoryRoot}/src/components/maps/DirectionsMapArt.astro`, 'utf8');
const footer = readFileSync(
    `${repositoryRoot}/src/components/layout/Footer.astro`,
    'utf8',
);

test('the homepage map is drawn on the site, with no third-party map or cross markers', () => {
    assert.match(homepage, /import DirectionsMap from '\.\.\/components\/maps\/DirectionsMap\.astro';/);
    assert.match(homepage, /<div class="map-container">\s*<DirectionsMap \/>\s*<\/div>/);
    assert.doesNotMatch(homepage, /<iframe\b|maps\.google\.com\/maps\?|output=embed/);
    assert.doesNotMatch(homepage, /data-map-load|data-map-facade|syncMapLoading|loadInteractiveMap/);
    assert.match(homepage, /as="span">Open directions<\/Editable>/);
    // Both crops describe the route for assistive technology.
    assert.equal(directionsMap.match(/role="img"/g)?.length, 2);
    assert.match(directionsMap, /take the Brookhurst Street exit and go north to Slater Avenue\. Turn right on Slater Avenue\./);
    // The destination is marked with a Star of David; the drawing never includes a cross.
    assert.match(directionsMapArt, /class="dm-site-star" d="M320 264L326\.9 276H313\.1ZM320 280L326\.9 268H313\.1Z"/);
    assert.doesNotMatch(`${directionsMap}\n${directionsMapArt}`, /church|crucifix|fa-cross/i);
    // The route draws once, only for motion-safe visitors, and print shows the finished drawing.
    assert.match(directionsMap, /prefers-reduced-motion: no-preference/);
    assert.match(directionsMap, /observer\.unobserve\(entry\.target\)/);
    assert.match(directionsMapArt, /@media screen \{\s*:global\(\.dm-animate\) \.dm-route/);
    // The drawing sizes itself, so phones show "Open directions" right under the map.
    assert.match(homeStyles, /\.home-map-card \.map-container \{ position: relative; flex: none; height: auto;/);
    assert.doesNotMatch(homeStyles, /\.home-map-card \.map-container \{ min-height: 280px; \}/);
});

test('homepage contact label and Scripture proportions reflect the requested balance', () => {
    assert.match(
        homepage,
        />Mailbox<\/Editable><Editable[^>]*>360 E\. 1st Street, #856<br>Tustin, CA 92780<\/Editable>/,
    );
    assert.doesNotMatch(homepage, /<strong>Mail<\/strong><p>360 E\. 1st Street/);
    assert.match(
        homeStyles,
        /\.home-torah-quote \.home-shell \{[^}]*minmax\(0, 1\.18fr\) minmax\(280px, 0\.82fr\)/,
    );
    assert.match(
        homeStyles,
        /\.home-torah-quote-primary p \{[^}]*font-size: clamp\(1\.42rem, 2\.45vw, 2\.1rem\)/,
    );
    assert.match(
        homeStyles,
        /\.home-torah-quote-secondary p \{[^}]*font-size: clamp\(1\.3rem, 2\.2vw, 1\.9rem\)/,
    );
    assert.match(homeStyles, /\.home-torah-quote blockquote p \{[^}]*text-wrap: balance/);
    assert.match(homeStyles, /\.home-torah-quote \.home-verse-keep \{ white-space: nowrap; \}/);
    assert.match(homeStyles, /@media \(min-width: 768px\) and \(max-width: 899px\) \{[\s\S]*?\.home-torah-quote \.home-shell \{ grid-template-columns: 64px minmax\(0, 1fr\);/);
    assert.equal([...homepage.matchAll(/class="home-verse-keep"/g)].length, 12);
    assert.match(homepage, /home-verse-keep">is a Tree of Life</);
    assert.match(homepage, /home-verse-keep">are ways of pleasantness</);
    assert.match(homepage, /home-verse-keep">to You, <span class="divine-name">/);
    assert.match(
        homeStyles,
        /@media \(max-width: 767px\) \{[\s\S]*?\.home-torah-quote-primary p \{ font-size: 1\.28rem;[\s\S]*?\.home-torah-quote-secondary p \{ font-size: 1\.21rem; \}/,
    );
});

test('calendar fills complete viewport-sized rows and keeps its source license in an accessible disclosure', () => {
    assert.match(calendarComponent, /mobileDateLimit = 3/);
    assert.match(calendarComponent, /tabletDateLimit = 6/);
    assert.match(calendarComponent, /desktopDateLimit = 9/);
    assert.match(calendarComponent, /matchMedia\('\(max-width: 599px\)'\)/);
    assert.match(calendarComponent, /matchMedia\('\(min-width: 1180px\)'\)/);
    assert.match(calendarComponent, /mobileLayoutQuery\.addEventListener\('change', handleCalendarLayoutChange\)/);
    assert.match(calendarComponent, /desktopLayoutQuery\.addEventListener\('change', handleCalendarLayoutChange\)/);
    assert.match(calendarComponent, /<details class="kehilat-calendar-attribution">/);
    assert.match(calendarComponent, /<span>Calendar sources &amp; license<\/span>/);
    assert.match(
        calendarComponent,
        /Jewish holiday and candle-lighting data provided by[\s\S]*?Hebcal\.com[\s\S]*?licensed under[\s\S]*?CC BY 4\.0[\s\S]*?reformatted for this list\./,
    );
    assert.doesNotMatch(calendarComponent, /<p class="kehilat-calendar-attribution">/);
    assert.match(homeStyles, /\.kehilat-calendar-attribution > summary \{[^}]*min-height: 44px;[^}]*cursor: pointer;/);
    assert.match(homeStyles, /\.kehilat-calendar-attribution > summary:focus-visible \{/);
    assert.match(homeStyles, /\.kehilat-calendar-attribution > p \{[^}]*max-width: 44rem;/);
    assert.doesNotMatch(homepage, /Gathering Details/);
});

test('calendar cards omit item counts and keep fluid Gregorian and Hebrew dates together', () => {
    assert.doesNotMatch(calendarComponent, /kehilat-calendar-date-count/);
    assert.doesNotMatch(calendarComponent, /group\.events\.length.*(?:item|items)/);
    assert.match(calendarComponent, /formatHebrewCalendarDate\(event\.extendedProps\.hebrewDate\)/);
    assert.match(calendarComponent, /stripRepeatedHebrewYear\([\s\S]*?event\.extendedProps\.hebrewDate/);
    assert.match(calendarComponent, /className = 'kehilat-calendar-gregorian-date'/);
    assert.match(calendarComponent, /className = 'kehilat-calendar-event-hebrew-date'/);
    assert.match(
        homeStyles,
        /\.kehilat-calendar-date-heading \{[^}]*font-size: clamp\([^}]*white-space: nowrap;/,
    );
    assert.match(
        homeStyles,
        /\.kehilat-calendar-gregorian-date,[\s\S]*?\.kehilat-calendar-event-hebrew-date \{ white-space: nowrap; \}/,
    );
    assert.doesNotMatch(homeStyles, /\.kehilat-calendar-date-count/);
});

test('mobile weekly readings stay open and shared footer controls remain stable', () => {
    assert.match(
        homepage,
        /<section class="home-reading-card" id="weekly-torah-readings" aria-labelledby="weekly-readings-title" tabindex="-1">/,
    );
    assert.match(
        homepage,
        /<Editable field="home\.readings-title" as="h3" class="home-reading-heading" id="weekly-readings-title">Explore this week's Torah readings<\/Editable>/,
    );
    assert.doesNotMatch(homepage, /<details class="home-reading-card/);
    assert.doesNotMatch(homepage, /\.home-reading-details/);
    const mobileReadingFrame = homeStyles.match(
        /@media \(max-width: 767px\) \{[\s\S]*?\.home-reading-heading \{[^}]*display: flex;[^}]*min-height: (\d+)px;/,
    );
    assert.ok(mobileReadingFrame && Number(mobileReadingFrame[1]) >= 170, 'mobile readings retain a usable image frame');

    assert.match(
        chromeStyles,
        /body \.site-footer \.footer-legal \{[^}]*position: static;[^}]*background: transparent;[^}]*box-shadow: none;/,
    );
    assert.match(footer, /classList\.toggle\('visible', window\.scrollY > 300\)/);
    assert.doesNotMatch(footer, /getBoundingClientRect\(\)/);
    assert.doesNotMatch(footer, /style\.setProperty\('bottom'/);
});
