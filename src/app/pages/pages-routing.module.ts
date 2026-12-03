import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { LoginComponent } from './login/login.component';
import { ResetPasswordComponent } from './reset-password/reset-password.component';
import { DashboardComponent } from './dashboard/dashboard.component';
import { DoctorVerificationComponent } from './doctor-verification/doctor-verification.component';
import { AdminPanelComponent } from './admin-panel/admin-panel.component';
import { ContentComponent } from './content/content.component';
import { ContentEditorComponent } from './content-editor/content-editor.component';
import { CommunityReportsComponent } from './community-reports/community-reports.component';
import { PdfViewerComponent } from './pdf-viewer/pdf-viewer.component';
import { UsersComponent } from './users/users.component';
import { EstablishmentsComponent } from './establishments/establishments.component';
import { NotificationsComponent } from './notifications/notifications.component';
import { MarketplacePartnersComponent } from './marketplace-partners/marketplace-partners.component';
import { CorporatesInsurancesComponent } from './corporates-insurances/corporates-insurances.component';
import { AyahOpsComponent } from './ayah-ops/ayah-ops.component';
import { AyahHealthComponent } from './ayah-health/ayah-health.component';
import { AnalyticsComponent } from './analytics/analytics.component';
import { AuditLogComponent } from './audit-log/audit-log.component';
import { TeamAccessComponent } from './team-access/team-access.component';
import { PendingActivationsComponent } from './pending-activations/pending-activations.component';
import { InviteTrackingComponent } from './invite-tracking/invite-tracking.component';
import { PremiumComponent } from './premium/premium.component';
import { PlansBillingComponent } from './plans-billing/plans-billing.component';
import { SecurityComponent } from './security/security.component';
import { OrdersComponent } from './orders/orders.component';
import { MedicalSchemesComponent } from './medical-schemes/medical-schemes.component';
import { authGuard } from '../guards/auth.guard';
import { adminPermissionGuard } from '../guards/admin-permission.guard';
import { patientImportRedirectGuard } from '../guards/patient-import-redirect.guard';
import { guestGuard } from '../guards/guest.guard';

const routes: Routes = [
  {
    path: 'login',
    component: LoginComponent,
    canActivate: [guestGuard],
  },
  {
    path: 'reset/:code',
    component: ResetPasswordComponent,
    canActivate: [guestGuard],
  },
  {
    path: '',
    component: AdminPanelComponent,
    canActivate: [authGuard],
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      { path: 'dashboard', component: DashboardComponent },
      {
        path: 'content',
        component: ContentComponent,
        canActivate: [adminPermissionGuard('manageContent')],
      },
      {
        path: 'content/reports',
        component: CommunityReportsComponent,
        canActivate: [adminPermissionGuard('manageContent')],
      },
      {
        path: 'content/new',
        component: ContentEditorComponent,
        canActivate: [adminPermissionGuard('manageContent')],
      },
      {
        path: 'content/:id/edit',
        component: ContentEditorComponent,
        canActivate: [adminPermissionGuard('manageContent')],
      },
      {
        path: 'doctor-verification',
        component: DoctorVerificationComponent,
        canActivate: [adminPermissionGuard('verifyDoctors')],
      },
      {
        path: 'establishments',
        component: EstablishmentsComponent,
        canActivate: [adminPermissionGuard('manageUsers')],
      },
      {
        path: 'marketplace-partners',
        component: MarketplacePartnersComponent,
        canActivate: [adminPermissionGuard('manageCatalog')],
      },
      { path: 'corporates-insurances', component: CorporatesInsurancesComponent },
      {
        path: 'patient-import',
        canActivate: [patientImportRedirectGuard],
        children: [],
      },
      {
        path: 'ayah',
        component: AyahOpsComponent,
        canActivate: [adminPermissionGuard('manageUsers')],
      },
      {
        path: 'ayah-health',
        component: AyahHealthComponent,
        canActivate: [adminPermissionGuard('manageUsers')],
      },
      { path: 'certificat-viewer', component: PdfViewerComponent },
      {
        path: 'users',
        component: UsersComponent,
        canActivate: [adminPermissionGuard('manageUsers')],
      },
      { path: 'notifications', component: NotificationsComponent },
      { path: 'analytics', component: AnalyticsComponent },
      { path: 'orders', component: OrdersComponent },
      {
        path: 'audit-log',
        component: AuditLogComponent,
        canActivate: [adminPermissionGuard('viewAudit')],
      },
      {
        path: 'team-access',
        component: TeamAccessComponent,
        canActivate: [adminPermissionGuard('manageTeam')],
      },
      {
        path: 'pending-activations',
        component: PendingActivationsComponent,
        canActivate: [adminPermissionGuard('sendActivationReminders', 'manageUsers')],
      },
      {
        path: 'invite-tracking',
        component: InviteTrackingComponent,
        canActivate: [adminPermissionGuard('sendActivationReminders', 'manageUsers')],
      },
      {
        path: 'premium',
        component: PremiumComponent,
        canActivate: [adminPermissionGuard('manageUsers')],
      },
      {
        path: 'plans-billing',
        component: PlansBillingComponent,
        canActivate: [adminPermissionGuard('manageUsers')],
      },
      { path: 'medical-schemes', component: MedicalSchemesComponent },
      { path: 'security', component: SecurityComponent },
    ],
  },
  { path: '**', redirectTo: 'dashboard' },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class PagesRoutingModule {}
