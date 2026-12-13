require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../schemas/userSchema');

const MONGO_URI = process.env.MONGO_URI;
const email = (process.env.COORDINATOR_EMAIL || '').trim().toLowerCase();
const password = process.env.COORDINATOR_PASSWORD || '';
const fullName = process.env.COORDINATOR_NAME || 'Coordinator';

if (!MONGO_URI || !email || !password) {
  console.error('Set MONGO_URI, COORDINATOR_EMAIL, and COORDINATOR_PASSWORD in the environment.');
  process.exit(1);
}
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8) {
  console.error('Provide a valid email address and a password of at least 8 characters.');
  process.exit(1);
}

mongoose.connect(MONGO_URI)
  .then(async () => {
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.findOneAndUpdate(
      { email },
      {
        $set: { email, password: passwordHash, full_name: fullName, role: 'coordinator' },
        $setOnInsert: { timezone: 'Asia/Kolkata' }
      },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
    );
    console.log(`Coordinator account ready: ${user.email} (${user.role})`);
  })
  .catch((error) => {
    console.error('Unable to create coordinator account:', error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
