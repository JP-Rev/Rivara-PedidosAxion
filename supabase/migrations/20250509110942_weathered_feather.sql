/*
  # Add authorization status to orders

  1. Changes
    - Add authorization_status column to orders table
    - Update existing orders to have 'pending' authorization status
  
  2. Security
    - Maintain existing RLS policies
*/

DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'orders' AND column_name = 'authorization_status'
  ) THEN
    ALTER TABLE orders ADD COLUMN authorization_status text NOT NULL DEFAULT 'pending';
  END IF;
END $$;