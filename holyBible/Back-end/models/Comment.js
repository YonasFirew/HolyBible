const mongoose = require('mongoose');

const commentSchema = new mongoose.Schema({
  // Comment Content
  content: {
    type: String,
    required: [true, 'Please add comment content'],
    maxlength: [2000, 'Comment cannot be more than 2000 characters']
  },
  contentAmharic: {
    type: String,
    maxlength: [2000, 'Amharic comment cannot be more than 2000 characters']
  },
  
  // Relationships
  post: {
    type: mongoose.Schema.ObjectId,
    ref: 'CommunityPost',
    required: true
  },
  author: {
    type: mongoose.Schema.ObjectId,
    ref: 'User',
    required: true
  },
  parentComment: {
    type: mongoose.Schema.ObjectId,
    ref: 'Comment'
  },
  
  // Verse Reference (if applicable)
  verseReference: {
    book: { type: String, trim: true },
    chapter: { type: Number },
    verse: { type: String },
    fullReference: { type: String, trim: true }
  },
  
  // Engagement Metrics
  stats: {
    upvotes: { type: Number, default: 0 },
    downvotes: { type: Number, default: 0 },
    replyCount: { type: Number, default: 0 }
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
  
  // Answer-specific fields (for question posts)
  isAnswer: {
    type: Boolean,
    default: false
  },
  isAccepted: {
    type: Boolean,
    default: false
  },
  acceptedAt: {
    type: Date
  },
  
  // Moderation
  status: {
    type: String,
    enum: ['active', 'edited', 'removed'],
    default: 'active'
  },
  
  // Language
  language: {
    type: String,
    enum: ['english', 'amharic', 'bilingual'],
    default: 'english'
  },
  
  // Edit history
  editHistory: [{
    content: String,
    editedAt: {
      type: Date,
      default: Date.now
    },
    reason: String
  }]
}, {
  timestamps: true
});

// Indexes for better performance
commentSchema.index({ post: 1, createdAt: 1 });
commentSchema.index({ author: 1, createdAt: -1 });
commentSchema.index({ parentComment: 1 });
commentSchema.index({ isAnswer: 1, isAccepted: 1 });

// Static method to get comments for a post
commentSchema.statics.getByPost = function(postId, page = 1, limit = 20) {
  return this.find({ 
    post: postId, 
    parentComment: { $exists: false },
    status: 'active' 
  })
  .populate('author', 'firstName lastName profileImage isVerified verificationLevel reputation')
  .sort({ 
    isAccepted: -1, 
    'stats.upvotes': -1, 
    createdAt: 1 
  })
  .limit(limit * 1)
  .skip((page - 1) * limit);
};

// Static method to get replies for a comment
commentSchema.statics.getReplies = function(commentId) {
  return this.find({ 
    parentComment: commentId,
    status: 'active' 
  })
  .populate('author', 'firstName lastName profileImage isVerified verificationLevel reputation')
  .sort({ createdAt: 1 });
};

// Instance method to add vote
commentSchema.methods.addVote = async function(userId, voteType) {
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

// Instance method to mark as accepted answer
commentSchema.methods.markAsAccepted = async function() {
  this.isAccepted = true;
  this.acceptedAt = new Date();
  await this.save();
};

// Instance method to add edit history
commentSchema.methods.addEditHistory = async function(oldContent, reason = '') {
  this.editHistory.push({
    content: oldContent,
    reason
  });
  await this.save();
};

// Virtual for net votes
commentSchema.virtual('netVotes').get(function() {
  return this.stats.upvotes - this.stats.downvotes;
});

module.exports = mongoose.model('Comment', commentSchema);