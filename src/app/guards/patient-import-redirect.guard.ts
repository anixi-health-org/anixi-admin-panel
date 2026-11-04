import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

/** Legacy `/patient-import` URL → Users directory with import modal open. */
export const patientImportRedirectGuard: CanActivateFn = () => {
  const router = inject(Router);
  void router.navigate(['/users'], { queryParams: { import: '1' } });
  return false;
};
