// Mode test : contourne la vérification d'abonnement à l'écran, pour les seuls comptes listés ici.
// Avant, il s'activait selon l'adresse du site (« localhost », « lovable », « preview ») : le site
// public étant servi depuis lyrisphere.lovable.app, l'abonnement n'était exigé de personne.
// Les règles appliquées par la base (messagerie, adresse personnelle, coordonnées) ne sont pas concernées.
const TEST_MODE_EMAILS = ['jbbejot@gmail.com'];

export const isTestModeAccount = (user: { email?: string | null } | null | undefined) =>
  !!user?.email && TEST_MODE_EMAILS.includes(user.email.trim().toLowerCase());
