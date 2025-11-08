const axios = require('axios');
const fs = require('fs');
const path = require('path');
const natural = require('natural');

class VoiceProcessor {
  constructor() {
    this.supportedCommands = [
      'search',
      'find',
      'read',
      'open',
      'go to',
      'bookmark',
      'highlight',
      'what is',
      'meaning of',
      'explain'
    ];
    
    this.bookTitles = []; // Will be populated from database
  }

  // Convert speech to text using external service
  async speechToText(audioBuffer, language = 'en') {
    try {
      // For production, you would use a service like Google Speech-to-Text
      // This is a mock implementation
      
      if (process.env.SPEECH_TO_TEXT_API_KEY) {
        return await this.useSpeechToTextAPI(audioBuffer, language);
      } else {
        // Fallback: Save audio and return mock response for development
        return await this.mockSpeechToText(audioBuffer, language);
      }
    } catch (error) {
      console.error('Speech to text error:', error);
      throw new Error('Voice processing failed');
    }
  }

  async useSpeechToTextAPI(audioBuffer, language) {
    // Example with Google Speech-to-Text
    const response = await axios.post(
      `https://speech.googleapis.com/v1/speech:recognize?key=${process.env.SPEECH_TO_TEXT_API_KEY}`,
      {
        config: {
          encoding: 'WEBM_OPUS',
          sampleRateHertz: 16000,
          languageCode: language === 'am' ? 'am-ET' : 'en-US',
          model: 'command_and_search'
        },
        audio: {
          content: audioBuffer.toString('base64')
        }
      }
    );

    return response.data.results[0]?.alternatives[0]?.transcript || '';
  }

  async mockSpeechToText(audioBuffer, language) {
    // For development without API key
    // Save the audio file for testing
    const fileName = `voice_${Date.now()}.webm`;
    const filePath = path.join(__dirname, '../uploads/temp', fileName);
    
    // Ensure directory exists
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    
    fs.writeFileSync(filePath, audioBuffer);
    
    // Return mock transcriptions for common commands
    const mockResponses = {
      en: [
        "search for John chapter three",
        "find books about prayer",
        "what is the meaning of faith",
        "read Matthew chapter five",
        "bookmark this verse"
      ],
      am: [
        "የዮሐንስ ምዕራፍ ሦስት ፈልግ",
        "ስለ ጸሎት መጽሐፍት ፈልግ",
        "የእምነት ትርጉም ምንድነው",
        "የማቴዎስ ምዕራፍ አምስት አንብብ"
      ]
    };

    const responses = mockResponses[language] || mockResponses.en;
    const randomIndex = Math.floor(Math.random() * responses.length);
    
    return responses[randomIndex];
  }

  // Process voice command and extract intent
  async processVoiceCommand(transcript, language = 'en') {
    const command = {
      originalText: transcript,
      language,
      intent: null,
      parameters: {},
      confidence: 0
    };

    // Normalize text
    const normalizedText = transcript.toLowerCase().trim();

    // Detect intent
    if (this.isSearchCommand(normalizedText)) {
      command.intent = 'search';
      command.parameters = this.extractSearchParameters(normalizedText, language);
      command.confidence = 0.8;
    } else if (this.isReadCommand(normalizedText)) {
      command.intent = 'read';
      command.parameters = this.extractReadParameters(normalizedText, language);
      command.confidence = 0.9;
    } else if (this.isQuestionCommand(normalizedText)) {
      command.intent = 'question';
      command.parameters = this.extractQuestionParameters(normalizedText, language);
      command.confidence = 0.7;
    } else if (this.isNavigationCommand(normalizedText)) {
      command.intent = 'navigate';
      command.parameters = this.extractNavigationParameters(normalizedText, language);
      command.confidence = 0.6;
    } else {
      command.intent = 'unknown';
      command.confidence = 0.1;
    }

    return command;
  }

  isSearchCommand(text) {
    const searchKeywords = ['search', 'find', 'look for', 'show me', 'get'];
    return searchKeywords.some(keyword => text.includes(keyword));
  }

  isReadCommand(text) {
    const readKeywords = ['read', 'open', 'go to', 'chapter', 'verse'];
    return readKeywords.some(keyword => text.includes(keyword));
  }

  isQuestionCommand(text) {
    const questionKeywords = ['what', 'how', 'why', 'when', 'where', 'meaning', 'explain'];
    return questionKeywords.some(keyword => text.includes(keyword));
  }

  isNavigationCommand(text) {
    const navKeywords = ['bookmark', 'highlight', 'save', 'next', 'previous'];
    return navKeywords.some(keyword => text.includes(keyword));
  }

