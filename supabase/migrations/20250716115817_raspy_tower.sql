/*
  # Add processed_at column to orders table

  1. Changes
    - Add processed_at column to orders table
    - Column is nullable timestamptz type
    - Allows tracking when orders are marked as processed

  2. Security
    - Maintains existing RLS policies
    - No changes to security model
*/

DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'orders' AND column_name = 'processed_at'
  ) THEN
    ALTER TABLE orders ADD COLUMN processed_at timestamptz NULL;
  END IF;
END $$;