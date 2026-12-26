import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { rabbi } from '../data/rabbi.ts';

const readSource = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

const homeSource = readSource('../pages/index.astro');
const aboutSource = readSource('../pages/about.astro');
const expectSource = readSource('../pages/expect.astro');
const servicesSource = readSource('../pages/services.astro');
const homeStyles = readSource('../../public/styles/home.css');
const legacyStyles = readSource('../../public/styles/style.css');
const liveClockSource = readSource('../components/islands/LiveClock.astro');
const candleLightingSource = readSource('../components/islands/CandleLighting.astro');
const navigationSource = readSource('../components/layout/Navigation.astro');
const mobileNavigationSource = readSource('../components/layout/MobileNavigation.astro');
const archiveSource = readSource('../../docs/ARCHIVED_FEATURES.md');
const voiceSource = readSource('../../CONTENT_VOICE.md');

test('computed prayer times are retired from the homepage without dormant runtime', () => {
    assert.doesNotMatch(homeSource, /Prayer Times|home-prayer|zmanim\?|fetchPrayerTimes/);
    assert.doesNotMatch(homeStyles, /\.home-prayer/);
    assert.doesNotMatch(legacyStyles, /\.prayer-(?:times|row|name|time|last-updated)|\.mobile-prayer-section/);
    assert.match(archiveSource, /Computed prayer-times panel/i);
    assert.match(archiveSource, /06a750cf192ef3126b7f430e2af5fc58a45b5e95/);
});

