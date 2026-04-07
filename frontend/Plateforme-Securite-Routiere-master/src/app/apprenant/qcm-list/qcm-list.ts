import { ChangeDetectorRef, Component, NgZone, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { QcmService, QCMCategory, QCMListItem } from '../../core/services/qcm';
import { timeout } from 'rxjs';

@Component({
  selector: 'app-qcm-list',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  templateUrl: './qcm-list.html',
  styleUrl: './qcm-list.css',
})
export class QcmList implements OnInit {
  qcms: QCMListItem[] = [];
  filtered: QCMListItem[] = [];
  selectedCategory = '';
  categories: QCMCategory[] = [];
  loading = false;
  error = '';

  constructor(
    private qcmService: QcmService,
    private zone: NgZone,
    private cdr: ChangeDetectorRef,
  ) { }

  ngOnInit() {
    this.loadCategories();
    this.load();
  }

  loadCategories() {
    this.qcmService.listCategories().subscribe({
      next: (rows) => {
        this.zone.run(() => {
          this.categories = rows.filter(c => c.is_active);
          this.cdr.detectChanges();
        });
      },
      error: () => { }
    });
  }

  load() {
    this.loading = true;
    this.error = '';
    this.qcmService.listPublished(this.selectedCategory || undefined)
      .pipe(
        timeout(15000)
      )
      .subscribe({
        next: (data) => {
          this.zone.run(() => {
            this.qcms = data;
            this.filtered = data;
            this.loading = false;
            this.cdr.detectChanges();
          });
        },
        error: (err) => {
          this.zone.run(() => {
            this.qcms = [];
            this.filtered = [];
            this.error = err.error?.detail || 'Erreur de chargement';
            this.loading = false;
            this.cdr.detectChanges();
          });
        }
      });
  }

  onCategoryChange() {
    this.load();
  }

  getDifficultyClass(d: string): string {
    switch (d) {
      case 'facile': return 'text-bg-success';
      case 'moyen': return 'text-bg-warning';
      case 'difficile': return 'text-bg-danger';
      default: return 'text-bg-secondary';
    }
  }
}
