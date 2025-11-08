const axios = require('axios');
const fs = require('fs');
const path = require('path');

class TextToSpeech {
  constructor() {
    this.supportedLanguages = {
      'en': 'en-US',
      'am': 'am-ET'
    };
    
    this.voiceProfiles = {
      'en': {
        male: 'en-US-Standard-B',
        female: 'en-US-Standard-C'
      },
      'am': {
        male: 'am-ET-Standard-A', // These would be actual voice IDs from TTS service
        female: 'am-ET-Standard-B'
      }
    };
  }

  // Convert text to speech
  async textToSpeech(text, options = {}) {
    const {
      language = 'en',
      gender = 'male',
      speed = 1.0,
      pitch = 0
    } = options;

    try {
      if (process.env.TEXT_TO_SPEECH_API_KEY) {
        return await this.useTextToSpeechAPI(text, { language, gender, speed, pitch });
      } else {
        return await this.mockTextToSpeech(text, language);
      }
    } catch (error) {
      console.error('Text to speech error:', error);
      throw new Error('Text-to-speech conversion failed');
    }
  }

  async useTextToSpeechAPI(text, options) {
    // Example with Google Text-to-Speech
    const response = await axios.post(
      `https://texttospeech.googleapis.com/v1/text:synthesize?key=${process.env.TEXT_TO_SPEECH_API_KEY}`,
      {
        input: { text },
        voice: {
          languageCode: this.supportedLanguages[options.language] || 'en-US',
          name: this.voiceProfiles[options.language]?.[options.gender] || 'en-US-Standard-B'
        },
        audioConfig: {
          audioEncoding: 'MP3',
          speakingRate: options.speed,
          pitch: options.pitch
        }
      }
    );

    // Return base64 audio data
    return Buffer.from(response.data.audioContent, 'base64');
  }

  async mockTextToSpeech(text, language) {
    // For development without API key
    // Return a mock audio file or empty buffer
    
    const mockAudioPath = path.join(__dirname, '../assets/mock_audio.mp3');
    
    if (fs.existsSync(mockAudioPath)) {
      return fs.readFileSync(mockAudioPath);
    } else {
      // Return empty buffer with console message for development
      console.log(`[TTS Mock] Would generate speech for: "${text}" in ${language}`);
      return Buffer.from([]);
    }
  }

  // Generate audio for verse reading
  async generateVerseAudio(verseText, bookInfo, options = {}) {
    const enhancedText = this.enhanceVerseText(verseText, bookInfo, options.language);
    return await this.textToSpeech(enhancedText, options);
  }

  enhanceVerseText(verseText, bookInfo, language) {
    if (language === 'en') {
      return `${bookInfo.book}, chapter ${bookInfo.chapter}, verse ${bookInfo.verse}. ${verseText}`;
    } else if (language === 'am') {
      return `${bookInfo.bookAmharic}, ምዕራፍ ${bookInfo.chapter}, ቁጥር ${bookInfo.verse}. ${verseText}`;
    }
    
    return verseText;
  }

  // Generate audio for search results summary
  async generateSearchSummary(results, query, language = 'en') {
    let summaryText = '';
    
    if (language === 'en') {
      summaryText = `I found ${results.books.length} books, ${results.posts.length} discussions, and ${results.verses.length} verses related to "${query}". `;
      
      if (results.books.length > 0) {
        summaryText += `The most relevant book is "${results.books[0].title}". `;
      }
      
      if (results.verses.length > 0) {
        summaryText += `One relevant verse is ${results.verses[0].book} ${results.verses[0].chapter}:${results.verses[0].verse}. `;
      }
    } else if (language === 'am') {
      summaryText = `ስለ "${query}" ${results.books.length} መጽሐፍት፣ ${results.posts.length} ውይይቶች፣ እና ${results.verses.length} ጥቅሶች አገኘሁ። `;
      
      if (results.books.length > 0) {
        summaryText += `ከመጽሐፍት ውስጥ በጣም ተዛማጅ የሆነው "${results.books[0].titleAmharic || results.books[0].title}" ነው። `;
      }
    }

    return await this.textToSpeech(summaryText, { language });
  }
}

module.exports = new TextToSpeech();