const natural = require('natural');
const axios = require('axios');
const Book = require('../models/Book');
const CommunityPost = require('../models/CommunityPost');

// Initialize NLP tools
const tokenizer = new natural.WordTokenizer();
const TfIdf = natural.TfIdf;
const tfidf = new TfIdf();

class AISearch {
  constructor() {
    this.searchWeights = {
      title: 3,
      content: 2,
      author: 2,
      tags: 1.5,
      verses: 2.5
    };
  }

  // Basic text similarity using cosine similarity
  calculateSimilarity(text1, text2) {
    const vec1 = this.textToVector(text1);
    const vec2 = this.textToVector(text2);
    return this.cosineSimilarity(vec1, vec2);
  }

  textToVector(text) {
    const tokens = tokenizer.tokenize(text.toLowerCase());
    const vector = {};
    
    tokens.forEach(token => {
      vector[token] = (vector[token] || 0) + 1;
    });
    
    return vector;
  }

  cosineSimilarity(vec1, vec2) {
    const intersection = Object.keys(vec1).filter(key => vec2[key]);
    
    if (intersection.length === 0) return 0;
    
    const dotProduct = intersection.reduce((sum, key) => 
      sum + vec1[key] * vec2[key], 0
    );
    
    const magnitude1 = Math.sqrt(Object.values(vec1).reduce((sum, val) => 
      sum + val * val, 0
    ));
    
    const magnitude2 = Math.sqrt(Object.values(vec2).reduce((sum, val) => 
      sum + val * val, 0
    ));
    
    return dotProduct / (magnitude1 * magnitude2);
  }

  // Advanced search with semantic understanding
  async semanticSearch(query, options = {}) {
    const {
      type = 'all', // 'books', 'posts', 'verses', 'all'
      category = null,
      language = 'english',
      limit = 10,
      threshold = 0.1
    } = options;

    const results = {
      books: [],
      posts: [],
      verses: [],
      suggestions: []
    };

    try {
      // Search in books
      if (type === 'all' || type === 'books') {
        results.books = await this.searchBooks(query, { category, language, limit });
      }

      // Search in community posts
      if (type === 'all' || type === 'posts') {
        results.posts = await this.searchPosts(query, { category, limit });
      }

      // Search for specific verses
      if (type === 'all' || type === 'verses') {
        results.verses = await this.searchVerses(query, { language, limit });
      }

      // Generate search suggestions
      results.suggestions = await this.generateSuggestions(query);

      return results;
    } catch (error) {
      console.error('AI Search error:', error);
      throw new Error('Search failed');
    }
  }

  // Book-specific search
  async searchBooks(query, options = {}) {
    const { category, language, limit } = options;

    let books = await Book.find({ 
      isPublished: true,
      ...(category && { category }),
      ...(language && { language })
    })
    .select('title titleAmharic author authorAmharic description descriptionAmharic chapters tags category language readingStats')
    .limit(50); // Get more for better ranking

    // Calculate relevance scores
    const scoredBooks = books.map(book => {
      let score = 0;
      let matches = [];

      // Title match (highest weight)
      const titleScore = this.calculateSimilarity(query, book.title);
      if (titleScore > 0.1) {
        score += titleScore * this.searchWeights.title;
        matches.push('title');
      }

      // Amharic title match
      if (book.titleAmharic) {
        const amharicScore = this.calculateSimilarity(query, book.titleAmharic);
        if (amharicScore > 0.1) {
          score += amharicScore * this.searchWeights.title;
          matches.push('amharic_title');
        }
      }

      // Author match
      const authorScore = this.calculateSimilarity(query, book.author);
      if (authorScore > 0.1) {
        score += authorScore * this.searchWeights.author;
        matches.push('author');
      }

      // Description match
      const descScore = this.calculateSimilarity(query, book.description || '');
      if (descScore > 0.1) {
        score += descScore * this.searchWeights.content;
        matches.push('description');
      }

      // Tags match
      if (book.tags && book.tags.length > 0) {
        const tagMatches = book.tags.filter(tag => 
          this.calculateSimilarity(query, tag) > 0.2
        );
        if (tagMatches.length > 0) {
          score += (tagMatches.length * 0.1) * this.searchWeights.tags;
          matches.push(...tagMatches.map(tag => `tag:${tag}`));
        }
      }

      // Chapter content match (limited to first few chapters for performance)
      if (book.chapters && book.chapters.length > 0) {
        const sampleChapters = book.chapters.slice(0, 3);
        let chapterScore = 0;
        
        sampleChapters.forEach(chapter => {
          const contentScore = this.calculateSimilarity(query, chapter.content.substring(0, 500));
          chapterScore = Math.max(chapterScore, contentScore);
        });

        if (chapterScore > 0.1) {
          score += chapterScore * this.searchWeights.content;
          matches.push('content');
        }
      }

      // Boost score for popular books
      const popularityBoost = Math.log(book.readingStats.totalReads + 1) * 0.1;
      score += popularityBoost;

      return {
        ...book.toObject(),
        relevanceScore: score,
        matches,
        type: 'book'
      };
    });

    // Filter and sort by relevance
    return scoredBooks
      .filter(book => book.relevanceScore > 0.1)
      .sort((a, b) => b.relevanceScore - a.relevanceScore)
      .slice(0, limit);
  }

