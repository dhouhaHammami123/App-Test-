import { Component, signal, computed, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TranslateModule } from '@ngx-translate/core';
import { LanguageService } from '../../core/services/language.service';
import { UserService, UserItem, UsersStats } from '../../core/services/user';
import { finalize, timeout } from 'rxjs';

@Component({
  selector: 'app-users-management',
  imports: [CommonModule, FormsModule, TranslateModule],
  templateUrl: './users-management.html',
  styleUrl: './users-management.css',
})
export class UsersManagement implements OnInit {
  private languageService = inject(LanguageService);
  private userService = inject(UserService);
  currentLang = this.languageService.currentLang;

  searchTerm = signal('');
  roleFilter = signal<string>('all');
  statusFilter = signal<string>('all');
  currentPage = signal(1);
  itemsPerPage = 10;
  totalPages = signal(1);
  totalUsers = signal(0);

  showAddModal = signal(false);
  showDeleteModal = signal(false);
  selectedUser = signal<UserItem | null>(null);
  isLoading = signal(false);

  // Add user form
  newUser = { username: '', email: '', password: '', full_name: '', role: 'apprenant' };

  users = signal<UserItem[]>([]);
  stats = signal<UsersStats>({ total: 0, apprenants: 0, formateurs: 0, admins: 0, actifs: 0, inactifs: 0 });
  error = signal('');
  success = signal('');

  ngOnInit() {
    this.loadUsers();
    this.loadStats();
  }

  loadUsers() {
    this.isLoading.set(true);
    this.error.set('');
    const isActive = this.statusFilter() === 'actif' ? true : this.statusFilter() === 'inactif' ? false : undefined;
    this.userService.getUsers(
      this.currentPage(), this.itemsPerPage,
      this.searchTerm() || undefined,
      this.roleFilter() !== 'all' ? this.roleFilter() : undefined,
      isActive,
    ).pipe(
      timeout(15000),
      finalize(() => this.isLoading.set(false)),
    ).subscribe({
      next: (res) => {
        this.users.set(res.users);
        this.totalPages.set(res.pages);
        this.totalUsers.set(res.total);
      },
      error: (err) => {
        this.error.set(err.error?.detail || 'Erreur de chargement');
      }
    });
  }

  loadStats() {
    this.userService.getStats().subscribe({
      next: (s) => this.stats.set(s),
      error: () => { }
    });
  }

  onSearch() { this.currentPage.set(1); this.loadUsers(); }
  onFilterChange() { this.currentPage.set(1); this.loadUsers(); }

  createUser() {
    this.userService.createUser(this.newUser).subscribe({
      next: () => {
        this.showAddModal.set(false);
        this.newUser = { username: '', email: '', password: '', full_name: '', role: 'apprenant' };
        this.success.set('Utilisateur créé avec succès');
        this.loadUsers();
        this.loadStats();
        setTimeout(() => this.success.set(''), 3000);
      },
      error: (err) => this.error.set(err.error?.detail || 'Erreur de création')
    });
  }

  changeRole(user: UserItem, newRole: string) {
    this.userService.updateRole(user.id, newRole).subscribe({
      next: () => { this.loadUsers(); this.loadStats(); },
      error: (err) => this.error.set(err.error?.detail || 'Erreur')
    });
  }

  toggleStatus(user: UserItem) {
    this.userService.updateStatus(user.id, !user.is_active).subscribe({
      next: () => { this.loadUsers(); this.loadStats(); },
      error: (err) => this.error.set(err.error?.detail || 'Erreur')
    });
  }

  openDeleteModal(user: UserItem) {
    this.selectedUser.set(user);
    this.showDeleteModal.set(true);
  }

  deleteUser() {
    const user = this.selectedUser();
    if (!user) return;
    this.userService.deleteUser(user.id).subscribe({
      next: () => {
        this.showDeleteModal.set(false);
        this.selectedUser.set(null);
        this.success.set('Utilisateur supprimé');
        this.loadUsers();
        this.loadStats();
        setTimeout(() => this.success.set(''), 3000);
      },
      error: (err) => this.error.set(err.error?.detail || 'Erreur')
    });
  }

  goToPage(page: number) {
    if (page >= 1 && page <= this.totalPages()) {
      this.currentPage.set(page);
      this.loadUsers();
    }
  }

  getAvatar(user: UserItem): string {
    return (user.full_name || user.username).charAt(0).toUpperCase();
  }

  getRoleBadgeClass(role: string): string {
    switch (role) { case 'admin': return 'badge-admin'; case 'formateur': return 'badge-formateur'; default: return 'badge-apprenant'; }
  }

  getRoleLabel(role: string): string {
    switch (role) { case 'admin': return 'Administrateur'; case 'formateur': return 'Formateur'; default: return 'Apprenant'; }
  }
}
