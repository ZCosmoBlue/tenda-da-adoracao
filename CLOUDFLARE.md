# Publicação na Cloudflare

Site: https://site.tendadaadoracao.workers.dev
Painel: https://site.tendadaadoracao.workers.dev/administrador

O Worker de produção chama-se site, na conta 2c9b2f773997eb89f20a9e922a3add4c.
Usa Supabase Auth/Postgres/Storage; não exige D1 nem assinatura R2.

## Atualizar

Execute na pasta do projeto:

```powershell
npx.cmd wrangler login
npm.cmd run build
node scripts/prepare-cloudflare.mjs
npx.cmd wrangler deploy --dry-run --config dist/server/wrangler.cloudflare.json
npx.cmd wrangler deploy --config dist/server/wrangler.cloudflare.json
```

A configuração gerada aponta para o Worker site. keep_vars preserva as variáveis
SUPABASE_URL e SUPABASE_PUBLISHABLE_KEY já configuradas na Cloudflare.
A .dev.vars é local e não é enviada automaticamente. Não coloque senhas ou chaves
secretas no Git. Para um Worker novo, configure as variáveis antes de usar o site.

## Autenticação

No Supabase, em Authentication → URL Configuration, use:

- Site URL: https://site.tendadaadoracao.workers.dev
- Redirect URL: https://site.tendadaadoracao.workers.dev/administrador/redefinir-senha
- Desenvolvimento: http://localhost:5173/administrador/redefinir-senha

Remova os redirecionamentos do antigo endereço mrconsultoria.workers.dev.
Solicite novos e-mails de recuperação pelo endereço atual.
Ao mudar de domínio, é necessário entrar novamente no painel.

Atualizar o GitHub não publica automaticamente na Cloudflare.
