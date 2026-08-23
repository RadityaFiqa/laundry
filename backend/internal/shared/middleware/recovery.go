package middleware

import (
	"log/slog"
	"net/http"
	"runtime/debug"

	"github.com/gin-gonic/gin"
	"laundry-app/backend/internal/shared/response"
)

func Recovery() gin.HandlerFunc {
	return func(c *gin.Context) {
		defer func() {
			if err := recover(); err != nil {
				requestID := GetRequestID(c)
				slog.Error("panic recovered in handler",
					slog.Any("error", err),
					slog.String("stack", string(debug.Stack())),
					slog.String("request_id", requestID),
				)
				response.JSON(c, http.StatusInternalServerError, false, "Terjadi kesalahan internal pada server", nil)
				c.Abort()
			}
		}()
		c.Next()
	}
}
