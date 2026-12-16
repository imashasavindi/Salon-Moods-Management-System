# API Documentation

Base URL: `http://localhost:5000/api`

## Authentication (`/auth`)

*   `POST /auth/register`: Register a new customer.
    *   Body: `{ name, email, password, phone }`
*   `POST /auth/login`: Authenticate and receive a JWT.
    *   Body: `{ email, password }`

## Catalog (`/services`, `/promotions`, `/bridal-packages`)

*   `GET /services`: Get all active services.
*   `GET /services/categories`: Get service categories.
*   `POST /services`: Create a service (Admin).
*   `PUT /services/:id`: Update a service (Admin).
*   `GET /promotions/active`: Get active promotions.
*   `GET /promotions`: Get all promotions (Admin).
*   `POST /promotions`: Create promotion (Admin).
*   `PUT /promotions/:id`: Update promotion (Admin).
*   `GET /bridal-packages/active`: Get active packages.
*   `GET /bridal-packages`: Get all packages (Admin).
*   `POST /bridal-packages`: Create package (Admin).
*   `PUT /bridal-packages/:id`: Update package (Admin).

## Staff Management (`/staff`)

*   `GET /staff/stylists/public`: Get active stylists for booking.
*   `GET /staff`: Get all staff (Admin).
*   `POST /staff`: Create staff member (Admin).
*   `PUT /staff/:id`: Update staff member (Admin).
*   `GET /staff/:id/working-hours`: Get 7-day schedule (Admin).
*   `PUT /staff/:id/working-hours`: Update 7-day schedule (Admin).

## Appointments (`/appointments`)

*   `GET /appointments/availability`: Calculate available slots.
    *   Query: `?stylist_id=X&date=YYYY-MM-DD&service_id=Y`
*   `POST /appointments`: Book an appointment (Customer).
    *   Body: `{ stylist_id, service_id, appointment_date, start_time }`
*   `GET /appointments/my-appointments`: Get logged-in user's bookings.
*   `PATCH /appointments/:id/cancel`: Cancel an appointment.

## Dashboard (`/dashboard`)

*   `GET /dashboard/admin`: Get KPIs and upcoming bookings (Admin).
*   `GET /dashboard/stylist/schedule`: Get logged-in stylist's schedule.
*   `PATCH /dashboard/appointments/:id/complete`: Mark appointment done (Admin/Stylist).
