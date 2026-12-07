'use strict';

const BlancoContent = (() => {
  const contactFields = {
    name: 'Nom commercial', legal: 'Dénomination légale', mobile: 'Téléphone mobile',
    landline: 'Téléphone fixe', email: 'Adresse e-mail', address: 'Adresse',
    maps: 'Lien Google Maps', review: 'Lien Google Review', whatsapp: 'Lien WhatsApp'
  };
  const textFields = {
    activity: 'Activité', location: 'Ville', abouttext: 'Présentation',
    universe: 'Titre du catalogue', universesub: 'Sous-titre du catalogue', univertext: 'Introduction du catalogue',
    meshfocus: 'Titre de la vidéo mise en avant', meshlead: 'Description de la vidéo mise en avant',
    meshtext: 'Description du simulateur', delivery: 'Titre de la livraison',
    deliverysub: 'Sous-titre de la livraison', deliverytext: 'Description de la livraison'
  };
  const sections = {
    featured: 'Vidéo principale', universe: 'Catalogue', mesh: 'Simulateur',
    gallery: 'Galerie', delivery: 'Livraison', review: 'Avis Google'
  };
  const products = [
    ['profiles', 'profiles'], ['window', 'windows'], ['mesh', 'screens'],
    ['shutter', 'shutters'], ['accessories', 'accessories'], ['panel', 'panels']
  ];
  const photos = ['facade', 'stock-1', 'stock-2', 'camion', 'atelier',
    'moustiquaire-1', 'moustiquaire-2', 'gerant', 'camion-01-conteneur',
    'camion-02-arriere', 'camion-03-profil'];
  const delivery = ['camion-03-profil', 'camion-02-arriere', 'camion-01-conteneur'];
  const langs = ['ar', 'fr', 'en'];
  const tr = (translate) => Object.fromEntries(langs.map(lang => [lang, translate(lang)]));
  const bundled = [
    ...photos.map((source, index) => ({ source, kind: 'photo',
      label: tr(lang => dict[lang].photos[index] || dict[lang].delivery),
      delivery: delivery.includes(source), visible: true })),
    ...['moustiquaire', 'atelier'].map((source, index) => ({ source, kind: 'video',
      label: tr(lang => dict[lang]['video' + (index + 1)]), delivery: false, visible: true }))
  ];
  const types = {
    'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png',
    'image/avif': 'avif', 'video/mp4': 'mp4', 'video/webm': 'webm'
  };
  const isHttps = (value) => {
    try {
      const url = new URL(value);
      return url.protocol === 'https:' && !url.username && !url.password && !url.port;
    } catch { return false; }
  };

  function defaults(config) {
    const hours = config.hours;
    return {
      contact: { name: config.brand, legal: config.legal_display, mobile: config.phone_mobile,
        landline: config.phone_fixed, email: config.email_source, address: config.address_source,
        maps: config.maps_user, review: config.review_source_unverified, whatsapp: config.whatsapp_candidate },
      texts: tr(lang => Object.fromEntries(Object.keys(textFields).map(key => [key, dict[lang][key]]))),
      visibility: Object.fromEntries(Object.keys(sections).map(key => [key, true])),
      hours: Array.from({ length: 7 }, (_, day) => ({
        open: hours.days.includes(day) ? hours.open : '', close: hours.days.includes(day) ? hours.close : ''
      })),
      hoursConfirmed: false,
      services: products.map(([source, key]) => ({
        source, title: tr(lang => dict[lang][key]), description: tr(() => ''), visible: true
      })),
      media: structuredClone(bundled),
      featured: 'moustiquaire',
      social: { instagram: '', facebook: '', tiktok: '', youtube: '', linkedin: '' }
    };
  }

  const previews = new Set(photos.filter(source => !["camion","atelier"].includes(source)));

  function thumbnail(item) {
    return item.kind === "photo" && previews.has(item.source) ? "assets/gallery/thumbs/" + item.source + ".webp" : "";
  }

  function bundledSource(item) {
    if (!bundled.some(entry => entry.source === item.source && entry.kind === item.kind)) return '';
    return item.kind === 'photo' ? 'assets/gallery/' + item.source + '.webp'
      : 'assets/videos/' + item.source + '.mp4';
  }

  return { defaults, contactFields, textFields, sections, products, langs, types,
    bundledSource, thumbnail, delivery, isHttps };
})();
