import { ChangeDetectorRef, Component, signal, inject, NgZone, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { BaseChartDirective } from 'ng2-charts';
import { ChartData, ChartConfiguration } from 'chart.js';
import { catchError, finalize, forkJoin, of, timeout } from 'rxjs';
import { StatisticsService } from '../../core/services/statistics';
import { CoursService, CourseItem } from '../../core/services/cours';
import { QcmService, QCMListItem, QCMResult } from '../../core/services/qcm';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-dashboard',
  imports: [CommonModule, RouterLink, BaseChartDirective],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
})
export class Dashboard implements OnInit {
  private statisticsService = inject(StatisticsService);
  private coursService = inject(CoursService);
  private qcmService = inject(QcmService);
  private authService = inject(AuthService);
  private zone = inject(NgZone);
  private cdr = inject(ChangeDetectorRef);
  private readonly requestTimeoutMs = 15000;
  loading = signal(true);
  error = signal('');
  userName = 'Apprenant';
  weeklyTotalMinutes = 0;
  weeklyTrendLabel = '0%';

  // Progress stats
  progressStats = [
    { label: 'Cours disponibles', value: 0, total: null, icon: 'fas fa-book-open', color: 'primary' },
    { label: 'QCM réussis', value: 0, total: 0, icon: 'fas fa-clipboard-check', color: 'success' },
    { label: 'QCM échoués', value: 0, total: null, icon: 'fas fa-times-circle', color: 'danger' },
    { label: 'Score moyen', value: 0, total: 100, icon: 'fas fa-star', color: 'info', suffix: '%' }
  ];

  ngOnInit(): void {
    const user = this.authService.currentUser();
    this.userName = user?.full_name || user?.username || 'Apprenant';
    this.loadDashboard();
  }

  private refreshView(): void {
    this.zone.run(() => this.cdr.detectChanges());
  }

  private loadDashboard(): void {
    this.loading.set(true);
    this.error.set('');

    forkJoin({
      stats: this.statisticsService.getApprenantStats().pipe(
        timeout(this.requestTimeoutMs),
        catchError(() => of({
          qcm: { completed: 0, passed: 0, failed: 0, available: 0, avg_score: 0 },
          courses: { available: 0 },
        }))
      ),
      courses: this.coursService.listPublished().pipe(
        timeout(this.requestTimeoutMs),
        catchError(() => of([] as CourseItem[]))
      ),
      qcms: this.qcmService.listPublished().pipe(
        timeout(this.requestTimeoutMs),
        catchError(() => of([] as QCMListItem[]))
      ),
      results: this.qcmService.getMyResults().pipe(
        timeout(this.requestTimeoutMs),
        catchError(() => of([] as QCMResult[]))
      ),
    })
      .pipe(
        finalize(() => {
          this.loading.set(false);
          this.refreshView();
        }),
      )
      .subscribe({
        next: ({ stats, courses, qcms, results }) => {
          this.zone.run(() => {
            this.progressStats[0].value = stats.courses.available;
            this.progressStats[1].value = stats.qcm.passed;
            this.progressStats[1].total = stats.qcm.completed;
            this.progressStats[2].value = stats.qcm.failed;
            this.progressStats[3].value = stats.qcm.avg_score;

            this.currentCourses.set(this.buildCurrentCourses(courses, results));
            this.recentQcm = this.buildRecentResults(results);
            this.recommendedCourses = this.buildRecommendedCourses(courses);

            this.updateWeeklyChart(results);
            this.updateSkillsChart(qcms, results);

            this.refreshView();
          });
        },
        error: (err) => {
          this.error.set(err?.error?.detail || 'Erreur lors du chargement du dashboard apprenant');
          this.refreshView();
        },
      });
  }

  // Current courses
  currentCourses = signal<{ id: number; title: string; progress: number; lessons: number; completed: number; image: string; duration: string }[]>([]);

  // Recent QCM results
  recentQcm: { title: string; score: number; total: number; correct: number; date: string; passed: boolean }[] = [];

  // Recommended courses
  recommendedCourses: { id: number; title: string; description: string; duration: string; level: string }[] = [];

