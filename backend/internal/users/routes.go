package users

import (
	"github.com/gin-gonic/gin"
	"laundry-app/backend/internal/shared/config"
	"laundry-app/backend/internal/shared/middleware"
)

func RegisterRoutes(router *gin.RouterGroup, handler *Handler, cfg *config.Config) {
	usersGroup := router.Group("/users")
	// User accounts management is restricted to OWNER only
	usersGroup.Use(middleware.AuthMiddleware(cfg))
	usersGroup.Use(middleware.RequireRole("OWNER"))
	{
		usersGroup.GET("", handler.List)
		usersGroup.POST("", handler.Create)
		usersGroup.GET("/:id", handler.GetByID)
		usersGroup.PUT("/:id", handler.Update)
	}
}
