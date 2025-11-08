const mongoose = require('mongoose');

const adminStatsSchema = new mongoose.Schema({
  // User Statistics
  userStats: {
    totalUsers: { type: Number, default: 0 },
    activeUsers: { type: Number, default: 0 },
    newUsersToday: { type: Number, default: 0 },
    newUsersThisWeek: { type: Number, default: 0 },
    newUsersThisMonth: { type: Number, default: 0 },
    verifiedUsers: { type: Number, default: 0 },
    usersByLanguage: {
      english: { type: Number, default: 0 },
      amharic: { type: Number, default: 0 }
    }
  },

  // Content Statistics
  contentStats: {
    totalBooks: { type: Number, default: 0 },
    publishedBooks: { type: Number, default: 0 },
    unpublishedBooks: { type: Number, default: 0 },
    booksByCategory: {
      bible: { type: Number, default: 0 },
      prayer: { type: Number, default: 0 },
      theology: { type: Number, default: 0 },
      sermon: { type: Number, default: 0 },
      biography: { type: Number, default: 0 },
      history: { type: Number, default: 0 },
      devotional: { type: Number, default: 0 },
      commentary: { type: Number, default: 0 },
      'spiritual-growth': { type: Number, default: 0 },
      apologetics: { type: Number, default: 0 },
      other: { type: Number, default: 0 }
    },
    booksByLanguage: {
      english: { type: Number, default: 0 },
      amharic: { type: Number, default: 0 },
      bilingual: { type: Number, default: 0 }
    }
  },

  // Community Statistics
  communityStats: {
    totalPosts: { type: Number, default: 0 },
    totalComments: { type: Number, default: 0 },
    postsByType: {
      question: { type: Number, default: 0 },
      discussion: { type: Number, default: 0 },
      insight: { type: Number, default: 0 },
      testimony: { type: Number, default: 0 },
      'prayer-request': { type: Number, default: 0 }
    },
    answeredQuestions: { type: Number, default: 0 },
    unansweredQuestions: { type: Number, default: 0 }
  },

  // Engagement Statistics
  engagementStats: {
    totalReads: { type: Number, default: 0 },
    totalBookmarks: { type: Number, default: 0 },
    totalHighlights: { type: Number, default: 0 },
    totalCrossReferences: { type: Number, default: 0 },
    averageReadingTime: { type: Number, default: 0 }, // in minutes
    mostReadBooks: [{
      book: { type: mongoose.Schema.ObjectId, ref: 'Book' },
      reads: { type: Number, default: 0 }
    }]
  },

  // System Statistics
  systemStats: {
    totalStorageUsed: { type: Number, default: 0 }, // in MB
    audioFilesGenerated: { type: Number, default: 0 },
    aiSearchesPerformed: { type: Number, default: 0 },
    voiceCommandsProcessed: { type: Number, default: 0 }
  },

  // Date tracking
  date: {
    type: Date,
    default: Date.now
  },

  // Period (daily, weekly, monthly)
  period: {
    type: String,
    enum: ['daily', 'weekly', 'monthly'],
    default: 'daily'
  }
}, {
  timestamps: true
});

// Index for efficient querying
adminStatsSchema.index({ date: -1 });
adminStatsSchema.index({ period: 1, date: -1 });

// Static method to get latest stats
adminStatsSchema.statics.getLatestStats = function() {
  return this.findOne().sort({ date: -1 });
};

// Static method to get stats for a period
adminStatsSchema.statics.getStatsByPeriod = function(period, startDate, endDate) {
  return this.find({
    period,
    date: {
      $gte: startDate,
      $lte: endDate
    }
  }).sort({ date: 1 });
};

// Instance method to update stats
adminStatsSchema.methods.updateStats = async function() {
  const User = require('./User');
  const Book = require('./Book');
  const CommunityPost = require('./CommunityPost');
  const Comment = require('./Comment');
  const Bookmark = require('./Bookmark');
  const Highlight = require('./Highlight');

  // Update user stats
  this.userStats.totalUsers = await User.countDocuments();
  this.userStats.activeUsers = await User.countDocuments({ isActive: true });
  this.userStats.verifiedUsers = await User.countDocuments({ isVerified: true });
  
  const today = new Date();
  const startOfToday = new Date(today.setHours(0, 0, 0, 0));
  const startOfWeek = new Date(today.setDate(today.getDate() - today.getDay()));
  const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);

  this.userStats.newUsersToday = await User.countDocuments({
    createdAt: { $gte: startOfToday }
  });
  this.userStats.newUsersThisWeek = await User.countDocuments({
    createdAt: { $gte: startOfWeek }
  });
  this.userStats.newUsersThisMonth = await User.countDocuments({
    createdAt: { $gte: startOfMonth }
  });

  // Update content stats
  this.contentStats.totalBooks = await Book.countDocuments();
  this.contentStats.publishedBooks = await Book.countDocuments({ isPublished: true });
  this.contentStats.unpublishedBooks = await Book.countDocuments({ isPublished: false });

  // Update community stats
  this.communityStats.totalPosts = await CommunityPost.countDocuments({ status: 'active' });
  this.communityStats.totalComments = await Comment.countDocuments({ status: 'active' });
  this.communityStats.answeredQuestions = await CommunityPost.countDocuments({ 
    type: 'question', 
    isAnswered: true 
  });
  this.communityStats.unansweredQuestions = await CommunityPost.countDocuments({ 
    type: 'question', 
    isAnswered: false 
  });

  // Update engagement stats
  this.engagementStats.totalBookmarks = await Bookmark.countDocuments();
  this.engagementStats.totalHighlights = await Highlight.countDocuments();

  await this.save();
};

module.exports = mongoose.model('AdminStats', adminStatsSchema);