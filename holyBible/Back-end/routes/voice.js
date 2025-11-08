const express = require('express');
const {
  processVoiceCommand,
  textToSpeech,
  getSupportedCommands
} = require('../controllers/voiceController');

const router = express.Router();

// Public routes
router.post('/command', processVoiceCommand);
router.post('/speak', textToSpeech);
router.get('/commands', getSupportedCommands);

module.exports = router;