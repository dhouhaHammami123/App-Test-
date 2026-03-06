import { Component, signal, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, Router, ActivatedRoute } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { TranslateModule } from '@ngx-translate/core';
import { AuthService } from '../../core/services/auth.service';

@Component({
    selector: 'app-reset-password',
    imports: [CommonModule, RouterLink, FormsModule, TranslateModule],
    templateUrl: './reset-password.html',
    styleUrl: './reset-password.css',
})
export class ResetPassword implements OnInit {
    private authService = inject(AuthService);
    private router = inject(Router);
    private route = inject(ActivatedRoute);

    email = '';
    code = '';
    newPassword = '';
    confirmPassword = '';
    hidePassword = signal(true);
    hideConfirm = signal(true);
    isLoading = signal(false);
    errorMessage = signal('');
    successMessage = signal('');

    ngOnInit() {
        this.route.queryParams.subscribe(params => {
            if (params['email']) {
                this.email = params['email'];
            }
        });
    }

    togglePasswordVisibility() {
        this.hidePassword.update(v => !v);
    }

    toggleConfirmVisibility() {
        this.hideConfirm.update(v => !v);
    }

    onSubmit() {
        this.errorMessage.set('');

        if (!this.email || !this.code || !this.newPassword || !this.confirmPassword) {
            this.errorMessage.set('Veuillez remplir tous les champs');
            return;
        }

        if (this.newPassword !== this.confirmPassword) {
            this.errorMessage.set('Les mots de passe ne correspondent pas');
            return;
        }

        if (this.newPassword.length < 8) {
            this.errorMessage.set('Le mot de passe doit contenir au moins 8 caractères');
            return;
        }

        if (!/[A-Z]/.test(this.newPassword) || !/[a-z]/.test(this.newPassword) ||
            !/\d/.test(this.newPassword) || !/[!@#$%^&*()_+\-=\[\]{};':",./<>?]/.test(this.newPassword)) {
            this.errorMessage.set('Le mot de passe doit contenir majuscule, minuscule, chiffre et caractère spécial');
            return;
        }

        this.isLoading.set(true);

        this.authService.resetPassword({
            email: this.email,
            code: this.code,
            new_password: this.newPassword
        }).subscribe({
            next: () => {
                this.isLoading.set(false);
                this.successMessage.set('Mot de passe réinitialisé avec succès ! Redirection...');
                setTimeout(() => {
                    this.router.navigate(['/auth/login']);
                }, 2000);
            },
            error: (err) => {
                this.isLoading.set(false);
                this.errorMessage.set(err.message || 'Code invalide ou expiré');
            }
        });
    }
}