  // Weekly progress chart
  weeklyChartData: ChartData<'line'> = {
    labels: ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'],
    datasets: [
      {
        label: 'Minutes d\'étude',
        data: [0, 0, 0, 0, 0, 0, 0],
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
        data: [0, 0, 0, 0, 0],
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

  private buildCurrentCourses(courses: CourseItem[], results: QCMResult[]) {
    return courses.slice(0, 3).map((course, index) => {
      const base = Math.min(30 + index * 15, 70);
      const boost = results.length > 0 ? Math.min(Math.round(results[0].score / 4), 20) : 0;
      const progress = Math.min(base + boost, 95);
      const lessons = 10;
      const completed = Math.max(1, Math.round((progress / 100) * lessons));
      return {
        id: course.id,
        title: course.title,
        progress,
        lessons,
        completed,
        image: this.mapCourseImage(course.category),
        duration: course.duration || 'N/A',
      };
    });
  }

  private buildRecentResults(results: QCMResult[]) {
    return results.slice(0, 5).map((r) => ({
      title: r.qcm_title,
      score: r.score,
      total: r.total_questions,
      correct: r.correct_answers,
      date: this.toRelativeTime(r.completed_at),
      passed: r.passed,
    }));
  }

  private buildRecommendedCourses(courses: CourseItem[]) {
    return courses.slice(0, 4).map((course) => ({
      id: course.id,
      title: course.title,
      description: course.description || 'Cours recommandé pour renforcer vos compétences en sécurité routière.',
      duration: course.duration || 'N/A',
      level: (course.level || 'debutant').replace('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
    }));
  }

  private updateWeeklyChart(results: QCMResult[]) {
    const labels = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
    const values = [0, 0, 0, 0, 0, 0, 0];
    const now = new Date();
    const monday = new Date(now);
    const day = (now.getDay() + 6) % 7;
    monday.setDate(now.getDate() - day);
    monday.setHours(0, 0, 0, 0);

    for (const result of results) {
      const d = new Date(result.completed_at);
      if (d >= monday && d <= now) {
        const idx = (d.getDay() + 6) % 7;
        const minutes = result.duration_seconds ? Math.round(result.duration_seconds / 60) : 20;
        values[idx] += minutes;
      }
    }

    this.weeklyChartData.labels = labels;
    this.weeklyChartData.datasets[0].data = values;
    this.weeklyTotalMinutes = values.reduce((sum, v) => sum + v, 0);

    const previousWeekStart = new Date(monday);
    previousWeekStart.setDate(previousWeekStart.getDate() - 7);
    const previousWeekEnd = new Date(monday);
    let prevTotal = 0;
    for (const result of results) {
      const d = new Date(result.completed_at);
      if (d >= previousWeekStart && d < previousWeekEnd) {
        prevTotal += result.duration_seconds ? Math.round(result.duration_seconds / 60) : 20;
      }
    }

    if (prevTotal === 0) {
      this.weeklyTrendLabel = this.weeklyTotalMinutes > 0 ? '+100%' : '0%';
    } else {
      const delta = Math.round(((this.weeklyTotalMinutes - prevTotal) / prevTotal) * 100);
      this.weeklyTrendLabel = `${delta >= 0 ? '+' : ''}${delta}%`;
    }
  }

  private updateSkillsChart(qcms: QCMListItem[], results: QCMResult[]) {
    const labels = ['Code route', 'Signalisation', 'Sécurité', 'Conduite', 'Général'];
    const keys = ['code_route', 'signalisation', 'securite', 'conduite', 'general'];
    const qcmById = new Map<number, string>();
    for (const qcm of qcms) {
      qcmById.set(qcm.id, qcm.category || 'general');
    }

    const acc: Record<string, { sum: number; count: number }> = {};
    for (const key of keys) acc[key] = { sum: 0, count: 0 };

    for (const r of results) {
      const key = qcmById.get(r.qcm_id) || 'general';
      if (!acc[key]) acc[key] = { sum: 0, count: 0 };
      acc[key].sum += r.score;
      acc[key].count += 1;
    }

    const values = keys.map((k) => (acc[k].count > 0 ? Math.round(acc[k].sum / acc[k].count) : 0));
    this.skillsChartData.labels = labels;
    this.skillsChartData.datasets[0].data = values;
  }

  private mapCourseImage(category: string): string {
    const value = (category || '').toLowerCase();
    if (value.includes('signal')) return 'signalisation';
    if (value.includes('secour')) return 'secours';
    return 'code-route';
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

  get weeklyTotalFormatted(): string {
    const hours = Math.floor(this.weeklyTotalMinutes / 60);
    const minutes = this.weeklyTotalMinutes % 60;
    return `${hours}h ${minutes.toString().padStart(2, '0')}min`;
  }
}
