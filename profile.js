'use strict';

const $ = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const dlg = $('#dialog');
const contents = $('#dcontent');
const cfg = window.BL_PROFILE;
const defaults = BlancoContent.defaults(cfg);
let profile = defaults;
let lang = 'ar';
let panel = '';
let noticeTimer;
let panelTrigger;
const t = key => profile.texts[lang][key] || dict[lang][key] || key;

const interfaceText = {
  ar: { skip: 'انتقل إلى المحتوى', langs: 'اللغة', dock: 'إجراءات سريعة', contact: 'اتصال',
    modules: 'اكتشف بلانكو', more: 'الشبكات الاجتماعية', recto: 'بلانكو — وجه البطاقة',
    verso: 'ظهر البطاقة ورمز QR', spin: 'تدوير', hours: 'ساعات العمل', unconfirmed: 'يرجى تأكيد الأوقات مع بلانكو.',
    error: 'الوسائط غير متاحة الآن.', back: 'رجوع' },
  fr: { skip: 'Aller au contenu', langs: 'Langue', dock: 'Actions rapides', contact: 'Contact',
    modules: 'Découvrir BLANCO', more: 'Réseaux sociaux', recto: 'BLANCO — recto de la carte',
    verso: 'Verso de la carte et QR', spin: 'Faire pivoter', hours: 'Horaires', unconfirmed: 'Horaires à confirmer auprès de BLANCO.',
    error: 'Ce média est momentanément indisponible.', back: 'Retour' },
  en: { skip: 'Skip to content', langs: 'Language', dock: 'Quick actions', contact: 'Contact',
    modules: 'Explore BLANCO', more: 'Social media', recto: 'BLANCO — front of the card',
    verso: 'Back of the card and QR code', spin: 'Rotate', hours: 'Opening hours', unconfirmed: 'Confirm opening hours with BLANCO.',
    error: 'This media is temporarily unavailable.', back: 'Back' }
};
for (const key of BlancoContent.langs) Object.assign(dict[key], interfaceText[key]);

function node(tag, classes, label) {
  const element = document.createElement(tag);
  if (classes) element.className = classes;
  if (label) element.textContent = label;
  return element;
}

function button(label, action, classes = 'smallbtn') {
  const element = node('button', classes, label);
  element.type = 'button';
  element.addEventListener('click', action);
  return element;
}

function link(href, label, classes) {
  const element = node('a', classes, label);
  element.href = href;
  if (BlancoContent.isHttps(href)) {
    element.target = '_blank';
    element.rel = 'noopener noreferrer';
  }
  return element;
}

function notify(message) {
  const notice = $('#notice');
  clearTimeout(noticeTimer);
  notice.textContent = message;
  notice.hidden = false;
  noticeTimer = setTimeout(() => { notice.hidden = true; }, 3500);
}

async function copy(value) {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    const currentFocus = document.activeElement;
    const field = node('textarea', 'copy-buffer');
    field.value = value;
    (dlg.open ? dlg : document.body).append(field);
    field.select();
    try { return document.execCommand('copy'); }
    catch { return false; }
    finally { field.remove(); currentFocus?.focus(); }
  }
}

function remember(key, value) {
  try { localStorage.setItem('blanco-card-' + key, value); } catch {}
}

function preference(key) {
  try { return localStorage.getItem('blanco-card-' + key); } catch { return null; }
}

function setLang(value) {
  lang = BlancoContent.langs.includes(value) ? value : 'ar';
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  for (const element of all('[data-t]')) element.textContent = t(element.dataset.t);
  for (const element of all('[data-n]')) element.setAttribute('aria-label', t(element.dataset.n));
  for (const element of all('[data-lang]')) element.setAttribute('aria-pressed', String(element.dataset.lang === lang));
  for (const key of ['theme', 'share', 'close']) $('#' + key).setAttribute('aria-label', t(key));
  $('.feature-arrow').setAttribute('aria-label', t('play'));
  $('#nfcCard').setAttribute('aria-label', t('flip'));
  $('.nfc-front img').alt = t('recto');
  $('.nfc-back img').alt = t('verso');
  remember('lang', lang);
}

function setTheme(value) {
  const light = value === 'light';
  document.documentElement.dataset.theme = light ? 'light' : 'dark';
  $('#theme').setAttribute('aria-pressed', String(light));
  $('meta[name="theme-color"]').content = light ? '#e2e8ed' : '#10151b';
  remember('theme', light ? 'light' : 'dark');
}

