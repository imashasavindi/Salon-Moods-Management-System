# Salon Moods — Salon Appointment Booking & Management System

An academic group project at SLIIT, designed to centralize salon appointment bookings, stylist scheduling, service catalogue, promotional offers and business reporting. The project addresses manual appointment handling, schedule conflicts and limited visibility into operational performance.

## My contribution — Admin Dashboard, Revenue Reporting and Bridal Package Management (EP03)

- Developed an administrative dashboard with booking counts, appointment status, staff activity and booking-value summaries.
- Implemented revenue reporting views, including time-period breakdowns, performance visualizations and report export.
- Developed bridal package creation, editing, activation and price management, with synchronization into the service catalogue.
- Integrated React interfaces with Express API endpoints and MySQL queries.

Other features (customer bookings, stylist scheduling and service/promotions management) represent the team's collaborative work.

## Technology stack

- Frontend: React 18, Vite, Bootstrap, JavaScript, HTML and CSS.
- Backend: Node.js, Express, JSON Web Tokens and bcrypt.
- Database: MySQL, mysql2.

## Run the local demonstration (Windows)

1. Install a supported Node.js version and ensure a local MySQL server is running. The default demo MySQL port is 3307; use the actual port of your local instance.
2. Extract this archive and double-click START-DEMO.bat (or run node portfolio-demo.cjs from the project root).
3. If dependencies are absent, the launcher offers to install them with npm. This requires internet access.
4. Enter the local database username and password when prompted; the password is not written into a project file.
5. The launcher creates a uniquely named salon_moods_portfolio_* database with fictional demonstration accounts, catalogue records and appointments. It never imports original user records or deletes an existing database.
6. Keep the terminal open and navigate to http://localhost:3000/login. Use the temporary demo administrator credentials printed in the terminal. Stop the application with Ctrl+C. The demo database remains on the local server; each launch creates a new one.

Expected interfaces:
- /admin/dashboard
- /admin/reports
- /admin/packages
- /services

Both frontend and backend bind to the local computer. The launcher expects ports 3000 and 5000 to be available. If running the original application separately, stop it before launching the demo.

## Portfolio and privacy notes

- These are academic demonstration interfaces, not audited financial statements. The original report logic mixes appointment-based booking values with synthetic fallback figures and estimated retail/net revenue. Dashboard seat statuses and some other presentation metrics are illustrative. Do not describe generated figures as actual salon revenue.
- Reminder delivery is simulated; online payment processing is outside the project scope.
- This portfolio copy excludes original environment credentials, personal student IDs, local IDE files, dependencies, compiled assets, old account seed records and development-only migration/test scripts. It replaces the fixed temporary client password with a random value and provides a local-only demonstration launcher. The original application logic is otherwise retained.
- The demo launcher and edited source were checked for JavaScript syntax, but a live MySQL/browser integration test was not performed in the preparation environment. This is not a security-audited or production-ready service. Do not use real customer data or publicly deploy the application.
- The project is a group effort. Public redistribution requires the relevant team/client permissions. No claim is made that this is an independently developed system.
