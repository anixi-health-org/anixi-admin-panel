import { Component, OnDestroy, OnInit } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { Subscription, filter } from 'rxjs';
import { AuthService } from '../../services/auth.service';
import { AdminPermissions, AdminUser } from '../../models/admin-user';

type NavItem = {
  name: string;
  icon: string;
  path?: string;
  exact?: boolean;
  queryParams?: Record<string, string>;
  comingSoon?: boolean;
  /** Hide unless the admin has at least one of these permissions (super admins always see all). */
  permissions?: (keyof AdminPermissions)[];
};

type NavGroup = {
  label: string;
  items: NavItem[];
  /** Section can be toggled open/closed in the sidebar. */
  collapsible?: boolean;
  /** When collapsible, start closed unless the user opens it or navigates here. */
  defaultCollapsed?: boolean;
};

const navGroups: NavGroup[] = [
  {
    label: 'Overview',
    items: [{ name: 'Dashboard', icon: 'layout-dashboard', path: '/dashboard', exact: true }],
  },
  {
    label: 'Clinical operations',
    items: [
      {
        name: 'Doctor Verification',
        icon: 'stethoscope',
        path: '/doctor-verification',
        permissions: ['verifyDoctors'],
      },
      {
        name: 'Clinics',
        icon: 'building-2',
        path: '/establishments',
        permissions: ['manageUsers'],
      },
      {
        name: 'Marketplace partners',
        icon: 'store',
        path: '/marketplace-partners',
        permissions: ['manageCatalog'],
      },
      { name: 'Corporates & Insurances', icon: 'handshake', path: '/corporates-insurances' },
      {
        name: 'Patients / Users',
        icon: 'users',
        path: '/users',
        permissions: ['manageUsers'],
      },
      {
        name: 'Anixi Premium',
        icon: 'receipt',
        path: '/premium',
        permissions: ['manageUsers'],
      },
      {
        name: 'Plans and billing',
        icon: 'receipt',
        path: '/plans-billing',
        permissions: ['manageUsers'],
      },
      { name: 'Ayah', icon: 'sparkles', path: '/ayah', permissions: ['manageUsers'] },
      { name: 'Ayah health', icon: 'activity', path: '/ayah-health', permissions: ['manageUsers'] },
    ],
  },
  {
    label: 'Community',
    collapsible: true,
    defaultCollapsed: true,
    items: [
      {
        name: 'Community',
        icon: 'file-text',
        path: '/content',
        exact: true,
        permissions: ['manageContent'],
      },
      {
        name: 'Published',
        icon: 'check-circle',
        path: '/content',
        queryParams: { status: 'Published' },
        permissions: ['manageContent'],
      },
      {
        name: 'Drafts',
        icon: 'file-pen',
        path: '/content',
        queryParams: { status: 'Draft' },
        permissions: ['manageContent'],
      },
      {
        name: 'Scheduled',
        icon: 'clock',
        path: '/content',
        queryParams: { status: 'Scheduled' },
        permissions: ['manageContent'],
      },
      {
        name: 'Reports',
        icon: 'triangle-alert',
        path: '/content/reports',
        permissions: ['manageContent'],
      },
    ],
  },
  {
    label: 'CRM',
    collapsible: true,
    defaultCollapsed: true,
    items: [
      {
        name: 'Pending activations',
        icon: 'clock',
        path: '/pending-activations',
        permissions: ['sendActivationReminders', 'manageUsers'],
      },
      {
        name: 'Invite tracking',
        icon: 'send-horizontal',
        path: '/invite-tracking',
        permissions: ['sendActivationReminders', 'manageUsers'],
      },
      { name: 'Team & access', icon: 'shield', path: '/team-access', permissions: ['manageTeam'] },
    ],
  },
  {
    label: 'Platform',
    collapsible: true,
    defaultCollapsed: true,
    items: [
      { name: 'Notifications', icon: 'bell', path: '/notifications' },
      { name: 'Analytics', icon: 'chart-column', path: '/analytics' },
      { name: 'Orders', icon: 'shopping-bag', path: '/orders' },
      { name: 'Medical schemes', icon: 'heart', path: '/medical-schemes' },
    ],
  },
  {
    label: 'Governance',
    collapsible: true,
    defaultCollapsed: true,
    items: [
      {
        name: 'Audit Log',
        icon: 'scroll-text',
        path: '/audit-log',
        permissions: ['viewAudit'],
      },
      { name: 'Two-step sign-in', icon: 'shield-check', path: '/security' },
    ],
  },
];

