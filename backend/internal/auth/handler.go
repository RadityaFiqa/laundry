package auth

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"laundry-app/backend/internal/shared/config"
	"laundry-app/backend/internal/shared/middleware"
	"laundry-app/backend/internal/shared/response"
	"laundry-app/backend/internal/shared/validator"
)

type Handler struct {
	service Service
	cfg     *config.Config
}

func NewHandler(service Service, cfg *config.Config) *Handler {
	return &Handler{service: service, cfg: cfg}
}

func (h *Handler) Login(c *gin.Context) {
	var req LoginRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.BadRequest(c, "Format data tidak valid", map[string]string{"_error": err.Error()})
		return
	}

	// Validate struct
	if errs := validator.ValidateStruct(req); errs != nil {
		response.BadRequest(c, "Validasi gagal", errs)
		return
	}

	user, accessToken, refreshToken, err := h.service.Login(c.Request.Context(), req)
	if err != nil {
		response.BadRequest(c, err.Error(), nil)
		return
	}

	// Determine if Secure cookies should be used (production mode)
	secure := h.cfg.GinMode == "release"

	// Set SameSite and cookies
	c.SetSameSite(http.SameSiteLaxMode)
	c.SetCookie("access_token", accessToken, 15*60, "/", "", secure, true)
	c.SetCookie("refresh_token", refreshToken, 7*24*3600, "/", "", secure, true)

	response.Ok(c, "Login berhasil", user)
}

func (h *Handler) Refresh(c *gin.Context) {
	refreshToken, err := c.Cookie("refresh_token")
	if err != nil {
		// Fallback check header
		authHeader := c.GetHeader("X-Refresh-Token")
		if authHeader != "" {
			refreshToken = authHeader
		} else {
			response.Unauthorized(c, "Token refresh tidak ditemukan")
			return
		}
	}

	accessToken, err := h.service.Refresh(c.Request.Context(), refreshToken)
	if err != nil {
		response.Unauthorized(c, err.Error())
		return
	}

	secure := h.cfg.GinMode == "release"
	c.SetSameSite(http.SameSiteLaxMode)
	c.SetCookie("access_token", accessToken, 15*60, "/", "", secure, true)

	response.Ok(c, "Token berhasil diperbarui", map[string]string{"access_token": accessToken})
}

func (h *Handler) Logout(c *gin.Context) {
	secure := h.cfg.GinMode == "release"
	c.SetSameSite(http.SameSiteLaxMode)
	// Clear cookies
	c.SetCookie("access_token", "", -1, "/", "", secure, true)
	c.SetCookie("refresh_token", "", -1, "/", "", secure, true)

	response.Ok(c, "Logout berhasil", nil)
}

func (h *Handler) GetMe(c *gin.Context) {
	userID, exists := c.Get(middleware.UserIDCtxKey)
	if !exists {
		response.Unauthorized(c, "Sesi tidak ditemukan")
		return
	}

	user, err := h.service.GetMe(c.Request.Context(), userID.(string))
	if err != nil {
		response.Unauthorized(c, "User tidak ditemukan")
		return
	}

	response.Ok(c, "Detail user berhasil diambil", user)
}
