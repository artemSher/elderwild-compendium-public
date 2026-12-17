const videoPage = document.body.dataset.page === 'videos';
const results = document.querySelector('#results');
const statusLine = document.querySelector('#results-status');
const filters = document.querySelector('#filters');
const query = document.querySelector('#query');
const section = document.querySelector('#section');
const profile = document.querySelector('#profile');
const pager = document.querySelector('#pagination');
const more = document.querySelector('#more');
const pageSize = 36;
const profiles = {'01-zero': 'Нулевой', '02-small': 'Малый', '04-maximum': 'Максимум'};
const art = {
  alexscaves: 'alexscaves', cataclysm: 'cataclysm', create: 'create',
  farmersdelight: 'farmersdelight', irons_spellbooks: 'irons_spellbooks',
  twilightforest: 'twilightforest', iceandfire: 'iceandfire', blue_skies: 'blue_skies',
  deeperdarker: 'deeperdarker', supplementaries: 'supplementaries',
};
let catalog = [];
let limit = pageSize;
let exactId = '';

function normalize(value) {
  return String(value).normalize('NFKC').toLocaleLowerCase('ru').replaceAll('ё', 'е');
}

function element(tag, value, className) {
  const node = document.createElement(tag);
  if (value) node.textContent = value;
  if (className) node.className = className;
  return node;
}

function link(href, title, className, external = false) {
  const anchor = element('a', title, className);
  anchor.href = href;
  if (external) {
    anchor.rel = 'noopener noreferrer';
    anchor.target = '_blank';
  }
  return anchor;
}

function filterLink(page, id) {
  return '/elderwild-compendium-public/' + page + '/?' + new URLSearchParams({mod: id}).toString();
}

function modCard(mod) {
  const box = element('article', '', 'entry');
  box.append(element('p', mod.section, 'eyebrow'), element('h2', mod.name));
  if (mod.description) box.append(element('p', mod.description));
  const footer = element('footer');
  const scope = mod.section === 'Датапаки' ? 'Paxi · Сервер' : mod.server ? 'Сервер + клиент' : 'Клиент';
  const tags = element('div', '', 'tags');
  tags.append(element('span', scope));
  if (mod.version) tags.append(element('span', mod.version));
  if (mod.profiles.length < Object.keys(profiles).length) {
    tags.append(element('span', mod.profiles.map(key => profiles[key]).join(' · ')));
  }
  footer.append(tags);
  const links = element('div', '', 'entry-links');
  if (mod.project) {
    const external = /^https:\/\//.test(mod.project);
    const title = mod.section === 'Датапаки' ? 'Страница датапака' : 'Страница мода';
    links.append(link(mod.project, title, '', external));
  }
  if (mod.video) links.append(link(filterLink('videos', mod.id), 'Обзор'));
  if (links.childElementCount) footer.append(links);
  box.append(footer);
  return box;
}

function videoCard(mod) {
  const [id, description] = mod.video;
  const url = 'https://www.youtube.com/watch?v=' + encodeURIComponent(id);
  const box = element('article', '', 'video-entry');
  const cover = link(url, '', 'video-cover', true);
  cover.setAttribute('aria-label', 'Смотреть обзор ' + mod.name + ' на YouTube');
  if (art[mod.id]) {
    const image = element('img');
    image.src = '/elderwild-compendium-public/assets/' + art[mod.id] + '.jpg';
    image.alt = '';
    image.loading = 'lazy';
    cover.append(image);
  }
  const play = element('span', '▶');
  play.setAttribute('aria-hidden', 'true');
  cover.append(play);
  const body = element('div', '', 'video-body');
  body.append(element('p', mod.section, 'eyebrow'), element('h2', mod.name), element('p', description));
  const links = element('div', '', 'entry-links');
  links.append(link(url, 'Смотреть на YouTube', '', true), link(filterLink('mods', mod.id), 'В каталоге'));
  body.append(links);
  box.append(cover, body);
  return box;
}

function render() {
  const words = normalize(query.value).trim().split(/\s+/).filter(Boolean);
  const matches = catalog.filter(mod =>
    (!exactId || mod.id === exactId) &&
    (!section.value || mod.section === section.value) &&
    (!profile.value || mod.profiles.includes(profile.value)) &&
    words.every(word => mod.search.includes(word))
  );
  results.replaceChildren(...matches.slice(0, limit).map(videoPage ? videoCard : modCard));
  statusLine.textContent = matches.length
    ? 'Показано ' + Math.min(limit, matches.length) + ' из ' + matches.length
    : 'По этим параметрам ничего не найдено.';
  pager.hidden = matches.length <= limit;
}

function updateFilters() {
  exactId = '';
  limit = pageSize;
  const params = new URLSearchParams();
  if (query.value.trim()) params.set('q', query.value.trim());
  if (section.value) params.set('section', section.value);
  if (profile.value) params.set('profile', profile.value);
  const suffix = params.toString();
  history.replaceState(null, '', location.pathname + (suffix ? '?' + suffix : ''));
  render();
}

async function start() {
  if (videoPage) document.querySelector('#profile-label').hidden = true;
  try {
    const response = await fetch('/elderwild-compendium-public/assets/catalog.json');
    if (!response.ok) throw new Error('Catalog unavailable');
    const data = await response.json();
    catalog = data.mods.filter(mod => !videoPage || mod.video).map(mod => ({
      ...mod, search: normalize([mod.name, mod.id, ...mod.ids, mod.jar, mod.description].join(' ')),
    }));
    if (videoPage) {
      const first = ['create', 'epicfight', 'alexscaves', 'irons_spellbooks', 'cataclysm', 'twilightforest'];
      catalog.sort((a, b) => (first.includes(a.id) ? first.indexOf(a.id) : first.length)
        - (first.includes(b.id) ? first.indexOf(b.id) : first.length));
    }
    const sections = new Set(catalog.map(mod => mod.section));
    for (const value of data.sections.filter(value => sections.has(value))) section.add(new Option(value, value));
    const params = new URLSearchParams(location.search);
    exactId = params.get('mod') || '';
    query.value = params.get('q') || catalog.find(mod => mod.id === exactId)?.name || '';
    if (sections.has(params.get('section'))) section.value = params.get('section');
    if (!videoPage && Object.hasOwn(profiles, params.get('profile'))) profile.value = params.get('profile');
    filters.addEventListener('submit', event => { event.preventDefault(); updateFilters(); });
    filters.addEventListener('input', updateFilters);
    more.addEventListener('click', () => { limit += pageSize; render(); });
    render();
  } catch {
    statusLine.textContent = 'Каталог не загрузился. Обнови страницу.';
  }
}

start();
