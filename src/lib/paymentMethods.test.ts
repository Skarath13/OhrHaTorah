import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const repositoryRoot = fileURLToPath(new URL('../..', import.meta.url));
const donateSource = readFileSync(`${repositoryRoot}/src/pages/donate.astro`, 'utf8');
const zelleQrAsset = readFileSync(`${repositoryRoot}/public/images/payments/zelle-ohrhatorahoc-qr.png`);
const zelleWordmarkAsset = readFileSync(`${repositoryRoot}/public/images/payments/zelle-bank-wordmark.png`);
const paypalQrAsset = readFileSync(`${repositoryRoot}/public/images/payments/paypal-donation-qr.png`);
const expectedZelleQrSha256 = '029cd082d7ed5d771d2cd41d8cf9e9009719d5e08f776c3bf180265747ad27ef';
const expectedZelleWordmarkSha256 = '8c1e0c88e4706ee97013272b25fe0ae9d9e99cc722773c50048e6bdc26dfbedf';
const expectedPaypalQrSha256 = '0d3a54e810b811429f2cd4b3e6f9a28d7252a3d7070c3c48063ef04532c7d93b';

test('the published Zelle destination matches the bank-generated QR evidence', () => {
    const paymentUrl = donateSource.match(/const zellePaymentUrl = '([^']+)'/)?.[1];
    assert.ok(paymentUrl, 'The Zelle payment URL must remain explicit and reviewable');

    const url = new URL(paymentUrl);
    assert.equal(url.origin, 'https://enroll.zellepay.com');
    const encodedPayload = url.searchParams.get('data');
    assert.ok(encodedPayload);
    assert.deepEqual(JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8')), {
        name: 'CONGREGATION OHR HAT',
        token: 'ohrhatorahoc',
    });

    assert.match(donateSource, /const zelleTag = 'ohrhatorahoc'/);
    assert.match(donateSource, /const zelleRecipientName = 'CONGREGATION OHR HAT'/);
    assert.equal(createHash('sha256').update(zelleQrAsset).digest('hex'), expectedZelleQrSha256);
    assert.equal(createHash('sha256').update(zelleWordmarkAsset).digest('hex'), expectedZelleWordmarkSha256);
    assert.match(donateSource, /src="\/images\/payments\/zelle-bank-wordmark\.png"[^>]*alt="Zelle"/);
});

test('the published PayPal destination matches the PayPal-hosted Donate artifacts', () => {
    assert.match(donateSource, /const paypalHostedButtonId = 'LPN2RWR887N84'/);
    assert.match(donateSource, /https:\/\/www\.paypal\.com\/donate\/\?hosted_button_id=/);
    assert.match(donateSource, /href=\{paypalDonationUrl\}/);
    assert.match(donateSource, /href=\{paypalQrDonationUrl\}/);
    assert.match(donateSource, /https:\/\/www\.paypalobjects\.com\/digitalassets\/c\/website\/logo\/full-text\/pp_fc_hl\.svg/);
    assert.match(donateSource, /alt="PayPal"/);
    assert.match(donateSource, /\/images\/payments\/paypal-donation-qr\.png/);
    assert.match(donateSource, /one-time, monthly, or yearly gift/);
    assert.equal(createHash('sha256').update(paypalQrAsset).digest('hex'), expectedPaypalQrSha256);
});

test('payment presentation stays accurate and does not fabricate provider trust', () => {
    assert.match(donateSource, /Zelle® does not offer purchase protection/);
    assert.match(donateSource, /not affiliated with, sponsored by, or endorsed by Early Warning Services/);
    assert.match(donateSource, /PayPal processes the donation on its website/);
    assert.match(donateSource, /does not receive your PayPal password or payment credentials/);
    assert.match(donateSource, /bank-generated QR code/);
    assert.match(donateSource, /Confirm recipient/);
    assert.match(donateSource, /PayPal’s hosted donation page/);
    assert.doesNotMatch(donateSource, /PayPal-hosted giving is being prepared|No payment is collected here yet/);
    assert.doesNotMatch(donateSource, /Friends and Family/i);
    assert.doesNotMatch(donateSource, /verified Zelle|trust badge|purchase-protection badge|guaranteed secure/i);
    assert.doesNotMatch(donateSource, /confirmed charity|tax-deductible gift|used with permission/i);
});

const givingStyles = readFileSync(`${repositoryRoot}/public/styles/giving.css`, 'utf8');

test('giving methods are a keyboard-accessible radio group with Zelle initially selected', () => {
    const options = [...donateSource.matchAll(/<input type="radio" name="giving-method" value="(\w+)" aria-controls="([^"]+)"( checked)?/g)];
    assert.deepEqual(options.map(([, value, id, checked]) => [value, id, !!checked]), [
        ['zelle', 'give-zelle', true],
        ['paypal', 'give-paypal', false],
        ['check', 'give-check', false],
    ]);
    for (const [, value, id] of options) {
        assert.ok(donateSource.includes(`id="${id}"`));
        assert.ok(givingStyles.includes(`:has(.giving-methods [value="${value}"]:checked) .giving-panel:not(#${id})`));
    }
    assert.match(givingStyles, /label:has\(:focus-visible\)/);
    assert.match(donateSource, /<legend[^>]*>Giving method<\/legend>/);
});

test('each digital method keeps its own link, QR code and readable warning', () => {
    for (const [method, action, qr] of [
        ['zelle', 'zellePaymentUrl', 'zellePaymentUrl'],
        ['paypal', 'paypalDonationUrl', 'paypalQrDonationUrl'],
    ]) {
        const panel = donateSource.split(`id="give-${method}"`)[1].split('</section>')[0];
        assert.ok(panel.includes(`class="provider-primary-action" href={${action}}`));
        assert.ok(panel.includes(`class="payment-qr-link" href={${qr}}`));
        assert.ok(panel.includes(`/images/payments/${method}-`));
        assert.equal(panel.match(/target="_blank" rel="noopener noreferrer"/g)?.length, 2);
        assert.ok(panel.indexOf('provider-primary-action') < panel.indexOf('payment-qr-link'));
        assert.match(panel, /class="provider-note"/);
    }
    assert.match(givingStyles, /\.provider-note[^{}]*\{[^}]*font-size: 1rem;/);
    assert.match(givingStyles, /@media \(max-width: 740px\)[\s\S]*\.giving-panel \{ grid-template-columns: minmax\(0, 1fr\)/);
    assert.match(donateSource, /data-copy-zelle-tag data-zelle-tag=\{zelleTag\}/);
    assert.match(donateSource, /role="status" aria-live="polite"/);
    assert.match(donateSource, /range.selectNodeContents\(tagElement\)/);
});

test('check mailing instructions, giving records and provider notice remain available', () => {
    assert.match(donateSource, /id="give-check"[\s\S]*Make payable to[\s\S]*\{congregationName\}[\s\S]*360 E\. 1st Street, #856<br \/>Tustin, CA 92780/);
    assert.match(donateSource, /Giving records and special gifts/);
    assert.match(donateSource, /<details class="provider-legal-disclosure">[\s\S]*?<summary>[\s\S]*?Provider notice[\s\S]*?<\/summary>/);
    assert.doesNotMatch(donateSource, /<details[^>]*\bopen\b/);
});
