import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import test from 'node:test';
import vm from 'node:vm';
import { guideSecurityCheck, securityCheckOptions } from './formFeedback.ts';

const readProjectFile = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const donateSource = readProjectFile('../pages/donate.astro');
const dialogSource = readProjectFile('../components/forms/GivingRecordRequestDialog.astro');
const footerSource = readProjectFile('../components/layout/Footer.astro');

test('the records disclosure opens a separate native, labeled dialog', () => {
  assert.match(donateSource, /<details class="giving-disclosure giving-disclosure-records" id="giving-records">/);
  assert.match(donateSource, /id="giving-record-trigger"[\s\S]*?aria-haspopup="dialog"[\s\S]*?aria-controls="giving-request-dialog"/);
  assert.ok(
    donateSource.indexOf('<GivingRecordRequestDialog />') > donateSource.indexOf('</section>'),
    'the top-layer dialog component should not be nested in the disclosure',
  );
  assert.match(dialogSource, /<dialog[\s\S]*?id="giving-request-dialog"[\s\S]*?aria-labelledby="giving-request-title"[\s\S]*?aria-describedby=/);
  assert.match(dialogSource, /dialog\.showModal\(\)/);
  assert.match(dialogSource, /previousFocus\?\.focus/);
  assert.match(dialogSource, /role="status" aria-live="polite" aria-atomic="true" tabindex="-1"/);
});

test('the form requests only bounded record-matching information', () => {
  for (const requiredName of [
    'requestType',
    'recordName',
    'email',
    'contributionDate',
    'amountText',
    'paymentMethod',
    'goodsServices',
    'confirmation',
  ]) {
    assert.match(dialogSource, new RegExp(`name="${requiredName}"[^>]*\\brequired\\b`));
  }
  assert.match(dialogSource, /name="reference" maxlength="120"/);
  assert.match(dialogSource, /name="reviewDetails" maxlength="2000"/);
  assert.match(dialogSource, /name="website" class="giving-request-botcheck"/);
  assert.doesNotMatch(dialogSource, /name="(?:ssn|tin|routing|accountNumber|cardNumber|phone|address)"/i);
  assert.match(dialogSource, /Submitting this form does not verify a contribution or determine whether an amount is deductible/);
  assert.match(dialogSource, /This confirmation is not a giving acknowledgment/);
  assert.match(
    dialogSource,
    /\.giving-request-review\[hidden\]\s*\{\s*display: none;/,
    'the author stylesheet must preserve the conditional field hidden state',
  );
});

test('multiple Turnstile widgets use explicit rendering and widget-scoped resets', () => {
  assert.match(footerSource, /api\.js\?onload=onKohTurnstileReady&render=explicit/);
  assert.match(footerSource, /render=explicit" defer><\/script>/);
  assert.doesNotMatch(footerSource, /render=explicit" async/);
  assert.doesNotMatch(`${footerSource}\n${dialogSource}`, /turnstile\.ready\(/);
  assert.match(footerSource, /newsletterTurnstileWidgetId = turnstile\.render/);
  assert.match(footerSource, /reset\(newsletterTurnstileWidgetId\)/);
  assert.doesNotMatch(footerSource, /turnstileApi\?\.reset\(\)/);
  assert.match(dialogSource, /turnstileWidgetId = turnstile\.render/);
  assert.match(dialogSource, /action: 'giving_record_request'/);
  assert.match(dialogSource, /reset\(turnstileWidgetId\)/);
  assert.match(footerSource, /securityCheckOptions\(newsletterTurnstileContainer, statusEl\)/);
  assert.match(dialogSource, /securityCheckOptions\(turnstileContainer, status\)/);
});

test('a narrow or invisible security check stays usable and cannot clear another result', () => {
  let focused = '';
  const host = {
    clientWidth: 288, offsetHeight: 0, toggleAttribute() {}, scrollIntoView() {},
    focus() { focused = 'widget'; },
  };
  const message = { textContent: '', scrollIntoView() {}, focus() { focused = 'status'; } };
  const container = host as unknown as HTMLElement;
  const status = message as unknown as HTMLElement;
  const compact = securityCheckOptions(container, status);
  assert.equal(compact.size, 'compact');
  assert.equal(compact['response-field-name'], 'turnstileToken');
  guideSecurityCheck(container, status);
  assert.equal(focused, 'status');
  assert.match(message.textContent, /isn’t ready/);
  host.offsetHeight = 140;
  guideSecurityCheck(container, status);
  assert.equal(focused, 'widget');
  assert.match(message.textContent, /complete the security check/);
  compact.callback();
  assert.equal(message.textContent, '');
  host.clientWidth = 300;
  assert.equal(securityCheckOptions(container, status).size, 'flexible');
  message.textContent = 'Request received';
  compact.callback();
  assert.equal(message.textContent, 'Request received');
});

test('a hidden review draft stays editable later and is excluded from the submitted form', () => {
  const update = dialogSource.slice(dialogSource.indexOf('function updateReviewField()'), dialogSource.indexOf('function shakeField'));
  class Select { value = 'no'; }
  class Textarea { value = 'Draft'; required = false; disabled = true; }
  const requestType = new Select();
  const goodsServices = new Select();
  const reviewInput = new Textarea();
  const reviewField = { hidden: true };
  const updateReviewField = vm.runInNewContext(stripTypeScriptTypes(update + '\nupdateReviewField'), {
    HTMLSelectElement: Select, HTMLTextAreaElement: Textarea, requestType, goodsServices, reviewInput, reviewField,
    feedback: null,
  });
  for (const [request, goods, required] of [
    ['correction', 'no', true],
    ['acknowledgment', 'no', false],
    ['acknowledgment', 'yes_or_unsure', true],
    ['acknowledgment', 'no', false],
  ] as const) {
    requestType.value = request;
    goodsServices.value = goods;
    updateReviewField();
    assert.equal(reviewInput.required, required);
    assert.equal(reviewField.hidden, !required);
    assert.equal(reviewInput.disabled, !required);
    assert.equal(reviewInput.value, 'Draft');
  }
  assert.match(dialogSource, /reviewDetails: formData\.get\('reviewDetails'\)/);
});

test('both public forms reserve the receipt and reset for an acknowledged success', () => {
  for (const component of [dialogSource, footerSource]) {
    const success = component.match(/if \(response\.ok && data\?\.success\) \{([\s\S]*?)\} else \{/);
    assert.ok(success);
    assert.match(success[1], /\.setState\('sent'\)/);
    assert.match(success[1], /\.reset\(\)/);
    assert.match(success[1], /crypto\.randomUUID\(\)/);
    assert.match(component, /\.setState\('sending'\)/);
    assert.match(component, /\.show\((?:data\?\.fields|fields)\)/);
  }
});

test('the dialog is viewport-safe and keeps minimum touch targets', () => {
  assert.match(dialogSource, /width: min\(43rem, calc\(100% - 2rem\)\)/);
  assert.match(dialogSource, /max-height: calc\(100dvh - 2rem\)/);
  assert.match(dialogSource, /overscroll-behavior: contain/);
  assert.match(dialogSource, /@media \(max-width: 520px\)/);
  assert.match(dialogSource, /grid-template-columns: minmax\(0, 1fr\)/);
  assert.match(dialogSource, /font-size: 1rem/);
  assert.match(dialogSource, /min-height: 44px/);
  assert.match(dialogSource, /@media \(prefers-reduced-motion: reduce\)/);
});
