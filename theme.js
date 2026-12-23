(() => {
    const root = document.documentElement;
    const key = 'gbopapa-theme';
    const system = matchMedia('(prefers-color-scheme: dark)');
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    let preference;
    let activeTransition;
    let button;
    let toolbarColor;

    function getPreference() {
        try {
            const value = localStorage.getItem(key);
            return value === 'light' || value === 'dark' ? value : null;
        } catch {
            return null;
        }
    }

    function applyTheme() {
        const theme = preference || (system.matches ? 'dark' : 'light');
        root.dataset.theme = theme;
        if (!button) return;
        const isDark = theme === 'dark';
        button.setAttribute('aria-label', isDark ? 'Включить светлую тему' : 'Включить тёмную тему');
        toolbarColor.content = getComputedStyle(root).getPropertyValue('--browser-color').trim();
    }

    preference = getPreference();
    applyTheme();

    document.addEventListener('DOMContentLoaded', () => {
        button = document.querySelector('.theme-toggle');
        toolbarColor = document.querySelector('meta[name="theme-color"]');
        applyTheme();
        button.hidden = false;

        button.addEventListener('click', event => {
            const next = preference || root.dataset.theme;
            preference = next === 'dark' ? 'light' : 'dark';
            try { localStorage.setItem(key, preference); } catch {
                // The page can still switch themes when storage is unavailable.
            }

            activeTransition?.skipTransition();
            activeTransition = null;
            if (typeof document.startViewTransition !== 'function' || reducedMotion.matches) {
                applyTheme();
                return;
            }

            const bounds = button.getBoundingClientRect();
            const x = event.detail ? event.clientX : bounds.left + bounds.width / 2;
            const y = event.detail ? event.clientY : bounds.top + bounds.height / 2;
            const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
            let transition;
            try {
                transition = document.startViewTransition(applyTheme);
            } catch {
                applyTheme();
                return;
            }
            activeTransition = transition;
            transition.ready.then(() => {
                if (activeTransition !== transition) return;
                root.animate({
                    clipPath: [
                        `circle(0px at ${x}px ${y}px)`,
                        `circle(${radius}px at ${x}px ${y}px)`
                    ]
                }, {
                    duration: 480,
                    easing: 'cubic-bezier(.2, .75, .3, 1)',
                    pseudoElement: '::view-transition-new(root)'
                });
            }).catch(() => {
                if (activeTransition === transition) transition.skipTransition();
            });
            transition.finished.catch(() => {}).then(() => {
                if (activeTransition === transition) activeTransition = null;
            });
        });

        system.addEventListener('change', () => {
            if (!preference) applyTheme();
        });
        reducedMotion.addEventListener('change', () => {
            if (reducedMotion.matches) activeTransition?.skipTransition();
        });
        window.addEventListener('storage', event => {
            if (event.key !== key && event.key !== null) return;
            activeTransition?.skipTransition();
            preference = getPreference();
            applyTheme();
        });
    });
})();
