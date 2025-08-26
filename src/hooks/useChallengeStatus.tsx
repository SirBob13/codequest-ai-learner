import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';

interface ChallengeStatus {
  completed: boolean;
  canAttempt: boolean;
  loading: boolean;
}

export const useChallengeStatus = (challengeId: string) => {
  const { user } = useAuth();
  const [status, setStatus] = useState<ChallengeStatus>({
    completed: false,
    canAttempt: true,
    loading: true
  });

  useEffect(() => {
    const checkStatus = async () => {
      if (!user || !challengeId) {
        setStatus({ completed: false, canAttempt: true, loading: false });
        return;
      }
      
      try {
        const { data, error } = await supabase
          .from('user_challenge_attempts')
          .select('status')
          .eq('user_id', user.id)
          .eq('challenge_id', challengeId)
          .single();
        
        const completed = data?.status === 'completed';
        
        setStatus({
          completed,
          canAttempt: !completed,
          loading: false
        });
      } catch (error) {
        console.error('Error checking challenge status:', error);
        setStatus({ completed: false, canAttempt: true, loading: false });
      }
    };

    checkStatus();
  }, [user, challengeId]);

  return status;
};