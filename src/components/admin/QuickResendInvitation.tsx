import React, { useMemo, useState } from 'react';
import { useAdminManagement } from '@/hooks/useAdminManagement';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ResendInvitation } from './ResendInvitation';

/**
 * Renvoi d'une invitation de compte. Les adresses viennent des coordonnées protégées
 * (lisibles par les administrateurs) : aucune donnée personnelle n'est écrite dans le code.
 */
export const QuickResendInvitation: React.FC = () => {
  const { allAccounts, isLoadingAllAccounts } = useAdminManagement();
  const [selected, setSelected] = useState('');
  const [email, setEmail] = useState('');

  const accounts = useMemo(() => [
    ...(allAccounts?.artists ?? []).map(a => ({ key: `artist:${a.id}`, id: a.id, type: 'artist' as const, name: a.stage_name, email: a.contact_email })),
    ...(allAccounts?.professionals ?? []).map(p => ({ key: `professional:${p.id}`, id: p.id, type: 'professional' as const, name: p.company_name ?? 'Sans nom', email: p.contact_email })),
  ], [allAccounts]);
  const account = accounts.find(a => a.key === selected);

  return (
    <div className="max-w-xl space-y-6 p-6">
      <div>
        <h2 className="text-2xl font-serif">Renvoyer une invitation</h2>
        <p className="text-muted-foreground mt-1">Choisissez le profil, vérifiez l'adresse, puis envoyez.</p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="invitation-profile">Profil</Label>
        <Select
          value={selected}
          onValueChange={(value) => {
            setSelected(value);
            setEmail(accounts.find(a => a.key === value)?.email ?? '');
          }}
          disabled={isLoadingAllAccounts}
        >
          <SelectTrigger id="invitation-profile">
            <SelectValue placeholder={isLoadingAllAccounts ? 'Chargement…' : 'Choisir un profil'} />
          </SelectTrigger>
          <SelectContent>
            {accounts.map(a => (
              <SelectItem key={a.key} value={a.key}>
                {a.name} · {a.type === 'artist' ? 'chanteur' : 'professionnel'}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {account && (
        <>
          <div className="space-y-2">
            <Label htmlFor="invitation-email">Adresse e-mail</Label>
            <Input id="invitation-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          {email.includes("@") && <ResendInvitation profileId={account.id} profileType={account.type} email={email.trim()} profileName={account.name} />}
        </>
      )}
    </div>
  );
};
