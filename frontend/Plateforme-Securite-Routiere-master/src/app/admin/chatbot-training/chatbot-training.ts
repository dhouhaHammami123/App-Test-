import { ChangeDetectorRef, Component, NgZone, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { finalize, timeout } from 'rxjs';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-chatbot-training',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './chatbot-training.html',
  styleUrl: './chatbot-training.css',
})
export class ChatbotTraining implements OnInit {
  private zone = inject(NgZone);
  private cdr = inject(ChangeDetectorRef);

  stats: any = null;
  loading = false;
  ingesting = false;
  error = '';
  success = '';
  ingestResult: any = null;
  private readonly statsTimeoutMs = 15000;
  private readonly ingestTimeoutMs = 120000;

  private api = `${environment.apiUrl}/api/documents`;

  constructor(private http: HttpClient) { }

  private refreshView(): void {
    this.zone.run(() => {
      this.cdr.detectChanges();
    });
  }

  ngOnInit() {
    this.loadStats();
  }

  loadStats() {
    this.error = '';
    this.loading = true;
    this.http.get<any>(`${this.api}/stats`)
      .pipe(
        timeout(this.statsTimeoutMs),
        finalize(() => {
          this.loading = false;
          this.refreshView();
        }),
      )
      .subscribe({
        next: (res) => {
          this.stats = res;
          this.refreshView();
        },
        error: (err) => {
          this.error = err?.name === 'TimeoutError'
            ? 'Le chargement des statistiques a expiré. Réessayez.'
            : (err.error?.detail || 'Erreur de chargement des stats');
          this.refreshView();
        }
      });
  }

  startIngestion() {
    if (this.ingesting) return;
    if (!confirm('Lancer l\'ingestion ? Cela va réindexer tous les documents dans le chatbot.')) return;
    this.ingesting = true;
    this.error = '';
    this.success = '';
    this.ingestResult = null;

    this.http.post<any>(`${this.api}/ingest`, {})
      .pipe(
        timeout(this.ingestTimeoutMs),
        finalize(() => {
          this.ingesting = false;
          this.refreshView();
        }),
      )
      .subscribe({
        next: (res) => {
          this.ingestResult = res;
          this.success = res.message;
          this.refreshView();
          this.loadStats();
        },
        error: (err) => {
          this.error = err?.name === 'TimeoutError'
            ? 'L\'ingestion prend trop de temps. Vérifiez le backend puis réessayez.'
            : (err.error?.detail || 'Erreur lors de l\'ingestion');
          this.refreshView();
        }
      });
  }

  formatSize(bytes: number): string {
    if (!bytes) return '0 B';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  }
}
