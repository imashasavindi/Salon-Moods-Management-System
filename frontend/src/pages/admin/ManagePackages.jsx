import React, { useState, useEffect, useContext } from 'react';
import { Table, Button, Form, Modal, Alert } from 'react-bootstrap';
import * as catalogService from '../../services/catalogService';
import { AuthContext } from '../../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import AdminLayout from '../../components/admin/AdminLayout';

const ManagePackages = () => {
  const { user } = useContext(AuthContext);
  const navigate = useNavigate();
  const [packages, setPackages] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [currentPackageId, setCurrentPackageId] = useState(null);
  const [packageToDelete, setPackageToDelete] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  
  const initialFormState = {
    name: '',
    description: '',
    price: '',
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
      const data = await catalogService.getAllPackages();
      setPackages(Array.isArray(data) ? data : []);
      setError('');
    } catch (err) {
      console.error('Error fetching bridal packages:', err);
      if (err.response?.status === 401 || err.response?.status === 403) {
        setError('Your admin session has expired. Redirecting to sign in...');
      } else {
        setError(err.response?.data?.message || 'Failed to fetch bridal packages.');
      }
    }
  };

  const handleShow = () => {
    setIsEditing(false);
    setCurrentPackageId(null);
    setFormData(initialFormState);
    setError('');
    setShowModal(true);
  };

  const handleEdit = (pkg) => {
    setIsEditing(true);
    setCurrentPackageId(pkg.id);
    setError('');
    setFormData({
      name: pkg.name || '',
      description: pkg.description || '',
      price: pkg.price || '',
      is_active: pkg.is_active === 1 || pkg.is_active === true
    });
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    try {
      if (isEditing) {
        await catalogService.updatePackage(currentPackageId, formData);
        setSuccess('Bridal package updated and synced with salon services!');
      } else {
        await catalogService.createPackage(formData);
        setSuccess('New bridal package created and published to catalog!');
      }
      setShowModal(false);
      fetchData();
      setTimeout(() => setSuccess(''), 4000);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save package');
    }
  };

  const confirmDelete = (pkg) => {
    setPackageToDelete(pkg);
    setShowDeleteModal(true);
  };

  const handleDelete = async () => {
    if (!packageToDelete) return;
    try {
      await catalogService.deletePackage(packageToDelete.id);
      setShowDeleteModal(false);
      setPackageToDelete(null);
      setSuccess('Bridal package and linked salon service deleted successfully.');
      fetchData();
      setTimeout(() => setSuccess(''), 4000);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete package');
      setShowDeleteModal(false);
    }
  };

  return (
    <AdminLayout
      activeMenu="/admin/packages"
      pageTitle="Atelier Bridal Packages"
      pageEyebrow="SALON MOODS ATELIER • COUTURE"
      pageSubtitle="Curate high-yield bridal collections, styling consultation tiers, and salon packages."
      actionButtons={
        <Button
          type="button"
          onClick={handleShow}
          className="btn-admin-primary-gold border-0"
        >
          <i className="bi bi-plus-lg me-1"></i> Add New Package
        </Button>
      }
    >
      {error && <Alert variant="danger" dismissible onClose={() => setError('')} className="mb-4">{error}</Alert>}
      {success && <Alert variant="success" dismissible onClose={() => setSuccess('')} className="mb-4">{success}</Alert>}

      <div className="admin-card-container">
        <Table hover responsive className="mb-0 align-middle">
          <thead>
            <tr>
              <th>PACKAGE NAME</th>
              <th>DESCRIPTION</th>
              <th>INVESTMENT RATE</th>
              <th>STATUS</th>
              <th>ACTIONS</th>
            </tr>
          </thead>
          <tbody>
            {packages.length === 0 ? (
              <tr>
                <td colSpan="5" className="text-center py-4 text-muted">
                  No bridal packages found. Click &quot;Add New Package&quot; to create one.
                </td>
              </tr>
            ) : (
              packages.map(pkg => (
                <tr key={pkg.id}>
                  <td>
                    <div className="font-weight-bold text-white fs-6">{pkg.name}</div>
                    <span className="badge bg-dark border border-warning text-warning small mt-1" style={{ fontSize: '0.7rem' }}>
                      <i className="bi bi-gem me-1"></i> BRIDAL ATELIER
                    </span>
                  </td>
                  <td className="text-white text-opacity-90" style={{ maxWidth: '380px', color: '#f3f4f6' }}>
                    {pkg.description || 'Full luxury bridal styling & couture suite.'}
                  </td>
                  <td className="text-warning font-weight-bold fs-6">
                    Rs. {Number(pkg.price).toLocaleString()}
                  </td>
                  <td>
                    <span className={`badge ${pkg.is_active ? 'bg-success bg-opacity-25 text-success border border-success border-opacity-50' : 'bg-secondary bg-opacity-25 text-light border border-secondary border-opacity-50'}`}>
                      {pkg.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td>
                    <div className="d-flex gap-2">
                      <Button
                        size="sm"
                        variant="outline-warning"
                        style={{ fontSize: '0.74rem', padding: '4px 10px' }}
                        onClick={() => handleEdit(pkg)}
                        title="Edit package"
                      >
                        <i className="bi bi-pencil-square me-1"></i> Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="outline-danger"
                        style={{ fontSize: '0.74rem', padding: '4px 10px' }}
                        onClick={() => confirmDelete(pkg)}
                        title="Delete package"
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
      <Modal show={showModal} onHide={() => setShowModal(false)} centered className="admin-modal-dark">
        <Modal.Header closeButton closeVariant="white">
          <Modal.Title>{isEditing ? 'Edit Bridal Package' : 'Create New Bridal Package'}</Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleSubmit} className="quick-booking-form">
          <Modal.Body>
            <Form.Group className="mb-3">
              <Form.Label>Package Name *</Form.Label>
              <Form.Control
                type="text"
                required
                placeholder="e.g. Platinum Couture Bridal Suite"
                value={formData.name}
                onChange={e => setFormData({ ...formData, name: e.target.value })}
              />
            </Form.Group>

            <Form.Group className="mb-3">
              <Form.Label>Description</Form.Label>
              <Form.Control
                as="textarea"
                rows={3}
                placeholder="Details of services, makeup rituals, styling assistants, and accessories included..."
                value={formData.description}
                onChange={e => setFormData({ ...formData, description: e.target.value })}
              />
            </Form.Group>

            <Form.Group className="mb-3">
              <Form.Label>Package Price (Rs) *</Form.Label>
              <Form.Control
                type="number"
                step="0.01"
                min="0"
                required
                placeholder="e.g. 175000"
                value={formData.price}
                onChange={e => setFormData({ ...formData, price: e.target.value })}
              />
            </Form.Group>

            <Form.Group className="mt-3">
              <Form.Check
                type="switch"
                id="package-active-switch"
                label="Package Active &amp; Bookable in Salon Catalog"
                checked={formData.is_active}
                onChange={e => setFormData({ ...formData, is_active: e.target.checked })}
              />
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="outline-secondary" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button variant="warning" type="submit" className="btn-admin-primary-gold border-0">
              {isEditing ? 'Save Package' : 'Publish Package'}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal show={showDeleteModal} onHide={() => setShowDeleteModal(false)} centered className="admin-modal-dark">
        <Modal.Header closeButton closeVariant="white">
          <Modal.Title>Delete Bridal Package</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <p className="text-light mb-2">
            Are you sure you want to delete the package{' '}
            <strong className="text-warning">&quot;{packageToDelete?.name}&quot;</strong>?
          </p>
          <p className="text-muted small mb-0">
            This will permanently remove the package and unpublish its linked service from the client catalog.
          </p>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="outline-secondary" onClick={() => setShowDeleteModal(false)}>Cancel</Button>
          <Button variant="danger" onClick={handleDelete}>
            <i className="bi bi-trash3 me-1"></i> Delete Package
          </Button>
        </Modal.Footer>
      </Modal>
    </AdminLayout>
  );
};

export default ManagePackages;
