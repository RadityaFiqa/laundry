package orders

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
	creatorID, exists := c.Get(middleware.UserIDCtxKey)
	if !exists {
		response.Unauthorized(c, "Sesi tidak ditemukan")
		return
	}

	var req CreateOrderRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.BadRequest(c, "Format data tidak valid", map[string]string{"_error": err.Error()})
		return
	}

	if errs := validator.ValidateStruct(req); errs != nil {
		response.BadRequest(c, "Validasi gagal", errs)
		return
	}

	res, err := h.service.Create(c.Request.Context(), creatorID.(string), req)
	if err != nil {
		response.BadRequest(c, err.Error(), nil)
		return
	}

	response.Created(c, "Pesanan berhasil dibuat", res)
}

func (h *Handler) GetByID(c *gin.Context) {
	id := c.Param("id")
	res, err := h.service.GetByID(c.Request.Context(), id)
	if err != nil {
		response.NotFound(c, err.Error())
		return
	}

	response.Ok(c, "Detail pesanan berhasil diambil", res)
}

func (h *Handler) GetReceipt(c *gin.Context) {
	id := c.Param("id")
	res, err := h.service.GetByID(c.Request.Context(), id)
	if err != nil {
		response.NotFound(c, err.Error())
		return
	}

	response.Ok(c, "Nota pesanan berhasil diambil", res)
}

func (h *Handler) UpdateStatus(c *gin.Context) {
	changerID, exists := c.Get(middleware.UserIDCtxKey)
	if !exists {
		response.Unauthorized(c, "Sesi tidak ditemukan")
		return
	}

	id := c.Param("id")
	var req UpdateOrderStatusRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.BadRequest(c, "Format data tidak valid", map[string]string{"_error": err.Error()})
		return
	}

	if errs := validator.ValidateStruct(req); errs != nil {
		response.BadRequest(c, "Validasi gagal", errs)
		return
	}

	res, err := h.service.UpdateStatus(c.Request.Context(), changerID.(string), id, req)
	if err != nil {
		response.BadRequest(c, err.Error(), nil)
		return
	}

	response.Ok(c, "Status pesanan berhasil diperbarui", res)
}

func (h *Handler) Update(c *gin.Context) {
	id := c.Param("id")
	var req UpdateOrderRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.BadRequest(c, "Format data tidak valid", map[string]string{"_error": err.Error()})
		return
	}

	if errs := validator.ValidateStruct(req); errs != nil {
		response.BadRequest(c, "Validasi gagal", errs)
		return
	}

	res, err := h.service.Update(c.Request.Context(), id, req)
	if err != nil {
		response.BadRequest(c, err.Error(), nil)
		return
	}

	response.Ok(c, "Data pesanan berhasil diperbarui", res)
}

func (h *Handler) List(c *gin.Context) {
	var q OrderQuery
	if err := c.ShouldBindQuery(&q); err != nil {
		response.BadRequest(c, "Parameter query tidak valid", map[string]string{"_error": err.Error()})
		return
	}

	res, err := h.service.List(c.Request.Context(), q)
	if err != nil {
		response.BadRequest(c, err.Error(), nil)
		return
	}

	response.Ok(c, "Daftar pesanan berhasil diambil", res)
}
