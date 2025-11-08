const express = require('express');
const {
  aiSearch,
  topicSearch,
  voiceSearch,
  getSearchSuggestions,
  textToSpeech
} = require('../controllers/searchController');

const router = express.Router();

// Public routes
router.post('/ai', aiSearch);
router.post('/topic', topicSearch);
router.post('/voice', voiceSearch);
router.get('/suggestions', getSearchSuggestions);
router.post('/tts', textToSpeech);

module.exports = router;