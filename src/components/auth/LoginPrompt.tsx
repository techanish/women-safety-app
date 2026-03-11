import React, { useState } from 'react';
import { UserCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AuthFlow } from './AuthFlow';

export function LoginPrompt() {
  const [showAuthFlow, setShowAuthFlow] = useState(false);

  return (
    <>
      <div className="glass rounded-2xl p-6 border-2 border-primary/20 shadow-xl">
        <div className="flex items-start gap-4">
          <div className="p-3 rounded-xl bg-primary/20 border-2 border-primary/30 shadow-lg flex-shrink-0">
            <UserCircle className="w-6 h-6 text-primary" />
          </div>

          <div className="flex-1 min-w-0">
            <h3 className="text-lg font-bold mb-1 text-foreground">Sign In to Your Account</h3>
            <p className="text-sm text-muted-foreground mb-4">
              Sign in to sync your profile, access cloud features, and enable emergency contact sharing
            </p>

            <Button
              onClick={() => setShowAuthFlow(true)}
              size="sm"
              className="w-full sm:w-auto"
            >
              Sign In
            </Button>
          </div>
        </div>
      </div>

      <AuthFlow
        open={showAuthFlow}
        onOpenChange={setShowAuthFlow}
        onSuccess={() => {
          setShowAuthFlow(false);
        }}
      />
    </>
  );
}