  // Community posts search
  async searchPosts(query, options = {}) {
    const { category, limit } = options;

    let posts = await CommunityPost.find({ 
      status: 'active',
      ...(category && { category })
    })
    .populate('author', 'firstName lastName profileImage isVerified verificationLevel reputation')
    .limit(30);

    const scoredPosts = posts.map(post => {
      let score = 0;
      let matches = [];

      // Title match
      const titleScore = this.calculateSimilarity(query, post.title);
      if (titleScore > 0.1) {
        score += titleScore * this.searchWeights.title;
        matches.push('title');
      }

      // Content match
      const contentScore = this.calculateSimilarity(query, post.content);
      if (contentScore > 0.1) {
        score += contentScore * this.searchWeights.content;
        matches.push('content');
      }

      // Tags match
      if (post.tags && post.tags.length > 0) {
        const tagMatches = post.tags.filter(tag => 
          this.calculateSimilarity(query, tag) > 0.2
        );
        if (tagMatches.length > 0) {
          score += (tagMatches.length * 0.1) * this.searchWeights.tags;
          matches.push(...tagMatches.map(tag => `tag:${tag}`));
        }
      }

      // Boost for answered questions and popular posts
      if (post.isAnswered) score += 0.5;
      score += Math.log(post.stats.upvotes + 1) * 0.2;

      return {
        ...post.toObject(),
        relevanceScore: score,
        matches,
        type: 'post'
      };
    });

    return scoredPosts
      .filter(post => post.relevanceScore > 0.1)
      .sort((a, b) => b.relevanceScore - a.relevanceScore)
      .slice(0, limit);
  }

  // Verse-specific search
  async searchVerses(query, options = {}) {
    const { language, limit } = options;

    // Find books that might contain the verse
    const books = await Book.find({ 
      isPublished: true,
      ...(language && { language }),
      category: 'bible' // Assuming bible category for verse search
    })
    .select('title titleAmharic chapters')
    .limit(20);

    const verseResults = [];

    // Search through chapters and verses
    for (const book of books) {
      for (const chapter of book.chapters) {
        for (const verse of chapter.verses || []) {
          const verseScore = this.calculateSimilarity(query, verse.verseText);
          
          if (verseScore > 0.2) {
            verseResults.push({
              book: book.title,
              bookAmharic: book.titleAmharic,
              chapter: chapter.chapterNumber,
              verse: verse.verseNumber,
              text: verse.verseText,
              textAmharic: verse.verseTextAmharic,
              relevanceScore: verseScore,
              type: 'verse'
            });
          }
        }
      }
    }

    return verseResults
      .sort((a, b) => b.relevanceScore - a.relevanceScore)
      .slice(0, limit);
  }