@Component({
  selector: 'app-admin-panel',
  standalone: false,
  templateUrl: './admin-panel.component.html',
  styleUrl: './admin-panel.component.css',
})
export class AdminPanelComponent implements OnInit, OnDestroy {
  isCollapsed = false;
  navGroups = navGroups;
  visibleNavGroups: NavGroup[] = navGroups;
  /** Sidebar section expand/collapse (Community collapsed by default). */
  expandedGroups: Record<string, boolean> = {};
  adminUser: AdminUser | null = null;
  searchQuery = '';
  currentPath = '';
  currentQuery = new URLSearchParams();
  private sub = new Subscription();

  constructor(
    private authService: AuthService,
    private router: Router
  ) {}

  ngOnInit(): void {
    for (const group of this.navGroups) {
      this.expandedGroups[group.label] = !(group.defaultCollapsed ?? false);
    }
    this.syncRoute(this.router.url);
    this.sub.add(
      this.authService.adminUser$.subscribe((admin) => {
        this.adminUser = admin;
        this.visibleNavGroups = this.buildVisibleNavGroups();
      })
    );
    this.sub.add(
      this.router.events
        .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
        .subscribe((event) => {
          this.syncRoute(event.urlAfterRedirects);
        })
    );
  }

  ngOnDestroy(): void {
    this.sub.unsubscribe();
  }

  private buildVisibleNavGroups(): NavGroup[] {
    return this.navGroups
      .map((group) => ({
        ...group,
        items: group.items.filter((item) => this.canSeeNavItem(item)),
      }))
      .filter((group) => group.items.length > 0);
  }

  canSeeNavItem(item: NavItem): boolean {
    if (!item.permissions?.length) {
      return true;
    }
    return item.permissions.some((key) => this.authService.hasPermission(key));
  }

  private syncRoute(url: string): void {
    const [pathPart, queryPart = ''] = url.split('?');
    this.currentPath = pathPart || '';
    this.currentQuery = new URLSearchParams(queryPart);
    if (pathPart === '/content' || pathPart.startsWith('/content/')) {
      this.expandedGroups = { ...this.expandedGroups, ['Community']: true };
    }
  }

  isGroupExpanded(group: NavGroup): boolean {
    if (this.isCollapsed) return true;
    if (!group.collapsible) return true;
    return this.expandedGroups[group.label] ?? true;
  }

  toggleGroup(group: NavGroup, event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    this.expandedGroups = {
      ...this.expandedGroups,
      [group.label]: !this.isGroupExpanded(group),
    };
  }

  isGroupActive(group: NavGroup): boolean {
    return group.items.some((item) => this.isActive(item));
  }

  onChange(isCollapsed: boolean): void {
    this.isCollapsed = isCollapsed;
  }

  isActive(item: NavItem): boolean {
    if (!item.path) return false;
    if (item.exact) {
      return this.currentPath === item.path && !this.currentQuery.get('status');
    }
    if (item.queryParams?.['status']) {
      return (
        this.currentPath === item.path &&
        this.currentQuery.get('status') === item.queryParams['status']
      );
    }
    return this.currentPath === item.path || this.currentPath.startsWith(`${item.path}/`);
  }

  onSearchSubmit(): void {
    const q = this.searchQuery.trim();
    if (!q) return;
    // Global search routes to Users with a query param the page can read.
    void this.router.navigate(['/users'], { queryParams: { q } });
  }
}
