package orders

import (
	"context"
	"errors"
	"fmt"
	"math"
	"strconv"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgtype"
	"laundry-app/backend/db/sqlc"
	"laundry-app/backend/internal/customers"
	"laundry-app/backend/internal/services"
	"laundry-app/backend/internal/shared/database"
)

type Service interface {
	Create(ctx context.Context, creatorID string, req CreateOrderRequest) (OrderResponse, error)
	GetByID(ctx context.Context, id string) (OrderResponse, error)
	GetByInvoice(ctx context.Context, invoice string) (OrderResponse, error)
	Update(ctx context.Context, id string, req UpdateOrderRequest) (OrderResponse, error)
	UpdateStatus(ctx context.Context, changerID string, id string, req UpdateOrderStatusRequest) (OrderResponse, error)
	List(ctx context.Context, q OrderQuery) (PaginatedResponse, error)
}

type service struct {
	repo     Repository
	custRepo customers.Repository
	srvRepo  services.Repository
}

func NewService(repo Repository, custRepo customers.Repository, srvRepo services.Repository) Service {
	return &service{
		repo:     repo,
		custRepo: custRepo,
		srvRepo:  srvRepo,
	}
}

func (s *service) Create(ctx context.Context, creatorID string, req CreateOrderRequest) (OrderResponse, error) {
	creatorUUID, err := uuid.Parse(creatorID)
	if err != nil {
		return OrderResponse{}, errors.New("ID pembuat tidak valid")
	}

	custUUID, err := uuid.Parse(req.CustomerID)
	if err != nil {
		return OrderResponse{}, errors.New("ID pelanggan tidak valid")
	}

	// 1. Verify customer exists
	_, err = s.custRepo.GetByID(ctx, custUUID)
	if err != nil {
		return OrderResponse{}, errors.New("pelanggan tidak ditemukan")
	}

	// Parse estimated finished date
	estFinishedAt, err := time.Parse(time.RFC3339, req.EstimatedFinishedAt)
	if err != nil {
		estFinishedAt, err = time.Parse("2006-01-02", req.EstimatedFinishedAt)
		if err != nil {
			return OrderResponse{}, errors.New("format tanggal estimasi selesai tidak valid (gunakan ISO8601)")
		}
	}

	// 2. Load services and calculate subtotals
	var orderItemsToCreate []sqlc.CreateOrderItemParams
	var subtotal float64 = 0

	for _, item := range req.Items {
		srvUUID, err := uuid.Parse(item.ServiceID)
		if err != nil {
			return OrderResponse{}, fmt.Errorf("ID layanan %s tidak valid", item.ServiceID)
		}

		srv, err := s.srvRepo.GetByID(ctx, srvUUID)
		if err != nil {
			return OrderResponse{}, fmt.Errorf("layanan %s tidak ditemukan", item.ServiceID)
		}

		if !srv.IsActive {
			return OrderResponse{}, fmt.Errorf("layanan %s sedang tidak aktif", srv.Name)
		}

		unitPrice := database.FromPGNumeric(srv.Price)
		itemSubtotal := float64(item.Quantity) * unitPrice

		orderItemsToCreate = append(orderItemsToCreate, sqlc.CreateOrderItemParams{
			ServiceID:   database.ToPGUUID(srvUUID),
			ServiceName: srv.Name,
			Unit:        srv.Unit,
			Quantity:    database.ToPGNumeric(item.Quantity),
			UnitPrice:   srv.Price,
			Subtotal:    database.ToPGNumeric(itemSubtotal),
		})

		subtotal += itemSubtotal
	}

	// Validate discount
	if req.Discount > subtotal {
		return OrderResponse{}, errors.New("diskon tidak boleh melebihi subtotal transaksi")
	}

	total := subtotal - req.Discount

	var createdOrder Order
	var finalInvoiceNumber string

	// 3. Retry loop for invoice collision prevention in transactional block
	maxRetries := 5
	var createErr error

	for i := 0; i < maxRetries; i++ {
		createErr = s.repo.WithTx(ctx, func(txRepo Repository) error {
			// Generate invoice
			nowStr := time.Now().Format("20060102")
			pattern := "INV-" + nowStr + "-%"
			latestInv, err := txRepo.GetLatestInvoiceForDate(ctx, pattern)

			var serial int = 1
			if err == nil && latestInv != "" {
				parts := strings.Split(latestInv, "-")
				if len(parts) == 3 {
					lastSerial, err := strconv.Atoi(parts[2])
					if err == nil {
						serial = lastSerial + 1
					}
				}
			}
			finalInvoiceNumber = fmt.Sprintf("INV-%s-%04d", nowStr, serial)

			// Create order
			orderArg := sqlc.CreateOrderParams{
				InvoiceNumber:       finalInvoiceNumber,
				CustomerID:          database.ToPGUUID(custUUID),
				Status:              "RECEIVED",
				ReceivedAt:          database.ToPGTimestamptz(time.Now()),
				EstimatedFinishedAt: database.ToPGTimestamptz(estFinishedAt),
				Subtotal:            database.ToPGNumeric(subtotal),
				Discount:            database.ToPGNumeric(req.Discount),
				Total:               database.ToPGNumeric(total),
				PaymentStatus:       "UNPAID",
				CreatedBy:           database.ToPGUUID(creatorUUID),
			}
			if req.Notes != "" {
				orderArg.Notes = pgtype.Text{String: req.Notes, Valid: true}
			}

			order, err := txRepo.Create(ctx, orderArg)
			if err != nil {
				return err
			}
			createdOrder = order

			// Insert items
			for _, itemParam := range orderItemsToCreate {
				itemParam.OrderID = order.ID
				_, err = txRepo.CreateItem(ctx, itemParam)
				if err != nil {
					return err
				}
			}

			// Insert history
			historyNotes := "Pesanan pertama kali dibuat dan diterima"
			_, err = txRepo.CreateStatusHistory(ctx, sqlc.CreateOrderStatusHistoryParams{
				OrderID:        order.ID,
				PreviousStatus: "",
				NewStatus:      "RECEIVED",
				ChangedBy:      database.ToPGUUID(creatorUUID),
				Notes:          pgtype.Text{String: historyNotes, Valid: true},
			})
			if err != nil {
				return err
			}

			return nil
		})

		if createErr == nil {
			break
		}

		// Check if the error is duplicate key on invoice_number
		var pgErr *pgconn.PgError
		if errors.As(createErr, &pgErr) && pgErr.Code == "23505" {
			continue
		}

		break
	}

	if createErr != nil {
		return OrderResponse{}, fmt.Errorf("gagal membuat pesanan: %w", createErr)
	}

	return s.GetByID(ctx, database.FromPGUUID(createdOrder.ID).String())
}

