const CommunityPost = require('../models/CommunityPost');
const Comment = require('../models/Comment');
const UserReputation = require('../models/UserReputation');
const User = require('../models/User');

// @desc    Create a new post
// @route   POST /api/community/posts
// @access  Private
exports.createPost = async (req, res, next) => {
  try {
    const {
      title,
      titleAmharic,
      content,
      contentAmharic,
      type,
      category,
      tags,
      verseReference,
      language
    } = req.body;

    const post = await CommunityPost.create({
      title,
      titleAmharic,
      content,
      contentAmharic,
      type,
      category,
      tags,
      verseReference,
      language,
      author: req.user.id
    });

    await post.populate('author', 'firstName lastName profileImage isVerified verificationLevel reputation');

    // Add reputation points for creating content
    const reputation = await UserReputation.ensureReputation(req.user.id);
    await reputation.addReputation(
      5,
      'post_created',
      post._id,
      'Created a community post'
    );

    res.status(201).json({
      success: true,
      message: 'Post created successfully',
      data: post
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all posts with filtering and pagination
// @route   GET /api/community/posts
// @access  Public
exports.getPosts = async (req, res, next) => {
  try {
    const {
      type,
      category,
      author,
      tags,
      answered,
      page = 1,
      limit = 10,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;

    // Build filter object
    const filter = { status: 'active' };
    
    if (type) filter.type = type;
    if (category) filter.category = category;
    if (author) filter.author = author;
    if (tags) filter.tags = { $in: tags.split(',') };
    if (answered !== undefined) filter.isAnswered = answered === 'true';

    // Sort options
    const sortOptions = {};
    if (sortBy === 'popular') {
      sortOptions['stats.upvotes'] = sortOrder === 'desc' ? -1 : 1;
    } else if (sortBy === 'views') {
      sortOptions['stats.views'] = sortOrder === 'desc' ? -1 : 1;
    } else {
      sortOptions[sortBy] = sortOrder === 'desc' ? -1 : 1;
    }

    // Execute query with pagination
    const posts = await CommunityPost.find(filter)
      .populate('author', 'firstName lastName profileImage isVerified verificationLevel reputation')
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

// @desc    Get single post
// @route   GET /api/community/posts/:id
// @access  Public
exports.getPost = async (req, res, next) => {
  try {
    const post = await CommunityPost.findById(req.params.id)
      .populate('author', 'firstName lastName profileImage isVerified verificationLevel reputation')
      .populate('acceptedAnswer');

    if (!post) {
      return res.status(404).json({
        success: false,
        message: 'Post not found'
      });
    }

    // Increment view count
    await post.incrementViews();

    res.status(200).json({
      success: true,
      data: post
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update post
// @route   PUT /api/community/posts/:id
// @access  Private
exports.updatePost = async (req, res, next) => {
  try {
    let post = await CommunityPost.findById(req.params.id);

    if (!post) {
      return res.status(404).json({
        success: false,
        message: 'Post not found'
      });
    }

    // Make sure user is post author
    if (post.author.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update this post'
      });
    }

    post = await CommunityPost.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true
    }).populate('author', 'firstName lastName profileImage isVerified verificationLevel reputation');

    res.status(200).json({
      success: true,
      message: 'Post updated successfully',
      data: post
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete post
// @route   DELETE /api/community/posts/:id
// @access  Private
exports.deletePost = async (req, res, next) => {
  try {
    const post = await CommunityPost.findById(req.params.id);

    if (!post) {
      return res.status(404).json({
        success: false,
        message: 'Post not found'
      });
    }

    // Make sure user is post author or admin
    if (post.author.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to delete this post'
      });
    }

    await CommunityPost.findByIdAndUpdate(req.params.id, { status: 'removed' });

    res.status(200).json({
      success: true,
      message: 'Post deleted successfully'
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Vote on a post
// @route   POST /api/community/posts/:id/vote
// @access  Private
exports.votePost = async (req, res, next) => {
  try {
    const { voteType } = req.body;
    const post = await CommunityPost.findById(req.params.id);

    if (!post) {
      return res.status(404).json({
        success: false,
        message: 'Post not found'
      });
    }

    // Check if user is trying to vote on their own post
    if (post.author.toString() === req.user.id) {
      return res.status(400).json({
        success: false,
        message: 'Cannot vote on your own post'
      });
    }

    await post.addVote(req.user.id, voteType);

    // Add reputation to post author for upvotes
    if (voteType === 'upvote') {
      const reputation = await UserReputation.ensureReputation(post.author);
      await reputation.addReputation(
        2,
        'answer_upvoted',
        post._id,
        'Post received an upvote'
      );
    }

    res.status(200).json({
      success: true,
      message: 'Vote recorded successfully',
      data: {
        upvotes: post.stats.upvotes,
        downvotes: post.stats.downvotes,
        netVotes: post.netVotes
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create a comment
// @route   POST /api/community/comments
// @access  Private
exports.createComment = async (req, res, next) => {
  try {
    const {
      content,
      contentAmharic,
      postId,
      parentComment,
      verseReference,
      language,
      isAnswer = false
    } = req.body;

    const comment = await Comment.create({
      content,
      contentAmharic,
      post: postId,
      parentComment,
      verseReference,
      language,
      isAnswer,
      author: req.user.id
    });

    await comment.populate('author', 'firstName lastName profileImage isVerified verificationLevel reputation');

    // Update post comment count
    await CommunityPost.findByIdAndUpdate(postId, {
      $inc: { 'stats.commentCount': 1 }
    });

    // If this is an answer to a question, update answer count
    if (isAnswer) {
      await CommunityPost.findByIdAndUpdate(postId, {
        $inc: { 'stats.answerCount': 1 }
      });

      // Add reputation for answering
      const reputation = await UserReputation.ensureReputation(req.user.id);
      await reputation.addReputation(
        5,
        'question_asked',
        comment._id,
        'Answered a question'
      );
    }

    res.status(201).json({
      success: true,
      message: 'Comment created successfully',
      data: comment
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get comments for a post
// @route   GET /api/community/posts/:postId/comments
// @access  Public
exports.getComments = async (req, res, next) => {
  try {
    const { page = 1, limit = 20 } = req.query;

    const comments = await Comment.getByPost(req.params.postId, page, limit);

    // Get replies for each comment
    const commentsWithReplies = await Promise.all(
      comments.map(async (comment) => {
        const replies = await Comment.getReplies(comment._id);
        return {
          ...comment.toObject(),
          replies
        };
      })
    );

    res.status(200).json({
      success: true,
      count: comments.length,
      data: commentsWithReplies
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Vote on a comment
// @route   POST /api/community/comments/:id/vote
// @access  Private
exports.voteComment = async (req, res, next) => {
  try {
    const { voteType } = req.body;
    const comment = await Comment.findById(req.params.id);

    if (!comment) {
      return res.status(404).json({
        success: false,
        message: 'Comment not found'
      });
    }

    // Check if user is trying to vote on their own comment
    if (comment.author.toString() === req.user.id) {
      return res.status(400).json({
        success: false,
        message: 'Cannot vote on your own comment'
      });
    }

    await comment.addVote(req.user.id, voteType);

    // Add reputation to comment author for upvotes
    if (voteType === 'upvote') {
      const reputation = await UserReputation.ensureReputation(comment.author);
      await reputation.addReputation(
        10,
        'answer_upvoted',
        comment._id,
        'Answer received an upvote'
      );
    }

    res.status(200).json({
      success: true,
      message: 'Vote recorded successfully',
      data: {
        upvotes: comment.stats.upvotes,
        downvotes: comment.stats.downvotes,
        netVotes: comment.netVotes
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Accept an answer
// @route   POST /api/community/comments/:id/accept
// @access  Private
exports.acceptAnswer = async (req, res, next) => {
  try {
    const comment = await Comment.findById(req.params.id)
      .populate('post');

    if (!comment) {
      return res.status(404).json({
        success: false,
        message: 'Comment not found'
      });
    }

    // Check if user is the post author
    if (comment.post.author.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Only the post author can accept answers'
      });
    }

    // Check if comment is an answer
    if (!comment.isAnswer) {
      return res.status(400).json({
        success: false,
        message: 'Only answers can be accepted'
      });
    }

    // Unaccept previously accepted answer if any
    await Comment.updateMany(
      { 
        post: comment.post._id, 
        isAccepted: true 
      },
      { 
        isAccepted: false,
        acceptedAt: null 
      }
    );

    // Accept this answer
    await comment.markAsAccepted();

    // Update post
    await CommunityPost.findByIdAndUpdate(comment.post._id, {
      isAnswered: true,
      acceptedAnswer: comment._id
    });

    // Add reputation to answer author
    const reputation = await UserReputation.ensureReputation(comment.author);
    await reputation.addReputation(
      15,
      'answer_accepted',
      comment._id,
      'Answer was accepted by question author'
    );

    res.status(200).json({
      success: true,
      message: 'Answer accepted successfully',
      data: comment
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get user reputation
// @route   GET /api/community/reputation/:userId
// @access  Public
exports.getUserReputation = async (req, res, next) => {
  try {
    const reputation = await UserReputation.getUserReputation(req.params.userId);

    if (!reputation) {
      return res.status(404).json({
        success: false,
        message: 'Reputation record not found'
      });
    }

    res.status(200).json({
      success: true,
      data: reputation
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get reputation leaderboard
// @route   GET /api/community/leaderboard
// @access  Public
exports.getLeaderboard = async (req, res, next) => {
  try {
    const { limit = 10 } = req.query;

    const leaderboard = await UserReputation.getLeaderboard(limit);

    res.status(200).json({
      success: true,
      count: leaderboard.length,
      data: leaderboard
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Search community posts
// @route   GET /api/community/search
// @access  Public
exports.searchPosts = async (req, res, next) => {
  try {
    const { q, category, type } = req.query;

    if (!q) {
      return res.status(400).json({
        success: false,
        message: 'Search query is required'
      });
    }

    let filter = { status: 'active' };
    if (category) filter.category = category;
    if (type) filter.type = type;

    const posts = await CommunityPost.searchPosts(q, category);

    res.status(200).json({
      success: true,
      count: posts.length,
      data: posts
    });
  } catch (error) {
    next(error);
  }
};