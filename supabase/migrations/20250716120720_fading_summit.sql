/*
  # Agregar columna processed_at a la tabla orders

  1. Cambios
    - Agregar columna `processed_at` de tipo timestamptz para registrar cuándo se procesó una orden
    - La columna es nullable para mantener compatibilidad con órdenes existentes

  2. Seguridad
    - No afecta las políticas RLS existentes
    - Compatible con datos existentes
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'orders' AND column_name = 'processed_at'
  ) THEN
    ALTER TABLE orders ADD COLUMN processed_at timestamptz;
  END IF;
END $$;