const actionLinks = all('.actions a, #dock a, .final-cta');
function updateProfile(value) {
  profile = value;
  const c = profile.contact;
  $('#brandName').textContent = c.name;
  $('#legalName').textContent = c.legal.startsWith(c.name + ' ') ? c.legal.slice(c.name.length + 1) : c.legal;
  $('.hero').setAttribute('aria-label', c.name);
  for (const anchor of actionLinks) {
    const action = anchor.querySelector('[data-t]').dataset.t;
    const href = { call: 'tel:' + c.mobile, whatsapp: c.whatsapp, map: c.maps,
      reviewshort: c.review, reviewcta: c.review }[action];
    const valid = action === 'call' ? /^\+[0-9]{8,15}$/.test(c.mobile) : BlancoContent.isHttps(href);
    anchor.hidden = !valid || (anchor.classList.contains('reviewlink') && !profile.visibility.review);
    if (valid) anchor.href = href;
    else anchor.removeAttribute('href');
    if (action === 'call') anchor.setAttribute('aria-description', c.mobile);
  }
  const showPanel = {
    featured: profile.visibility.featured && profile.media.some(item => item.visible && item.kind === 'video' && item.source === profile.featured),
    gallery: profile.visibility.gallery && profile.media.some(item => item.visible),
    universe: profile.visibility.universe && profile.services.some(item => item.visible),
    mesh: profile.visibility.mesh, delivery: profile.visibility.delivery, about: true
  };
  $('.feature').hidden = !showPanel.featured;
  $('#review').hidden = !profile.visibility.review || !BlancoContent.isHttps(c.review);
  for (const open of all('.modules [data-open]')) open.hidden = !showPanel[open.dataset.open];
  const social = $('#socialLinks');
  const names = { instagram: 'Instagram', facebook: 'Facebook', tiktok: 'TikTok', youtube: 'YouTube', linkedin: 'LinkedIn' };
  social.replaceChildren(...Object.entries(names).filter(([key]) => BlancoContent.isHttps(profile.social[key]))
    .map(([key, label]) => link(profile.social[key], label)));
  social.hidden = !social.childElementCount;
  setLang(lang);
}

function textCard(value) {
  return String(value || '').replace(/\\/g, '\\\\').replace(/\r?\n|\r/g, '\\n')
    .replace(/;/g, '\\;').replace(/,/g, '\\,');
}
function saveContact() {
  const c = profile.contact;
  const lines = ['BEGIN:VCARD', 'VERSION:3.0', 'N:;' + textCard(c.name) + ';;;',
    'FN:' + textCard(c.name), 'ORG:' + textCard(c.legal), 'TEL;TYPE=CELL:' + c.mobile,
    c.landline && 'TEL;TYPE=WORK,VOICE:' + c.landline, c.email && 'EMAIL;TYPE=INTERNET:' + c.email,
    c.address && 'ADR;TYPE=WORK:;;' + textCard(c.address) + ';;;;', 'URL:' + cfg.profile_public_url,
    'END:VCARD'].filter(Boolean);
  const encoder = new TextEncoder();
  const card = lines.map(line => {
    let result = '', bytes = 0;
    for (const char of line) {
      const width = encoder.encode(char).length;
      if (bytes + width > 75) { result += '\r\n '; bytes = 1; }
      result += char;
      bytes += width;
    }
    return result;
  }).join('\r\n') + '\r\n';
  const url = URL.createObjectURL(new Blob([card], { type: 'text/vcard;charset=utf-8' }));
  const download = link(url);
  download.download = 'BLANCO-ALUMINIUM.vcf';
  document.body.append(download);
  download.click();
  download.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  notify(t('saved'));
}

function unloadVideo(root) {
  for (const video of root.querySelectorAll('video')) {
    video.pause();
    video.removeAttribute('src');
    video.load();
  }
}

async function resolveMedia(item) {
  const local = BlancoContent.bundledSource(item);
  if (local) return local;
  throw new Error('Media unavailable');
}

async function playMedia(item, box) {
  const label = item.label[lang] || t('play');
  const video = node('video', 'actual-video');
  video.controls = true;
  video.playsInline = true;
  video.setAttribute('aria-label', label);
  const fallback = node('a', 'smallbtn', t('downloadvideo'));
  fallback.hidden = true;
  video.addEventListener('error', () => {
    if (!video.getAttribute('src')) return;
    fallback.hidden = false;
    notify(t('videoerror'));
  });
  unloadVideo(box);
  box.replaceChildren(video, fallback);
  try {
    const source = await resolveMedia(item);
    if (!video.isConnected) return;
    video.src = source;
    fallback.href = source;
    fallback.target = '_blank';
    fallback.rel = 'noopener noreferrer';
    await video.play().catch(() => {});
  } catch {
    if (box.isConnected) box.replaceChildren(node('p', '', t('error')));
  }
}

