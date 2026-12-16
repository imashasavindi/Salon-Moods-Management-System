import React, { useContext } from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation, Navigate } from 'react-router-dom';
import NavigationBar from './components/NavigationBar';
import Footer from './components/Footer';
import { AuthContext } from './context/AuthContext';
import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import ServicesCatalog from './pages/ServicesCatalog';
import ManageServices from './pages/admin/ManageServices';
import ManagePromotions from './pages/admin/ManagePromotions';
import ManagePackages from './pages/admin/ManagePackages';
import ManageStaff from './pages/admin/ManageStaff';
import StaffWorkingHours from './pages/admin/StaffWorkingHours';
import BookAppointment from './pages/BookAppointment';
import CustomerAppointments from './pages/CustomerAppointments';
import CustomerProfile from './pages/CustomerProfile';
import ActivePromotions from './pages/ActivePromotions';
import AdminDashboard from './pages/admin/AdminDashboard';
import RevenueReports from './pages/admin/RevenueReports';
import StaffScheduleOverview from './pages/admin/StaffScheduleOverview';
import StaffWorkload from './pages/admin/StaffWorkload';
import StylistSchedule from './pages/stylist/StylistSchedule';
import ErrorBoundary from './components/ErrorBoundary';

function AppLayout() {
  const location = useLocation();
  const { user } = useContext(AuthContext);
  const isAdminRoute = location.pathname.startsWith('/admin');
  const isAdminUser = user?.role === 'admin' || user?.role === 'receptionist';
  const isAuthPage = location.pathname === '/login' || location.pathname === '/register';

  // Customer NavigationBar & Footer must never show for Admin routes, Admin users, or Auth pages
  const hideCustomerChrome = isAdminRoute || isAdminUser || isAuthPage;

  return (
    <div className={`App d-flex flex-column min-vh-100 ${isAuthPage ? 'auth-mode-dark' : ''}`}>
      {!hideCustomerChrome && <NavigationBar />}
      
      <main className="flex-grow-1">
        <ErrorBoundary>
          <Routes>
            {/* Landing Page: If Admin is logged in, their Home is /admin/dashboard */}
            <Route 
              path="/" 
              element={isAdminUser ? <Navigate to="/admin/dashboard" replace /> : <Home />} 
            />
            
            {/* General Customer Routes */}
            <Route path="/services" element={<ServicesCatalog />} />
            <Route path="/offers" element={<ActivePromotions />} />
            <Route path="/promotions" element={<ActivePromotions />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            
            {/* Customer Specific Routes */}
            <Route path="/book-appointment" element={<BookAppointment />} />
            <Route path="/customer/appointments" element={<CustomerAppointments />} />
            <Route path="/my-bookings" element={<CustomerAppointments />} />
            <Route path="/profile" element={<CustomerProfile />} />
            <Route path="/customer/profile" element={<CustomerProfile />} />
            
            {/* Admin Dedicated Routes */}
            <Route path="/admin/dashboard" element={<AdminDashboard />} />
            <Route path="/admin/reports" element={<RevenueReports />} />
            <Route path="/admin/services" element={<ManageServices />} />
            <Route path="/admin/promotions" element={<ManagePromotions />} />
            <Route path="/admin/packages" element={<ManagePackages />} />
            <Route path="/admin/staff" element={<ManageStaff />} />
            <Route path="/admin/staff/:id/hours" element={<StaffWorkingHours />} />
            <Route path="/admin/staff/schedules" element={<StaffScheduleOverview />} />
            <Route path="/admin/staff/workload" element={<StaffWorkload />} />
            
            {/* Stylist Protected Routes */}
            <Route path="/stylist/schedule" element={<StylistSchedule />} />
          </Routes>
        </ErrorBoundary>
      </main>

      {!hideCustomerChrome && <Footer />}
    </div>
  );
}

function App() {
  return (
    <Router>
      <AppLayout />
    </Router>
  );
}

export default App;
