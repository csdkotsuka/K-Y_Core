interface Env {
  WEBAUTHN_RP_ID?: string;
}

/**
 * Passkey (WebAuthn) 認証チャレンジ生成エンドポイント（将来実装用雛形）
 * 本番導入時は @simplewebauthn/server 等を用いてチャレンジを発行します。
 */
export const onRequestPost = async (context: { env: Env }): Promise<Response> => {
  const rpId = context.env.WEBAUTHN_RP_ID || 'localhost';
  return new Response(
    JSON.stringify({
      status: 'not_configured',
      rpId,
      message: 'Passkey認証はWebAuthn RP設定とFirebase Custom Token連携後に有効化されます。',
    }),
    { status: 501, headers: { 'Content-Type': 'application/json' } }
  );
};
