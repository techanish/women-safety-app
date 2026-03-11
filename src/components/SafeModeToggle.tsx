import React from 'react';
import { Shield, ShieldCheck } from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import { useSafety } from '@/contexts/SafetyContext';
import { cn } from '@/lib/utils';

export function SafeModeToggle() {
  const { isSafeMode, toggleSafeMode } = useSafety();

  return (
    <div className={cn(
      "flex items-center justify-between p-4 sm:p-5 rounded-2xl transition-all duration-300 w-full max-w-2xl mx-auto border-2 shadow-lg",
      isSafeMode
        ? "bg-safe/20 border-safe/60 shadow-safe/20"
        : "glass hover:bg-card/90"
    )}>
      <div className="flex items-center gap-3 sm:gap-4 flex-1 min-w-0">
        {isSafeMode ? (
          <div className="p-2 sm:p-2.5 rounded-xl bg-safe/30 border border-safe/40 shadow-md">
            <ShieldCheck className="w-5 h-5 sm:w-6 sm:h-6 text-safe" />
          </div>
        ) : (
          <div className="p-2 sm:p-2.5 rounded-xl bg-muted/50 border border-border/40 shadow-md">
            <Shield className="w-5 h-5 sm:w-6 sm:h-6 text-muted-foreground" />
          </div>
        )}
        <div className="min-w-0">
          <p className="font-semibold text-foreground text-sm sm:text-base">Safe Mode</p>
          <p className="text-xs text-muted-foreground">
            {isSafeMode ? 'All protections active' : 'Tap to enable'}
          </p>
        </div>
      </div>
      <Switch
        checked={isSafeMode}
        onCheckedChange={toggleSafeMode}
        className="data-[state=checked]:bg-safe"
      />
    </div>
  );
}
