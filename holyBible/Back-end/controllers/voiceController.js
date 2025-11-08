const VoiceProcessor = require('../utils/voiceProcessor');
const TextToSpeech = require('../utils/textToSpeech');
const AISearch = require('../utils/aiSearch');
const Book = require('../models/Book');

// @desc    Process voice command
// @route   POST /api/voice/command
// @access  Public
exports.processVoiceCommand = async (req, res, next) => {
  try {
    if (!req.files || !req.files.audio) {
      return res.status(400).json({
        success: false,
        message: 'Audio file is required'
      });
    }

    const { language = 'en', userId } = req.body;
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

    let actionResult = null;
    let responseAudio = null;

    // Execute the command
    switch (validatedCommand.intent) {
      case 'search':
        actionResult = await handleSearchCommand(validatedCommand, language);
        responseAudio = await TextToSpeech.generateSearchSummary(
          actionResult.results,
          validatedCommand.parameters.query,
          language
        );
        break;

      case 'read':
        actionResult = await handleReadCommand(validatedCommand, language);
        if (actionResult.verse) {
          responseAudio = await TextToSpeech.generateVerseAudio(
            actionResult.verse.text,
            actionResult.verse,
            { language }
          );
        }
        break;

      case 'question':
        actionResult = await handleQuestionCommand(validatedCommand, language);
        break;

      case 'navigate':
        actionResult = await handleNavigationCommand(validatedCommand, userId);
        break;

      default:
        actionResult = {
          success: false,
          message: language === 'am' ? 
            'አላስተዋልኩም፣ እባክዎ እንደገና ይሞክሩ።' :
            'I did not understand your command. Please try again.'
        };
        responseAudio = await TextToSpeech.textToSpeech(
          actionResult.message,
          { language }
        );
    }

    res.status(200).json({
      success: true,
      message: 'Voice command processed successfully',
      data: {
        transcript,
        command: validatedCommand,
        result: actionResult,
        audio: responseAudio ? responseAudio.toString('base64') : null,
        timestamp: new Date().toISOString()
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Text-to-speech for any text
// @route   POST /api/voice/speak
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
      'Content-Length': audioBuffer.length,
      'Content-Disposition': 'inline; filename="speech.mp3"'
    });

    res.send(audioBuffer);
  } catch (error) {
    next(error);
  }
};

// @desc    Get supported voice commands
// @route   GET /api/voice/commands
// @access  Public
exports.getSupportedCommands = async (req, res, next) => {
  try {
    const { language = 'en' } = req.query;

    const commands = {
      en: [
        { command: "Search for [topic]", description: "Find books, verses, or discussions" },
        { command: "Read [book] [chapter]:[verse]", description: "Read specific Bible verses" },
        { command: "What is the meaning of [concept]", description: "Get explanations of religious concepts" },
        { command: "Find books about [topic]", description: "Search for books by topic" },
        { command: "Bookmark this verse", description: "Save current verse (when reading)" }
      ],
      am: [
        { command: "[ርዕሰ ጉዳይ] ፈልግ", description: "መጽሐፍት፣ ጥቅሶች፣ ወይም ውይይቶች ፈልግ" },
        { command: "[መጽሐፍ] [ምዕራፍ]:[ቁጥር] አንብብ", description: "ተውሳከ መጽሐፍ ቅዱስ ጥቅሶችን አንብብ" },
        { command: "[ጽንሰ ሐሳብ] ትርጉም ምንድነው", description: "የሃይማኖት ጽንሰ ሐሳቦችን ማብራራት ያግኙ" },
        { command: "ስለ [ርዕሰ ጉዳይ] መጽሐፍት ፈልግ", description: "በርዕሰ ጉዳይ መጽሐፍትን ፈልግ" },
        { command: "ይህን ጥቅስ ምልክት አድርግ", description: "የአሁኑ ጥቅስ አስቀምጥ (በሚነበብበት ጊዜ)" }
      ]
    };

    res.status(200).json({
      success: true,
      data: {
        language,
        commands: commands[language] || commands.en,
        supportedLanguages: ['en', 'am']
      }
    });
  } catch (error) {
    next(error);
  }
};

// Command handlers
async function handleSearchCommand(command, language) {
  const results = await AISearch.semanticSearch(
    command.parameters.query,
    { 
      type: command.parameters.type,
      category: command.parameters.category,
      language: language === 'am' ? 'amharic' : 'english',
      limit: 5
    }
  );

  return {
    action: 'search',
    results,
    message: language === 'am' ? 
      `ስለ "${command.parameters.query}" ${results.books.length} መጽሐፍት እና ${results.verses.length} ጥቅሶች አገኘሁ` :
      `Found ${results.books.length} books and ${results.verses.length} verses about "${command.parameters.query}"`
  };
}

async function handleReadCommand(command, language) {
  const { book, chapter, verse } = command.parameters;

  if (!book) {
    return {
      success: false,
      message: language === 'am' ? 
        'የትኛውን መጽሐፍ እንደሚፈልጉ አላስተዋልኩም።' :
        'I did not understand which book you want to read.'
    };
  }

  // Find the book and specific verse
  // This is a simplified implementation
  const foundBook = await Book.findOne({
    title: new RegExp(book, 'i'),
    category: 'bible'
  });

  if (!foundBook) {
    return {
      success: false,
      message: language === 'am' ? 
        `"${book}" የሚለውን መጽሐፍ ማግኘት አልቻልኩም።` :
        `Could not find book "${book}".`
    };
  }

  const foundChapter = foundBook.chapters.find(ch => ch.chapterNumber === chapter);
  if (!foundChapter) {
    return {
      success: false,
      message: language === 'am' ? 
        `ምዕራፍ ${chapter} አልተገኘም።` :
        `Chapter ${chapter} not found.`
    };
  }

  const foundVerse = foundChapter.verses.find(v => v.verseNumber === verse);
  if (!foundVerse) {
    return {
      success: false,
      message: language === 'am' ? 
        `ቁጥር ${verse} አልተገኘም።` :
        `Verse ${verse} not found.`
    };
  }

  return {
    success: true,
    action: 'read',
    verse: {
      book: foundBook.title,
      bookAmharic: foundBook.titleAmharic,
      chapter,
      verse,
      text: foundVerse.verseText,
      textAmharic: foundVerse.verseTextAmharic
    },
    message: language === 'am' ? 
      `የ${foundBook.titleAmharic} ምዕራፍ ${chapter} ቁጥር ${verse} አንብብልዎታለሁ።` :
      `Reading ${foundBook.title} chapter ${chapter} verse ${verse}.`
  };
}

async function handleQuestionCommand(command, language) {
  const results = await AISearch.semanticSearch(
    command.parameters.question,
    { 
      type: 'all',
      language: language === 'am' ? 'amharic' : 'english',
      limit: 3
    }
  );

  return {
    action: 'question',
    results,
    message: language === 'am' ? 
      `ስለ "${command.parameters.question}" ጥቂት መረጃዎችን አገኘሁ።` :
      `Found some information about "${command.parameters.question}".`
  };
}

async function handleNavigationCommand(command, userId) {
  // This would handle bookmarks, highlights, etc.
  // Implementation depends on your specific navigation needs
  
  return {
    action: 'navigate',
    message: 'Navigation feature will be implemented soon'
  };
}