package payments

import (
	"github.com/gin-gonic/gin"
	"laundry-app/backend/internal/shared/config"
	"laundry-app/backend/internal/shared/middleware"
)

func RegisterRoutes(router *gin.RouterGroup, handler *Handler, cfg *config.Config) {
	// Nested routes under orders
	router.POST("/orders/:id/payments", middleware.AuthMiddleware(cfg), middleware.RequireRole("OWNER", "CASHIER"), handler.Create)
	router.GET("/orders/:id/payments", middleware.AuthMiddleware(cfg), middleware.RequireRole("OWNER", "CASHIER"), handler.ListByOrderID)

	// Main routes
	paymentsGroup := router.Group("/payments")
	paymentsGroup.Use(middleware.AuthMiddleware(cfg))
	paymentsGroup.Use(middleware.RequireRole("OWNER", "CASHIER"))
	{
		paymentsGroup.GET("", handler.ListAll)
	}
}
