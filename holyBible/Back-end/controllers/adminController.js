const User = require('../models/User');
const Book = require('../models/Book');
const CommunityPost = require('../models/CommunityPost');
const Comment = require('../models/Comment');
const AdminStats = require('../models/AdminStats');
const UserReputation = require('../models/UserReputation');

// @desc    Get admin dashboard statistics
// @route   GET /api/admin/dashboard
// @access  Private/Admin
exports.getDashboardStats = async (req, res, next) => {
  try {
    // Get or create latest stats
    let stats = await AdminStats.findOne().sort({ date: -1 });
    
    if (!stats) {
      stats = new AdminStats();
    }
    
    // Update stats with latest data
    await stats.updateStats();

    // Get recent activities
    const recentUsers = await User.find()
      .select('firstName lastName email createdAt isVerified')
      .sort({ createdAt: -1 })
      .limit(5);

    const recentBooks = await Book.find()
      .select('title author isPublished createdAt')
      .populate('uploadedBy', 'firstName lastName')
      .sort({ createdAt: -1 })
      .limit(5);

    const recentPosts = await CommunityPost.find({ status: 'active' })
      .select('title type author createdAt stats')
      .populate('author', 'firstName lastName')
      .sort({ createdAt: -1 })
      .limit(5);

    res.status(200).json({
      success: true,
      data: {
        stats,
        recentActivities: {
          users: recentUsers,
          books: recentBooks,
          posts: recentPosts
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all users with pagination and filtering
// @route   GET /api/admin/users
// @access  Private/Admin
exports.getUsers = async (req, res, next) => {
  try {
    const {
      page = 1,
      limit = 10,
      search,
      role,
      isVerified,
      isActive,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;

    // Build filter object
    const filter = {};
    
    if (search) {
      filter.$or = [
        { firstName: { $regex: search, $options: 'i' } },
        { lastName: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } }
      ];
    }
    
    if (role) filter.role = role;
    if (isVerified !== undefined) filter.isVerified = isVerified === 'true';
    if (isActive !== undefined) filter.isActive = isActive === 'true';

    // Sort options
    const sortOptions = {};
    sortOptions[sortBy] = sortOrder === 'desc' ? -1 : 1;

    // Execute query with pagination
    const users = await User.find(filter)
      .select('-password')
      .sort(sortOptions)
      .limit(limit * 1)
      .skip((page - 1) * limit);

    // Get total count for pagination
    const total = await User.countDocuments(filter);

    res.status(200).json({
      success: true,
      count: users.length,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      },
      data: users
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get user details
// @route   GET /api/admin/users/:id
// @access  Private/Admin
exports.getUser = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id)
      .select('-password');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Get user's reputation
    const reputation = await UserReputation.findOne({ user: req.params.id });
    
    // Get user's activities
    const userPosts = await CommunityPost.find({ author: req.params.id })
      .select('title type createdAt stats')
      .sort({ createdAt: -1 })
      .limit(10);

    const userBooks = await Book.find({ uploadedBy: req.params.id })
      .select('title isPublished createdAt')
      .sort({ createdAt: -1 })
      .limit(10);

    res.status(200).json({
      success: true,
      data: {
        user,
        reputation,
        activities: {
          posts: userPosts,
          books: userBooks
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update user role or status
// @route   PUT /api/admin/users/:id
// @access  Private/Admin
exports.updateUser = async (req, res, next) => {
  try {
    const { role, isVerified, isActive, verificationLevel, verificationScore } = req.body;

    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Prevent admins from modifying other admins
    if (user.role === 'admin' && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Cannot modify other admin users'
      });
    }

    // Update allowed fields
    const updateFields = {};
    if (role && ['user', 'moderator', 'admin'].includes(role)) {
      updateFields.role = role;
    }
    if (isVerified !== undefined) updateFields.isVerified = isVerified;
    if (isActive !== undefined) updateFields.isActive = isActive;
    if (verificationLevel) updateFields.verificationLevel = verificationLevel;
    if (verificationScore !== undefined) updateFields.verificationScore = verificationScore;

    const updatedUser = await User.findByIdAndUpdate(
      req.params.id,
      updateFields,
      { new: true, runValidators: true }
    ).select('-password');

    res.status(200).json({
      success: true,
      message: 'User updated successfully',
      data: updatedUser
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all books with admin filters
// @route   GET /api/admin/books
// @access  Private/Admin
exports.getBooks = async (req, res, next) => {
  try {
    const {
      page = 1,
      limit = 10,
      search,
      category,
      language,
      isPublished,
      isFeatured,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;

    // Build filter object
    const filter = {};
    
    if (search) {
      filter.$or = [
        { title: { $regex: search, $options: 'i' } },
        { author: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } }
      ];
    }
    
    if (category) filter.category = category;
    if (language) filter.language = language;
    if (isPublished !== undefined) filter.isPublished = isPublished === 'true';
    if (isFeatured !== undefined) filter.isFeatured = isFeatured === 'true';

    // Sort options
    const sortOptions = {};
    if (sortBy === 'popularity') {
      sortOptions['readingStats.totalReads'] = sortOrder === 'desc' ? -1 : 1;
    } else if (sortBy === 'rating') {
      sortOptions['readingStats.averageRating'] = sortOrder === 'desc' ? -1 : 1;
    } else {
      sortOptions[sortBy] = sortOrder === 'desc' ? -1 : 1;
    }

    // Execute query with pagination
    const books = await Book.find(filter)
      .populate('uploadedBy', 'firstName lastName email')
      .populate('approvedBy', 'firstName lastName')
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
      data: books
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update book status
// @route   PUT /api/admin/books/:id
// @access  Private/Admin
exports.updateBook = async (req, res, next) => {
  try {
    const { isPublished, isFeatured, status } = req.body;

    const book = await Book.findById(req.params.id);

    if (!book) {
      return res.status(404).json({
        success: false,
        message: 'Book not found'
      });
    }

    const updateFields = {};
    if (isPublished !== undefined) updateFields.isPublished = isPublished;
    if (isFeatured !== undefined) updateFields.isFeatured = isFeatured;
    
    // If publishing, set approved by
    if (isPublished === true && !book.isPublished) {
      updateFields.approvedBy = req.user.id;
    }

    const updatedBook = await Book.findByIdAndUpdate(
      req.params.id,
      updateFields,
      { new: true, runValidators: true }
    ).populate('uploadedBy', 'firstName lastName email')
     .populate('approvedBy', 'firstName lastName');

    res.status(200).json({
      success: true,
      message: 'Book updated successfully',
      data: updatedBook
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete book
// @route   DELETE /api/admin/books/:id
// @access  Private/Admin
exports.deleteBook = async (req, res, next) => {
  try {
    const book = await Book.findById(req.params.id);

    if (!book) {
      return res.status(404).json({
        success: false,
        message: 'Book not found'
      });
    }

    await Book.findByIdAndDelete(req.params.id);

    res.status(200).json({
      success: true,
      message: 'Book deleted successfully'
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get community posts for moderation
// @route   GET /api/admin/posts
// @access  Private/Moderator
exports.getPosts = async (req, res, next) => {
  try {
    const {
      page = 1,
      limit = 10,
      search,
      type,
      category,
      status,
      isAnswered,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;

    // Build filter object
    const filter = {};
    
    if (search) {
      filter.$or = [
        { title: { $regex: search, $options: 'i' } },
        { content: { $regex: search, $options: 'i' } }
      ];
    }
    
    if (type) filter.type = type;
    if (category) filter.category = category;
    if (status) filter.status = status;
    if (isAnswered !== undefined) filter.isAnswered = isAnswered === 'true';

    // Sort options
    const sortOptions = {};
    sortOptions[sortBy] = sortOrder === 'desc' ? -1 : 1;

    // Execute query with pagination
    const posts = await CommunityPost.find(filter)
      .populate('author', 'firstName lastName email isVerified')
      .sort(sortOptions)
      .limit(limit * 1)
      .skip((page - 1) * limit);

    // Get total count for pagination
    const total = await CommunityPost.countDocuments(filter);

    res.status(200).json({
      success: true,
      count: posts.length,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      },
      data: posts
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Moderate post
// @route   PUT /api/admin/posts/:id
// @access  Private/Moderator
exports.moderatePost = async (req, res, next) => {
  try {
    const { status, isFeatured } = req.body;

    const post = await CommunityPost.findById(req.params.id);

    if (!post) {
      return res.status(404).json({
        success: false,
        message: 'Post not found'
      });
    }

    const updateFields = {};
    if (status) updateFields.status = status;
    if (isFeatured !== undefined) updateFields.isFeatured = isFeatured;

    const updatedPost = await CommunityPost.findByIdAndUpdate(
      req.params.id,
      updateFields,
      { new: true, runValidators: true }
    ).populate('author', 'firstName lastName email');

    res.status(200).json({
      success: true,
      message: 'Post moderated successfully',
      data: updatedPost
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get comments for moderation
// @route   GET /api/admin/comments
// @access  Private/Moderator
exports.getComments = async (req, res, next) => {
  try {
    const {
      page = 1,
      limit = 10,
      search,
      status,
      isAnswer,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;

    // Build filter object
    const filter = {};
    
    if (search) {
      filter.content = { $regex: search, $options: 'i' };
    }
    
    if (status) filter.status = status;
    if (isAnswer !== undefined) filter.isAnswer = isAnswer === 'true';

    // Execute query with pagination
    const comments = await Comment.find(filter)
      .populate('author', 'firstName lastName email isVerified')
      .populate('post', 'title')
      .sort({ [sortBy]: sortOrder === 'desc' ? -1 : 1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    // Get total count for pagination
    const total = await Comment.countDocuments(filter);

    res.status(200).json({
      success: true,
      count: comments.length,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      },
      data: comments
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Moderate comment
// @route   PUT /api/admin/comments/:id
// @access  Private/Moderator
exports.moderateComment = async (req, res, next) => {
  try {
    const { status } = req.body;

    const comment = await Comment.findById(req.params.id);

    if (!comment) {
      return res.status(404).json({
        success: false,
        message: 'Comment not found'
      });
    }

    const updatedComment = await Comment.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true, runValidators: true }
    ).populate('author', 'firstName lastName email')
     .populate('post', 'title');

    res.status(200).json({
      success: true,
      message: 'Comment moderated successfully',
      data: updatedComment
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get system analytics
// @route   GET /api/admin/analytics
// @access  Private/Admin
exports.getAnalytics = async (req, res, next) => {
  try {
    const { period = 'monthly', startDate, endDate } = req.query;

    let dateFilter = {};
    
    if (startDate && endDate) {
      dateFilter = {
        date: {
          $gte: new Date(startDate),
          $lte: new Date(endDate)
        }
      };
    } else {
      // Default to last 30 days
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      
      dateFilter = {
        date: { $gte: thirtyDaysAgo }
      };
    }

    const stats = await AdminStats.find({
      ...dateFilter,
      period
    }).sort({ date: 1 });

    // Calculate growth metrics
    const growthMetrics = await calculateGrowthMetrics();

    res.status(200).json({
      success: true,
      data: {
        timeline: stats,
        growth: growthMetrics
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Generate report
// @route   POST /api/admin/reports
// @access  Private/Admin
exports.generateReport = async (req, res, next) => {
  try {
    const { reportType, startDate, endDate, format = 'json' } = req.body;

    const report = await generateReportData(reportType, startDate, endDate);

    if (format === 'csv') {
      // Convert to CSV format
      const csvData = convertToCSV(report);
      
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename=report-${Date.now()}.csv`);
      
      return res.send(csvData);
    }

    res.status(200).json({
      success: true,
      data: report
    });
  } catch (error) {
    next(error);
  }
};

// Helper functions
async function calculateGrowthMetrics() {
  const User = require('./User');
  const Book = require('./Book');
  const CommunityPost = require('./CommunityPost');

  const now = new Date();
  const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const twoMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 2, 1);

  // User growth
  const currentUsers = await User.countDocuments({ createdAt: { $gte: lastMonth } });
  const previousUsers = await User.countDocuments({ 
    createdAt: { $gte: twoMonthsAgo, $lt: lastMonth } 
  });
  const userGrowth = previousUsers > 0 ? ((currentUsers - previousUsers) / previousUsers) * 100 : 0;

  // Content growth
  const currentBooks = await Book.countDocuments({ createdAt: { $gte: lastMonth } });
  const previousBooks = await Book.countDocuments({ 
    createdAt: { $gte: twoMonthsAgo, $lt: lastMonth } 
  });
  const bookGrowth = previousBooks > 0 ? ((currentBooks - previousBooks) / previousBooks) * 100 : 0;

  // Engagement growth
  const currentPosts = await CommunityPost.countDocuments({ createdAt: { $gte: lastMonth } });
  const previousPosts = await CommunityPost.countDocuments({ 
    createdAt: { $gte: twoMonthsAgo, $lt: lastMonth } 
  });
  const postGrowth = previousPosts > 0 ? ((currentPosts - previousPosts) / previousPosts) * 100 : 0;

  return {
    userGrowth: Math.round(userGrowth * 100) / 100,
    bookGrowth: Math.round(bookGrowth * 100) / 100,
    engagementGrowth: Math.round(postGrowth * 100) / 100
  };
}

async function generateReportData(reportType, startDate, endDate) {
  const dateFilter = {
    createdAt: {
      $gte: new Date(startDate),
      $lte: new Date(endDate)
    }
  };

  switch (reportType) {
    case 'user-registration':
      const users = await User.find(dateFilter).select('firstName lastName email createdAt isVerified');
      return {
        type: 'user-registration',
        period: { startDate, endDate },
        total: users.length,
        verified: users.filter(u => u.isVerified).length,
        data: users
      };

    case 'book-uploads':
      const books = await Book.find(dateFilter)
        .populate('uploadedBy', 'firstName lastName')
        .select('title author category language isPublished createdAt');
      return {
        type: 'book-uploads',
        period: { startDate, endDate },
        total: books.length,
        published: books.filter(b => b.isPublished).length,
        byCategory: groupBy(books, 'category'),
        data: books
      };

    case 'community-activity':
      const posts = await CommunityPost.find(dateFilter)
        .populate('author', 'firstName lastName')
        .select('title type category stats createdAt');
      
      const comments = await Comment.find(dateFilter).countDocuments();
      
      return {
        type: 'community-activity',
        period: { startDate, endDate },
        posts: posts.length,
        comments,
        postsByType: groupBy(posts, 'type'),
        data: posts
      };

    default:
      throw new Error('Invalid report type');
  }
}

function groupBy(array, key) {
  return array.reduce((groups, item) => {
    const group = item[key];
    groups[group] = groups[group] || [];
    groups[group].push(item);
    return groups;
  }, {});
}

function convertToCSV(report) {
  // Simple CSV conversion implementation
  // In a real application, you'd use a proper CSV library
  const headers = Object.keys(report.data[0] || {});
  const csvRows = [headers.join(',')];
  
  for (const row of report.data) {
    const values = headers.map(header => {
      const value = row[header];
      return typeof value === 'string' ? `"${value.replace(/"/g, '""')}"` : value;
    });
    csvRows.push(values.join(','));
  }
  
  return csvRows.join('\n');
}