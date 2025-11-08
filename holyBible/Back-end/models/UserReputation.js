const mongoose = require('mongoose');

const userReputationSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.ObjectId,
    ref: 'User',
    required: true
  },
  
  // Reputation Breakdown
  points: {
    total: { type: Number, default: 0 },
    fromAnswers: { type: Number, default: 0 },
    fromQuestions: { type: Number, default: 0 },
    fromAcceptedAnswers: { type: Number, default: 0 },
    fromUpvotes: { type: Number, default: 0 },
    fromContent: { type: Number, default: 0 }
  },
  
  // Activity Stats
  activity: {
    questionsAsked: { type: Number, default: 0 },
    answersGiven: { type: Number, default: 0 },
    acceptedAnswers: { type: Number, default: 0 },
    postsCreated: { type: Number, default: 0 },
    commentsWritten: { type: Number, default: 0 },
    helpfulVotes: { type: Number, default: 0 }
  },
  
  // Badges and Achievements
  badges: [{
    name: String,
    description: String,
    icon: String,
    earnedAt: {
      type: Date,
      default: Date.now
    },
    level: {
      type: String,
      enum: ['bronze', 'silver', 'gold', 'platinum']
    }
  }],
  
  // Reputation History
  history: [{
    action: {
      type: String,
      enum: [
        'answer_upvoted',
        'answer_accepted',
        'question_asked',
        'post_created',
        'helpful_content',
        'badge_earned'
      ]
    },
    points: Number,
    source: {
      type: mongoose.Schema.ObjectId,
      refPath: 'history.sourceModel'
    },
    sourceModel: {
      type: String,
      enum: ['CommunityPost', 'Comment', 'User']
    },
    description: String,
    date: {
      type: Date,
      default: Date.now
    }
  }],
  
  // Weekly/Monthly limits to prevent gaming
  limits: {
    pointsThisWeek: { type: Number, default: 0 },
    pointsThisMonth: { type: Number, default: 0 },
    lastReset: { type: Date, default: Date.now }
  }
}, {
  timestamps: true
});

// Indexes
userReputationSchema.index({ user: 1 });
userReputationSchema.index({ 'points.total': -1 });

// Static method to get user reputation
userReputationSchema.statics.getUserReputation = function(userId) {
  return this.findOne({ user: userId })
    .populate('user', 'firstName lastName profileImage isVerified verificationLevel');
};

// Static method to get leaderboard
userReputationSchema.statics.getLeaderboard = function(limit = 10) {
  return this.find()
    .populate('user', 'firstName lastName profileImage isVerified verificationLevel')
    .sort({ 'points.total': -1 })
    .limit(limit);
};

// Instance method to add reputation points
userReputationSchema.methods.addReputation = async function(points, action, source, description = '') {
  // Update total points
  this.points.total += points;
  
  // Update breakdown based on action type
  switch (action) {
    case 'answer_upvoted':
      this.points.fromUpvotes += points;
      this.activity.helpfulVotes += 1;
      break;
    case 'answer_accepted':
      this.points.fromAcceptedAnswers += points;
      this.activity.acceptedAnswers += 1;
      break;
    case 'question_asked':
      this.points.fromQuestions += points;
      this.activity.questionsAsked += 1;
      break;
    case 'post_created':
      this.points.fromContent += points;
      this.activity.postsCreated += 1;
      break;
  }
  
  // Add to history
  this.history.push({
    action,
    points,
    source,
    sourceModel: source.constructor.modelName,
    description,
    date: new Date()
  });
  
  // Update weekly/monthly limits
  this.updateLimits(points);
  
  await this.save();
  
  // Update user's main reputation field
  const User = require('./User');
  await User.findByIdAndUpdate(this.user, {
    reputation: this.points.total,
    helpfulVotes: this.activity.helpfulVotes,
    totalAnswers: this.activity.answersGiven
  });
};

// Instance method to update limits
userReputationSchema.methods.updateLimits = function(points) {
  const now = new Date();
  const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const oneMonthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  
  // Reset if needed
  if (this.limits.lastReset < oneWeekAgo) {
    this.limits.pointsThisWeek = 0;
  }
  if (this.limits.lastReset < oneMonthAgo) {
    this.limits.pointsThisMonth = 0;
    this.limits.lastReset = now;
  }
  
  this.limits.pointsThisWeek += points;
  this.limits.pointsThisMonth += points;
};

// Instance method to add badge
userReputationSchema.methods.addBadge = async function(name, description, icon, level = 'bronze') {
  this.badges.push({
    name,
    description,
    icon,
    level,
    earnedAt: new Date()
  });
  
  await this.save();
};

// Pre-save middleware to ensure user has a reputation record
userReputationSchema.statics.ensureReputation = async function(userId) {
  let reputation = await this.findOne({ user: userId });
  
  if (!reputation) {
    reputation = await this.create({ user: userId });
  }
  
  return reputation;
};

module.exports = mongoose.model('UserReputation', userReputationSchema);