function sharePanel() {
  const face = node('img', 'share-art');
  face.src = 'assets/nfc/verso.webp';
  face.alt = t('verso');
  face.width = 1011;
  face.height = 638;
  const url = cfg.profile_public_url;
  const field = node('input', 'share-url');
  field.value = url;
  field.readOnly = true;
  field.dir = 'ltr';
  field.setAttribute('aria-label', t('copylink'));
  field.addEventListener('focus', () => field.select());
  const copyLink = async () => notify(await copy(url) ? t('shared') : t('copyfail'));
  const group = node('div', 'share-actions');
  group.append(button(t('copylink'), copyLink), button(t('shareelse'), async () => {
    if (navigator.share) {
      try { await navigator.share({ title: profile.contact.name, url }); return; }
      catch (error) { if (error.name === 'AbortError') return; }
    }
    await copyLink();
  }));
  const encoded = encodeURIComponent(url);
  for (const [label, href] of [
    ['WhatsApp', 'https://wa.me/?text=' + encoded],
    ['Facebook', 'https://www.facebook.com/sharer/sharer.php?u=' + encoded],
    ['Telegram', 'https://t.me/share/url?url=' + encoded],
    ['Email', 'mailto:?subject=' + encodeURIComponent(profile.contact.name) + '&body=' + encoded]
  ]) group.append(link(href, label, 'smallbtn'));
  contents.append(face, field);
  if (!location.href.startsWith(cfg.profile_public_url)) contents.append(node('p', 'illustrative', t('sharepending')));
  contents.append(group);
}

function aboutPanel() {
  const c = profile.contact;
  const logo = node('img', 'original-brand');
  logo.src = 'assets/logo.webp';
  logo.alt = c.name;
  logo.width = logo.height = 96;
  contents.append(logo, node('p', '', t('abouttext')));
  for (const [icon, href, label, direction] of [
    ['phone', 'tel:' + c.mobile, c.mobile, 'ltr'],
    ['phone', 'tel:' + c.landline, c.landline, 'ltr'],
    ['mail', 'mailto:' + c.email, c.email, 'ltr'],
    ['pin', c.maps, c.address, 'auto']
  ]) {
    if (!label) continue;
    if (icon === 'pin' && !BlancoContent.isHttps(href)) {
      contents.append(node('p', 'about-hours', label));
      continue;
    }
    const row = link(href, '', 'contactline');
    const image = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    image.setAttribute('class', 'svg');
    image.setAttribute('aria-hidden', 'true');
    const iconUse = document.createElementNS(image.namespaceURI, 'use');
    iconUse.setAttribute('href', '#' + icon);
    image.append(iconUse);
    const description = node('bdi', '', label);
    description.dir = direction;
    row.append(image, description);
    contents.append(row);
  }
  contents.append(node('h3', '', t('hours')));
  if (!profile.hoursConfirmed) contents.append(node('p', 'about-hours', t('unconfirmed')));
  const format = new Intl.DateTimeFormat(lang, { weekday: 'long', timeZone: 'UTC' });
  const list = node('dl', 'opening-hours');
  profile.hours.forEach(({ open, close }, day) => {
    list.append(node('dt', '', format.format(new Date(Date.UTC(2026, 11, 6 + day)))),
      node('dd', '', open ? open + ' – ' + close : t('closed')));
    if (open) list.lastChild.dir = 'ltr';
  });
  contents.append(list, button(t('copy'), async () => {
    const details = [c.name, c.mobile, c.landline, c.email, c.address, c.maps].filter(Boolean).join('\n');
    if (await copy(details)) notify(t('copied'));
  }));
}

function cataloguePanel() {
  const grid = node('div', 'catalog');
  for (const item of profile.services) {
    if (!item.visible || !BlancoContent.products.some(([source]) => source === item.source)) continue;
    const card = node('div');
    const image = node('img');
    image.src = 'assets/visual/' + item.source + '.webp';
    image.width = 720;
    image.height = 547;
    image.loading = 'lazy';
    image.decoding = 'async';
    image.alt = '';
    card.append(image, node('b', '', item.title[lang]));
    if (item.description[lang]) card.append(node('p', 'service-description', item.description[lang]));
    grid.append(card);
  }
  contents.append(node('p', '', t('univertext')), grid, node('p', 'illustrative', t('illustrative')),
    link('tel:' + profile.contact.mobile, t('ask'), 'save panel-contact'));
}

function meshPanel() {
  const frame = node('div', 'studio-photo');
  const image = node('img');
  image.src = 'assets/motion/cadre-aluminium.webp';
  image.alt = '';
  frame.append(node('div', 'studio-mesh'), node('div', 'studio-handle'), image);
  const slider = node('input');
  slider.type = 'range';
  slider.min = '0'; slider.max = '100'; slider.value = '0';
  slider.setAttribute('aria-label', t('mesh'));
  const update = value => {
    slider.value = value;
    frame.style.setProperty('--mesh', String(1 - Number(value) * .0094));
    frame.style.setProperty('--handle', String(89 - Number(value) * .75) + '%');
  };
  slider.addEventListener('input', () => update(slider.value));
  const controls = node('div', 'controls');
  controls.append(button(t('closed'), () => update('0')), button(t('open'), () => update('100')));
  const sample = node('div', 'sample');
  sample.append(frame, slider, controls);
  contents.append(node('p', '', t('meshtext')), sample, link('tel:' + profile.contact.mobile, t('ask'), 'save panel-contact'));
}

