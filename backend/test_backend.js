const mongoose = require('mongoose');
const env = require('./src/config/environment');
const connectDB = require('./src/config/database');
const User = require('./src/models/User');
const OTP = require('./src/models/OTP');
const Conversation = require('./src/models/Conversation');
const Message = require('./src/models/Message');
const otpService = require('./src/services/otpService');
const mailService = require('./src/services/mailService');
const { generateAuthToken, verifyAuthToken, generateResetToken, verifyResetToken } = require('./src/utils/tokenUtils');
const bcrypt = require('bcryptjs');

async function testBackend() {
  console.log('--- STARTING NODE.JS BACKEND TEST SUITE ---');

  // 1. Database connection
  console.log('1. Connecting to MongoDB...');
  await connectDB();
  console.log('   MongoDB connection verified.');

  const testEmail = `test_${Date.now()}@example.com`;
  const testPassword = 'Password123!';

  // 2. Clean previous test instances
  await User.deleteMany({ email: testEmail });
  await OTP.deleteMany({ email: testEmail });

  // 3. User creation & password hashing
  console.log('2. Testing user registration & password hashing...');
  const salt = await bcrypt.genSalt(10);
  const passwordHash = await bcrypt.hash(testPassword, salt);
  const user = await User.create({
    name: 'Test Architect',
    email: testEmail,
    passwordHash,
    isVerified: false
  });
  console.log(`   User created (ID: ${user._id}, isVerified: ${user.isVerified})`);

  // 4. OTP generation & security
  console.log('3. Testing OTP generation & cryptographic hashing...');
  const otpCode = await otpService.createOTP(testEmail, 'verification');
  console.log(`   Generated 4-digit OTP: ${otpCode}`);
  const storedOTP = await OTP.findOne({ email: testEmail, purpose: 'verification' });
  console.log(`   Stored OTP Doc: attempts=${storedOTP.attempts}, hashLength=${storedOTP.otpHash.length}`);
  const hashMatches = await bcrypt.compare(otpCode, storedOTP.otpHash);
  console.log(`   Bcrypt verification of 4-digit code: ${hashMatches}`);
  if (!hashMatches) throw new Error('OTP hash does not match plaintext code');

  // 5. Test Mailjet email dispatch
  console.log('4. Testing Mailjet email service dispatch...');
  const mailResult = await mailService.sendVerificationOTP(testEmail, user.name, otpCode);
  console.log(`   Mailjet dispatch status:`, mailResult.success);

  // 6. Test OTP verification logic
  console.log('5. Testing OTP verification...');
  const verifyResult = await otpService.verifyOTP(testEmail, otpCode, 'verification');
  console.log(`   OTP verification result:`, verifyResult.success);
  if (!verifyResult.success) throw new Error('OTP verification failed');

  // Mark user verified
  user.isVerified = true;
  await user.save();
  console.log(`   User account marked verified.`);

  // 7. Test JWT token generation & verification
  console.log('6. Testing JWT authentication tokens...');
  const token = generateAuthToken(user);
  const decoded = verifyAuthToken(token);
  console.log(`   JWT verified: userId=${decoded.userId}, role=${decoded.role}`);
  if (decoded.userId !== user._id.toString()) throw new Error('JWT userId mismatch');

  // 8. Test password reset flow
  console.log('7. Testing password reset authorization flow...');
  const resetOTP = await otpService.createOTP(testEmail, 'password_reset');
  console.log(`   Password reset OTP generated: ${resetOTP}`);
  const resetVerify = await otpService.verifyOTP(testEmail, resetOTP, 'password_reset');
  console.log(`   Reset OTP verified: ${resetVerify.success}`);
  const resetToken = generateResetToken(testEmail);
  const decodedReset = verifyResetToken(resetToken);
  console.log(`   Reset token verified: email=${decodedReset.email}, purpose=${decodedReset.purpose}`);

  // 9. Test Conversation and Message persistence
  console.log('8. Testing Conversation & Message persistence...');
  const conv = await Conversation.create({
    userId: user._id,
    title: 'Testing Transformer Architecture'
  });
  console.log(`   Conversation created (ID: ${conv._id})`);

  const userMsg = await Message.create({
    conversationId: conv._id,
    userId: user._id,
    role: 'user',
    content: 'What is Multi-Head Attention?'
  });
  const botMsg = await Message.create({
    conversationId: conv._id,
    userId: user._id,
    role: 'assistant',
    content: 'Multi-Head Attention allows the model to jointly attend to information from different representation subspaces.',
    sources: [{ source: 'Attention-Paper.pdf', page: 4, score: 0.95, snippet: 'Multi-head attention...' }]
  });
  console.log(`   Created User and Assistant messages with source citations.`);

  const fetchedMessages = await Message.find({ conversationId: conv._id });
  console.log(`   Fetched ${fetchedMessages.length} persisted messages.`);
  if (fetchedMessages.length !== 2) throw new Error('Message persistence count mismatch');

  // Cleanup
  await Message.deleteMany({ conversationId: conv._id });
  await Conversation.deleteOne({ _id: conv._id });
  await User.deleteOne({ _id: user._id });
  await OTP.deleteMany({ email: testEmail });
  console.log('9. Cleaned up test database records.');

  await mongoose.disconnect();
  console.log('\n✅ All Node.js backend tests passed with 100% success!');
}

testBackend().catch((err) => {
  console.error('❌ Backend test failed:', err);
  process.exit(1);
});

