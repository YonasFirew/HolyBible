const express = require('express');
const {
  getDashboardStats,
  getUsers,
  getUser,
  updateUser,
  getBooks,
  updateBook,
  deleteBook,
  getPosts,
  moderatePost,
  getComments,
  moderateComment,
  getAnalytics,
  generateReport
} = require('../controllers/adminController');
const { adminProtect, strictAdmin, moderatorOrAdmin } = require('../middleware/admin');

const router = express.Router();

// All routes require admin privileges
router.use(adminProtect);

// Dashboard
router.get('/dashboard', getDashboardStats);

// User Management
router.get('/users', getUsers);
router.get('/users/:id', getUser);
router.put('/users/:id', updateUser);

// Book Management
router.get('/books', getBooks);
router.put('/books/:id', updateBook);
router.delete('/books/:id', strictAdmin, deleteBook);

// Content Moderation
router.get('/posts', moderatorOrAdmin, getPosts);
router.put('/posts/:id', moderatorOrAdmin, moderatePost);
router.get('/comments', moderatorOrAdmin, getComments);
router.put('/comments/:id', moderatorOrAdmin, moderateComment);

// Analytics & Reports
router.get('/analytics', getAnalytics);
router.post('/reports', strictAdmin, generateReport);

module.exports = router;