import React from 'react';
import { Container, Row, Col } from 'react-bootstrap';
import { Link } from 'react-router-dom';

const Footer = () => {
  return (
    <footer className="luxury-footer">
      <Container>
        <Row className="gy-4">
          {/* Brand & Social Column */}
          <Col lg={4} md={6}>
            <Link to="/" className="footer-brand">
              <span className="brand-salon">SALON</span> <span className="brand-moods">MOODS</span>
            </Link>
            <p className="footer-tagline">
              Where artistry meets intention. Transforming beauty into confidence with curated hair, beauty, and bridal experiences since 2018.
            </p>
            <div className="social-icons">
              <a href="#instagram" className="social-link" aria-label="Instagram">
                <i className="bi bi-instagram"></i>
              </a>
              <a href="#facebook" className="social-link" aria-label="Facebook">
                <i className="bi bi-facebook"></i>
              </a>
              <a href="#pinterest" className="social-link" aria-label="Pinterest">
                <i className="bi bi-pinterest"></i>
              </a>
              <a href="#whatsapp" className="social-link" aria-label="WhatsApp">
                <i className="bi bi-whatsapp"></i>
              </a>
            </div>
          </Col>

          {/* Quick Links Column */}
          <Col lg={2} md={6} xs={6}>
            <h6 className="footer-heading">Navigation</h6>
            <ul className="footer-links">
              <li><Link to="/">Home</Link></li>
              <li><Link to="/services">Services Catalog</Link></li>
              <li><Link to="/book-appointment">Book Appointment</Link></li>
              <li><Link to="/login">Client Portal</Link></li>
              <li><Link to="/register">Create Account</Link></li>
            </ul>
          </Col>

          {/* Opening Hours Column */}
          <Col lg={3} md={6} xs={6}>
            <h6 className="footer-heading">Opening Hours</h6>
            <ul className="footer-links">
              <li>Tuesday – Friday: 9:00 AM – 7:00 PM</li>
              <li>Saturday: 9:00 AM – 8:00 PM</li>
              <li>Sunday: 10:00 AM – 5:00 PM</li>
              <li style={{ color: 'var(--color-gold-accent)' }}>Monday: Closed</li>
            </ul>
          </Col>

          {/* Contact Details Column */}
          <Col lg={3} md={6}>
            <h6 className="footer-heading">Contact & Salon</h6>
            <ul className="footer-links">
              <li>
                <i className="bi bi-geo-alt me-2 text-warning"></i>
                Colombo, Sri Lanka (demo)
              </li>
              <li>
                <i className="bi bi-telephone me-2 text-warning"></i>
                Demo contact
              </li>
              <li>
                <i className="bi bi-envelope me-2 text-warning"></i>
                contact@example.test
              </li>
            </ul>
          </Col>
        </Row>

        {/* Bottom Credits Bar */}
        <div className="footer-bottom">
          <span>&copy; {new Date().getFullYear()} Salon Moods (Pvt) Ltd. All Rights Reserved.</span>
          <span>Designed with Elegance for Salon Moods.</span>
        </div>
      </Container>
    </footer>
  );
};

export default Footer;
