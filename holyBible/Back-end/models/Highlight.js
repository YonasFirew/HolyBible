const mongoose = require('mongoose');

const highlightSchema = new mongoose.Schema({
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
  startVerse: {
    type: String,
    required: true
  },
  endVerse: {
    type: String
  },
  highlightedText: {
    type: String,
    required: true
  },
  color: {
    type: String,
    enum: ['yellow', 'green', 'blue', 'pink', 'purple'],
    default: 'yellow'
  },
  note: {
    type: String,
    maxlength: [1000, 'Note cannot be more than 1000 characters']
  },
  isPublic: {
    type: Boolean,
    default: false
  }
}, {
  timestamps: true
});

// Index for efficient querying
highlightSchema.index({ user: 1, book: 1 });
highlightSchema.index({ user: 1, book: 1, chapter: 1 });

// Static method to get user's highlights for a book
highlightSchema.statics.getUserHighlights = function(userId, bookId) {
  return this.find({ 
    user: userId, 
    book: bookId 
  })
  .populate('book', 'title titleAmharic author')
  .sort({ chapter: 1, startVerse: 1 });
};

module.exports = mongoose.model('Highlight', highlightSchema);