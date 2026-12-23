const phoneDisplay = '+7 (903) 123-76-48';
const phoneHref = 'tel:' + phoneDisplay.replace(/[^+0-9]/g, '');
document.querySelectorAll('.js-phone-link').forEach(link => { link.href = phoneHref; });
document.querySelectorAll('.js-phone-text').forEach(link => { link.textContent = phoneDisplay; });

const tabList = document.querySelector('.service-tabs');
const tabs = Array.from(tabList.querySelectorAll('.tab'));

function switchTab(activeTab, updateAddress = false) {
    tabs.forEach(tab => {
        const selected = tab === activeTab;
        tab.setAttribute('aria-selected', String(selected));
        tab.tabIndex = selected ? 0 : -1;
        document.getElementById(tab.dataset.panel).hidden = !selected;
    });
    const [image, caption] = servicePhotos[activeTab.dataset.panel];
    const photo = document.getElementById('service-photo');
    photo.src = 'images/' + image;
    photo.alt = caption;
    document.getElementById('service-caption').textContent = caption;
    if (updateAddress) history.replaceState(history.state, '', '#' + activeTab.dataset.panel);
}

tabList.setAttribute('role', 'tablist');
tabList.setAttribute('aria-label', 'Категории услуг');
tabList.setAttribute('aria-orientation', 'horizontal');

tabs.forEach((tab, index) => {
    const panel = document.getElementById(tab.dataset.panel);
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', panel.id);
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', tab.id);
    panel.tabIndex = 0;
    panel.querySelector('.panel-title').hidden = true;
    tab.addEventListener('click', () => switchTab(tab, true));
    tab.addEventListener('keydown', event => {
        let nextIndex;
        switch (event.key) {
            case 'ArrowRight': nextIndex = (index + 1) % tabs.length; break;
            case 'ArrowLeft': nextIndex = (index - 1 + tabs.length) % tabs.length; break;
            case 'Home': nextIndex = 0; break;
            case 'End': nextIndex = tabs.length - 1; break;
            default: return;
        }
        event.preventDefault();
        switchTab(tabs[nextIndex], true);
        tabs[nextIndex].focus();
    });
});

const servicePhotos = {
    install: ['engine.jpg', 'Монтаж ГБО под капотом. Работа сервиса'],
    'gibdd-tab': ['truck.jpg', 'ГАЗель с рефрижератором. Работаем также с такси и легковыми авто.'],
    repair: ['trunk.jpg', 'Тороидальный газовый баллон под днищем автомобиля']
};
const panelsByHash = new Map([
    ['#install', tabs[0]], ['#gibdd', tabs[1]], ['#gibdd-tab', tabs[1]], ['#repair', tabs[2]]
]);
switchTab(panelsByHash.get(location.hash) || tabs[0]);
tabList.hidden = false;
document.getElementById('registration-link').addEventListener('click', () => switchTab(tabs[1]));
window.addEventListener('hashchange', () => {
    const targetTab = panelsByHash.get(location.hash);
    if (targetTab) switchTab(targetTab);
});

const mileage = document.getElementById('mileage');
const consumption = document.getElementById('consumption');
const mileageValue = document.getElementById('mileage-val');
const consumptionValue = document.getElementById('cons-val');
const petrolValue = document.getElementById('petrol-cost');
const gasValue = document.getElementById('gas-cost');
const gasBar = document.querySelector('.fuel-gas');
const monthValue = document.getElementById('month-save');
const yearValue = document.getElementById('year-save');
const format = new Intl.NumberFormat('ru-RU');

