package auth

import (
	"context"
	"errors"
	"time"

	"github.com/google/uuid"
	"golang.org/x/crypto/bcrypt"
	"laundry-app/backend/internal/shared/config"
	"laundry-app/backend/internal/shared/database"
	"laundry-app/backend/internal/shared/middleware"
)

type Service interface {
	Login(ctx context.Context, req LoginRequest) (UserResponse, string, string, error)
	Refresh(ctx context.Context, refreshToken string) (string, error)
	GetMe(ctx context.Context, userID string) (UserResponse, error)
}

type service struct {
	repo Repository
	cfg  *config.Config
}

func NewService(repo Repository, cfg *config.Config) Service {
	return &service{repo: repo, cfg: cfg}
}

func (s *service) Login(ctx context.Context, req LoginRequest) (UserResponse, string, string, error) {
	user, err := s.repo.GetUserByEmail(ctx, req.Email)
	if err != nil {
		return UserResponse{}, "", "", errors.New("email atau password salah")
	}

	if !user.IsActive {
		return UserResponse{}, "", "", errors.New("akun Anda tidak aktif, silakan hubungi owner")
	}

	// Compare bcrypt password
	err = bcrypt.CompareHashAndPassword([]byte(user.PasswordHash), []byte(req.Password))
	if err != nil {
		return UserResponse{}, "", "", errors.New("email atau password salah")
	}

	// Generate access token (15 minutes)
	accessToken, err := middleware.GenerateToken(database.FromPGUUID(user.ID).String(), user.Role, s.cfg.JWTSecret, 15*time.Minute)
	if err != nil {
		return UserResponse{}, "", "", errors.New("gagal membuat token akses")
	}

	// Generate refresh token (7 days)
	refreshToken, err := middleware.GenerateToken(database.FromPGUUID(user.ID).String(), user.Role, s.cfg.JWTRefreshSecret, 7*24*time.Hour)
	if err != nil {
		return UserResponse{}, "", "", errors.New("gagal membuat token refresh")
	}

	res := UserResponse{
		ID:        database.FromPGUUID(user.ID).String(),
		Name:      user.Name,
		Email:     user.Email,
		Role:      user.Role,
		IsActive:  user.IsActive,
		CreatedAt: database.FromPGTimestamptz(user.CreatedAt).Format(time.RFC3339),
		UpdatedAt: database.FromPGTimestamptz(user.UpdatedAt).Format(time.RFC3339),
	}

	return res, accessToken, refreshToken, nil
}

func (s *service) Refresh(ctx context.Context, refreshToken string) (string, error) {
	claims, err := middleware.ParseToken(refreshToken, s.cfg.JWTRefreshSecret)
	if err != nil {
		return "", errors.New("token refresh tidak valid atau kedaluwarsa")
	}

	userUUID, err := uuid.Parse(claims.UserID)
	if err != nil {
		return "", errors.New("token refresh memiliki ID user yang tidak valid")
	}

	user, err := s.repo.GetUserByID(ctx, userUUID)
	if err != nil {
		return "", errors.New("user tidak ditemukan")
	}

	if !user.IsActive {
		return "", errors.New("user tidak aktif")
	}

	// Generate new access token (15 minutes)
	accessToken, err := middleware.GenerateToken(database.FromPGUUID(user.ID).String(), user.Role, s.cfg.JWTSecret, 15*time.Minute)
	if err != nil {
		return "", errors.New("gagal memperbarui token akses")
	}

	return accessToken, nil
}

func (s *service) GetMe(ctx context.Context, userID string) (UserResponse, error) {
	userUUID, err := uuid.Parse(userID)
	if err != nil {
		return UserResponse{}, errors.New("ID user tidak valid")
	}

	user, err := s.repo.GetUserByID(ctx, userUUID)
	if err != nil {
		return UserResponse{}, errors.New("user tidak ditemukan")
	}

	res := UserResponse{
		ID:        database.FromPGUUID(user.ID).String(),
		Name:      user.Name,
		Email:     user.Email,
		Role:      user.Role,
		IsActive:  user.IsActive,
		CreatedAt: database.FromPGTimestamptz(user.CreatedAt).Format(time.RFC3339),
		UpdatedAt: database.FromPGTimestamptz(user.UpdatedAt).Format(time.RFC3339),
	}

	return res, nil
}