func (s *service) GetByID(ctx context.Context, id string) (OrderResponse, error) {
	uid, err := uuid.Parse(id)
	if err != nil {
		return OrderResponse{}, errors.New("ID pesanan tidak valid")
	}

	orderRow, err := s.repo.GetByID(ctx, uid)
	if err != nil {
		return OrderResponse{}, errors.New("pesanan tidak ditemukan")
	}

	items, err := s.repo.ListItems(ctx, uid)
	if err != nil {
		return OrderResponse{}, errors.New("gagal memuat data item pesanan")
	}

	histories, err := s.repo.ListStatusHistories(ctx, uid)
	if err != nil {
		return OrderResponse{}, errors.New("gagal memuat riwayat status pesanan")
	}

	var mappedItems []OrderItemResponse
	for _, item := range items {
		mappedItems = append(mappedItems, OrderItemResponse{
			ID:          database.FromPGUUID(item.ID).String(),
			ServiceID:   database.FromPGUUID(item.ServiceID).String(),
			ServiceName: item.ServiceName,
			Unit:        item.Unit,
			Quantity:    database.FromPGNumeric(item.Quantity),
			UnitPrice:   database.FromPGNumeric(item.UnitPrice),
			Subtotal:    database.FromPGNumeric(item.Subtotal),
		})
	}

	var mappedHistories []OrderStatusHistoryResponse
	for _, h := range histories {
		historyNotes := ""
		if h.Notes.Valid {
			historyNotes = h.Notes.String
		}
		mappedHistories = append(mappedHistories, OrderStatusHistoryResponse{
			ID:             database.FromPGUUID(h.ID).String(),
			PreviousStatus: h.PreviousStatus,
			NewStatus:      h.NewStatus,
			ChangedBy:      database.FromPGUUID(h.ChangedBy).String(),
			ChangerName:    h.ChangerName,
			Notes:          historyNotes,
			CreatedAt:      h.CreatedAt.Time.Format(time.RFC3339),
		})
	}

	var finishedAtStr *string
	if orderRow.FinishedAt.Valid {
		fTime := orderRow.FinishedAt.Time.Format(time.RFC3339)
		finishedAtStr = &fTime
	}

	orderNotes := ""
	if orderRow.Notes.Valid {
		orderNotes = orderRow.Notes.String
	}

	return OrderResponse{
		ID:                  database.FromPGUUID(orderRow.ID).String(),
		InvoiceNumber:       orderRow.InvoiceNumber,
		CustomerID:          database.FromPGUUID(orderRow.CustomerID).String(),
		CustomerName:        orderRow.CustomerName,
		CustomerPhone:       orderRow.CustomerPhone,
		Status:              orderRow.Status,
		ReceivedAt:          orderRow.ReceivedAt.Time.Format(time.RFC3339),
		EstimatedFinishedAt: orderRow.EstimatedFinishedAt.Time.Format(time.RFC3339),
		FinishedAt:          finishedAtStr,
		Subtotal:            database.FromPGNumeric(orderRow.Subtotal),
		Discount:            database.FromPGNumeric(orderRow.Discount),
		Total:               database.FromPGNumeric(orderRow.Total),
		PaymentStatus:       orderRow.PaymentStatus,
		Notes:               orderNotes,
		CreatedBy:           database.FromPGUUID(orderRow.CreatedBy).String(),
		CreatorName:         orderRow.CreatorName,
		CreatedAt:           orderRow.CreatedAt.Time.Format(time.RFC3339),
		UpdatedAt:           orderRow.UpdatedAt.Time.Format(time.RFC3339),
		Items:               mappedItems,
		Histories:           mappedHistories,
	}, nil
}

