import { ChangeDetectorRef, Component, signal, computed, inject, NgZone, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { BaseChartDirective } from 'ng2-charts';
import { ChartConfiguration, ChartData, Chart, registerables } from 'chart.js';
import { TranslateModule } from '@ngx-translate/core';
import { LanguageService } from '../../core/services/language.service';
import { StatisticsService } from '../../core/services/statistics';

Chart.register(...registerables);

interface Cours {
  id: number;
  titre: string;
  categorie: string;
  status: 'publie' | 'brouillon' | 'archive';
  dateCreation: Date;
  vues: number;
  inscrits: number;
  completion: number;
  thumbnail: string;
}

@Component({
  selector: 'app-formateur-dashboard',
  imports: [CommonModule, RouterLink, BaseChartDirective, TranslateModule],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
})
export class Dashboard implements OnInit {
  private languageService = inject(LanguageService);
  private statisticsService = inject(StatisticsService);
  private zone = inject(NgZone);
  private cdr = inject(ChangeDetectorRef);
  currentLang = this.languageService.currentLang;
  formateurName = 'Mohamed Sfar';
  currentDate = new Date();

  // KPIs
  kpis = [
    { title: 'Mes Cours', value: 0 as number | string, icon: 'fas fa-book-open', color: 'primary', change: '' },
    { title: 'Cours Publiés', value: 0 as number | string, icon: 'fas fa-user-graduate', color: 'success', change: '' },
    { title: 'Brouillons', value: 0 as number | string, icon: 'fas fa-check-circle', color: 'warning', change: '' },
    { title: 'Note Moyenne', value: '4.7' as number | string, icon: 'fas fa-star', color: 'info', change: 'sur 5 étoiles' }
  ];

  ngOnInit(): void {
    this.statisticsService.getFormateurStats().subscribe({
      next: (stats) => {
        this.zone.run(() => {
          this.kpis[0].value = stats.courses.total;
          this.kpis[1].value = stats.courses.published;
          this.kpis[2].value = stats.courses.draft;
          this.cdr.detectChanges();
        });
      }
    });
  }

  // Cours du formateur
  mesCours = signal<Cours[]>([
    { id: 1, titre: 'Code de la route - Les bases', categorie: 'Code', status: 'publie', dateCreation: new Date('2025-11-15'), vues: 1250, inscrits: 320, completion: 92, thumbnail: '🚗' },
    { id: 2, titre: 'Signalisation routière avancée', categorie: 'Signalisation', status: 'publie', dateCreation: new Date('2025-12-01'), vues: 980, inscrits: 245, completion: 87, thumbnail: '🚦' },
    { id: 3, titre: 'Premiers secours en cas d\'accident', categorie: 'Sécurité', status: 'publie', dateCreation: new Date('2026-01-10'), vues: 756, inscrits: 189, completion: 78, thumbnail: '🏥' },
    { id: 4, titre: 'Conduite défensive', categorie: 'Conduite', status: 'brouillon', dateCreation: new Date('2026-02-01'), vues: 0, inscrits: 0, completion: 0, thumbnail: '🛡️' },
    { id: 5, titre: 'Règles de priorité', categorie: 'Code', status: 'publie', dateCreation: new Date('2025-10-20'), vues: 654, inscrits: 178, completion: 81, thumbnail: '⚠️' }
  ]);

  // Activités récentes
  recentActivities = [
    { type: 'inscription', message: 'Ahmed Ben Ali s\'est inscrit à "Code de la route"', time: 'Il y a 10 min', icon: 'fas fa-user-plus' },
    { type: 'completion', message: 'Fatma Trabelsi a terminé "Signalisation routière"', time: 'Il y a 25 min', icon: 'fas fa-check' },
    { type: 'qcm', message: '15 apprenants ont passé le QCM du cours "Premiers secours"', time: 'Il y a 1h', icon: 'fas fa-clipboard-check' },
    { type: 'commentaire', message: 'Nouveau commentaire sur "Code de la route"', time: 'Il y a 2h', icon: 'fas fa-comment' },
    { type: 'note', message: 'Vous avez reçu une note 5 étoiles', time: 'Il y a 3h', icon: 'fas fa-star' }
  ];

  // Statistiques des inscriptions
  inscriptionsChartData: ChartData<'line'> = {
    labels: ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'],
    datasets: [{
      label: 'Inscriptions',
      data: [12, 19, 15, 25, 22, 30, 28],
      borderColor: '#1565c0',
      backgroundColor: 'rgba(21, 101, 192, 0.1)',
      fill: true,
      tension: 0.4
    }]
  };

  inscriptionsChartOptions: ChartConfiguration<'line'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: { y: { beginAtZero: true } }
  };

  // Répartition par cours
  coursChartData: ChartData<'doughnut'> = {
    labels: ['Code de la route', 'Signalisation', 'Premiers secours', 'Règles priorité'],
    datasets: [{
      data: [320, 245, 189, 178],
      backgroundColor: ['#1565c0', '#ff6f00', '#2e7d32', '#0097a7'],
      borderWidth: 0
    }]
  };

  coursChartOptions: ChartConfiguration<'doughnut'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '65%',
    plugins: { legend: { position: 'bottom', labels: { boxWidth: 12 } } }
  };

  // Top apprenants
  topApprenants = [
    { nom: 'Amira Maalej', coursTermines: 5, score: 95, avatar: 'A' },
    { nom: 'Hassen Cherif', coursTermines: 4, score: 92, avatar: 'H' },
    { nom: 'Ines Dridi', coursTermines: 4, score: 89, avatar: 'I' },
    { nom: 'Ahmed Ben Ali', coursTermines: 3, score: 87, avatar: 'A' },
    { nom: 'Fatma Trabelsi', coursTermines: 3, score: 85, avatar: 'F' }
  ];

  getStatusClass(status: string): string {
    return `status-${status}`;
  }

  getStatusLabel(status: string): string {
    switch (status) {
      case 'publie': return 'Publié';
      case 'brouillon': return 'Brouillon';
      default: return 'Archivé';
    }
  }

  getActivityClass(type: string): string {
    return `activity-${type}`;
  }
}
