// Clears the admin session. Resource route (POST from the moderation page).
import type { Route } from './+types/auth.logout';
import { logout } from '~/lib/admin-auth.server';

export async function action({ request }: Route.ActionArgs) {
  return logout(request);
}
