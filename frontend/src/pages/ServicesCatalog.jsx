import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Spinner, Alert } from 'react-bootstrap';
import * as catalogService from '../services/catalogService';
import { getServiceAesthetics } from '../utils/serviceAesthetics';

const ServicesCatalog = () => {
  const navigate = useNavigate();

  const [services, setServices] = useState([]);
  const [categories, setCategories] = useState([]);
  const [promotions, setPromotions] = useState([]);
  const [packages, setPackages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [activeCategory, setActiveCategory] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    const fetchCatalogData = async () => {
      try {
        setLoading(true);
        const [servicesData, categoriesData, promosData, packagesData] = await Promise.all([
          catalogService.getActiveServices(),
          catalogService.getServiceCategories().catch(() => []),
          catalogService.getActivePromotions().catch(() => []),
          catalogService.getActivePackages().catch(() => [])
        ]);

        setServices(servicesData || []);
        setCategories(categoriesData || []);
        setPromotions(promosData || []);
        setPackages(packagesData || []);
      } catch (err) {
        console.error('Error loading catalog data:', err);
        setError('Failed to load salon catalog. Please refresh or try again later.');
      } finally {
        setLoading(false);
      }
    };

    fetchCatalogData();
  }, []);

  // Filter pills list
  const filterTabs = useMemo(() => {
    const tabs = [{ id: 'ALL', name: 'ALL SERVICES' }];

    // Unique categories from DB or services, excluding duplicate bridal package entry
    const categorySet = new Set();
    categories.forEach(c => {
      if (c?.name && !c.name.toLowerCase().includes('bridal')) {
        categorySet.add(c.name);
      }
    });
    services.forEach(s => {
      if (s.category_name && !s.category_name.toLowerCase().includes('bridal')) {
        categorySet.add(s.category_name);
      }
    });

    categorySet.forEach(catName => {
      tabs.push({ id: catName, name: catName });
    });

    if (packages.length > 0 || services.some(s => (s.category_name || '').toLowerCase().includes('bridal'))) {
      tabs.push({ id: 'PACKAGES', name: 'BRIDAL PACKAGES' });
    }

    if (promotions.length > 0) {
      tabs.push({ id: 'OFFERS', name: 'SPECIAL OFFERS' });
    }

    return tabs;
  }, [categories, services, packages, promotions]);

  // Filtered services
  const filteredServices = useMemo(() => {
    return services.filter(service => {
      const aesthetics = getServiceAesthetics(service);

      // Category filter
      if (activeCategory !== 'ALL' && activeCategory !== 'PACKAGES' && activeCategory !== 'OFFERS') {
        const matchesCategory =
          (service.category_name || '').toLowerCase() === activeCategory.toLowerCase();
        if (!matchesCategory) return false;
      }

      // Search filter
      if (searchTerm.trim()) {
        const query = searchTerm.toLowerCase().trim();
        const nameMatch = (service.name || '').toLowerCase().includes(query);
        const descMatch = (service.description || '').toLowerCase().includes(query);
        const catMatch = (service.category_name || '').toLowerCase().includes(query);
        const perkMatch = (aesthetics.perk || '').toLowerCase().includes(query);
        return nameMatch || descMatch || catMatch || perkMatch;
      }

      return true;
    });
  }, [services, activeCategory, searchTerm]);

  // Handle Book Now click
  const handleBookService = (serviceId) => {
    navigate(`/book-appointment?serviceId=${serviceId}`);
  };

  const handleBookPackage = (pkg) => {
    const matchingService = services.find(
      s => (s.name || '').toLowerCase().trim() === (pkg?.name || '').toLowerCase().trim()
    );
    if (matchingService) {
      navigate(`/book-appointment?serviceId=${matchingService.id}`);
    } else {
      navigate('/book-appointment');
    }
  };

  if (loading) {
    return (
      <div className="luxury-catalog-page d-flex justify-content-center align-items-center" style={{ minHeight: '80vh' }}>
        <div className="text-center">
          <Spinner animation="border" style={{ color: '#d4af37', width: '3rem', height: '3rem' }} />
          <p className="mt-3 text-uppercase" style={{ letterSpacing: '0.2em', color: '#b89047', fontSize: '0.85rem' }}>
            Preparing Salon Catalog...
          </p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="luxury-catalog-page py-5">
        <div className="catalog-inner-wrap text-center">
          <Alert variant="danger" className="bg-dark text-danger border-danger">
            {error}
          </Alert>
        </div>
      </div>
    );
  }

  const showPackages = activeCategory === 'PACKAGES' || (activeCategory === 'ALL' && !searchTerm);
  const showPromotions = activeCategory === 'OFFERS' || (activeCategory === 'ALL' && !searchTerm);

  return (
    <div className="luxury-catalog-page">
      <div className="catalog-inner-wrap">
        
        {/* Atelier Top Header */}
        <header className="catalog-header">
          <div className="catalog-header-eyebrow">
            <span>★</span> HAUTE COIFFURE & SPA ATELIER <span>★</span>
          </div>
          <h1 className="catalog-header-title">Salon Moods</h1>
          <p className="catalog-header-subtitle">
            Curated Menu of Artisanal Hair, Scalp & Beauty Treatments
          </p>
        </header>

        {/* Search Bar matching screenshot */}
        <div className="catalog-search-wrap">
          <div className="catalog-search-box">
            <i className="bi bi-search catalog-search-icon"></i>
            <input
              type="text"
              className="catalog-search-input"
              placeholder="Search services or treatments..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            {searchTerm && (
              <button
                className="catalog-search-clear"
                onClick={() => setSearchTerm('')}
                title="Clear search"
              >
                ✕
              </button>
            )}
          </div>
        </div>

        {/* Category Filter Pills */}
        <div className="catalog-filter-bar">
          {filterTabs.map((tab) => (
            <button
              key={tab.id}
              className={`catalog-filter-pill ${activeCategory === tab.id ? 'active' : ''}`}
              onClick={() => setActiveCategory(tab.id)}
            >
              {tab.name}
            </button>
          ))}
        </div>

        {/* Special Promotions Banner / Cards (When 'OFFERS' or 'ALL' without search) */}
        {showPromotions && promotions.length > 0 && activeCategory === 'OFFERS' && (
          <div className="mb-5">
            <h2 className="fs-4 fw-light text-center mb-4" style={{ fontFamily: 'var(--font-serif)', color: '#edd177', letterSpacing: '0.08em' }}>
              ✦ EXCLUSIVE SEASONAL OFFERS ✦
            </h2>
            <div className="row g-4">
              {promotions.map((promo) => (
                <div className="col-md-6" key={promo.id}>
                  <div className="luxury-catalog-subcard">
                    <div>
                      <span className="subcard-promo-badge">
                        {promo.discount_type === 'percentage'
                          ? `${promo.discount_value}% OFF`
                          : `Rs. ${Number(promo.discount_value).toLocaleString()} OFF`}
                      </span>
                      <h4 className="fs-5 text-light mb-2">{promo.name}</h4>
                      <p className="text-muted small mb-3">{promo.description}</p>
                    </div>
                    <div className="d-flex justify-content-between align-items-center pt-3 border-top border-secondary border-opacity-25">
                      <span className="small text-muted">
                        Valid until {new Date(promo.end_date).toLocaleDateString()}
                      </span>
                      <button className="btn-book-gold" onClick={() => navigate('/book-appointment')}>
                        CLAIM OFFER
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Bridal Packages (When 'PACKAGES' is active or on 'ALL') */}
        {packages.length > 0 && (activeCategory === 'PACKAGES' || (activeCategory === 'ALL' && !searchTerm)) && (
          <div className="mb-5">
            <h2 className="fs-4 fw-light text-center mb-4" style={{ fontFamily: 'var(--font-serif)', color: '#edd177', letterSpacing: '0.08em' }}>
              ✦ BESPOKE BRIDAL PACKAGES ✦
            </h2>
            <div className="catalog-cards-stack">
              {packages.map((pkg) => (
                <div className="atelier-service-card" key={pkg.id}>
                  <div className="service-visual-wrap">
                    <img
                      src="https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=1200&q=85"
                      alt={pkg.name}
                      className="service-visual-img"
                    />
                    <div className="service-visual-scrim"></div>
                    <div className="service-badge-duration">
                      <i className="bi bi-clock"></i> FULL DAY ATELIER
                    </div>
                    <div className="service-badge-tag">
                      BRIDAL SUITE
                    </div>
                  </div>

                  <div className="service-details-area">
                    <div className="service-header-row">
                      <h3 className="service-title-text">{pkg.name}</h3>
                      <span className="service-price-text">
                        Rs. {Number(pkg.price).toLocaleString()}
                      </span>
                    </div>

                    <p className="service-desc-text">{pkg.description}</p>

                    <div className="service-bottom-row">
                      <div className="service-perk-item">
                        <i className="bi bi-stars service-perk-icon"></i>
                        <span>Includes bridal hair sculpture, couture makeup, jewelry & veil setting</span>
                      </div>
                      <button className="btn-book-gold" onClick={() => handleBookPackage(pkg)}>
                        BOOK PACKAGE
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Services List (Reference Design Layout) */}
        {activeCategory !== 'PACKAGES' && activeCategory !== 'OFFERS' && (
          <div className="catalog-cards-stack">
            {filteredServices.length > 0 ? (
              filteredServices.map((service) => {
                const aesthetics = getServiceAesthetics(service);

                return (
                  <article className="atelier-service-card" key={service.id}>
                    {/* Visual Container */}
                    <div className="service-visual-wrap">
                      <img
                        src={aesthetics.image}
                        alt={service.name}
                        className="service-visual-img"
                        loading="lazy"
                      />
                      <div className="service-visual-scrim"></div>

                      {/* Top-Left Duration Badge */}
                      <div className="service-badge-duration">
                        <i className="bi bi-clock"></i> {service.duration_minutes} MIN
                      </div>

                      {/* Top-Right Highlight Tag */}
                      <div className="service-badge-tag">
                        {aesthetics.tag}
                      </div>
                    </div>

                    {/* Details Container */}
                    <div className="service-details-area">
                      <div className="service-header-row">
                        <h3 className="service-title-text">{service.name}</h3>
                        <span className="service-price-text">
                          Rs. {Number(service.price).toLocaleString()}
                        </span>
                      </div>

                      <p className="service-desc-text">
                        {service.description || 'Artisanal treatment crafted with precision technique and premium salon care.'}
                      </p>

                      <div className="service-bottom-row">
                        <div className="service-perk-item">
                          <i className="bi bi-stars service-perk-icon"></i>
                          <span>{aesthetics.perk}</span>
                        </div>

                        <button
                          className="btn-book-gold"
                          onClick={() => handleBookService(service.id)}
                          aria-label={`Book ${service.name}`}
                        >
                          BOOK
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })
            ) : (
              <div className="catalog-empty-state">
                <i className="bi bi-search catalog-empty-icon d-block"></i>
                <h4 className="text-light mb-2">No Treatments Found</h4>
                <p className="text-muted mb-4 small">
                  We couldn't find any services matching &ldquo;{searchTerm}&rdquo; in this category.
                </p>
                <button
                  className="btn-book-gold"
                  onClick={() => {
                    setSearchTerm('');
                    setActiveCategory('ALL');
                  }}
                >
                  RESET FILTERS
                </button>
              </div>
            )}
          </div>
        )}

      </div>
    </div>
  );
};

export default ServicesCatalog;
