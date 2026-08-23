package users

import (
	"context"
	"fmt"

	"github.com/google/uuid"
	"laundry-app/backend/db/sqlc"
	"laundry-app/backend/internal/shared/database"
)

type Repository interface {
	Create(ctx context.Context, arg sqlc.CreateUserParams) (User, error)
	GetByID(ctx context.Context, id uuid.UUID) (User, error)
	GetByEmail(ctx context.Context, email string) (User, error)
	Update(ctx context.Context, arg sqlc.UpdateUserParams) (User, error)
	List(ctx context.Context, limit, offset int32) ([]User, int64, error)
}

type repository struct {
	queries *sqlc.Queries
	db      *database.DB
}

func NewRepository(q *sqlc.Queries, db *database.DB) Repository {
	return &repository{queries: q, db: db}
}

func (r *repository) Create(ctx context.Context, arg sqlc.CreateUserParams) (User, error) {
	return r.queries.CreateUser(ctx, arg)
}

func (r *repository) GetByID(ctx context.Context, id uuid.UUID) (User, error) {
	return r.queries.GetUserByID(ctx, database.ToPGUUID(id))
}

func (r *repository) GetByEmail(ctx context.Context, email string) (User, error) {
	return r.queries.GetUserByEmail(ctx, email)
}

func (r *repository) Update(ctx context.Context, arg sqlc.UpdateUserParams) (User, error) {
	return r.queries.UpdateUser(ctx, arg)
}

func (r *repository) List(ctx context.Context, limit, offset int32) ([]User, int64, error) {
	total, err := r.queries.CountUsers(ctx)
	if err != nil {
		return nil, 0, fmt.Errorf("failed to count users: %w", err)
	}

	items, err := r.queries.ListUsers(ctx, sqlc.ListUsersParams{
		Limit:  limit,
		Offset: offset,
	})
	if err != nil {
		return nil, 0, fmt.Errorf("failed to list users: %w", err)
	}

	return items, total, nil
}