function calcSavings() {
    for (const range of [mileage, consumption]) {
        const progress = (range.valueAsNumber - range.min) / (range.max - range.min);
        range.style.setProperty('--progress', progress * 100 + '%');
    }
    const distance = mileage.valueAsNumber;
    const liters = consumption.valueAsNumber;
    const petrolPrice = 61;
    const gasPrice = 30;
    const gasMultiplier = 1.12;
    const monthlyLiters = (distance / 100) * liters;
    const monthlyPetrol = monthlyLiters * petrolPrice;
    const effectiveGasPrice = gasPrice * gasMultiplier;
    const monthlyGas = monthlyLiters * effectiveGasPrice;
    const monthlyDifference = monthlyLiters * (petrolPrice - effectiveGasPrice);
    const monthlySavings = Math.max(0, Math.round(monthlyDifference / 100) * 100);

    mileageValue.value = format.format(distance) + ' км';
    consumptionValue.value = format.format(liters) + ' л';
    mileage.setAttribute('aria-valuetext', mileageValue.value);
    consumption.setAttribute('aria-valuetext', consumptionValue.value);
    petrolValue.textContent = format.format(Math.round(monthlyPetrol)) + '\u00a0₽';
    gasValue.textContent = format.format(Math.round(monthlyGas)) + '\u00a0₽';
    gasBar.style.setProperty('--fuel-share', (100 * monthlyGas / monthlyPetrol) + '%');
    monthValue.textContent = '≈ ' + format.format(monthlySavings) + ' ₽';
    yearValue.textContent = '≈ ' + format.format(monthlySavings * 12) + ' ₽';
}

mileage.addEventListener('input', calcSavings);
consumption.addEventListener('input', calcSavings);
calcSavings();

const menu = document.querySelector('.menu-button');
const header = document.querySelector('.masthead');
menu.hidden = false;
function toggleMenu(open) {
    menu.setAttribute('aria-expanded', String(open));
    header.classList.toggle('open', open);
}
menu.addEventListener('click', () => {
    toggleMenu(!header.classList.contains('open'));
    if (header.classList.contains('open')) header.querySelector('nav a').focus();
});
document.addEventListener('click', event => {
    if (!header.contains(event.target) || event.target.closest('a')) toggleMenu(false);
});
document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && header.classList.contains('open')) {
        toggleMenu(false);
        menu.focus();
    }
});
header.addEventListener('focusout', event => {
    if (event.relatedTarget && !header.contains(event.relatedTarget)) toggleMenu(false);
});

const hero = document.querySelector('.hero');
const viewer = document.getElementById('viewer');
const works = [...document.querySelectorAll('.work')];
let currentWork;
function showWork(index) {
    currentWork = (index + works.length) % works.length;
    const work = works[currentWork];
    const image = viewer.querySelector('img');
    image.src = work.querySelector('img').src;
    image.alt = work.querySelector('img').alt;
    viewer.querySelector('p').textContent = work.querySelector('strong').textContent;
}
works.forEach((work, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label', 'Увеличить фото — ' + work.querySelector('strong').textContent);
    button.append(work.querySelector('img'));
    work.prepend(button);
    button.addEventListener('click', () => {
        showWork(index);
        viewer.showModal();
    });
});
viewer.querySelector('.prev').addEventListener('click', () => showWork(currentWork - 1));
viewer.querySelector('.next').addEventListener('click', () => showWork(currentWork + 1));
viewer.addEventListener('click', event => {
    if (event.target === viewer) viewer.close();
});
viewer.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft') showWork(currentWork - 1);
    if (event.key === 'ArrowRight') showWork(currentWork + 1);
});

const quickActions = document.querySelector('.mobile-actions');
new IntersectionObserver(([entry]) => {
    quickActions.classList.toggle('visible', !entry.isIntersecting);
}).observe(hero);

// Keep vertical scrolling and pinch zoom native. Only a horizontal swipe changes the photograph.
const viewerImage = viewer.querySelector('img');
let swipe;
viewerImage.addEventListener('touchstart', event => {
    swipe = event.touches.length === 1 ? event.touches[0] : null;
}, {passive: true});
viewerImage.addEventListener('touchend', event => {
    if (!swipe) return;
    const dx = event.changedTouches[0].clientX - swipe.clientX;
    const dy = event.changedTouches[0].clientY - swipe.clientY;
    if (Math.abs(dx) > Math.max(42, Math.abs(dy)*1.5)) showWork(currentWork + (dx<0 ? 1 : -1));
    swipe = null;
});

new IntersectionObserver(([entry]) => {
    quickActions.hidden = entry.isIntersecting;
}).observe(document.querySelector('.contact-actions'));
