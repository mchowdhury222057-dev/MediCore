const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

const DEMO_PASSWORD = 'Demo@123';
const code = (prefix, n) => `${prefix}-${String(n).padStart(6, '0')}`;

async function hash(pwd) {
  return bcrypt.hash(pwd, 10);
}

async function main() {
  console.log('Seeding MediCore demo data...');

  // ── Departments ─────────────────────────────────────────────
  const departmentNames = [
    { name: 'Cardiology', location: 'Block A, 2nd Floor' },
    { name: 'Neurology', location: 'Block A, 3rd Floor' },
    { name: 'Orthopedics', location: 'Block B, 1st Floor' },
    { name: 'General Medicine', location: 'Block B, Ground Floor' },
    { name: 'Pediatrics', location: 'Block C, 1st Floor' },
    { name: 'Emergency', location: 'Block A, Ground Floor' },
    { name: 'Dermatology', location: 'Block C, 2nd Floor' },
  ];
  const departments = {};
  for (const d of departmentNames) {
    departments[d.name] = await prisma.department.upsert({
      where: { name: d.name },
      update: {},
      create: { name: d.name, location: d.location, description: `${d.name} department` },
    });
  }

  // ── Users + Doctors + Nurses ────────────────────────────────
  const hashedDemo = await hash(DEMO_PASSWORD);

  const superAdmin = await prisma.user.upsert({
    where: { email: 'superadmin@medicore.com' },
    update: {},
    create: { name: 'System Administrator', email: 'superadmin@medicore.com', password: hashedDemo, role: 'SUPER_ADMIN', phone: '01700000001' },
  });

  const admin = await prisma.user.upsert({
    where: { email: 'admin@medicore.com' },
    update: {},
    create: { name: 'Sarah Ahmed', email: 'admin@medicore.com', password: hashedDemo, role: 'ADMIN', phone: '01700000002' },
  });

  const pharmacistUser = await prisma.user.upsert({
    where: { email: 'pharmacist@medicore.com' },
    update: {},
    create: { name: 'Karim Rahman', email: 'pharmacist@medicore.com', password: hashedDemo, role: 'PHARMACIST', phone: '01700000005' },
  });

  const labUser = await prisma.user.upsert({
    where: { email: 'lab@medicore.com' },
    update: {},
    create: { name: 'Fatima Noor', email: 'lab@medicore.com', password: hashedDemo, role: 'LAB_TECHNICIAN', phone: '01700000006' },
  });

  const accountantUser = await prisma.user.upsert({
    where: { email: 'accountant@medicore.com' },
    update: {},
    create: { name: 'Tanvir Islam', email: 'accountant@medicore.com', password: hashedDemo, role: 'ACCOUNTANT', phone: '01700000007' },
  });

  const doctorSeeds = [
    { email: 'doctor@medicore.com', name: 'Imran Chowdhury', firstName: 'Imran', lastName: 'Chowdhury', specialization: 'Cardiologist', department: 'Cardiology', license: 'LIC-CARD-001' },
    { email: 'doctor2@medicore.com', name: 'Nadia Islam', firstName: 'Nadia', lastName: 'Islam', specialization: 'Neurologist', department: 'Neurology', license: 'LIC-NEUR-002' },
    { email: 'doctor3@medicore.com', name: 'Rafiq Hassan', firstName: 'Rafiq', lastName: 'Hassan', specialization: 'Orthopedic Surgeon', department: 'Orthopedics', license: 'LIC-ORTH-003' },
    { email: 'doctor4@medicore.com', name: 'Sabrina Kabir', firstName: 'Sabrina', lastName: 'Kabir', specialization: 'General Physician', department: 'General Medicine', license: 'LIC-GEN-004' },
    { email: 'doctor5@medicore.com', name: 'Farhan Ahmed', firstName: 'Farhan', lastName: 'Ahmed', specialization: 'Pediatrician', department: 'Pediatrics', license: 'LIC-PED-005' },
  ];

  const doctors = [];
  let doctorSeq = 1;
  for (const d of doctorSeeds) {
    const user = await prisma.user.upsert({
      where: { email: d.email },
      update: {},
      create: { name: d.name, email: d.email, password: hashedDemo, role: 'DOCTOR', phone: `017000001${doctorSeq}` },
    });
    const doctor = await prisma.doctor.upsert({
      where: { userId: user.id },
      update: {},
      create: {
        userId: user.id,
        doctorCode: code('DR', doctorSeq),
        firstName: d.firstName,
        lastName: d.lastName,
        specialization: d.specialization,
        email: d.email,
        phone: user.phone,
        departmentId: departments[d.department].id,
        licenseNumber: d.license,
      },
    });
    doctors.push(doctor);
    doctorSeq += 1;
  }

  const nurseUser = await prisma.user.upsert({
    where: { email: 'nurse@medicore.com' },
    update: {},
    create: { name: 'Lubna Yasmin', email: 'nurse@medicore.com', password: hashedDemo, role: 'NURSE', phone: '01700000004' },
  });

  // ── Wards + Beds ────────────────────────────────────────────
  const wardSeeds = [
    { name: 'Ward A - General', wardType: 'GENERAL', floor: '1', capacity: 6 },
    { name: 'Ward B - General', wardType: 'GENERAL', floor: '1', capacity: 6 },
    { name: 'ICU', wardType: 'ICU', floor: '2', capacity: 4 },
    { name: 'Maternity Ward', wardType: 'MATERNITY', floor: '3', capacity: 5 },
  ];
  const wards = {};
  for (const w of wardSeeds) {
    wards[w.name] = await prisma.ward.upsert({ where: { name: w.name }, update: {}, create: w });
  }

  const beds = [];
  for (const wardName of Object.keys(wards)) {
    const ward = wards[wardName];
    for (let i = 1; i <= ward.capacity; i += 1) {
      const bedNumber = `${i}`.padStart(2, '0');
      const bed = await prisma.bed.upsert({
        where: { wardId_bedNumber: { wardId: ward.id, bedNumber } },
        update: {},
        create: { wardId: ward.id, bedNumber },
      });
      beds.push(bed);
    }
  }

  const nurse = await prisma.nurse.upsert({
    where: { userId: nurseUser.id },
    update: {},
    create: {
      userId: nurseUser.id,
      nurseCode: code('NR', 1),
      firstName: 'Lubna',
      lastName: 'Yasmin',
      email: 'nurse@medicore.com',
      phone: nurseUser.phone,
      departmentId: departments['General Medicine'].id,
      wardId: wards['Ward A - General'].id,
    },
  });

  // ── Medicine categories + medicines ─────────────────────────
  const categorySeeds = ['Antibiotics', 'Analgesics', 'Antipyretics', 'Antihistamines', 'Vitamins & Supplements'];
  const categories = {};
  for (const name of categorySeeds) {
    categories[name] = await prisma.medicineCategory.upsert({ where: { name }, update: {}, create: { name } });
  }

  const medicineSeeds = [
    { name: 'Amoxicillin 500mg', generic: 'Amoxicillin', category: 'Antibiotics', manufacturer: 'Square Pharma', price: 5.5, stock: 500, min: 50, expiry: '2027-06-30' },
    { name: 'Azithromycin 250mg', generic: 'Azithromycin', category: 'Antibiotics', manufacturer: 'Beximco', price: 8.0, stock: 8, min: 30, expiry: '2027-01-15' },
    { name: 'Paracetamol 500mg', generic: 'Paracetamol', category: 'Antipyretics', manufacturer: 'Square Pharma', price: 1.2, stock: 1000, min: 100, expiry: '2027-12-31' },
    { name: 'Ibuprofen 400mg', generic: 'Ibuprofen', category: 'Analgesics', manufacturer: 'Incepta', price: 2.5, stock: 300, min: 40, expiry: '2026-11-30' },
    { name: 'Diclofenac Sodium 50mg', generic: 'Diclofenac', category: 'Analgesics', manufacturer: 'ACI', price: 3.0, stock: 15, min: 20, expiry: '2026-08-20' },
    { name: 'Cetirizine 10mg', generic: 'Cetirizine', category: 'Antihistamines', manufacturer: 'Renata', price: 1.8, stock: 400, min: 50, expiry: '2027-03-10' },
    { name: 'Loratadine 10mg', generic: 'Loratadine', category: 'Antihistamines', manufacturer: 'Square Pharma', price: 2.0, stock: 250, min: 40, expiry: '2026-09-01' },
    { name: 'Vitamin C 500mg', generic: 'Ascorbic Acid', category: 'Vitamins & Supplements', manufacturer: 'Square Pharma', price: 3.5, stock: 600, min: 60, expiry: '2027-05-15' },
    { name: 'Vitamin D3 1000IU', generic: 'Cholecalciferol', category: 'Vitamins & Supplements', manufacturer: 'Beximco', price: 4.0, stock: 350, min: 50, expiry: '2027-04-01' },
    { name: 'Omeprazole 20mg', generic: 'Omeprazole', category: 'Analgesics', manufacturer: 'Incepta', price: 2.2, stock: 5, min: 30, expiry: '2025-05-01' },
    { name: 'Ceftriaxone 1g Injection', generic: 'Ceftriaxone', category: 'Antibiotics', manufacturer: 'ACI', price: 15.0, stock: 120, min: 20, expiry: '2027-02-28' },
    { name: 'Metformin 500mg', generic: 'Metformin', category: 'Analgesics', manufacturer: 'Renata', price: 1.5, stock: 450, min: 50, expiry: '2027-07-31' },
  ];

  const medicines = [];
  let medSeq = 1;
  for (const m of medicineSeeds) {
    const medicine = await prisma.medicine.upsert({
      where: { medicineCode: code('MD', medSeq) },
      update: {},
      create: {
        medicineCode: code('MD', medSeq),
        name: m.name,
        genericName: m.generic,
        categoryId: categories[m.category].id,
        manufacturer: m.manufacturer,
        unitPrice: m.price,
        stockQuantity: m.stock,
        minimumStock: m.min,
        expiryDate: new Date(m.expiry),
      },
    });
    medicines.push(medicine);
    medSeq += 1;
  }

  // ── Laboratory tests ─────────────────────────────────────────
  const labTestSeeds = [
    { name: 'Complete Blood Count (CBC)', price: 15, normalRange: 'WBC: 4,000-11,000/uL' },
    { name: 'Fasting Blood Sugar', price: 8, normalRange: '70-100 mg/dL' },
    { name: 'Lipid Profile', price: 20, normalRange: 'LDL < 130 mg/dL' },
    { name: 'Liver Function Test (LFT)', price: 25, normalRange: 'ALT: 7-56 U/L' },
    { name: 'Kidney Function Test (KFT)', price: 25, normalRange: 'Creatinine: 0.6-1.2 mg/dL' },
    { name: 'Urinalysis', price: 10, normalRange: 'No abnormal findings' },
    { name: 'Chest X-Ray', price: 30, normalRange: 'Clear lung fields' },
    { name: 'ECG', price: 18, normalRange: 'Normal sinus rhythm' },
  ];
  const labTests = [];
  let testSeq = 1;
  for (const t of labTestSeeds) {
    const test = await prisma.laboratoryTest.upsert({
      where: { testCode: code('LT', testSeq) },
      update: {},
      create: { testCode: code('LT', testSeq), name: t.name, price: t.price, normalRange: t.normalRange },
    });
    labTests.push(test);
    testSeq += 1;
  }

  // ── Patients ─────────────────────────────────────────────────
  const patientSeeds = [
    { firstName: 'Abdullah', lastName: 'Mahmud', dob: '1990-04-12', gender: 'MALE', blood: 'A_POS', phone: '01811100001' },
    { firstName: 'Rehana', lastName: 'Sultana', dob: '1985-09-23', gender: 'FEMALE', blood: 'B_POS', phone: '01811100002' },
    { firstName: 'Jamal', lastName: 'Uddin', dob: '1978-01-05', gender: 'MALE', blood: 'O_POS', phone: '01811100003' },
    { firstName: 'Nasrin', lastName: 'Akter', dob: '1995-11-30', gender: 'FEMALE', blood: 'AB_POS', phone: '01811100004' },
    { firstName: 'Shakil', lastName: 'Hossain', dob: '2000-07-18', gender: 'MALE', blood: 'A_NEG', phone: '01811100005' },
    { firstName: 'Farzana', lastName: 'Rahman', dob: '1988-03-02', gender: 'FEMALE', blood: 'O_NEG', phone: '01811100006' },
    { firstName: 'Mizanur', lastName: 'Khan', dob: '1972-12-25', gender: 'MALE', blood: 'B_NEG', phone: '01811100007' },
    { firstName: 'Taslima', lastName: 'Begum', dob: '1993-06-14', gender: 'FEMALE', blood: 'A_POS', phone: '01811100008' },
    { firstName: 'Habibur', lastName: 'Rahman', dob: '1965-02-08', gender: 'MALE', blood: 'AB_NEG', phone: '01811100009' },
    { firstName: 'Shirin', lastName: 'Aktar', dob: '2001-10-01', gender: 'FEMALE', blood: 'O_POS', phone: '01811100010' },
    { firstName: 'Kamal', lastName: 'Pasha', dob: '1982-08-19', gender: 'MALE', blood: 'A_POS', phone: '01811100011' },
    { firstName: 'Ruma', lastName: 'Chowdhury', dob: '1998-05-27', gender: 'FEMALE', blood: 'B_POS', phone: '01811100012' },
  ];

  const patients = [];
  let patSeq = 1;
  for (const p of patientSeeds) {
    const patient = await prisma.patient.upsert({
      where: { patientCode: code('PT', patSeq) },
      update: {},
      create: {
        patientCode: code('PT', patSeq),
        firstName: p.firstName,
        lastName: p.lastName,
        dateOfBirth: new Date(p.dob),
        gender: p.gender,
        bloodGroup: p.blood,
        phone: p.phone,
        email: `${p.firstName.toLowerCase()}.${p.lastName.toLowerCase()}@example.com`,
        address: 'Dhaka, Bangladesh',
        emergencyContactName: 'Family Contact',
        emergencyContactPhone: '01899900000',
      },
    });
    patients.push(patient);
    patSeq += 1;
  }

  // ── Appointments + Medical Records + Prescriptions ──────────
  const today = new Date();
  const daysAgo = (n) => {
    const d = new Date(today);
    d.setDate(d.getDate() - n);
    return d;
  };
  const daysAhead = (n) => {
    const d = new Date(today);
    d.setDate(d.getDate() + n);
    return d;
  };

  const appointmentPlan = [
    { patient: 0, doctor: 0, dept: 'Cardiology', date: daysAgo(10), time: '09:00', status: 'COMPLETED', reason: 'Chest pain evaluation' },
    { patient: 1, doctor: 1, dept: 'Neurology', date: daysAgo(7), time: '10:30', status: 'COMPLETED', reason: 'Recurring headaches' },
    { patient: 2, doctor: 2, dept: 'Orthopedics', date: daysAgo(5), time: '11:00', status: 'COMPLETED', reason: 'Knee pain' },
    { patient: 3, doctor: 3, dept: 'General Medicine', date: daysAgo(3), time: '09:30', status: 'COMPLETED', reason: 'Fever and cough' },
    { patient: 4, doctor: 4, dept: 'Pediatrics', date: daysAgo(2), time: '14:00', status: 'COMPLETED', reason: 'Routine checkup' },
    { patient: 5, doctor: 0, dept: 'Cardiology', date: today, time: '09:00', status: 'SCHEDULED', reason: 'Follow-up consultation' },
    { patient: 6, doctor: 1, dept: 'Neurology', date: today, time: '11:00', status: 'CONFIRMED', reason: 'MRI review' },
    { patient: 7, doctor: 3, dept: 'General Medicine', date: today, time: '15:00', status: 'SCHEDULED', reason: 'General consultation' },
    { patient: 8, doctor: 2, dept: 'Orthopedics', date: daysAhead(1), time: '10:00', status: 'SCHEDULED', reason: 'Fracture follow-up' },
    { patient: 9, doctor: 4, dept: 'Pediatrics', date: daysAhead(2), time: '09:00', status: 'SCHEDULED', reason: 'Vaccination' },
    { patient: 10, doctor: 0, dept: 'Cardiology', date: daysAgo(1), time: '16:00', status: 'CANCELLED', reason: 'Routine checkup' },
    { patient: 11, doctor: 1, dept: 'Neurology', date: daysAgo(4), time: '13:00', status: 'NO_SHOW', reason: 'Consultation' },
  ];

  const appointments = [];
  let apSeq = 1;
  for (const plan of appointmentPlan) {
    const appointment = await prisma.appointment.upsert({
      where: { appointmentCode: code('AP', apSeq) },
      update: {},
      create: {
        appointmentCode: code('AP', apSeq),
        patientId: patients[plan.patient].id,
        doctorId: doctors[plan.doctor].id,
        departmentId: departments[plan.dept].id,
        appointmentDate: plan.date,
        appointmentTime: plan.time,
        reason: plan.reason,
        status: plan.status,
      },
    });
    appointments.push(appointment);
    apSeq += 1;
  }

  const recordPlan = [
    { apIndex: 0, diagnosis: 'Stable Angina', symptoms: 'Chest discomfort on exertion', treatment: 'Prescribed medication and lifestyle changes' },
    { apIndex: 1, diagnosis: 'Migraine', symptoms: 'Recurring unilateral headaches', treatment: 'Prescribed pain relief and follow-up in 2 weeks' },
    { apIndex: 2, diagnosis: 'Osteoarthritis', symptoms: 'Joint pain and stiffness', treatment: 'Physiotherapy and anti-inflammatory medication' },
    { apIndex: 3, diagnosis: 'Viral Fever', symptoms: 'Fever, cough, body ache', treatment: 'Rest, hydration, antipyretics' },
    { apIndex: 4, diagnosis: 'Healthy - Routine Checkup', symptoms: 'None reported', treatment: 'Vitamins recommended' },
  ];

  const medicalRecords = [];
  for (const r of recordPlan) {
    const ap = appointments[r.apIndex];
    const record = await prisma.medicalRecord.create({
      data: {
        patientId: ap.patientId,
        doctorId: ap.doctorId,
        appointmentId: ap.id,
        diagnosis: r.diagnosis,
        symptoms: r.symptoms,
        treatment: r.treatment,
        recordDate: ap.appointmentDate,
      },
    });
    medicalRecords.push(record);
  }

  const prescriptionPlan = [
    { recordIndex: 0, items: [{ med: 2, dosage: '500mg', freq: 'Twice daily', duration: '10 days', qty: 20 }] },
    { recordIndex: 1, items: [{ med: 3, dosage: '400mg', freq: 'Once daily', duration: '5 days', qty: 5 }] },
    { recordIndex: 2, items: [{ med: 4, dosage: '50mg', freq: 'Twice daily', duration: '7 days', qty: 14 }] },
    {
      recordIndex: 3,
      items: [
        { med: 2, dosage: '500mg', freq: 'Three times daily', duration: '5 days', qty: 15 },
        { med: 5, dosage: '10mg', freq: 'Once daily', duration: '5 days', qty: 5 },
      ],
    },
    { recordIndex: 4, items: [{ med: 7, dosage: '500mg', freq: 'Once daily', duration: '30 days', qty: 30 }] },
  ];

  let rxSeq = 1;
  for (const rx of prescriptionPlan) {
    const record = medicalRecords[rx.recordIndex];
    await prisma.prescription.upsert({
      where: { prescriptionCode: code('RX', rxSeq) },
      update: {},
      create: {
        prescriptionCode: code('RX', rxSeq),
        patientId: record.patientId,
        doctorId: record.doctorId,
        medicalRecordId: record.id,
        status: 'ACTIVE',
        items: {
          create: rx.items.map((i) => ({
            medicineId: medicines[i.med].id,
            dosage: i.dosage,
            frequency: i.freq,
            duration: i.duration,
            quantity: i.qty,
          })),
        },
      },
    });
    rxSeq += 1;
  }

  // ── Lab results ────────────────────────────────────────────
  const labResultPlan = [
    { patient: 0, doctor: 0, test: 0, status: 'COMPLETED', result: 'WBC 7,200/uL - within normal range' },
    { patient: 1, doctor: 1, test: 5, status: 'COMPLETED', result: 'No abnormal findings' },
    { patient: 3, doctor: 3, test: 1, status: 'REQUESTED' },
    { patient: 4, doctor: 4, test: 6, status: 'IN_PROGRESS' },
    { patient: 2, doctor: 2, test: 7, status: 'REQUESTED' },
  ];
  for (const lr of labResultPlan) {
    await prisma.labResult.create({
      data: {
        patientId: patients[lr.patient].id,
        doctorId: doctors[lr.doctor].id,
        laboratoryTestId: labTests[lr.test].id,
        status: lr.status,
        result: lr.result || null,
        resultDate: lr.status === 'COMPLETED' ? daysAgo(1) : null,
        performedById: lr.status === 'COMPLETED' ? labUser.id : null,
      },
    });
  }

  // ── Admissions (transactional bed occupancy) ────────────────
  const wardABeds = beds.filter((b) => b.wardId === wards['Ward A - General'].id);
  const icuBeds = beds.filter((b) => b.wardId === wards['ICU'].id);

  const activeAdmission = await prisma.admission.create({
    data: {
      admissionCode: code('AD', 1),
      patientId: patients[6].id,
      doctorId: doctors[3].id,
      wardId: wards['Ward A - General'].id,
      bedId: wardABeds[0].id,
      reason: 'Observation for viral fever complications',
      status: 'ADMITTED',
    },
  });
  await prisma.bed.update({ where: { id: wardABeds[0].id }, data: { status: 'OCCUPIED' } });

  await prisma.nursingNote.create({
    data: {
      admissionId: activeAdmission.id,
      patientId: activeAdmission.patientId,
      nurseId: nurse.id,
      bloodPressure: '120/80',
      temperature: '99.1F',
      pulse: '78 bpm',
      respirationRate: '16/min',
      note: 'Patient stable, resting comfortably.',
    },
  });

  const pastAdmission = await prisma.admission.create({
    data: {
      admissionCode: code('AD', 2),
      patientId: patients[8].id,
      doctorId: doctors[2].id,
      wardId: wards['ICU'].id,
      bedId: icuBeds[0].id,
      admissionDate: daysAgo(15),
      dischargeDate: daysAgo(10),
      reason: 'Post-surgery monitoring',
      status: 'DISCHARGED',
    },
  });

  // ── Invoices + Payments ──────────────────────────────────────
  const invoicePlan = [
    {
      patient: 0,
      items: [
        { type: 'CONSULTATION', desc: 'Cardiology consultation', qty: 1, price: 20 },
        { type: 'LAB_TEST', desc: 'Complete Blood Count', qty: 1, price: 15 },
      ],
      discount: 5,
      tax: 0,
      paid: 30,
    },
    {
      patient: 3,
      items: [
        { type: 'CONSULTATION', desc: 'General consultation', qty: 1, price: 15 },
        { type: 'MEDICINE', desc: 'Amoxicillin 500mg x15', qty: 15, price: 5.5 },
      ],
      discount: 0,
      tax: 0,
      paid: null,
    },
    {
      patient: 6,
      items: [
        { type: 'BED', desc: 'Ward A bed charge (per day)', qty: 3, price: 50 },
        { type: 'CONSULTATION', desc: 'Doctor visit', qty: 1, price: 20 },
      ],
      discount: 10,
      tax: 0,
      paid: 100,
    },
  ];

  let invSeq = 1;
  for (const inv of invoicePlan) {
    const items = inv.items.map((i) => ({
      itemType: i.type,
      description: i.desc,
      quantity: i.qty,
      unitPrice: i.price,
      total: Math.round(i.qty * i.price * 100) / 100,
    }));
    const subtotal = Math.round(items.reduce((s, i) => s + i.total, 0) * 100) / 100;
    const total = Math.round((subtotal - inv.discount + inv.tax) * 100) / 100;
    const paidAmount = inv.paid ? Math.min(inv.paid, total) : 0;
    const dueAmount = Math.round((total - paidAmount) * 100) / 100;
    const status = dueAmount <= 0 ? 'PAID' : paidAmount > 0 ? 'PARTIAL' : 'PENDING';

    const invoice = await prisma.invoice.upsert({
      where: { invoiceNumber: code('INV', invSeq) },
      update: {},
      create: {
        invoiceNumber: code('INV', invSeq),
        patientId: patients[inv.patient].id,
        subtotal,
        discount: inv.discount,
        tax: inv.tax,
        total,
        paidAmount,
        dueAmount,
        status,
        items: { create: items },
      },
    });

    if (paidAmount > 0) {
      await prisma.payment.create({
        data: {
          invoiceId: invoice.id,
          amount: paidAmount,
          paymentMethod: 'CASH',
          receivedById: accountantUser.id,
          notes: 'Initial payment recorded at seed time',
        },
      });
    }
    invSeq += 1;
  }

  // ── Notifications ─────────────────────────────────────────────
  await prisma.notification.createMany({
    data: [
      { userId: doctors[0].userId, title: 'New appointment scheduled', message: 'You have a follow-up consultation today at 09:00', type: 'APPOINTMENT' },
      { userId: pharmacistUser.id, title: 'Low stock alert', message: 'Azithromycin 250mg is running low (8 left)', type: 'STOCK' },
      { userId: pharmacistUser.id, title: 'Low stock alert', message: 'Omeprazole 20mg is running low (5 left)', type: 'STOCK' },
      { userId: admin.id, title: 'Patient admitted', message: 'Mizanur Khan admitted to Ward A - General', type: 'ADMISSION' },
      { userId: accountantUser.id, title: 'Payment pending', message: 'Invoice INV-000002 has an outstanding balance', type: 'PAYMENT' },
    ],
  });

  console.log('Seed completed successfully.');
  console.log('Demo login password for all seeded accounts:', DEMO_PASSWORD);
}

main()
  .catch((e) => {
    console.error('Seeding failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
