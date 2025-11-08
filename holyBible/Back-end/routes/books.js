const express = require('express');
const {
  getBooks,
  getBook,
  getBookChapters,
  getChapter,
  rateBook,
  getFeaturedBooks,
  getBooksByCategory,
  searchBooks
} = require('../controllers/bookController');
const { protect, optionalAuth } = require('../middleware/auth');

const router = express.Router();

// Public routes
router.get('/', getBooks);
router.get('/featured', getFeaturedBooks);
router.get('/category/:category', getBooksByCategory);
router.get('/search', searchBooks);
router.get('/:id', getBook);
router.get('/:id/chapters', getBookChapters);
router.get('/:id/chapters/:chapterNumber', getChapter);

// Protected routes
router.use(protect);
router.post('/:id/rate', rateBook);

module.exports = router;