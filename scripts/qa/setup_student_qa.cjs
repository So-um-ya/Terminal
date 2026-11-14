const path = require('path');
const crypto = require('crypto');
require('../../server/node_modules/dotenv').config({ path: path.resolve(__dirname, '../../server/.env') });
const { PrismaClient } = require('../../server/node_modules/@prisma/client');
const bcrypt = require('../../server/node_modules/bcryptjs');
const jwt = require('../../server/node_modules/jsonwebtoken');
const { assertSafeTestEnvironment } = require('../../tests/helpers/testGuard.cjs');

const prisma = new PrismaClient();

async function setupStudent() {
  assertSafeTestEnvironment('QA Student Account Setup');

  const jwtSecret = process.env.JWT_SECRET;
  if (!jwtSecret) {
    throw new Error('JWT_SECRET is required to sign QA student authentication tokens.');
  }

  const email = process.env.QA_STUDENT_EMAIL || 'qa_student@terminal.edu';
  const username = process.env.QA_STUDENT_USERNAME || 'qa_student';
  const password = process.env.QA_STUDENT_PASSWORD || crypto.randomBytes(16).toString('hex');

  const hash = await bcrypt.hash(password, 10);
  const student = await prisma.user.upsert({
    where: { email },
    update: {
      name: 'QA Test Student',
      username,
      usn: 'QA-TERM-001',
      branch: 'CSE',
      section: 'A',
      role: 'PLAYER',
      approvalStatus: 'APPROVED',
      accountStatus: 'ACTIVE',
      isVerified: true
    },
    create: {
      name: 'QA Test Student',
      username,
      email,
      passwordHash: hash,
      usn: 'QA-TERM-001',
      branch: 'CSE',
      section: 'A',
      role: 'PLAYER',
      approvalStatus: 'APPROVED',
      accountStatus: 'ACTIVE',
      isVerified: true
    }
  });

  const token = jwt.sign(
    { userId: student.id, role: student.role, approvalStatus: student.approvalStatus },
    jwtSecret,
    { expiresIn: '1d' }
  );

  console.log('✅ QA Student ready:', student.name, 'Email:', student.email);
  console.log('QA_TOKEN export string:');
  console.log(`export QA_TOKEN="${token}"`);
}

setupStudent()
  .catch((err) => {
    console.error('Setup failed:', err.message);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
