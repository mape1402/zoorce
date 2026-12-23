(() => {
  /** Provides delegated, dismissible text tooltips for dynamically rendered triggers. */
  class ZoorceTooltipController {
    #document; #window; #abort; #observer; #tip; #active; #hovered; #focused; #dismissed;
    #overTooltip = false;
    #timer = 0;
    #title = null;

    /** Creates a controller with explicit document and browser dependencies. */
    constructor({ document, window }) { this.#document = document; this.#window = window; }

    /** Starts one delegated lifecycle, including triggers added after startup. */
    start() {
      if (this.#abort && !this.#abort.signal.aborted) return this;
      this.#abort = new this.#window.AbortController();
      const listen = (target, name, callback, options = {}) => target.addEventListener(name, callback, { ...options, signal: this.#abort.signal });
      listen(this.#document, 'pointerover', event => {
        this.#cancelTimer();
        if (this.#tip?.contains(event.target)) { this.#overTooltip = true; return; }
        this.#overTooltip = false;
        this.#hovered = this.#find(event.target);
        if (this.#hovered) this.#show(this.#hovered);
        else this.#scheduleHide();
      });
      listen(this.#document, 'pointerout', event => {
        if (this.#tip?.contains(event.relatedTarget)) return;
        if (this.#hovered?.contains(event.relatedTarget)) return;
        this.#overTooltip = false;
        this.#hovered = null;
        this.#scheduleHide();
      });
      listen(this.#document, 'focusin', event => {
        this.#focused = this.#find(event.target);
        if (this.#focused) this.#show(this.#focused);
        else this.#scheduleHide();
      });
      listen(this.#document, 'focusout', event => {
        if (this.#focused?.contains(event.relatedTarget)) return;
        this.#focused = null;
        this.#scheduleHide();
      });
      listen(this.#document, 'keydown', event => {
        if (['Enter', ' '].includes(event.key) && this.#active?.contains(event.target)) {
          this.#dismissed = this.#active;
          this.hide();
          return;
        }
        if (event.key !== 'Escape' || !this.#active) return;
        this.#dismissed = this.#active;
        this.hide();
        event.preventDefault();
        event.stopPropagation();
      }, { capture: true });
      listen(this.#document, 'click', event => {
        if (this.#active?.contains(event.target)) { this.#dismissed = this.#active; this.hide(); }
      }, { capture: true });
      listen(this.#document, 'scroll', () => this.refresh(), { capture: true });
      listen(this.#window, 'resize', () => this.refresh());
      listen(this.#window, 'pagehide', event => {
        if (!event.persisted) this.dispose();
        else { this.hide(); this.#hovered = this.#focused = this.#dismissed = null; }
      });
      if (this.#window.MutationObserver && this.#document.body) {
        this.#observer = new this.#window.MutationObserver(records => {
          if (records.some(record => record.target !== this.#tip && !this.#tip?.contains(record.target))) this.refresh();
        });
        this.#observer.observe(this.#document.body, { childList: true, subtree: true, attributes: true,
          attributeFilter: ['hidden', 'inert', 'aria-hidden', 'class', 'style', 'title', 'data-z-tooltip-text', 'data-z-tooltip-placement'] });
      }
      return this;
    }

    /** Hides the current surface without changing focus or another description. */
    hide() {
      this.#cancelTimer();
      const target = this.#active;
      this.#active = null;
      if (target && this.#tip) {
        const descriptions = (target.getAttribute('aria-describedby') || '').split(/\s+/).filter(id => id && id !== this.#tip.id);
        if (descriptions.length) target.setAttribute('aria-describedby', descriptions.join(' '));
        else target.removeAttribute('aria-describedby');
        if (this.#title !== null && !target.hasAttribute('title')) target.setAttribute('title', this.#title);
      }
      this.#title = null;
      if (this.#tip) this.#tip.hidden = true;
    }

    /** Repositions current content and removes stale surfaces after virtualization or layout changes. */
    refresh() { if (this.#active) this.#show(this.#active); }

    /** Releases listeners, timers, observers, descriptions and the owned floating surface. */
    dispose() {
      this.#abort?.abort();
      this.#observer?.disconnect();
      this.hide();
      this.#tip?.remove();
      this.#tip = this.#hovered = this.#focused = this.#dismissed = null;
      this.#overTooltip = false;
    }

    #find(element) { return element?.closest?.('[data-z-tooltip-text]') || null; }
    #cancelTimer() { if (this.#timer) this.#window.clearTimeout(this.#timer); this.#timer = 0; }
    #scheduleHide() {
      this.#cancelTimer();
      this.#timer = this.#window.setTimeout(() => {
        this.#timer = 0;
        if (this.#overTooltip) return;
        const next = this.#hovered || this.#focused;
        if (next) this.#show(next);
        else { this.hide(); this.#dismissed = null; }
      }, 120);
    }
    #show(target) {
      if (target === this.#dismissed) return;
      const text = target.dataset.zTooltipText?.trim();
      if (!text || !target.isConnected || target.matches(':disabled') || target.closest('[hidden],[inert],[aria-hidden="true"]')
        || !target.getClientRects().length || this.#window.getComputedStyle(target).visibility !== 'visible') {
        this.hide(); return;
      }
      this.#cancelTimer();
      if (this.#active !== target) {
        this.hide();
        this.#dismissed = null;
        this.#active = target;
        if (!this.#tip) {
          this.#tip = this.#document.createElement('span');
          let index = 1;
          while (this.#document.getElementById(`z-floating-tooltip-${index}`)) index++;
          this.#tip.id = `z-floating-tooltip-${index}`;
          this.#tip.className = 'z-tooltip';
          this.#tip.dataset.zTooltipFloating = '';
          this.#tip.setAttribute('role', 'tooltip');
          this.#document.body.append(this.#tip);
        }
        this.#suppressTitle(target);
        const descriptions = new Set((target.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean));
        descriptions.add(this.#tip.id);
        target.setAttribute('aria-describedby', [...descriptions].join(' '));
      }
      this.#suppressTitle(target);
      if (this.#tip.textContent !== text) this.#tip.textContent = text;
      this.#tip.hidden = false;
      const anchor = target.getBoundingClientRect(), size = this.#tip.getBoundingClientRect();
      const width = this.#window.innerWidth, height = this.#window.innerHeight, gap = 8;
      if (anchor.bottom <= 0 || anchor.right <= 0 || anchor.top >= height || anchor.left >= width) { this.hide(); return; }
      const preferred = target.dataset.zTooltipPlacement;
      let placement = ['top', 'bottom', 'left', 'right'].includes(preferred) ? preferred : 'top';
      const fits = {
        top: anchor.top - size.height - gap >= gap, bottom: anchor.bottom + size.height + gap <= height - gap,
        left: anchor.left - size.width - gap >= gap, right: anchor.right + size.width + gap <= width - gap
      };
      const opposite = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' };
      if (!fits[placement] && fits[opposite[placement]]) placement = opposite[placement];
      let left = anchor.left + (anchor.width - size.width) / 2, top = anchor.top + (anchor.height - size.height) / 2;
      if (placement === 'top') top = anchor.top - size.height - gap;
      if (placement === 'bottom') top = anchor.bottom + gap;
      if (placement === 'left') left = anchor.left - size.width - gap;
      if (placement === 'right') left = anchor.right + gap;
      const clamp = (value, maximum) => Math.max(gap, Math.min(value, Math.max(gap, maximum - gap)));
      this.#tip.style.left = `${Math.round(clamp(left, width - size.width))}px`;
      this.#tip.style.top = `${Math.round(clamp(top, height - size.height))}px`;
      this.#tip.dataset.zTooltipPlacement = placement;
    }

    #suppressTitle(target) {
      if (!target.hasAttribute('title')) return;
      this.#title = target.getAttribute('title');
      const labelled = (target.getAttribute('aria-labelledby') || '').split(/\s+/)
        .some(id => id && this.#document.getElementById(id)?.textContent?.trim());
      if (target.getAttribute('aria-label')?.trim() || target.textContent?.trim() || labelled) target.removeAttribute('title');
    }
  }

  window.ZoorceTooltipController = ZoorceTooltipController;
  window.ZoorceTooltips?.dispose();
  window.ZoorceTooltips = new ZoorceTooltipController({ document, window }).start();
})();
