import React, { useState, useEffect, useContext, useMemo } from 'react';
import { Container, Table, Button, Form, Modal, Alert, Row, Col, Badge, InputGroup, Card } from 'react-bootstrap';
import { Link, useNavigate } from 'react-router-dom';
import api from '../../services/api';
import { AuthContext } from '../../context/AuthContext';
import { getServiceAesthetics } from '../../utils/serviceAesthetics';
import AdminLayout from '../../components/admin/AdminLayout';

const IMAGE_PRESETS = [
  { label: 'Precision Haircut', url: 'https://images.unsplash.com/photo-1560869713-7d0a29430803?auto=format&fit=crop&w=1200&q=85', tag: 'SIGNATURE' },
  { label: 'Balayage & Color', url: 'https://images.unsplash.com/photo-1607779097040-26e80aa78e66?auto=format&fit=crop&w=1200&q=85', tag: 'BALAYAGE ART' },
  { label: 'Botanical Scalp Therapy', url: 'https://images.unsplash.com/photo-1527799820374-dcf8d9d4a388?auto=format&fit=crop&w=1200&q=85', tag: 'WELLNESS' },
  { label: 'Bridal Atelier', url: 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=1200&q=85', tag: 'BRIDAL VIP' },
  { label: 'Glow Facial & Spa', url: 'https://images.unsplash.com/photo-1570172619644-dfd03ed5d881?auto=format&fit=crop&w=1200&q=85', tag: 'LUXURY SPA' },
  { label: 'Silk Keratin Therapy', url: 'https://images.unsplash.com/photo-1580618672591-eb180b1a973f?auto=format&fit=crop&w=1200&q=85', tag: 'DEEP THERAPY' }
];

const ManageServices = () => {
  const { user } = useContext(AuthContext);
  const navigate = useNavigate();

  const [services, setServices] = useState([]);
  const [categories, setCategories] = useState([]);
  
  // Modals
  const [showServiceModal, setShowServiceModal] = useState(false);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [isEditingService, setIsEditingService] = useState(false);
  const [currentServiceId, setCurrentServiceId] = useState(null);

  // Category inline & edit states
  const [showInlineCategory, setShowInlineCategory] = useState(false);
  const [inlineCatName, setInlineCatName] = useState('');
  const [inlineCatDesc, setInlineCatDesc] = useState('');
  const [inlineCatLoading, setInlineCatLoading] = useState(false);

  const [categoryFormData, setCategoryFormData] = useState({ name: '', description: '' });
  const [editingCategory, setEditingCategory] = useState(null);
  const [categoryError, setCategoryError] = useState('');
  const [categorySuccess, setCategorySuccess] = useState('');

  // General feedback
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [filterQuery, setFilterQuery] = useState('');

  // Service form data
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    category_id: '',
    price: '',
    duration_minutes: '60',
    image_url: '',
    tag: '',
    perk: '',
    is_active: true
  });

  useEffect(() => {
    if (user && user.role !== 'admin' && user.role !== 'receptionist') {
      navigate('/');
      return;
    }
    fetchData();
  }, [user]);

  const fetchData = async () => {
    try {
      setLoading(true);
      setError('');
      const [servicesRes, categoriesRes] = await Promise.all([
        api.get('/services?all=true'),
        api.get('/services/categories')
      ]);
      setServices(servicesRes.data || []);
      setCategories(categoriesRes.data || []);
    } catch (err) {
      console.error('Error fetching services:', err);
      setError('Failed to fetch services data from server.');
    } finally {
      setLoading(false);
    }
  };

  // --- SERVICE MODAL HANDLERS ---
  const handleShowAdd = () => {
    setIsEditingService(false);
    setCurrentServiceId(null);
    setShowInlineCategory(false);
    setInlineCatName('');
    setInlineCatDesc('');
    setFormData({
      name: '',
      description: '',
      category_id: categories[0]?.id ? categories[0].id.toString() : '',
      price: '',
      duration_minutes: '60',
      image_url: '',
      tag: 'SIGNATURE',
      perk: 'Includes consultation, hair wash & luxury finish',
      is_active: true
    });
    setError('');
    setShowServiceModal(true);
  };

  const handleShowEdit = (service) => {
    setIsEditingService(true);
    setCurrentServiceId(service.id);
    setShowInlineCategory(false);
    setFormData({
      name: service.name || '',
      description: service.description || '',
      category_id: service.category_id ? service.category_id.toString() : '',
      price: service.price || '',
      duration_minutes: service.duration_minutes ? service.duration_minutes.toString() : '60',
      image_url: service.image_url || '',
      tag: service.tag || '',
      perk: service.perk || '',
      is_active: Boolean(service.is_active)
    });
    setError('');
    setShowServiceModal(true);
  };

  const handleSubmitService = async (e) => {
    e.preventDefault();
    try {
      setError('');
      setLoading(true);

      const payload = {
        name: formData.name.trim(),
        category_id: formData.category_id ? parseInt(formData.category_id, 10) : null,
        description: formData.description.trim(),
        price: parseFloat(formData.price),
        duration_minutes: parseInt(formData.duration_minutes, 10),
        image_url: formData.image_url.trim() || null,
        tag: formData.tag.trim() || null,
        perk: formData.perk.trim() || null,
        is_active: formData.is_active
      };

      if (isEditingService) {
        await api.put(`/services/${currentServiceId}`, payload);
        setSuccess(`Service "${payload.name}" updated successfully!`);
      } else {
        await api.post('/services', payload);
        setSuccess(`Service "${payload.name}" created successfully!`);
      }

      setShowServiceModal(false);
      fetchData(); // Refresh list
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save service.');
    } finally {
      setLoading(false);
    }
  };

  const handleToggleStatus = async (service) => {
    try {
      const updatedStatus = !service.is_active;
      await api.put(`/services/${service.id}`, {
        ...service,
        is_active: updatedStatus
      });
      setSuccess(`Service "${service.name}" is now ${updatedStatus ? 'Active' : 'Inactive'}.`);
      fetchData();
    } catch (err) {
      setError('Failed to update service status.');
    }
  };

  const handleDeleteService = async (service) => {
    if (!window.confirm(`Are you sure you want to delete or deactivate "${service.name}"?`)) {
      return;
    }
    try {
      const res = await api.delete(`/services/${service.id}`);
      setSuccess(res.data?.message || `Service "${service.name}" removed.`);
      fetchData();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete service.');
    }
  };

  // --- CATEGORY HANDLERS ---
  const handleOpenCategoryModal = () => {
    setEditingCategory(null);
    setCategoryFormData({ name: '', description: '' });
    setCategoryError('');
    setCategorySuccess('');
    setShowCategoryModal(true);
  };

  const handleSaveCategory = async (e) => {
    e.preventDefault();
    if (!categoryFormData.name.trim()) return;

    try {
      setCategoryError('');
      setCategorySuccess('');

      if (editingCategory) {
        await api.put(`/services/categories/${editingCategory.id}`, categoryFormData);
        setCategorySuccess(`Category "${categoryFormData.name}" updated successfully!`);
        setEditingCategory(null);
      } else {
        const res = await api.post('/services/categories', categoryFormData);
        setCategorySuccess(`Category "${res.data.name}" created successfully!`);
      }

      setCategoryFormData({ name: '', description: '' });
      // Refresh categories
      const catRes = await api.get('/services/categories');
      setCategories(catRes.data || []);
      // Also refresh services so category names update
      const servRes = await api.get('/services?all=true');
      setServices(servRes.data || []);
    } catch (err) {
      setCategoryError(err.response?.data?.message || 'Failed to save category.');
    }
  };

  const handleStartEditCategory = (cat) => {
    setEditingCategory(cat);
    setCategoryFormData({ name: cat.name, description: cat.description || '' });
    setCategoryError('');
    setCategorySuccess('');
  };

  const handleDeleteCategory = async (cat) => {
    if (!window.confirm(`Are you sure you want to delete the category "${cat.name}"?`)) {
      return;
    }
    try {
      setCategoryError('');
      await api.delete(`/services/categories/${cat.id}`);
      setCategorySuccess(`Category "${cat.name}" deleted successfully.`);
      const catRes = await api.get('/services/categories');
      setCategories(catRes.data || []);
    } catch (err) {
      setCategoryError(err.response?.data?.message || 'Failed to delete category.');
    }
  };

  // Quick inline category creation inside the Service modal
  const handleCreateInlineCategory = async () => {
    if (!inlineCatName.trim()) return;
    try {
      setInlineCatLoading(true);
      setError('');
      const res = await api.post('/services/categories', {
        name: inlineCatName.trim(),
        description: inlineCatDesc.trim()
      });

      // Refresh categories list
      const catRes = await api.get('/services/categories');
      setCategories(catRes.data || []);

      // Auto-select the newly created category in the service form
      setFormData(prev => ({ ...prev, category_id: res.data.id.toString() }));

      // Reset inline form
      setInlineCatName('');
      setInlineCatDesc('');
      setShowInlineCategory(false);
      setSuccess(`New category "${res.data.name}" created and selected!`);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create category.');
    } finally {
      setInlineCatLoading(false);
    }
  };

  const selectedCategoryName = useMemo(() => {
    const found = categories.find(c => c.id.toString() === formData.category_id?.toString());
    return found ? found.name : 'Salon Service';
  }, [categories, formData.category_id]);

  // Live preview aesthetics
  const previewAesthetics = useMemo(() => {
    return getServiceAesthetics({
      name: formData.name,
      category_name: selectedCategoryName,
      image_url: formData.image_url,
      tag: formData.tag,
      perk: formData.perk
    });
  }, [formData, selectedCategoryName]);

  // Filtered list for table
  const filteredServices = useMemo(() => {
    if (!filterQuery.trim()) return services;
    const q = filterQuery.toLowerCase();
    return services.filter(s =>
      (s.name || '').toLowerCase().includes(q) ||
      (s.category_name || '').toLowerCase().includes(q) ||
      (s.description || '').toLowerCase().includes(q)
    );
  }, [services, filterQuery]);

  return (
    <AdminLayout
      activeMenu="/admin/services"
      pageTitle="Atelier Services Catalog"
      pageEyebrow="SALON MOODS ATELIER • COUTURE SERVICES"
      pageSubtitle="Create, configure services & custom categories shown on the customer luxury catalog."
      actionButtons={
        <div className="d-flex flex-wrap gap-2">
          <Link to="/services" target="_blank" className="btn btn-outline-light d-flex align-items-center gap-1" style={{ fontSize: '0.8rem', padding: '6px 14px' }}>
            <i className="bi bi-eye"></i> Customer View
          </Link>
          <Button variant="outline-warning" onClick={handleOpenCategoryModal} className="d-flex align-items-center gap-1" style={{ fontSize: '0.8rem', padding: '6px 14px' }}>
            <i className="bi bi-folder-plus"></i> Categories ({categories.length})
          </Button>
          <Button className="btn-admin-primary-gold border-0 d-flex align-items-center gap-1" onClick={handleShowAdd}>
            <i className="bi bi-plus-lg"></i> Add New Service
          </Button>
        </div>
      }
    >
      {error && <Alert variant="danger" dismissible onClose={() => setError('')} className="mb-4">{error}</Alert>}
      {success && <Alert variant="success" dismissible onClose={() => setSuccess('')} className="mb-4">{success}</Alert>}

      {/* Filter and stats row */}
      <div className="admin-card-container p-3 mb-4 d-flex flex-wrap justify-content-between align-items-center gap-3">
        <div style={{ maxWidth: '360px', width: '100%' }}>
          <InputGroup size="sm">
            <InputGroup.Text style={{ background: '#252321', borderColor: 'rgba(255,255,255,0.1)', color: '#c5a880' }}>
              <i className="bi bi-search"></i>
            </InputGroup.Text>
            <Form.Control
              placeholder="Search services by name or category..."
              value={filterQuery}
              onChange={e => setFilterQuery(e.target.value)}
              style={{ background: '#201e1c', borderColor: 'rgba(255,255,255,0.1)', color: '#fff' }}
            />
            {filterQuery && (
              <Button variant="outline-secondary" onClick={() => setFilterQuery('')}>✕</Button>
            )}
          </InputGroup>
        </div>
        <div className="text-muted small d-flex flex-wrap gap-3">
          <span>Categories: <strong className="text-light">{categories.length}</strong></span>
          <span>Total Services: <strong className="text-light">{services.length}</strong></span>
          <span>Active: <strong className="text-success">{services.filter(s => s.is_active).length}</strong></span>
          <span>Inactive: <strong className="text-danger">{services.filter(s => !s.is_active).length}</strong></span>
        </div>
      </div>

      {/* Services Table */}
      <div className="admin-card-container mb-4">
        <Table hover responsive className="align-middle mb-0">
          <thead>
            <tr>
              <th style={{ width: '70px' }}>PREVIEW</th>
              <th>SERVICE NAME</th>
              <th>CATEGORY</th>
              <th>PRICE (RS)</th>
              <th>DURATION</th>
              <th>STATUS</th>
              <th className="text-end">ACTIONS</th>
            </tr>
          </thead>
          <tbody>
            {filteredServices.length > 0 ? (
              filteredServices.map(service => {
                const aesthetics = getServiceAesthetics(service);
                return (
                  <tr key={service.id}>
                    <td>
                      <img
                        src={aesthetics.image}
                        alt={service.name}
                        style={{ width: '56px', height: '42px', objectFit: 'cover', borderRadius: '4px' }}
                      />
                    </td>
                    <td>
                      <div className="fw-bold text-white">{service.name}</div>
                      <div className="text-white text-opacity-80 small text-truncate" style={{ maxWidth: '280px', color: '#e4e4e7' }}>
                        {service.description || 'No description provided'}
                      </div>
                      {aesthetics.tag && (
                        <span className="badge bg-secondary bg-opacity-25 text-warning border border-warning border-opacity-25 mt-1" style={{ fontSize: '0.65rem' }}>
                          {aesthetics.tag}
                        </span>
                      )}
                    </td>
                    <td>
                      <span className="badge bg-secondary bg-opacity-25 text-light border border-secondary border-opacity-50">
                        {service.category_name || 'Uncategorized'}
                      </span>
                    </td>
                    <td className="fw-bold text-warning">
                      Rs. {Number(service.price).toLocaleString()}
                    </td>
                    <td>
                      <span className="small text-white text-opacity-80" style={{ color: '#e4e4e7' }}>
                        <i className="bi bi-clock me-1 text-gold"></i>{service.duration_minutes} mins
                      </span>
                    </td>
                    <td>
                      <Button
                        size="sm"
                        variant={service.is_active ? 'outline-success' : 'outline-danger'}
                        className="rounded-pill py-0 px-2"
                        style={{ fontSize: '0.75rem' }}
                        onClick={() => handleToggleStatus(service)}
                        title="Click to toggle status"
                      >
                        {service.is_active ? 'Active' : 'Inactive'}
                      </Button>
                    </td>
                    <td className="text-end">
                      <Button
                        size="sm"
                        variant="outline-warning"
                        className="me-2"
                        style={{ fontSize: '0.74rem', padding: '4px 10px' }}
                        onClick={() => handleShowEdit(service)}
                      >
                        <i className="bi bi-pencil me-1"></i>Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="outline-danger"
                        style={{ fontSize: '0.74rem', padding: '4px 10px' }}
                        onClick={() => handleDeleteService(service)}
                      >
                        <i className="bi bi-trash"></i>
                      </Button>
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan="7" className="text-center py-4 text-muted">
                  No services found matching your criteria.
                </td>
              </tr>
            )}
          </tbody>
        </Table>
      </div>

      {/* ============================================================ */}
      {/* 1. ADD / EDIT SERVICE MODAL                                   */}
      {/* ============================================================ */}
      <Modal show={showServiceModal} onHide={() => setShowServiceModal(false)} size="lg" backdrop="static">
        <Modal.Header closeButton>
          <Modal.Title style={{ fontFamily: 'var(--font-serif)' }}>
            {isEditingService ? `Edit Service: ${formData.name}` : 'Create New Salon Service'}
          </Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleSubmitService}>
          <Modal.Body className="p-4">
            <Row className="g-4">
              {/* Form Input Columns */}
              <Col md={7}>
                <h6 className="fw-bold mb-3 text-uppercase small text-muted" style={{ letterSpacing: '0.08em' }}>
                  1. Essential Information
                </h6>

                <Form.Group className="mb-3">
                  <Form.Label className="small fw-semibold">Service Name *</Form.Label>
                  <Form.Control
                    type="text"
                    required
                    placeholder="e.g. Haute Coiffure & Precision Cut"
                    value={formData.name}
                    onChange={e => setFormData({ ...formData, name: e.target.value })}
                  />
                </Form.Group>

                {/* Category Selection + Quick Category Creator */}
                <div className="mb-3">
                  <div className="d-flex justify-content-between align-items-center mb-1">
                    <Form.Label className="small fw-semibold mb-0">Category *</Form.Label>
                    <Button
                      variant="link"
                      className="p-0 text-decoration-none small text-primary"
                      onClick={() => setShowInlineCategory(!showInlineCategory)}
                    >
                      {showInlineCategory ? '✕ Cancel' : '+ Create New Category'}
                    </Button>
                  </div>

                  {/* Inline quick-create category box */}
                  {showInlineCategory ? (
                    <Card className="p-3 mb-2 bg-light border-primary border-opacity-50">
                      <h6 className="small fw-bold text-primary mb-2">Create New Category</h6>
                      <Form.Group className="mb-2">
                        <Form.Control
                          size="sm"
                          type="text"
                          placeholder="Category Name (e.g. Facial & Skin Care, Nail Art)"
                          value={inlineCatName}
                          onChange={e => setInlineCatName(e.target.value)}
                        />
                      </Form.Group>
                      <Form.Group className="mb-2">
                        <Form.Control
                          size="sm"
                          type="text"
                          placeholder="Optional Description"
                          value={inlineCatDesc}
                          onChange={e => setInlineCatDesc(e.target.value)}
                        />
                      </Form.Group>
                      <div className="d-flex justify-content-end gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => setShowInlineCategory(false)}
                          disabled={inlineCatLoading}
                        >
                          Cancel
                        </Button>
                        <Button
                          size="sm"
                          variant="primary"
                          disabled={!inlineCatName.trim() || inlineCatLoading}
                          onClick={handleCreateInlineCategory}
                        >
                          {inlineCatLoading ? 'Creating...' : 'Create & Select'}
                        </Button>
                      </div>
                    </Card>
                  ) : (
                    <Form.Select
                      required
                      value={formData.category_id}
                      onChange={e => setFormData({ ...formData, category_id: e.target.value })}
                    >
                      <option value="">Select Category</option>
                      {categories.map(cat => (
                        <option key={cat.id} value={cat.id}>{cat.name}</option>
                      ))}
                    </Form.Select>
                  )}
                </div>

                <Row className="g-2 mb-3">
                  <Col sm={6}>
                    <Form.Label className="small fw-semibold">Price (Rs) *</Form.Label>
                    <Form.Control
                      type="number"
                      required
                      min="0"
                      step="50"
                      placeholder="e.g. 3500"
                      value={formData.price}
                      onChange={e => setFormData({ ...formData, price: e.target.value })}
                    />
                  </Col>
                  <Col sm={6}>
                    <Form.Label className="small fw-semibold">Duration (Minutes) *</Form.Label>
                    <Form.Select
                      value={formData.duration_minutes}
                      onChange={e => setFormData({ ...formData, duration_minutes: e.target.value })}
                    >
                      <option value="15">15 Minutes (Express)</option>
                      <option value="30">30 Minutes (Quick Trim)</option>
                      <option value="45">45 Minutes (Standard Wash & Cut)</option>
                      <option value="60">60 Minutes (Full Style & Blowout)</option>
                      <option value="75">75 Minutes (Spa Facial Ritual)</option>
                      <option value="90">90 Minutes (Color / Highlights)</option>
                      <option value="120">120 Minutes (Full Head Transformation)</option>
                      <option value="180">180 Minutes (Keratin / Bridal)</option>
                      <option value="240">240 Minutes (VIP Atelier Full Ritual)</option>
                    </Form.Select>
                  </Col>
                </Row>

                <Form.Group className="mb-3">
                  <Form.Label className="small fw-semibold">Description</Form.Label>
                  <Form.Control
                    as="textarea"
                    rows={3}
                    placeholder="Describe the treatment ritual, technique, and experience..."
                    value={formData.description}
                    onChange={e => setFormData({ ...formData, description: e.target.value })}
                  />
                </Form.Group>

                <hr className="my-4" />

                <h6 className="fw-bold mb-3 text-uppercase small text-muted" style={{ letterSpacing: '0.08em' }}>
                  2. Luxury Catalog Aesthetics
                </h6>

                <Form.Group className="mb-3">
                  <Form.Label className="small fw-semibold">Image URL (Optional)</Form.Label>
                  <Form.Control
                    type="url"
                    placeholder="https://... or select a preset below"
                    value={formData.image_url}
                    onChange={e => setFormData({ ...formData, image_url: e.target.value })}
                  />
                  <div className="d-flex flex-wrap gap-1 mt-2">
                    {IMAGE_PRESETS.map((preset, idx) => (
                      <Button
                        key={idx}
                        variant="outline-secondary"
                        size="sm"
                        style={{ fontSize: '0.68rem', padding: '2px 8px' }}
                        onClick={() => setFormData({
                          ...formData,
                          image_url: preset.url,
                          tag: formData.tag || preset.tag
                        })}
                      >
                        + {preset.label}
                      </Button>
                    ))}
                  </div>
                </Form.Group>

                <Row className="g-2 mb-3">
                  <Col sm={6}>
                    <Form.Label className="small fw-semibold">Highlight Tag / Badge</Form.Label>
                    <Form.Control
                      type="text"
                      placeholder="e.g. SIGNATURE, MOST POPULAR"
                      value={formData.tag}
                      onChange={e => setFormData({ ...formData, tag: e.target.value })}
                    />
                  </Col>
                  <Col sm={6}>
                    <Form.Label className="small fw-semibold">Ritual Perk / Inclusions</Form.Label>
                    <Form.Control
                      type="text"
                      placeholder="e.g. Includes sensory wash & finish"
                      value={formData.perk}
                      onChange={e => setFormData({ ...formData, perk: e.target.value })}
                    />
                  </Col>
                </Row>

                <Form.Group className="mb-3">
                  <Form.Check
                    type="switch"
                    id="service-active-switch"
                    label="Active & Visible to Customers"
                    checked={formData.is_active}
                    onChange={e => setFormData({ ...formData, is_active: e.target.checked })}
                  />
                  <Form.Text className="text-muted">
                    If unchecked, this service will be hidden from the customer catalog.
                  </Form.Text>
                </Form.Group>
              </Col>

              {/* Live Customer Preview Column */}
              <Col md={5}>
                <h6 className="fw-bold mb-3 text-uppercase small text-muted text-center" style={{ letterSpacing: '0.08em' }}>
                  Live Customer Preview
                </h6>
                <div
                  className="rounded p-2 text-start"
                  style={{
                    backgroundColor: '#0c0c0e',
                    border: '1px solid rgba(212, 175, 55, 0.3)',
                    boxShadow: '0 8px 24px rgba(0,0,0,0.6)'
                  }}
                >
                  {/* Card Visual Header */}
                  <div
                    style={{
                      position: 'relative',
                      width: '100%',
                      aspectRatio: '16 / 9',
                      overflow: 'hidden',
                      borderRadius: '8px',
                      backgroundColor: '#1c1c22'
                    }}
                  >
                    <img
                      src={previewAesthetics.image}
                      alt="Preview"
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                    <div
                      style={{
                        position: 'absolute',
                        inset: 0,
                        background: 'linear-gradient(to top, rgba(12,12,14,0.9) 0%, rgba(0,0,0,0.2) 60%, rgba(0,0,0,0.4) 100%)'
                      }}
                    />
                    {/* Duration badge */}
                    <div
                      style={{
                        position: 'absolute',
                        top: '10px',
                        left: '10px',
                        backgroundColor: 'rgba(0,0,0,0.7)',
                        border: '1px solid rgba(255,255,255,0.2)',
                        color: '#fff',
                        fontSize: '0.65rem',
                        fontWeight: '600',
                        padding: '3px 8px',
                        borderRadius: '20px'
                      }}
                    >
                      <i className="bi bi-clock me-1 text-warning"></i>
                      {formData.duration_minutes || '60'} MIN
                    </div>
                    {/* Tag badge */}
                    <div
                      style={{
                        position: 'absolute',
                        top: '10px',
                        right: '10px',
                        backgroundColor: 'rgba(0,0,0,0.7)',
                        border: '1px solid rgba(212, 175, 55, 0.4)',
                        color: '#eed278',
                        fontSize: '0.65rem',
                        fontWeight: '700',
                        padding: '3px 10px',
                        borderRadius: '20px'
                      }}
                    >
                      {formData.tag || previewAesthetics.tag}
                    </div>
                  </div>

                  {/* Card Details Area */}
                  <div className="p-3">
                    <div className="d-flex justify-content-between align-items-baseline mb-1">
                      <h5
                        style={{
                          fontFamily: 'var(--font-serif)',
                          color: '#f8f6f0',
                          fontSize: '1.15rem',
                          margin: 0
                        }}
                      >
                        {formData.name || 'Service Name'}
                      </h5>
                      <span
                        style={{
                          color: '#e5be4e',
                          fontWeight: '700',
                          fontSize: '1.05rem',
                          whiteSpace: 'nowrap'
                        }}
                      >
                        Rs. {formData.price ? Number(formData.price).toLocaleString() : '0'}
                      </span>
                    </div>

                    <p
                      style={{
                        color: '#9c9ca8',
                        fontSize: '0.78rem',
                        lineHeight: '1.45',
                        margin: '6px 0 12px',
                        minHeight: '34px'
                      }}
                    >
                      {formData.description || 'Treatment description will appear here on the customer view...'}
                    </p>

                    <div
                      className="d-flex justify-content-between align-items-center pt-2"
                      style={{ borderTop: '1px solid rgba(255,255,255,0.08)' }}
                    >
                      <div
                        style={{
                          color: '#838392',
                          fontSize: '0.72rem',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '4px',
                          maxWidth: '65%'
                        }}
                      >
                        <i className="bi bi-stars text-warning"></i>
                        <span className="text-truncate">
                          {formData.perk || previewAesthetics.perk}
                        </span>
                      </div>
                      <span
                        style={{
                          background: 'linear-gradient(135deg, #e5be4e 0%, #caa034 100%)',
                          color: '#000',
                          fontWeight: '700',
                          fontSize: '0.68rem',
                          padding: '4px 14px',
                          borderRadius: '4px',
                          textTransform: 'uppercase'
                        }}
                      >
                        BOOK
                      </span>
                    </div>
                  </div>
                </div>
                <div className="text-center mt-2 text-muted" style={{ fontSize: '0.72rem' }}>
                  <i className="bi bi-info-circle me-1"></i>
                  Customer view on <code>/services</code>
                </div>
              </Col>
            </Row>
          </Modal.Body>
          <Modal.Footer className="bg-light">
            <Button variant="secondary" onClick={() => setShowServiceModal(false)} disabled={loading}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" disabled={loading}>
              {loading ? 'Saving Service...' : (isEditingService ? 'Save Changes' : 'Create & Publish Service')}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* ============================================================ */}
      {/* 2. DEDICATED MANAGE CATEGORIES MODAL                         */}
      {/* ============================================================ */}
      <Modal show={showCategoryModal} onHide={() => setShowCategoryModal(false)} size="lg">
        <Modal.Header closeButton>
          <Modal.Title style={{ fontFamily: 'var(--font-serif)' }}>
            Manage Service Categories
          </Modal.Title>
        </Modal.Header>
        <Modal.Body className="p-4">
          {categoryError && <Alert variant="danger" dismissible onClose={() => setCategoryError('')}>{categoryError}</Alert>}
          {categorySuccess && <Alert variant="success" dismissible onClose={() => setCategorySuccess('')}>{categorySuccess}</Alert>}

          {/* Create or Edit Category Form */}
          <Card className="p-3 mb-4 bg-light border">
            <h6 className="fw-bold mb-3 small text-uppercase" style={{ letterSpacing: '0.06em' }}>
              {editingCategory ? `Edit Category: "${editingCategory.name}"` : '+ Add New Category'}
            </h6>
            <Form onSubmit={handleSaveCategory}>
              <Row className="g-2 align-items-end">
                <Col md={5}>
                  <Form.Label className="small fw-semibold">Category Name *</Form.Label>
                  <Form.Control
                    type="text"
                    required
                    placeholder="e.g. Facial & Skin Care, Nail Lounge"
                    value={categoryFormData.name}
                    onChange={e => setCategoryFormData({ ...categoryFormData, name: e.target.value })}
                  />
                </Col>
                <Col md={5}>
                  <Form.Label className="small fw-semibold">Description</Form.Label>
                  <Form.Control
                    type="text"
                    placeholder="Brief overview of treatments in this category..."
                    value={categoryFormData.description}
                    onChange={e => setCategoryFormData({ ...categoryFormData, description: e.target.value })}
                  />
                </Col>
                <Col md={2}>
                  <div className="d-flex gap-1">
                    <Button variant="primary" type="submit" className="w-100">
                      {editingCategory ? 'Update' : 'Add'}
                    </Button>
                    {editingCategory && (
                      <Button
                        variant="secondary"
                        onClick={() => {
                          setEditingCategory(null);
                          setCategoryFormData({ name: '', description: '' });
                        }}
                      >
                        ✕
                      </Button>
                    )}
                  </div>
                </Col>
              </Row>
            </Form>
          </Card>

          {/* Existing Categories Table */}
          <h6 className="fw-bold mb-2 small text-uppercase text-muted" style={{ letterSpacing: '0.06em' }}>
            Existing Categories ({categories.length})
          </h6>
          <div className="table-responsive border rounded">
            <Table hover className="align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th>Category Name</th>
                  <th>Description</th>
                  <th style={{ width: '120px' }}>Services Count</th>
                  <th className="text-end" style={{ width: '140px' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {categories.length > 0 ? (
                  categories.map(cat => (
                    <tr key={cat.id} className={editingCategory?.id === cat.id ? 'table-primary' : ''}>
                      <td className="fw-bold">{cat.name}</td>
                      <td className="small text-muted">{cat.description || '—'}</td>
                      <td>
                        <Badge bg="secondary" className="px-2 py-1">
                          {cat.service_count || 0} services
                        </Badge>
                      </td>
                      <td className="text-end">
                        <Button
                          size="sm"
                          variant="outline-primary"
                          className="me-1 py-0 px-2"
                          style={{ fontSize: '0.75rem' }}
                          onClick={() => handleStartEditCategory(cat)}
                        >
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          variant="outline-danger"
                          className="py-0 px-2"
                          style={{ fontSize: '0.75rem' }}
                          disabled={cat.service_count > 0}
                          title={cat.service_count > 0 ? 'Cannot delete category with services assigned' : 'Delete category'}
                          onClick={() => handleDeleteCategory(cat)}
                        >
                          Delete
                        </Button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="4" className="text-center py-3 text-muted">
                      No categories found. Add your first category above.
                    </td>
                  </tr>
                )}
              </tbody>
            </Table>
          </div>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowCategoryModal(false)}>
            Close
          </Button>
        </Modal.Footer>
      </Modal>

    </AdminLayout>
  );
};

export default ManageServices;
