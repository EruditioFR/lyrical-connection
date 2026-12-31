import React, { useMemo } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Home } from 'lucide-react';
import {
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';

interface BreadcrumbItem {
  label: string;
  path: string;
  icon?: React.ComponentType<any>;
}

interface NavigationBreadcrumbProps {
  customTitle?: string;
}

const NavigationBreadcrumb: React.FC<NavigationBreadcrumbProps> = ({ customTitle }) => {
  const location = useLocation();

  const breadcrumbs = useMemo(() => {
    const pathSegments = location.pathname.split('/').filter(Boolean);
    const crumbs: BreadcrumbItem[] = [{ label: 'Accueil', path: '/', icon: Home }];

    // Configuration des routes et leurs labels
    const routeLabels: Record<string, string> = {
      'auth': 'Connexion',
      'recherche-artistes': 'Recherche d\'artistes',
      'professionnels': 'Professionnels',
      'artistes': 'Artistes',
      'evenements': 'Événements',
      'castings': 'Castings',
      'profil': 'Mon profil',
      'dashboard': 'Tableau de bord',
      'messages': 'Messages',
      'notifications': 'Notifications',
      'abonnement': 'Abonnement',
      'candidatures': 'Mes candidatures',
      'candidatures-recues': 'Candidatures reçues',
      'candidatures-casting': 'Candidatures casting',
      'candidatures-evenements': 'Candidatures événements',
      'mes-evenements': 'Mes événements',
      'admin': 'Administration',
      'contact': 'Contact',
      'about': 'À propos',
      'pricing': 'Tarifs',
      'features': 'Fonctionnalités',
      'blog': 'Blog',
      'faq': 'FAQ',
      'legal': 'Mentions légales',
      'privacy': 'Politique de confidentialité',
      'terms': 'Conditions d\'utilisation',
      'cookies': 'Politique des cookies',
      'creer-evenement': 'Créer un événement',
      'creer-casting': 'Créer un casting',
      'modifier-mot-de-passe': 'Modifier le mot de passe',
      'comparer': 'Comparer des artistes',
      'liste': 'Liste partagée',
      'seance': 'Séance d\'audition',
      // Segments des routes réellement déclarées (AppRouter)
      'mes-candidatures': 'Mes candidatures',
      'carriere': 'Ma carrière',
      'actualites': 'Actualités',
      'candidatures-reçues': 'Candidatures reçues',
      'mentions-legales': 'Mentions légales',
      'politique-confidentialite': 'Politique de confidentialité',
      'cgu': 'Conditions d\'utilisation',
      'qui-sommes-nous': 'À propos',
      'fonctionnalites': 'Fonctionnalités',
      'change-password': 'Modifier le mot de passe',
      'reset-password': 'Nouveau mot de passe',
      'nouveau': 'Nouveau',
      'modifier': 'Modifier',
      'postuler': 'Postuler',
      'synthese': 'Synthèse',
      'concours': 'Concours',
      'professional': 'Espace professionnel',
      'professionnel': 'Professionnel',
      'casting-applications': 'Candidatures aux castings',
      'event-applications': 'Candidatures aux événements',
      'applications': 'Candidatures',
      'professional-profile': 'Profil professionnel',
      'profil-professionnel': 'Profil professionnel',
      'casting-dashboard': 'Tableau de bord des castings',
      'facturation': 'Facturation',
      'subscription': 'Abonnement',
      'installer': 'Installer l\'application',
      'invitation': 'Invitation',
      'sumi-jo': 'Concours Sumi Jo',
      'admin-profile': 'Profil administrateur'
    };
    const readable = (segment: string) => {
      const text = decodeURIComponent(segment).replace(/-/g, ' ');
      return text.charAt(0).toUpperCase() + text.slice(1);
    };

    let currentPath = '';

    pathSegments.forEach((segment, index) => {
      currentPath += `/${segment}`;
      
      // Si c'est un ID (UUID), on utilise un label générique basé sur le segment parent
      if (segment.match(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i)) {
        const parentSegment = pathSegments[index - 1];
        let label = 'Détail';
        
        // Utiliser le titre personnalisé si fourni
        if (customTitle && index === pathSegments.length - 1) {
          label = customTitle;
        } else if (parentSegment === 'artistes') {
          label = 'Profil artiste';
        } else if (parentSegment === 'professionnels') {
          label = 'Profil professionnel';
        } else if (parentSegment === 'evenements') {
          label = 'Événement';
        } else if (parentSegment === 'castings') {
          label = 'Casting';
        } else if (parentSegment === 'actualites') {
          label = 'Publication';
        }
        
        crumbs.push({
          label,
          path: currentPath
        });
      } else {
        // Routes normales
        const label = routeLabels[decodeURIComponent(segment)] || routeLabels[segment] || readable(segment);
        crumbs.push({
          label,
          path: currentPath
        });
      }
    });

    return crumbs;
  }, [location.pathname, customTitle]);

  // Ne pas afficher le breadcrumb sur la page d'accueil
  if (location.pathname === '/') {
    return null;
  }

  return (
    <div className="container mx-auto px-4 py-2 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <Breadcrumb>
        <BreadcrumbList>
          {breadcrumbs.map((crumb, index) => (
            <div key={crumb.path} className="contents">
              <BreadcrumbItem>
                {index === breadcrumbs.length - 1 ? (
                  <BreadcrumbPage className="flex items-center gap-2">
                    {crumb.icon && <crumb.icon className="h-4 w-4" />}
                    {crumb.label}
                  </BreadcrumbPage>
                ) : (
                  <BreadcrumbLink asChild>
                    <Link to={crumb.path} className="flex items-center gap-2">
                      {crumb.icon && <crumb.icon className="h-4 w-4" />}
                      {crumb.label}
                    </Link>
                  </BreadcrumbLink>
                )}
              </BreadcrumbItem>
              {index < breadcrumbs.length - 1 && <BreadcrumbSeparator />}
            </div>
          ))}
        </BreadcrumbList>
      </Breadcrumb>
    </div>
  );
};

export default NavigationBreadcrumb;