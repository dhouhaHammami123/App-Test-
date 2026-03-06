import { Component, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { TranslateModule } from '@ngx-translate/core';
import { AuthService } from '../../core/services/auth.service';

@Component({
    selector: 'app-forgot-password',
    imports: [CommonModule, RouterLink, FormsModule, TranslateModule],
    templateUrl: './forgot-password.html',
    styleUrl: './forgot-password.css',
})
export class ForgotPassword {
    private authService = inject(AuthService);
    private router = inject(Router);

    email = '';
    isLoading = signal(false);
    errorMessage = signal('');
    successMessage = signal('');

    onSubmit() {
        if (!this.email.trim()) {
            this.errorMessage.set('Veuillez saisir votre adresse email');
            return;
        }

        this.isLoading.set(true);
        this.errorMessage.set('');
        this.successMessage.set('');

        this.authService.forgotPassword(this.email).subscribe({
            next: () => {
                this.isLoading.set(false);
                this.successMessage.set('Un code de réinitialisation a été envoyé à votre adresse email.');
                // Navigate to reset password page after a short delay
                setTimeout(() => {
                    this.router.navigate(['/auth/reset-password'], { queryParams: { email: this.email } });
                }, 2000);
            },
            error: (err) => {
                this.isLoading.set(false);
                this.errorMessage.set(err.message || 'Erreur lors de l\'envoi du code');
            }
        });
    }
}
