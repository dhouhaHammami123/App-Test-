import { Component, signal, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { BaseChartDirective } from 'ng2-charts';
import { ChartConfiguration, ChartData, Chart, registerables } from 'chart.js';
import { TranslateModule } from '@ngx-translate/core';
import { LanguageService } from '../../core/services/language.service';
import { StatisticsService } from '../../core/services/statistics';

// Register Chart.js components
Chart.register(...registerables);

@Component({
  selector: 'app-dashboard',
  imports: [CommonModule, RouterLink, BaseChartDirective, TranslateModule],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
})
export class Dashboard implements OnInit {
  private languageService = inject(LanguageService);
  private statisticsService = inject(StatisticsService);
  currentLang = this.languageService.currentLang;
  currentDate = new Date();

  // KPIs
  kpis = [
    {
      title: 'Total Utilisateurs',
      value: 0 as number | string,
      change: '',
      trend: 'up',
      icon: 'fas fa-users',
      color: 'primary'
    },
    {
      title: 'Cours Publiés',
      value: 0 as number | string,
      change: '',
      trend: 'up',
      icon: 'fas fa-book-open',
      color: 'success'
    },
    {
      title: 'QCM Complétés',
      value: 0 as number | string,
      change: '',
      trend: 'up',
      icon: 'fas fa-clipboard-check',
      color: 'warning'
    },
    {
      title: 'Taux de Réussite',
      value: '0%' as number | string,
      change: '',
      trend: 'up',
      icon: 'fas fa-chart-line',
      color: 'info'
    }
  ];

  ngOnInit(): void {
    this.statisticsService.getAdminStats().subscribe({
      next: (stats) => {
        this.kpis[0].value = stats.users.total;
        this.kpis[1].value = stats.courses.published;
        this.kpis[2].value = stats.qcm.total_results;
        this.kpis[3].value = stats.qcm.pass_rate + '%';
        this.userTypesChartData.datasets[0].data = [stats.users.apprenants, stats.users.formateurs, stats.users.admins];
      }
    });
  }

  // Quick actions
  quickActions = [
    { label: 'Ajouter un cours', icon: 'fas fa-plus', route: '/formateur/cours/create', color: 'btn-primary' },
    { label: 'Créer un QCM', icon: 'fas fa-clipboard-list', route: '/admin/qcm/create', color: 'btn-success' },
    { label: 'Gérer utilisateurs', icon: 'fas fa-user-cog', route: '/admin/users', color: 'btn-warning' },
    { label: 'Voir documents', icon: 'fas fa-file-pdf', route: '/admin/documents', color: 'btn-info' }
  ];

  // Recent activities
  recentActivities = signal([
    { user: 'Ahmed Ben Ali', action: 'a complété le cours "Code de la route"', time: 'Il y a 5 min', avatar: 'A' },
    { user: 'Fatma Trabelsi', action: 'a réussi le QCM avec 85%', time: 'Il y a 12 min', avatar: 'F' },
    { user: 'Mohamed Sfar', action: 's\'est inscrit sur la plateforme', time: 'Il y a 25 min', avatar: 'M' },
    { user: 'Sarra Gharbi', action: 'a posé une question au chatbot', time: 'Il y a 1h', avatar: 'S' },
    { user: 'Karim Jebali', action: 'a téléchargé un document PDF', time: 'Il y a 2h', avatar: 'K' }
  ]);

  // Users line chart config
  usersChartData: ChartData<'line'> = {
    labels: ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil'],
    datasets: [
      {
        label: 'Nouveaux utilisateurs',
        data: [65, 89, 120, 178, 210, 285, 320],
        borderColor: '#1565c0',
        backgroundColor: 'rgba(21, 101, 192, 0.1)',
        fill: true,
        tension: 0.4
      }
    ]
  };

  usersChartOptions: ChartConfiguration<'line'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false }
    },
    scales: {
      y: { beginAtZero: true }
    }
  };

  // QCM results bar chart
  qcmChartData: ChartData<'bar'> = {
    labels: ['Code route', 'Signalisation', 'Premiers secours', 'Conduite', 'Sécurité'],
    datasets: [
      {
        label: 'Réussite (%)',
        data: [82, 75, 68, 85, 71],
        backgroundColor: [
          'rgba(21, 101, 192, 0.8)',
          'rgba(46, 125, 50, 0.8)',
          'rgba(255, 111, 0, 0.8)',
          'rgba(0, 151, 167, 0.8)',
          'rgba(123, 31, 162, 0.8)'
        ],
        borderRadius: 8
      }
    ]
  };

  qcmChartOptions: ChartConfiguration<'bar'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false }
    },
    scales: {
      y: {
        beginAtZero: true,
        max: 100
      }
    }
  };

  // User types doughnut chart
  userTypesChartData: ChartData<'doughnut'> = {
    labels: ['Apprenants', 'Formateurs', 'Administrateurs'],
    datasets: [
      {
        data: [1150, 85, 13],
        backgroundColor: [
          '#1565c0',
          '#ff6f00',
          '#2e7d32'
        ],
        borderWidth: 0
      }
    ]
  };

  userTypesChartOptions: ChartConfiguration<'doughnut'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '70%',
    plugins: {
      legend: {
        position: 'bottom'
      }
    }
  };

  // Top courses
  topCourses = [
    { title: 'Code de la route - Les bases', views: 1250, completion: 92 },
    { title: 'Signalisation routière', views: 980, completion: 87 },
    { title: 'Premiers secours en cas d\'accident', views: 856, completion: 78 },
    { title: 'Conduite défensive', views: 720, completion: 85 },
    { title: 'Règles de priorité', views: 654, completion: 81 }
  ];
}
