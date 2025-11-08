module.exports = {
    // User roles and permissions
    ROLES: {
      USER: 'user',
      MODERATOR: 'moderator',
      ADMIN: 'admin'
    },
  
    // Verification levels
    VERIFICATION_LEVELS: {
      NONE: 'none',
      BEGINNER: 'beginner',
      INTERMEDIATE: 'intermediate',
      ADVANCED: 'advanced',
      EXPERT: 'expert'
    },
  
    // Book categories
    BOOK_CATEGORIES: [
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
    ],
  
    // Post types
    POST_TYPES: [
      'question',
      'discussion',
      'insight',
      'testimony',
      'prayer-request'
    ],
  
    // Languages
    LANGUAGES: {
      ENGLISH: 'english',
      AMHARIC: 'amharic',
      BILINGUAL: 'bilingual'
    },
  
    // Difficulty levels
    DIFFICULTY_LEVELS: [
      'beginner',
      'intermediate',
      'advanced'
    ],
  
    // Reputation points for different actions
    REPUTATION_POINTS: {
      POST_CREATED: 5,
      ANSWER_UPVOTED: 10,
      ANSWER_ACCEPTED: 15,
      QUESTION_ASKED: 2,
      HELPFUL_CONTENT: 3
    },
  
    // Pagination defaults
    PAGINATION: {
      DEFAULT_PAGE: 1,
      DEFAULT_LIMIT: 10,
      MAX_LIMIT: 100
    },
  
    // File upload limits
    UPLOAD_LIMITS: {
      MAX_FILE_SIZE: 10 * 1024 * 1024, // 10MB
      ALLOWED_AUDIO_TYPES: ['audio/mpeg', 'audio/wav', 'audio/webm'],
      ALLOWED_IMAGE_TYPES: ['image/jpeg', 'image/png', 'image/gif']
    },
  
    // Search constants
    SEARCH: {
      DEFAULT_LIMIT: 10,
      MAX_LIMIT: 50,
      SIMILARITY_THRESHOLD: 0.1
    }
  };