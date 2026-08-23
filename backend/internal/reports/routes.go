package reports

import (
	"github.com/gin-gonic/gin"
	"laundry-app/backend/internal/shared/config"
	"laundry-app/backend/internal/shared/middleware"
)

func RegisterRoutes(router *gin.RouterGroup, handler *Handler, cfg *config.Config) {
	reportsGroup := router.Group("/reports")
	reportsGroup.Use(middleware.AuthMiddleware(cfg))
	{
		// Dashboard statistics are accessible by both OWNER and CASHIER
		reportsGroup.GET("/dashboard", middleware.RequireRole("OWNER", "CASHIER"), handler.GetDashboardStats)

		// Profit/loss analysis reports are restricted to OWNER only
		reportsGroup.GET("/daily", middleware.RequireRole("OWNER"), handler.GetDailyReport)
		reportsGroup.GET("/monthly", middleware.RequireRole("OWNER"), handler.GetMonthlyReport)
	}
}
