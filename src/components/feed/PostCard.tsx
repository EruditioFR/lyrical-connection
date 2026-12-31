// Une publication du fil : auteur, texte, photo, lien, engagement annoncé, « Bravo », partage.
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { CalendarDays, ExternalLink, EyeOff, Flag, MoreHorizontal, Pencil, Share2, Trash2, Users } from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { useAuth } from '@/hooks/useAuth';
import { postImageUrl, usePostMutations, type Post } from '@/hooks/useFeed';
import { authorOf } from './postAuthor';
import { ENGAGEMENT_KINDS, formatDateRange, label, placeLine } from '@/utils/career';
import { excerpt, linkHost, postUrl, relativeDate } from '@/utils/feed';
import { ReportDialog } from './ReportDialog';

const LONG_POST = 600;

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]?.toUpperCase()).join('');

interface Props {
  post: Post;
  onEdit?: (post: Post) => void;
  /** Lien vers la page de la publication sur la date (désactivé sur cette page même) */
  linkDate?: boolean;
}

export const PostCard = ({ post, onEdit, linkDate = true }: Props) => {
  const { user } = useAuth();
  const { applaud, remove } = usePostMutations();
  const [expanded, setExpanded] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const author = authorOf(post);
  const mine = !!user && post.author_user_id === user.id;
  const applause = post.post_applause ?? [];
  const applauded = !!user && applause.some(a => a.user_id === user.id);
  const image = postImageUrl(post.image_path);
  const long = post.body.length > LONG_POST;
  const body = long && !expanded ? `${post.body.slice(0, LONG_POST).trimEnd()}…` : post.body;
  const e = post.artist_engagements;
  const date = relativeDate(post.created_at);

  const share = async () => {
    const url = postUrl(post.id);
    const title = `${author.name} sur Lyrisphere`;
    try {
      if (navigator.share) {
        await navigator.share({ title, text: excerpt(post.body), url });
        return;
      }
      await navigator.clipboard.writeText(url);
      toast({
        title: 'Lien copié',
        description: post.visibility === 'members' ? 'Cette publication ne s’ouvrira que pour les membres connectés.' : undefined,
      });
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') toast({ title: 'Partage impossible', description: url });
    }
  };

  return (
    <article className="border-t border-border py-6" aria-labelledby={`post-${post.id}-author`}>
      <header className="flex items-start gap-3">
        <Link to={author.href} className="shrink-0" aria-hidden="true" tabIndex={-1}>
          {author.image ? (
            <img src={author.image} alt="" className="h-11 w-11 rounded-full object-cover bg-muted" />
          ) : (
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-muted font-serif text-sm">{initials(author.name)}</span>
          )}
        </Link>
        <div className="min-w-0 flex-1">
          <p id={`post-${post.id}-author`} className="font-serif text-lg leading-tight">
            <Link to={author.href} className="hover:underline underline-offset-4">{author.name}</Link>
          </p>
          <p className="text-sm text-muted-foreground">
            {author.detail && <>{author.detail} · </>}
            {linkDate ? (
              <Link to={`/actualites/${post.id}`} className="hover:underline underline-offset-4">
                <time dateTime={post.created_at}>{date}</time>
              </Link>
            ) : (
              <time dateTime={post.created_at}>{date}</time>
            )}
            {post.visibility === 'members' && (
              <span className="inline-flex items-center gap-1 ml-2 align-middle">
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Membres</span>
              </span>
            )}
          </p>
        </div>
        {user && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Autres actions"><MoreHorizontal className="h-4 w-4" /></Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {mine ? (
                <>
                  {onEdit && (
                    <DropdownMenuItem onSelect={() => onEdit(post)}><Pencil className="h-4 w-4 mr-2" />Modifier</DropdownMenuItem>
                  )}
                  <DropdownMenuItem onSelect={() => setConfirmDelete(true)} className="text-destructive">
                    <Trash2 className="h-4 w-4 mr-2" />Supprimer
                  </DropdownMenuItem>
                </>
              ) : (
                <DropdownMenuItem onSelect={() => setReporting(true)}><Flag className="h-4 w-4 mr-2" />Signaler</DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </header>

      {post.hidden_at && mine && (
        <p className="mt-4 flex items-start gap-2 rounded-md border border-warning/50 bg-warning/10 px-3 py-2 text-sm">
          <EyeOff className="h-4 w-4 mt-0.5 shrink-0" aria-hidden="true" />
          <span>Masquée : visible uniquement par vous et par l’équipe de modération{post.hidden_reason ? ` (${post.hidden_reason})` : ''}.</span>
        </p>
      )}

      <div className="mt-4 sm:pl-14">
        <p className="whitespace-pre-line break-words leading-relaxed">{body}</p>
        {long && (
          <button type="button" className="mt-1 text-sm underline underline-offset-4" onClick={() => setExpanded(v => !v)}>
            {expanded ? 'Réduire' : 'Lire la suite'}
          </button>
        )}

        {e && (
          <div className="mt-4 border-l-2 border-primary pl-4">
            <p className="text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
              {label(ENGAGEMENT_KINDS, e.kind)} · {formatDateRange(e.start_date, e.end_date)}
            </p>
            <p className="font-serif text-lg leading-snug">
              {e.title}
              {e.role_name && <span className="italic"> — {e.role_name}</span>}
            </p>
            {placeLine(e) && <p className="text-sm text-muted-foreground">{placeLine(e)}</p>}
          </div>
        )}

        {image && (
          <img src={image} alt="" loading="lazy" className="mt-4 max-h-[32rem] w-full rounded-md object-cover bg-muted" />
        )}

        {post.link_url && (
          <a
            href={post.link_url}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="mt-4 inline-flex items-center gap-1.5 text-sm underline underline-offset-4 break-all"
          >
            <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />{linkHost(post.link_url)}
          </a>
        )}

        <div className="mt-4 flex items-center gap-1 -ml-3">
          {user ? (
            <Button
              variant="ghost"
              size="sm"
              aria-pressed={applauded}
              disabled={applaud.isPending}
              onClick={() => applaud.mutate({ post, applauded })}
              className={applauded ? 'text-primary font-semibold' : ''}
            >
              Bravo{applause.length > 0 && <span className="ml-1.5 tabular-nums">{applause.length}</span>}
            </Button>
          ) : (
            <Button variant="ghost" size="sm" asChild><Link to="/auth">Bravo</Link></Button>
          )}
          <Button variant="ghost" size="sm" onClick={share}><Share2 className="h-4 w-4 mr-1.5" aria-hidden="true" />Partager</Button>
          {post.updated_at && new Date(post.updated_at).getTime() - new Date(post.created_at).getTime() > 60000 && (
            <Badge variant="outline" className="ml-auto font-normal text-muted-foreground">Modifiée</Badge>
          )}
        </div>
      </div>

      <ReportDialog postId={post.id} open={reporting} onOpenChange={setReporting} />

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer cette publication ?</AlertDialogTitle>
            <AlertDialogDescription>Elle disparaît du fil, de votre fiche et de votre page. Cette action est définitive.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={() => remove.mutate(post)}>Supprimer</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </article>
  );
};
