package middleware

import (
	"net/http"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
	"laundry-app/backend/internal/shared/response"
)

type ipLimiter struct {
	lastRefill time.Time
	count      int
}

var (
	limitMap = make(map[string]*ipLimiter)
	mu       sync.Mutex
)

// RateLimit limits requests per IP per minute
func RateLimit(maxRequests int) gin.HandlerFunc {
	// Start cleanup routine in background to prevent memory leak
	go func() {
		for {
			time.Sleep(5 * time.Minute)
			mu.Lock()
			for ip, limiter := range limitMap {
				if time.Since(limiter.lastRefill) > 10*time.Minute {
					delete(limitMap, ip)
				}
			}
			mu.Unlock()
		}
	}()

	return func(c *gin.Context) {
		ip := c.ClientIP()
		now := time.Now()

		mu.Lock()
		limiter, exists := limitMap[ip]
		if !exists {
			limitMap[ip] = &ipLimiter{
				lastRefill: now,
				count:      1,
			}
			mu.Unlock()
			c.Next()
			return
		}

		// Reset count if 1 minute has passed
		if now.Sub(limiter.lastRefill) > time.Minute {
			limiter.lastRefill = now
			limiter.count = 0
		}

		if limiter.count >= maxRequests {
			mu.Unlock()
			response.JSON(c, http.StatusTooManyRequests, false, "Terlalu banyak permintaan login. Silakan coba beberapa saat lagi.", nil)
			c.Abort()
			return
		}

		limiter.count++
		mu.Unlock()
		c.Next()
	}
}
