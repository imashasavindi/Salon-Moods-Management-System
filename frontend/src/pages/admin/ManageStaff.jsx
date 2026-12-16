import React, { useState, useEffect, useContext } from 'react';
import { Table, Button, Form, Modal, Alert } from 'react-bootstrap';
import * as staffService from '../../services/staffService';
import * as catalogService from '../../services/catalogService';
import { resetStaffPassword } from '../../services/staffService';
import { AuthContext } from '../../context/AuthContext';
import { useNavigate, Link } from 'react-router-dom';
import AdminLayout from '../../components/admin/AdminLayout';

const ManageStaff = () => {
  const { user } = useContext(AuthContext);
  const navigate = useNavigate();
  const [staffList, setStaffList] = useState([]);
  const [categories, setCategories] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showResetPwModal, setShowResetPwModal] = useState(false);
  const [resetPwStaff, setResetPwStaff] = useState(null);
  const [resetPwValue, setResetPwValue] = useState('');
  const [resetPwLoading, setResetPwLoading] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [currentStaffId, setCurrentStaffId] = useState(null);
  const [staffToDelete, setStaffToDelete] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const initialFormState = {
    name: '',
    email: '',
    password: '',
    phone: '',
    role: 'stylist',
    category_id: '',
    specialization: '',
    status: 'active'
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
      const [staffData, catsData] = await Promise.all([
        staffService.getAllStaff(),
        catalogService.getServiceCategories().catch(() => [])
      ]);
      setStaffList(Array.isArray(staffData) ? staffData : []);
      setCategories(Array.isArray(catsData) ? catsData : []);
      setError('');
    } catch (err) {
      console.error('Error fetching staff list:', err);
      if (err.response?.status === 401 || err.response?.status === 403) {
        setError('Your admin session has expired. Redirecting to sign in...');
      } else {
        setError(err.response?.data?.message || 'Failed to fetch staff list. Please verify server connection.');
      }
    }
  };

  const handleShow = () => {
    setIsEditing(false);
    setCurrentStaffId(null);
    setFormData(initialFormState);
    setError('');
    setShowModal(true);
  };

  const handleEdit = (staff) => {
    setIsEditing(true);
    setCurrentStaffId(staff.id);
    setError('');
    setFormData({
      name: staff.name || '',
      email: staff.email || '',
      password: '',
      phone: staff.phone || '',
      role: staff.role || 'stylist',
      category_id: staff.category_id ? staff.category_id.toString() : '',
      specialization: staff.specialization || '',
      status: staff.status || 'active'
    });
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    try {
      if (isEditing) {
        const updatePayload = {
          name: formData.name,
          phone: formData.phone,
          role: formData.role,
          category_id: formData.category_id || null,
          specialization: formData.specialization,
          status: formData.status
        };
        if (formData.password && formData.password.trim()) {
          updatePayload.password = formData.password.trim();
        }
        await staffService.updateStaff(currentStaffId, updatePayload);
        setSuccess('Staff member updated successfully!');
      } else {
        await staffService.createStaff({
          ...formData,
          category_id: formData.category_id || null
        });
        setSuccess('New staff member added and standard schedule generated!');
      }
      setShowModal(false);
      fetchData();
      setTimeout(() => setSuccess(''), 4000);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save staff member');
    }
  };

  const confirmDelete = (staff) => {
    setStaffToDelete(staff);
    setShowDeleteModal(true);
  };

  const handleDelete = async () => {
    if (!staffToDelete) return;
    try {
      const res = await staffService.deleteStaff(staffToDelete.id);
      setShowDeleteModal(false);
      setStaffToDelete(null);
      setSuccess(res?.message || 'Staff member removed successfully.');
      fetchData();
      setTimeout(() => setSuccess(''), 5000);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete staff member');
      setShowDeleteModal(false);
    }
  };

  const handleResetPassword = (staff) => {
    setResetPwStaff(staff);
    setResetPwValue('');
    setError('');
    setShowResetPwModal(true);
  };

  const handleResetPwSubmit = async (e) => {
    e.preventDefault();
    if (!resetPwValue || resetPwValue.trim().length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    try {
      setResetPwLoading(true);
      setError('');
      await resetStaffPassword(resetPwStaff.id, resetPwValue.trim());
      setShowResetPwModal(false);
      setSuccess(`Password for "${resetPwStaff.name}" has been reset. They can now login with the new password.`);
      setTimeout(() => setSuccess(''), 5000);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to reset password.');
    } finally {
      setResetPwLoading(false);
    }
  };

  return (
    <AdminLayout
      activeMenu="/admin/staff"
      pageTitle="Atelier Artisans &amp; Staff"
      pageEyebrow="SALON MOODS ATELIER • HUMAN TALENT"
      pageSubtitle="Manage master artisans, coiffure stylists, concierge receptionists, and schedules."
      actionButtons={
        <div className="d-flex gap-2 align-items-center flex-wrap">
          <Link
            to="/admin/staff/schedules"
            className="btn btn-outline-secondary"
            style={{ fontSize: '0.85rem' }}
          >
            <i className="bi bi-calendar-week me-1"></i> Staff Schedules
          </Link>
          <Link
            to="/admin/staff/workload"
            className="btn btn-outline-secondary"
            style={{ fontSize: '0.85rem' }}
          >
            <i className="bi bi-bar-chart-steps me-1"></i> Staff Workload
          </Link>
          <Button
            type="button"
            onClick={handleShow}
            className="btn-admin-primary-gold border-0"
          >
            <i className="bi bi-person-plus-fill me-1"></i> Add New Artisan / Staff
          </Button>
        </div>
      }
    >
      {error && <Alert variant="danger" dismissible onClose={() => setError('')} className="mb-4">{error}</Alert>}
      {success && <Alert variant="success" dismissible onClose={() => setSuccess('')} className="mb-4">{success}</Alert>}

      <div className="admin-card-container">
        <Table hover responsive className="mb-0 align-middle">
          <thead>
            <tr>
              <th>ARTISAN / NAME</th>
              <th>PORTAL ROLE</th>
              <th>ASSIGNED CATEGORY</th>
              <th>HAUTE SPECIALIZATION</th>
              <th>CONTACT PHONE</th>
              <th>FLOOR STATUS</th>
              <th>ACTIONS</th>
            </tr>
          </thead>
          <tbody>
            {staffList.length === 0 ? (
              <tr>
                <td colSpan="7" className="text-center py-4 text-muted">
                  No staff members registered. Click &quot;Add New Artisan / Staff&quot; to register someone.
                </td>
              </tr>
            ) : (
              staffList.map(staff => (
                <tr key={staff.id}>
                  <td>
                    <div className="d-flex align-items-center gap-2">
                      <div
                        style={{
                          width: '34px',
                          height: '34px',
                          borderRadius: '8px',
                          background: '#202028',
                          border: '1px solid rgba(229,182,66,0.3)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: '#f0cc68',
                          fontSize: '0.8rem',
                          fontWeight: 700
                        }}
                      >
                        {staff.name.substring(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <div className="font-weight-bold text-white fs-6">{staff.name}</div>
                        <div className="text-muted small" style={{ fontSize: '0.75rem' }}>{staff.email}</div>
                      </div>
                    </div>
                  </td>
                  <td className="text-capitalize text-muted">{staff.role}</td>
                  <td>
                    {staff.category_name ? (
                      <span className="badge bg-dark border border-warning text-warning" style={{ fontSize: '0.75rem', letterSpacing: '0.04em' }}>
                        {staff.category_name}
                      </span>
                    ) : (
                      <span className="text-muted small" style={{ fontStyle: 'italic' }}>
                        General / All
                      </span>
                    )}
                  </td>
                  <td className="text-warning">{staff.specialization || 'Master Coiffeur'}</td>
                  <td className="text-light">{staff.phone || '-'}</td>
                  <td>
                    <span className={`badge ${staff.status === 'active' ? 'bg-success bg-opacity-25 text-success border border-success border-opacity-50' : 'bg-secondary bg-opacity-25 text-light border border-secondary border-opacity-50'}`}>
                      {staff.status}
                    </span>
                  </td>
                  <td>
                    <div className="d-flex gap-2 flex-wrap">
                      <Button
                        size="sm"
                        variant="outline-warning"
                        style={{ fontSize: '0.74rem', padding: '4px 10px' }}
                        onClick={() => handleEdit(staff)}
                        title="Edit profile"
                      >
                        <i className="bi bi-pencil-square me-1"></i> Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="outline-secondary"
                        style={{ fontSize: '0.74rem', padding: '4px 10px' }}
                        as={Link}
                        to={`/admin/staff/${staff.id}/hours`}
                        title="Configure working hours"
                      >
                        <i className="bi bi-clock-history me-1"></i> Hours
                      </Button>
                      <Button
                        size="sm"
                        variant="outline-info"
                        style={{ fontSize: '0.74rem', padding: '4px 10px' }}
                        onClick={() => handleResetPassword(staff)}
                        title="Reset login password"
                      >
                        <i className="bi bi-key me-1"></i> Password
                      </Button>
                      <Button
                        size="sm"
                        variant="outline-danger"
                        style={{ fontSize: '0.74rem', padding: '4px 10px' }}
                        onClick={() => confirmDelete(staff)}
                        title="Delete or deactivate staff"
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

      {/* Add / Edit Staff Modal */}
      <Modal show={showModal} onHide={() => setShowModal(false)} centered size="lg" className="admin-modal-dark">
        <Modal.Header closeButton closeVariant="white">
          <Modal.Title>{isEditing ? 'Edit Artisan Profile' : 'Register New Artisan / Staff'}</Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleSubmit} className="quick-booking-form">
          <Modal.Body>
            <div className="row g-3">
              <div className="col-md-6">
                <Form.Group>
                  <Form.Label>Full Name *</Form.Label>
                  <Form.Control
                    type="text"
                    required
                    placeholder="e.g. Master Hiroshi Tanaka"
                    value={formData.name}
                    onChange={e => setFormData({ ...formData, name: e.target.value })}
                  />
                </Form.Group>
              </div>

              <div className="col-md-6">
                <Form.Group>
                  <Form.Label>Private Atelier Email *</Form.Label>
                  <Form.Control
                    type="email"
                    required
                    disabled={isEditing}
                    placeholder="e.g. stylist@salonmoods.com"
                    value={formData.email}
                    onChange={e => setFormData({ ...formData, email: e.target.value })}
                  />
                  {isEditing && (
                    <Form.Text className="text-muted small">Email login cannot be changed after creation.</Form.Text>
                  )}
                </Form.Group>
              </div>

              <div className="col-md-6">
                <Form.Group>
                  <Form.Label>{isEditing ? 'Reset Password (Leave blank to keep current)' : 'Initial Password *'}</Form.Label>
                  <Form.Control
                    type="password"
                    required={!isEditing}
                    placeholder={isEditing ? 'Enter new password only if changing' : '••••••••'}
                    value={formData.password}
                    onChange={e => setFormData({ ...formData, password: e.target.value })}
                  />
                </Form.Group>
              </div>

              <div className="col-md-6">
                <Form.Group>
                  <Form.Label>Contact Line</Form.Label>
                  <Form.Control
                    type="text"
                    placeholder="e.g. 077 123 4567"
                    value={formData.phone}
                    onChange={e => setFormData({ ...formData, phone: e.target.value })}
                  />
                </Form.Group>
              </div>

              <div className="col-md-6">
                <Form.Group>
                  <Form.Label>Atelier Role *</Form.Label>
                  <Form.Select
                    required
                    value={formData.role}
                    onChange={e => setFormData({ ...formData, role: e.target.value })}
                  >
                    <option value="stylist">Stylist / Master Artisan</option>
                    <option value="receptionist">Concierge Receptionist</option>
                  </Form.Select>
                </Form.Group>
              </div>

              <div className="col-md-6">
                <Form.Group>
                  <Form.Label>Floor Status *</Form.Label>
                  <Form.Select
                    required
                    value={formData.status}
                    onChange={e => setFormData({ ...formData, status: e.target.value })}
                  >
                    <option value="active">Active (Bookable)</option>
                    <option value="inactive">Inactive (Off Floor / Leave)</option>
                  </Form.Select>
                </Form.Group>
              </div>

              {formData.role === 'stylist' && (
                <>
                  <div className="col-md-6">
                    <Form.Group>
                      <Form.Label>Assigned Service Category</Form.Label>
                      <Form.Select
                        value={formData.category_id}
                        onChange={e => {
                          const selectedId = e.target.value;
                          const cat = categories.find(c => c.id.toString() === selectedId);
                          setFormData(prev => ({
                            ...prev,
                            category_id: selectedId,
                            specialization: prev.specialization || (cat ? cat.name : '')
                          }));
                        }}
                      >
                        <option value="">-- General / All Categories --</option>
                        {categories.map(cat => (
                          <option key={cat.id} value={cat.id}>
                            {cat.name}
                          </option>
                        ))}
                      </Form.Select>
                      <Form.Text className="text-muted small">
                        Matches this stylist when customers browse this category.
                      </Form.Text>
                    </Form.Group>
                  </div>

                  <div className="col-md-6">
                    <Form.Group>
                      <Form.Label>Haute Specialization / Title</Form.Label>
                      <Form.Control
                        type="text"
                        placeholder="e.g. Master Bridal Couturier &amp; Veil Artist"
                        value={formData.specialization}
                        onChange={e => setFormData({ ...formData, specialization: e.target.value })}
                      />
                    </Form.Group>
                  </div>
                </>
              )}
            </div>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="outline-secondary" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button variant="warning" type="submit" className="btn-admin-primary-gold border-0">
              {isEditing ? 'Save Changes' : 'Register Artisan'}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* Reset Password Modal */}
      <Modal show={showResetPwModal} onHide={() => setShowResetPwModal(false)} centered className="admin-modal-dark">
        <Modal.Header closeButton closeVariant="white">
          <Modal.Title>
            <i className="bi bi-key me-2 text-info"></i>
            Reset Password — {resetPwStaff?.name}
          </Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleResetPwSubmit}>
          <Modal.Body>
            {error && <Alert variant="danger" className="mb-3 py-2" dismissible onClose={() => setError('')}>{error}</Alert>}
            <p className="text-muted small mb-3">
              Set a new login password for <strong className="text-warning">{resetPwStaff?.name}</strong>
              {' '}({resetPwStaff?.email}). They will need to use this password to sign in.
            </p>
            <Form.Group>
              <Form.Label>New Password <span className="text-danger">*</span></Form.Label>
              <Form.Control
                type="password"
                required
                minLength={6}
                placeholder="Minimum 6 characters"
                value={resetPwValue}
                onChange={e => setResetPwValue(e.target.value)}
                autoFocus
              />
              <Form.Text className="text-muted">Minimum 6 characters. Share this securely with the staff member.</Form.Text>
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="outline-secondary" onClick={() => setShowResetPwModal(false)}>Cancel</Button>
            <Button variant="info" type="submit" disabled={resetPwLoading} className="border-0">
              {resetPwLoading ? 'Resetting...' : <><i className="bi bi-key me-1"></i> Reset Password</>}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal show={showDeleteModal} onHide={() => setShowDeleteModal(false)} centered className="admin-modal-dark">
        <Modal.Header closeButton closeVariant="white">
          <Modal.Title>Delete Staff Member</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <p className="text-light mb-2">
            Are you sure you want to remove <strong className="text-warning">&quot;{staffToDelete?.name}&quot;</strong>?
          </p>
          <p className="text-muted small mb-0">
            If this staff member has historical client appointments, their profile will safely transition to <strong>Inactive</strong> to preserve accounting records without breaking appointment logs.
          </p>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="outline-secondary" onClick={() => setShowDeleteModal(false)}>Cancel</Button>
          <Button variant="danger" onClick={handleDelete}>
            <i className="bi bi-trash3 me-1"></i> Proceed With Deletion
          </Button>
        </Modal.Footer>
      </Modal>
    </AdminLayout>
  );
};

export default ManageStaff;
