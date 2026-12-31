CREATE TABLE public.comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  video_key text NOT NULL CHECK (video_key ~ '^(yt:[A-Za-z0-9_-]{11}|st:[0-9a-f]{64})$'),
  parent_id uuid REFERENCES public.comments(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  author_name text NOT NULL CHECK (char_length(btrim(author_name)) BETWEEN 1 AND 30 AND char_length(author_name) <= 30),
  body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 1000 AND char_length(body) <= 1000),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX comments_video_key_created_at_idx ON public.comments (video_key, created_at DESC, id);
CREATE INDEX comments_parent_id_idx ON public.comments (parent_id);
CREATE INDEX comments_user_id_idx ON public.comments (user_id);

GRANT SELECT ON public.comments TO anon;
GRANT SELECT, INSERT, DELETE ON public.comments TO authenticated;
GRANT ALL ON public.comments TO service_role;

ALTER TABLE public.comments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read comments" ON public.comments
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Signed-in users post as themselves" ON public.comments
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "Authors delete their own comments" ON public.comments
  FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

CREATE FUNCTION public.comments_check_parent()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.parent_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.comments p WHERE p.id = NEW.parent_id AND p.video_key = NEW.video_key
  ) THEN
    RAISE EXCEPTION 'A reply must belong to the same video as its parent comment';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER comments_check_parent
  BEFORE INSERT ON public.comments
  FOR EACH ROW EXECUTE FUNCTION public.comments_check_parent();