import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { LanguageService } from '../../core/services/language.service';

@Component({
  selector: 'app-presentation',
  imports: [CommonModule, RouterLink, TranslateModule],
  templateUrl: './presentation.html',
  styleUrl: './presentation.css',
})
export class Presentation {
  private languageService = inject(LanguageService);
  currentLang = this.languageService.currentLang;
  objectives = [
    {
      icon: 'fa-graduation-cap',
      title: 'Formation Interactive',
      description: 'Cours en ligne accessibles 24h/24 avec des supports variés (textes, vidéos, PDF)'
    },
    {
      icon: 'fa-brain',
      title: 'Intelligence Artificielle',
      description: 'Chatbot RAG bilingue pour répondre instantanément à toutes vos questions'
    },
    {
      icon: 'fa-chart-bar',
      title: 'Évaluation Continue',
      description: 'QCM de test de niveau pour mesurer vos progrès et identifier les points à améliorer'
    },
    {
      icon: 'fa-users',
      title: 'Communauté Active',
      description: 'Rejoignez une communauté d\'apprenants motivés par la sécurité routière'
    }
  ];

  team = [
    { name: 'Asma Ayari', role: 'Développeuse Full Stack', image: 'assets/team-1.jpg' },
    { name: 'Hammami Dhoha', role: 'Développeuse Full Stack', image: 'assets/team-2.jpg' }
  ];
}
