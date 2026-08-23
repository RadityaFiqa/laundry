package orders

import (
	"context"
	"fmt"
	"strings"

	"github.com/google/uuid"
	"laundry-app/backend/db/sqlc"
	"laundry-app/backend/internal/shared/database"
)

type Repository interface {
	WithTx(ctx context.Context, fn func(Repository) error) error
	Create(ctx context.Context, arg sqlc.CreateOrderParams) (Order, error)
	GetByID(ctx context.Context, id uuid.UUID) (sqlc.GetOrderByIDRow, error)
	GetByInvoice(ctx context.Context, invoice string) (sqlc.GetOrderByInvoiceRow, error)
	Update(ctx context.Context, arg sqlc.UpdateOrderParams) (Order, error)
	UpdateStatus(ctx context.Context, arg sqlc.UpdateOrderStatusParams) (Order, error)
	UpdatePaymentStatus(ctx context.Context, arg sqlc.UpdateOrderPaymentStatusParams) (Order, error)
	GetLatestInvoiceForDate(ctx context.Context, datePattern string) (string, error)
	List(ctx context.Context, q OrderQuery) ([]sqlc.ListOrdersRow, int64, error)
	CreateItem(ctx context.Context, arg sqlc.CreateOrderItemParams) (OrderItem, error)
	ListItems(ctx context.Context, orderID uuid.UUID) ([]OrderItem, error)
	CreateStatusHistory(ctx context.Context, arg sqlc.CreateOrderStatusHistoryParams) (OrderStatusHistory, error)
	ListStatusHistories(ctx context.Context, orderID uuid.UUID) ([]sqlc.ListOrderStatusHistoriesByOrderIDRow, error)
	GetTotalPayments(ctx context.Context, orderID uuid.UUID) (float64, error)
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

func (r *repository) Create(ctx context.Context, arg sqlc.CreateOrderParams) (Order, error) {
	return r.queries.CreateOrder(ctx, arg)
}

func (r *repository) GetByID(ctx context.Context, id uuid.UUID) (sqlc.GetOrderByIDRow, error) {
	return r.queries.GetOrderByID(ctx, database.ToPGUUID(id))
}

func (r *repository) GetByInvoice(ctx context.Context, invoice string) (sqlc.GetOrderByInvoiceRow, error) {
	return r.queries.GetOrderByInvoice(ctx, invoice)
}

func (r *repository) Update(ctx context.Context, arg sqlc.UpdateOrderParams) (Order, error) {
	return r.queries.UpdateOrder(ctx, arg)
}

func (r *repository) UpdateStatus(ctx context.Context, arg sqlc.UpdateOrderStatusParams) (Order, error) {
	return r.queries.UpdateOrderStatus(ctx, arg)
}

func (r *repository) UpdatePaymentStatus(ctx context.Context, arg sqlc.UpdateOrderPaymentStatusParams) (Order, error) {
	return r.queries.UpdateOrderPaymentStatus(ctx, arg)
}

func (r *repository) GetLatestInvoiceForDate(ctx context.Context, datePattern string) (string, error) {
	return r.queries.GetLatestInvoiceForDate(ctx, datePattern)
}

func (r *repository) List(ctx context.Context, q OrderQuery) ([]sqlc.ListOrdersRow, int64, error) {
	searchPattern := "%" + q.Search + "%"
	total, err := r.queries.CountOrders(ctx, sqlc.CountOrdersParams{
		Name:    searchPattern,
		Column2: q.Status,
		Column3: q.PaymentStatus,
	})
	if err != nil {
		return nil, 0, fmt.Errorf("failed to count orders: %w", err)
	}

	offset := (q.Page - 1) * q.Limit
	sortKey := fmt.Sprintf("%s_%s", q.SortBy, strings.ToLower(q.SortOrder))

	items, err := r.queries.ListOrders(ctx, sqlc.ListOrdersParams{
		Name:    searchPattern,
		Column2: q.Status,
		Column3: q.PaymentStatus,
		Limit:   int32(q.Limit),
		Offset:  int32(offset),
		Column6: sortKey,
	})
	if err != nil {
		return nil, 0, fmt.Errorf("failed to list orders: %w", err)
	}

	return items, total, nil
}

func (r *repository) CreateItem(ctx context.Context, arg sqlc.CreateOrderItemParams) (OrderItem, error) {
	return r.queries.CreateOrderItem(ctx, arg)
}

func (r *repository) ListItems(ctx context.Context, orderID uuid.UUID) ([]OrderItem, error) {
	return r.queries.ListOrderItemsByOrderID(ctx, database.ToPGUUID(orderID))
}

func (r *repository) CreateStatusHistory(ctx context.Context, arg sqlc.CreateOrderStatusHistoryParams) (OrderStatusHistory, error) {
	return r.queries.CreateOrderStatusHistory(ctx, arg)
}

func (r *repository) ListStatusHistories(ctx context.Context, orderID uuid.UUID) ([]sqlc.ListOrderStatusHistoriesByOrderIDRow, error) {
	return r.queries.ListOrderStatusHistoriesByOrderID(ctx, database.ToPGUUID(orderID))
}

func (r *repository) GetTotalPayments(ctx context.Context, orderID uuid.UUID) (float64, error) {
	num, err := r.queries.GetTotalPaymentsForOrder(ctx, database.ToPGUUID(orderID))
	if err != nil {
		return 0, err
	}
	return database.FromPGNumeric(num), nil
}