func (s *service) GetByInvoice(ctx context.Context, invoice string) (OrderResponse, error) {
	orderRow, err := s.repo.GetByInvoice(ctx, invoice)
	if err != nil {
		return OrderResponse{}, errors.New("pesanan tidak ditemukan")
	}

	return s.GetByID(ctx, database.FromPGUUID(orderRow.ID).String())
}

func (s *service) Update(ctx context.Context, id string, req UpdateOrderRequest) (OrderResponse, error) {
	uid, err := uuid.Parse(id)
	if err != nil {
		return OrderResponse{}, errors.New("ID pesanan tidak valid")
	}

	custUUID, err := uuid.Parse(req.CustomerID)
	if err != nil {
		return OrderResponse{}, errors.New("ID pelanggan tidak valid")
	}

	// Verify customer
	_, err = s.custRepo.GetByID(ctx, custUUID)
	if err != nil {
		return OrderResponse{}, errors.New("pelanggan tidak ditemukan")
	}

	// Parse estimated date
	estFinishedAt, err := time.Parse(time.RFC3339, req.EstimatedFinishedAt)
	if err != nil {
		estFinishedAt, err = time.Parse("2006-01-02", req.EstimatedFinishedAt)
		if err != nil {
			return OrderResponse{}, errors.New("format tanggal estimasi selesai tidak valid")
		}
	}

	// Fetch current order
	orderRow, err := s.repo.GetByID(ctx, uid)
	if err != nil {
		return OrderResponse{}, errors.New("pesanan tidak ditemukan")
	}

	if orderRow.Status == "COMPLETED" || orderRow.Status == "CANCELLED" {
		return OrderResponse{}, fmt.Errorf("pesanan dengan status %s tidak dapat diubah", orderRow.Status)
	}

	subtotal := database.FromPGNumeric(orderRow.Subtotal)
	if req.Discount > subtotal {
		return OrderResponse{}, errors.New("diskon tidak boleh melebihi subtotal")
	}

	total := subtotal - req.Discount

	arg := sqlc.UpdateOrderParams{
		ID:                  database.ToPGUUID(uid),
		CustomerID:          database.ToPGUUID(custUUID),
		Status:              orderRow.Status,
		EstimatedFinishedAt: database.ToPGTimestamptz(estFinishedAt),
		Subtotal:            orderRow.Subtotal,
		Discount:            database.ToPGNumeric(req.Discount),
		Total:               database.ToPGNumeric(total),
		PaymentStatus:       orderRow.PaymentStatus,
	}
	if req.Notes != "" {
		arg.Notes = pgtype.Text{String: req.Notes, Valid: true}
	}

	if orderRow.FinishedAt.Valid {
		arg.FinishedAt = orderRow.FinishedAt
	}

	_, err = s.repo.Update(ctx, arg)
	if err != nil {
		return OrderResponse{}, errors.New("gagal memperbarui data pesanan")
	}

	return s.GetByID(ctx, id)
}

