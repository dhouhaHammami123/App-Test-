import { ChangeDetectorRef, Component, NgZone, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { QcmService, QCMCategory, QCMListItem } from '../../core/services/qcm';
import { take } from 'rxjs';

@Component({
  selector: 'app-qcm-management',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  templateUrl: './qcm-management.html',
  styleUrl: './qcm-management.css',
})
export class QcmManagement implements OnInit {
  qcms: QCMListItem[] = [];
  total = 0;
  page = 1;
  pages = 1;
  pagesArray: number[] = [];
  limit = 10;
  filterCategory = '';
  filterPublished: string = '';
  categories: QCMCategory[] = [];
  loading = false;
  error = '';
  success = '';

  constructor(
    private qcmService: QcmService,
    private zone: NgZone,
    private cdr: ChangeDetectorRef,
  ) { }

  ngOnInit() {
    this.loadCategories();
    this.loadQcms();
  }

  loadCategories() {
    this.qcmService.listCategories().subscribe({
      next: (rows) => {
        this.zone.run(() => {
          this.categories = rows;
          this.cdr.detectChanges();
        });
      },
      error: () => {
        this.zone.run(() => {
          this.categories = [];
          this.cdr.detectChanges();
        });
      }
    });
  }

  loadQcms() {
    this.loading = true;
    this.error = '';

    const pub = this.filterPublished === '' ? undefined
      : this.filterPublished === 'true';

    this.qcmService.adminListQcms(
      this.page, this.limit,
      this.filterCategory || undefined, pub
    )
      .pipe(take(1))
      .subscribe({
        next: (res) => {
          this.zone.run(() => {
            this.qcms = Array.isArray(res?.qcms) ? res.qcms : [];
            this.total = res?.total ?? this.qcms.length;
            this.pages = res?.pages ?? 1;
            this.pagesArray = Array.from({ length: this.pages }, (_, i) => i + 1);
            this.loading = false;
            this.cdr.detectChanges();
          });
        },
        error: (err) => {
          this.zone.run(() => {
            this.qcms = [];
            this.total = 0;
            this.pages = 1;
            this.pagesArray = [];
            this.loading = false;
            this.error = err?.error?.detail || 'Erreur de chargement des QCM.';
            this.cdr.detectChanges();
          });
        }
      });
  }

  onFilter() {
    this.page = 1;
    this.loadQcms();
  }

  goPage(p: number) {
    if (p < 1 || p > this.pages) return;
    this.page = p;
    this.loadQcms();
  }

  togglePublish(qcm: QCMListItem) {
    this.qcmService.togglePublish(qcm.id).subscribe({
      next: (res) => {
        this.zone.run(() => {
          qcm.is_published = res.is_published;
          this.success = `QCM "${qcm.title}" ${res.is_published ? 'publié' : 'dépublié'}`;
          this.loadQcms();
          this.cdr.detectChanges();
          setTimeout(() => {
            this.success = '';
            this.cdr.detectChanges();
          }, 3000);
        });
      },
      error: () => {
        this.zone.run(() => {
          this.error = 'Erreur lors de la publication';
          this.cdr.detectChanges();
        });
      }
    });
  }

  deleteQcm(qcm: QCMListItem) {
    if (!confirm(`Supprimer le QCM "${qcm.title}" ?`)) return;
    this.qcmService.deleteQcm(qcm.id).subscribe({
      next: () => {
        this.zone.run(() => {
          this.success = 'QCM supprimé';
          this.loadQcms();
          this.cdr.detectChanges();
          setTimeout(() => {
            this.success = '';
            this.cdr.detectChanges();
          }, 3000);
        });
      },
      error: () => {
        this.zone.run(() => {
          this.error = 'Erreur lors de la suppression';
          this.cdr.detectChanges();
        });
      }
    });
  }

  getDifficultyBadge(d: string): string {
    switch (d) {
      case 'facile': return 'badge bg-success';
      case 'moyen': return 'badge bg-warning text-dark';
      case 'difficile': return 'badge bg-danger';
      default: return 'badge bg-secondary';
    }
  }
}