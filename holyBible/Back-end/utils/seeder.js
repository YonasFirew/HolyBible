const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongoServer;

// Setup in-memory MongoDB for testing
beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  const mongoUri = mongoServer.getUri();
  
  await mongoose.connect(mongoUri, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  });
});

// Clear all collections before each test
beforeEach(async () => {
  const collections = mongoose.connection.collections;

  for (const key in collections) {
    const collection = collections[key];
    await collection.deleteMany();
  }
});

// Disconnect and stop server after all tests
afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.connection.close();
  await mongoServer.stop();
});

// Global test utilities
global.testUtils = {
  // Create test user
  createTestUser: async (overrides = {}) => {
    const User = require('../models/User');
    const userData = {
      firstName: 'Test',
      lastName: 'User',
      email: 'test@example.com',
      password: 'password123',
      preferredLanguage: 'english',
      ...overrides
    };
    return await User.create(userData);
  },

  // Create test book
  createTestBook: async (userId, overrides = {}) => {
    const Book = require('../models/Book');
    const bookData = {
      title: 'Test Book',
      author: 'Test Author',
      description: 'Test Description',
      category: 'theology',
      language: 'english',
      isPublished: true,
      uploadedBy: userId,
      ...overrides
    };
    return await Book.create(bookData);
  },

  // Get auth token for testing
  getAuthToken: (user) => {
    return user.getSignedJwtToken();
  }
};