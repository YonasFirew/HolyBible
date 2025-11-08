const express = require('express');
const {
  addBookmark,
  getBookmarks,
  deleteBookmark,
  addHighlight,
  getHighlights,
  deleteHighlight,
  addCrossReference,
  getCrossReferences,
  getReadingStats
} = require('../controllers/readingController');
const { protect } = require('../middleware/auth');

const router = express.Router();

// All routes are protected
router.use(protect);

// Bookmark routes
router.post('/bookmark', addBookmark);
router.get('/bookmarks', getBookmarks);
router.delete('/bookmarks/:id', deleteBookmark);

// Highlight routes
router.post('/highlight', addHighlight);
router.get('/highlights/:bookId', getHighlights);
router.delete('/highlights/:id', deleteHighlight);

// Cross-reference routes
router.post('/cross-reference', addCrossReference);
router.get('/cross-references', getCrossReferences);

// Reading statistics
router.get('/stats', getReadingStats);

module.exports = router;