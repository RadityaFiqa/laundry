package services

import (
	"context"
	"fmt"
	"strings"

	"github.com/google/uuid"
	"laundry-app/backend/db/sqlc"
	"laundry-app/backend/internal/shared/database"
)

type Repository interface {
	Create(ctx context.Context, arg sqlc.CreateServiceParams) (LaundryService, error)
	GetByID(ctx context.Context, id uuid.UUID) (LaundryService, error)
	Update(ctx context.Context, arg sqlc.UpdateServiceParams) (LaundryService, error)
	Delete(ctx context.Context, id uuid.UUID) error
	List(ctx context.Context, search string, includeInactive bool, limit, offset int32, sortBy, sortOrder string) ([]LaundryService, int64, error)
}

type repository struct {
	queries *sqlc.Queries
	db      *database.DB
}

func NewRepository(q *sqlc.Queries, db *database.DB) Repository {
	return &repository{queries: q, db: db}
}

func (r *repository) Create(ctx context.Context, arg sqlc.CreateServiceParams) (LaundryService, error) {
	return r.queries.CreateService(ctx, arg)
}

func (r *repository) GetByID(ctx context.Context, id uuid.UUID) (LaundryService, error) {
	return r.queries.GetServiceByID(ctx, database.ToPGUUID(id))
}

func (r *repository) Update(ctx context.Context, arg sqlc.UpdateServiceParams) (LaundryService, error) {
	return r.queries.UpdateService(ctx, arg)
}

func (r *repository) Delete(ctx context.Context, id uuid.UUID) error {
	return r.queries.DeleteService(ctx, database.ToPGUUID(id))
}

func (r *repository) List(ctx context.Context, search string, includeInactive bool, limit, offset int32, sortBy, sortOrder string) ([]LaundryService, int64, error) {
	searchPattern := "%" + search + "%"
	total, err := r.queries.CountServices(ctx, sqlc.CountServicesParams{
		Name:    searchPattern,
		Column2: includeInactive,
	})
	if err != nil {
		return nil, 0, fmt.Errorf("failed to count services: %w", err)
	}

	sortKey := fmt.Sprintf("%s_%s", sortBy, strings.ToLower(sortOrder))
	items, err := r.queries.ListServices(ctx, sqlc.ListServicesParams{
		Name:    searchPattern,
		Column2: includeInactive,
		Limit:   limit,
		Offset:  offset,
		Column5: sortKey,
	})
	if err != nil {
		return nil, 0, fmt.Errorf("failed to list services: %w", err)
	}

	return items, total, nil
}
