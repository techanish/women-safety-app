import { useState, useRef, useCallback, useEffect } from 'react';

interface TTSOptions {
  voiceName?: string;
  languageCode?: string;
}

// Voice options for Indian accents
export const INDIAN_VOICES = {
  male: {
    name: 'en-IN-Wavenet-D',
    language: 'en-IN',
    label: 'Male (English - India)',
  },
  female: {
    name: 'en-IN-Wavenet-A',
    language: 'en-IN',
    label: 'Female (English - India)',
  },
  hindiMale: {
    name: 'hi-IN-Wavenet-B',
    language: 'hi-IN',
    label: 'Male (Hindi)',
  },
  hindiFemale: {
    name: 'hi-IN-Wavenet-A',
    language: 'hi-IN',
    label: 'Female (Hindi)',
  },
};

export function useTextToSpeech() {
  const [isLoading, setIsLoading] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  // Get best available voice for the language
  const getBestVoice = useCallback((languageCode: string, preferFemale: boolean = false) => {
    if (!('speechSynthesis' in window)) return null;

    const voices = speechSynthesis.getVoices();

    // Try to find voices matching the language code
    const langVoices = voices.filter(voice =>
      voice.lang.startsWith(languageCode.split('-')[0])
    );

    if (langVoices.length === 0) return null;

    // Prefer local voices (better quality, offline)
    const localVoices = langVoices.filter(voice => voice.localService);
    const voiceList = localVoices.length > 0 ? localVoices : langVoices;

    // Filter by gender preference if possible
    if (preferFemale) {
      const femaleVoice = voiceList.find(voice =>
        voice.name.toLowerCase().includes('female') ||
        voice.name.toLowerCase().includes('woman') ||
        voice.name.toLowerCase().includes('samantha') ||
        voice.name.toLowerCase().includes('victoria') ||
        voice.name.toLowerCase().includes('karen')
      );
      if (femaleVoice) return femaleVoice;
    } else {
      const maleVoice = voiceList.find(voice =>
        voice.name.toLowerCase().includes('male') ||
        voice.name.toLowerCase().includes('man') ||
        voice.name.toLowerCase().includes('daniel') ||
        voice.name.toLowerCase().includes('rishi')
      );
      if (maleVoice) return maleVoice;
    }

    // Return first available voice
    return voiceList[0];
  }, []);

  const speakWithBrowserTTS = useCallback((text: string, options?: TTSOptions) => {
    if (!('speechSynthesis' in window)) return;

    console.log('📢 Using offline browser TTS');

    // Cancel any ongoing speech
    speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utteranceRef.current = utterance;

    // Set language
    const languageCode = options?.languageCode || 'en-IN';
    utterance.lang = languageCode;

    // Get best voice
    const preferFemale = options?.voiceName?.includes('female') ||
                         options?.voiceName?.includes('Wavenet-A');
    const voice = getBestVoice(languageCode, preferFemale);

    if (voice) {
      utterance.voice = voice;
      console.log('🎤 Using voice:', voice.name);
    }

    // Configure for more natural speech
    utterance.rate = 0.95; // Slightly slower for clarity
    utterance.pitch = preferFemale ? 1.1 : 0.9; // Higher pitch for female, lower for male
    utterance.volume = 1.0;

    // Track playing state
    utterance.onstart = () => {
      setIsPlaying(true);
      setIsLoading(false);
    };
    utterance.onend = () => {
      setIsPlaying(false);
      utteranceRef.current = null;
    };
    utterance.onerror = (event) => {
      console.error('Browser TTS error:', event);
      setIsPlaying(false);
      setIsLoading(false);
      utteranceRef.current = null;
    };

    speechSynthesis.speak(utterance);
  }, [getBestVoice]);

  const speak = useCallback(async (text: string, options?: TTSOptions) => {
    if (!text) return;

    setIsLoading(true);

    // Use browser TTS directly
    console.log('🎤 Using native browser TTS for speech');
    speakWithBrowserTTS(text, options);
  }, [speakWithBrowserTTS]);

  const stop = useCallback(() => {
    // Stop audio playback
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }

    // Stop speech synthesis
    if ('speechSynthesis' in window) {
      speechSynthesis.cancel();
    }

    utteranceRef.current = null;
    setIsPlaying(false);
  }, []);

  // Ensure voices are loaded (they may not be immediately available)
  useEffect(() => {
    // Load browser voices
    if ('speechSynthesis' in window) {
      // Load voices
      let voices = speechSynthesis.getVoices();

      // If voices aren't loaded yet, wait for the event
      if (voices.length === 0) {
        speechSynthesis.addEventListener('voiceschanged', () => {
          voices = speechSynthesis.getVoices();
          console.log(`🎤 Loaded ${voices.length} browser voices for TTS`);
        });
      } else {
        console.log(`🎤 ${voices.length} browser voices available for TTS`);
      }
    }
  }, []);

  return {
    speak,
    stop,
    isLoading,
    isPlaying,
  };
}
