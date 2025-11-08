const mongoose = require('mongoose');

const bookmarkSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.ObjectId,
    ref: 'User',
    required: true
  },
  book: {
    type: mongoose.Schema.ObjectId,
    ref: 'Book',
    required: true
  },
  chapter: {
    type: Number,
    required: true
  },
  verse: {
    type: String
  },
  note: {
    type: String,
    maxlength: [500, 'Note cannot be more than 500 characters']
  },
  tags: [{
    type: String,
    trim: true
  }],
  isPublic: {
    type: Boolean,
    default: false
  }
}, {
  timestamps: true
});

// Compound index to ensure unique bookmarks per user, book, chapter, verse
bookmarkSchema.index({ user: 1, book: 1, chapter: 1, verse: 1 }, { unique: true });

// Static method to get user's bookmarks
bookmarkSchema.statics.getUserBookmarks = function(userId, bookId = null) {
  const match = { user: userId };
  if (bookId) {
    match.book = bookId;
  }
  
  return this.find(match)
    .populate('book', 'title titleAmharic author coverImage')
    .sort({ createdAt: -1 });
};

module.exports = mongoose.model('Bookmark', bookmarkSchema);