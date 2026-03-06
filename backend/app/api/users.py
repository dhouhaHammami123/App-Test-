"""
API de gestion des utilisateurs (Admin).
CRUD utilisateurs + attribution de rôles.
"""
from fastapi import APIRouter, HTTPException, Depends, Query, status
from sqlalchemy.orm import Session
from sqlalchemy import func as sa_func, or_
from typing import Optional, List
from pydantic import BaseModel, Field
from datetime import datetime

from app.database import get_db
from app.models.user import User, UserRole
from app.services.auth_service import get_current_user

router = APIRouter(prefix="/api/users", tags=["Gestion Utilisateurs"])


# --- Dépendances de rôle ---

def require_admin(current_user: User = Depends(get_current_user)) -> User:
    """Accessible uniquement aux administrateurs."""
    if current_user.role != UserRole.admin:
        raise HTTPException(status_code=403, detail="Accès réservé aux administrateurs")
    return current_user


def require_formateur_or_admin(current_user: User = Depends(get_current_user)) -> User:
    """Accessible aux formateurs et administrateurs."""
    if current_user.role not in (UserRole.admin, UserRole.formateur):
        raise HTTPException(status_code=403, detail="Accès réservé aux formateurs et administrateurs")
    return current_user


# --- Schémas ---

class UserListResponse(BaseModel):
    id: int
    username: str
    email: str
    full_name: Optional[str]
    avatar_url: Optional[str]
    auth_provider: str
    role: str
    is_active: bool
    created_at: datetime

    class Config:
        from_attributes = True


class PaginatedUsersResponse(BaseModel):
    users: List[UserListResponse]
    total: int
    page: int
    pages: int


class UpdateUserRoleRequest(BaseModel):
    role: str = Field(..., pattern="^(admin|formateur|apprenant)$")


class UpdateUserStatusRequest(BaseModel):
    is_active: bool


class AdminCreateUserRequest(BaseModel):
    username: str = Field(..., min_length=3, max_length=50)
    email: str = Field(..., min_length=5, max_length=100)
    password: str = Field(..., min_length=8, max_length=128)
    full_name: Optional[str] = Field(None, max_length=100)
    role: str = Field("apprenant", pattern="^(admin|formateur|apprenant)$")


class UsersStatsResponse(BaseModel):
    total: int
    apprenants: int
    formateurs: int
    admins: int
    actifs: int
    inactifs: int


# --- Endpoints ---

@router.get("/", response_model=PaginatedUsersResponse)
def list_users(
    page: int = Query(1, ge=1),
    limit: int = Query(10, ge=1, le=100),
    search: Optional[str] = None,
    role: Optional[str] = None,
    is_active: Optional[bool] = None,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Liste paginée des utilisateurs avec filtres."""
    query = db.query(User)

    if search:
        term = f"%{search}%"
        query = query.filter(
            or_(
                User.username.ilike(term),
                User.email.ilike(term),
                User.full_name.ilike(term),
            )
        )

    if role and role in ("admin", "formateur", "apprenant"):
        query = query.filter(User.role == role)

    if is_active is not None:
        query = query.filter(User.is_active == is_active)

    total = query.count()
    pages = max(1, (total + limit - 1) // limit)
    users = query.order_by(User.created_at.desc()).offset((page - 1) * limit).limit(limit).all()

    return PaginatedUsersResponse(
        users=[UserListResponse.model_validate(u) for u in users],
        total=total,
        page=page,
        pages=pages,
    )


@router.get("/stats", response_model=UsersStatsResponse)
def get_users_stats(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    """Statistiques utilisateurs."""
    total = db.query(User).count()
    apprenants = db.query(User).filter(User.role == UserRole.apprenant).count()
    formateurs = db.query(User).filter(User.role == UserRole.formateur).count()
    admins = db.query(User).filter(User.role == UserRole.admin).count()
    actifs = db.query(User).filter(User.is_active == True).count()
    inactifs = db.query(User).filter(User.is_active == False).count()

    return UsersStatsResponse(
        total=total, apprenants=apprenants, formateurs=formateurs,
        admins=admins, actifs=actifs, inactifs=inactifs,
    )


@router.post("/", response_model=UserListResponse, status_code=201)
def create_user(
    request: AdminCreateUserRequest,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Créer un utilisateur (admin)."""
    from app.services.auth_service import hash_password

    if db.query(User).filter(User.username == request.username).first():
        raise HTTPException(400, "Ce nom d'utilisateur est déjà pris")
    if db.query(User).filter(User.email == request.email).first():
        raise HTTPException(400, "Cet email est déjà utilisé")

    user = User(
        username=request.username,
        email=request.email,
        hashed_password=hash_password(request.password),
        full_name=request.full_name,
        role=UserRole(request.role),
        auth_provider="local",
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return UserListResponse.model_validate(user)


@router.put("/{user_id}/role", response_model=UserListResponse)
def update_user_role(
    user_id: int,
    request: UpdateUserRoleRequest,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Modifier le rôle d'un utilisateur."""
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(404, "Utilisateur non trouvé")
    if user.id == admin.id:
        raise HTTPException(400, "Vous ne pouvez pas modifier votre propre rôle")

    user.role = UserRole(request.role)
    db.commit()
    db.refresh(user)
    return UserListResponse.model_validate(user)


@router.put("/{user_id}/status", response_model=UserListResponse)
def update_user_status(
    user_id: int,
    request: UpdateUserStatusRequest,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Activer/désactiver un utilisateur."""
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(404, "Utilisateur non trouvé")
    if user.id == admin.id:
        raise HTTPException(400, "Vous ne pouvez pas désactiver votre propre compte")

    user.is_active = request.is_active
    db.commit()
    db.refresh(user)
    return UserListResponse.model_validate(user)


@router.delete("/{user_id}", status_code=204)
def delete_user(
    user_id: int,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Supprimer un utilisateur."""
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(404, "Utilisateur non trouvé")
    if user.id == admin.id:
        raise HTTPException(400, "Vous ne pouvez pas supprimer votre propre compte")

    db.delete(user)
    db.commit()
