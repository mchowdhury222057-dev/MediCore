const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const { clientOrigin, nodeEnv } = require('./config/env');
const { notFoundHandler, errorHandler } = require('./middleware/errorMiddleware');

const authRoutes = require('./routes/auth.routes');
const usersRoutes = require('./routes/users.routes');
const patientsRoutes = require('./routes/patients.routes');
const doctorsRoutes = require('./routes/doctors.routes');
const nursesRoutes = require('./routes/nurses.routes');
const departmentsRoutes = require('./routes/departments.routes');
const appointmentsRoutes = require('./routes/appointments.routes');
const medicalRecordsRoutes = require('./routes/medicalRecords.routes');
const prescriptionsRoutes = require('./routes/prescriptions.routes');
const medicinesRoutes = require('./routes/medicines.routes');
const pharmacyRoutes = require('./routes/pharmacy.routes');
const laboratoryRoutes = require('./routes/laboratory.routes');
const wardsRoutes = require('./routes/wards.routes');
const bedsRoutes = require('./routes/beds.routes');
const admissionsRoutes = require('./routes/admissions.routes');
const billingRoutes = require('./routes/billing.routes');
const paymentsRoutes = require('./routes/payments.routes');
const notificationsRoutes = require('./routes/notifications.routes');
const reportsRoutes = require('./routes/reports.routes');
const auditLogsRoutes = require('./routes/auditLogs.routes');

const app = express();

app.use(cors({ origin: clientOrigin === '*' ? true : clientOrigin.split(','), credentials: true }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
if (nodeEnv === 'development') {
  app.use(morgan('dev'));
}

app.get('/api/health', (req, res) => {
  res.json({ success: true, message: 'MediCore API is running', data: { status: 'ok' } });
});

app.use('/api/auth', authRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/patients', patientsRoutes);
app.use('/api/doctors', doctorsRoutes);
app.use('/api/nurses', nursesRoutes);
app.use('/api/departments', departmentsRoutes);
app.use('/api/appointments', appointmentsRoutes);
app.use('/api/medical-records', medicalRecordsRoutes);
app.use('/api/prescriptions', prescriptionsRoutes);
app.use('/api/medicines', medicinesRoutes);
app.use('/api/pharmacy', pharmacyRoutes);
app.use('/api/laboratory', laboratoryRoutes);
app.use('/api/wards', wardsRoutes);
app.use('/api/beds', bedsRoutes);
app.use('/api/admissions', admissionsRoutes);
app.use('/api/invoices', billingRoutes);
app.use('/api/payments', paymentsRoutes);
app.use('/api/notifications', notificationsRoutes);
app.use('/api/reports', reportsRoutes);
app.use('/api/audit-logs', auditLogsRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
