import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-chatbot-training',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './chatbot-training.html',
  styleUrl: './chatbot-training.css',
})
export class ChatbotTraining implements OnInit {
  stats: any = null;
  loading = false;
  ingesting = false;
  error = '';
  success = '';
  ingestResult: any = null;

  private api = `${environment.apiUrl}/api/documents`;

  constructor(private http: HttpClient) { }

  ngOnInit() {
    this.loadStats();
  }

  loadStats() {
    this.loading = true;
    this.http.get<any>(`${this.api}/stats`).subscribe({
      next: (res) => { this.stats = res; this.loading = false; },
      error: (err) => {
        this.error = err.error?.detail || 'Erreur de chargement des stats';
        this.loading = false;
      }
    });
  }

  startIngestion() {
    if (!confirm('Lancer l\'ingestion ? Cela va réindexer tous les documents dans le chatbot.')) return;
    this.ingesting = true;
    this.error = '';
    this.success = '';
    this.ingestResult = null;

    this.http.post<any>(`${this.api}/ingest`, {}).subscribe({
      next: (res) => {
        this.ingestResult = res;
        this.success = res.message;
        this.ingesting = false;
        this.loadStats();
      },
      error: (err) => {
        this.error = err.error?.detail || 'Erreur lors de l\'ingestion';
        this.ingesting = false;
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
