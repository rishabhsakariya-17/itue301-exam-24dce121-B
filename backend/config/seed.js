const bcrypt = require('bcrypt');
const Doctor = require('../models/Doctor');
const User = require('../models/User');

const SEED_DOCTORS = [
  {
    name: 'Dr. Meera Shah',
    specialization: 'General Physician',
    consultationFee: 500,
    isAvailable: true
  },
  {
    name: 'Dr. Rohan Desai',
    specialization: 'Cardiologist',
    consultationFee: 800,
    isAvailable: true
  },
  {
    name: 'Dr. Priya Patel',
    specialization: 'Pediatrician',
    consultationFee: 450,
    isAvailable: true
  },
  {
    name: 'Dr. Kavita Nair',
    specialization: 'Dermatologist',
    consultationFee: 600,
    isAvailable: false
  }
];

async function seedDatabase() {
  const doctorCount = await Doctor.countDocuments();
  if (doctorCount === 0) {
    await Doctor.insertMany(SEED_DOCTORS);
    console.log(`Seeded ${SEED_DOCTORS.length} doctors (including 1 unavailable doctor).`);
  }

  const demoDoctorEmail = 'doctor@medislot.com';
  const existingDoctorUser = await User.findOne({ email: demoDoctorEmail });
  if (!existingDoctorUser) {
    const hashedPassword = await bcrypt.hash('Doctor@123', 10);
    await User.create({
      name: 'Dr. Meera Shah',
      email: demoDoctorEmail,
      phone: '9876501234',
      password: hashedPassword,
      role: 'doctor'
    });
    console.log('Seeded default doctor account (doctor@medislot.com).');
  }
}

module.exports = seedDatabase;
module.exports.SEED_DOCTORS = SEED_DOCTORS;
