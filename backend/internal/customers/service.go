package customers

import (
	"context"
	"errors"
	"math"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgtype"
	"laundry-app/backend/db/sqlc"
	"laundry-app/backend/internal/shared/database"
)

type Service interface {
	Create(ctx context.Context, req CustomerRequest) (CustomerResponse, error)
	GetByID(ctx context.Context, id string) (CustomerResponse, error)
	Update(ctx context.Context, id string, req CustomerRequest) (CustomerResponse, error)
	Delete(ctx context.Context, id string) error
	List(ctx context.Context, q CustomerQuery) (PaginatedResponse, error)
}

type service struct {
	repo Repository
}

func NewService(repo Repository) Service {
	return &service{repo: repo}
}

func (s *service) Create(ctx context.Context, req CustomerRequest) (CustomerResponse, error) {
	arg := sqlc.CreateCustomerParams{
		Name:    req.Name,
		Phone:   req.Phone,
		Address: req.Address,
	}
	if req.Notes != "" {
		arg.Notes = pgtype.Text{String: req.Notes, Valid: true}
	}

	cust, err := s.repo.Create(ctx, arg)
	if err != nil {
		return CustomerResponse{}, errors.New("gagal menyimpan data pelanggan")
	}

	return s.mapToResponse(cust), nil
}

func (s *service) GetByID(ctx context.Context, id string) (CustomerResponse, error) {
	uid, err := uuid.Parse(id)
	if err != nil {
		return CustomerResponse{}, errors.New("ID pelanggan tidak valid")
	}

	cust, err := s.repo.GetByID(ctx, uid)
	if err != nil {
		return CustomerResponse{}, errors.New("pelanggan tidak ditemukan")
	}

	return s.mapToResponse(cust), nil
}

func (s *service) Update(ctx context.Context, id string, req CustomerRequest) (CustomerResponse, error) {
	uid, err := uuid.Parse(id)
	if err != nil {
		return CustomerResponse{}, errors.New("ID pelanggan tidak valid")
	}

	// Verify exists
	_, err = s.repo.GetByID(ctx, uid)
	if err != nil {
		return CustomerResponse{}, errors.New("pelanggan tidak ditemukan")
	}

	arg := sqlc.UpdateCustomerParams{
		ID:      database.ToPGUUID(uid),
		Name:    req.Name,
		Phone:   req.Phone,
		Address: req.Address,
	}
	if req.Notes != "" {
		arg.Notes = pgtype.Text{String: req.Notes, Valid: true}
	}

	cust, err := s.repo.Update(ctx, arg)
	if err != nil {
		return CustomerResponse{}, errors.New("gagal memperbarui data pelanggan")
	}

	return s.mapToResponse(cust), nil
}

func (s *service) Delete(ctx context.Context, id string) error {
	uid, err := uuid.Parse(id)
	if err != nil {
		return errors.New("ID pelanggan tidak valid")
	}

	// Verify exists
	_, err = s.repo.GetByID(ctx, uid)
	if err != nil {
		return errors.New("pelanggan tidak ditemukan")
	}

	err = s.repo.Delete(ctx, uid)
	if err != nil {
		return errors.New("gagal menghapus pelanggan, data ini mungkin digunakan pada transaksi lain")
	}

	return nil
}

func (s *service) List(ctx context.Context, q CustomerQuery) (PaginatedResponse, error) {
	if q.Page < 1 {
		q.Page = 1
	}
	if q.Limit < 1 {
		q.Limit = 10
	}

	offset := (q.Page - 1) * q.Limit

	items, total, err := s.repo.List(ctx, q.Search, int32(q.Limit), int32(offset), q.SortBy, q.SortOrder)
	if err != nil {
		return PaginatedResponse{}, errors.New("gagal mengambil daftar pelanggan")
	}

	var mappedItems []CustomerResponse
	for _, item := range items {
		mappedItems = append(mappedItems, s.mapToResponse(item))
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

func (s *service) mapToResponse(c Customer) CustomerResponse {
	notes := ""
	if c.Notes.Valid {
		notes = c.Notes.String
	}

	return CustomerResponse{
		ID:        database.FromPGUUID(c.ID).String(),
		Name:      c.Name,
		Phone:     c.Phone,
		Address:   c.Address,
		Notes:     notes,
		CreatedAt: database.FromPGTimestamptz(c.CreatedAt).Format(time.RFC3339),
		UpdatedAt: database.FromPGTimestamptz(c.UpdatedAt).Format(time.RFC3339),
	}
}
