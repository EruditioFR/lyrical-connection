
import { workCategoryLabel, masteryLabel } from '@/constants/repertoire';
import React, { useState } from 'react';
import { Plus, Search, Filter, Music, Edit } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useArtistRepertoire } from '@/hooks/useArtistRepertoire';
import { useLyricalWorks } from '@/hooks/useLyricalWorks';
import RepertoireAddForm from './repertoire/RepertoireAddForm';

interface RepertoireManagerProps {
  artistProfileId: string;
  /** Consultation par un visiteur : ni ajout, ni titre « Mon répertoire » */
  readOnly?: boolean;
}

export const RepertoireManager: React.FC<RepertoireManagerProps> = ({ artistProfileId, readOnly = false }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedComposer, setSelectedComposer] = useState<string>('all');
  const [selectedRole, setSelectedRole] = useState<string>('all');
  const [selectedYear, setSelectedYear] = useState<string>('all');
  const [selectedVenue, setSelectedVenue] = useState<string>('all');
  const [showAddForm, setShowAddForm] = useState(false);

  const { repertoire = [], isLoading } = useArtistRepertoire(artistProfileId);
  const { works = [] } = useLyricalWorks();

  // Extract unique values for filters
  const categories = Array.from(new Set(works.map(work => work.category)));
  const composers = Array.from(new Set(repertoire.map(item => item.lyrical_works?.composer).filter(Boolean)));
  const roles = Array.from(new Set(repertoire.map(item => item.work_roles?.role_name).filter(Boolean)));
  const years = Array.from(new Set(repertoire.map(item => item.performance_year).filter(Boolean))).sort((a, b) => b - a);
  const venues = Array.from(new Set(repertoire.map(item => item.venue).filter(Boolean)));

  const filteredRepertoire = repertoire.filter(item => {
    const matchesSearch = item.lyrical_works?.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         item.lyrical_works?.composer?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         item.work_roles?.role_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         item.venue?.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesCategory = selectedCategory === 'all' || item.lyrical_works?.category === selectedCategory;
    const matchesComposer = selectedComposer === 'all' || item.lyrical_works?.composer === selectedComposer;
    const matchesRole = selectedRole === 'all' || item.work_roles?.role_name === selectedRole;
    const matchesYear = selectedYear === 'all' || item.performance_year?.toString() === selectedYear;
    const matchesVenue = selectedVenue === 'all' || item.venue === selectedVenue;
    
    return matchesSearch && matchesCategory && matchesComposer && matchesRole && matchesYear && matchesVenue;
  });

  const handleCloseForm = () => {
    setShowAddForm(false);
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center justify-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header with actions (masqué en consultation : la page porte déjà le titre) */}
      <div className={`flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between ${readOnly ? "hidden" : ""}`}>
        <div className="flex items-center gap-2">
          <Music className="h-5 w-5 text-primary" />
          <h3 className="text-lg font-semibold">{readOnly ? 'Répertoire' : 'Mon répertoire'}</h3>
          <Badge variant="secondary">{repertoire.length} œuvres</Badge>
        </div>
        
        {!readOnly && <Dialog open={showAddForm} onOpenChange={setShowAddForm}>
          <DialogTrigger asChild>
            <Button className="flex items-center gap-2">
              <Plus className="h-4 w-4" />
              Ajouter une œuvre
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>
                Ajouter une œuvre au répertoire
              </DialogTitle>
            </DialogHeader>
            <RepertoireAddForm 
              artistProfileId={artistProfileId}
              onClose={handleCloseForm}
            />
          </DialogContent>
        </Dialog>}
      </div>

      {/* Filters : inutiles en consultation pour un répertoire court */}
      <div className={`space-y-4 ${readOnly && repertoire.length <= 8 ? "hidden" : ""}`}>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Rechercher par œuvre, compositeur, rôle ou lieu..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
        
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-muted-foreground" />
            <h4 className="text-sm font-medium text-muted-foreground">Filtrer par</h4>
          </div>
          
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            <Select value={selectedCategory} onValueChange={setSelectedCategory}>
              <SelectTrigger>
                <SelectValue placeholder="Catégorie">
                  {selectedCategory === 'all' ? 'Catégorie' : `Catégorie: ${selectedCategory}`}
                </SelectValue>
              </SelectTrigger>
              <SelectContent className="bg-background border z-50">
                <SelectItem value="all">-</SelectItem>
                {categories.map((category: string) => (
                  <SelectItem key={category} value={category}>
                    {workCategoryLabel(category)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={selectedComposer} onValueChange={setSelectedComposer}>
              <SelectTrigger>
                <SelectValue placeholder="Compositeur">
                  {selectedComposer === 'all' ? 'Compositeur' : `Compositeur: ${selectedComposer}`}
                </SelectValue>
              </SelectTrigger>
              <SelectContent className="bg-background border z-50">
                <SelectItem value="all">-</SelectItem>
                {composers.map((composer: string) => (
                  <SelectItem key={composer} value={composer}>
                    {composer}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={selectedRole} onValueChange={setSelectedRole}>
              <SelectTrigger>
                <SelectValue placeholder="Rôle">
                  {selectedRole === 'all' ? 'Rôle' : `Rôle: ${selectedRole}`}
                </SelectValue>
              </SelectTrigger>
              <SelectContent className="bg-background border z-50">
                <SelectItem value="all">-</SelectItem>
                {roles.map((role: string) => (
                  <SelectItem key={role} value={role}>
                    {role}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={selectedYear} onValueChange={setSelectedYear}>
              <SelectTrigger>
                <SelectValue placeholder="Année">
                  {selectedYear === 'all' ? 'Année' : `Année: ${selectedYear}`}
                </SelectValue>
              </SelectTrigger>
              <SelectContent className="bg-background border z-50">
                <SelectItem value="all">-</SelectItem>
                {years.map((year: number) => (
                  <SelectItem key={year} value={year.toString()}>
                    {year}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={selectedVenue} onValueChange={setSelectedVenue}>
              <SelectTrigger>
                <SelectValue placeholder="Lieu">
                  {selectedVenue === 'all' ? 'Lieu' : `Lieu: ${selectedVenue}`}
                </SelectValue>
              </SelectTrigger>
              <SelectContent className="bg-background border z-50">
                <SelectItem value="all">-</SelectItem>
                {venues.map((venue: string) => (
                  <SelectItem key={venue} value={venue}>
                    {venue}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        
        {(searchQuery || selectedCategory !== 'all' || selectedComposer !== 'all' || 
          selectedRole !== 'all' || selectedYear !== 'all' || selectedVenue !== 'all') && (
          <div className="flex items-center gap-2">
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('all');
                setSelectedComposer('all');
                setSelectedRole('all');
                setSelectedYear('all');
                setSelectedVenue('all');
              }}
            >
              Effacer tous les filtres
            </Button>
            <span className="text-sm text-muted-foreground">
              {filteredRepertoire.length} résultat{filteredRepertoire.length > 1 ? 's' : ''}
            </span>
          </div>
        )}
      </div>

      {/* Repertoire list */}
      {filteredRepertoire.length === 0 ? (
        <Card>
          <CardContent className="p-12 text-center">
            <Music className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-medium text-muted-foreground mb-2">
              {(searchQuery || selectedCategory !== 'all' || selectedComposer !== 'all' || 
                selectedRole !== 'all' || selectedYear !== 'all' || selectedVenue !== 'all')
                ? 'Aucune œuvre trouvée' 
                : readOnly ? 'Aucune œuvre pour le moment' : 'Votre répertoire est vide'
              }
            </h3>
            <p className="text-muted-foreground mb-4">
              {(searchQuery || selectedCategory !== 'all' || selectedComposer !== 'all' || 
                selectedRole !== 'all' || selectedYear !== 'all' || selectedVenue !== 'all')
                ? 'Essayez de modifier vos critères de recherche'
                : readOnly ? 'Aucune œuvre renseignée pour le moment.' : 'Commencez par ajouter vos premières œuvres'
              }
            </p>
            {!readOnly && !(searchQuery || selectedCategory !== 'all' || selectedComposer !== 'all' || 
               selectedRole !== 'all' || selectedYear !== 'all' || selectedVenue !== 'all') && (
              <Button onClick={() => setShowAddForm(true)} className="mt-2">
                <Plus className="h-4 w-4 mr-2" />
                Ajouter ma première œuvre
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <ul className="divide-y divide-border border-y border-border">
          {filteredRepertoire.map((item) => (
            <li key={item.id} className="py-4 grid gap-1 sm:grid-cols-[1fr_auto] sm:gap-6">
              <div className="min-w-0">
                <p className="work-title text-base">{item.lyrical_works?.title}</p>
                {item.lyrical_works?.composer && (
                  <p className="composer-name">{item.lyrical_works.composer}</p>
                )}
                <p className="mt-1 text-sm text-muted-foreground">
                  {[
                    item.work_roles?.role_name && `Rôle : ${item.work_roles.role_name}`,
                    item.performance_year && `${item.performance_year}`,
                    item.venue,
                  ].filter(Boolean).join(' · ')}
                </p>
                {item.notes && (
                  <p className="mt-1 text-sm text-muted-foreground line-clamp-2">{item.notes}</p>
                )}
              </div>
              <div className="flex items-start gap-2 sm:justify-end">
                {item.lyrical_works?.category && (
                  <Badge variant="outline" className="text-xs font-normal">
                    {workCategoryLabel(item.lyrical_works.category)}
                  </Badge>
                )}
                <Badge variant="outline" className="text-xs font-normal">
                  {masteryLabel(item.mastery_level)}
                </Badge>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default RepertoireManager;
