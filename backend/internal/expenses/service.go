package expenses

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
	Create(ctx context.Context, creatorID string, req ExpenseRequest) (ExpenseResponse, error)
	GetByID(ctx context.Context, id string) (ExpenseResponse, error)
	Update(ctx context.Context, id string, req ExpenseRequest) (ExpenseResponse, error)
	Delete(ctx context.Context, id string) error
	List(ctx context.Context, q ExpenseQuery) (PaginatedResponse, error)
}

type service struct {
	repo Repository
}

func NewService(repo Repository) Service {
	return &service{repo: repo}
}

func (s *service) Create(ctx context.Context, creatorID string, req ExpenseRequest) (ExpenseResponse, error) {
	creatorUUID, err := uuid.Parse(creatorID)
	if err != nil {
		return ExpenseResponse{}, errors.New("ID pembuat tidak valid")
	}

	date, err := time.Parse("2006-01-02", req.ExpenseDate)
	if err != nil {
		return ExpenseResponse{}, errors.New("format tanggal pengeluaran tidak valid (gunakan YYYY-MM-DD)")
	}

	arg := sqlc.CreateExpenseParams{
		Category:    req.Category,
		Description: req.Description,
		Amount:      database.ToPGNumeric(req.Amount),
		ExpenseDate: database.ToPGDate(date),
		CreatedBy:   database.ToPGUUID(creatorUUID),
	}

	exp, err := s.repo.Create(ctx, arg)
	if err != nil {
		return ExpenseResponse{}, errors.New("gagal menyimpan data pengeluaran")
	}

	return s.mapToResponse(exp), nil
}

func (s *service) GetByID(ctx context.Context, id string) (ExpenseResponse, error) {
	uid, err := uuid.Parse(id)
	if err != nil {
		return ExpenseResponse{}, errors.New("ID pengeluaran tidak valid")
	}

	exp, err := s.repo.GetByID(ctx, uid)
	if err != nil {
		return ExpenseResponse{}, errors.New("data pengeluaran tidak ditemukan")
	}

	return s.mapToResponse(exp), nil
}

func (s *service) Update(ctx context.Context, id string, req ExpenseRequest) (ExpenseResponse, error) {
	uid, err := uuid.Parse(id)
	if err != nil {
		return ExpenseResponse{}, errors.New("ID pengeluaran tidak valid")
	}

	// Verify exists
	_, err = s.repo.GetByID(ctx, uid)
	if err != nil {
		return ExpenseResponse{}, errors.New("data pengeluaran tidak ditemukan")
	}

	date, err := time.Parse("2006-01-02", req.ExpenseDate)
	if err != nil {
		return ExpenseResponse{}, errors.New("format tanggal pengeluaran tidak valid (gunakan YYYY-MM-DD)")
	}

	arg := sqlc.UpdateExpenseParams{
		ID:          database.ToPGUUID(uid),
		Category:    req.Category,
		Description: req.Description,
		Amount:      database.ToPGNumeric(req.Amount),
		ExpenseDate: database.ToPGDate(date),
	}

	exp, err := s.repo.Update(ctx, arg)
	if err != nil {
		return ExpenseResponse{}, errors.New("gagal memperbarui data pengeluaran")
	}

	return s.mapToResponse(exp), nil
}

func (s *service) Delete(ctx context.Context, id string) error {
	uid, err := uuid.Parse(id)
	if err != nil {
		return errors.New("ID pengeluaran tidak valid")
	}

	// Verify exists
	_, err = s.repo.GetByID(ctx, uid)
	if err != nil {
		return errors.New("data pengeluaran tidak ditemukan")
	}

	err = s.repo.Delete(ctx, uid)
	if err != nil {
		return errors.New("gagal menghapus data pengeluaran")
	}

	return nil
}

func (s *service) List(ctx context.Context, q ExpenseQuery) (PaginatedResponse, error) {
	if q.Page < 1 {
		q.Page = 1
	}
	if q.Limit < 1 {
		q.Limit = 10
	}

	offset := (q.Page - 1) * q.Limit

	items, total, err := s.repo.List(ctx, q.Search, int32(q.Limit), int32(offset), q.SortBy, q.SortOrder)
	if err != nil {
		return PaginatedResponse{}, errors.New("gagal mengambil daftar pengeluaran")
	}

	var mappedItems []ExpenseResponse
	for _, item := range items {
		mappedItems = append(mappedItems, ExpenseResponse{
			ID:          database.FromPGUUID(item.ID).String(),
			Category:    item.Category,
			Description: item.Description,
			Amount:      database.FromPGNumeric(item.Amount),
			ExpenseDate: database.FromPGDate(item.ExpenseDate).Format("2006-01-02"),
			CreatedBy:   database.FromPGUUID(item.CreatedBy).String(),
			CreatorName: item.CreatorName,
			CreatedAt:   item.CreatedAt.Time.Format(time.RFC3339),
			UpdatedAt:   item.UpdatedAt.Time.Format(time.RFC3339),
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

func (s *service) mapToResponse(exp Expense) ExpenseResponse {
	return ExpenseResponse{
		ID:          database.FromPGUUID(exp.ID).String(),
		Category:    exp.Category,
		Description: exp.Description,
		Amount:      database.FromPGNumeric(exp.Amount),
		ExpenseDate: database.FromPGDate(exp.ExpenseDate).Format("2006-01-02"),
		CreatedBy:   database.FromPGUUID(exp.CreatedBy).String(),
		CreatedAt:   exp.CreatedAt.Time.Format(time.RFC3339),
		UpdatedAt:   exp.UpdatedAt.Time.Format(time.RFC3339),
	}
}
