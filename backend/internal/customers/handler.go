package customers

import (
	"github.com/gin-gonic/gin"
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
	var req CustomerRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.BadRequest(c, "Format data tidak valid", map[string]string{"_error": err.Error()})
		return
	}

	if errs := validator.ValidateStruct(req); errs != nil {
		response.BadRequest(c, "Validasi gagal", errs)
		return
	}

	res, err := h.service.Create(c.Request.Context(), req)
	if err != nil {
		response.BadRequest(c, err.Error(), nil)
		return
	}

	response.Created(c, "Data pelanggan berhasil disimpan", res)
}

func (h *Handler) GetByID(c *gin.Context) {
	id := c.Param("id")
	res, err := h.service.GetByID(c.Request.Context(), id)
	if err != nil {
		response.NotFound(c, err.Error())
		return
	}

	response.Ok(c, "Data pelanggan berhasil diambil", res)
}

func (h *Handler) Update(c *gin.Context) {
	id := c.Param("id")
	var req CustomerRequest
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

	response.Ok(c, "Data pelanggan berhasil diperbarui", res)
}

func (h *Handler) Delete(c *gin.Context) {
	id := c.Param("id")
	err := h.service.Delete(c.Request.Context(), id)
	if err != nil {
		response.BadRequest(c, err.Error(), nil)
		return
	}

	response.Ok(c, "Pelanggan berhasil dihapus", nil)
}

func (h *Handler) List(c *gin.Context) {
	var q CustomerQuery
	if err := c.ShouldBindQuery(&q); err != nil {
		response.BadRequest(c, "Parameter query tidak valid", map[string]string{"_error": err.Error()})
		return
	}

	res, err := h.service.List(c.Request.Context(), q)
	if err != nil {
		response.BadRequest(c, err.Error(), nil)
		return
	}

	response.Ok(c, "Daftar pelanggan berhasil diambil", res)
}
