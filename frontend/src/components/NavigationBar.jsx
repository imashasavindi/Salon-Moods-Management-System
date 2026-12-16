import React, { useContext } from 'react';
import { Navbar, Nav, Container, Button, NavDropdown } from 'react-bootstrap';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import ReminderNotificationBell from './common/ReminderNotificationBell';

const NavigationBar = () => {
  const { user, logout } = useContext(AuthContext);
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const isActive = (path) => location.pathname === path;
  const isAuthPage = location.pathname === '/login' || location.pathname === '/register';

  return (
    <Navbar expand="lg" className={`luxury-navbar sticky-top ${isAuthPage ? 'luxury-navbar-dark' : ''}`}>
      <Container>
        {/* Luxury Brand Logo matching Figma */}
        <Navbar.Brand as={Link} to="/" className="brand-logo">
          <span className="brand-salon">SALON</span>
          <span className="brand-moods">MOODS</span>
        </Navbar.Brand>

        {isAuthPage ? (
          <Nav className="ms-auto">
            <Link to="/" className="back-to-home">
              ← Return to Salon
            </Link>
          </Nav>
        ) : (
          <>
            <Navbar.Toggle aria-controls="luxury-navbar-nav" />

            <Navbar.Collapse id="luxury-navbar-nav">
              {/* Main Navigation Links matching Figma (HOME, SERVICES, BOOK) */}
          <Nav className="mx-auto my-2 my-lg-0">
            <Nav.Link as={Link} to="/" className={isActive('/') ? 'active' : ''}>
              Home
            </Nav.Link>
            <Nav.Link as={Link} to="/services" className={isActive('/services') ? 'active' : ''}>
              Services
            </Nav.Link>
            <Nav.Link as={Link} to="/offers" className={isActive('/offers') ? 'active' : ''}>
              Offers
            </Nav.Link>
            <Nav.Link as={Link} to="/book-appointment" className={isActive('/book-appointment') ? 'active' : ''}>
              Book
            </Nav.Link>
          </Nav>

          {/* User Auth & Management Links */}
          <Nav className="align-items-lg-center">
            {user ? (
              <>
                {user.role === 'customer' && <ReminderNotificationBell />}

                <Navbar.Text className="me-3 ms-2 small text-muted">
                  Hello, <strong className="text-dark">{user.name}</strong> ({user.role})
                </Navbar.Text>

                {user.role === 'customer' && (
                  <>
                    <Nav.Link as={Link} to="/customer/appointments" className={isActive('/customer/appointments') ? 'active' : ''}>
                      My Bookings
                    </Nav.Link>
                    <Nav.Link as={Link} to="/profile" className={isActive('/profile') ? 'active' : ''}>
                      Profile
                    </Nav.Link>
                  </>
                )}

                {(user.role === 'admin' || user.role === 'receptionist') && (
                  <NavDropdown title={user.role === 'admin' ? "Admin" : "Front Desk"} id="admin-nav-dropdown" className="me-2">
                    <NavDropdown.Item as={Link} to="/admin/dashboard">Dashboard</NavDropdown.Item>
                    <NavDropdown.Item as={Link} to="/admin/staff">Manage Staff</NavDropdown.Item>
                    <NavDropdown.Item as={Link} to="/admin/services">Manage Services</NavDropdown.Item>
                    <NavDropdown.Item as={Link} to="/admin/promotions">Manage Promotions</NavDropdown.Item>
                    <NavDropdown.Item as={Link} to="/admin/packages">Manage Packages</NavDropdown.Item>
                  </NavDropdown>
                )}

                {user.role === 'stylist' && (
                  <Nav.Link as={Link} to="/stylist/schedule" className="me-2">
                    My Schedule
                  </Nav.Link>
                )}

                <Button variant="outline-dark" size="sm" className="btn-logout ms-lg-2 mt-2 mt-lg-0" onClick={handleLogout}>
                  Logout
                </Button>
              </>
            ) : (
              <>
                <Nav.Link as={Link} to="/login" className={isActive('/login') ? 'active' : ''}>
                  Login
                </Nav.Link>
                <Nav.Link as={Link} to="/register" className={isActive('/register') ? 'active' : ''}>
                  Register
                </Nav.Link>
              </>
            )}
          </Nav>
        </Navbar.Collapse>
        </>
        )}
      </Container>
    </Navbar>
  );
};

export default NavigationBar;
