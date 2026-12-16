import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Spinner, Alert } from 'react-bootstrap';
import * as promotionService from '../services/promotionService';
import { isCategoryMatch } from '../services/promotionService';
import '../styles/SeasonalOffers.css';

// Curated high-res editorial photography fallback
const OFFER_IMAGE_FALLBACKS = {
  balayage: 'https://images.unsplash.com/photo-1560869713-7d0a29430803?auto=format&fit=crop&w=1200&q=85',
  bridal: 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=1200&q=85',
  scalp: 'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&w=1200&q=85',
  haircut: 'https://images.unsplash.com/photo-1562322140-8baeececf3df?auto=format&fit=crop&w=1200&q=85',
  default: 'https://images.unsplash.com/photo-1560869713-7d0a29430803?auto=format&fit=crop&w=1200&q=85'
};

const ActivePromotions = () => {
  const navigate = useNavigate();

  const [promotions, setPromotions] = useState([]);
  const [activeCategory, setActiveCategory] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copiedCode, setCopiedCode] = useState(null);

  useEffect(() => {
    fetchActiveOffers();
  }, []);

  const fetchActiveOffers = async () => {
    try {
      setLoading(true);
      setError('');
      const data = await promotionService.getActivePromotions();
      setPromotions(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Error loading seasonal offers:', err);
      setError('Unable to load seasonal offers at this time. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Filter tabs list (Dynamic categories based on active promotions + All Offers)
  const filterTabs = useMemo(() => {
    const cats = new Set();
    promotions.forEach(p => {
      const c = (p.category || '').trim();
      if (c && c.toLowerCase() !== 'all services' && c.toLowerCase() !== 'all') {
        cats.add(c);
      }
    });
    return [
      { id: 'ALL', name: 'All Offers' },
      ...Array.from(cats).map(c => ({ id: c, name: c }))
    ];
  }, [promotions]);

  // Filtered list
  const filteredOffers = useMemo(() => {
    if (activeCategory === 'ALL') return promotions;
    return promotions.filter((promo) => {
      return isCategoryMatch(promo.category, activeCategory) || isCategoryMatch(activeCategory, promo.category);
    });
  }, [promotions, activeCategory]);

  const handleCopyPromoCode = (code) => {
    if (!code) return;
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => {
      setCopiedCode(null);
    }, 2500);
  };

  const handleReserveOffer = (promo) => {
    const promoParam = promo.promo_code ? `&promo=${encodeURIComponent(promo.promo_code)}` : '';
    const catParam = promo.category ? `&category=${encodeURIComponent(promo.category)}` : '';
    navigate(`/book-appointment?offerId=${promo.id}${promoParam}${catParam}`);
  };

  // Helper: Format Date string
  const formatValidity = (endDateStr) => {
    if (!endDateStr) return 'LIMITED TIME OFFER';
    try {
      const d = new Date(endDateStr);
      return `VALID THROUGH ${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).toUpperCase()}`;
    } catch (e) {
      return 'VALID THROUGH END OF SEASON';
    }
  };

  // Helper: Visual Image
  const getOfferImage = (promo) => {
    if (promo.image_url && promo.image_url.trim()) return promo.image_url.trim();
    const name = (promo.name || '').toLowerCase();
    if (name.includes('bridal') || name.includes('veil')) return OFFER_IMAGE_FALLBACKS.bridal;
    if (name.includes('balayage') || name.includes('color')) return OFFER_IMAGE_FALLBACKS.balayage;
    if (name.includes('scalp') || name.includes('botanical') || name.includes('spa')) return OFFER_IMAGE_FALLBACKS.scalp;
    if (name.includes('cut') || name.includes('coiffure') || name.includes('blowout')) return OFFER_IMAGE_FALLBACKS.haircut;
    return OFFER_IMAGE_FALLBACKS.default;
  };

  // Helper: Category Eyebrow
  const getCategoryEyebrow = (promo) => {
    if (promo.category && promo.category.trim()) return promo.category.toUpperCase();
    const name = (promo.name || '').toLowerCase();
    if (name.includes('bridal')) return 'HAUTE NUPTIAL SUITE';
    if (name.includes('balayage')) return 'FRENCH DIMENSIONAL ATELIER';
    if (name.includes('scalp')) return 'SCALP WELLNESS SANCTUARY';
    return 'SIGNATURE COIFFURE';
  };

  // Helper: Savings Badge Text
  const getSavingsBadge = (promo) => {
    if (promo.badge_text && promo.badge_text.trim()) return promo.badge_text;
    if (promo.discount_type === 'percentage') {
      return `${Math.round(promo.discount_value)}% Exclusive Savings`;
    }
    return `Rs. ${Number(promo.discount_value).toLocaleString()} Off Applied`;
  };

  if (loading) {
    return (
      <div className="offers-page-wrapper d-flex justify-content-center align-items-center" style={{ minHeight: '80vh' }}>
        <div className="text-center">
          <Spinner animation="border" style={{ color: '#d4af37', width: '3rem', height: '3rem' }} />
          <p className="mt-3 text-uppercase" style={{ letterSpacing: '0.2em', color: '#c5a059', fontSize: '0.85rem' }}>
            Curating Seasonal Offers...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="offers-page-wrapper">
      <div className="offers-container">
        
        {/* --- Top Header Bar --- */}
        <header className="offers-top-bar">
          <div>
            <div className="offers-header-eyebrow">SALON MOODS ATELIER</div>
            <h1 className="offers-header-title">Seasonal Offers</h1>
            <p className="offers-header-subtitle">
              Bespoke salon rituals, couture hair therapies, and exclusive atelier vouchers curated for your aesthetic journey.
            </p>
          </div>
          <div className="offers-gold-tier-badge">
            <span>✪</span> GOLD OFFERS
          </div>
        </header>

        {/* --- Category Filter Pills --- */}
        <div className="offers-filter-bar">
          {filterTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`offers-filter-pill ${activeCategory === tab.id ? 'active' : ''}`}
              onClick={() => setActiveCategory(tab.id)}
            >
              {tab.name}
            </button>
          ))}
        </div>

        {error && (
          <Alert variant="danger" className="bg-dark text-danger border-danger mb-4">
            {error}
          </Alert>
        )}

        {/* --- Offers Cards Stack --- */}
        <div className="offers-cards-stack">
          {filteredOffers.length === 0 ? (
            <div className="p-5 text-center text-muted" style={{ background: '#141418', borderRadius: '16px', border: '1px solid rgba(255,255,255,0.06)' }}>
              <i className="bi bi-gift fs-1 text-warning opacity-50 mb-3 d-block"></i>
              <h4 className="text-light fs-5 mb-2">No Active Offers in this Category</h4>
              <p className="small text-muted mb-0">Please check back soon for bespoke seasonal vouchers.</p>
            </div>
          ) : (
            filteredOffers.map((promo, idx) => {
              const promoCode = promo.promo_code || `MOODS${promo.id}`;
              const isCopied = copiedCode === promoCode;
              const isEven = idx % 2 === 0;

              return (
                <article className="offer-card" key={promo.id}>
                  {/* Visual Header Banner */}
                  <div className="offer-visual-wrap">
                    <img
                      src={getOfferImage(promo)}
                      alt={promo.name}
                      className="offer-visual-img"
                    />
                    <div className="offer-visual-scrim"></div>
                    <div className="offer-badge-limited">
                      ★ LIMITED TIME
                    </div>
                    <div className="offer-badge-savings">
                      {getSavingsBadge(promo)}
                    </div>
                    <div className="offer-validity-badge">
                      <i className="bi bi-calendar-event"></i>
                      {formatValidity(promo.end_date)}
                    </div>
                  </div>

                  {/* Card Body */}
                  <div className="offer-card-body">
                    <div className="offer-category-eyebrow">
                      {getCategoryEyebrow(promo)}
                    </div>

                    <div className="offer-header-row">
                      <h2 className="offer-title">{promo.name}</h2>
                      <span className="offer-discount-value">
                        {promo.discount_type === 'percentage'
                          ? `${Math.round(promo.discount_value)}% Off`
                          : `Rs. ${Number(promo.discount_value).toLocaleString()} Off Applied`}
                      </span>
                    </div>

                    <p className="offer-description">
                      {promo.description || 'Experience our signature atelier treatment tailored to perfection by master artisans.'}
                    </p>

                    {/* Promo Code Box */}
                    <div className="offer-promocode-row">
                      <div className="offer-code-left">
                        <span className="offer-code-label">PROMO CODE</span>
                        <span className="offer-code-value">{promoCode}</span>
                      </div>
                      <button
                        type="button"
                        className={`btn-copy-code ${isCopied ? 'copied' : ''}`}
                        onClick={() => handleCopyPromoCode(promoCode)}
                      >
                        <i className={`bi bi-${isCopied ? 'check2' : 'clipboard'}`}></i>
                        {isCopied ? 'Copied' : 'Copy'}
                      </button>
                    </div>

                    {/* Action CTA Button */}
                    {isEven ? (
                      <button
                        type="button"
                        className="btn-reserve-offer"
                        onClick={() => handleReserveOffer(promo)}
                      >
                        <span>RESERVE OFFER</span>
                        <span className="btn-arrow">→</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn-claim-offer-dark"
                        onClick={() => handleReserveOffer(promo)}
                      >
                        <i className="bi bi-check2-circle"></i>
                        <span>CLAIM OFFER</span>
                      </button>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </div>

        {/* --- Concierge Bottom Notice Card --- */}
        <aside className="offers-concierge-card">
          <div className="offers-concierge-icon">
            <i className="bi bi-gem"></i>
          </div>
          <div className="offers-concierge-content">
            <h3 className="offers-concierge-title">OFFERS CONCIERGE</h3>
            <p className="offers-concierge-text">
              Concierge booking assistance available for all seasonal vouchers. Offers cannot be combined with existing promotions or custom bridal buyout retainers.
            </p>
            <Link to="/book-appointment" className="offers-concierge-link">
              CONNECT WITH ATELIER CONCIERGE ↗
            </Link>
          </div>
        </aside>

      </div>

      {/* --- Luxury Bottom Navigation Bar --- */}
      <nav className="luxury-bottom-nav">
        <Link to="/" className="bottom-nav-item">
          <i className="bi bi-shop"></i>
          <span>Atelier</span>
        </Link>
        <Link to="/services" className="bottom-nav-item">
          <i className="bi bi-scissors"></i>
          <span>Services</span>
        </Link>
        <Link to="/customer/appointments" className="bottom-nav-item">
          <i className="bi bi-calendar2-check"></i>
          <span>Bookings</span>
        </Link>
        <Link to="/offers" className="bottom-nav-item active">
          <i className="bi bi-gem"></i>
          <span>Offers</span>
        </Link>
        <Link to="/profile" className="bottom-nav-item">
          <i className="bi bi-person"></i>
          <span>Profile</span>
        </Link>
      </nav>
    </div>
  );
};

export default ActivePromotions;
