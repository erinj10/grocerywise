import dotenv from 'dotenv';
dotenv.config();

import connectDB from '../config/connectDB.js';
import UserModel from '../models/user.model.js';
import bcryptjs from 'bcryptjs';

async function run() {
  const argv = process.argv.slice(2);
  const email = process.env.NEW_ADMIN_EMAIL || argv[0];
  const password = process.env.NEW_ADMIN_PASSWORD || argv[1];
  const name = process.env.NEW_ADMIN_NAME || argv[2] || 'Admin User';

  if (!email || !password) {
    console.error('Usage: node scripts/create-admin.js <email> <password> [name]');
    console.error('Or set NEW_ADMIN_EMAIL and NEW_ADMIN_PASSWORD in environment variables.');
    process.exit(1);
  }

  await connectDB();

  const nameParts = String(name).trim().split(/\s+/);
  const firstName = nameParts[0] || '';
  const lastName = nameParts.length > 1 ? nameParts.slice(1).join(' ') : firstName;

  const salt = await bcryptjs.genSalt(10);
  const hashed = await bcryptjs.hash(String(password), salt);

  try {
    let user = await UserModel.findOne({ email });
    if (user) {
      user.role = 'admin';
      user.verify_email = true;
      user.status = 'Active';
      user.password = hashed;
      user.firstName = firstName;
      user.lastName = lastName;
      user.name = name;
      await user.save();
      console.log('Updated existing user to admin:', user._id.toString());
    } else {
      const usernameCandidate = String(email).split('@')[0].toLowerCase().replace(/[^a-z0-9_.-]/g, '') || (firstName + lastName).toLowerCase().replace(/\s+/g, '.');
      const newUser = new UserModel({
        username: usernameCandidate,
        firstName,
        lastName,
        name,
        email,
        password: hashed,
        verify_email: true,
        status: 'Active',
        role: 'admin'
      });
      await newUser.save();
      console.log('Created admin user:', newUser._id.toString());
    }
  } catch (err) {
    console.error('Error creating/updating admin user:', err);
    process.exit(1);
  }

  process.exit(0);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
