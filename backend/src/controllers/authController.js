const User = require('../models/User');
const SystemLog = require('../models/SystemLog');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { signToken } = require('../utils/jwt');

const register = asyncHandler(async (req, res) => {
  const { name, email, password, organization } = req.body;

  const existing = await User.findOne({ email: email.toLowerCase().trim() });
  if (existing) {
    throw new ApiError(409, 'An account with this email already exists.');
  }

  // Always default to 'user' role on public registration to prevent privilege escalation.
  const user = await User.create({
    name,
    email,
    password,
    organization: organization || '',
    role: 'user',
    lastLoginAt: new Date(),
  });

  const token = signToken(user);

  await SystemLog.create({
    level: 'info',
    category: 'auth',
    user: user._id,
    endpoint: '/api/auth/register',
    method: 'POST',
    statusCode: 201,
    message: `New user registered: ${user.email}`,
  });

  res.status(201).json({
    success: true,
    message: 'Registration successful.',
    data: {
      user: user.toJSON(),
      token,
    },
  });
});

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+password');
  if (!user) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  if (!user.isActive) {
    throw new ApiError(403, 'Account is deactivated. Please contact support.');
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  user.lastLoginAt = new Date();
  await user.save();

  const token = signToken(user);

  await SystemLog.create({
    level: 'info',
    category: 'auth',
    user: user._id,
    endpoint: '/api/auth/login',
    method: 'POST',
    statusCode: 200,
    message: `User logged in: ${user.email}`,
  });

  res.status(200).json({
    success: true,
    message: 'Login successful.',
    data: {
      user: user.toJSON(),
      token,
    },
  });
});

const getMe = asyncHandler(async (req, res) => {
  res.status(200).json({
    success: true,
    data: {
      user: req.user.toJSON(),
    },
  });
});

const updateProfile = asyncHandler(async (req, res) => {
  const allowedFields = ['name', 'organization', 'bio', 'avatarUrl'];
  const updates = {};

  for (const field of allowedFields) {
    if (req.body[field] !== undefined) {
      updates[field] = req.body[field];
    }
  }

  const updated = await User.findByIdAndUpdate(req.user._id, updates, {
    new: true,
    runValidators: true,
  });

  res.status(200).json({
    success: true,
    message: 'Profile updated successfully.',
    data: {
      user: updated.toJSON(),
    },
  });
});

const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  const user = await User.findById(req.user._id).select('+password');
  const isMatch = await user.comparePassword(currentPassword);
  if (!isMatch) {
    throw new ApiError(400, 'Current password is incorrect.');
  }

  user.password = newPassword;
  await user.save();

  res.status(200).json({
    success: true,
    message: 'Password updated successfully.',
  });
});

const logout = asyncHandler(async (req, res) => {
  await SystemLog.create({
    level: 'info',
    category: 'auth',
    user: req.user._id,
    endpoint: '/api/auth/logout',
    method: 'POST',
    statusCode: 200,
    message: `User logged out: ${req.user.email}`,
  });

  res.status(200).json({
    success: true,
    message: 'Logged out successfully.',
  });
});

module.exports = {
  register,
  login,
  getMe,
  updateProfile,
  changePassword,
  logout,
};
