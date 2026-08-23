package payments

import (
	"github.com/gin-gonic/gin"
	"laundry-app/backend/internal/shared/middleware"
	"laundry-app/backend/internal/shared/response"
	"laundry-app/backend/internal/shared/validator"
)

type Handler struct {
	service Service
}

func NewHandler(service Service) *Handler {
	return &Handler{service: service}
}

func (h *Handler) Create(c *gin.Context) {
	receiverID, exists := c.Get(middleware.UserIDCtxKey)
	if !exists {
		response.Unauthorized(c, "Sesi tidak ditemukan")
		return
	}

	orderID := c.Param("id")

	var req CreatePaymentRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.BadRequest(c, "Format data tidak valid", map[string]string{"_error": err.Error()})
		return
	}

	if errs := validator.ValidateStruct(req); errs != nil {
		response.BadRequest(c, "Validasi gagal", errs)
		return
	}

	res, err := h.service.Create(c.Request.Context(), receiverID.(string), orderID, req)
	if err != nil {
		response.BadRequest(c, err.Error(), nil)
		return
	}

	response.Created(c, "Pembayaran berhasil disimpan", res)
}

func (h *Handler) ListAll(c *gin.Context) {
	var q PaymentQuery
	if err := c.ShouldBindQuery(&q); err != nil {
		response.BadRequest(c, "Parameter query tidak valid", map[string]string{"_error": err.Error()})
		return
	}

	res, err := h.service.ListAll(c.Request.Context(), q)
	if err != nil {
		response.BadRequest(c, err.Error(), nil)
		return
	}

	response.Ok(c, "Daftar seluruh pembayaran berhasil diambil", res)
}

func (h *Handler) ListByOrderID(c *gin.Context) {
	orderID := c.Param("id")
	res, err := h.service.ListByOrderID(c.Request.Context(), orderID)
	if err != nil {
		response.BadRequest(c, err.Error(), nil)
		return
	}

	response.Ok(c, "Daftar pembayaran untuk pesanan berhasil diambil", res)
}
