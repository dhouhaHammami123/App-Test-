import { ApplicationRef, ChangeDetectorRef, Component, signal, inject, NgZone, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { BaseChartDirective } from 'ng2-charts';
import { ChartConfiguration, ChartData, Chart, registerables } from 'chart.js';
import { TranslateModule } from '@ngx-translate/core';
import { catchError, finalize, forkJoin, of, timeout } from 'rxjs';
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
  private zone = inject(NgZone);
  private cdr = inject(ChangeDetectorRef);
  private appRef = inject(ApplicationRef);
  private readonly requestTimeoutMs = 15000;
  currentLang = this.languageService.currentLang;
  currentDate = new Date();
  loading = signal(true);
  error = signal('');

  private refreshView(): void {
    this.zone.run(() => {
      this.cdr.detectChanges();
      // Force a global CD pass for rare cases where UI updates only after user interaction.
      this.appRef.tick();
    });
  }

  // KPIs
  kpis = [
    {
      title: 'Total Utilisateurs',
      value: 0 as number | string,
      change: '0 actifs',
      trend: 'up',
      icon: 'fas fa-users',
      color: 'primary'
    },
    {
      title: 'Cours Publiés',
      value: 0 as number | string,
      change: '0 au total',
      trend: 'up',
      icon: 'fas fa-book-open',
      color: 'success'
    },
    {
      title: 'QCM Complétés',
      value: 0 as number | string,
      change: '0 tentatives',
      trend: 'up',
      icon: 'fas fa-clipboard-check',
      color: 'warning'
    },
    {
      title: 'Taux de Réussite',
      value: '0%' as number | string,
      change: 'Score moyen 0%',
      trend: 'up',
      icon: 'fas fa-chart-line',
      color: 'info'
    }
  ];

  ngOnInit(): void {
    this.loading.set(true);
    this.error.set('');

    forkJoin({
      stats: this.statisticsService.getAdminStats().pipe(
        timeout(this.requestTimeoutMs),
        catchError(() => of({
          users: { total: 0, active: 0, admins: 0, formateurs: 0, apprenants: 0 },
          qcm: { total: 0, published: 0, total_results: 0, avg_score: 0, pass_rate: 0 },
          courses: { total: 0, published: 0 },
        }))
      ),
      details: this.statisticsService.getAdminDashboardDetails().pipe(
        timeout(this.requestTimeoutMs),
        catchError(() => of({
          monthly_registrations: [],
          qcm_success_by_category: [],
          top_courses: [],
          recent_activities: [],
        }))
      ),
    })
      .pipe(
        finalize(() => {
          this.loading.set(false);
          this.refreshView();
        }),
      )
      .subscribe({
        next: ({ stats, details }) => {
          this.zone.run(() => {
            this.kpis[0].value = stats.users.total;
            this.kpis[0].change = `${stats.users.active} actifs`;

            this.kpis[1].value = stats.courses.published;
            this.kpis[1].change = `${stats.courses.total} au total`;

            this.kpis[2].value = stats.qcm.total_results;
            this.kpis[2].change = `${stats.qcm.total} QCM créés`;

            this.kpis[3].value = `${stats.qcm.pass_rate}%`;
            this.kpis[3].change = `Score moyen ${stats.qcm.avg_score}%`;

            this.userTypesChartData.datasets[0].data = [
              stats.users.apprenants,
              stats.users.formateurs,
              stats.users.admins,
            ];

            this.usersChartData.labels = details.monthly_registrations.map((m) => m.label);
            this.usersChartData.datasets[0].data = details.monthly_registrations.map((m) => m.count);

            this.qcmChartData.labels = details.qcm_success_by_category.map((c) => c.label);
            this.qcmChartData.datasets[0].data = details.qcm_success_by_category.map((c) => c.success_rate);

            this.topCourses = details.top_courses.map((course) => ({
              title: course.title,
              status: course.is_published ? 'Publié' : 'Brouillon',
              badgeClass: course.is_published ? 'badge-success' : 'badge-warning',
              createdAt: new Date(course.created_at),
              category: course.category,
            }));

            this.recentActivities.set(
              details.recent_activities.map((activity) => ({
                user: activity.user,
                action: activity.action,
                time: this.toRelativeTime(activity.created_at),
                avatar: (activity.user || '?').charAt(0).toUpperCase(),
              }))
            );

            this.refreshView();
          });
        },
        error: (err) => {
          this.zone.run(() => {
            this.error.set(
              err?.name === 'TimeoutError'
                ? 'Le chargement du dashboard a expiré. Vérifiez le backend puis réessayez.'
                : (err?.error?.detail || 'Erreur lors du chargement du dashboard admin')
            );
            this.refreshView();
          });
        },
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
  recentActivities = signal<{ user: string; action: string; time: string; avatar: string }[]>([]);

  // Users line chart config
  usersChartData: ChartData<'line'> = {
    labels: ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil'],
    datasets: [
      {
        label: 'Nouveaux utilisateurs',
        data: [0, 0, 0, 0, 0, 0, 0],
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
        data: [0],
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
  topCourses: { title: string; status: string; badgeClass: string; createdAt: Date; category: string }[] = [];

  get totalUsers(): number {
    return Number(this.kpis[0].value) || 0;
  }

  private toRelativeTime(value: string): string {
    const date = new Date(value);
    const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
    if (seconds < 60) return 'À l\'instant';
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `Il y a ${minutes} min`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `Il y a ${hours} h`;
    const days = Math.floor(hours / 24);
    return `Il y a ${days} j`;
  }
}