function photoGrid(items, isDelivery) {
  const grid = node('div', isDelivery ? 'delivery-grid' : 'gallerygrid');
  for (const item of items) {
    const label = item.label[lang];
    const image = node('img');
    image.alt = '';
    image.loading = 'lazy';
    image.decoding = 'async';
    const card = button('', async () => {
      const currentPanel = panel;
      const photo = node('img', 'previewphoto');
      photo.alt = label;
      const back = button(t('back'), () => {
        renderPanel(currentPanel);
        [...contents.querySelectorAll('button')].find(element => element.dataset.photo === item.source)?.focus();
      });
      contents.replaceChildren(photo, back);
      back.focus();
      try { photo.src = await resolveMedia(item); }
      catch { if (photo.isConnected) photo.replaceWith(node('p', '', t('error'))); }
    }, '');
    card.setAttribute('aria-label', label);
    card.dataset.photo = item.source;
    card.append(image);
    if (!isDelivery) card.append(node('span', '', label));
    grid.append(card);
    const thumbnail = BlancoContent.thumbnail(item);
    if (thumbnail) image.src = thumbnail;
    else resolveMedia(item).then(src => { if (image.isConnected) image.src = src; })
      .catch(() => { if (image.isConnected) image.replaceWith(node('span', '', t('error'))); });
  }
  return grid;
}

function mediaPanel(isDelivery) {
  const items = profile.media.filter(item => item.visible);
  if (isDelivery) {
    const photos = items.filter(item => item.kind === 'photo' && item.delivery);
    const order = BlancoContent.delivery;
    const orderOf = item => order.includes(item.source) ? order.indexOf(item.source) : order.length;
    photos.sort((a, b) => orderOf(a) - orderOf(b));
    contents.append(node('p', '', t('deliverytext')), photoGrid(photos, true),
      link('tel:' + profile.contact.mobile, t('call'), 'save panel-contact'));
    return;
  }
  for (const item of items.filter(item => item.kind === 'video')) {
    const box = node('div', 'videoitem');
    box.append(button('▶ ' + item.label[lang], () => playMedia(item, box), 'rail'));
    contents.append(box);
  }
  contents.append(photoGrid(items.filter(item => item.kind === 'photo'), false));
}

function renderPanel(name) {
  panel = name;
  unloadVideo(contents);
  contents.replaceChildren();
  const featured = profile.media.find(item => item.visible && item.kind === 'video' && item.source === profile.featured);
  $('#dtitle').textContent = name === 'featured' ? featured?.label[lang] || t('video1') : t(name);
  if (name === 'featured' && featured) {
    const box = node('div', 'videoitem featuredplayer');
    contents.append(node('p', '', t('watchintro')), box);
    playMedia(featured, box);
  }
  if (name === 'share') sharePanel();
  if (name === 'universe') cataloguePanel();
  if (name === 'mesh') meshPanel();
  if (name === 'about') aboutPanel();
  if (name === 'gallery' || name === 'delivery') mediaPanel(name === 'delivery');
}

function showPanel(name, trigger) {
  panelTrigger = trigger;
  if (!dlg.open) dlg.showModal();
  renderPanel(name);
  $('#dock').hidden = true;
  document.body.classList.add('dialog-open');
  dlg.scrollTop = 0;
  $('#close').focus({ preventScroll: true });
}

for (const control of all('[data-open]')) control.addEventListener('click', () => showPanel(control.dataset.open, control));
for (const control of all('[data-save]')) control.addEventListener('click', saveContact);
for (const control of [$('#share'), $('#shareCard')]) control.addEventListener('click', () => showPanel('share', control));
$('#close').addEventListener('click', () => dlg.close());
dlg.addEventListener('close', () => {
  if (dlg.open) return;
  unloadVideo(contents);
  contents.replaceChildren();
  document.body.classList.remove('dialog-open');
  $('#dock').hidden = false;
  panel = '';
  panelTrigger?.focus({ preventScroll: true });
});
dlg.addEventListener('click', event => {
  if (event.target !== dlg) return;
  const { left, right, top, bottom } = dlg.getBoundingClientRect();
  if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) dlg.close();
});

for (const [selector, key] of [
  ['.langs', 'langs'], ['#dock', 'dock'], ['#actions', 'contact'], ['.modules', 'modules'], ['#socialLinks', 'more']
]) $(selector).dataset.n = key;
$('#card').classList.add('dockspace');
setTheme(preference('theme'));
lang = preference('lang') || 'ar';
updateProfile(defaults);

