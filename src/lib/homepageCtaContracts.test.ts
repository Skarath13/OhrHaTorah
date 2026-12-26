import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const homeSource = readFileSync(new URL('../pages/index.astro', import.meta.url), 'utf8');
const homeStyles = readFileSync(new URL('../../public/styles/home.css', import.meta.url), 'utf8');

test('hero actions size to the text, stack on narrow screens and wrap longer labels', () => {
    assert.match(homeSource, /as="span">Plan Your Visit<\/Editable>/);
    assert.match(homeSource, /as="span">Get Directions<\/Editable>/);
    assert.match(homeStyles, /\.home-hero-actions \{[^}]*width: min\(100%, 25rem\);[^}]*repeat\(auto-fit,/);
    assert.match(
        homeStyles,
        /\.home-button > span:not\(\.icon-swap\),[^{}]*\{[^}]*white-space: normal;[^}]*overflow-wrap: anywhere;/
    );
    assert.match(
        homeStyles,
        /@media \(max-width: 360px\) \{[\s\S]*?\.home-hero-actions \{ grid-template-columns: 1fr; \}/
    );
});
