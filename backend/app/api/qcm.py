"""
API QCM — CRUD admin + passage QCM apprenant.
"""
import json
from fastapi import APIRouter, HTTPException, Depends, Query, status
from sqlalchemy.orm import Session, joinedload
from typing import Optional, List

from app.database import get_db
from app.models.user import User, UserRole
from app.models.qcm import QCM, Question, Answer, UserQCMResult
from app.services.auth_service import get_current_user
from app.schemas.qcm import (
    QCMCreate, QCMUpdate, QCMListResponse, QCMDetailResponse,
    QCMPublicResponse, SubmitQCMRequest, QCMResultResponse,
    PaginatedQCMResponse,
)

router = APIRouter(prefix="/api/qcm", tags=["QCM"])


# --- Helpers ---

def require_admin(current_user: User = Depends(get_current_user)) -> User:
    if current_user.role != UserRole.admin:
        raise HTTPException(403, "Accès réservé aux administrateurs")
    return current_user


def _qcm_to_list_response(qcm: QCM) -> QCMListResponse:
    return QCMListResponse(
        id=qcm.id, title=qcm.title, description=qcm.description,
        category=qcm.category, difficulty=qcm.difficulty,
        duration_minutes=qcm.duration_minutes, pass_score=qcm.pass_score,
        is_published=qcm.is_published,
        questions_count=len(qcm.questions) if qcm.questions else 0,
        results_count=len(qcm.results) if qcm.results else 0,
        created_at=qcm.created_at,
    )


# ===================== ADMIN CRUD =====================

