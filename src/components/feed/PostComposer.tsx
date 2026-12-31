// Écrire ou modifier une publication : texte, visibilité, photo, lien, engagement annoncé.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { ImagePlus, Link2, X } from 'lucide-react';
import { useEngagements } from '@/hooks/useCareer';
import { postImageUrl, usePostMutations, type Post, type PostAuthor } from '@/hooks/useFeed';
import { formatDateRange } from '@/utils/career';
import {
  POST_MAX_LENGTH, POST_VISIBILITIES, POST_VISIBILITY_HINTS, engagementAnnouncement, imageFileError, normalizeLink,
  type PostVisibility,
} from '@/utils/feed';

const selectClass = 'flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm';

interface Props {
  author: PostAuthor;
  /** Modification d'une publication existante */
  post?: Post | null;
  /** Annonce d'un engagement (lien « Annoncer » de Ma carrière) */
  engagementId?: string | null;
  onDone?: () => void;
  onCancel?: () => void;
  autoFocus?: boolean;
}

export const PostComposer = ({ author, post, engagementId, onDone, onCancel, autoFocus }: Props) => {
  const artistProfileId = 'artistProfileId' in author ? author.artistProfileId : undefined;
  const { engagements } = useEngagements(artistProfileId);
  const { create, update } = usePostMutations();
  const fileInput = useRef<HTMLInputElement>(null);

  const [body, setBody] = useState(post?.body ?? '');
  const [visibility, setVisibility] = useState<PostVisibility>((post?.visibility as PostVisibility) ?? 'public');
  const [link, setLink] = useState(post?.link_url ?? '');
  const [showLink, setShowLink] = useState(!!post?.link_url);
  const [engagement, setEngagement] = useState<string>(post?.engagement_id ?? engagementId ?? '');
  const [image, setImage] = useState<File | null>(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Seuls les engagements confirmés et publics peuvent être annoncés : les autres resteraient invisibles
  const announceable = useMemo(
    () => engagements.filter(e => e.status === 'confirmed' && e.is_public),
    [engagements],
  );

  // Arrivée depuis « Annoncer » : texte proposé, modifiable
  const prefilled = useRef(false);
  useEffect(() => {
    if (prefilled.current || post || !engagementId) return;
    const e = announceable.find(x => x.id === engagementId);
    if (e) {
      prefilled.current = true;
      setEngagement(e.id);
      setBody(b => b || engagementAnnouncement(e));
    }
  }, [announceable, engagementId, post]);

  const preview = useMemo(() => (image ? URL.createObjectURL(image) : null), [image]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  const currentImage = preview ?? (!removeImage ? postImageUrl(post?.image_path) : null);

  const pickImage = (file: File | undefined) => {
    if (!file) return;
    const problem = imageFileError(file);
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);
    setImage(file);
    setRemoveImage(false);
  };

  const chooseEngagement = (id: string) => {
    setEngagement(id);
    const e = announceable.find(x => x.id === id);
    if (e && !body.trim()) setBody(engagementAnnouncement(e));
  };

  const saving = create.isPending || update.isPending;
  const remaining = POST_MAX_LENGTH - body.length;

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!body.trim()) {
      setError('Écrivez quelques mots avant de publier.');
      return;
    }
    const link_url = link.trim() ? normalizeLink(link) : null;
    if (link.trim() && !link_url) {
      setError('Ce lien ne semble pas valide.');
      return;
    }
    setError(null);
    const draft = { body, visibility, link_url, engagement_id: engagement || null, image, removeImage };
    try {
      if (post) await update.mutateAsync({ post, draft });
      else await create.mutateAsync({ author, draft });
    } catch {
      return; // message déjà affiché
    }
    if (!post) {
      setBody('');
      setLink('');
      setShowLink(false);
      setEngagement('');
      setImage(null);
      setVisibility('public');
    }
    onDone?.();
  };

  return (
    <form onSubmit={submit} className="space-y-4" aria-label={post ? 'Modifier la publication' : 'Nouvelle publication'}>
      <div className="space-y-2">
        <Label htmlFor="post-body" className="sr-only">Votre publication</Label>
        <Textarea
          id="post-body"
          value={body}
          onChange={ev => setBody(ev.target.value)}
          maxLength={POST_MAX_LENGTH}
          rows={4}
          autoFocus={autoFocus}
          placeholder={artistProfileId ? 'Une prise de rôle, un concert, un enregistrement, une rencontre…' : 'Une saison, une production, un appel à candidatures…'}
          className="text-base"
        />
        {remaining < 300 && <p className="text-xs text-muted-foreground text-right tabular-nums">{remaining} caractères restants</p>}
      </div>

      {currentImage && (
        <div className="relative w-fit">
          <img src={currentImage} alt="Photo jointe" className="max-h-64 rounded-md object-cover" />
          <Button
            type="button"
            size="icon"
            variant="secondary"
            className="absolute top-2 right-2 h-8 w-8"
            aria-label="Retirer la photo"
            onClick={() => { setImage(null); setRemoveImage(true); if (fileInput.current) fileInput.current.value = ''; }}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      )}

      {showLink && (
        <div className="space-y-2">
          <Label htmlFor="post-link">Lien</Label>
          <Input id="post-link" value={link} onChange={ev => setLink(ev.target.value)} placeholder="https://" maxLength={500} inputMode="url" />
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="post-visibility">Visibilité</Label>
          <select id="post-visibility" className={selectClass} value={visibility} onChange={ev => setVisibility(ev.target.value as PostVisibility)}>
            {Object.entries(POST_VISIBILITIES).map(([value, text]) => <option key={value} value={value}>{text}</option>)}
          </select>
          <p className="text-xs text-muted-foreground">{POST_VISIBILITY_HINTS[visibility]}</p>
        </div>
        {artistProfileId && announceable.length > 0 && (
          <div className="space-y-2">
            <Label htmlFor="post-engagement">Annoncer un engagement (facultatif)</Label>
            <select id="post-engagement" className={selectClass} value={engagement} onChange={ev => chooseEngagement(ev.target.value)}>
              <option value="">Aucun</option>
              {announceable.map(e => (
                <option key={e.id} value={e.id}>{e.title}{e.role_name ? ` — ${e.role_name}` : ''} ({formatDateRange(e.start_date, e.end_date)})</option>
              ))}
            </select>
          </div>
        )}
      </div>

      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={fileInput}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          id="post-image"
          onChange={ev => pickImage(ev.target.files?.[0])}
        />
        <Button type="button" variant="ghost" size="sm" onClick={() => fileInput.current?.click()}>
          <ImagePlus className="h-4 w-4 mr-1.5" aria-hidden="true" />Photo
        </Button>
        {!showLink && (
          <Button type="button" variant="ghost" size="sm" onClick={() => setShowLink(true)}>
            <Link2 className="h-4 w-4 mr-1.5" aria-hidden="true" />Lien
          </Button>
        )}
        <div className="ml-auto flex gap-2">
          {onCancel && <Button type="button" variant="outline" onClick={onCancel}>Annuler</Button>}
          <Button type="submit" disabled={saving}>{post ? 'Enregistrer' : 'Publier'}</Button>
        </div>
      </div>
    </form>
  );
};
