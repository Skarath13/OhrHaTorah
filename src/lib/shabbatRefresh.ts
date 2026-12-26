// Keep the times and the Hebrew date independent. A failed lookup should
// never block the other card, and a retry should not reload the whole page.
export function shabbatRefresh(
    region: HTMLElement,
    retry: HTMLButtonElement,
    load: (signal: AbortSignal) => Promise<void>,
    unavailable: () => void,
) {
    const label = retry.textContent;
    let loading = false;

    async function refresh() {
        if (loading) return;
        loading = true;
        region.setAttribute('aria-busy', 'true');
        retry.setAttribute('aria-disabled', 'true');
        if (!retry.hidden) retry.textContent = 'Retrying…';
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 12_000);
        try {
            await load(controller.signal);
            if (region.ownerDocument.activeElement === retry) region.focus();
            retry.hidden = true;
        } catch {
            // If just one of the two weeks failed, release the other request.
            controller.abort();
            unavailable();
            retry.hidden = false;
        } finally {
            clearTimeout(timeout);
            region.setAttribute('aria-busy', 'false');
            retry.setAttribute('aria-disabled', 'false');
            retry.textContent = label;
            loading = false;
        }
    }

    retry.addEventListener('click', refresh);
    return refresh;
}
