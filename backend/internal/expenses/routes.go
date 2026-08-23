package expenses

import (
	"github.com/gin-gonic/gin"
	"laundry-app/backend/internal/shared/config"
	"laundry-app/backend/internal/shared/middleware"
)

func RegisterRoutes(router *gin.RouterGroup, handler *Handler, cfg *config.Config) {
	expensesGroup := router.Group("/expenses")
	// Expenses can ONLY be managed by OWNER
	expensesGroup.Use(middleware.AuthMiddleware(cfg))
	expensesGroup.Use(middleware.RequireRole("OWNER"))
	{
		expensesGroup.GET("", handler.List)
		expensesGroup.POST("", handler.Create)
		expensesGroup.GET("/:id", handler.GetByID)
		expensesGroup.PUT("/:id", handler.Update)
		expensesGroup.DELETE("/:id", handler.Delete)
	}
}
