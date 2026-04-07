import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { CoursService, CourseItem } from '../../core/services/cours';
import { finalize, timeout } from 'rxjs';

@Component({
  selector: 'app-cours-manage',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  templateUrl: './cours-manage.html',
  styleUrl: './cours-manage.css',
})
export class CoursManage implements OnInit {
  courses: CourseItem[] = [];
  total = 0;
  page = 1;
  pages = 1;
  loading = false;
  error = '';
  success = '';
  filterCategory = '';

  constructor(private coursService: CoursService) { }

  ngOnInit() {
    this.load();
  }

  load() {
    this.loading = true;
    this.error = '';
    this.coursService.manageList(this.page, 10, this.filterCategory || undefined)
      .pipe(
        timeout(15000),
        finalize(() => this.loading = false),
      ).subscribe({
        next: (res) => {
          this.courses = res.courses;
          this.total = res.total;
          this.pages = res.pages;
        },
        error: (err) => {
          this.error = err.error?.detail || 'Erreur de chargement';
        }
      });
  }

  onFilter() {
    this.page = 1;
    this.load();
  }

  goPage(p: number) {
    this.page = p;
    this.load();
  }

  togglePublish(course: CourseItem) {
    this.coursService.togglePublish(course.id).subscribe({
      next: (res) => {
        course.is_published = res.is_published;
        this.success = `Cours "${course.title}" ${res.is_published ? 'publié' : 'dépublié'}`;
        this.load();
        setTimeout(() => this.success = '', 3000);
      },
      error: () => this.error = 'Erreur lors de la publication'
    });
  }

  deleteCourse(course: CourseItem) {
    if (!confirm(`Supprimer le cours "${course.title}" ?`)) return;
    this.coursService.delete(course.id).subscribe({
      next: () => {
        this.success = 'Cours supprimé';
        this.load();
        setTimeout(() => this.success = '', 3000);
      },
      error: () => this.error = 'Erreur lors de la suppression'
    });
  }
}
