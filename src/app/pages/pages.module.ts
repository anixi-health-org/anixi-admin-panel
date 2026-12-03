import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { PagesRoutingModule } from './pages-routing.module';
import { AdminPanelComponent } from './admin-panel/admin-panel.component';
import { LoginComponent } from './login/login.component';
import { ResetPasswordComponent } from './reset-password/reset-password.component';
import { DoctorVerificationComponent } from './doctor-verification/doctor-verification.component';
import { DashboardComponent } from './dashboard/dashboard.component';
import { NzLayoutModule } from 'ng-zorro-antd/layout';
import {NzIconModule} from 'ng-zorro-antd/icon';
import {Activity, BarChart3, Bell, Building2, Calendar, ChartColumn, CheckCircle, ChevronDown, ClipboardList, Clock, Download, ExternalLink, Eye, FilePen, FileText, Handshake, Heart, Info, LayoutDashboard, LogOut, LucideAngularModule, MessageSquare, Paperclip, Receipt, ScrollText, Search, SendHorizontal, Shield, ShieldCheck, ShoppingBag, Sparkles, Stethoscope, Store, TriangleAlert, Upload, Users, UserX, X} from 'lucide-angular';
import {NzAvatarModule} from 'ng-zorro-antd/avatar';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { ApplicationDetailsComponent } from './application-details/application-details.component'
import { NzButtonComponent } from "ng-zorro-antd/button";
import { CardComponent } from '../components/card/card.component';
import { NgxEchartsDirective } from "ngx-echarts";
import { ContentComponent } from './content/content.component';
import { AyahResponseComponent } from './ayah-ops/ayah-response/ayah-response.component';
import { ContentEditorComponent } from './content-editor/content-editor.component';
import { CommunityReportsComponent } from './community-reports/community-reports.component';
import {NzDropdownModule} from 'ng-zorro-antd/dropdown';
import {NzModalModule} from 'ng-zorro-antd/modal';
import {NzUploadModule} from 'ng-zorro-antd/upload';
import { PdfViewerComponent } from './pdf-viewer/pdf-viewer.component';
import { AnixiLogoComponent } from '../components/brand/anixi-logo.component';
import { AdminProfileMenuComponent } from '../components/admin-profile-menu/admin-profile-menu.component';
import { AdminNotificationsMenuComponent } from '../components/admin-notifications-menu/admin-notifications-menu.component';
import {NzSkeletonModule} from 'ng-zorro-antd/skeleton';
import {NzResultModule} from 'ng-zorro-antd/result';
import {NzSpinModule} from 'ng-zorro-antd/spin';
import { PostTitlePipe } from '../pipes/post-title.pipe';
import {NzPopconfirmModule} from 'ng-zorro-antd/popconfirm';
import { NzDrawerModule } from 'ng-zorro-antd/drawer';
import { LinkifyPipe } from '../pipes/linkify-pipe';
import { UsersComponent } from './users/users.component';
import { EstablishmentsComponent } from './establishments/establishments.component';
import { NotificationsComponent } from './notifications/notifications.component';
import { MarketplacePartnersComponent } from './marketplace-partners/marketplace-partners.component';
import { CorporatesInsurancesComponent } from './corporates-insurances/corporates-insurances.component';
import { PatientImportComponent } from './patient-import/patient-import.component';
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
import { RichTextEditorComponent } from '../components/rich-text-editor/rich-text-editor.component';
import { OpsPaginationComponent } from '../components/ops-pagination/ops-pagination.component';
import { OpsPageSkeletonComponent } from '../components/ops-page-skeleton/ops-page-skeleton.component';
import { MedicalSchemesComponent } from './medical-schemes/medical-schemes.component';

@NgModule({
  declarations: [
    AdminPanelComponent,
    LoginComponent,
    ResetPasswordComponent,
    DoctorVerificationComponent,
    DashboardComponent,
    ApplicationDetailsComponent,
    CardComponent,
    ContentComponent,
    ContentEditorComponent,
    CommunityReportsComponent,
    PdfViewerComponent,
    PostTitlePipe,
    LinkifyPipe,
    UsersComponent,
    EstablishmentsComponent,
    NotificationsComponent,
    MarketplacePartnersComponent,
    CorporatesInsurancesComponent,
    PatientImportComponent,
    AyahOpsComponent,
    AyahHealthComponent,
    AyahResponseComponent,
    AnalyticsComponent,
    AuditLogComponent,
    TeamAccessComponent,
    PendingActivationsComponent,
    InviteTrackingComponent,
    PremiumComponent,
    OrdersComponent,
    AnixiLogoComponent,
    AdminProfileMenuComponent,
    AdminNotificationsMenuComponent,
    RichTextEditorComponent,
    OpsPaginationComponent,
    OpsPageSkeletonComponent,
    MedicalSchemesComponent,
    PlansBillingComponent,
    SecurityComponent,
  ],
  imports: [
    CommonModule,
    PagesRoutingModule,
    NzLayoutModule,
    NzIconModule,
    NzAvatarModule,
    FormsModule,
    ReactiveFormsModule,
    LucideAngularModule.pick({
      Stethoscope, LayoutDashboard, FileText, Eye, Users, Activity,
      MessageSquare, Bell, UserX, TriangleAlert, ChevronDown, LogOut,
      ShieldCheck, Sparkles, Download, ExternalLink, Search, Calendar,
      ClipboardList, CheckCircle, FilePen, Clock, ChartColumn, BarChart3,
      ScrollText, Shield, Building2, Store, Upload, ShoppingBag, Heart,
      Paperclip, SendHorizontal, Receipt, X, Handshake, Info
    }),
    NzButtonComponent,
    NgxEchartsDirective,
    NzDropdownModule,
    NzModalModule,
    NzUploadModule,
    NzSkeletonModule,
    NzResultModule,
    NzSpinModule,
    NzPopconfirmModule,
    NzDrawerModule,

]
})
export class PagesModule { }
