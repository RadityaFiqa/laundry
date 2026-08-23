package orders

import (
	"github.com/gin-gonic/gin"
	"laundry-app/backend/internal/shared/config"
	"laundry-app/backend/internal/shared/middleware"
)

func RegisterRoutes(router *gin.RouterGroup, handler *Handler, cfg *config.Config) {
	ordersGroup := router.Group("/orders")
	ordersGroup.Use(middleware.AuthMiddleware(cfg))
	ordersGroup.Use(middleware.RequireRole("OWNER", "CASHIER"))
	{
		ordersGroup.GET("", handler.List)
		ordersGroup.POST("", handler.Create)
		ordersGroup.GET("/:id", handler.GetByID)
		ordersGroup.PUT("/:id", handler.Update)
		ordersGroup.PATCH("/:id/status", handler.UpdateStatus)
		ordersGroup.GET("/:id/receipt", handler.GetReceipt)
	}
}
