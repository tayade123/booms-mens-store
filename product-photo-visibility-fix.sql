-- BOOMS MEN'S: make product photos readable on storefront and order history.
-- Run once in Supabase SQL Editor. This does not expose customer/order data.

ALTER TABLE public.product_images ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON TABLE public.product_images TO anon, authenticated;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public'
      AND tablename='product_images'
      AND policyname='public_read_product_images'
  ) THEN
    CREATE POLICY public_read_product_images
      ON public.product_images
      FOR SELECT
      TO anon, authenticated
      USING (true);
  END IF;
END $$;

UPDATE storage.buckets
SET public = true
WHERE id = 'tshirt-photos';

NOTIFY pgrst, 'reload schema';
