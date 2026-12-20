CREATE OR REPLACE FUNCTION public.execute_admin_sql(query text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  result jsonb;
  rows_count integer;
  trimmed_query text;
BEGIN
  IF COALESCE(auth.jwt() ->> 'email', '') NOT IN ('vincentyuan1020@gmail.com')
     AND COALESCE(auth.role(), '') NOT IN ('service_role') THEN
    RAISE EXCEPTION 'Access denied: caller is not an authorized administrator';
  END IF;

  trimmed_query := trim(query);

  IF lower(trimmed_query) ~ '^\s*select' THEN
    EXECUTE 'SELECT coalesce(jsonb_agg(t), ''[]''::jsonb) FROM (' || trimmed_query || ') t' INTO result;
    RETURN jsonb_build_object(
      'status', 'success',
      'rows_affected', jsonb_array_length(result),
      'data', result,
      'message', 'Query executed successfully'
    );
  ELSE
    EXECUTE trimmed_query;
    GET DIAGNOSTICS rows_count = ROW_COUNT;
    RETURN jsonb_build_object(
      'status', 'success',
      'rows_affected', rows_count,
      'message', 'Query executed successfully'
    );
  END IF;
EXCEPTION WHEN OTHERS THEN
  RETURN jsonb_build_object('status', 'error', 'message', SQLERRM);
END;
$$;

GRANT EXECUTE ON FUNCTION public.execute_admin_sql(text) TO authenticated, service_role;
