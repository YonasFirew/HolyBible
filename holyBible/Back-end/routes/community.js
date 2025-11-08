const express = require('express');
const {
  createPost,
  getPosts,
  getPost,
  updatePost,
  deletePost,
  votePost,
  createComment,
  getComments,
  voteComment,
  acceptAnswer,
  getUserReputation,
  getLeaderboard,
  searchPosts
} = require('../controllers/communityController');
const { protect, optionalAuth } = require('../middleware/auth');

const router = express.Router();

// Public routes
router.get('/posts', getPosts);
router.get('/posts/:id', getPost);
router.get('/posts/:postId/comments', getComments);
router.get('/reputation/:userId', getUserReputation);
router.get('/leaderboard', getLeaderboard);
router.get('/search', searchPosts);

// Protected routes
router.use(protect);

router.post('/posts', createPost);
router.put('/posts/:id', updatePost);
router.delete('/posts/:id', deletePost);
router.post('/posts/:id/vote', votePost);

router.post('/comments', createComment);
router.post('/comments/:id/vote', voteComment);
router.post('/comments/:id/accept', acceptAnswer);

module.exports = router;