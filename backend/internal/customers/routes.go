package customers

import (
	"github.com/gin-gonic/gin"
	"laundry-app/backend/internal/shared/config"
	"laundry-app/backend/internal/shared/middleware"
)

func RegisterRoutes(router *gin.RouterGroup, handler *Handler, cfg *config.Config) {
	customersGroup := router.Group("/customers")
	// Both OWNER and CASHIER roles can manage customers
	customersGroup.Use(middleware.AuthMiddleware(cfg))
	customersGroup.Use(middleware.RequireRole("OWNER", "CASHIER"))
	{
		customersGroup.GET("", handler.List)
		customersGroup.POST("", handler.Create)
		customersGroup.GET("/:id", handler.GetByID)
		customersGroup.PUT("/:id", handler.Update)
		customersGroup.DELETE("/:id", handler.Delete)
	}
}
