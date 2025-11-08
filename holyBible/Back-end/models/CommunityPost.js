const mongoose = require('mongoose');

const communityPostSchema = new mongoose.Schema({
  // Post Content
  title: {
    type: String,
    required: [true, 'Please add a post title'],
    trim: true,
    maxlength: [200, 'Title cannot be more than 200 characters']
  },
  titleAmharic: {
    type: String,
    trim: true,
    maxlength: [200, 'Amharic title cannot be more than 200 characters']
  },
  content: {
    type: String,
    required: [true, 'Please add post content'],
    maxlength: [5000, 'Content cannot be more than 5000 characters']
  },
  contentAmharic: {
    type: String,
    maxlength: [5000, 'Amharic content cannot be more than 5000 characters']
  },
  
  // Post Classification
  type: {
    type: String,
    required: true,
    enum: ['question', 'discussion', 'insight', 'testimony', 'prayer-request'],
    default: 'question'
  },
  category: {
    type: String,
    required: true,
    enum: [
      'bible-study',
      'theology',
      'prayer',
      'testimony',
      'questions',
      'general',
      'verse-sharing',
      'book-discussion'
    ],
    default: 'general'
  },
  tags: [{
    type: String,
    trim: true
  }],
  
  // Verse Reference (if applicable)
  verseReference: {
    book: { type: String, trim: true },
    chapter: { type: Number },
    verse: { type: String },
    fullReference: { type: String, trim: true }
  },
  
  // Author Information
  author: {
    type: mongoose.Schema.ObjectId,
    ref: 'User',
    required: true
  },
  
  // Engagement Metrics
  stats: {
    views: { type: Number, default: 0 },
    upvotes: { type: Number, default: 0 },
    downvotes: { type: Number, default: 0 },
    answerCount: { type: Number, default: 0 },
    commentCount: { type: Number, default: 0 },
    shareCount: { type: Number, default: 0 }
  },
  
  // Voting system
  voters: [{
    user: {
      type: mongoose.Schema.ObjectId,
      ref: 'User'
    },
    voteType: {
      type: String,
      enum: ['upvote', 'downvote']
    }
  }],
  
  // Status and Moderation
  status: {
    type: String,
    enum: ['active', 'closed', 'archived', 'removed'],
    default: 'active'
  },
  isFeatured: {
    type: Boolean,
    default: false
  },
  isAnswered: {
    type: Boolean,
    default: false
  },
  acceptedAnswer: {
    type: mongoose.Schema.ObjectId,
    ref: 'Comment'
  },
  
  // Language
  language: {
    type: String,
    enum: ['english', 'amharic', 'bilingual'],
    default: 'english'
  }
}, {
  timestamps: true
});

// Indexes for better performance
communityPostSchema.index({ author: 1, createdAt: -1 });
communityPostSchema.index({ type: 1, status: 1 });
communityPostSchema.index({ category: 1, createdAt: -1 });
communityPostSchema.index({ 'verseReference.book': 1, 'verseReference.chapter': 1 });
communityPostSchema.index({ tags: 1 });
communityPostSchema.index({ title: 'text', content: 'text' });

// Static method to get posts by type
communityPostSchema.statics.getByType = function(type, page = 1, limit = 10) {
  return this.find({ type, status: 'active' })
    .populate('author', 'firstName lastName profileImage isVerified verificationLevel reputation')
    .sort({ createdAt: -1 })
    .limit(limit * 1)
    .skip((page - 1) * limit);
};

// Static method to get featured posts
communityPostSchema.statics.getFeatured = function() {
  return this.find({ 
    isFeatured: true, 
    status: 'active' 
  })
  .populate('author', 'firstName lastName profileImage isVerified verificationLevel reputation')
  .sort({ createdAt: -1 })
  .limit(10);
};

// Static method to search posts
communityPostSchema.statics.searchPosts = function(query, category = null) {
  const filter = { 
    status: 'active',
    $text: { $search: query }
  };
  
  if (category) {
    filter.category = category;
  }
  
  return this.find(filter)
    .populate('author', 'firstName lastName profileImage isVerified verificationLevel reputation')
    .sort({ score: { $meta: 'textScore' } })
    .limit(20);
};

// Instance method to update view count
communityPostSchema.methods.incrementViews = async function() {
  this.stats.views += 1;
  await this.save();
};

// Instance method to add vote
communityPostSchema.methods.addVote = async function(userId, voteType) {
  // Remove existing vote from this user
  this.voters = this.voters.filter(voter => 
    voter.user.toString() !== userId.toString()
  );
  
  // Add new vote
  this.voters.push({
    user: userId,
    voteType
  });
  
  // Update vote counts
  this.stats.upvotes = this.voters.filter(v => v.voteType === 'upvote').length;
  this.stats.downvotes = this.voters.filter(v => v.voteType === 'downvote').length;
  
  await this.save();
};

// Instance method to remove vote
communityPostSchema.methods.removeVote = async function(userId) {
  this.voters = this.voters.filter(voter => 
    voter.user.toString() !== userId.toString()
  );
  
  this.stats.upvotes = this.voters.filter(v => v.voteType === 'upvote').length;
  this.stats.downvotes = this.voters.filter(v => v.voteType === 'downvote').length;
  
  await this.save();
};

// Virtual for net votes
communityPostSchema.virtual('netVotes').get(function() {
  return this.stats.upvotes - this.stats.downvotes;
});

// Method to get post preview
communityPostSchema.methods.getPreview = function() {
  return {
    id: this._id,
    title: this.title,
    titleAmharic: this.titleAmharic,
    type: this.type,
    category: this.category,
    excerpt: this.content.substring(0, 150) + '...',
    stats: this.stats,
    author: this.author,
    tags: this.tags,
    isAnswered: this.isAnswered,
    isFeatured: this.isFeatured,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt
  };
};

module.exports = mongoose.model('CommunityPost', communityPostSchema);