package users

import (
	"context"
	"errors"
	"math"
	"time"

	"github.com/google/uuid"
	"golang.org/x/crypto/bcrypt"
	"laundry-app/backend/db/sqlc"
	"laundry-app/backend/internal/shared/database"
)

type Service interface {
	Create(ctx context.Context, req CreateUserRequest) (UserResponse, error)
	GetByID(ctx context.Context, id string) (UserResponse, error)
	Update(ctx context.Context, id string, req UpdateUserRequest) (UserResponse, error)
	List(ctx context.Context, q UserQuery) (PaginatedResponse, error)
}

type service struct {
	repo Repository
}

func NewService(repo Repository) Service {
	return &service{repo: repo}
}

func (s *service) Create(ctx context.Context, req CreateUserRequest) (UserResponse, error) {
	// Check email uniqueness
	_, err := s.repo.GetByEmail(ctx, req.Email)
	if err == nil {
		return UserResponse{}, errors.New("email sudah terdaftar")
	}

	// Hash password
	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if err != nil {
		return UserResponse{}, errors.New("gagal memproses password")
	}

	arg := sqlc.CreateUserParams{
		Name:         req.Name,
		Email:        req.Email,
		PasswordHash: string(hashedPassword),
		Role:         req.Role,
		IsActive:     true,
	}

	usr, err := s.repo.Create(ctx, arg)
	if err != nil {
		return UserResponse{}, errors.New("gagal menyimpan data user")
	}

	return s.mapToResponse(usr), nil
}

func (s *service) GetByID(ctx context.Context, id string) (UserResponse, error) {
	uid, err := uuid.Parse(id)
	if err != nil {
		return UserResponse{}, errors.New("ID user tidak valid")
	}

	usr, err := s.repo.GetByID(ctx, uid)
	if err != nil {
		return UserResponse{}, errors.New("user tidak ditemukan")
	}

	return s.mapToResponse(usr), nil
}

func (s *service) Update(ctx context.Context, id string, req UpdateUserRequest) (UserResponse, error) {
	uid, err := uuid.Parse(id)
	if err != nil {
		return UserResponse{}, errors.New("ID user tidak valid")
	}

	// Verify exists
	existing, err := s.repo.GetByID(ctx, uid)
	if err != nil {
		return UserResponse{}, errors.New("user tidak ditemukan")
	}

	// Verify email uniqueness if changed
	if existing.Email != req.Email {
		_, err := s.repo.GetByEmail(ctx, req.Email)
		if err == nil {
			return UserResponse{}, errors.New("email sudah terdaftar pada user lain")
		}
	}

	passwordHash := existing.PasswordHash
	if req.Password != "" {
		hashed, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
		if err != nil {
			return UserResponse{}, errors.New("gagal memproses password")
		}
		passwordHash = string(hashed)
	}

	arg := sqlc.UpdateUserParams{
		ID:           database.ToPGUUID(uid),
		Name:         req.Name,
		Email:        req.Email,
		PasswordHash: passwordHash,
		Role:         req.Role,
		IsActive:     *req.IsActive,
	}

	usr, err := s.repo.Update(ctx, arg)
	if err != nil {
		return UserResponse{}, errors.New("gagal memperbarui data user")
	}

	return s.mapToResponse(usr), nil
}

func (s *service) List(ctx context.Context, q UserQuery) (PaginatedResponse, error) {
	if q.Page < 1 {
		q.Page = 1
	}
	if q.Limit < 1 {
		q.Limit = 10
	}

	offset := (q.Page - 1) * q.Limit

	items, total, err := s.repo.List(ctx, int32(q.Limit), int32(offset))
	if err != nil {
		return PaginatedResponse{}, errors.New("gagal mengambil daftar user")
	}

	var mappedItems []UserResponse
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

func (s *service) mapToResponse(usr User) UserResponse {
	return UserResponse{
		ID:        database.FromPGUUID(usr.ID).String(),
		Name:      usr.Name,
		Email:     usr.Email,
		Role:      usr.Role,
		IsActive:  usr.IsActive,
		CreatedAt: usr.CreatedAt.Time.Format(time.RFC3339),
		UpdatedAt: usr.UpdatedAt.Time.Format(time.RFC3339),
	}
}
