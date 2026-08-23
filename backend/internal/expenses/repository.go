package expenses

import (
	"context"
	"fmt"
	"strings"

	"github.com/google/uuid"
	"laundry-app/backend/db/sqlc"
	"laundry-app/backend/internal/shared/database"
)

type Repository interface {
	Create(ctx context.Context, arg sqlc.CreateExpenseParams) (Expense, error)
	GetByID(ctx context.Context, id uuid.UUID) (Expense, error)
	Update(ctx context.Context, arg sqlc.UpdateExpenseParams) (Expense, error)
	Delete(ctx context.Context, id uuid.UUID) error
	List(ctx context.Context, search string, limit, offset int32, sortBy, sortOrder string) ([]sqlc.ListExpensesRow, int64, error)
}

type repository struct {
	queries *sqlc.Queries
	db      *database.DB
}

func NewRepository(q *sqlc.Queries, db *database.DB) Repository {
	return &repository{queries: q, db: db}
}

func (r *repository) Create(ctx context.Context, arg sqlc.CreateExpenseParams) (Expense, error) {
	return r.queries.CreateExpense(ctx, arg)
}

func (r *repository) GetByID(ctx context.Context, id uuid.UUID) (Expense, error) {
	return r.queries.GetExpenseByID(ctx, database.ToPGUUID(id))
}

func (r *repository) Update(ctx context.Context, arg sqlc.UpdateExpenseParams) (Expense, error) {
	return r.queries.UpdateExpense(ctx, arg)
}

func (r *repository) Delete(ctx context.Context, id uuid.UUID) error {
	return r.queries.DeleteExpense(ctx, database.ToPGUUID(id))
}

func (r *repository) List(ctx context.Context, search string, limit, offset int32, sortBy, sortOrder string) ([]sqlc.ListExpensesRow, int64, error) {
	searchPattern := "%" + search + "%"
	total, err := r.queries.CountExpenses(ctx, searchPattern)
	if err != nil {
		return nil, 0, fmt.Errorf("failed to count expenses: %w", err)
	}

	sortKey := fmt.Sprintf("%s_%s", sortBy, strings.ToLower(sortOrder))
	items, err := r.queries.ListExpenses(ctx, sqlc.ListExpensesParams{
		Category: searchPattern,
		Limit:    limit,
		Offset:   offset,
		Column4:  sortKey,
	})
	if err != nil {
		return nil, 0, fmt.Errorf("failed to list expenses: %w", err)
	}

	return items, total, nil
}
