import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { QcmService, QCMCreate, QuestionItem, AnswerItem } from '../../core/services/qcm';

@Component({
  selector: 'app-qcm-create',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './qcm-create.html',
  styleUrl: './qcm-create.css',
})
export class QcmCreate {
  title = '';
  description = '';
  category = 'code_route';
  difficulty = 'moyen';
  duration_minutes = 15;
  pass_score = 70;

  questions: QuestionItem[] = [];
  saving = false;
  error = '';

  constructor(private qcmService: QcmService, private router: Router) {
    this.addQuestion();
  }

  addQuestion() {
    this.questions.push({
      text: '',
      explanation: '',
      order: this.questions.length + 1,
      answers: [
        { text: '', is_correct: true },
        { text: '', is_correct: false },
        { text: '', is_correct: false },
        { text: '', is_correct: false },
      ]
    });
  }

  removeQuestion(qi: number) {
    this.questions.splice(qi, 1);
    this.questions.forEach((q, i) => q.order = i + 1);
  }

  addAnswer(qi: number) {
    this.questions[qi].answers.push({ text: '', is_correct: false });
  }

  removeAnswer(qi: number, ai: number) {
    this.questions[qi].answers.splice(ai, 1);
  }

  setCorrect(qi: number, ai: number) {
    this.questions[qi].answers.forEach((a, i) => a.is_correct = (i === ai));
  }

  validate(): string | null {
    if (!this.title.trim()) return 'Le titre est requis';
    if (this.questions.length === 0) return 'Ajoutez au moins une question';
    for (let i = 0; i < this.questions.length; i++) {
      const q = this.questions[i];
      if (!q.text.trim()) return `Question ${i + 1} : le texte est vide`;
      if (q.answers.length < 2) return `Question ${i + 1} : au moins 2 réponses`;
      if (!q.answers.some(a => a.is_correct)) return `Question ${i + 1} : aucune bonne réponse`;
      if (q.answers.some(a => !a.text.trim())) return `Question ${i + 1} : réponse vide`;
    }
    return null;
  }

  save() {
    const err = this.validate();
    if (err) { this.error = err; return; }

    this.saving = true;
    this.error = '';

    const payload: QCMCreate = {
      title: this.title,
      description: this.description,
      category: this.category,
      difficulty: this.difficulty,
      duration_minutes: this.duration_minutes,
      pass_score: this.pass_score,
      questions: this.questions,
    };

    this.qcmService.createQcm(payload).subscribe({
      next: () => this.router.navigate(['/admin/qcm']),
      error: (e) => {
        this.error = e.error?.detail || 'Erreur lors de la création';
        this.saving = false;
      }
    });
  }
}
