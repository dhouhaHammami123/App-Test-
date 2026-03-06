import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { CoursService, CourseDetail } from '../../core/services/cours';

@Component({
  selector: 'app-cours-edit',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './cours-edit.html',
  styleUrl: './cours-edit.css',
})
export class CoursEdit implements OnInit {
  course: CourseDetail | null = null;
  loading = true;
  saving = false;
  error = '';
  success = '';

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private coursService: CoursService
  ) { }

  ngOnInit() {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    this.coursService.manageGet(id).subscribe({
      next: (c) => { this.course = c; this.loading = false; },
      error: (err) => { this.error = err.error?.detail || 'Cours non trouvé'; this.loading = false; }
    });
  }

  save() {
    if (!this.course) return;
    this.saving = true;
    this.error = '';

    this.coursService.update(this.course.id, {
      title: this.course.title,
      description: this.course.description || undefined,
      category: this.course.category,
      level: this.course.level,
      duration: this.course.duration || undefined,
      image_url: this.course.image_url || undefined,
      video_url: this.course.video_url || undefined,
      content: this.course.content || undefined,
    }).subscribe({
      next: () => {
        this.success = 'Cours mis à jour';
        this.saving = false;
        setTimeout(() => this.success = '', 3000);
      },
      error: (e) => {
        this.error = e.error?.detail || 'Erreur lors de la mise à jour';
        this.saving = false;
      }
    });
  }
}
