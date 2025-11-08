const mongoose = require('mongoose');

const bookSchema = new mongoose.Schema({
  // Basic Book Information
  title: {
    type: String,
    required: [true, 'Please add a book title'],
    trim: true,
    maxlength: [200, 'Title cannot be more than 200 characters']
  },
  titleAmharic: {
    type: String,
    trim: true,
    maxlength: [200, 'Amharic title cannot be more than 200 characters']
  },
  author: {
    type: String,
    required: [true, 'Please add an author name'],
    trim: true,
    maxlength: [100, 'Author name cannot be more than 100 characters']
  },
  authorAmharic: {
    type: String,
    trim: true,
    maxlength: [100, 'Amharic author name cannot be more than 100 characters']
  },
  description: {
    type: String,
    maxlength: [2000, 'Description cannot be more than 2000 characters']
  },
  descriptionAmharic: {
    type: String,
    maxlength: [2000, 'Amharic description cannot be more than 2000 characters']
  },
  
  // Book Metadata
  isbn: {
    type: String,
    trim: true,
    uppercase: true
  },
  publisher: {
    type: String,
    trim: true,
    maxlength: [100, 'Publisher cannot be more than 100 characters']
  },
  publicationYear: {
    type: Number,
    min: [1000, 'Publication year must be valid'],
    max: [new Date().getFullYear(), 'Publication year cannot be in the future']
  },
  language: {
    type: String,
    required: true,
    enum: ['amharic', 'english', 'bilingual'],
    default: 'english'
  },
  
  // Religious Classification
  category: {
    type: String,
    required: true,
    enum: [
      'bible', 
      'prayer', 
      'theology', 
      'sermon', 
      'biography', 
      'history', 
      'devotional',
      'commentary',
      'spiritual-growth',
      'apologetics',
      'other'
    ]
  },
  subCategory: {
    type: String,
    trim: true
  },
  denomination: {
    type: String,
    enum: [
      'orthodox',
      'catholic', 
      'protestant',
      'pentecostal',
      'evangelical',
      'non-denominational',
      'other'
    ],
    default: 'orthodox'
  },
  difficultyLevel: {
    type: String,
    enum: ['beginner', 'intermediate', 'advanced'],
    default: 'beginner'
  },
  
  // Content Structure
  chapters: [{
    chapterNumber: {
      type: Number,
      required: true
    },
    chapterTitle: {
      type: String,
      required: true,
      trim: true
    },
    chapterTitleAmharic: {
      type: String,
      trim: true
    },
    content: {
      type: String,
      required: true
    },
    contentAmharic: {
      type: String
    },
    verses: [{
      verseNumber: {
        type: String,
        required: true
      },
      verseText: {
        type: String,
        required: true
      },
      verseTextAmharic: {
        type: String
      }
    }],
    summary: {
      type: String,
      maxlength: [500, 'Summary cannot be more than 500 characters']
    }
  }],
  
  // File Information
  coverImage: {
    type: String,
    default: ''
  },
  pdfUrl: {
    type: String
  },
  epubUrl: {
    type: String
  },
  
  // Reading Statistics
  readingStats: {
    totalReads: { type: Number, default: 0 },
    averageRating: { type: Number, default: 0, min: 0, max: 5 },
    totalRatings: { type: Number, default: 0 },
    totalReadingTime: { type: Number, default: 0 }, // in minutes
    bookmarksCount: { type: Number, default: 0 }
  },
  
  // Search Optimization
  tags: [{
    type: String,
    trim: true
  }],
  keywords: [{
    type: String,
    trim: true
  }],
  
  // Administrative
  isPublished: {
    type: Boolean,
    default: false
  },
  isFeatured: {
    type: Boolean,
    default: false
  },
  approvedBy: {
    type: mongoose.Schema.ObjectId,
    ref: 'User'
  },
  uploadedBy: {
    type: mongoose.Schema.ObjectId,
    ref: 'User',
    required: true
  }
}, {
  timestamps: true
});

// Indexes for better search performance
bookSchema.index({ title: 'text', description: 'text', author: 'text' });
bookSchema.index({ category: 1, denomination: 1 });
bookSchema.index({ language: 1, isPublished: 1 });
bookSchema.index({ 'readingStats.averageRating': -1 });
bookSchema.index({ 'readingStats.totalReads': -1 });
bookSchema.index({ tags: 1 });

// Static method to get books by category
bookSchema.statics.getByCategory = function(category) {
  return this.find({ 
    category, 
    isPublished: true 
  }).sort({ 'readingStats.averageRating': -1 });
};

// Static method to get featured books
bookSchema.statics.getFeatured = function() {
  return this.find({ 
    isFeatured: true, 
    isPublished: true 
  }).limit(10);
};

// Static method to search books
bookSchema.statics.searchBooks = function(query, language = 'english') {
  return this.find({
    $and: [
      { isPublished: true },
      { 
        $or: [
          { title: { $regex: query, $options: 'i' } },
          { author: { $regex: query, $options: 'i' } },
          { description: { $regex: query, $options: 'i' } },
          { tags: { $in: [new RegExp(query, 'i')] } }
        ]
      }
    ]
  });
};

// Instance method to get book preview
bookSchema.methods.getPreview = function() {
  return {
    id: this._id,
    title: this.title,
    titleAmharic: this.titleAmharic,
    author: this.author,
    authorAmharic: this.authorAmharic,
    description: this.description,
    coverImage: this.coverImage,
    category: this.category,
    language: this.language,
    difficultyLevel: this.difficultyLevel,
    readingStats: this.readingStats,
    isFeatured: this.isFeatured
  };
};

// Update reading stats when someone reads the book
bookSchema.methods.updateReadingStats = async function(rating = null, readingTime = 0) {
  this.readingStats.totalReads += 1;
  this.readingStats.totalReadingTime += readingTime;
  
  if (rating) {
    const totalScore = this.readingStats.averageRating * this.readingStats.totalRatings;
    this.readingStats.totalRatings += 1;
    this.readingStats.averageRating = (totalScore + rating) / this.readingStats.totalRatings;
  }
  
  await this.save();
};

// Virtual for total chapters
bookSchema.virtual('totalChapters').get(function() {
  return this.chapters.length;
});

module.exports = mongoose.model('Book', bookSchema);