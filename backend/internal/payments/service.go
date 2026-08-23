package payments

import (
	"context"
	"errors"
	"fmt"
	"math"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgtype"
	"laundry-app/backend/db/sqlc"
	"laundry-app/backend/internal/orders"
	"laundry-app/backend/internal/shared/database"
)

type Service interface {
	Create(ctx context.Context, receiverID string, orderID string, req CreatePaymentRequest) (PaymentResponse, error)
	ListByOrderID(ctx context.Context, orderID string) ([]PaymentResponse, error)
	ListAll(ctx context.Context, q PaymentQuery) (PaginatedResponse, error)
}

type service struct {
	repo       Repository
	ordersRepo orders.Repository
}

func NewService(repo Repository, ordersRepo orders.Repository) Service {
	return &service{repo: repo, ordersRepo: ordersRepo}
}

func (s *service) Create(ctx context.Context, receiverID string, orderID string, req CreatePaymentRequest) (PaymentResponse, error) {
	receiverUUID, err := uuid.Parse(receiverID)
	if err != nil {
		return PaymentResponse{}, errors.New("ID penerima tidak valid")
	}

	orderUUID, err := uuid.Parse(orderID)
	if err != nil {
		return PaymentResponse{}, errors.New("ID pesanan tidak valid")
	}

	// 1. Fetch order details to verify existence and check limits
	orderRow, err := s.ordersRepo.GetByID(ctx, orderUUID)
	if err != nil {
		return PaymentResponse{}, errors.New("pesanan tidak ditemukan")
	}

	if orderRow.Status == "CANCELLED" {
		return PaymentResponse{}, errors.New("tidak dapat melakukan pembayaran pada pesanan yang sudah dibatalkan")
	}

	orderTotal := database.FromPGNumeric(orderRow.Total)

	var createdPayment Payment

	// 2. Perform payment creation and status updates in transaction block
	err = s.repo.WithTx(ctx, func(txRepo Repository) error {
		// Calculate current total payments for this order
		currentPaid, err := s.ordersRepo.GetTotalPayments(ctx, orderUUID)
		if err != nil {
			return err
		}

		newTotalPaid := currentPaid + req.Amount

		// Rule check: total paid cannot exceed order total
		// Use a small epsilon for floating point comparison safety
		if newTotalPaid > orderTotal+0.01 {
			return fmt.Errorf("jumlah pembayaran (Rp %.2f) melebihi total tagihan (Rp %.2f, sisa: Rp %.2f)",
				req.Amount, orderTotal, orderTotal-currentPaid)
		}

		// Insert payment details
		var refNo pgtype.Text
		if req.ReferenceNo != "" {
			refNo = pgtype.Text{String: req.ReferenceNo, Valid: true}
		}
		var notes pgtype.Text
		if req.Notes != "" {
			notes = pgtype.Text{String: req.Notes, Valid: true}
		}

		payment, err := txRepo.Create(ctx, sqlc.CreatePaymentParams{
			OrderID:         database.ToPGUUID(orderUUID),
			Amount:          database.ToPGNumeric(req.Amount),
			PaymentMethod:   req.PaymentMethod,
			PaidAt:          database.ToPGTimestamptz(time.Now()),
			ReceivedBy:      database.ToPGUUID(receiverUUID),
			ReferenceNumber: refNo,
			Notes:           notes,
		})
		if err != nil {
			return err
		}
		createdPayment = payment

		// Calculate new payment status
		var newPaymentStatus string
		if newTotalPaid >= orderTotal-0.01 {
			newPaymentStatus = "PAID"
		} else if newTotalPaid > 0 {
			newPaymentStatus = "PARTIALLY_PAID"
		} else {
			newPaymentStatus = "UNPAID"
		}

		// Update order payment status
		_, err = s.ordersRepo.UpdatePaymentStatus(ctx, sqlc.UpdateOrderPaymentStatusParams{
			ID:            database.ToPGUUID(orderUUID),
			PaymentStatus: newPaymentStatus,
		})
		if err != nil {
			return err
		}

		return nil
	})

	if err != nil {
		return PaymentResponse{}, err
	}

	return PaymentResponse{
		ID:            database.FromPGUUID(createdPayment.ID).String(),
		OrderID:       database.FromPGUUID(createdPayment.OrderID).String(),
		Amount:        database.FromPGNumeric(createdPayment.Amount),
		PaymentMethod: createdPayment.PaymentMethod,
		PaidAt:        createdPayment.PaidAt.Time.Format(time.RFC3339),
		ReceivedBy:    database.FromPGUUID(createdPayment.ReceivedBy).String(),
		ReferenceNo:   getStringValue(createdPayment.ReferenceNumber),
		Notes:         getStringValue(createdPayment.Notes),
		CreatedAt:     createdPayment.CreatedAt.Time.Format(time.RFC3339),
	}, nil
}

func (s *service) ListByOrderID(ctx context.Context, orderID string) ([]PaymentResponse, error) {
	orderUUID, err := uuid.Parse(orderID)
	if err != nil {
		return nil, errors.New("ID pesanan tidak valid")
	}

	payments, err := s.repo.ListByOrderID(ctx, orderUUID)
	if err != nil {
		return nil, errors.New("gagal memuat daftar pembayaran")
	}

	var res []PaymentResponse
	for _, p := range payments {
		res = append(res, PaymentResponse{
			ID:            database.FromPGUUID(p.ID).String(),
			OrderID:       database.FromPGUUID(p.OrderID).String(),
			Amount:        database.FromPGNumeric(p.Amount),
			PaymentMethod: p.PaymentMethod,
			PaidAt:        p.PaidAt.Time.Format(time.RFC3339),
			ReceivedBy:    database.FromPGUUID(p.ReceivedBy).String(),
			ReceiverName:  p.ReceiverName,
			ReferenceNo:   getStringValue(p.ReferenceNumber),
			Notes:         getStringValue(p.Notes),
			CreatedAt:     p.CreatedAt.Time.Format(time.RFC3339),
		})
	}

	return res, nil
}

func (s *service) ListAll(ctx context.Context, q PaymentQuery) (PaginatedResponse, error) {
	if q.Page < 1 {
		q.Page = 1
	}
	if q.Limit < 1 {
		q.Limit = 10
	}

	offset := (q.Page - 1) * q.Limit

	items, err := s.repo.ListAll(ctx, int32(q.Limit), int32(offset))
	if err != nil {
		return PaginatedResponse{}, errors.New("gagal memuat daftar seluruh pembayaran")
	}

	total, err := s.repo.Count(ctx)
	if err != nil {
		return PaginatedResponse{}, errors.New("gagal menghitung jumlah pembayaran")
	}

	var mappedItems []PaymentResponse
	for _, p := range items {
		mappedItems = append(mappedItems, PaymentResponse{
			ID:            database.FromPGUUID(p.ID).String(),
			OrderID:       database.FromPGUUID(p.OrderID).String(),
			InvoiceNumber: p.InvoiceNumber,
			CustomerName:  p.CustomerName,
			Amount:        database.FromPGNumeric(p.Amount),
			PaymentMethod: p.PaymentMethod,
			PaidAt:        p.PaidAt.Time.Format(time.RFC3339),
			ReceivedBy:    database.FromPGUUID(p.ReceivedBy).String(),
			ReferenceNo:   getStringValue(p.ReferenceNumber),
			Notes:         getStringValue(p.Notes),
			CreatedAt:     p.CreatedAt.Time.Format(time.RFC3339),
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

func getStringValue(t pgtype.Text) string {
	if !t.Valid {
		return ""
	}
	return t.String
}