  extractSearchParameters(text, language) {
    const parameters = {
      query: '',
      type: 'all',
      category: null
    };

    // Remove command words
    let cleanText = text.replace(/(search|find|look for|show me|get)\s+/i, '');

    // Detect search type
    if (cleanText.includes('book')) {
      parameters.type = 'books';
      cleanText = cleanText.replace(/\b(books?)\b/i, '');
    } else if (cleanText.includes('verse')) {
      parameters.type = 'verses';
      cleanText = cleanText.replace(/\b(verses?)\b/i, '');
    } else if (cleanText.includes('discussion') || cleanText.includes('question')) {
      parameters.type = 'posts';
      cleanText = cleanText.replace(/\b(discussions?|questions?)\b/i, '');
    }

    // Extract category/keywords
    const categories = ['prayer', 'faith', 'bible', 'theology', 'testimony', 'sermon'];
    for (const category of categories) {
      if (cleanText.includes(category)) {
        parameters.category = category;
        cleanText = cleanText.replace(new RegExp(category, 'i'), '');
        break;
      }
    }

    parameters.query = cleanText.trim();

    return parameters;
  }

  extractReadParameters(text, language) {
    const parameters = {
      book: '',
      chapter: null,
      verse: null
    };

    // Common book names in English and Amharic
    const bookNames = {
      en: [
        'genesis', 'exodus', 'leviticus', 'numbers', 'deuteronomy',
        'joshua', 'judges', 'ruth', 'samuel', 'kings', 'chronicles',
        'ezra', 'nehemiah', 'esther', 'job', 'psalms', 'proverbs',
        'ecclesiastes', 'song of solomon', 'isaiah', 'jeremiah',
        'lamentations', 'ezekiel', 'daniel', 'hosea', 'joel',
        'amos', 'obadiah', 'jonah', 'micah', 'nahum', 'habakkuk',
        'zephaniah', 'haggai', 'zechariah', 'malachi',
        'matthew', 'mark', 'luke', 'john', 'acts', 'romans',
        'corinthians', 'galatians', 'ephesians', 'philippians',
        'colossians', 'thessalonians', 'timothy', 'titus',
        'philemon', 'hebrews', 'james', 'peter', 'john', 'jude', 'revelation'
      ],
      am: [
        'ዘፍጥረት', 'ዘጸአት', 'ዘሌዋውያን', 'ዘኍልቍ', 'ዘዳግም',
        'ኢያሱ', 'መማክርት', 'ሩት', 'ሳሙኤል', 'ነገሥት', 'ዜና መዋዕል',
        'ዔዝራ', 'ነህምያ', 'አስቴር', 'ኢዮብ', 'መዝሙር', 'ምሳሌ',
        'መክብብ', 'ግጥም ሰሎሞን', 'ኢሳይያስ', 'ኤርምያስ',
        'ሰቆቃዎች', 'ሕዝቅኤል', 'ዳንኤል', 'ሆሴዕ', 'ዮኤል',
        'አሞጽ', 'አብድዩ', 'ዮናስ', 'ሚክያ', 'ናዑም', 'ዕንባቆም',
        'ሶፎንያስ', 'ሐጌ', 'ዘካርያስ', 'ሚልቅያስ',
        'ማቴዎስ', 'ማርቆስ', 'ሉቃስ', 'ዮሐንስ', 'ሥራ ሐዋርያት', 'ሮሜ',
        'ቆሮንቶስ', 'ገላትያ', 'ኤፌሶን', 'ፊልጵስዩስ',
        'ቈላስይስ', 'ቈላስይስ', 'ተሰሎንቄ', 'ቲሞቴዎስ', 'ቲቶ',
        'ፊልምን', 'ዕብራውያን', 'ያዕቆብ', 'ጴጥሮስ', 'ዮሐንስ', 'ይሁዳ', 'ራእይ'
      ]
    };

    const books = bookNames[language] || bookNames.en;

    // Find book name in text
    for (const book of books) {
      if (text.includes(book)) {
        parameters.book = book;
        break;
      }
    }

    // Extract chapter and verse numbers
    const numbers = text.match(/\b\d+\b/g);
    if (numbers) {
      if (numbers.length >= 1) {
        parameters.chapter = parseInt(numbers[0]);
      }
      if (numbers.length >= 2) {
        parameters.verse = numbers[1];
      }
    }

    return parameters;
  }

  extractQuestionParameters(text, language) {
    return {
      question: text.replace(/(what|how|why|when|where|meaning of|explain)\s+/i, '').trim(),
      type: 'meaning'
    };
  }

  extractNavigationParameters(text, language) {
    return {
      action: text.includes('bookmark') ? 'bookmark' : 
              text.includes('highlight') ? 'highlight' : 'navigate',
      target: 'current'
    };
  }

  // Validate and correct voice command
  async validateCommand(command) {
    // Implement command validation logic
    // This could include spell checking, context awareness, etc.
    
    if (command.intent === 'read' && !command.parameters.book) {
      command.confidence = Math.max(0.1, command.confidence - 0.3);
    }

    if (command.intent === 'search' && !command.parameters.query) {
      command.confidence = Math.max(0.1, command.confidence - 0.2);
    }

    return command;
  }
}

module.exports = new VoiceProcessor();