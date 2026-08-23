package middleware

import (
	"log/slog"
	"os"
	"time"

	"github.com/gin-gonic/gin"
)

var Logger *slog.Logger

func init() {
	// Initialize default structured logger to Stdout as JSON
	Logger = slog.New(slog.NewJSONHandler(os.Stdout, &slog.HandlerOptions{
		Level: slog.LevelDebug,
	}))
	slog.SetDefault(Logger)
}

func LoggerMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		start := time.Now()
		path := c.Request.URL.Path
		query := c.Request.URL.RawQuery

		c.Next()

		end := time.Now()
		latency := end.Sub(start)
		status := c.Writer.Status()
		requestID := GetRequestID(c)

		// Create attributes slice
		attrs := []interface{}{
			slog.Int("status", status),
			slog.String("method", c.Request.Method),
			slog.String("path", path),
			slog.String("query", query),
			slog.String("ip", c.ClientIP()),
			slog.String("latency", latency.String()),
			slog.String("request_id", requestID),
		}

		if len(c.Errors) > 0 {
			for _, e := range c.Errors {
				Logger.Error(e.Error(), "request_id", requestID)
			}
		} else {
			if status >= 500 {
				Logger.Error("server error request", attrs...)
			} else if status >= 400 {
				Logger.Warn("client error request", attrs...)
			} else {
				Logger.Info("successful request", attrs...)
			}
		}
	}
}
