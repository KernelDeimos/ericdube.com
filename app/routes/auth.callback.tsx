// OIDC redirect target: exchanges the code, checks the email allow-list, sets
// the admin session, and redirects to /pages/moderate. Resource route.
import type { Route } from './+types/auth.callback';
import { handleCallback } from '~/lib/admin-auth.server';

export async function loader({ request }: Route.LoaderArgs) {
  return handleCallback(request);
}
