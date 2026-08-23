package customers

import (
	"context"
	"fmt"
	"strings"

	"github.com/google/uuid"
	"laundry-app/backend/db/sqlc"
	"laundry-app/backend/internal/shared/database"
)

type Repository interface {
	Create(ctx context.Context, arg sqlc.CreateCustomerParams) (Customer, error)
	GetByID(ctx context.Context, id uuid.UUID) (Customer, error)
	Update(ctx context.Context, arg sqlc.UpdateCustomerParams) (Customer, error)
	Delete(ctx context.Context, id uuid.UUID) error
	List(ctx context.Context, search string, limit, offset int32, sortBy, sortOrder string) ([]Customer, int64, error)
}

type repository struct {
	queries *sqlc.Queries
	db      *database.DB
}

func NewRepository(q *sqlc.Queries, db *database.DB) Repository {
	return &repository{queries: q, db: db}
}

func (r *repository) Create(ctx context.Context, arg sqlc.CreateCustomerParams) (Customer, error) {
	return r.queries.CreateCustomer(ctx, arg)
}

func (r *repository) GetByID(ctx context.Context, id uuid.UUID) (Customer, error) {
	return r.queries.GetCustomerByID(ctx, database.ToPGUUID(id))
}

func (r *repository) Update(ctx context.Context, arg sqlc.UpdateCustomerParams) (Customer, error) {
	return r.queries.UpdateCustomer(ctx, arg)
}

func (r *repository) Delete(ctx context.Context, id uuid.UUID) error {
	return r.queries.DeleteCustomer(ctx, database.ToPGUUID(id))
}

func (r *repository) List(ctx context.Context, search string, limit, offset int32, sortBy, sortOrder string) ([]Customer, int64, error) {
	searchPattern := "%" + search + "%"
	total, err := r.queries.CountCustomers(ctx, searchPattern)
	if err != nil {
		return nil, 0, fmt.Errorf("failed to count customers: %w", err)
	}

	sortKey := fmt.Sprintf("%s_%s", sortBy, strings.ToLower(sortOrder))
	items, err := r.queries.ListCustomers(ctx, sqlc.ListCustomersParams{
		Name:    searchPattern,
		Limit:   limit,
		Offset:  offset,
		Column4: sortKey,
	})
	if err != nil {
		return nil, 0, fmt.Errorf("failed to list customers: %w", err)
	}

	return items, total, nil
}
