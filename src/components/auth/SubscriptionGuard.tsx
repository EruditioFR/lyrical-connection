import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { useUserRoles } from '@/hooks/useUserRoles';
import { useUserType } from '@/hooks/useUserType';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { CreditCard, Clock } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';

interface SubscriptionGuardProps {
  children: React.ReactNode;
  /** Réseau entre chanteurs : les chanteurs passent sans abonnement, les professionnels doivent être abonnés */
  allowArtists?: boolean;
}

export const SubscriptionGuard = ({ children, allowArtists = false }: SubscriptionGuardProps) => {
  const { user, loading, hasActiveSubscription, subscriptionLoading } = useAuth();
  const { isAdmin, isLoading: rolesLoading } = useUserRoles();
  const { isArtist, isLoading: userTypeLoading } = useUserType();
  const artistPasses = allowArtists && isArtist;
  const navigate = useNavigate();

  useEffect(() => {
    const isTestMode = window.location.hostname === 'localhost' || 
                      window.location.hostname.includes('lovable') || 
                      window.location.hostname.includes('preview');
    
    // En mode test, ne pas bloquer l'accès
    if (isTestMode && user) {
      console.log('🔥 MODE TEST DÉTECTÉ - ACCÈS AUTORISÉ SANS VÉRIFICATION ABONNEMENT');
      return;
    }
    
    if (!loading && !subscriptionLoading && !rolesLoading && !userTypeLoading && user && !hasActiveSubscription && !isAdmin && !artistPasses) {
      console.log('SubscriptionGuard: Vérification abonnement...');
      console.log('État actuel:', { 
        user: !!user, 
        loading, 
        subscriptionLoading, 
        rolesLoading,
        hasActiveSubscription,
        isAdmin
      });
      
      // Délai plus long avant redirection pour laisser le temps aux abonnements test de se charger
      const timer = setTimeout(() => {
        if (!hasActiveSubscription && !isAdmin && !isTestMode) {
          console.log('Redirection vers /pricing après vérification finale');
          navigate('/pricing?source=required');
        }
      }, 3000); // Délai de 3 secondes au lieu de 2

      return () => clearTimeout(timer);
    }
  }, [user, loading, hasActiveSubscription, subscriptionLoading, rolesLoading, userTypeLoading, artistPasses, isAdmin, navigate]);

  if (loading || subscriptionLoading || rolesLoading || (allowArtists && userTypeLoading)) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Vérification de votre abonnement...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return null; // AuthGuard will handle this
  }

  // Les administrateurs ont accès à tout sans abonnement ; les chanteurs aux pages du réseau
  if (isAdmin || artistPasses) {
    console.log('SubscriptionGuard: Accès admin autorisé sans abonnement');
    return <>{children}</>;
  }

  // Vérifier le mode test
  const isTestMode = window.location.hostname === 'localhost' || 
                    window.location.hostname.includes('lovable') || 
                    window.location.hostname.includes('preview');

  // En mode test, toujours autoriser l'accès
  if (isTestMode) {
    console.log('🔥 MODE TEST - ACCÈS AUTORISÉ');
    return <>{children}</>;
  }

  if (!hasActiveSubscription) {
    return (
      <div className="container mx-auto px-4 py-20">
        <div className="max-w-md mx-auto">
          <Card className="border-warning/30 bg-warning/10">
            <CardContent className="text-center p-8">
              <div className="flex items-center justify-center mb-4">
                <CreditCard className="h-16 w-16 text-warning" />
              </div>
              <h1 className="text-2xl font-serif mb-4">Abonnement requis</h1>
              <p className="text-muted-foreground mb-6">
                Vous devez avoir un abonnement actif pour accéder à cette fonctionnalité.
              </p>
              <div className="space-y-3">
                <Button 
                  className="w-full" 
                  onClick={() => navigate('/pricing?source=required')}
                >
                  <CreditCard className="w-4 h-4 mr-2" />
                  Choisir un plan
                </Button>
                <Button 
                  variant="outline" 
                  className="w-full"
                  onClick={() => navigate('/')}
                >
                  Retour à l'accueil
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};