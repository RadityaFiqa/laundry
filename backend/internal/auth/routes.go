package auth

import (
	"github.com/gin-gonic/gin"
	"laundry-app/backend/internal/shared/config"
	"laundry-app/backend/internal/shared/middleware"
)

func RegisterRoutes(router *gin.RouterGroup, handler *Handler, cfg *config.Config) {
	authGroup := router.Group("/auth")
	{
		// Login is rate limited to 5 attempts per minute
		authGroup.POST("/login", middleware.RateLimit(5), handler.Login)
		authGroup.POST("/refresh", handler.Refresh)
		authGroup.POST("/logout", handler.Logout)
		authGroup.GET("/me", middleware.AuthMiddleware(cfg), handler.GetMe)
	}
}
