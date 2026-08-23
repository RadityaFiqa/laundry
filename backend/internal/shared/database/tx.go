package database

import (
	"context"
	"fmt"

	"laundry-app/backend/db/sqlc"
)

type TxManager interface {
	WithTx(ctx context.Context, fn func(*sqlc.Queries) error) error
}

type sqlTxManager struct {
	db      *DB
	queries *sqlc.Queries
}

func NewTxManager(db *DB, queries *sqlc.Queries) TxManager {
	return &sqlTxManager{
		db:      db,
		queries: queries,
	}
}

func (m *sqlTxManager) WithTx(ctx context.Context, fn func(*sqlc.Queries) error) error {
	tx, err := m.db.Pool.Begin(ctx)
	if err != nil {
		return fmt.Errorf("failed to begin transaction: %w", err)
	}

	defer func() {
		if p := recover(); p != nil {
			_ = tx.Rollback(ctx)
			panic(p) // re-throw panic after rollback
		}
	}()

	qtx := m.queries.WithTx(tx)
	if err := fn(qtx); err != nil {
		if rbErr := tx.Rollback(ctx); rbErr != nil {
			return fmt.Errorf("tx error: %v, rollback error: %v", err, rbErr)
		}
		return err
	}

	if err := tx.Commit(ctx); err != nil {
		return fmt.Errorf("failed to commit transaction: %w", err)
	}

	return nil
}
type TransactionalRepository struct {
	Queries *sqlc.Queries
	TxMgr   TxManager
}
