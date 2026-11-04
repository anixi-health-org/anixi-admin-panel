import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { combineLatest } from 'rxjs';
import { filter, map, take } from 'rxjs/operators';
import { AdminPermissions } from '../models/admin-user';
import { AuthService } from '../services/auth.service';

/** Redirect to dashboard when the signed-in admin lacks any of the listed permissions. */
export function adminPermissionGuard(
  ...permissions: (keyof AdminPermissions)[]
): CanActivateFn {
  return () => {
    const authService = inject(AuthService);
    const router = inject(Router);

    return combineLatest([authService.authReady$, authService.adminUser$]).pipe(
      filter(([ready]) => ready),
      take(1),
      map(([, admin]) => {
        if (!admin) {
          return router.createUrlTree(['/login']);
        }
        if (permissions.length === 0) {
          return true;
        }
        const allowed = permissions.some((key) => authService.hasPermission(key));
        return allowed ? true : router.createUrlTree(['/dashboard']);
      }),
    );
  };
}
