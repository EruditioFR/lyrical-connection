// Administration : publications signalées, à masquer ou à rétablir.
import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { authorOf } from '@/components/feed/postAuthor';
import { postImageUrl, useModerationActions, useModerationQueue, type ReportWithPost } from '@/hooks/useFeed';
import { REPORT_REASONS, relativeDate } from '@/utils/feed';
import { label } from '@/utils/career';

const DEFAULT_REASON = 'Contraire aux conditions d’utilisation';

type Group = { postId: string; post: ReportWithPost['posts']; reports: ReportWithPost[] };

const ModerationItem = ({ group, open }: { group: Group; open: boolean }) => {
  const { hide, restore } = useModerationActions();
  const [reason, setReason] = useState(DEFAULT_REASON);
  const { post, reports } = group;
  const busy = hide.isPending || restore.isPending;

  if (!post) {
    return (
      <li className="py-4 text-sm text-muted-foreground">Publication supprimée depuis ({reports.length} signalement{reports.length > 1 ? 's' : ''}).</li>
    );
  }
  const author = authorOf(post);
  const image = postImageUrl(post.image_path);

  return (
    <li className="py-5 grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <div className="min-w-0">
        <p className="text-sm">
          <Link to={author.href} className="font-medium hover:underline">{author.name}</Link>
          <span className="text-muted-foreground"> · {relativeDate(post.created_at)} · {post.visibility === 'members' ? 'Membres' : 'Public'}</span>
          {post.hidden_at && <Badge variant="outline" className="ml-2 border-warning text-warning">Masquée</Badge>}
        </p>
        <p className="mt-2 whitespace-pre-line break-words text-sm leading-relaxed max-h-48 overflow-y-auto">{post.body}</p>
        {image && <img src={image} alt="" className="mt-2 max-h-40 rounded object-cover" />}
        {post.link_url && <p className="mt-2 text-sm break-all text-muted-foreground">{post.link_url}</p>}
        {post.hidden_reason && <p className="mt-2 text-xs text-muted-foreground">Motif : {post.hidden_reason}</p>}
      </div>
      <div className="space-y-3">
        <ul className="space-y-1 text-sm">
          {reports.map(r => (
            <li key={r.id}>
              <span className="font-medium">{label(REPORT_REASONS, r.reason)}</span>
              <span className="text-muted-foreground"> · {relativeDate(r.created_at)}{!open && ` · ${r.status === 'actioned' ? 'masquée' : 'classée'}`}</span>
              {r.details && <p className="text-muted-foreground">« {r.details} »</p>}
            </li>
          ))}
        </ul>
        {open && (
          <div className="space-y-2">
            <Input value={reason} onChange={e => setReason(e.target.value)} maxLength={300} aria-label="Motif affiché à l’auteur" />
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="destructive" disabled={busy || !reason.trim()} onClick={() => hide.mutate({ postId: post.id, reason: reason.trim() })}>
                {post.hidden_at ? 'Confirmer le masquage' : 'Masquer'}
              </Button>
              <Button size="sm" variant="outline" disabled={busy} onClick={() => restore.mutate(post.id)}>
                {post.hidden_at ? 'Rétablir et classer' : 'Classer sans suite'}
              </Button>
            </div>
          </div>
        )}
        {!open && post.hidden_at && (
          <Button size="sm" variant="outline" disabled={busy} onClick={() => restore.mutate(post.id)}>Rétablir</Button>
        )}
      </div>
    </li>
  );
};

export const PostModeration = () => {
  const [tab, setTab] = useState<'open' | 'closed'>('open');
  const { data, isLoading } = useModerationQueue(tab);

  const groups = useMemo(() => {
    const map = new Map<string, Group>();
    for (const r of data?.reports ?? []) {
      const g = map.get(r.post_id) ?? { postId: r.post_id, post: r.posts, reports: [] };
      g.reports.push(r);
      map.set(r.post_id, g);
    }
    return [...map.values()];
  }, [data]);

  return (
    <div className="p-6 max-w-6xl">
      <h1 className="text-2xl font-serif mb-1">Signalements</h1>
      <p className="text-muted-foreground mb-6">
        Publications du fil signalées par les membres. Trois signalements de personnes différentes masquent la publication en attendant votre décision.
      </p>
      <Tabs value={tab} onValueChange={v => setTab(v as 'open' | 'closed')} className="mb-4">
        <TabsList>
          <TabsTrigger value="open">À examiner</TabsTrigger>
          <TabsTrigger value="closed">Traités</TabsTrigger>
        </TabsList>
      </Tabs>
      {isLoading ? (
        <p className="text-muted-foreground">Chargement…</p>
      ) : data?.unavailable ? (
        <p className="text-muted-foreground">La modération sera disponible après la mise à jour de la base de données.</p>
      ) : groups.length === 0 ? (
        <p className="text-muted-foreground">{tab === 'open' ? 'Aucun signalement en attente.' : 'Aucun signalement traité.'}</p>
      ) : (
        <ul className="divide-y divide-border border-y border-border">
          {groups.map(g => <ModerationItem key={g.postId} group={g} open={tab === 'open'} />)}
        </ul>
      )}
    </div>
  );
};
