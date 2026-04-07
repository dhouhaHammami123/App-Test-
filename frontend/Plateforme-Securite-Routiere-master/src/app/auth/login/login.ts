import { Component, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { TranslateModule } from '@ngx-translate/core';
import { LanguageService } from '../../core/services/language.service';
import { AuthService } from '../../core/services/auth.service';
import { environment } from '../../../environments/environment';
import { finalize, timeout } from 'rxjs';

@Component({
  selector: 'app-login',
  imports: [
    CommonModule,
    RouterLink,
    FormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatCheckboxModule,
    TranslateModule
  ],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class Login {
  private languageService = inject(LanguageService);
  private authService = inject(AuthService);
  private router = inject(Router);

  currentLang = this.languageService.currentLang;
  email = '';
  password = '';
  rememberMe = false;
  hidePassword = signal(true);
  isLoading = signal(false);
  errorMessage = signal('');
  successMessage = signal('');

  togglePasswordVisibility() {
    this.hidePassword.update(v => !v);
  }

  onSubmit() {
    if (this.email && this.password) {
      this.isLoading.set(true);
      this.errorMessage.set('');

      this.authService.login({ email: this.email, password: this.password }).pipe(
        timeout(15000),
        finalize(() => this.isLoading.set(false))
      ).subscribe({
        next: (response) => {
          const role = response.user?.role || 'apprenant';
          this.router.navigate([`/${role}/dashboard`]);
        },
        error: (err) => {
          this.errorMessage.set(err.message || 'Connexion impossible. Vérifiez vos identifiants ou le serveur backend.');
        }
      });
    }
  }

  onGoogleLogin() {
    const google = (window as any).google;
    if (!google?.accounts?.id) {
      this.errorMessage.set('Google Identity Services en cours de chargement. Réessayez dans un instant.');
      return;
    }
    google.accounts.id.initialize({
      client_id: environment.googleClientId,
      callback: (response: any) => {
        if (!response?.credential) {
          this.isLoading.set(false);
          this.errorMessage.set('Echec Google OAuth: credential manquant.');
          return;
        }

        this.isLoading.set(true);
        this.errorMessage.set('');
        this.authService.googleAuth(response.credential).pipe(
          timeout(15000),
          finalize(() => this.isLoading.set(false))
        ).subscribe({
          next: (res) => {
            const role = res.user?.role || 'apprenant';
            this.router.navigate([`/${role}/dashboard`]);
          },
          error: (err) => {
            this.errorMessage.set(err.message || 'Erreur Google OAuth');
          }
        });
      }
    });
    google.accounts.id.prompt((notification: any) => {
      if (notification.isNotDisplayed() || notification.isSkippedMoment()) {
        this.isLoading.set(false);
        // Fallback: render a Google button
        const btnContainer = document.getElementById('google-btn-container');
        if (btnContainer) {
          btnContainer.innerHTML = '';
          google.accounts.id.renderButton(btnContainer, {
            type: 'standard',
            theme: 'outline',
            size: 'large',
            width: 320,
            text: 'signin_with',
          });
        }

        if (notification.isNotDisplayed()) {
          this.errorMessage.set('Google OAuth indisponible sur cette origine. Vérifiez la configuration Authorized JavaScript origins.');
        }
      }
    });
  }
}
