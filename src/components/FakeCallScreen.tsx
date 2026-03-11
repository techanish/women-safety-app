import React, { useState, useEffect, useRef } from 'react';
import { Phone, PhoneOff, Volume2, VolumeX, Mic, MicOff } from 'lucide-react';
import { cn } from '@/lib/utils';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/lib/toast';
import { useTextToSpeech, INDIAN_VOICES } from '@/hooks/useTextToSpeech';

// Extend Window interface for Speech Recognition
declare global {
  interface Window {
    SpeechRecognition: typeof SpeechRecognition;
    webkitSpeechRecognition: typeof SpeechRecognition;
  }
}

interface FakeCallScreenProps {
  callerName: string;
  callerNumber: string;
  persona: 'father' | 'mother' | 'friend' | 'brother';
  onAnswer: () => void;
  onDecline: () => void;
  onClose: () => void;
  isAnswered?: boolean;
}

export function FakeCallScreen({
  callerName,
  callerNumber,
  persona,
  onAnswer,
  onDecline,
  onClose,
  isAnswered = false,
}: FakeCallScreenProps) {
  const [callDuration, setCallDuration] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [isSpeaker, setIsSpeaker] = useState(true);
  const [aiMessage, setAiMessage] = useState<string>('');
  const [isLoading, setIsLoading] = useState(false);
  const [conversationHistory, setConversationHistory] = useState<{role: string, content: string}[]>([]);
  const { speak, stop, isPlaying } = useTextToSpeech();
  const ringtoneContextRef = useRef<AudioContext | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);

  // Play ringtone and vibrate when call comes in
  useEffect(() => {
    if (!isAnswered) {
      // Create continuous ringtone using Web Audio API
      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      ringtoneContextRef.current = audioContext;

      const playRingtone = () => {
        const oscillator1 = audioContext.createOscillator();
        const oscillator2 = audioContext.createOscillator();
        const gainNode = audioContext.createGain();

        oscillator1.connect(gainNode);
        oscillator2.connect(gainNode);
        gainNode.connect(audioContext.destination);

        // Create a pleasant ringtone with two frequencies
        oscillator1.frequency.value = 523; // C5
        oscillator2.frequency.value = 659; // E5
        oscillator1.type = 'sine';
        oscillator2.type = 'sine';
        gainNode.gain.value = 0.15;

        const now = audioContext.currentTime;
        oscillator1.start(now);
        oscillator2.start(now);
        oscillator1.stop(now + 0.4);
        oscillator2.stop(now + 0.4);
      };

      // Play ringtone in a loop
      playRingtone();
      const ringtoneInterval = setInterval(playRingtone, 1500);

      // Vibrate if supported
      let vibrateInterval: NodeJS.Timeout | undefined;
      if ('vibrate' in navigator) {
        const vibratePattern = [500, 300, 500];
        navigator.vibrate(vibratePattern);
        vibrateInterval = setInterval(() => {
          navigator.vibrate(vibratePattern);
        }, 2000);
      }

      return () => {
        clearInterval(ringtoneInterval);
        if (vibrateInterval) clearInterval(vibrateInterval);
        if ('vibrate' in navigator) navigator.vibrate(0);
        if (audioContext.state !== 'closed') audioContext.close();
      };
    } else {
      // Stop vibration when answered
      if ('vibrate' in navigator) navigator.vibrate(0);
    }
  }, [isAnswered]);

  // Get voice based on persona
  const getVoiceForPersona = () => {
    switch (persona) {
      case 'mother':
      case 'friend':
        return { 
          voiceName: INDIAN_VOICES.female.name, 
          languageCode: INDIAN_VOICES.female.language 
        };
      case 'father':
      case 'brother':
      default:
        return { 
          voiceName: INDIAN_VOICES.male.name, 
          languageCode: INDIAN_VOICES.male.language 
        };
    }
  };

  // Timer for call duration
  useEffect(() => {
    if (isAnswered) {
      const interval = setInterval(() => {
        setCallDuration(prev => prev + 1);
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [isAnswered]);

  // Get AI response when call is answered
  useEffect(() => {
    if (isAnswered && conversationHistory.length === 0) {
      getAIResponse();
    }
    // getAIResponse defined below, this is intentionally not in deps to avoid loops
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAnswered, conversationHistory.length]);

  // Speak AI message using Google Cloud TTS
  useEffect(() => {
    if (aiMessage && isAnswered && isSpeaker && !isPlaying) {
      const voice = getVoiceForPersona();
      speak(aiMessage, voice);
    }
    // getVoiceForPersona, speak, and isPlaying are stable references
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aiMessage, isSpeaker, isAnswered]);

  // Handle microphone access and muting
  useEffect(() => {
    let gainNode: GainNode | null = null;
    let sourceNode: MediaStreamAudioSourceNode | null = null;

    const setupMicrophone = async () => {
      if (isAnswered && !micStreamRef.current) {
        try {
          // Request microphone access
          const stream = await navigator.mediaDevices.getUserMedia({
            audio: {
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true,
            }
          });
          micStreamRef.current = stream;

          // Create audio context and connect microphone
          const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
          audioContextRef.current = audioContext;

          sourceNode = audioContext.createMediaStreamSource(stream);
          gainNode = audioContext.createGain();

          // Connect: microphone -> gain -> destination
          sourceNode.connect(gainNode);
          gainNode.connect(audioContext.destination);

          // Set initial mute state
          gainNode.gain.value = isMuted ? 0 : 1;

          console.log('✅ Microphone connected for fake call');
        } catch (error) {
          console.error('❌ Failed to access microphone:', error);
          toast({
            title: "Microphone Access Denied",
            description: "Unable to access microphone. The call will continue without mic.",
            variant: "destructive"
          });
        }
      }
    };

    setupMicrophone();

    // Update mute state
    if (gainNode) {
      gainNode.gain.value = isMuted ? 0 : 1;
    }

    // Cleanup function
    return () => {
      if (!isAnswered) {
        // Stop microphone stream when call ends
        if (micStreamRef.current) {
          micStreamRef.current.getTracks().forEach(track => track.stop());
          micStreamRef.current = null;
        }
        if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
          audioContextRef.current.close();
          audioContextRef.current = null;
        }
      }
    };
  }, [isAnswered, isMuted]);

  const getAIResponse = async (userMessage?: string) => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('fake-call-ai', {
        body: { 
          persona, 
          userMessage,
          conversationHistory 
        }
      });

      if (error) throw error;

      const response = data.message;
      setAiMessage(response);
      
      // Update conversation history
      if (userMessage) {
        setConversationHistory(prev => [
          ...prev,
          { role: 'user', content: userMessage },
          { role: 'assistant', content: response }
        ]);
      } else {
        setConversationHistory([{ role: 'assistant', content: response }]);
      }

    } catch (error) {
      console.error('Error getting AI response:', error);
      // Fallback messages
      const fallbacks: Record<string, string> = {
        father: "Hello beta, how are you? Everything okay?",
        mother: "Hello beta! Khana khaya? I was worried about you.",
        friend: "Hey! What's up? I was just thinking about you!",
        brother: "Hey, what's going on? You okay?"
      };
      const fallbackMessage = fallbacks[persona] || "Hello? Can you hear me?";
      setAiMessage(fallbackMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const handleEndCall = () => {
    // Stop TTS
    stop();

    // Stop microphone
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach(track => track.stop());
      micStreamRef.current = null;
    }
    if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }

    onClose();
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const getPersonaAvatar = () => {
    switch (persona) {
      case 'father': return '👨';
      case 'mother': return '👩';
      case 'friend': return '👧';
      case 'brother': return '👦';
      default: return '👤';
    }
  };

  return (
    <div className="fixed inset-0 z-[9999] bg-black flex flex-col">
      {/* Status bar */}
      <div className="h-12 bg-black/50 flex items-center justify-between px-6 text-white text-xs safe-area-top border-b border-danger/20">
        <span>{new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}</span>
        <div className="flex items-center gap-3">
          <span>📶</span>
          <span>🔋</span>
        </div>
      </div>

      {/* Caller info */}
      <div className="flex-1 flex flex-col items-center justify-center px-6 py-8 relative overflow-hidden">
        {/* Background blur effect */}
        <div className="absolute inset-0 bg-gradient-to-b from-danger/10 via-background to-black opacity-95" />

        {/* Content */}
        <div className="relative z-10 flex flex-col items-center w-full max-w-md mx-auto">
          {/* Avatar with glow */}
          <div className="relative mb-6 sm:mb-8">
            <div className="absolute inset-0 bg-danger/30 rounded-full blur-3xl animate-pulse" />
            <div className="relative w-28 h-28 sm:w-36 sm:h-36 rounded-full bg-gradient-to-br from-danger/40 to-danger/20 flex items-center justify-center shadow-2xl border-4 border-danger/40">
              <span className="text-6xl sm:text-7xl">{getPersonaAvatar()}</span>
            </div>
          </div>

          {/* Name and number */}
          <h1 className="text-3xl sm:text-4xl font-semibold text-white mb-2 sm:mb-3 text-center px-4">
            {callerName}
          </h1>
          <p className="text-lg sm:text-xl text-gray-300 mb-2 tracking-wide">
            {callerNumber}
          </p>

          {/* Call status */}
          <div className={cn(
            "text-base sm:text-lg font-medium mb-6 sm:mb-8 px-6 py-2 rounded-full border",
            isAnswered
              ? "text-safe bg-safe/10 border-safe/30"
              : "text-danger animate-pulse border-danger/30"
          )}>
            {isAnswered ? formatDuration(callDuration) : 'Incoming call...'}
          </div>

        {/* AI Message Display */}
        {isAnswered && aiMessage && (
          <div className="w-full max-w-sm p-4 sm:p-5 rounded-2xl bg-card/80 border-2 border-danger/30 mb-4 sm:mb-6 backdrop-blur-sm mx-4">
            {isLoading ? (
              <div className="flex items-center justify-center gap-2">
                <div className="w-2 h-2 bg-danger rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                <div className="w-2 h-2 bg-danger rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                <div className="w-2 h-2 bg-danger rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
              </div>
            ) : (
              <p className="text-sm sm:text-base text-foreground text-center leading-relaxed">
                "{aiMessage}"
              </p>
            )}
          </div>
        )}

        {/* In-call controls */}
        {isAnswered && (
          <div className="flex gap-6 sm:gap-8 mt-4 sm:mt-6">
            <button
              onClick={() => setIsMuted(!isMuted)}
              className={cn(
                "flex flex-col items-center gap-2 transition-all",
                "active:scale-95"
              )}
            >
              <div className={cn(
                "p-4 sm:p-5 rounded-full transition-all border-2",
                isMuted
                  ? "bg-danger/80 border-danger"
                  : "bg-muted/50 border-border"
              )}>
                {isMuted ? <MicOff className="w-6 h-6 sm:w-7 sm:h-7 text-white" /> : <Mic className="w-6 h-6 sm:w-7 sm:h-7 text-foreground" />}
              </div>
              <span className="text-xs text-muted-foreground">
                {isMuted ? 'Muted' : 'Mute'}
              </span>
            </button>
            <button
              onClick={() => {
                setIsSpeaker(!isSpeaker);
                if (isSpeaker) stop();
              }}
              className={cn(
                "flex flex-col items-center gap-2 transition-all",
                "active:scale-95"
              )}
            >
              <div className={cn(
                "p-4 sm:p-5 rounded-full transition-all border-2",
                isSpeaker
                  ? "bg-accent/80 border-accent"
                  : "bg-muted/50 border-border"
              )}>
                {isSpeaker ? <Volume2 className="w-6 h-6 sm:w-7 sm:h-7 text-white" /> : <VolumeX className="w-6 h-6 sm:w-7 sm:h-7 text-foreground" />}
              </div>
              <span className="text-xs text-muted-foreground">
                {isSpeaker ? 'Speaker' : 'Speaker Off'}
              </span>
            </button>
          </div>
        )}
        </div>
      </div>

      {/* Action buttons */}
      <div className="p-6 sm:p-8 pb-12 sm:pb-16 safe-area-bottom border-t border-danger/20">
        {isAnswered ? (
          <div className="flex justify-center">
            <button
              onClick={handleEndCall}
              className="flex flex-col items-center gap-2 sm:gap-3 active:scale-95 transition-all"
            >
              <div className="rounded-full h-16 w-16 sm:h-20 sm:w-20 bg-danger hover:bg-danger/90 flex items-center justify-center shadow-2xl shadow-danger/50 border-4 border-danger/60">
                <PhoneOff className="w-8 h-8 sm:w-9 sm:h-9 text-white" />
              </div>
              <span className="text-sm text-muted-foreground">End call</span>
            </button>
          </div>
        ) : (
          <div className="flex justify-center gap-12 sm:gap-20">
            <button
              onClick={onDecline}
              className="flex flex-col items-center gap-2 sm:gap-3 active:scale-95 transition-all"
            >
              <div className="rounded-full h-16 w-16 sm:h-20 sm:w-20 bg-danger hover:bg-danger/90 flex items-center justify-center shadow-2xl shadow-danger/50 border-4 border-danger/60">
                <PhoneOff className="w-8 h-8 sm:w-9 sm:h-9 text-white" />
              </div>
              <span className="text-sm text-muted-foreground">Decline</span>
            </button>
            <button
              onClick={onAnswer}
              className="flex flex-col items-center gap-2 sm:gap-3 active:scale-95 transition-all"
            >
              <div className="rounded-full h-16 w-16 sm:h-20 sm:w-20 bg-safe hover:bg-safe/90 flex items-center justify-center shadow-2xl shadow-safe/50 animate-pulse border-4 border-safe/60">
                <Phone className="w-8 h-8 sm:w-9 sm:h-9 text-white" />
              </div>
              <span className="text-sm text-muted-foreground">Accept</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
