package payments

import (
	"context"
	"fmt"

	"github.com/google/uuid"
	"laundry-app/backend/db/sqlc"
	"laundry-app/backend/internal/shared/database"
)

type Repository interface {
	WithTx(ctx context.Context, fn func(Repository) error) error
	Create(ctx context.Context, arg sqlc.CreatePaymentParams) (Payment, error)
	ListByOrderID(ctx context.Context, orderID uuid.UUID) ([]sqlc.ListPaymentsByOrderIDRow, error)
	ListAll(ctx context.Context, limit, offset int32) ([]sqlc.ListAllPaymentsRow, error)
	Count(ctx context.Context) (int64, error)
}

type repository struct {
	queries *sqlc.Queries
	db      *database.DB
	txMgr   database.TxManager
}

func NewRepository(q *sqlc.Queries, db *database.DB, txMgr database.TxManager) Repository {
	return &repository{queries: q, db: db, txMgr: txMgr}
}

func (r *repository) WithTx(ctx context.Context, fn func(Repository) error) error {
	return r.txMgr.WithTx(ctx, func(q *sqlc.Queries) error {
		txRepo := &repository{
			queries: q,
			db:      r.db,
			txMgr:   r.txMgr,
		}
		return fn(txRepo)
	})
}

func (r *repository) Create(ctx context.Context, arg sqlc.CreatePaymentParams) (Payment, error) {
	return r.queries.CreatePayment(ctx, arg)
}

func (r *repository) ListByOrderID(ctx context.Context, orderID uuid.UUID) ([]sqlc.ListPaymentsByOrderIDRow, error) {
	return r.queries.ListPaymentsByOrderID(ctx, database.ToPGUUID(orderID))
}

func (r *repository) ListAll(ctx context.Context, limit, offset int32) ([]sqlc.ListAllPaymentsRow, error) {
	return r.queries.ListAllPayments(ctx, sqlc.ListAllPaymentsParams{
		Limit:  limit,
		Offset: offset,
	})
}

func (r *repository) Count(ctx context.Context) (int64, error) {
	// Simple count query executed on pool/tx
	var count int64
	var executor sqlc.DBTX = r.db.Pool
	// If r.queries has a tx, use it. Since r.queries.db is unexported, we check if we are in a tx by looking at our txManager context if needed, or we can just scan from Pool. Executing on pool is safe for counting payments.
	err := executor.QueryRow(ctx, "SELECT COUNT(*) FROM payments").Scan(&count)
	if err != nil {
		return 0, fmt.Errorf("failed to count payments: %w", err)
	}
	return count, nil
}
