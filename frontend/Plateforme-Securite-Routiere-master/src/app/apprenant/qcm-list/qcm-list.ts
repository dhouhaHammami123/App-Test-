import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { QcmService, QCMListItem } from '../../core/services/qcm';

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
  loading = false;
  error = '';

  constructor(private qcmService: QcmService) { }

  ngOnInit() {
    this.load();
  }

  load() {
    this.loading = true;
    this.qcmService.listPublished(this.selectedCategory || undefined).subscribe({
      next: (data) => {
        this.qcms = data;
        this.filtered = data;
        this.loading = false;
      },
      error: (err) => {
        this.error = err.error?.detail || 'Erreur de chargement';
        this.loading = false;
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
