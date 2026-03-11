import React, { useState } from 'react';
import { X, Phone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

interface FakeCallSetupProps {
  onClose: () => void;
  onStartCall: (config: { name: string; number: string; persona: 'father' | 'mother' | 'friend' | 'brother' }) => void;
}

const personas = [
  { id: 'father', label: 'Papa', emoji: '👨', name: 'Papa', number: '+91 98765 43210' },
  { id: 'mother', label: 'Mummy', emoji: '👩', name: 'Mummy', number: '+91 98765 43211' },
  { id: 'friend', label: 'Friend', emoji: '👧', name: 'Priya', number: '+91 98765 43212' },
  { id: 'brother', label: 'Bhaiya', emoji: '👦', name: 'Bhaiya', number: '+91 98765 43213' },
] as const;

export function FakeCallSetup({ onClose, onStartCall }: FakeCallSetupProps) {
  const [selectedPersona, setSelectedPersona] = useState<typeof personas[number]>(personas[0]);
  const [customName, setCustomName] = useState('');
  const [customNumber, setCustomNumber] = useState('');
  const [delay, setDelay] = useState(3);

  const handleStartCall = () => {
    setTimeout(() => {
      onStartCall({
        name: customName || selectedPersona.name,
        number: customNumber || selectedPersona.number,
        persona: selectedPersona.id,
      });
    }, delay * 1000);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-gradient-to-br from-gray-900 via-black to-gray-900 backdrop-blur-xl flex flex-col safe-area-top safe-area-bottom overflow-y-auto">
      <div className="flex flex-col min-h-full p-4 sm:p-6 max-w-2xl mx-auto w-full">
        {/* Header */}
        <div className="flex items-center justify-between mb-6 sm:mb-8">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-white mb-1">Fake Call</h2>
            <p className="text-xs sm:text-sm text-gray-400">Setup a realistic incoming call</p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            className="text-gray-400 hover:text-white hover:bg-gray-800 border border-gray-700"
          >
            <X className="w-5 h-5 sm:w-6 sm:h-6" />
          </Button>
        </div>

        <p className="text-sm sm:text-base text-gray-300 mb-5 sm:mb-6 leading-relaxed">
          Choose who should "call" you. An AI will speak as this person when you answer, making it look like a real phone call.
        </p>

        {/* Persona Selection */}
        <div className="mb-5 sm:mb-6">
          <h3 className="text-base sm:text-lg font-semibold text-white mb-3 sm:mb-4">Who's calling?</h3>
          <div className="grid grid-cols-2 gap-2 sm:gap-3">
            {personas.map((persona) => (
              <button
                key={persona.id}
                onClick={() => setSelectedPersona(persona)}
                className={cn(
                  "p-4 sm:p-5 rounded-xl sm:rounded-2xl flex flex-col items-center gap-2 sm:gap-3 transition-all",
                  "border-2 active:scale-95",
                  selectedPersona.id === persona.id
                    ? "bg-red-500/20 border-red-500 shadow-lg shadow-red-500/20"
                    : "bg-gray-800/50 border-gray-700 hover:bg-gray-800/70 hover:border-gray-600"
                )}
              >
                <span className="text-4xl sm:text-5xl">{persona.emoji}</span>
                <span className={cn(
                  "font-semibold text-sm sm:text-base",
                  selectedPersona.id === persona.id ? "text-red-400" : "text-gray-300"
                )}>
                  {persona.label}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Custom Name/Number */}
        <div className="space-y-3 mb-5 sm:mb-6">
          <div>
            <label className="text-xs sm:text-sm font-medium text-gray-400 mb-2 block">Custom Name (optional)</label>
            <Input
              placeholder={selectedPersona.name}
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              className="bg-gray-800/50 border-2 border-gray-700 text-white placeholder:text-gray-500 focus:border-red-500 h-11 sm:h-12"
            />
          </div>
          <div>
            <label className="text-xs sm:text-sm font-medium text-gray-400 mb-2 block">Custom Number (optional)</label>
            <Input
              placeholder={selectedPersona.number}
              value={customNumber}
              onChange={(e) => setCustomNumber(e.target.value)}
              className="bg-gray-800/50 border-2 border-gray-700 text-white placeholder:text-gray-500 focus:border-red-500 h-11 sm:h-12"
            />
          </div>
        </div>

        {/* Delay Selection */}
        <div className="mb-6 sm:mb-8">
          <h3 className="text-base sm:text-lg font-semibold text-white mb-3 sm:mb-4">When should they call?</h3>
          <div className="grid grid-cols-4 gap-2">
            {[3, 5, 10, 30].map((sec) => (
              <button
                key={sec}
                onClick={() => setDelay(sec)}
                className={cn(
                  "px-3 sm:px-4 py-2.5 sm:py-3 rounded-lg sm:rounded-xl font-semibold text-sm sm:text-base transition-all border-2 active:scale-95",
                  delay === sec
                    ? "bg-red-500 text-white border-red-400 shadow-lg shadow-red-500/30"
                    : "bg-gray-800/50 text-gray-300 border-gray-700 hover:bg-gray-800/70 hover:border-gray-600"
                )}
              >
                {sec}s
              </button>
            ))}
          </div>
        </div>

        {/* Start Button */}
        <div className="flex-1" />
        <Button
          variant="default"
          size="xl"
          onClick={handleStartCall}
          className="w-full bg-gradient-to-r from-red-600 to-red-500 hover:from-red-700 hover:to-red-600 text-white font-bold py-5 sm:py-6 rounded-xl sm:rounded-2xl shadow-2xl shadow-red-500/30 border-2 border-red-400 mt-4"
        >
          <Phone className="w-5 h-5 sm:w-6 sm:h-6 mr-2 sm:mr-3" />
          <span className="text-sm sm:text-base">Schedule Call in {delay} seconds</span>
        </Button>
      </div>
    </div>
  );
}
