const mongoose = require('mongoose');

const verificationTestSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Please add a test title'],
    trim: true
  },
  titleAmharic: {
    type: String,
    trim: true
  },
  description: {
    type: String,
    maxlength: [1000, 'Description cannot be more than 1000 characters']
  },
  descriptionAmharic: {
    type: String,
    maxlength: [1000, 'Amharic description cannot be more than 1000 characters']
  },
  
  // Test Configuration
  difficultyLevel: {
    type: String,
    enum: ['beginner', 'intermediate', 'advanced', 'expert'],
    required: true
  },
  category: {
    type: String,
    required: true,
    enum: [
      'bible-knowledge',
      'theology',
      'church-history',
      'prayer',
      'ethics',
      'general'
    ]
  },
  timeLimit: {
    type: Number, // in minutes
    default: 30
  },
  passingScore: {
    type: Number,
    default: 70
  },
  maxAttempts: {
    type: Number,
    default: 3
  },
  
  // Questions
  questions: [{
    questionText: {
      type: String,
      required: true
    },
    questionTextAmharic: {
      type: String
    },
    questionType: {
      type: String,
      enum: ['multiple-choice', 'true-false', 'short-answer'],
      default: 'multiple-choice'
    },
    options: [{
      text: String,
      textAmharic: String,
      isCorrect: Boolean
    }],
    correctAnswer: {
      type: String // For short-answer questions
    },
    explanation: {
      type: String
    },
    explanationAmharic: {
      type: String
    },
    points: {
      type: Number,
      default: 1
    }
  }],
  
  // Statistics
  stats: {
    totalAttempts: { type: Number, default: 0 },
    averageScore: { type: Number, default: 0 },
    completionRate: { type: Number, default: 0 }
  },
  
  // Administrative
  isActive: {
    type: Boolean,
    default: true
  },
  createdBy: {
    type: mongoose.Schema.ObjectId,
    ref: 'User',
    required: true
  }
}, {
  timestamps: true
});

// Indexes
verificationTestSchema.index({ difficultyLevel: 1, category: 1 });
verificationTestSchema.index({ isActive: 1 });

// Static method to get tests by difficulty
verificationTestSchema.statics.getByDifficulty = function(difficulty) {
  return this.find({ 
    difficultyLevel: difficulty,
    isActive: true 
  });
};

// Instance method to calculate score
verificationTestSchema.methods.calculateScore = function(userAnswers) {
  let score = 0;
  let maxScore = 0;

  this.questions.forEach((question, index) => {
    maxScore += question.points;
    
    const userAnswer = userAnswers[index];
    if (!userAnswer) return;

    if (question.questionType === 'multiple-choice') {
      const selectedOption = question.options[userAnswer.answer];
      if (selectedOption && selectedOption.isCorrect) {
        score += question.points;
      }
    } else if (question.questionType === 'true-false') {
      const correctAnswer = question.options.find(opt => opt.isCorrect);
      if (correctAnswer && correctAnswer.text.toLowerCase() === userAnswer.answer.toLowerCase()) {
        score += question.points;
      }
    } else if (question.questionType === 'short-answer') {
      // Simple exact match for short answers
      if (question.correctAnswer.toLowerCase() === userAnswer.answer.toLowerCase()) {
        score += question.points;
      }
    }
  });

  return {
    score,
    maxScore,
    percentage: (score / maxScore) * 100
  };
};

module.exports = mongoose.model('VerificationTest', verificationTestSchema);