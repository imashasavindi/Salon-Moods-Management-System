import React from 'react';
import { Container, Row, Col } from 'react-bootstrap';
import { Link } from 'react-router-dom';

const Home = () => {
  const scrollToSignatureServices = () => {
    const section = document.getElementById('signature-services');
    if (section) {
      section.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const signatureServices = [
    {
      id: 1,
      title: 'PRECISION HAIRCUT',
      price: 'From £65',
      image: 'https://images.unsplash.com/photo-1562322140-8baeececf3df?auto=format&fit=crop&w=800&q=80',
      description: 'Tailored cuts that frame your face and express your individual style. Every snip is intentional.'
    },
    {
      id: 2,
      title: 'HAIR COLOUR',
      price: 'From £95',
      image: 'https://images.unsplash.com/photo-1607779097040-26e80aa78e66?auto=format&fit=crop&w=800&q=80',
      description: 'From bold transformations to sun-kissed balayage — colour crafted with precision and care.'
    },
    {
      id: 3,
      title: 'BRIDAL DRESSING',
      price: 'From £180',
      image: 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=800&q=80',
      description: 'Your most important day deserves an extraordinary look. Bespoke bridal styling for a flawless finish.'
    }
  ];

  const stats = [
    { number: '12+', label: 'YEARS OF EXCELLENCE' },
    { number: '4,800+', label: 'HAPPY CLIENTS' },
    { number: '18', label: 'EXPERT STYLISTS' },
    { number: '5 ★', label: 'AVERAGE RATING' }
  ];

  return (
    <div className="home-page-container">
      {/* 1. Hero Section */}
      <section className="hero-section">
        <div className="hero-content">
          <div className="hero-est">
            <span className="est-line"></span>
            <span>EST. 2018</span>
            <span className="est-line"></span>
          </div>

          <h1 className="hero-title">
            <span className="title-salon">SALON</span>
            <span className="title-moods">MOODS</span>
          </h1>

          <div className="hero-divider"></div>
          <p className="hero-tagline">PERFECT MOOD EVERYDAY</p>

          <Link to="/book-appointment" className="hero-btn-book">
            BOOK NOW <span className="ms-1">→</span>
          </Link>
        </div>

        <div className="hero-scroll" onClick={scrollToSignatureServices} role="button" tabIndex={0}>
          <span>SCROLL</span>
          <i className="bi bi-chevron-down"></i>
        </div>
      </section>

      {/* 2. Transition Quote Bar */}
      <section className="transition-quote-section">
        <Container>
          <p className="transition-quote-text">
            &ldquo;Where artistry meets intention. Every visit is a curated experience designed to elevate your mood, your look, and your confidence.&rdquo;
          </p>
        </Container>
      </section>

      {/* 3. Signature Services Section */}
      <section id="signature-services" className="signature-services-section">
        <Container>
          <div className="section-subtitle">OUR EXPERTISE</div>
          <h2 className="section-title">SIGNATURE SERVICES</h2>
          <div className="section-divider"></div>

          <Row className="gy-4">
            {signatureServices.map((service) => (
              <Col lg={4} md={6} key={service.id}>
                <div className="service-luxury-card">
                  <div className="service-card-img-wrapper">
                    <img
                      src={service.image}
                      alt={service.title}
                      className="service-card-img"
                      loading="lazy"
                    />
                  </div>
                  <div className="service-card-header">
                    <h3 className="service-card-title">{service.title}</h3>
                    <span className="service-card-price">{service.price}</span>
                  </div>
                  <p className="service-card-desc">{service.description}</p>
                </div>
              </Col>
            ))}
          </Row>

          <div className="text-center">
            <Link to="/services" className="btn-view-all">
              VIEW ALL SERVICES
            </Link>
          </div>
        </Container>
      </section>

      {/* 4. Mid-page Quote Banner */}
      <section className="quote-banner-section">
        <Container>
          <h2 className="quote-banner-text">
            &ldquo;Beauty is not a luxury — it is a state of mind.&rdquo;
          </h2>
          <div className="quote-banner-divider"></div>
        </Container>
      </section>

      {/* 5. Why Choose Us (Stats Section) */}
      <section className="why-choose-us-section">
        <Container>
          <div className="section-subtitle">THE SALON MOODS DIFFERENCE</div>
          <h2 className="section-title text-light-theme">WHY CHOOSE US</h2>
          <div className="section-divider"></div>

          <Row className="gy-4 justify-content-center">
            {stats.map((stat, index) => (
              <Col lg={3} sm={6} xs={6} key={index}>
                <div className="stat-item">
                  <div className="stat-number">{stat.number}</div>
                  <div className="stat-label">{stat.label}</div>
                </div>
              </Col>
            ))}
          </Row>
        </Container>
      </section>

      {/* 6. Bottom Gold Accent Bar */}
      <div className="bottom-gold-accent-bar"></div>
    </div>
  );
};

export default Home;
