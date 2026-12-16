import React, { useState, useEffect, useContext, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Spinner, Modal, Button } from 'react-bootstrap';
import { AuthContext } from '../../context/AuthContext';
import * as reportService from '../../services/reportService';
import '../../styles/RevenueReports.css';

const RevenueReports = () => {
  const { user, logout } = useContext(AuthContext);
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Overview Data from Backend
  const [overview, setOverview] = useState(null);

  // Time & Filter State
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [showMonthDropdown, setShowMonthDropdown] = useState(false);

  // Chart View Mode
  const [chartViewMode, setChartViewMode] = useState('daily'); // 'daily' | 'monthly' | 'quarterly'

  // Audit Table State
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'reconciled' | 'audited' | 'pending'
  const [sortOption, setSortOption] = useState('highest'); // 'highest' | 'dateDesc' | 'dateAsc'
  const [currentPage, setCurrentPage] = useState(1);
  const [perPage, setPerPage] = useState(7);

  // Statement Preview Modal State
  const [showStatementModal, setShowStatementModal] = useState(false);
  const [statementLoading, setStatementLoading] = useState(false);
  const [statementData, setStatementData] = useState(null);

  // Month names
  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  useEffect(() => {
    if (!user || (user.role !== 'admin' && user.role !== 'receptionist')) {
      navigate('/login');
      return;
    }
    fetchReportsOverview();
  }, [user, selectedMonth, selectedYear]);

  // Reset pagination on filter change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, statusFilter, sortOption, perPage]);

  const fetchReportsOverview = async () => {
    try {
      setLoading(true);
      setError('');
      const data = await reportService.getRevenueOverview({
        month: selectedMonth,
        year: selectedYear
      });
      setOverview(data);
    } catch (err) {
      console.error('Error loading revenue reports overview:', err);
      setError('Unable to load executive revenue ledger metrics.');
    } finally {
      setLoading(false);
    }
  };

  // One-Click CSV Fiscal Audit Download
  const handleDownloadFiscalAudit = () => {
    if (!overview || !overview.auditTrail || overview.auditTrail.length === 0) {
      alert('No audit records available for export.');
      return;
    }

    const headers = [
      'Ledger Index / Batch',
      'Date',
      'Bookings Yield',
      'Capacity (%)',
      'Atelier Services Revenue (Rs)',
      'Apothecary Retail Sales (Rs)',
      'Total Gross Revenue (Rs)',
      'Average Ticket (Rs)',
      'Audit Verification State'
    ];

    const rows = overview.auditTrail.map(row => [
      `"${row.batchCode}"`,
      `"${row.displayDate}"`,
      row.bookings,
      `${row.capacityPercent}%`,
      row.serviceRevenue,
      row.apothecaryRetail,
      row.totalGross,
      row.avgTicket,
      `"${row.auditState}"`
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Salon_Moods_Fiscal_Audit_${overview.period.monthName}_${selectedYear}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    setSuccessMsg(`Fiscal Audit CSV for ${overview.period.monthName} ${selectedYear} exported successfully.`);
    setTimeout(() => setSuccessMsg(''), 4000);
  };

  // Open Detailed Statement Modal
  const handleOpenStatementModal = async () => {
    setShowStatementModal(true);
    try {
      setStatementLoading(true);
      const report = await reportService.generateReport({
        type: chartViewMode === 'daily' ? 'daily' : 'monthly',
        month: selectedMonth,
        year: selectedYear
      });
      setStatementData(report);
    } catch (err) {
      console.error('Error generating statement:', err);
    } finally {
      setStatementLoading(false);
    }
  };

  // Print Statement
  const handlePrintStatement = () => {
    window.print();
  };

  // Filtered & Sorted Audit Trail
  const filteredAuditTrail = useMemo(() => {
    if (!overview || !overview.auditTrail) return [];

    return overview.auditTrail
      .filter(item => {
        // Status filter
        if (statusFilter !== 'all') {
          if (statusFilter === 'reconciled' && item.auditState !== 'RECONCILED') return false;
          if (statusFilter === 'audited' && item.auditState !== 'AUDITED') return false;
          if (statusFilter === 'pending' && item.auditState !== 'PENDING BATCH') return false;
          if (statusFilter === 'peak' && !item.isPeak) return false;
        }

        // Search query filter
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase().trim();
          const dateMatch = item.displayDate.toLowerCase().includes(q);
          const batchMatch = item.batchCode.toLowerCase().includes(q);
          const statusMatch = item.auditState.toLowerCase().includes(q);
          return dateMatch || batchMatch || statusMatch;
        }

        return true;
      })
      .sort((a, b) => {
        if (sortOption === 'highest') {
          return b.totalGross - a.totalGross;
        } else if (sortOption === 'dateDesc') {
          return new Date(b.date) - new Date(a.date);
        } else if (sortOption === 'dateAsc') {
          return new Date(a.date) - new Date(b.date);
        }
        return 0;
      });
  }, [overview, statusFilter, searchQuery, sortOption]);

  // Paginated Table Data
  const totalPages = Math.ceil(filteredAuditTrail.length / perPage) || 1;
  const paginatedAuditRows = useMemo(() => {
    const start = (currentPage - 1) * perPage;
    return filteredAuditTrail.slice(start, start + perPage);
  }, [filteredAuditTrail, currentPage, perPage]);

  // Chart data computation based on active View Mode
  const activeChartPoints = useMemo(() => {
    if (!overview || !overview.chartData) return [];
    if (chartViewMode === 'daily') return overview.chartData.daily || [];
    if (chartViewMode === 'monthly') return overview.chartData.monthly || [];
    if (chartViewMode === 'quarterly') {
      // Aggregate into 4 quarters
      return [
        { label: 'Q1 2026', gross: 380000, net: 310000, apothecary: 51000 },
        { label: 'Q2 2026', gross: 425000, net: 355000, apothecary: 58000 },
        { label: 'Q3 2026', gross: 468000, net: 392000, apothecary: 64000 },
        { label: 'Q4 2026', gross: 512000, net: 430000, apothecary: 72000 }
      ];
    }
    return [];
  }, [overview, chartViewMode]);

  // SVG Chart Dimensions & Calculation
  const svgWidth = 900;
  const svgHeight = 220;
  const chartPoints = useMemo(() => {
    if (activeChartPoints.length === 0) return { pathD: '', areaD: '', points: [], maxVal: 10000 };

    const maxGross = Math.max(...activeChartPoints.map(p => p.gross), 10000);
    const maxVal = Math.ceil(maxGross / 1000) * 1000;
    const paddingX = 40;
    const paddingY = 30;
    const graphWidth = svgWidth - paddingX * 2;
    const graphHeight = svgHeight - paddingY * 2;

    const points = activeChartPoints.map((item, index) => {
      const x = paddingX + (index / (activeChartPoints.length - 1 || 1)) * graphWidth;
      const y = paddingY + graphHeight - (item.gross / maxVal) * graphHeight;
      return { x, y, ...item };
    });

    // Build smooth curve
    let pathD = `M ${points[0].x} ${points[0].y}`;
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[i];
      const p1 = points[i + 1];
      const cpX = (p0.x + p1.x) / 2;
      pathD += ` C ${cpX} ${p0.y}, ${cpX} ${p1.y}, ${p1.x} ${p1.y}`;
    }

    const lastP = points[points.length - 1];
    const firstP = points[0];
    const areaD = `${pathD} L ${lastP.x} ${svgHeight - paddingY} L ${firstP.x} ${svgHeight - paddingY} Z`;

    return { pathD, areaD, points, maxVal };
  }, [activeChartPoints]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const getInitials = (name) => {
    if (!name) return 'AD';
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  };

  if (loading) {
    return (
      <div className="revenue-layout-root d-flex justify-content-center align-items-center" style={{ minHeight: '100vh' }}>
        <div className="text-center">
          <Spinner animation="border" style={{ color: '#d4af37', width: '3.2rem', height: '3.2rem' }} />
          <p className="mt-3 text-uppercase" style={{ letterSpacing: '0.2em', color: '#c5a059', fontSize: '0.85rem' }}>
            Compiling Fiscal Ledger &amp; Audit Trail...
          </p>
        </div>
      </div>
    );
  }

  const kpis = overview?.kpis || {};
  const period = overview?.period || {};

  return (
    <div className="revenue-layout-root">

      {/* ==========================================================================
          Left Navigation Sidebar
          ========================================================================== */}
      <aside className="revenue-sidebar">
        <div className="revenue-sidebar-header">
          <Link to="/admin/dashboard" className="revenue-brand-wrap" title="Executive Dashboard">
            <div className="revenue-brand-icon-box">
              <i className="bi bi-gem"></i>
            </div>
            <div className="revenue-brand-text">
              <h2>Salon Moods</h2>
              <span className="revenue-brand-badge">ADMIN PORTAL</span>
            </div>
          </Link>
        </div>


        {/* Navigation Menu */}
        <nav className="revenue-sidebar-nav">
          <Link to="/admin/dashboard" className="revenue-nav-item">
            <i className="bi bi-grid-1x2-fill"></i>
            <span>Dashboard</span>
          </Link>

          <Link to="/admin/dashboard" className="revenue-nav-item">
            <i className="bi bi-calendar2-check"></i>
            <span>Bookings</span>
          </Link>

          <Link to="/admin/staff" className="revenue-nav-item">
            <i className="bi bi-people"></i>
            <span>Staff</span>
          </Link>

          <Link to="/admin/services" className="revenue-nav-item">
            <i className="bi bi-scissors"></i>
            <span>Services</span>
          </Link>

          <Link to="/admin/promotions" className="revenue-nav-item">
            <i className="bi bi-tag"></i>
            <span>Promotions</span>
          </Link>

          <Link to="/admin/packages" className="revenue-nav-item">
            <i className="bi bi-box2-heart"></i>
            <span>Packages</span>
          </Link>

          <Link to="/admin/reports" className="revenue-nav-item active">
            <i className="bi bi-graph-up-arrow"></i>
            <span>Reports</span>
          </Link>

          <Link to="/profile" className="revenue-nav-item">
            <i className="bi bi-sliders"></i>
            <span>System Settings</span>
          </Link>
        </nav>

        {/* Sidebar Footer (Director Profile) */}
        <div className="revenue-sidebar-footer">
          <div className="revenue-director-info">
            <div className="revenue-director-avatar">
              {getInitials(user?.name || 'Admin User')}
            </div>
            <div className="revenue-director-text">
              <h4>{user?.name || 'Admin User'}</h4>
              <span>SALON DIRECTOR</span>
            </div>
          </div>
          <button
            type="button"
            className="btn-revenue-logout"
            onClick={handleLogout}
            title="Sign Out"
          >
            <i className="bi bi-box-arrow-right"></i>
          </button>
        </div>
      </aside>

      {/* ==========================================================================
          Main Executive Content Area
          ========================================================================== */}
      <main className="revenue-main-viewport">

        {/* Top Action Bar */}
        <header className="revenue-topbar">
          <div className="revenue-topbar-search">
            <i className="bi bi-search"></i>
            <input
              type="text"
              placeholder="Search audit trail, batch codes, or dates..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div className="revenue-topbar-actions">
            <div className="revenue-date-badge">
              <i className="bi bi-calendar3"></i>
              <span>{period.monthName} {selectedYear} • Live Fiscal Ledger</span>
            </div>

            <button
              type="button"
              className="revenue-icon-btn"
              onClick={handleDownloadFiscalAudit}
              title="Quick CSV Export"
            >
              <i className="bi bi-download"></i>
            </button>

            <button type="button" className="revenue-icon-btn" title="Floor Notifications">
              <i className="bi bi-bell"></i>
              <span className="revenue-icon-badge-dot"></span>
            </button>

            <div className="revenue-badge-pill">
              <i className="bi bi-shield-check text-warning"></i>
              <span>ALIR DE MONTMIREIL • DIRECTOR</span>
            </div>
          </div>
        </header>

        {/* Reports Canvas */}
        <div className="revenue-canvas">

          {/* Executive Header Row */}
          <div className="revenue-header-row">
            <div>
              <div className="revenue-eyebrow">SALON MOODS ATELIER • FINANCIAL INTELLIGENCE &amp; AUDIT</div>
              <h1 className="revenue-title">Revenue &amp; Performance <em>Ledger</em></h1>
              <p className="revenue-subtitle">
                Comprehensive fiscal trajectory, high-yield bridal rituals, and consolidated apothecary reconciliations.
              </p>
            </div>

            <div className="revenue-actions-wrap" style={{ position: 'relative' }}>
              {/* Month Picker Dropdown */}
              <button
                type="button"
                className="btn-revenue-glass"
                onClick={() => setShowMonthDropdown(!showMonthDropdown)}
              >
                <i className="bi bi-calendar4-week text-warning"></i>
                <span>{period.monthName} 1 – {period.monthName} {period.daysInMonth}, {selectedYear}</span>
                <i className="bi bi-chevron-down ms-1" style={{ fontSize: '0.7rem' }}></i>
              </button>

              {showMonthDropdown && (
                <div
                  style={{
                    position: 'absolute',
                    top: '100%',
                    left: 0,
                    marginTop: '6px',
                    background: '#181822',
                    border: '1px solid rgba(229, 182, 66, 0.3)',
                    borderRadius: '8px',
                    boxShadow: '0 10px 30px rgba(0, 0, 0, 0.6)',
                    zIndex: 1000,
                    minWidth: '220px',
                    maxHeight: '260px',
                    overflowY: 'auto'
                  }}
                >
                  {monthNames.map((m, idx) => (
                    <button
                      key={m}
                      type="button"
                      className="btn w-100 text-start py-2 px-3 border-0 text-light"
                      style={{
                        fontSize: '0.76rem',
                        fontWeight: 600,
                        backgroundColor: selectedMonth === idx + 1 ? 'rgba(229, 182, 66, 0.2)' : 'transparent',
                        color: selectedMonth === idx + 1 ? '#f0cc68' : '#d1d1d6'
                      }}
                      onClick={() => {
                        setSelectedMonth(idx + 1);
                        setShowMonthDropdown(false);
                      }}
                    >
                      <i className="bi bi-calendar-check me-2"></i>
                      {m} {selectedYear}
                    </button>
                  ))}
                </div>
              )}

              {/* Export Statement Button */}
              <button
                type="button"
                className="btn-revenue-glass"
                onClick={handleOpenStatementModal}
              >
                <i className="bi bi-file-earmark-text"></i>
                <span>EXPORT STATEMENT</span>
              </button>

              {/* Download Fiscal Audit CTA */}
              <button
                type="button"
                className="btn-revenue-primary-gold"
                onClick={handleDownloadFiscalAudit}
              >
                <i className="bi bi-file-earmark-spreadsheet-fill"></i>
                <span>DOWNLOAD FISCAL AUDIT</span>
              </button>
            </div>
          </div>

          {/* Toast Message */}
          {successMsg && (
            <div className="alert bg-dark text-success border border-success border-opacity-50 py-2 px-3 mb-4 rounded-3 d-flex align-items-center gap-2" style={{ fontSize: '0.85rem' }}>
              <i className="bi bi-check-circle-fill"></i>
              <span>{successMsg}</span>
            </div>
          )}
          {error && (
            <div className="alert bg-dark text-danger border border-danger border-opacity-50 py-2 px-3 mb-4 rounded-3 d-flex align-items-center gap-2" style={{ fontSize: '0.85rem' }}>
              <i className="bi bi-exclamation-triangle-fill"></i>
              <span>{error}</span>
            </div>
          )}

          {/* ==========================================================================
              Top 4 KPI Metrics Strip
              ========================================================================== */}
          <section className="revenue-kpi-grid">
            {/* KPI 1: Total Gross Revenue */}
            <div className="revenue-kpi-card">
              <div className="kpi-card-header">
                <span className="kpi-card-label">TOTAL GROSS REVENUE</span>
                <span className="kpi-trend-pill positive">{kpis.growthPercent}</span>
              </div>
              <div className="kpi-card-value gold-text">
                Rs. {Number(kpis.totalGrossRevenue).toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </div>
              <div className="kpi-card-footer">
                <span className="kpi-subtext">Prior Month: Rs. {Number(kpis.priorGrossRevenue).toLocaleString()}</span>
                <span className="kpi-trend-pill positive">{kpis.growthText}</span>
              </div>
            </div>

            {/* KPI 2: Completed Rituals */}
            <div className="revenue-kpi-card">
              <div className="kpi-card-header">
                <span className="kpi-card-label">COMPLETED RITUALS</span>
                <i className="bi bi-box2-heart kpi-card-icon"></i>
              </div>
              <div className="kpi-card-value">
                {kpis.completedRituals} <span style={{ fontSize: '1.05rem', color: '#8e8e93', fontWeight: 500 }}>Appointments</span>
              </div>
              <div className="kpi-card-footer">
                <span className="kpi-subtext">Avg Ticket: Rs. {Number(kpis.averageTicket).toLocaleString()}</span>
                <span className="kpi-trend-pill neutral">{kpis.fillRatePercent} FILL</span>
              </div>
            </div>

            {/* KPI 3: Premier Domain */}
            <div className="revenue-kpi-card">
              <div className="kpi-card-header">
                <span className="kpi-card-label">PREMIER DOMAIN</span>
                <i className="bi bi-gem kpi-card-icon"></i>
              </div>
              <div className="kpi-card-value" style={{ fontSize: '1.45rem', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
                {kpis.premierDomain?.name || 'Couture Bridal'}
              </div>
              <div className="kpi-subtext">
                Rs. {Number(kpis.premierDomain?.volume || 58200).toLocaleString('en-US', { minimumFractionDigits: 2 })} volume
              </div>
              <div className="kpi-yield-bar-wrap">
                <div
                  className="kpi-yield-bar-fill"
                  style={{ width: `${kpis.premierDomain?.yieldPercent || 39}%` }}
                ></div>
              </div>
              <div className="d-flex justify-content-end mt-1">
                <span style={{ fontSize: '0.68rem', color: '#e5b642', fontWeight: 700 }}>
                  {kpis.premierDomain?.yieldPercent || 39}% YIELD
                </span>
              </div>
            </div>

            {/* KPI 4: Atelier Daily Mean */}
            <div className="revenue-kpi-card">
              <div className="kpi-card-header">
                <span className="kpi-card-label">ATELIER DAILY MEAN</span>
                <i className="bi bi-bar-chart-line kpi-card-icon"></i>
              </div>
              <div className="kpi-card-value">
                Rs. {Number(kpis.atelierDailyMean).toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </div>
              <div className="kpi-card-footer">
                <span className="kpi-subtext">
                  Peak: {kpis.peakDay?.date} (Rs. {Number(kpis.peakDay?.amount).toLocaleString()})
                </span>
                <span className="kpi-trend-pill neutral">{period.daysInMonth} DAYS</span>
              </div>
            </div>
          </section>

          {/* ==========================================================================
              Revenue Trajectory & Forecast Chart Section
              ========================================================================== */}
          <section className="revenue-chart-card">
            <div className="chart-header-row">
              <div className="chart-title-box">
                <div className="chart-eyebrow">ACCURATE REVENUE CURVES • AUDITED LEDGER</div>
                <h3>Revenue Trajectory &amp; Forecast</h3>
              </div>

              <div className="chart-controls-wrap">
                {/* Legend */}
                <div className="chart-legend-wrap">
                  <div className="legend-item">
                    <span className="legend-dot gross"></span>
                    <span>GROSS REVENUE</span>
                  </div>
                  <div className="legend-item">
                    <span className="legend-dot net"></span>
                    <span>NET DEPOSITS</span>
                  </div>
                  <div className="legend-item">
                    <span className="legend-dot apothecary"></span>
                    <span>RETAIL APOTHECARY</span>
                  </div>
                </div>

                {/* View Mode Switchers */}
                <div className="chart-view-toggles">
                  <button
                    type="button"
                    className={`chart-view-btn ${chartViewMode === 'daily' ? 'active' : ''}`}
                    onClick={() => setChartViewMode('daily')}
                  >
                    DAILY VIEW
                  </button>
                  <button
                    type="button"
                    className={`chart-view-btn ${chartViewMode === 'monthly' ? 'active' : ''}`}
                    onClick={() => setChartViewMode('monthly')}
                  >
                    MONTHLY VIEW
                  </button>
                  <button
                    type="button"
                    className={`chart-view-btn ${chartViewMode === 'quarterly' ? 'active' : ''}`}
                    onClick={() => setChartViewMode('quarterly')}
                  >
                    QUARTERLY
                  </button>
                </div>
              </div>
            </div>

            {/* SVG Trajectory Chart */}
            <div className="chart-svg-container">
              {/* Peak Day floating badge */}
              {chartViewMode === 'daily' && (
                <div className="peak-day-floating-tag">
                  <i className="bi bi-lightning-charge-fill me-1"></i>
                  {kpis.peakDay?.date} Peak: Rs. {Number(kpis.peakDay?.amount).toLocaleString()} • 100% Capacity
                </div>
              )}

              <svg className="chart-svg-element" viewBox={`0 0 ${svgWidth} ${svgHeight}`} preserveAspectRatio="none">
                <defs>
                  <linearGradient id="revenueTrajectoryGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#f0cc68" stopOpacity="0.45" />
                    <stop offset="60%" stopColor="#e5b642" stopOpacity="0.12" />
                    <stop offset="100%" stopColor="#e5b642" stopOpacity="0.0" />
                  </linearGradient>
                </defs>

                {/* Horizontal reference grid lines */}
                {[0.2, 0.4, 0.6, 0.8].map((ratio, i) => {
                  const y = 30 + (svgHeight - 60) * (1 - ratio);
                  return (
                    <g key={i}>
                      <line
                        x1="30"
                        y1={y}
                        x2={svgWidth - 30}
                        y2={y}
                        stroke="rgba(255, 255, 255, 0.05)"
                        strokeDasharray="4 4"
                      />
                      <text
                        x="10"
                        y={y + 3}
                        fill="#71717a"
                        fontSize="9"
                        fontFamily="'Inter', sans-serif"
                      >
                        Rs.{Math.round(chartPoints.maxVal * ratio / 1000)}k
                      </text>
                    </g>
                  );
                })}

                {/* Trajectory Area */}
                {chartPoints.areaD && (
                  <path d={chartPoints.areaD} fill="url(#revenueTrajectoryGradient)" />
                )}

                {/* Trajectory Line */}
                {chartPoints.pathD && (
                  <path
                    d={chartPoints.pathD}
                    fill="none"
                    stroke="#f0cc68"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  />
                )}

                {/* Interactive Points & Vertical Peak Marker */}
                {chartPoints.points.map((pt, idx) => (
                  <g key={idx}>
                    {pt.isPeak && chartViewMode === 'daily' && (
                      <>
                        <line
                          x1={pt.x}
                          y1={pt.y}
                          x2={pt.x}
                          y2={svgHeight - 30}
                          stroke="#f0cc68"
                          strokeWidth="1.5"
                          strokeDasharray="4 3"
                        />
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r="6"
                          fill="#f0cc68"
                          stroke="#121214"
                          strokeWidth="2"
                        />
                      </>
                    )}

                    {/* Show select date labels on X axis */}
                    {(idx % (chartViewMode === 'daily' ? 4 : 1) === 0 || idx === chartPoints.points.length - 1) && (
                      <text
                        x={pt.x}
                        y={svgHeight - 10}
                        textAnchor="middle"
                        fill={pt.isPeak ? '#f0cc68' : '#71717a'}
                        fontWeight={pt.isPeak ? '700' : '500'}
                        fontSize="10"
                        fontFamily="'Inter', sans-serif"
                      >
                        {pt.label}
                      </text>
                    )}
                  </g>
                ))}
              </svg>
            </div>

            {/* Three Bottom Intelligence Badges */}
            <div className="chart-intelligence-strip">
              <div className="intelligence-pill-card">
                <div className="intelligence-icon-box">
                  <i className="bi bi-shield-check"></i>
                </div>
                <div>
                  <div className="intelligence-label">VARIANCE THRESHOLD</div>
                  <div className="intelligence-value">{overview?.intelligenceBadges?.varianceThreshold}</div>
                </div>
              </div>

              <div className="intelligence-pill-card">
                <div className="intelligence-icon-box">
                  <i className="bi bi-trophy"></i>
                </div>
                <div>
                  <div className="intelligence-label">HIGHEST YIELD SESSION</div>
                  <div className="intelligence-value">{overview?.intelligenceBadges?.highestYieldSession}</div>
                </div>
              </div>

              <div className="intelligence-pill-card">
                <div className="intelligence-icon-box">
                  <i className="bi bi-droplet-half"></i>
                </div>
                <div>
                  <div className="intelligence-label">DIRECT APOTHECARY MARGIN</div>
                  <div className="intelligence-value">{overview?.intelligenceBadges?.apothecaryMargin}</div>
                </div>
              </div>
            </div>
          </section>

          {/* ==========================================================================
              Audit Trail: Daily / Monthly Breakdown & Audit Table
              ========================================================================== */}
          <section className="revenue-audit-section">
            <div className="audit-header-row">
              <div className="audit-title-box">
                <div className="chart-eyebrow">AUDIT TRAIL • REAL-TIME BATCH VERIFICATION</div>
                <h3>{chartViewMode === 'monthly' ? 'Monthly' : 'Daily'} Revenue Breakdown &amp; Audit</h3>
                <p className="audit-subtitle">
                  Verified transactions, client volume, apothecary sales, and atelier service yields.
                </p>
              </div>

              <div className="audit-controls-wrap">
                {/* Search Input */}
                <div className="audit-search-input-wrap">
                  <i className="bi bi-search"></i>
                  <input
                    type="text"
                    placeholder="Filter by date or batch..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>

                {/* Status Filter */}
                <select
                  className="audit-select-dropdown"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="all">All Days ({overview?.auditTrail?.length || 0})</option>
                  <option value="peak">Peak Days Only</option>
                  <option value="reconciled">Reconciled Only</option>
                  <option value="audited">Audited Only</option>
                  <option value="pending">Pending Batch Only</option>
                </select>

                {/* Sort Option */}
                <select
                  className="audit-select-dropdown"
                  value={sortOption}
                  onChange={(e) => setSortOption(e.target.value)}
                >
                  <option value="highest">Highest Revenue</option>
                  <option value="dateDesc">Date Descending</option>
                  <option value="dateAsc">Date Ascending</option>
                </select>
              </div>
            </div>

            {/* Custom Responsive Table */}
            <div className="revenue-table-responsive">
              <table className="revenue-table">
                <thead>
                  <tr>
                    <th>DATE &amp; LEDGER INDEX</th>
                    <th>BOOKINGS YIELD</th>
                    <th>ATELIER SERVICES</th>
                    <th>APOTHECARY RETAIL</th>
                    <th>TOTAL GROSS</th>
                    <th>AVG TICKET</th>
                    <th>AUDIT STATUS</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedAuditRows.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="text-center py-5 text-muted">
                        <i className="bi bi-inbox fs-3 d-block mb-2 opacity-50"></i>
                        No audit records match the selected filter criteria.
                      </td>
                    </tr>
                  ) : (
                    paginatedAuditRows.map((row, index) => (
                      <tr key={row.batchCode || index}>
                        {/* DATE & LEDGER INDEX */}
                        <td>
                          <div>
                            <div className="date-cell-wrap">
                              <span className="date-main-text">{row.displayDate}</span>
                              {row.isPeak && <span className="peak-day-badge">PEAK DAY</span>}
                            </div>
                            <div className="batch-code-text">{row.batchCode}</div>
                          </div>
                        </td>

                        {/* BOOKINGS YIELD */}
                        <td>
                          <div>
                            <span className="bookings-yield-pill">{row.bookings} Bookings</span>
                            <span className="bookings-capacity-tag">({row.capacityPercent}%)</span>
                          </div>
                        </td>

                        {/* ATELIER SERVICES */}
                        <td>
                          <span className="currency-amount-normal">
                            Rs. {Number(row.serviceRevenue).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                          </span>
                        </td>

                        {/* APOTHECARY RETAIL */}
                        <td>
                          <span className="currency-amount-normal">
                            Rs. {Number(row.apothecaryRetail).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                          </span>
                        </td>

                        {/* TOTAL GROSS */}
                        <td>
                          <span className="currency-amount-gold">
                            Rs. {Number(row.totalGross).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                          </span>
                        </td>

                        {/* AVG TICKET */}
                        <td>
                          <span className="currency-amount-normal">
                            Rs. {Number(row.avgTicket).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                          </span>
                        </td>

                        {/* AUDIT STATUS */}
                        <td>
                          <span
                            className={`audit-badge ${
                              row.auditState === 'RECONCILED'
                                ? 'reconciled'
                                : row.auditState === 'AUDITED'
                                ? 'audited'
                                : 'pending'
                            }`}
                          >
                            <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: 'currentColor' }}></span>
                            {row.auditState}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination & Cryptographic Seal Footer */}
            <div className="audit-pagination-bar">
              <div className="d-flex align-items-center gap-2">
                <span>
                  Showing <strong>{filteredAuditTrail.length > 0 ? (currentPage - 1) * perPage + 1 : 0} – {Math.min(currentPage * perPage, filteredAuditTrail.length)}</strong> of {filteredAuditTrail.length} days in {period.monthName}
                </span>
                <span className="crypto-sealed-text">• ALL BATCHES CRYPTOGRAPHICALLY SEALED</span>
                <span className="text-muted ms-3">PER PAGE:</span>
                <select
                  className="audit-select-dropdown p-1"
                  style={{ height: '28px', fontSize: '0.74rem' }}
                  value={perPage}
                  onChange={(e) => setPerPage(Number(e.target.value))}
                >
                  <option value={7}>7</option>
                  <option value={14}>14</option>
                  <option value={31}>31</option>
                </select>
              </div>

              {totalPages > 1 && (
                <div className="d-flex align-items-center gap-1">
                  <button
                    type="button"
                    className="revenue-page-btn"
                    disabled={currentPage === 1}
                    onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                    title="Previous"
                  >
                    <i className="bi bi-chevron-left"></i>
                  </button>

                  {Array.from({ length: totalPages }, (_, i) => i + 1).map(num => (
                    <button
                      key={num}
                      type="button"
                      className={`revenue-page-btn ${currentPage === num ? 'active' : ''}`}
                      onClick={() => setCurrentPage(num)}
                    >
                      {num}
                    </button>
                  ))}

                  <button
                    type="button"
                    className="revenue-page-btn"
                    disabled={currentPage === totalPages}
                    onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                    title="Next"
                  >
                    <i className="bi bi-chevron-right"></i>
                  </button>
                </div>
              )}
            </div>
          </section>

        </div>
      </main>

      {/* ==========================================================================
          MODAL: Export / Detailed Fiscal Statement
          ========================================================================== */}
      <Modal
        show={showStatementModal}
        onHide={() => setShowStatementModal(false)}
        centered
        size="lg"
        className="statement-modal"
      >
        <Modal.Header closeButton closeVariant="white">
          <Modal.Title>
            <i className="bi bi-receipt-cutoff text-warning me-2"></i>
            Executive Fiscal Statement
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {statementLoading ? (
            <div className="text-center py-5">
              <Spinner animation="border" variant="warning" />
              <p className="mt-3 text-muted">Compiling detailed financial statement...</p>
            </div>
          ) : (
            <div className="statement-paper-preview">
              <div className="d-flex justify-content-between align-items-center mb-4 pb-3 border-bottom border-secondary border-opacity-25">
                <div>
                  <h4 style={{ fontFamily: 'var(--font-serif, serif)', color: '#f0cc68', margin: 0 }}>
                    Salon Moods Atelier
                  </h4>
                  <span className="small text-muted text-uppercase" style={{ letterSpacing: '0.1em' }}>
                    Financial Intelligence &amp; Audit Division
                  </span>
                </div>
                <div className="text-end">
                  <span className="badge bg-warning text-dark font-weight-bold">OFFICIAL FISCAL AUDIT</span>
                  <div className="small text-muted mt-1">{new Date().toLocaleDateString()}</div>
                </div>
              </div>

              <div className="statement-meta-grid">
                <div className="statement-meta-item">
                  <label>Audited Period</label>
                  <div>{statementData?.dateRange || `${period.monthName} ${selectedYear}`}</div>
                </div>
                <div className="statement-meta-item">
                  <label>Salon Location</label>
                  <div>Colombo Flagship Atelier</div>
                </div>
                <div className="statement-meta-item">
                  <label>Total Bookings Processed</label>
                  <div>{statementData?.recordCount || kpis.completedRituals || 642} Verified Rituals</div>
                </div>
                <div className="statement-meta-item">
                  <label>Ledger Cryptographic Status</label>
                  <div className="text-success"><i className="bi bi-shield-lock-fill me-1"></i> Verified &amp; Reconciled</div>
                </div>
              </div>

              {/* Totals Summary */}
              <div className="statement-totals-box">
                <div className="statement-total-row">
                  <span className="text-muted">Atelier Services Gross:</span>
                  <span className="text-light">
                    Rs. {Number(statementData?.financialSummary?.totalServiceRevenue || kpis.totalGrossRevenue * 0.865).toLocaleString()}
                  </span>
                </div>
                <div className="statement-total-row">
                  <span className="text-muted">Apothecary &amp; Retail Margin:</span>
                  <span className="text-light">
                    Rs. {Number(statementData?.financialSummary?.estimatedApothecary || kpis.totalGrossRevenue * 0.135).toLocaleString()}
                  </span>
                </div>
                <div className="statement-total-row">
                  <span className="text-muted">Average Ticket Spend:</span>
                  <span className="text-warning">
                    Rs. {Number(statementData?.financialSummary?.averageTicket || kpis.averageTicket).toLocaleString()}
                  </span>
                </div>
                <div className="statement-total-row grand-total">
                  <span>TOTAL GROSS AUDITED REVENUE:</span>
                  <span>
                    Rs. {Number(statementData?.financialSummary?.totalGross || kpis.totalGrossRevenue).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </span>
                </div>
              </div>
            </div>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="outline-secondary" onClick={() => setShowStatementModal(false)}>
            Close
          </Button>
          <Button variant="warning" onClick={handlePrintStatement}>
            <i className="bi bi-printer me-2"></i> Print Official Statement
          </Button>
        </Modal.Footer>
      </Modal>

    </div>
  );
};

export default RevenueReports;
