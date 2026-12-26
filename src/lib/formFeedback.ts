// These are the public forms' editable fields. A hidden validation target
// (such as a verification token) needs the general status message instead.
const guidance = new Map([
    ['firstName', 'Enter your first name.'],
    ['lastName', 'Enter your last name.'],
    ['email', 'Enter a complete email address.'],
    ['phone', 'Use up to 40 characters or leave this blank.'],
    ['consent', 'Check the box to request weekly emails.'],
    ['requestType', 'Choose an acknowledgment or a correction.'],
    ['recordName', 'Enter the name shown on your payment record.'],
    ['contributionDate', 'Enter a valid contribution date.'],
    ['amountText', 'Enter the amount and currency.'],
    ['paymentMethod', 'Choose how you made the contribution.'],
    ['reference', 'Use up to 120 characters or leave this blank.'],
    ['goodsServices', 'Choose one of the answers.'],
    ['reviewDetails', 'Describe what you would like us to review.'],
    ['confirmation', 'Check the box to confirm before sending.'],
]);

export function formFeedback(form: HTMLFormElement, status: HTMLElement) {
    const marked = new Map<HTMLElement, () => void>();

    function clear(field?: EventTarget | null) {
        for (const [target, remove] of marked) {
            if (field && field !== target) continue;
            remove();
            marked.delete(target);
        }
        if (!marked.size && status.classList.contains('visually-hidden')) {
            status.classList.remove('visually-hidden');
            status.textContent = '';
        }
    }

    form.addEventListener('input', event => clear(event.target));
    form.addEventListener('reset', () => clear());

    function show(fields?: string[]) {
        clear();
        for (const name of fields ?? []) {
            const message = guidance.get(name);
            const field = form.elements.namedItem(name);
            if (!message || !(field instanceof HTMLElement) || field.matches(':disabled') || marked.has(field)) continue;
            const caption = field.closest('label')?.querySelector(':scope > span');
            if (!caption) continue;
            marked.set(field, addMessage(field, caption, form.id + '-' + name + '-error', message));
        }
        if (marked.size) status.classList.add('visually-hidden');
        return marked.keys().next().value;
    }
    return { clear, show, ...submissionState(form, status) };
}

type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

function submissionState(form: HTMLFormElement, status: HTMLElement) {
    const button = form.querySelector<HTMLButtonElement>('button[type="submit"]');
    const unavailable = button?.disabled;
    let locked: Field[] = [];

    function setState(state?: 'sending' | 'sent') {
        if (!button) return;
        // The payload has already been captured. Don't let a late response
        // erase new edits, or re-enable a field that was hidden on submission.
        if (state === 'sending') {
            locked = [...form.querySelectorAll<Field>('label > :is(input, select, textarea):enabled')];
            locked.forEach(field => { field.disabled = true; });
        } else {
            locked.forEach(field => { field.disabled = false; });
            locked = [];
        }
        button.disabled = Boolean(unavailable || state);
        button.setAttribute('aria-busy', String(state === 'sending'));
        if (state) button.dataset.state = state;
        else delete button.dataset.state;
        const face = state === 'sending' ? 1 : state === 'sent' ? 2 : 0;
        Array.from(button.children).forEach((item, i) => item.setAttribute('aria-hidden', String(i !== face)));
    }

    function clearReceipt() {
        if (button?.dataset.state !== 'sent') return;
        status.textContent = '';
        setState();
    }

    form.addEventListener('input', event => {
        if (event.target instanceof Element && event.target.closest('label')) clearReceipt();
    });
    return { setState, clearReceipt };
}

function addMessage(field: HTMLElement, caption: Element, id: string, message: string) {
    const description = field.getAttribute('aria-describedby');
    const hint = document.createElement('span');
    hint.className = 'form-field-error';
    hint.textContent = message;
    hint.id = id;
    // Referencing the hint explicitly makes it part of the description only,
    // so the field's accessible name stays the same as the printed label.
    hint.setAttribute('aria-hidden', 'true');
    caption.append(hint);
    field.setAttribute('aria-invalid', 'true');
    field.setAttribute('aria-describedby', description ? id + ' ' + description : id);
    return () => {
        hint.remove();
        field.removeAttribute('aria-invalid');
        if (description) field.setAttribute('aria-describedby', description);
        else field.removeAttribute('aria-describedby');
    };
}

export function focusWithLabel(field: HTMLElement, container?: HTMLElement | null) {
    field.focus({ preventScroll: true });
    const label = field.closest('label');
    const available = (container?.clientHeight ?? window.innerHeight) - 96;
    const target = label && label.offsetHeight <= available ? label : field;
    target.scrollIntoView({ block: 'nearest', behavior: 'instant' });
}

const pendingCheck = 'The security check isn’t ready. Wait a moment and try again.';
const visibleCheck = 'Please complete the security check and try again.';

export function securityCheckOptions(container: HTMLElement, status: HTMLElement | null) {
    // Turnstile's flexible widget has a 300px minimum, even on narrower forms.
    const compact = container.clientWidth < 300;
    container.toggleAttribute('data-compact', compact);
    return {
        size: compact ? 'compact' : 'flexible',
        appearance: 'interaction-only',
        'response-field-name': 'turnstileToken',
        callback() {
            // A background refresh must never erase a receipt or a server error.
            if (status && (status.textContent === pendingCheck || status.textContent === visibleCheck)) {
                status.textContent = '';
            }
        },
    };
}

export function guideSecurityCheck(container: HTMLElement | null, status: HTMLElement) {
    // With interaction-only verification there may be nothing to click.
    const visible = container && container.offsetHeight >= 44;
    status.textContent = visible ? visibleCheck : pendingCheck;
    const target = visible ? container : status;
    target.tabIndex = -1;
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: 'nearest', behavior: 'instant' });
}
