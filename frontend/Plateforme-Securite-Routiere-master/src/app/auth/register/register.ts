import { Component, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { TranslateModule } from '@ngx-translate/core';
import { LanguageService } from '../../core/services/language.service';
import { AuthService } from '../../core/services/auth.service';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-register',
  imports: [
    CommonModule,
    RouterLink,
    FormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatSelectModule,
    TranslateModule
  ],
  templateUrl: './register.html',
  styleUrl: './register.css',
})
export class Register {
  private languageService = inject(LanguageService);
  private authService = inject(AuthService);
  private router = inject(Router);

  currentLang = this.languageService.currentLang;
  firstName = '';
  lastName = '';
  email = '';
  password = '';
  confirmPassword = '';
  role = 'apprenant';
  acceptTerms = false;
  hidePassword = signal(true);
  hideConfirmPassword = signal(true);
  isLoading = signal(false);
  errorMessage = signal('');

  togglePasswordVisibility() {
    this.hidePassword.update(v => !v);
  }

  toggleConfirmPasswordVisibility() {
    this.hideConfirmPassword.update(v => !v);
  }

  onSubmit() {
    if (this.firstName && this.lastName && this.email && this.password && this.confirmPassword && this.acceptTerms) {
      if (this.password !== this.confirmPassword) {
        this.errorMessage.set('Les mots de passe ne correspondent pas');
        return;
      }

      // Client-side password validation (matching backend A2 rules)
      if (this.password.length < 8) {
        this.errorMessage.set('Le mot de passe doit contenir au moins 8 caractères');
        return;
      }
      if (!/[A-Z]/.test(this.password)) {
        this.errorMessage.set('Le mot de passe doit contenir au moins une majuscule');
        return;
      }
      if (!/[a-z]/.test(this.password)) {
        this.errorMessage.set('Le mot de passe doit contenir au moins une minuscule');
        return;
      }
      if (!/\d/.test(this.password)) {
        this.errorMessage.set('Le mot de passe doit contenir au moins un chiffre');
        return;
      }
      if (!/[!@#$%^&*()_+\-=\[\]{};':",./<>?]/.test(this.password)) {
        this.errorMessage.set('Le mot de passe doit contenir au moins un caractère spécial (!@#$%...)');
        return;
      }

      this.isLoading.set(true);
      this.errorMessage.set('');

      const fullName = `${this.firstName} ${this.lastName}`.trim();
      // Use email prefix as username if no username field
      const username = this.email.split('@')[0] + Math.floor(Math.random() * 1000);

      this.authService.register({
        username: username,
        email: this.email,
        password: this.password,
        full_name: fullName,
      }).subscribe({
        next: (response) => {
          this.isLoading.set(false);
          this.router.navigate(['/apprenant/dashboard']);
        },
        error: (err) => {
          this.isLoading.set(false);
          this.errorMessage.set(err.message || 'Erreur lors de l\'inscription');
        }
      });
    }
  }

  onGoogleRegister() {
    const google = (window as any).google;
    if (!google?.accounts?.id) {
      this.errorMessage.set('Google Identity Services en cours de chargement. Réessayez dans un instant.');
      return;
    }
    google.accounts.id.initialize({
      client_id: environment.googleClientId,
      callback: (response: any) => {
        this.isLoading.set(true);
        this.errorMessage.set('');
        this.authService.googleAuth(response.credential).subscribe({
          next: (res) => {
            this.isLoading.set(false);
            const role = res.user?.role || 'apprenant';
            this.router.navigate([`/${role}/dashboard`]);
          },
          error: (err) => {
            this.isLoading.set(false);
            this.errorMessage.set(err.message || 'Erreur Google OAuth');
          }
        });
      }
    });
    google.accounts.id.prompt((notification: any) => {
      if (notification.isNotDisplayed() || notification.isSkippedMoment()) {
        const btnContainer = document.getElementById('google-btn-container');
        if (btnContainer) {
          btnContainer.innerHTML = '';
          google.accounts.id.renderButton(btnContainer, {
            type: 'standard',
            theme: 'outline',
            size: 'large',
            width: '100%',
            text: 'signup_with',
          });
        }
      }
    });
  }
}
