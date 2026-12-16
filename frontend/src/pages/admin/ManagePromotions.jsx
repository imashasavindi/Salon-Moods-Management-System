import React, { useState, useEffect, useContext } from 'react';
import { Table, Button, Form, Modal, Alert } from 'react-bootstrap';
import * as promotionService from '../../services/promotionService';
import * as catalogService from '../../services/catalogService';
import { AuthContext } from '../../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import AdminLayout from '../../components/admin/AdminLayout';
import LuxuryDatePicker from '../../components/common/LuxuryDatePicker';

const ManagePromotions = () => {
  const { user } = useContext(AuthContext);
  const navigate = useNavigate();
  const [promotions, setPromotions] = useState([]);
  const [categoriesList, setCategoriesList] = useState(['All Services']);
  const [showModal, setShowModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [currentPromoId, setCurrentPromoId] = useState(null);
  const [promoToDelete, setPromoToDelete] = useState(null);
  const [error, setError] = useState('');
  const [modalError, setModalError] = useState('');
  const [success, setSuccess] = useState('');

  const getTodayDateString = () => {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const getFutureDateString = (daysAhead = 30) => {
    const d = new Date();
    d.setDate(d.getDate() + daysAhead);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const formatDateForInput = (dateString) => {
    if (!dateString) return '';
    if (typeof dateString === 'string') {
      const match = dateString.match(/^\d{4}-\d{2}-\d{2}/);
      if (match) return match[0];
    }
    const d = new Date(dateString);
    if (isNaN(d.getTime())) return '';
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const initialFormState = {
    name: '',
    description: '',
    discount_type: 'percentage',
    discount_value: '',
    promo_code: '',
    category: 'All Services',
    badge_text: '',
    image_url: '',
    start_date: '',
    end_date: '',
    is_active: true
  };

  const [formData, setFormData] = useState(initialFormState);

  useEffect(() => {
    if (user?.role !== 'admin' && user?.role !== 'receptionist') {
      navigate('/login');
      return;
    }
    fetchData();
  }, [user]);

  const fetchData = async () => {
    try {
      const [promosData, catsData] = await Promise.all([
        promotionService.getAllPromotions(),
        catalogService.getServiceCategories().catch(() => [])
      ]);
      const promoArray = Array.isArray(promosData) ? promosData : [];
      setPromotions(promoArray);

      // Extract unique categories strictly from configured service_categories table
      const fetchedCats = (Array.isArray(catsData) ? catsData : [])
        .map(c => c.name ? c.name.trim() : '')
        .filter(Boolean);

      // Show ONLY 'All Services' and the categories configured in the system
      const uniqueOptions = Array.from(
        new Set(['All Services', ...fetchedCats])
      );
      setCategoriesList(uniqueOptions);
      setError('');
    } catch (err) {
      console.error('Error fetching promotions:', err);
      if (err.response?.status === 401 || err.response?.status === 403) {
        setError('Your admin session has expired. Redirecting to sign in...');
      } else {
        setError(err.response?.data?.message || 'Failed to fetch promotions. Please check connection.');
      }
    }
  };

  const handleShow = () => {
    setIsEditing(false);
    setCurrentPromoId(null);
    setFormData({
      ...initialFormState,
      category: categoriesList[1] || categoriesList[0] || 'All Services',
      start_date: getTodayDateString(),
      end_date: getFutureDateString(30)
    });
    setModalError('');
    setError('');
    setShowModal(true);
  };

  const handleEdit = (promo) => {
    setIsEditing(true);
    setCurrentPromoId(promo.id);
    setError('');
    setModalError('');
    setFormData({
      name: promo.name || '',
      description: promo.description || '',
      discount_type: promo.discount_type || 'percentage',
      discount_value: promo.discount_value || '',
      promo_code: promo.promo_code || '',
      category: promo.category || 'Hair Rituals',
      badge_text: promo.badge_text || '',
      image_url: promo.image_url || '',
      start_date: formatDateForInput(promo.start_date),
      end_date: formatDateForInput(promo.end_date),
      is_active: promo.is_active === 1 || promo.is_active === true
    });
    setShowModal(true);
  };

  const handleStartDateChange = (valOrEvent) => {
    const val = typeof valOrEvent === 'string' ? valOrEvent : valOrEvent?.target?.value;
    setFormData(prev => {
      const updated = { ...prev, start_date: val };
      if (updated.end_date && val && updated.end_date < val) {
        updated.end_date = val;
      }
      return updated;
    });
    if (modalError) setModalError('');
  };

  const handleEndDateChange = (valOrEvent) => {
    const val = typeof valOrEvent === 'string' ? valOrEvent : valOrEvent?.target?.value;
    setFormData(prev => ({ ...prev, end_date: val }));
    if (modalError) setModalError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setModalError('');
    setSuccess('');

    const todayStr = getTodayDateString();

    if (!formData.start_date) {
      setModalError('Please choose a valid campaign start date.');
      return;
    }

    if (!formData.end_date) {
      setModalError('Please choose a valid campaign end date.');
      return;
    }

    // 1. Validation: Start date cannot be in the past (for new campaigns or when updating to past)
    if (!isEditing && formData.start_date < todayStr) {
      setModalError('Campaign start date cannot be a past date. Please select today or a future date.');
      return;
    }

    // 2. Validation: End date cannot be in the past
    if (formData.end_date < todayStr) {
      setModalError('Campaign end date cannot be a past date. Please select today or a future date.');
      return;
    }

    // 3. Validation: End date cannot be earlier than start date
    if (formData.end_date < formData.start_date) {
      setModalError('Campaign end date cannot be earlier than the campaign start date.');
      return;
    }

    try {
      if (isEditing) {
        await promotionService.updatePromotion(currentPromoId, formData);
        setSuccess('Promotion campaign updated successfully!');
      } else {
        await promotionService.createPromotion(formData);
        setSuccess('New promotional campaign launched successfully!');
      }
      setShowModal(false);
      fetchData();
      setTimeout(() => setSuccess(''), 4000);
    } catch (err) {
      setModalError(err.response?.data?.message || 'Failed to save promotion');
    }
  };

  const confirmDelete = (promo) => {
    setPromoToDelete(promo);
    setShowDeleteModal(true);
  };

  const handleDelete = async () => {
    if (!promoToDelete) return;
    try {
      await promotionService.deletePromotion(promoToDelete.id);
      setShowDeleteModal(false);
      setPromoToDelete(null);
      setSuccess('Promotion campaign deleted successfully.');
      fetchData();
      setTimeout(() => setSuccess(''), 4000);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete promotion');
      setShowDeleteModal(false);
    }
  };

  return (
    <AdminLayout
      activeMenu="/admin/promotions"
      pageTitle="Atelier Promotional Campaigns"
      pageEyebrow="SALON MOODS ATELIER • MARKETING"
      pageSubtitle="Configure and deploy seasonal discounts, couture vouchers, promo codes, and client perks."
      actionButtons={
        <Button
          type="button"
          onClick={handleShow}
          className="btn-admin-primary-gold border-0"
        >
          <i className="bi bi-plus-lg me-1"></i> Add New Promotion
        </Button>
      }
    >
      {error && <Alert variant="danger" dismissible onClose={() => setError('')} className="mb-4">{error}</Alert>}
      {success && <Alert variant="success" dismissible onClose={() => setSuccess('')} className="mb-4">{success}</Alert>}

      <div className="admin-card-container">
        <Table hover responsive className="mb-0 align-middle">
          <thead>
            <tr>
              <th>CAMPAIGN &amp; CODE</th>
              <th>CATEGORY</th>
              <th>DISCOUNT RATE</th>
              <th>VALIDITY WINDOW</th>
              <th>STATUS</th>
              <th>ACTIONS</th>
            </tr>
          </thead>
          <tbody>
            {promotions.length === 0 ? (
              <tr>
                <td colSpan="6" className="text-center py-4 text-muted">
                  No promotional campaigns found. Click &quot;Add New Promotion&quot; to create one.
                </td>
              </tr>
            ) : (
              promotions.map(promo => (
                <tr key={promo.id}>
                  <td>
                    <div className="font-weight-bold text-white fs-6">{promo.name}</div>
                    <div className="d-flex align-items-center gap-2 mt-1">
                      {promo.promo_code ? (
                        <span className="badge bg-dark border border-warning text-warning font-monospace" style={{ fontSize: '0.72rem', letterSpacing: '0.06em' }}>
                          <i className="bi bi-ticket-perforated me-1"></i>
                          {promo.promo_code}
                        </span>
                      ) : (
                        <span className="text-muted small" style={{ fontStyle: 'italic' }}>Auto-applied</span>
                      )}
                      {promo.badge_text && (
                        <span className="text-muted small" style={{ fontSize: '0.75rem' }}>
                          • {promo.badge_text}
                        </span>
                      )}
                    </div>
                  </td>
                  <td>
                    <span className="badge bg-secondary bg-opacity-25 text-light border border-secondary border-opacity-50">
                      {promo.category || 'All Services'}
                    </span>
                  </td>
                  <td className="text-warning font-weight-bold">
                    {promo.discount_type === 'percentage'
                      ? `${promo.discount_value}% OFF`
                      : `Rs. ${Number(promo.discount_value).toLocaleString()} OFF`}
                  </td>
                  <td>
                    <div className="small text-light">
                      {formatDateForInput(promo.start_date)}
                    </div>
                    <div className="small text-muted">
                      to {formatDateForInput(promo.end_date)}
                    </div>
                  </td>
                  <td>
                    <span className={`badge ${promo.is_active ? 'bg-success bg-opacity-25 text-success border border-success border-opacity-50' : 'bg-secondary bg-opacity-25 text-light border border-secondary border-opacity-50'}`}>
                      {promo.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td>
                    <div className="d-flex gap-2">
                      <Button
                        size="sm"
                        variant="outline-warning"
                        style={{ fontSize: '0.74rem', padding: '4px 10px' }}
                        onClick={() => handleEdit(promo)}
                        title="Edit campaign"
                      >
                        <i className="bi bi-pencil-square me-1"></i> Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="outline-danger"
                        style={{ fontSize: '0.74rem', padding: '4px 10px' }}
                        onClick={() => confirmDelete(promo)}
                        title="Delete campaign"
                      >
                        <i className="bi bi-trash3 me-1"></i> Delete
                      </Button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </Table>
      </div>

      {/* Add / Edit Modal */}
      <Modal show={showModal} onHide={() => setShowModal(false)} centered size="lg" className="admin-modal-dark">
        <Modal.Header closeButton closeVariant="white">
          <Modal.Title>{isEditing ? 'Edit Promotional Campaign' : 'Create Atelier Promotion'}</Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleSubmit} className="quick-booking-form">
          <Modal.Body>
            {modalError && (
              <Alert variant="danger" dismissible onClose={() => setModalError('')} className="mb-3 py-2 small">
                <i className="bi bi-exclamation-triangle-fill me-2"></i>
                {modalError}
              </Alert>
            )}
            <div className="row g-3">
              <div className="col-md-8">
                <Form.Group>
                  <Form.Label>Campaign Title *</Form.Label>
                  <Form.Control
                    type="text"
                    required
                    placeholder="e.g. Summer Balayage Radiance"
                    value={formData.name}
                    onChange={e => setFormData({ ...formData, name: e.target.value })}
                  />
                </Form.Group>
              </div>

              <div className="col-md-4">
                <Form.Group>
                  <Form.Label>Voucher Code (Optional)</Form.Label>
                  <Form.Control
                    type="text"
                    placeholder="e.g. SUMMER25"
                    value={formData.promo_code}
                    onChange={e => setFormData({ ...formData, promo_code: e.target.value.toUpperCase() })}
                  />
                </Form.Group>
              </div>

              <div className="col-12">
                <Form.Group>
                  <Form.Label>Campaign Description</Form.Label>
                  <Form.Control
                    as="textarea"
                    rows={2}
                    placeholder="Brief description of the bespoke offer and included services..."
                    value={formData.description}
                    onChange={e => setFormData({ ...formData, description: e.target.value })}
                  />
                </Form.Group>
              </div>

              <div className="col-md-4">
                <Form.Group>
                  <Form.Label>Assigned Category</Form.Label>
                  <Form.Select
                    value={formData.category}
                    onChange={e => setFormData({ ...formData, category: e.target.value })}
                  >
                    {categoriesList.map(cat => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                    {formData.category && !categoriesList.includes(formData.category) && (
                      <option value={formData.category}>{formData.category}</option>
                    )}
                  </Form.Select>
                </Form.Group>
              </div>

              <div className="col-md-4">
                <Form.Group>
                  <Form.Label>Discount Type *</Form.Label>
                  <Form.Select
                    value={formData.discount_type}
                    onChange={e => setFormData({ ...formData, discount_type: e.target.value })}
                  >
                    <option value="percentage">Percentage (%)</option>
                    <option value="fixed">Fixed Deduction (Rs)</option>
                  </Form.Select>
                </Form.Group>
              </div>

              <div className="col-md-4">
                <Form.Group>
                  <Form.Label>Discount Value *</Form.Label>
                  <Form.Control
                    type="number"
                    step="0.01"
                    min="1"
                    required
                    placeholder={formData.discount_type === 'percentage' ? 'e.g. 20' : 'e.g. 2500'}
                    value={formData.discount_value}
                    onChange={e => setFormData({ ...formData, discount_value: e.target.value })}
                  />
                </Form.Group>
              </div>

              <div className="col-md-6">
                <Form.Group>
                  <Form.Label>Campaign Start Date *</Form.Label>
                  <LuxuryDatePicker
                    value={formData.start_date}
                    onChange={handleStartDateChange}
                    min={isEditing && formData.start_date && formData.start_date < getTodayDateString() ? formData.start_date : getTodayDateString()}
                    placeholder="Select Start Date"
                    required
                  />
                  <Form.Text className="text-muted" style={{ fontSize: '0.74rem' }}>
                    Past dates cannot be selected
                  </Form.Text>
                </Form.Group>
              </div>

              <div className="col-md-6">
                <Form.Group>
                  <Form.Label>Campaign End Date *</Form.Label>
                  <LuxuryDatePicker
                    value={formData.end_date}
                    onChange={handleEndDateChange}
                    min={
                      isEditing && formData.end_date && formData.end_date < getTodayDateString()
                        ? formData.end_date
                        : (formData.start_date && formData.start_date > getTodayDateString() ? formData.start_date : getTodayDateString())
                    }
                    placeholder="Select End Date"
                    required
                  />
                  <Form.Text className="text-muted" style={{ fontSize: '0.74rem' }}>
                    Must be on or after start date and not in the past
                  </Form.Text>
                </Form.Group>
              </div>

              <div className="col-md-6">
                <Form.Group>
                  <Form.Label>Badge Callout Text (Optional)</Form.Label>
                  <Form.Control
                    type="text"
                    placeholder="e.g. 25% Exclusive Savings"
                    value={formData.badge_text}
                    onChange={e => setFormData({ ...formData, badge_text: e.target.value })}
                  />
                </Form.Group>
              </div>

              <div className="col-md-6">
                <Form.Group>
                  <Form.Label>Visual Artwork URL (Optional)</Form.Label>
                  <Form.Control
                    type="url"
                    placeholder="https://images.unsplash.com/..."
                    value={formData.image_url}
                    onChange={e => setFormData({ ...formData, image_url: e.target.value })}
                  />
                </Form.Group>
              </div>

              <div className="col-12 mt-3">
                <Form.Check
                  type="switch"
                  id="promo-active-switch"
                  label="Campaign Active on Floor &amp; Online Booking"
                  checked={formData.is_active}
                  onChange={e => setFormData({ ...formData, is_active: e.target.checked })}
                />
              </div>
            </div>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="outline-secondary" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button variant="warning" type="submit" className="btn-admin-primary-gold border-0">
              {isEditing ? 'Save Changes' : 'Launch Campaign'}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal show={showDeleteModal} onHide={() => setShowDeleteModal(false)} centered className="admin-modal-dark">
        <Modal.Header closeButton closeVariant="white">
          <Modal.Title>Delete Promotional Campaign</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <p className="text-light mb-2">
            Are you sure you want to permanently delete the campaign{' '}
            <strong className="text-warning">&quot;{promoToDelete?.name}&quot;</strong>?
          </p>
          <p className="text-muted small mb-0">
            This action cannot be undone. Any active voucher codes associated with this campaign will cease to function immediately.
          </p>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="outline-secondary" onClick={() => setShowDeleteModal(false)}>Cancel</Button>
          <Button variant="danger" onClick={handleDelete}>
            <i className="bi bi-trash3 me-1"></i> Delete Campaign
          </Button>
        </Modal.Footer>
      </Modal>
    </AdminLayout>
  );
};

export default ManagePromotions;
