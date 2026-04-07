import { Component, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, RouterLinkActive, Router } from '@angular/router';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { TranslateModule } from '@ngx-translate/core';
import { LanguageService } from '../../core/services/language.service';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-header',
  imports: [
    CommonModule,
    RouterLink,
    RouterLinkActive,
    MatToolbarModule,
    MatButtonModule,
    MatIconModule,
    MatMenuModule,
    TranslateModule
  ],
  templateUrl: './header.html',
  styleUrl: './header.css',
})
export class Header {
  languageService = inject(LanguageService);
  authService = inject(AuthService);
  private router = inject(Router);
  isMenuOpen = signal(false);

  get currentLang() {
    return this.languageService.currentLang;
  }

  get isAuthenticated() {
    return this.authService.isAuthenticated;
  }

  get currentUser() {
    return this.authService.currentUser;
  }

  toggleMenu() {
    this.isMenuOpen.update(v => !v);
  }

  switchLanguage(lang: 'fr' | 'ar') {
    this.languageService.setLanguage(lang);
  }

  toggleLanguage() {
    this.languageService.toggleLanguage();
  }

  logout() {
    this.authService.logout();
    this.router.navigate(['/']);
  }

  getDashboardRoute(): string {
    const user = this.authService.currentUser();
    if (!user) return '/auth/login';
    switch (user.role) {
      case 'admin': return '/admin/dashboard';
      case 'formateur': return '/formateur/dashboard';
      default: return '/apprenant/dashboard';
    }
  }

  getChatbotRoute(): string {
    const user = this.authService.currentUser();
    if (!user) return '/auth/login';
    if (user.role === 'admin') return '/admin/chatbot-training';
    return '/apprenant/chatbot';
  }

  getCoursesRoute(): string {
    const user = this.authService.currentUser();
    if (!user) return '/auth/login';
    if (user.role === 'admin' || user.role === 'formateur') return '/formateur/cours';
    return '/apprenant/cours';
  }

  getQcmRoute(): string {
    const user = this.authService.currentUser();
    if (!user) return '/auth/login';
    if (user.role === 'admin') return '/admin/qcm';
    return '/apprenant/qcm';
  }

  getProfileRoute(): string {
    const user = this.authService.currentUser();
    if (!user) return '/auth/login';
    if (user.role === 'apprenant') return '/apprenant/profile';
    return this.getDashboardRoute();
  }
}
