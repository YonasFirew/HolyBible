const mongoose = require('mongoose');

const userTestAttemptSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.ObjectId,
    ref: 'User',
    required: true
  },
  test: {
    type: mongoose.Schema.ObjectId,
    ref: 'VerificationTest',
    required: true
  },
  
  // Attempt Details
  answers: [{
    questionIndex: Number,
    answer: mongoose.Schema.Types.Mixed, // Can be string, number, or boolean
    timeSpent: Number, // in seconds
    isCorrect: Boolean
  }],
  
  // Results
  score: {
    type: Number,
    required: true
  },
  maxScore: {
    type: Number,
    required: true
  },
  percentage: {
    type: Number,
    required: true
  },
  passed: {
    type: Boolean,
    required: true
  },
  
  // Timing
  startedAt: {
    type: Date,
    required: true
  },
  completedAt: {
    type: Date
  },
  timeSpent: {
    type: Number // in seconds
  },
  
  // Status
  status: {
    type: String,
    enum: ['in-progress', 'completed', 'abandoned'],
    default: 'in-progress'
  }
}, {
  timestamps: true
});

// Compound index to ensure unique active attempts
userTestAttemptSchema.index({ user: 1, test: 1, status: 1 });

// Static method to get user's test attempts
userTestAttemptSchema.statics.getUserAttempts = function(userId, testId = null) {
  const match = { user: userId };
  if (testId) {
    match.test = testId;
  }
  
  return this.find(match)
    .populate('test', 'title difficultyLevel category')
    .sort({ createdAt: -1 });
};

// Instance method to calculate time spent
userTestAttemptSchema.methods.calculateTimeSpent = function() {
  if (this.completedAt && this.startedAt) {
    this.timeSpent = Math.floor((this.completedAt - this.startedAt) / 1000);
  }
  return this.timeSpent;
};

module.exports = mongoose.model('UserTestAttempt', userTestAttemptSchema);