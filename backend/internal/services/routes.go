package services

import (
	"github.com/gin-gonic/gin"
	"laundry-app/backend/internal/shared/config"
	"laundry-app/backend/internal/shared/middleware"
)

func RegisterRoutes(router *gin.RouterGroup, handler *Handler, cfg *config.Config) {
	servicesGroup := router.Group("/services")
	servicesGroup.Use(middleware.AuthMiddleware(cfg))
	{
		// View endpoints are accessible by both OWNER and CASHIER
		servicesGroup.GET("", middleware.RequireRole("OWNER", "CASHIER"), handler.List)
		servicesGroup.GET("/:id", middleware.RequireRole("OWNER", "CASHIER"), handler.GetByID)

		// Create, Update, Delete endpoints are restricted to OWNER only
		servicesGroup.POST("", middleware.RequireRole("OWNER"), handler.Create)
		servicesGroup.PUT("/:id", middleware.RequireRole("OWNER"), handler.Update)
		servicesGroup.DELETE("/:id", middleware.RequireRole("OWNER"), handler.Delete)
	}
}
