import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { StatisticsService, AdminStats } from '../../core/services/statistics';

@Component({
  selector: 'app-statistics',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './statistics.html',
  styleUrl: './statistics.css',
})
export class Statistics implements OnInit {
  stats: AdminStats | null = null;
  loading = true;
  error = '';

  constructor(private statsService: StatisticsService) { }

  ngOnInit() {
    this.statsService.getAdminStats().subscribe({
      next: (data) => { this.stats = data; this.loading = false; },
      error: (err) => { this.error = err.error?.detail || 'Erreur de chargement'; this.loading = false; }
    });
  }
}
