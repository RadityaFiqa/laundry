package services

import (
	"context"
	"errors"
	"math"
	"time"

	"github.com/google/uuid"
	"laundry-app/backend/db/sqlc"
	"laundry-app/backend/internal/shared/database"
)

type Service interface {
	Create(ctx context.Context, req ServiceRequest) (ServiceResponse, error)
	GetByID(ctx context.Context, id string) (ServiceResponse, error)
	Update(ctx context.Context, id string, req ServiceRequest) (ServiceResponse, error)
	Delete(ctx context.Context, id string) error
	List(ctx context.Context, q ServiceQuery) (PaginatedResponse, error)
}

type service struct {
	repo Repository
}

func NewService(repo Repository) Service {
	return &service{repo: repo}
}

func (s *service) Create(ctx context.Context, req ServiceRequest) (ServiceResponse, error) {
	arg := sqlc.CreateServiceParams{
		Name:                   req.Name,
		Unit:                   req.Unit,
		Price:                  database.ToPGNumeric(req.Price),
		EstimatedDurationHours: req.EstimatedDurationHours,
		IsActive:               *req.IsActive,
	}

	srv, err := s.repo.Create(ctx, arg)
	if err != nil {
		return ServiceResponse{}, errors.New("gagal menyimpan data layanan")
	}

	return s.mapToResponse(srv), nil
}

func (s *service) GetByID(ctx context.Context, id string) (ServiceResponse, error) {
	uid, err := uuid.Parse(id)
	if err != nil {
		return ServiceResponse{}, errors.New("ID layanan tidak valid")
	}

	srv, err := s.repo.GetByID(ctx, uid)
	if err != nil {
		return ServiceResponse{}, errors.New("layanan tidak ditemukan")
	}

	return s.mapToResponse(srv), nil
}

func (s *service) Update(ctx context.Context, id string, req ServiceRequest) (ServiceResponse, error) {
	uid, err := uuid.Parse(id)
	if err != nil {
		return ServiceResponse{}, errors.New("ID layanan tidak valid")
	}

	// Verify exists
	_, err = s.repo.GetByID(ctx, uid)
	if err != nil {
		return ServiceResponse{}, errors.New("layanan tidak ditemukan")
	}

	arg := sqlc.UpdateServiceParams{
		ID:                     database.ToPGUUID(uid),
		Name:                   req.Name,
		Unit:                   req.Unit,
		Price:                  database.ToPGNumeric(req.Price),
		EstimatedDurationHours: req.EstimatedDurationHours,
		IsActive:               *req.IsActive,
	}

	srv, err := s.repo.Update(ctx, arg)
	if err != nil {
		return ServiceResponse{}, errors.New("gagal memperbarui data layanan")
	}

	return s.mapToResponse(srv), nil
}

func (s *service) Delete(ctx context.Context, id string) error {
	uid, err := uuid.Parse(id)
	if err != nil {
		return errors.New("ID layanan tidak valid")
	}

	// Verify exists
	_, err = s.repo.GetByID(ctx, uid)
	if err != nil {
		return errors.New("layanan tidak ditemukan")
	}

	err = s.repo.Delete(ctx, uid)
	if err != nil {
		return errors.New("gagal menghapus layanan, data ini mungkin digunakan pada transaksi lain")
	}

	return nil
}

func (s *service) List(ctx context.Context, q ServiceQuery) (PaginatedResponse, error) {
	if q.Page < 1 {
		q.Page = 1
	}
	if q.Limit < 1 {
		q.Limit = 10
	}

	offset := (q.Page - 1) * q.Limit

	items, total, err := s.repo.List(ctx, q.Search, q.All, int32(q.Limit), int32(offset), q.SortBy, q.SortOrder)
	if err != nil {
		return PaginatedResponse{}, errors.New("gagal mengambil daftar layanan")
	}

	var mappedItems []ServiceResponse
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

func (s *service) mapToResponse(srv LaundryService) ServiceResponse {
	return ServiceResponse{
		ID:                     database.FromPGUUID(srv.ID).String(),
		Name:                   srv.Name,
		Unit:                   srv.Unit,
		Price:                  database.FromPGNumeric(srv.Price),
		EstimatedDurationHours: srv.EstimatedDurationHours,
		IsActive:               srv.IsActive,
		CreatedAt:              srv.CreatedAt.Time.Format(time.RFC3339),
		UpdatedAt:              srv.UpdatedAt.Time.Format(time.RFC3339),
	}
}