test('Shabbat at a glance keeps candle lighting and presents the upcoming Shabbat details', () => {
    assert.match(homeSource, /<CandleLighting \/>/);
    assert.match(homeSource, /<LiveClock \/>/);
    assert.match(homeStyles, /\.home-dashboard-grid \{ display: grid; grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/);
    assert.match(liveClockSource, />Upcoming Shabbat</);
    assert.match(liveClockSource, /<dl class="clock-stack">/);
    assert.equal(liveClockSource.match(/as="dt" class="clock-label"/g)?.length, 3);
    assert.equal(liveClockSource.match(/<dd\b/g)?.length, 3);
    assert.match(liveClockSource, />Hebrew Date</);
    assert.match(liveClockSource, />Gregorian Date</);
    assert.match(liveClockSource, />Afternoon Shabbat Service</);
    assert.match(liveClockSource, /datetime="14:30"[^>]*>2:30 p\.m\.<\/time>/);
    assert.match(homeStyles, /\.clock-service-time[^)]*\.clock-time\) \{\s*color: #fff !important;/);
    assert.match(homeStyles, /\.clock-panel-service/);
    assert.match(legacyStyles, /button\[hidden\] \{ display: none !important;/);
    assert.doesNotMatch(liveClockSource, /Pacific Time|sidebar-pacific-time|updatePacificTime/);
    assert.match(liveClockSource, /strictlyFollowing: true/);
    assert.match(candleLightingSource, /formatCongregationDate/);
    assert.match(candleLightingSource, /formatCongregationTime/);
});

test('Shabbat gathering uses the approved afternoon schedule', () => {
    assert.match(homeSource, /<Editable field="home\.shabbat-service-title" as="h3">Afternoon Shabbat Service<\/Editable>/);
    for (const source of [homeSource, servicesSource]) {
        assert.match(source, /We plan to transition to morning services \(<em>Shacharit<\/em>\)\./);
    }
    assert.match(homeSource, /<time datetime="14:30">2:30 p\.m\.<\/time>[\s\S]*?>Messianic Jewish Music and Dance<\/Editable>/);
    assert.match(homeSource, /<time datetime="15:00">3:00 p\.m\.<\/time>[\s\S]*?>Traditional Prayers and Torah Service<\/Editable>/);
    assert.match(homeSource, /<time datetime="16:30">4:30 p\.m\.<\/time>[\s\S]*?>Kiddush, food, and discussion<\/Editable>/);
    for (const source of [servicesSource, expectSource]) {
        assert.match(source, /(?:<div class="time-badge green">|<Editable field="[^"]+" as="div" class="time-badge green">)4:30 p\.m\.<\/(?:div|Editable)>[\s\S]*?(?:<strong>|<Editable field="[^"]+" as="strong">)Kiddush, food, and discussion<\/(?:strong|Editable)>/);
        assert.doesNotMatch(source, /Interactive Scripture Discussion/);
    }
    assert.doesNotMatch(homeSource, /home-timeline-row-friday|Shabbat begins at home|Festive Shabbat meals in the home/);
});

test('the leadership-approved welcome, About Us, and rabbi copy remains exact', () => {
    assert.match(
        homeSource,
        /<strong>Kehilat Ohr HaTorah<\/strong> is a Messianic Jewish synagogue in Orange County, California\. We warmly welcome both Jewish and non-Jewish individuals, interfaith couples, and families\./,
    );
    assert.match(
        homeSource,
        /<strong>Kehilat Ohr HaTorah:<\/strong> where Torah, tradition, Jewish life, and faith in Yeshua unite as one\./,
    );
    assert.match(homeSource, /is a newly formed UMJC-affiliated Messianic Jewish synagogue in Orange County, California\./);
    assert.match(homeSource, /Join with us in exploring the unmeasurable riches of Messiah Yeshua\./);
    assert.match(homeSource, /Our Shabbat services – prayers, Torah readings, and music – utilize both Hebrew and English\./);
    assert.match(homeSource, /Translations are always provided for spoken and written Hebrew\. Teachings and homilies are mostly in English\./);
    assert.match(homeSource, /<Editable field="rabbi-bio" as="p" class="home-rabbi-bio">\{rabbi\.bio\}<\/Editable>/);
    assert.match(homeSource, /<Editable field="rabbi-bio-extended" as="p" class="home-rabbi-bio">\{rabbi\.bioExtended\}<\/Editable>/);

    assert.equal(
        rabbi.bio,
        'Rabbi Ott has served in Rabbinic and congregational leadership for over 35 years. His extensive graduate work includes classical Jewish literature and commentary, Messianic Jewish and Christian theology, apologetics, music, and public education. He offers a warm, deep understanding of sacred Scripture and expansive Jewish thought with meaningful application to our lives today.',
    );
    assert.equal(
        rabbi.bioExtended,
        'Rabbi Ott loves welcoming new friends—please feel free to introduce yourself at an upcoming service or reach out to connect directly.',
    );

    assert.match(aboutSource, /href="\/mission"/);
    assert.match(aboutSource, /Jewish and non-Jewish individuals, interfaith couples, and families are welcome to come, listen, ask questions, and grow with us\./);
});

test('Shabbat timeline times scale legibly without squeezing service titles', () => {
    assert.match(
        homeStyles,
        /\.home-timeline-row time,\s*\.home-timeline-time \{[^}]*font-size: 1\.0625rem;[^}]*white-space: nowrap;/s
    );
    assert.match(homeStyles, /grid-template-columns: 5\.4rem minmax\(0, 1fr\)/);
    assert.match(homeStyles, /grid-template-columns: 4\.4rem minmax\(0, 1fr\)/);
});

test('homepage identity links lead to complete statements without excerpting commitments or values', () => {
    assert.match(homeSource, /<Editable field="home\.identity-title" as="h2" id="home-purpose-title">Our Identity<\/Editable>/);
    for (const anchor of ['vision-and-purpose', 'core-commitments', 'core-values']) {
        assert.ok(homeSource.includes(`href="/mission#${anchor}"`));
        assert.ok(readSource('../pages/mission.astro').includes(`id="${anchor}"`));
    }
    assert.doesNotMatch(homeSource, /homepageIdentityPreview|home-commitment-list|home-value-preview-grid/);
    assert.doesNotMatch(homeSource, /More about our leadership|about-us-text-3|home-about-details/);
    assert.match(navigationSource, /href="\/mission"[^\n]*Our identity/);
    assert.match(mobileNavigationSource, /href="\/mission"[^\n]*Our identity/);
});

test('location navigation and old bookmarks converge on the homepage map', () => {
    assert.match(readSource('../pages/location.astro'), /return Astro\.redirect\('\/#map', 301\)/);
    assert.match(homeSource, /id="map"[^>]*tabindex="-1"/);
    assert.match(homeSource, /two street entrances to Coastal Community Fellowship/);
    for (const source of [navigationSource, mobileNavigationSource, aboutSource, readSource('../pages/contact.astro'), readSource('../pages/holidays.astro')]) {
        assert.match(source, /href="\/#map"/);
        assert.doesNotMatch(source, /href="\/location/);
    }
});

test('approved public voice is durable project guidance', () => {
    assert.match(voiceSource, /precise, covenantal, communal, and declarative/);
    assert.match(voiceSource, /Torah Covenant faithfulness/);
    assert.match(voiceSource, /Jewish community life and tradition/);
    assert.match(voiceSource, /atoning death and resurrection of Yeshua/);
    assert.match(voiceSource, /emphasize the full congregation name with `<strong>`/);
    assert.match(voiceSource, /payment instructions must use the congregation's verified full name/);
    assert.match(voiceSource, /Do not publish internal bylaws material/);
});
