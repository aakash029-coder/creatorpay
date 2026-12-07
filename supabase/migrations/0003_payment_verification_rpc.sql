-- CreatorPay Atomic Payment Verification & Audit Helpers
-- Invoked exclusively by trusted server-side verification routes using service_role

CREATE OR REPLACE FUNCTION public.finalize_payment_verification(
  p_payment_id uuid,
  p_new_status public.payment_status,
  p_signature text,
  p_supporter_wallet text,
  p_failure_reason text DEFAULT NULL,
  p_metadata jsonb DEFAULT '{}'::jsonb
)
RETURNS public.payments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_payment public.payments;
  v_prev_status public.payment_status;
  v_creator_user_id uuid;
  v_creator_username text;
BEGIN
  IF p_new_status NOT IN ('confirmed', 'failed', 'rejected') THEN
    RAISE EXCEPTION 'Invalid terminal status: %', p_new_status;
  END IF;

  -- Lock row for atomic transition
  SELECT * INTO v_payment
  FROM public.payments
  WHERE id = p_payment_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Payment intent not found: %', p_payment_id;
  END IF;

  -- Idempotency: if already confirmed with same signature, return existing record
  IF v_payment.status = 'confirmed' THEN
    IF p_new_status = 'confirmed' AND v_payment.transaction_signature = p_signature THEN
      RETURN v_payment;
    END IF;
    RAISE EXCEPTION 'Confirmed payment cannot transition to %', p_new_status;
  END IF;

  IF v_payment.status IN ('failed', 'rejected') THEN
    RAISE EXCEPTION 'Terminal payment status % cannot transition', v_payment.status;
  END IF;

  v_prev_status := v_payment.status;

  UPDATE public.payments
  SET
    status = p_new_status,
    transaction_signature = COALESCE(p_signature, transaction_signature),
    supporter_wallet_address = COALESCE(p_supporter_wallet, supporter_wallet_address),
    failure_reason = CASE WHEN p_new_status = 'confirmed' THEN NULL ELSE p_failure_reason END,
    confirmed_at = CASE WHEN p_new_status = 'confirmed' THEN now() ELSE NULL END
  WHERE id = p_payment_id
  RETURNING * INTO v_payment;

  INSERT INTO public.payment_events (payment_id, previous_status, new_status, event_source, metadata)
  VALUES (p_payment_id, v_prev_status, p_new_status, 'solana_rpc_verifier', COALESCE(p_metadata, '{}'::jsonb));

  IF p_new_status = 'confirmed' THEN
    SELECT cp.user_id, cp.username
    INTO v_creator_user_id, v_creator_username
    FROM public.creator_profiles cp
    WHERE cp.id = v_payment.creator_id;

    INSERT INTO public.notifications (user_id, payment_id, type, title, message)
    VALUES (
      v_creator_user_id,
      v_payment.id,
      'payment_confirmed',
      'New verified USDC payment',
      format('Verified %s payment received for @%s.', v_payment.payment_type, v_creator_username)
    );
  END IF;

  RETURN v_payment;
END;
$$;

REVOKE ALL ON FUNCTION public.finalize_payment_verification(uuid, public.payment_status, text, text, text, jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.finalize_payment_verification(uuid, public.payment_status, text, text, text, jsonb) FROM anon, authenticated;
