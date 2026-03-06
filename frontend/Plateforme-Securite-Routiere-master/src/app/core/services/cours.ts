import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

/* ─── Interfaces ─── */

export interface CourseItem {
  id: number;
  title: string;
  description?: string;
  category: string;
  level: string;
  duration?: string;
  image_url?: string;
  video_url?: string;
  is_published: boolean;
  order: number;
  created_by?: number;
  created_at?: string;
}

export interface CourseDetail extends CourseItem {
  content?: string;
  updated_at?: string;
}

export interface PaginatedCourses {
  courses: CourseItem[];
  total: number;
  page: number;
  pages: number;
}

export interface CourseCreate {
  title: string;
  description?: string;
  category: string;
  level: string;
  duration?: string;
  image_url?: string;
  content?: string;
  video_url?: string;
  order?: number;
}

/* ─── Service ─── */

@Injectable({ providedIn: 'root' })
export class CoursService {
  private api = `${environment.apiUrl}/api/courses`;

  constructor(private http: HttpClient) { }

  /* ── Public ── */

  listPublished(category?: string, level?: string): Observable<CourseItem[]> {
    let params = new HttpParams();
    if (category) params = params.set('category', category);
    if (level) params = params.set('level', level);
    return this.http.get<CourseItem[]>(`${this.api}/published`, { params });
  }

  getPublished(id: number): Observable<CourseDetail> {
    return this.http.get<CourseDetail>(`${this.api}/published/${id}`);
  }

  /* ── Formateur / Admin ── */

  manageList(page = 1, limit = 10, category?: string): Observable<PaginatedCourses> {
    let params = new HttpParams().set('page', page).set('limit', limit);
    if (category) params = params.set('category', category);
    return this.http.get<PaginatedCourses>(`${this.api}/manage`, { params });
  }

  manageGet(id: number): Observable<CourseDetail> {
    return this.http.get<CourseDetail>(`${this.api}/manage/${id}`);
  }

  create(data: CourseCreate): Observable<CourseDetail> {
    return this.http.post<CourseDetail>(this.api, data);
  }

  update(id: number, data: Partial<CourseCreate>): Observable<CourseDetail> {
    return this.http.put<CourseDetail>(`${this.api}/${id}`, data);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.api}/${id}`);
  }

  togglePublish(id: number): Observable<{ is_published: boolean }> {
    return this.http.put<{ is_published: boolean }>(`${this.api}/${id}/publish`, {});
  }
}
