import { Component, signal, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { BaseChartDirective } from 'ng2-charts';
import { ChartData, ChartConfiguration } from 'chart.js';
import { StatisticsService } from '../../core/services/statistics';

@Component({
  selector: 'app-dashboard',
  imports: [CommonModule, RouterLink, BaseChartDirective],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
})
export class Dashboard implements OnInit {
  private statisticsService = inject(StatisticsService);
  userName = 'Ahmed';

  // Progress stats
  progressStats = [
    { label: 'Cours disponibles', value: 0, total: null, icon: 'fas fa-book-open', color: 'primary' },
    { label: 'QCM réussis', value: 0, total: 0, icon: 'fas fa-clipboard-check', color: 'success' },
    { label: 'QCM échoués', value: 0, total: null, icon: 'fas fa-times-circle', color: 'danger' },
    { label: 'Score moyen', value: 0, total: 100, icon: 'fas fa-star', color: 'info', suffix: '%' }
  ];

  ngOnInit(): void {
    this.statisticsService.getApprenantStats().subscribe({
      next: (stats) => {
        this.progressStats[0].value = stats.courses.available;
        this.progressStats[1].value = stats.qcm.passed;
        this.progressStats[1].total = stats.qcm.completed;
        this.progressStats[2].value = stats.qcm.failed;
        this.progressStats[3].value = stats.qcm.avg_score;
      }
    });
  }

  // Current courses
  currentCourses = signal([
    { id: 1, title: 'Code de la route - Les bases', progress: 85, lessons: 12, completed: 10, image: 'code-route', duration: '2h 30min' },
    { id: 2, title: 'Signalisation routière', progress: 60, lessons: 8, completed: 5, image: 'signalisation', duration: '1h 45min' },
    { id: 3, title: 'Premiers secours', progress: 30, lessons: 10, completed: 3, image: 'secours', duration: '2h 00min' }
  ]);

  // Recent QCM results
  recentQcm = [
    { title: 'QCM Code de la route', score: 85, total: 20, correct: 17, date: 'Il y a 2 jours', passed: true },
    { title: 'QCM Signalisation', score: 70, total: 15, correct: 11, date: 'Il y a 5 jours', passed: true },
    { title: 'QCM Conduite défensive', score: 55, total: 20, correct: 11, date: 'Il y a 1 semaine', passed: false }
  ];

  // Recommended courses
  recommendedCourses = [
    { id: 4, title: 'Conduite de nuit', description: 'Apprenez les règles de sécurité pour conduire la nuit', duration: '1h 30min', level: 'Intermédiaire' },
    { id: 5, title: 'Éco-conduite', description: 'Techniques pour une conduite économique et écologique', duration: '1h 00min', level: 'Débutant' }
  ];

  // Weekly progress chart
  weeklyChartData: ChartData<'line'> = {
    labels: ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'],
    datasets: [
      {
        label: 'Minutes d\'étude',
        data: [45, 60, 30, 90, 120, 75, 45],
        borderColor: '#1565c0',
        backgroundColor: 'rgba(21, 101, 192, 0.1)',
        fill: true,
        tension: 0.4
      }
    ]
  };

  weeklyChartOptions: ChartConfiguration<'line'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false }
    },
    scales: {
      y: { beginAtZero: true }
    }
  };

  // Skills radar chart
  skillsChartData: ChartData<'radar'> = {
    labels: ['Code route', 'Signalisation', 'Premiers secours', 'Conduite', 'Sécurité'],
    datasets: [
      {
        label: 'Vos compétences',
        data: [85, 70, 45, 60, 75],
        backgroundColor: 'rgba(21, 101, 192, 0.2)',
        borderColor: '#1565c0',
        borderWidth: 2,
        pointBackgroundColor: '#1565c0'
      }
    ]
  };

  skillsChartOptions: ChartConfiguration<'radar'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    scales: {
      r: {
        beginAtZero: true,
        max: 100
      }
    }
  };

  getProgressColor(progress: number): string {
    if (progress >= 80) return '#2e7d32';
    if (progress >= 50) return '#ff6f00';
    return '#1565c0';
  }
}
