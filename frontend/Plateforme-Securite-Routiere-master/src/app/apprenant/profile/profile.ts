import { Component, signal, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { AuthService, UserResponse } from '../../core/services/auth.service';

@Component({
  selector: 'app-profile',
  imports: [CommonModule, FormsModule, RouterLink, TranslateModule],
  templateUrl: './profile.html',
  styleUrl: './profile.css',
})
export class Profile implements OnInit {
  authService = inject(AuthService);

  user = signal<UserResponse | null>(null);
  isLoading = signal(true);
  isSaving = signal(false);
  errorMessage = signal('');
  successMessage = signal('');

  // Change password
  showChangePassword = signal(false);
  currentPassword = '';
  newPassword = '';
  confirmPassword = '';
  hideCurrentPassword = signal(true);
  hideNewPassword = signal(true);
  hideConfirmPassword = signal(true);
  passwordError = signal('');
  passwordSuccess = signal('');

  ngOnInit() {
    this.loadProfile();
  }

  loadProfile() {
    this.isLoading.set(true);
    this.authService.getProfile().subscribe({
      next: (user) => {
        this.user.set(user);
        this.isLoading.set(false);
      },
      error: (err) => {
        this.isLoading.set(false);
        const storedUser = this.authService.currentUser();
        if (storedUser) {
          this.user.set(storedUser);
        } else {
          this.errorMessage.set(err.message || 'Erreur de chargement du profil');
        }
      }
    });
  }

  toggleChangePassword() {
    this.showChangePassword.update(v => !v);
    this.passwordError.set('');
    this.passwordSuccess.set('');
    this.currentPassword = '';
    this.newPassword = '';
    this.confirmPassword = '';
  }

  onChangePassword() {
    this.passwordError.set('');

    if (!this.currentPassword || !this.newPassword || !this.confirmPassword) {
      this.passwordError.set('Veuillez remplir tous les champs');
      return;
    }

    if (this.newPassword !== this.confirmPassword) {
      this.passwordError.set('Les mots de passe ne correspondent pas');
      return;
    }

    if (this.newPassword.length < 8) {
      this.passwordError.set('Le mot de passe doit contenir au moins 8 caractères');
      return;
    }

    if (!/[A-Z]/.test(this.newPassword) || !/[a-z]/.test(this.newPassword) ||
      !/\d/.test(this.newPassword) || !/[!@#$%^&*()_+\-=\[\]{};':",./<>?]/.test(this.newPassword)) {
      this.passwordError.set('Majuscule, minuscule, chiffre et caractère spécial requis');
      return;
    }

    this.isSaving.set(true);

    this.authService.changePassword({
      current_password: this.currentPassword,
      new_password: this.newPassword
    }).subscribe({
      next: () => {
        this.isSaving.set(false);
        this.passwordSuccess.set('Mot de passe modifié avec succès !');
        this.currentPassword = '';
        this.newPassword = '';
        this.confirmPassword = '';
      },
      error: (err) => {
        this.isSaving.set(false);
        this.passwordError.set(err.message || 'Erreur lors du changement de mot de passe');
      }
    });
  }

  getInitials(): string {
    const u = this.user();
    if (!u) return '?';
    if (u.full_name) {
      const parts = u.full_name.split(' ');
      return parts.map(p => p[0]).slice(0, 2).join('').toUpperCase();
    }
    return u.username.substring(0, 2).toUpperCase();
  }

  getMemberSince(): string {
    const u = this.user();
    if (!u?.created_at) return '';
    const date = new Date(u.created_at);
    return date.toLocaleDateString('fr-FR', { year: 'numeric', month: 'long', day: 'numeric' });
  }

  getRoleBadge(): string {
    const role = this.user()?.role;
    switch (role) {
      case 'admin': return 'Administrateur';
      case 'formateur': return 'Formateur';
      default: return 'Apprenant';
    }
  }

  getRoleIcon(): string {
    const role = this.user()?.role;
    switch (role) {
      case 'admin': return 'fas fa-crown';
      case 'formateur': return 'fas fa-chalkboard-teacher';
      default: return 'fas fa-graduation-cap';
    }
  }
}
