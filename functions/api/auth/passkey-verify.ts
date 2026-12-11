/**
 * Passkey (WebAuthn) 署名検証 → Firebase Custom Token 発行エンドポイント（将来実装用雛形）
 */
export const onRequestPost = async (): Promise<Response> => {
  return new Response(
    JSON.stringify({
      status: 'not_configured',
      message: 'Passkey署名検証エンドポイントはWebAuthn連携時に有効化されます。',
    }),
    { status: 501, headers: { 'Content-Type': 'application/json' } }
  );
};
