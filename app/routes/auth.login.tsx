// Starts the admin OIDC login (redirects to the provider). Resource route.
import type { Route } from './+types/auth.login';
import { startLogin } from '~/lib/admin-auth.server';

export async function loader({ request }: Route.LoaderArgs) {
  return startLogin(request);
}
