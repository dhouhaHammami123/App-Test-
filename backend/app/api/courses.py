"""
API Cours — CRUD formateur/admin + lecture publique.
"""
from fastapi import APIRouter, HTTPException, Depends, Query
from sqlalchemy.orm import Session
from typing import Optional, List

from app.database import get_db
from app.models.user import User, UserRole
from app.models.course import Course
from app.services.auth_service import get_current_user
from app.schemas.course import (
    CourseCreate, CourseUpdate, CourseListResponse,
    CourseDetailResponse, PaginatedCoursesResponse,
)

router = APIRouter(prefix="/api/courses", tags=["Courses"])


# --- Helpers ---

def require_formateur_or_admin(current_user: User = Depends(get_current_user)) -> User:
    if current_user.role not in (UserRole.admin, UserRole.formateur):
        raise HTTPException(403, "Accès réservé aux formateurs et administrateurs")
    return current_user


# ===================== PUBLIC =====================

@router.get("/published", response_model=List[CourseListResponse])
def list_published_courses(
    category: Optional[str] = None,
    level: Optional[str] = None,
    db: Session = Depends(get_db),
):
    """Liste des cours publiés (accessible à tous)."""
    query = db.query(Course).filter(Course.is_published == True)
    if category:
        query = query.filter(Course.category == category)
    if level:
        query = query.filter(Course.level == level)
    courses = query.order_by(Course.order, Course.created_at.desc()).all()
    return [CourseListResponse.model_validate(c) for c in courses]


@router.get("/published/{course_id}", response_model=CourseDetailResponse)
def get_published_course(course_id: int, db: Session = Depends(get_db)):
    """Détail d'un cours publié."""
    course = db.query(Course).filter(Course.id == course_id, Course.is_published == True).first()
    if not course:
        raise HTTPException(404, "Cours non trouvé ou non publié")
    return CourseDetailResponse.model_validate(course)


# ===================== FORMATEUR / ADMIN CRUD =====================

@router.get("/manage", response_model=PaginatedCoursesResponse)
def manage_list_courses(
    page: int = Query(1, ge=1),
    limit: int = Query(10, ge=1, le=50),
    category: Optional[str] = None,
    user: User = Depends(require_formateur_or_admin),
    db: Session = Depends(get_db),
):
    """Liste des cours pour gestion (formateur voit les siens, admin voit tout)."""
    query = db.query(Course)
    if user.role == UserRole.formateur:
        query = query.filter(Course.created_by == user.id)
    if category:
        query = query.filter(Course.category == category)

    total = query.count()
    pages = max(1, (total + limit - 1) // limit)
    courses = query.order_by(Course.created_at.desc()).offset((page - 1) * limit).limit(limit).all()

    return PaginatedCoursesResponse(
        courses=[CourseListResponse.model_validate(c) for c in courses],
        total=total, page=page, pages=pages,
    )


@router.get("/manage/{course_id}", response_model=CourseDetailResponse)
def manage_get_course(
    course_id: int,
    user: User = Depends(require_formateur_or_admin),
    db: Session = Depends(get_db),
):
    """Détail d'un cours (formateur/admin)."""
    course = db.query(Course).filter(Course.id == course_id).first()
    if not course:
        raise HTTPException(404, "Cours non trouvé")
    if user.role == UserRole.formateur and course.created_by != user.id:
        raise HTTPException(403, "Vous ne pouvez consulter que vos propres cours")
    return CourseDetailResponse.model_validate(course)


@router.post("/", response_model=CourseDetailResponse, status_code=201)
def create_course(
    data: CourseCreate,
    user: User = Depends(require_formateur_or_admin),
    db: Session = Depends(get_db),
):
    """Créer un cours."""
    course = Course(
        title=data.title, description=data.description,
        category=data.category, level=data.level,
        duration=data.duration, image_url=data.image_url,
        content=data.content, video_url=data.video_url,
        order=data.order, created_by=user.id,
    )
    db.add(course)
    db.commit()
    db.refresh(course)
    return CourseDetailResponse.model_validate(course)


@router.put("/{course_id}", response_model=CourseDetailResponse)
def update_course(
    course_id: int,
    data: CourseUpdate,
    user: User = Depends(require_formateur_or_admin),
    db: Session = Depends(get_db),
):
    """Modifier un cours."""
    course = db.query(Course).filter(Course.id == course_id).first()
    if not course:
        raise HTTPException(404, "Cours non trouvé")
    if user.role == UserRole.formateur and course.created_by != user.id:
        raise HTTPException(403, "Vous ne pouvez modifier que vos propres cours")

    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(course, field, value)

    db.commit()
    db.refresh(course)
    return CourseDetailResponse.model_validate(course)


@router.delete("/{course_id}", status_code=204)
def delete_course(
    course_id: int,
    user: User = Depends(require_formateur_or_admin),
    db: Session = Depends(get_db),
):
    """Supprimer un cours."""
    course = db.query(Course).filter(Course.id == course_id).first()
    if not course:
        raise HTTPException(404, "Cours non trouvé")
    if user.role == UserRole.formateur and course.created_by != user.id:
        raise HTTPException(403, "Vous ne pouvez supprimer que vos propres cours")
    db.delete(course)
    db.commit()


@router.put("/{course_id}/publish")
def toggle_publish(
    course_id: int,
    user: User = Depends(require_formateur_or_admin),
    db: Session = Depends(get_db),
):
    """Publier / dépublier un cours."""
    course = db.query(Course).filter(Course.id == course_id).first()
    if not course:
        raise HTTPException(404, "Cours non trouvé")
    if user.role == UserRole.formateur and course.created_by != user.id:
        raise HTTPException(403, "Non autorisé")
    course.is_published = not course.is_published
    db.commit()
    return {"is_published": course.is_published}
