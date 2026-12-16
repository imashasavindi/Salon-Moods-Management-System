// Aesthetics mapping and fallbacks for luxury salon services
// Inspired by Haute Coiffure ateliers & the reference design

export const SERVICE_AESTHETICS = {
  // Direct name or keyword match
  'ladies trim': {
    image: 'https://images.unsplash.com/photo-1562322140-8baeececf3df?auto=format&fit=crop&w=1200&q=85',
    badge: 'ESSENTIAL',
    tag: 'POPULAR',
    perk: 'Includes clarifying wash, sensory scalp massage & precision cut'
  },
  'style cut & blow dry': {
    image: 'https://images.unsplash.com/photo-1560869713-7d0a29430803?auto=format&fit=crop&w=1200&q=85',
    badge: 'SIGNATURE',
    tag: 'MOST POPULAR',
    perk: 'Includes bespoke architectural cutting & runway blowout finish'
  },
  'full head color': {
    image: 'https://images.unsplash.com/photo-1607779097040-26e80aa78e66?auto=format&fit=crop&w=1200&q=85',
    badge: 'SIGNATURE',
    tag: 'LUXURY COLOR',
    perk: 'Multi-dimensional gloss treatment & color-lock protective seal'
  },
  'highlights': {
    image: 'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&w=1200&q=85',
    badge: 'TRENDING',
    tag: 'BALAYAGE ART',
    perk: 'Hand-painted French balayage foils & bond multiplier toner'
  },
  'keratin treatment': {
    image: 'https://images.unsplash.com/photo-1580618672591-eb180b1a973f?auto=format&fit=crop&w=1200&q=85',
    badge: 'LUXURY CARE',
    tag: 'DEEP THERAPY',
    perk: 'Infused with hydrolyzed silk proteins & 90-day anti-humidity shield'
  },
  'bridal dressing': {
    image: 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=1200&q=85',
    badge: 'VIP COUTURE',
    tag: 'BRIDAL ATELIER',
    perk: 'Private bridal dressing suite, veil setting & full champagne reception'
  }
};

// Category level fallback aesthetics
export const CATEGORY_AESTHETICS = {
  'haircuts': {
    image: 'https://images.unsplash.com/photo-1562322140-8baeececf3df?auto=format&fit=crop&w=1200&q=85',
    tag: 'SIGNATURE CUT',
    perk: 'Personalized face-framing assessment & tailored finishing'
  },
  'hair coloring': {
    image: 'https://images.unsplash.com/photo-1607779097040-26e80aa78e66?auto=format&fit=crop&w=1200&q=85',
    tag: 'COLOR ATELIER',
    perk: 'Ammonia-free premium pigments & diamond gloss finish'
  },
  'hair treatments': {
    image: 'https://images.unsplash.com/photo-1527799820374-dcf8d9d4a388?auto=format&fit=crop&w=1200&q=85',
    tag: 'WELLNESS & SCALP',
    perk: 'Herbal botanical extracts, steam therapy & restorative repair'
  },
  'bridal': {
    image: 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=1200&q=85',
    tag: 'BRIDAL SUITE',
    perk: 'Bespoke bridal styling, jewellery placement & veil fixation'
  },
  'facial': {
    image: 'https://images.unsplash.com/photo-1570172619644-dfd03ed5d881?auto=format&fit=crop&w=1200&q=85',
    tag: 'GLOW SPA',
    perk: 'Cellular rejuvenation, 24K gold serum & lymphatic drainage'
  },
  'default': {
    image: 'https://images.unsplash.com/photo-1560869713-7d0a29430803?auto=format&fit=crop&w=1200&q=85',
    tag: 'ATELIER CARE',
    perk: 'Curated salon ritual with luxury European hair care products'
  }
};

export const getCategoryAesthetics = (category = {}) => {
  const catName = (category.name || '').toLowerCase().trim();
  for (const [key, value] of Object.entries(CATEGORY_AESTHETICS)) {
    if (catName.includes(key)) {
      return {
        image: value.image,
        tag: value.tag,
        perk: value.perk
      };
    }
  }
  return {
    image: CATEGORY_AESTHETICS['default'].image,
    tag: 'ATELIER CARE',
    perk: 'Artisanal treatment ritual'
  };
};

export const getServiceAesthetics = (service = {}) => {
  const customImage = service.image_url && service.image_url.trim() ? service.image_url.trim() : null;
  const customTag = service.tag && service.tag.trim() ? service.tag.trim() : null;
  const customPerk = service.perk && service.perk.trim() ? service.perk.trim() : null;

  const nameKey = (service.name || '').toLowerCase().trim();
  const categoryKey = (service.category_name || '').toLowerCase().trim();

  // 1. Direct name keyword lookup
  for (const [key, value] of Object.entries(SERVICE_AESTHETICS)) {
    if (nameKey.includes(key)) {
      return {
        image: customImage || value.image,
        badge: value.badge,
        tag: customTag || value.tag,
        perk: customPerk || value.perk
      };
    }
  }

  // 2. Category lookup
  for (const [key, value] of Object.entries(CATEGORY_AESTHETICS)) {
    if (categoryKey.includes(key)) {
      return {
        image: customImage || value.image,
        badge: 'EXCLUSIVE',
        tag: customTag || value.tag,
        perk: customPerk || value.perk
      };
    }
  }

  // 3. Fallback
  const fallback = CATEGORY_AESTHETICS['default'];
  return {
    image: customImage || fallback.image,
    badge: 'POPULAR',
    tag: customTag || fallback.tag,
    perk: customPerk || fallback.perk
  };
};

export const STYLIST_AESTHETICS = {
  'sarah': {
    avatar: 'https://images.unsplash.com/photo-1580618672591-eb180b1a973f?auto=format&fit=crop&w=400&q=85',
    title: 'Senior Haute Coiffure Specialist',
    rating: '4.9',
    reviews: '128',
    suite: 'Seat 1'
  },
  'emma': {
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=85',
    title: 'Master Bridal Couturier & Veil Artist',
    rating: '5.0',
    reviews: '94',
    suite: 'Seat 5 (Bridal)'
  }
};

export const getStylistAesthetics = (stylist = {}) => {
  const nameKey = (stylist.name || '').toLowerCase().trim();
  for (const [key, value] of Object.entries(STYLIST_AESTHETICS)) {
    if (nameKey.includes(key)) {
      return value;
    }
  }
  return {
    avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=400&q=85',
    title: stylist.specialization || 'Master Artisan & Stylist',
    rating: '4.9',
    reviews: '86',
    suite: 'Seat 2'
  };
};
