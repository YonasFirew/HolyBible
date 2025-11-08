const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const userSchema = new mongoose.Schema({
  // Basic Information
  firstName: {
    type: String,
    required: [true, 'Please add a first name'],
    trim: true,
    maxlength: [50, 'First name cannot be more than 50 characters']
  },
  lastName: {
    type: String,
    required: [true, 'Please add a last name'],
    trim: true,
    maxlength: [50, 'Last name cannot be more than 50 characters']
  },
  email: {
    type: String,
    required: [true, 'Please add an email'],
    unique: true,
    lowercase: true,
    match: [
      /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/,
      'Please add a valid email'
    ]
  },
  password: {
    type: String,
    required: [true, 'Please add a password'],
    minlength: 6,
    select: false // Don't return password in queries by default
  },
  
  // Profile Information
  profileImage: {
    type: String,
    default: ''
  },
  bio: {
    type: String,
    maxlength: [500, 'Bio cannot be more than 500 characters'],
    default: ''
  },
  preferredLanguage: {
    type: String,
    enum: ['en', 'am'],
    default: 'en'
  },
  
  // Religious Background & Verification
  hasReligiousBackground: {
    type: Boolean,
    default: false
  },
  religiousBackgroundDetails: {
    type: String,
    maxlength: [1000, 'Background details cannot be more than 1000 characters'],
    default: ''
  },
  isVerified: {
    type: Boolean,
    default: false
  },
  verificationLevel: {
    type: String,
    enum: ['none', 'beginner', 'intermediate', 'advanced', 'expert'],
    default: 'none'
  },
  verificationScore: {
    type: Number,
    default: 0,
    min: 0,
    max: 100
  },
  
  // Reputation System
  reputation: {
    type: Number,
    default: 0
  },
  helpfulVotes: {
    type: Number,
    default: 0
  },
  totalAnswers: {
    type: Number,
    default: 0
  },
  
  // Reading Progress
  readingStats: {
    booksRead: { type: Number, default: 0 },
    totalReadingTime: { type: Number, default: 0 }, // in minutes
    lastRead: { type: Date }
  },
  
  // System Fields
  role: {
    type: String,
    enum: ['user', 'moderator', 'admin'],
    default: 'user'
  },
  isActive: {
    type: Boolean,
    default: true
  },
  lastLogin: {
    type: Date
  }
}, {
  timestamps: true
});

// Index for better search performance
userSchema.index({ email: 1 });
userSchema.index({ isVerified: 1, verificationLevel: 1 });
userSchema.index({ reputation: -1 });

// Encrypt password using bcrypt
userSchema.pre('save', async function(next) {
  // Only run if password was modified
  if (!this.isModified('password')) {
    next();
  }

  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

// Sign JWT and return
userSchema.methods.getSignedJwtToken = function() {
  return jwt.sign(
    { 
      id: this._id,
      email: this.email,
      role: this.role 
    },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRE }
  );
};

// Match user entered password to hashed password in database
userSchema.methods.matchPassword = async function(enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

// Update last login
userSchema.methods.updateLastLogin = async function() {
  this.lastLogin = new Date();
  await this.save();
};

// Get user profile (public information)
userSchema.methods.getPublicProfile = function() {
  return {
    id: this._id,
    firstName: this.firstName,
    lastName: this.lastName,
    email: this.email,
    profileImage: this.profileImage,
    bio: this.bio,
    preferredLanguage: this.preferredLanguage,
    isVerified: this.isVerified,
    verificationLevel: this.verificationLevel,
    reputation: this.reputation,
    helpfulVotes: this.helpfulVotes,
    totalAnswers: this.totalAnswers,
    readingStats: this.readingStats,
    role: this.role,
    joinedAt: this.createdAt
  };
};

// Check if user can answer questions (based on reputation/verification)
userSchema.methods.canAnswerQuestions = function() {
  return this.isVerified || this.reputation >= 10;
};

module.exports = mongoose.model('User', userSchema);