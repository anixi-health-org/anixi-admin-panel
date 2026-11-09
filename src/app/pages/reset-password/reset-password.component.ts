import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { DjangoApiService } from '../../services/django-api.service';

@Component({
  selector: 'app-reset-password',
  standalone: false,
  templateUrl: './reset-password.component.html',
  styleUrl: '../login/login.component.css',
})
export class ResetPasswordComponent implements OnInit {
  form: FormGroup;
  isLoading = false;
  showPassword = false;
  showConfirm = false;
  errorMessage = '';
  complete = false;
  private ticket = '';

  constructor(
    private fb: FormBuilder,
    private route: ActivatedRoute,
    private router: Router,
    private djangoApi: DjangoApiService,
  ) {
    this.form = this.fb.group({
      password: ['', [Validators.required, Validators.minLength(10)]],
      confirmPassword: ['', [Validators.required]],
    });
  }

  ngOnInit(): void {
    const fromPath = this.route.snapshot.paramMap.get('code') ?? '';
    this.ticket = this.decodeTicket(fromPath);
  }

  private decodeTicket(raw: string): string {
    let decoded = raw.trim();
    for (let i = 0; i < 2; i += 1) {
      if (!decoded.includes('%')) break;
      try {
        decoded = decodeURIComponent(decoded);
      } catch {
        break;
      }
    }
    return decoded;
  }

  async onSubmit(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { password, confirmPassword } = this.form.value as {
      password: string;
      confirmPassword: string;
    };
    if (password !== confirmPassword) {
      this.errorMessage = 'Passwords do not match.';
      return;
    }
    if (!this.ticket) {
      this.errorMessage = 'Invalid or expired invite link. Ask your team admin to resend the invite.';
      return;
    }

    this.isLoading = true;
    this.errorMessage = '';
    try {
      await this.djangoApi.confirmPasswordReset(this.ticket, password);
      this.complete = true;
    } catch (error: unknown) {
      this.errorMessage =
        error instanceof Error ? error.message : 'Could not set your password. Try again or request a new invite.';
    } finally {
      this.isLoading = false;
    }
  }

  goToLogin(): void {
    void this.router.navigate(['/login']);
  }
}
