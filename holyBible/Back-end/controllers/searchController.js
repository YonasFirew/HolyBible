const AISearch = require('../utils/aiSearch');
const VoiceProcessor = require('../utils/voiceProcessor');
const TextToSpeech = require('../utils/textToSpeech');

// @desc    AI-powered search
// @route   POST /api/search/ai
// @access  Public
exports.aiSearch = async (req, res, next) => {
  try {
    const { 
      query, 
      type = 'all',
      category,
      language = 'english',
      useAI = false,
      limit = 10
    } = req.body;

    if (!query) {
      return res.status(400).json({
        success: false,
        message: 'Search query is required'
      });
    }

    const searchOptions = {
      type,
      category,
      language,
      limit: parseInt(limit),
      useAI: useAI && !!process.env.OPENAI_API_KEY
    };

    const results = await AISearch.semanticSearch(query, searchOptions);

    res.status(200).json({
      success: true,
      message: 'Search completed successfully',
      data: {
        query,
        options: searchOptions,
        ...results,
        timestamp: new Date().toISOString()
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Topic-based search
// @route   POST /api/search/topic
// @access  Public
exports.topicSearch = async (req, res, next) => {
  try {
    const { 
      topic, 
      category,
      language = 'english',
      useAI = true,
      limit = 10
    } = req.body;

    if (!topic) {
      return res.status(400).json({
        success: false,
        message: 'Topic is required'
      });
    }

    const searchOptions = {
      category,
      language,
      limit: parseInt(limit),
      useAI: useAI && !!process.env.OPENAI_API_KEY
    };

    const results = await AISearch.topicSearch(topic, searchOptions);

    res.status(200).json({
      success: true,
      message: 'Topic search completed successfully',
      data: {
        topic,
        options: searchOptions,
        ...results,
        timestamp: new Date().toISOString()
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Voice search
// @route   POST /api/search/voice
// @access  Public
exports.voiceSearch = async (req, res, next) => {
  try {
    if (!req.files || !req.files.audio) {
      return res.status(400).json({
        success: false,
        message: 'Audio file is required'
      });
    }

    const { language = 'en' } = req.body;
    const audioFile = req.files.audio;

    // Convert speech to text
    const transcript = await VoiceProcessor.speechToText(audioFile.data, language);

    if (!transcript) {
      return res.status(400).json({
        success: false,
        message: 'Could not process audio. Please try again.'
      });
    }

    // Process voice command
    const command = await VoiceProcessor.processVoiceCommand(transcript, language);
    const validatedCommand = await VoiceProcessor.validateCommand(command);

    let searchResults = null;
    let responseAudio = null;

    // Execute command based on intent
    switch (validatedCommand.intent) {
      case 'search':
        searchResults = await AISearch.semanticSearch(
          validatedCommand.parameters.query,
          { 
            type: validatedCommand.parameters.type,
            category: validatedCommand.parameters.category,
            language: language === 'am' ? 'amharic' : 'english',
            limit: 5
          }
        );
        
        // Generate audio summary
        responseAudio = await TextToSpeech.generateSearchSummary(
          searchResults,
          validatedCommand.parameters.query,
          language
        );
        break;

      case 'read':
        // Implement verse reading logic
        searchResults = {
          intent: 'read',
          parameters: validatedCommand.parameters,
          message: 'Verse reading feature will be implemented soon'
        };
        break;

      case 'question':
        searchResults = await AISearch.semanticSearch(
          validatedCommand.parameters.question,
          { 
            type: 'all',
            language: language === 'am' ? 'amharic' : 'english',
            limit: 3
          }
        );
        break;

      default:
        searchResults = {
          intent: 'unknown',
          message: 'I did not understand your command. Please try again.'
        };
        responseAudio = await TextToSpeech.textToSpeech(
          language === 'am' ? 'አላስተዋልኩም፣ እባክዎ እንደገና ይሞክሩ።' : 'I did not understand your command. Please try again.',
          { language }
        );
    }

    res.status(200).json({
      success: true,
      message: 'Voice command processed successfully',
      data: {
        transcript,
        command: validatedCommand,
        results: searchResults,
        audio: responseAudio ? responseAudio.toString('base64') : null,
        timestamp: new Date().toISOString()
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get search suggestions
// @route   GET /api/search/suggestions
// @access  Public
exports.getSearchSuggestions = async (req, res, next) => {
  try {
    const { q, language = 'english' } = req.query;

    if (!q) {
      return res.status(400).json({
        success: false,
        message: 'Query parameter is required'
      });
    }

    const suggestions = await AISearch.generateSuggestions(q);

    // Add popular searches based on query
    const popularSearches = await getPopularSearches(q, language);

    res.status(200).json({
      success: true,
      data: {
        query: q,
        suggestions,
        popularSearches,
        language
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Text-to-speech for verses
// @route   POST /api/search/tts
// @access  Public
exports.textToSpeech = async (req, res, next) => {
  try {
    const { 
      text, 
      language = 'en',
      gender = 'male',
      speed = 1.0,
      pitch = 0
    } = req.body;

    if (!text) {
      return res.status(400).json({
        success: false,
        message: 'Text is required'
      });
    }

    const audioBuffer = await TextToSpeech.textToSpeech(text, {
      language,
      gender,
      speed: parseFloat(speed),
      pitch: parseFloat(pitch)
    });

    res.set({
      'Content-Type': 'audio/mpeg',
      'Content-Length': audioBuffer.length
    });

    res.send(audioBuffer);
  } catch (error) {
    next(error);
  }
};

// Helper function to get popular searches
async function getPopularSearches(query, language) {
  // This would typically query your database for popular searches
  // For now, return mock data
  const popular = {
    en: [
      'John 3:16 meaning',
      'How to pray effectively',
      'Books about faith',
      'Theology for beginners',
      'Bible study methods'
    ],
    am: [
      'የዮሐንስ ፫:፲፮ ትርጉም',
      'ውጤታማ ጸሎት እንዴት እንደሚደረግ',
      'ስለ እምነት መጽሐፍት',
      'ለጀማሪዎች እምነት ማስተማር',
      'መጽሐፍ ቅዱስ ለማጥናት ዘዴዎች'
    ]
  };

  return popular[language] || popular.en;
}