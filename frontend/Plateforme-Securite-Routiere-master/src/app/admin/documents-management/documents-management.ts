import { ChangeDetectorRef, Component, NgZone, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { finalize, timeout } from 'rxjs';

interface DocFile {
  name: string;
  language: string;
  size: number;
  extension: string;
  path: string;
}

@Component({
  selector: 'app-documents-management',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './documents-management.html',
  styleUrl: './documents-management.css',
})
export class DocumentsManagement implements OnInit {
  private zone = inject(NgZone);
  private cdr = inject(ChangeDetectorRef);

  documents: DocFile[] = [];
  loading = false;
  uploading = false;
  error = '';
  success = '';
  filterLang = '';

  // Upload form
  selectedFile: File | null = null;
  uploadLang = 'fr';
  private readonly requestTimeoutMs = 15000;

  private api = `${environment.apiUrl}/api/documents`;

  constructor(private http: HttpClient) { }

  private refreshView(): void {
    this.zone.run(() => {
      this.cdr.detectChanges();
    });
  }

  ngOnInit() {
    this.load();
  }

  load() {
    this.loading = true;
    this.error = '';
    const url = this.filterLang ? `${this.api}?lang=${this.filterLang}` : this.api;
    this.http.get<{ documents: DocFile[]; total: number }>(url)
      .pipe(
        timeout(this.requestTimeoutMs),
        finalize(() => {
          this.loading = false;
          this.refreshView();
        }),
      ).subscribe({
        next: (res) => {
          this.documents = res.documents;
          this.refreshView();
        },
        error: (err) => {
          this.error = err?.name === 'TimeoutError'
            ? 'Le chargement des documents a expiré. Réessayez.'
            : (err.error?.detail || 'Erreur de chargement');
          this.refreshView();
        }
      });
  }

  onFileSelect(event: Event) {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      this.selectedFile = input.files[0];
    }
  }

  upload() {
    if (!this.selectedFile) return;
    this.uploading = true;
    this.error = '';

    const formData = new FormData();
    formData.append('file', this.selectedFile);
    formData.append('language', this.uploadLang);

    this.http.post<{ message: string; file: DocFile }>(`${this.api}/upload`, formData)
      .pipe(
        timeout(this.requestTimeoutMs),
        finalize(() => {
          this.uploading = false;
          this.refreshView();
        }),
      )
      .subscribe({
        next: (res) => {
          this.success = res.message;
          this.selectedFile = null;
          this.refreshView();
          this.load();
          setTimeout(() => this.success = '', 3000);
        },
        error: (err) => {
          this.error = err?.name === 'TimeoutError'
            ? 'Upload expiré. Vérifiez le backend puis réessayez.'
            : (err.error?.detail || 'Erreur lors de l\'upload');
          this.refreshView();
        }
      });
  }

  deleteDoc(doc: DocFile) {
    if (!confirm(`Supprimer "${doc.name}" ?`)) return;
    this.http.delete<{ message: string }>(`${this.api}/${doc.language}/${doc.name}`)
      .pipe(timeout(this.requestTimeoutMs))
      .subscribe({
        next: (res) => {
          this.success = res.message;
          this.refreshView();
          this.load();
          setTimeout(() => this.success = '', 3000);
        },
        error: (err) => {
          this.error = err?.name === 'TimeoutError'
            ? 'Suppression expirée. Vérifiez le backend puis réessayez.'
            : (err.error?.detail || 'Erreur lors de la suppression');
          this.refreshView();
        }
      });
  }

  formatSize(bytes: number): string {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  }

  getExtIcon(ext: string): string {
    switch (ext) {
      case '.pdf': return 'bi-file-earmark-pdf text-danger';
      case '.docx': return 'bi-file-earmark-word text-primary';
      case '.txt': return 'bi-file-earmark-text text-secondary';
      default: return 'bi-file-earmark';
    }
  }
}