func (s *service) UpdateStatus(ctx context.Context, changerID string, id string, req UpdateOrderStatusRequest) (OrderResponse, error) {
	changerUUID, err := uuid.Parse(changerID)
	if err != nil {
		return OrderResponse{}, errors.New("ID pengubah status tidak valid")
	}

	uid, err := uuid.Parse(id)
	if err != nil {
		return OrderResponse{}, errors.New("ID pesanan tidak valid")
	}

	// 1. Fetch order details
	orderRow, err := s.repo.GetByID(ctx, uid)
	if err != nil {
		return OrderResponse{}, errors.New("pesanan tidak ditemukan")
	}

	// Check terminal status transition rules
	if orderRow.Status == "COMPLETED" || orderRow.Status == "CANCELLED" {
		return OrderResponse{}, fmt.Errorf("pesanan dengan status %s tidak dapat diubah lagi", orderRow.Status)
	}

	// Check if status is the same
	if orderRow.Status == req.Status {
		return s.GetByID(ctx, id)
	}

	// 2. Perform status update in transaction block
	err = s.repo.WithTx(ctx, func(txRepo Repository) error {
		// Update order status
		_, err := txRepo.UpdateStatus(ctx, sqlc.UpdateOrderStatusParams{
			ID:     database.ToPGUUID(uid),
			Status: req.Status,
		})
		if err != nil {
			return err
		}

		// Insert history entry
		histNotes := req.Notes
		if histNotes == "" {
			histNotes = fmt.Sprintf("Status diubah dari %s ke %s", orderRow.Status, req.Status)
		}

		_, err = txRepo.CreateStatusHistory(ctx, sqlc.CreateOrderStatusHistoryParams{
			OrderID:        database.ToPGUUID(uid),
			PreviousStatus: orderRow.Status,
			NewStatus:      req.Status,
			ChangedBy:      database.ToPGUUID(changerUUID),
			Notes:          pgtype.Text{String: histNotes, Valid: true},
		})
		if err != nil {
			return err
		}

		return nil
	})

	if err != nil {
		return OrderResponse{}, fmt.Errorf("gagal memperbarui status pesanan: %w", err)
	}

	return s.GetByID(ctx, id)
}

func (s *service) List(ctx context.Context, q OrderQuery) (PaginatedResponse, error) {
	if q.Page < 1 {
		q.Page = 1
	}
	if q.Limit < 1 {
		q.Limit = 10
	}

	items, total, err := s.repo.List(ctx, q)
	if err != nil {
		return PaginatedResponse{}, errors.New("gagal memuat daftar pesanan")
	}

	var mappedItems []OrderResponse
	for _, item := range items {
		var finishedAtStr *string
		if item.FinishedAt.Valid {
			fTime := item.FinishedAt.Time.Format(time.RFC3339)
			finishedAtStr = &fTime
		}

		orderNotes := ""
		if item.Notes.Valid {
			orderNotes = item.Notes.String
		}

		mappedItems = append(mappedItems, OrderResponse{
			ID:                  database.FromPGUUID(item.ID).String(),
			InvoiceNumber:       item.InvoiceNumber,
			CustomerID:          database.FromPGUUID(item.CustomerID).String(),
			CustomerName:        item.CustomerName,
			CustomerPhone:       item.CustomerPhone,
			Status:              item.Status,
			ReceivedAt:          item.ReceivedAt.Time.Format(time.RFC3339),
			EstimatedFinishedAt: item.EstimatedFinishedAt.Time.Format(time.RFC3339),
			FinishedAt:          finishedAtStr,
			Subtotal:            database.FromPGNumeric(item.Subtotal),
			Discount:            database.FromPGNumeric(item.Discount),
			Total:               database.FromPGNumeric(item.Total),
			PaymentStatus:       item.PaymentStatus,
			Notes:               orderNotes,
			CreatedBy:           database.FromPGUUID(item.CreatedBy).String(),
			CreatedAt:           item.CreatedAt.Time.Format(time.RFC3339),
			UpdatedAt:           item.UpdatedAt.Time.Format(time.RFC3339),
		})
	}

	totalPages := int(math.Ceil(float64(total) / float64(q.Limit)))

	return PaginatedResponse{
		Items:      mappedItems,
		TotalItems: total,
		TotalPages: totalPages,
		Page:       q.Page,
		Limit:      q.Limit,
	}, nil
}
