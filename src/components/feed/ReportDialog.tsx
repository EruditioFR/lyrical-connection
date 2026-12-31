// Signaler une publication à l'équipe de modération.
import React, { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { usePostMutations } from '@/hooks/useFeed';
import { REPORT_REASONS, type ReportReason } from '@/utils/feed';

interface Props {
  postId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const ReportDialog = ({ postId, open, onOpenChange }: Props) => {
  const { report } = usePostMutations();
  const [reason, setReason] = useState<ReportReason>('inappropriate');
  const [details, setDetails] = useState('');

  useEffect(() => {
    if (open) {
      setReason('inappropriate');
      setDetails('');
    }
  }, [open]);

  const submit = async () => {
    await report.mutateAsync({ postId, reason, details: details.trim() || null });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Signaler cette publication</DialogTitle>
          <DialogDescription>
            Votre signalement est anonyme pour l’auteur. Après trois signalements, la publication est masquée en attendant l’examen.
          </DialogDescription>
        </DialogHeader>
        <RadioGroup value={reason} onValueChange={v => setReason(v as ReportReason)} className="gap-3">
          {Object.entries(REPORT_REASONS).map(([value, text]) => (
            <div key={value} className="flex items-center gap-3">
              <RadioGroupItem value={value} id={`report-${postId}-${value}`} />
              <Label htmlFor={`report-${postId}-${value}`} className="font-normal">{text}</Label>
            </div>
          ))}
        </RadioGroup>
        <div className="space-y-2">
          <Label htmlFor={`report-${postId}-details`}>Précisions (facultatif)</Label>
          <Textarea id={`report-${postId}-details`} value={details} maxLength={1000} rows={3} onChange={ev => setDetails(ev.target.value)} />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Annuler</Button>
          <Button onClick={submit} disabled={report.isPending}>Envoyer le signalement</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