@router.post("/", response_model=QCMDetailResponse, status_code=201)
def create_qcm(data: QCMCreate, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    """Créer un QCM complet avec questions et réponses."""
    qcm = QCM(
        title=data.title, description=data.description,
        category=data.category, difficulty=data.difficulty,
        duration_minutes=data.duration_minutes, pass_score=data.pass_score,
        created_by=admin.id,
    )
    db.add(qcm)
    db.flush()

    for q_data in data.questions:
        # Vérifier qu'il y a au moins une bonne réponse
        if not any(a.is_correct for a in q_data.answers):
            raise HTTPException(400, f"La question '{q_data.text[:50]}...' doit avoir au moins une bonne réponse")

        question = Question(
            qcm_id=qcm.id, text=q_data.text, image_url=q_data.image_url,
            explanation=q_data.explanation, order=q_data.order,
        )
        db.add(question)
        db.flush()

        for a_data in q_data.answers:
            answer = Answer(question_id=question.id, text=a_data.text, is_correct=a_data.is_correct)
            db.add(answer)

    db.commit()
    db.refresh(qcm)

    qcm = db.query(QCM).options(
        joinedload(QCM.questions).joinedload(Question.answers)
    ).filter(QCM.id == qcm.id).first()

    return QCMDetailResponse.model_validate(qcm)


@router.get("/admin/list", response_model=PaginatedQCMResponse)
def admin_list_qcms(
    page: int = Query(1, ge=1),
    limit: int = Query(10, ge=1, le=50),
    category: Optional[str] = None,
    is_published: Optional[bool] = None,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Liste des QCM (admin) avec filtres."""
    query = db.query(QCM).options(joinedload(QCM.questions), joinedload(QCM.results))

    if category:
        query = query.filter(QCM.category == category)
    if is_published is not None:
        query = query.filter(QCM.is_published == is_published)

    total = query.count()
    pages = max(1, (total + limit - 1) // limit)
    qcms = query.order_by(QCM.created_at.desc()).offset((page - 1) * limit).limit(limit).all()

    return PaginatedQCMResponse(
        qcms=[_qcm_to_list_response(q) for q in qcms],
        total=total, page=page, pages=pages,
    )


@router.get("/admin/{qcm_id}", response_model=QCMDetailResponse)
def admin_get_qcm(qcm_id: int, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    """Détail d'un QCM (admin) avec toutes les réponses correctes."""
    qcm = db.query(QCM).options(
        joinedload(QCM.questions).joinedload(Question.answers)
    ).filter(QCM.id == qcm_id).first()
    if not qcm:
        raise HTTPException(404, "QCM non trouvé")
    return QCMDetailResponse.model_validate(qcm)


@router.put("/{qcm_id}", response_model=QCMDetailResponse)
def update_qcm(qcm_id: int, data: QCMUpdate, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    """Modifier les métadonnées d'un QCM."""
    qcm = db.query(QCM).filter(QCM.id == qcm_id).first()
    if not qcm:
        raise HTTPException(404, "QCM non trouvé")

    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(qcm, field, value)

    db.commit()
    db.refresh(qcm)

    qcm = db.query(QCM).options(
        joinedload(QCM.questions).joinedload(Question.answers)
    ).filter(QCM.id == qcm.id).first()

    return QCMDetailResponse.model_validate(qcm)


@router.delete("/{qcm_id}", status_code=204)
def delete_qcm(qcm_id: int, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    """Supprimer un QCM."""
    qcm = db.query(QCM).filter(QCM.id == qcm_id).first()
    if not qcm:
        raise HTTPException(404, "QCM non trouvé")
    db.delete(qcm)
    db.commit()


@router.put("/{qcm_id}/publish")
def toggle_publish(qcm_id: int, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    """Publier / dépublier un QCM."""
    qcm = db.query(QCM).filter(QCM.id == qcm_id).first()
    if not qcm:
        raise HTTPException(404, "QCM non trouvé")
    qcm.is_published = not qcm.is_published
    db.commit()
    return {"is_published": qcm.is_published}


# ===================== APPRENANT =====================

@router.get("/list", response_model=List[QCMListResponse])
def list_published_qcms(
    category: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Liste des QCM publiés (pour les apprenants)."""
    query = db.query(QCM).options(
        joinedload(QCM.questions), joinedload(QCM.results)
    ).filter(QCM.is_published == True)

    if category:
        query = query.filter(QCM.category == category)

    qcms = query.order_by(QCM.created_at.desc()).all()
    return [_qcm_to_list_response(q) for q in qcms]


@router.get("/{qcm_id}", response_model=QCMPublicResponse)
def get_qcm_for_test(qcm_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Récupérer un QCM pour le passer (sans réponses correctes)."""
    qcm = db.query(QCM).options(
        joinedload(QCM.questions).joinedload(Question.answers)
    ).filter(QCM.id == qcm_id, QCM.is_published == True).first()
    if not qcm:
        raise HTTPException(404, "QCM non trouvé ou non publié")
    return QCMPublicResponse.model_validate(qcm)


@router.post("/{qcm_id}/submit", response_model=QCMResultResponse)
def submit_qcm(
    qcm_id: int,
    data: SubmitQCMRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Soumettre les réponses d'un QCM et calculer le score."""
    qcm = db.query(QCM).options(
        joinedload(QCM.questions).joinedload(Question.answers)
    ).filter(QCM.id == qcm_id, QCM.is_published == True).first()
    if not qcm:
        raise HTTPException(404, "QCM non trouvé")

    # Indexer les bonnes réponses
    correct_map = {}
    for question in qcm.questions:
        for answer in question.answers:
            if answer.is_correct:
                correct_map[question.id] = answer.id

    # Évaluer
    total = len(qcm.questions)
    correct = 0
    details = []

    for submitted in data.answers:
        is_correct = correct_map.get(submitted.question_id) == submitted.answer_id
        if is_correct:
            correct += 1
        details.append({
            "question_id": submitted.question_id,
            "answer_id": submitted.answer_id,
            "correct_answer_id": correct_map.get(submitted.question_id),
            "is_correct": is_correct,
        })

    score = round((correct / total) * 100, 1) if total > 0 else 0
    passed = score >= qcm.pass_score

    result = UserQCMResult(
        user_id=current_user.id,
        qcm_id=qcm.id,
        score=score,
        total_questions=total,
        correct_answers=correct,
        passed=passed,
        duration_seconds=data.duration_seconds,
        answers_detail=json.dumps(details),
    )
    db.add(result)
    db.commit()
    db.refresh(result)

    return QCMResultResponse(
        id=result.id, qcm_id=qcm.id, qcm_title=qcm.title,
        score=score, total_questions=total, correct_answers=correct,
        passed=passed, duration_seconds=data.duration_seconds,
        completed_at=result.completed_at, details=details,
    )


@router.get("/results/me", response_model=List[QCMResultResponse])
def my_results(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Historique des résultats QCM de l'apprenant connecté."""
    results = db.query(UserQCMResult).filter(
        UserQCMResult.user_id == current_user.id
    ).order_by(UserQCMResult.completed_at.desc()).all()

    output = []
    for r in results:
        qcm = db.query(QCM).filter(QCM.id == r.qcm_id).first()
        output.append(QCMResultResponse(
            id=r.id, qcm_id=r.qcm_id,
            qcm_title=qcm.title if qcm else "QCM supprimé",
            score=r.score, total_questions=r.total_questions,
            correct_answers=r.correct_answers, passed=r.passed,
            duration_seconds=r.duration_seconds,
            completed_at=r.completed_at,
            details=json.loads(r.answers_detail) if r.answers_detail else None,
        ))
    return output
