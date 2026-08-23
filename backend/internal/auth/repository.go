package auth

import (
	"context"

	"github.com/google/uuid"
	"laundry-app/backend/db/sqlc"
	"laundry-app/backend/internal/shared/database"
)

type Repository interface {
	GetUserByEmail(ctx context.Context, email string) (User, error)
	GetUserByID(ctx context.Context, id uuid.UUID) (User, error)
}

type repository struct {
	queries *sqlc.Queries
}

func NewRepository(q *sqlc.Queries) Repository {
	return &repository{queries: q}
}

func (r *repository) GetUserByEmail(ctx context.Context, email string) (User, error) {
	return r.queries.GetUserByEmail(ctx, email)
}

func (r *repository) GetUserByID(ctx context.Context, id uuid.UUID) (User, error) {
	return r.queries.GetUserByID(ctx, database.ToPGUUID(id))
}
