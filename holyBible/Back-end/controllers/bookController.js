const Book = require('../models/Book');
const Bookmark = require('../models/Bookmark');
const Highlight = require('../models/Highlight');
const CrossReference = require('../models/CrossReference');

// @desc    Get all books with filtering and pagination
// @route   GET /api/books
// @access  Public
exports.getBooks = async (req, res, next) => {
  try {
    const {
      category,
      language,
      denomination,
      difficulty,
      search,
      page = 1,
      limit = 10,
      sortBy = 'title',
      sortOrder = 'asc'
    } = req.query;

    // Build filter object
    const filter = { isPublished: true };
    
    if (category) filter.category = category;
    if (language) filter.language = language;
    if (denomination) filter.denomination = denomination;
    if (difficulty) filter.difficultyLevel = difficulty;
    
    // Search functionality
    if (search) {
      filter.$or = [
        { title: { $regex: search, $options: 'i' } },
        { author: { $regex: search, $options: 'i' } },
        { tags: { $in: [new RegExp(search, 'i')] } }
      ];
    }

    // Sort options
    const sortOptions = {};
    if (sortBy === 'rating') {
      sortOptions['readingStats.averageRating'] = sortOrder === 'desc' ? -1 : 1;
    } else if (sortBy === 'popularity') {
      sortOptions['readingStats.totalReads'] = sortOrder === 'desc' ? -1 : 1;
    } else {
      sortOptions[sortBy] = sortOrder === 'desc' ? -1 : 1;
    }

    // Execute query with pagination
    const books = await Book.find(filter)
      .select('-chapters.content -chapters.contentAmharic') // Exclude full content for listing
      .sort(sortOptions)
      .limit(limit * 1)
      .skip((page - 1) * limit);

    // Get total count for pagination
    const total = await Book.countDocuments(filter);

    res.status(200).json({
      success: true,
      count: books.length,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      },
      data: books.map(book => book.getPreview())
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single book with full content
// @route   GET /api/books/:id
// @access  Public
exports.getBook = async (req, res, next) => {
  try {
    const book = await Book.findById(req.params.id);
    
    if (!book) {
      return res.status(404).json({
        success: false,
        message: 'Book not found'
      });
    }

    // Increment read count
    await book.updateReadingStats();

    res.status(200).json({
      success: true,
      data: book
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get book chapters
// @route   GET /api/books/:id/chapters
// @access  Public
exports.getBookChapters = async (req, res, next) => {
  try {
    const book = await Book.findById(req.params.id).select('chapters title');
    
    if (!book) {
      return res.status(404).json({
        success: false,
        message: 'Book not found'
      });
    }

    res.status(200).json({
      success: true,
      data: {
        bookTitle: book.title,
        chapters: book.chapters.map(chapter => ({
          chapterNumber: chapter.chapterNumber,
          chapterTitle: chapter.chapterTitle,
          chapterTitleAmharic: chapter.chapterTitleAmharic,
          summary: chapter.summary
        }))
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get specific chapter content
// @route   GET /api/books/:id/chapters/:chapterNumber
// @access  Public
exports.getChapter = async (req, res, next) => {
  try {
    const book = await Book.findById(req.params.id);
    const chapterNumber = parseInt(req.params.chapterNumber);

    if (!book) {
      return res.status(404).json({
        success: false,
        message: 'Book not found'
      });
    }

    const chapter = book.chapters.find(ch => ch.chapterNumber === chapterNumber);
    
    if (!chapter) {
      return res.status(404).json({
        success: false,
        message: 'Chapter not found'
      });
    }

    res.status(200).json({
      success: true,
      data: {
        bookTitle: book.title,
        bookId: book._id,
        chapter
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Rate a book
// @route   POST /api/books/:id/rate
// @access  Private
exports.rateBook = async (req, res, next) => {
  try {
    const { rating, review } = req.body;
    const bookId = req.params.id;
    const userId = req.user.id;

    if (rating < 1 || rating > 5) {
      return res.status(400).json({
        success: false,
        message: 'Rating must be between 1 and 5'
      });
    }

    const book = await Book.findById(bookId);
    
    if (!book) {
      return res.status(404).json({
        success: false,
        message: 'Book not found'
      });
    }

    // Update book rating stats
    await book.updateReadingStats(rating);

    // Here you could also create a separate Review model to store individual reviews
    // For now, we're just updating the aggregate rating

    res.status(200).json({
      success: true,
      message: 'Book rated successfully',
      data: {
        averageRating: book.readingStats.averageRating,
        totalRatings: book.readingStats.totalRatings
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get featured books
// @route   GET /api/books/featured
// @access  Public
exports.getFeaturedBooks = async (req, res, next) => {
  try {
    const books = await Book.getFeatured();
    
    res.status(200).json({
      success: true,
      count: books.length,
      data: books.map(book => book.getPreview())
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get books by category
// @route   GET /api/books/category/:category
// @access  Public
exports.getBooksByCategory = async (req, res, next) => {
  try {
    const books = await Book.getByCategory(req.params.category);
    
    res.status(200).json({
      success: true,
      count: books.length,
      data: books.map(book => book.getPreview())
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Search books with advanced filters
// @route   GET /api/books/search
// @access  Public
exports.searchBooks = async (req, res, next) => {
  try {
    const { q, category, language, difficulty } = req.query;

    if (!q) {
      return res.status(400).json({
        success: false,
        message: 'Search query is required'
      });
    }

    let filter = { isPublished: true };
    
    if (category) filter.category = category;
    if (language) filter.language = language;
    if (difficulty) filter.difficultyLevel = difficulty;

    // Text search with filters
    const books = await Book.find({
      ...filter,
      $text: { $search: q }
    })
    .select('-chapters.content -chapters.contentAmharic')
    .sort({ score: { $meta: 'textScore' } })
    .limit(20);

    res.status(200).json({
      success: true,
      count: books.length,
      data: books.map(book => book.getPreview())
    });
  } catch (error) {
    next(error);
  }
};