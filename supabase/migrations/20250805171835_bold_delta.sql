/*
  # Add observations column to orders table

  1. Changes
    - Add `observations` column to `orders` table
    - Column type: TEXT (allows for longer observation text)
    - Default value: empty string
    - Nullable: true (observations are optional)

  2. Notes
    - This column will store customer observations/notes for orders
    - Used in the order completion process and displayed on tickets
*/

-- Add observations column to orders table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'orders' AND column_name = 'observations'
  ) THEN
    ALTER TABLE orders ADD COLUMN observations TEXT DEFAULT '';
  END IF;
END $$;