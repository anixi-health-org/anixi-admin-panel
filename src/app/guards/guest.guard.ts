import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { combineLatest } from 'rxjs';
import { filter, map, take } from 'rxjs/operators';
import { AuthService } from '../services/auth.service';

/**
 * Reads the admin directly: the derived isAuthenticatedAdmin$ updates a tick after authReady$, so on a
 * page reload a guard saw "ready but signed out" and every deep link fell back to the dashboard.
 */
export const guestGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  return combineLatest([authService.authReady$, authService.adminUser$]).pipe(
    filter(([ready]) => ready),
    take(1),
    map(([, admin]) => (admin ? router.createUrlTree(['/dashboard']) : true))
  );
};