  // Generate search suggestions
  async generateSuggestions(query) {
    const suggestions = [];
    
    // Common religious search patterns
    const patterns = [
      { pattern: /(what|meaning).*(verse|chapter)/i, suggestion: 'Try searching for specific verses or their interpretations' },
      { pattern: /(how to|way).*(pray|faith)/i, suggestion: 'Looking for guidance on spiritual practices?' },
      { pattern: /(difference between).*/i, suggestion: 'Compare different religious concepts or verses' },
      { pattern: /(book|author).*(about|on)/i, suggestion: 'Search for books by topic or author' },
      { pattern: /^\d+:\d+$/i, suggestion: 'Searching for a Bible verse? Try "John 3:16" format' }
    ];

    // Check for pattern matches
    patterns.forEach(({ pattern, suggestion }) => {
      if (pattern.test(query)) {
        suggestions.push(suggestion);
      }
    });

    // Add general suggestions
    if (suggestions.length === 0) {
      suggestions.push(
        'Try being more specific with book names, verses, or topics',
        'You can search by verse reference (e.g., "John 3:16")',
        'Looking for community discussions? Try adding "discussion" to your search'
      );
    }

    return suggestions.slice(0, 3);
  }

  // Topic-based search using AI (if API key available)
  async topicSearch(topic, options = {}) {
    const { useAI = false } = options;

    if (useAI && process.env.OPENAI_API_KEY) {
      return await this.aiEnhancedTopicSearch(topic, options);
    }

    // Fallback to semantic search
    return await this.semanticSearch(topic, options);
  }

  // AI-enhanced search using OpenAI
  async aiEnhancedTopicSearch(topic, options = {}) {
    try {
      const response = await axios.post(
        'https://api.openai.com/v1/chat/completions',
        {
          model: 'gpt-3.5-turbo',
          messages: [
            {
              role: 'system',
              content: 'You are a religious studies assistant. Help users find relevant religious content by expanding their search queries with related terms and concepts.'
            },
            {
              role: 'user',
              content: `Generate expanded search terms for the religious topic: "${topic}". Provide 5 related search terms that would help find relevant books, verses, and discussions.`
            }
          ],
          max_tokens: 150
        },
        {
          headers: {
            'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`,
            'Content-Type': 'application/json'
          }
        }
      );

      const expandedTerms = response.data.choices[0].message.content
        .split('\n')
        .filter(term => term.trim())
        .map(term => term.replace(/^\d+\.\s*/, '').trim());

      // Search with expanded terms
      const searchResults = await Promise.all(
        expandedTerms.map(term => this.semanticSearch(term, options))
      );

      // Combine and deduplicate results
      const combinedResults = this.combineSearchResults(searchResults);
      
      return {
        ...combinedResults,
        expandedTerms,
        originalTopic: topic
      };

    } catch (error) {
      console.error('AI-enhanced search failed:', error);
      // Fallback to regular search
      return await this.semanticSearch(topic, options);
    }
  }

  combineSearchResults(resultsArray) {
    const combined = {
      books: [],
      posts: [],
      verses: [],
      suggestions: []
    };

    const seenBooks = new Set();
    const seenPosts = new Set();
    const seenVerses = new Set();

    resultsArray.forEach(result => {
      // Combine books
      result.books.forEach(book => {
        const key = book._id.toString();
        if (!seenBooks.has(key)) {
          seenBooks.add(key);
          combined.books.push(book);
        }
      });

      // Combine posts
      result.posts.forEach(post => {
        const key = post._id.toString();
        if (!seenPosts.has(key)) {
          seenPosts.add(key);
          combined.posts.push(post);
        }
      });

      // Combine verses
      result.verses.forEach(verse => {
        const key = `${verse.book}-${verse.chapter}-${verse.verse}`;
        if (!seenVerses.has(key)) {
          seenVerses.add(key);
          combined.verses.push(verse);
        }
      });

      // Add suggestions
      combined.suggestions.push(...result.suggestions);
    });

    // Remove duplicate suggestions
    combined.suggestions = [...new Set(combined.suggestions)];

    return combined;
  }
}

module.exports = new AISearch();