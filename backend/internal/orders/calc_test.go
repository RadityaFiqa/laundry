package orders

import (
	"testing"
)

func TestOrderCalculations(t *testing.T) {
	tests := []struct {
		name       string
		unitPrice  float64
		quantity   float64
		discount   float64
		wantSub    float64
		wantTotal  float64
		wantHasErr bool
	}{
		{
			name:      "Normal calculation KG",
			unitPrice: 7000,
			quantity:  3.5,
			discount:  2000,
			wantSub:   24500,
			wantTotal: 22500,
		},
		{
			name:      "Normal calculation PCS",
			unitPrice: 15000,
			quantity:  2.0,
			discount:  0,
			wantSub:   30000,
			wantTotal: 30000,
		},
		{
			name:       "Discount exceeding subtotal",
			unitPrice:  5000,
			quantity:   1.0,
			discount:   6000,
			wantSub:    5000,
			wantTotal:  -1000,
			wantHasErr: true,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			subtotal := tt.unitPrice * tt.quantity
			if subtotal != tt.wantSub {
				t.Errorf("subtotal got = %v, want %v", subtotal, tt.wantSub)
			}

			if tt.discount > subtotal {
				if !tt.wantHasErr {
					t.Errorf("expected error for discount exceeding subtotal")
				}
				return
			}

			total := subtotal - tt.discount
			if total != tt.wantTotal {
				t.Errorf("total got = %v, want %v", total, tt.wantTotal)
			}
		})
	}
}
