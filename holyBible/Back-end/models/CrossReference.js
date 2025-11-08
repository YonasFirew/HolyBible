const mongoose = require('mongoose');

const crossReferenceSchema = new mongoose.Schema({
  sourceBook: {
    type: mongoose.Schema.ObjectId,
    ref: 'Book',
    required: true
  },
  sourceChapter: {
    type: Number,
    required: true
  },
  sourceVerse: {
    type: String,
    required: true
  },
  targetBook: {
    type: mongoose.Schema.ObjectId,
    ref: 'Book',
    required: true
  },
  targetChapter: {
    type: Number,
    required: true
  },
  targetVerse: {
    type: String,
    required: true
  },
  referenceType: {
    type: String,
    enum: ['quotation', 'allusion', 'parallel', 'explanation', 'contrast'],
    default: 'parallel'
  },
  explanation: {
    type: String,
    maxlength: [1000, 'Explanation cannot be more than 1000 characters']
  },
  addedBy: {
    type: mongoose.Schema.ObjectId,
    ref: 'User',
    required: true
  },
  verified: {
    type: Boolean,
    default: false
  },
  verificationScore: {
    type: Number,
    default: 0,
    min: 0,
    max: 100
  }
}, {
  timestamps: true
});

// Index for efficient cross-reference lookup
crossReferenceSchema.index({ 
  sourceBook: 1, 
  sourceChapter: 1, 
  sourceVerse: 1 
});
crossReferenceSchema.index({ 
  targetBook: 1, 
  targetChapter: 1, 
  targetVerse: 1 
});

// Static method to get cross-references for a verse
crossReferenceSchema.statics.getVerseReferences = function(bookId, chapter, verse) {
  return this.find({
    $or: [
      { 
        sourceBook: bookId, 
        sourceChapter: chapter, 
        sourceVerse: verse 
      },
      { 
        targetBook: bookId, 
        targetChapter: chapter, 
        targetVerse: verse 
      }
    ]
  })
  .populate('sourceBook', 'title titleAmharic')
  .populate('targetBook', 'title titleAmharic')
  .populate('addedBy', 'firstName lastName isVerified')
  .sort({ verificationScore: -1, verified: -1 });
};

module.exports = mongoose.model('CrossReference', crossReferenceSchema);