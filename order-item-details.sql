-- BOOMS MEN'S: product details saved with each order item
-- Run this once in Supabase SQL Editor.
-- Existing orders remain intact; new fields on old orders will be NULL.

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS color text;

ALTER TABLE public.order_items
  ADD COLUMN IF NOT EXISTS product_image_url text,
  ADD COLUMN IF NOT EXISTS sku text,
  ADD COLUMN IF NOT EXISTS color text;

-- Allow signed-in customers/admins to read order item details.
-- Existing RLS policies still decide WHICH rows they may read.
GRANT SELECT ON TABLE public.order_items TO authenticated;

NOTIFY pgrst, 'reload schema';
