package middleware

import (
	"errors"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/golang-jwt/jwt/v5"
	"laundry-app/backend/internal/shared/config"
	"laundry-app/backend/internal/shared/response"
)

const (
	UserIDCtxKey = "user_id"
	RoleCtxKey   = "user_role"
)

type Claims struct {
	UserID string `json:"user_id"`
	Role   string `json:"role"`
	jwt.RegisteredClaims
}

// GenerateToken generates access or refresh token
func GenerateToken(userID string, role string, secret string, duration time.Duration) (string, error) {
	claims := Claims{
		UserID: userID,
		Role:   role,
		RegisteredClaims: jwt.RegisteredClaims{
			ExpiresAt: jwt.NewNumericDate(time.Now().Add(duration)),
			IssuedAt:  jwt.NewNumericDate(time.Now()),
		},
	}

	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	return token.SignedString([]byte(secret))
}

// ParseToken parses and validates a token
func ParseToken(tokenStr string, secret string) (*Claims, error) {
	token, err := jwt.ParseWithClaims(tokenStr, &Claims{}, func(token *jwt.Token) (interface{}, error) {
		if _, ok := token.Method.(*jwt.SigningMethodHMAC); !ok {
			return nil, errors.New("invalid signing method")
		}
		return []byte(secret), nil
	})

	if err != nil {
		return nil, err
	}

	if claims, ok := token.Claims.(*Claims); ok && token.Valid {
		return claims, nil
	}

	return nil, errors.New("invalid token claims")
}

// AuthMiddleware extracts JWT and verifies it
func AuthMiddleware(cfg *config.Config) gin.HandlerFunc {
	return func(c *gin.Context) {
		// Read token from cookie
		tokenStr, err := c.Cookie("access_token")
		if err != nil {
			// Fallback: check Authorization header
			authHeader := c.GetHeader("Authorization")
			if len(authHeader) > 7 && authHeader[:7] == "Bearer " {
				tokenStr = authHeader[7:]
			} else {
				response.Unauthorized(c, "Akses tidak sah: Token tidak ditemukan")
				c.Abort()
				return
			}
		}

		claims, err := ParseToken(tokenStr, cfg.JWTSecret)
		if err != nil {
			response.Unauthorized(c, "Akses tidak sah: Token tidak valid atau kedaluwarsa")
			c.Abort()
			return
		}

		// Set context values
		c.Set(UserIDCtxKey, claims.UserID)
		c.Set(RoleCtxKey, claims.Role)
		c.Next()
	}
}

// RequireRole guards access based on user roles
func RequireRole(allowedRoles ...string) gin.HandlerFunc {
	return func(c *gin.Context) {
		roleVal, exists := c.Get(RoleCtxKey)
		if !exists {
			response.Forbidden(c, "Akses ditolak: Peran tidak teridentifikasi")
			c.Abort()
			return
		}

		userRole, ok := roleVal.(string)
		if !ok {
			response.Forbidden(c, "Akses ditolak: Format peran tidak valid")
			c.Abort()
			return
		}

		roleAllowed := false
		for _, role := range allowedRoles {
			if role == userRole {
				roleAllowed = true
				break
			}
		}

		if !roleAllowed {
			response.Forbidden(c, "Akses ditolak: Anda tidak memiliki wewenang untuk mengakses halaman ini")
			c.Abort()
			return
		}

		c.Next()
	}
}
