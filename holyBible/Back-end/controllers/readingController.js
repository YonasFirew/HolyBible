const Bookmark = require('../models/Bookmark');
const Highlight = require('../models/Highlight');
const CrossReference = require('../models/CrossReference');
const Book = require('../models/Book');

// @desc    Add bookmark
// @route   POST /api/reading/bookmark
// @access  Private
exports.addBookmark = async (req, res, next) => {
  try {
    const { bookId, chapter, verse, note, tags, isPublic } = req.body;

    // Check if bookmark already exists
    const existingBookmark = await Bookmark.findOne({
      user: req.user.id,
      book: bookId,
      chapter,
      verse
    });

    if (existingBookmark) {
      return res.status(400).json({
        success: false,
        message: 'Bookmark already exists for this verse'
      });
    }

    const bookmark = await Bookmark.create({
      user: req.user.id,
      book: bookId,
      chapter,
      verse,
      note,
      tags,
      isPublic
    });

    await bookmark.populate('book', 'title titleAmharic author coverImage');

    res.status(201).json({
      success: true,
      message: 'Bookmark added successfully',
      data: bookmark
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get user's bookmarks
// @route   GET /api/reading/bookmarks
// @access  Private
exports.getBookmarks = async (req, res, next) => {
  try {
    const { bookId } = req.query;

    const bookmarks = await Bookmark.getUserBookmarks(req.user.id, bookId);

    res.status(200).json({
      success: true,
      count: bookmarks.length,
      data: bookmarks
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete bookmark
// @route   DELETE /api/reading/bookmarks/:id
// @access  Private
exports.deleteBookmark = async (req, res, next) => {
  try {
    const bookmark = await Bookmark.findById(req.params.id);

    if (!bookmark) {
      return res.status(404).json({
        success: false,
        message: 'Bookmark not found'
      });
    }

    // Make sure user owns the bookmark
    if (bookmark.user.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to delete this bookmark'
      });
    }

    await Bookmark.findByIdAndDelete(req.params.id);

    res.status(200).json({
      success: true,
      message: 'Bookmark deleted successfully'
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Add highlight
// @route   POST /api/reading/highlight
// @access  Private
exports.addHighlight = async (req, res, next) => {
  try {
    const { 
      bookId, 
      chapter, 
      startVerse, 
      endVerse, 
      highlightedText, 
      color, 
      note, 
      isPublic 
    } = req.body;

    const highlight = await Highlight.create({
      user: req.user.id,
      book: bookId,
      chapter,
      startVerse,
      endVerse,
      highlightedText,
      color,
      note,
      isPublic
    });

    await highlight.populate('book', 'title titleAmharic author');

    res.status(201).json({
      success: true,
      message: 'Text highlighted successfully',
      data: highlight
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get user's highlights for a book
// @route   GET /api/reading/highlights/:bookId
// @access  Private
exports.getHighlights = async (req, res, next) => {
  try {
    const highlights = await Highlight.getUserHighlights(
      req.user.id, 
      req.params.bookId
    );

    res.status(200).json({
      success: true,
      count: highlights.length,
      data: highlights
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete highlight
// @route   DELETE /api/reading/highlights/:id
// @access  Private
exports.deleteHighlight = async (req, res, next) => {
  try {
    const highlight = await Highlight.findById(req.params.id);

    if (!highlight) {
      return res.status(404).json({
        success: false,
        message: 'Highlight not found'
      });
    }

    // Make sure user owns the highlight
    if (highlight.user.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to delete this highlight'
      });
    }

    await Highlight.findByIdAndDelete(req.params.id);

    res.status(200).json({
      success: true,
      message: 'Highlight deleted successfully'
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Add cross-reference
// @route   POST /api/reading/cross-reference
// @access  Private
exports.addCrossReference = async (req, res, next) => {
  try {
    const {
      sourceBookId,
      sourceChapter,
      sourceVerse,
      targetBookId,
      targetChapter,
      targetVerse,
      referenceType,
      explanation
    } = req.body;

    const crossReference = await CrossReference.create({
      sourceBook: sourceBookId,
      sourceChapter,
      sourceVerse,
      targetBook: targetBookId,
      targetChapter,
      targetVerse,
      referenceType,
      explanation,
      addedBy: req.user.id
    });

    await crossReference.populate('sourceBook', 'title titleAmharic');
    await crossReference.populate('targetBook', 'title titleAmharic');

    res.status(201).json({
      success: true,
      message: 'Cross-reference added successfully',
      data: crossReference
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get cross-references for a verse
// @route   GET /api/reading/cross-references
// @access  Public
exports.getCrossReferences = async (req, res, next) => {
  try {
    const { bookId, chapter, verse } = req.query;

    if (!bookId || !chapter || !verse) {
      return res.status(400).json({
        success: false,
        message: 'Book ID, chapter, and verse are required'
      });
    }

    const references = await CrossReference.getVerseReferences(
      bookId, 
      chapter, 
      verse
    );

    res.status(200).json({
      success: true,
      count: references.length,
      data: references
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get user's reading statistics
// @route   GET /api/reading/stats
// @access  Private
exports.getReadingStats = async (req, res, next) => {
  try {
    const bookmarksCount = await Bookmark.countDocuments({ user: req.user.id });
    const highlightsCount = await Highlight.countDocuments({ user: req.user.id });
    const crossReferencesCount = await CrossReference.countDocuments({ addedBy: req.user.id });

    // Get books with reading progress (you might want to create a separate ReadingProgress model)
    const recentBookmarks = await Bookmark.find({ user: req.user.id })
      .populate('book', 'title coverImage')
      .sort({ createdAt: -1 })
      .limit(5);

    res.status(200).json({
      success: true,
      data: {
        bookmarksCount,
        highlightsCount,
        crossReferencesCount,
        recentActivity: recentBookmarks
      }
    });
  } catch (error) {
    next(error);
  }
};