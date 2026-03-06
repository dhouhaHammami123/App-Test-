"""
API Statistiques — KPIs, compteurs, données temps réel.
"""
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.database import get_db
from app.models.user import User, UserRole
from app.models.qcm import QCM, UserQCMResult
from app.models.course import Course
from app.services.auth_service import get_current_user

router = APIRouter(prefix="/api/statistics", tags=["Statistics"])


# --- Helpers ---

def require_admin(current_user: User = Depends(get_current_user)) -> User:
    if current_user.role != UserRole.admin:
        from fastapi import HTTPException
        raise HTTPException(403, "Accès réservé aux administrateurs")
    return current_user


# ===================== ADMIN STATS =====================

@router.get("/admin")
def admin_statistics(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    """Statistiques globales pour le dashboard admin."""
    total_users = db.query(func.count(User.id)).scalar() or 0
    active_users = db.query(func.count(User.id)).filter(User.is_active == True).scalar() or 0
    admin_count = db.query(func.count(User.id)).filter(User.role == UserRole.admin).scalar() or 0
    formateur_count = db.query(func.count(User.id)).filter(User.role == UserRole.formateur).scalar() or 0
    apprenant_count = db.query(func.count(User.id)).filter(User.role == UserRole.apprenant).scalar() or 0

    total_qcm = db.query(func.count(QCM.id)).scalar() or 0
    published_qcm = db.query(func.count(QCM.id)).filter(QCM.is_published == True).scalar() or 0
    total_qcm_results = db.query(func.count(UserQCMResult.id)).scalar() or 0
    avg_score = db.query(func.avg(UserQCMResult.score)).scalar()
    passed_count = db.query(func.count(UserQCMResult.id)).filter(UserQCMResult.passed == True).scalar() or 0
    pass_rate = round((passed_count / total_qcm_results * 100), 1) if total_qcm_results > 0 else 0

    total_courses = db.query(func.count(Course.id)).scalar() or 0
    published_courses = db.query(func.count(Course.id)).filter(Course.is_published == True).scalar() or 0

    return {
        "users": {
            "total": total_users,
            "active": active_users,
            "admins": admin_count,
            "formateurs": formateur_count,
            "apprenants": apprenant_count,
        },
        "qcm": {
            "total": total_qcm,
            "published": published_qcm,
            "total_results": total_qcm_results,
            "avg_score": round(avg_score, 1) if avg_score else 0,
            "pass_rate": pass_rate,
        },
        "courses": {
            "total": total_courses,
            "published": published_courses,
        },
    }


# ===================== FORMATEUR STATS =====================

@router.get("/formateur")
def formateur_statistics(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Statistiques pour le dashboard formateur (ses cours)."""
    my_courses = db.query(Course).filter(Course.created_by == current_user.id).all()
    course_ids = [c.id for c in my_courses]

    total_courses = len(my_courses)
    published = sum(1 for c in my_courses if c.is_published)

    return {
        "courses": {
            "total": total_courses,
            "published": published,
            "draft": total_courses - published,
        },
    }


# ===================== APPRENANT STATS =====================

@router.get("/apprenant")
def apprenant_statistics(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Statistiques pour le dashboard apprenant."""
    results = db.query(UserQCMResult).filter(UserQCMResult.user_id == current_user.id).all()
    total_qcm_done = len(results)
    passed = sum(1 for r in results if r.passed)
    avg_score = round(sum(r.score for r in results) / total_qcm_done, 1) if total_qcm_done > 0 else 0

    # Total published QCM and courses
    total_qcm = db.query(func.count(QCM.id)).filter(QCM.is_published == True).scalar() or 0
    total_courses = db.query(func.count(Course.id)).filter(Course.is_published == True).scalar() or 0

    return {
        "qcm": {
            "completed": total_qcm_done,
            "passed": passed,
            "failed": total_qcm_done - passed,
            "available": total_qcm,
            "avg_score": avg_score,
        },
        "courses": {
            "available": total_courses,
        },
    }
